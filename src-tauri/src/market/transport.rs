use super::providers::Failure;
use chrono::Utc;
use curl::easy::{Easy, List};
use std::time::Duration;
use url::Url;

pub trait Transport: Send + Sync {
    fn get(&self, url: &Url, api_key: Option<&str>) -> Result<Vec<u8>, Failure>;
}

pub struct MarketHttp;

fn retry_seconds(value: &str) -> Option<i64> {
    value.trim().parse::<i64>().ok().or_else(|| {
        chrono::DateTime::parse_from_rfc2822(value.trim())
            .ok()
            .map(|when| when.timestamp() - Utc::now().timestamp())
    })
}

fn request(url: &Url, api_key: Option<&str>) -> Result<Easy, curl::Error> {
    let mut easy = Easy::new();
    easy.url(url.as_str())?;
    // Redirects are disabled so credentials can only reach the intended host.
    easy.follow_location(false)?;
    easy.connect_timeout(Duration::from_secs(5))?;
    easy.timeout(Duration::from_secs(12))?;
    easy.useragent("PersonalOS/0.1 (market data)")?;
    if let Some(key) = api_key {
        let mut headers = List::new();
        headers.append(&format!("x-api-key: {key}"))?;
        easy.http_headers(headers)?;
    }
    Ok(easy)
}

impl Transport for MarketHttp {
    fn get(&self, url: &Url, api_key: Option<&str>) -> Result<Vec<u8>, Failure> {
        if url.scheme() != "https" || !url.username().is_empty() || url.password().is_some() {
            return Err(Failure::Format);
        }
        let mut easy = request(url, api_key).map_err(|_| Failure::Format)?;
        let mut retry_after = None;
        let mut body = Vec::new();
        let mut oversized = false;
        let result = {
            let mut transfer = easy.transfer();
            transfer
                .header_function(|line| {
                    if let Ok(text) = std::str::from_utf8(line) {
                        if let Some((name, value)) = text.split_once(':') {
                            if name.eq_ignore_ascii_case("Retry-After") {
                                retry_after = retry_seconds(value);
                            }
                        }
                    }
                    true
                })
                .map_err(|_| Failure::Network)?;
            transfer
                .write_function(|bytes| {
                    if body.len() + bytes.len() > 1_048_576 {
                        oversized = true;
                        return Ok(0);
                    }
                    body.extend_from_slice(bytes);
                    Ok(bytes.len())
                })
                .map_err(|_| Failure::Network)?;
            transfer.perform()
        };
        let status = easy.response_code().map_err(|_| Failure::Network)?;
        match status {
            429 => Err(Failure::Quota(retry_after.unwrap_or(900).max(60))),
            401 | 403 if api_key.is_some() => Err(Failure::Credentials),
            403 | 451 => Err(Failure::Access),
            500..=599 => Err(Failure::Server),
            _ if oversized => Err(Failure::Format),
            _ if result.is_err() => Err(Failure::Network),
            200 => Ok(body),
            _ => Err(Failure::Format),
        }
    }
}
