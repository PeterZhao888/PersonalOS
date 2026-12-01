use super::transport::Transport;
use chrono::{DateTime, Days, NaiveDate, SecondsFormat, Utc};
use serde::Deserialize;
use std::collections::BTreeMap;
use url::Url;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Failure {
    Network,
    Server,
    Access,
    Credentials,
    Quota(i64),
    Format,
    NoData,
}

impl Failure {
    pub fn code(self) -> &'static str {
        match self {
            Self::Network => "network",
            Self::Server => "server",
            Self::Access => "access",
            Self::Credentials => "credentials",
            Self::Quota(_) => "quota",
            Self::Format => "format",
            Self::NoData => "no_data",
        }
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Provider {
    Gold,
    Coinbase,
    Fred,
    Ice,
}

impl Provider {
    pub const ALL: [Self; 4] = [Self::Gold, Self::Coinbase, Self::Fred, Self::Ice];

    pub const fn id(self) -> &'static str {
        match self {
            Self::Gold => "gold-api",
            Self::Coinbase => "coinbase",
            Self::Fred => "fred-download",
            Self::Ice => "ice",
        }
    }

    pub const fn name(self) -> &'static str {
        match self {
            Self::Gold => "Gold API",
            Self::Coinbase => "Coinbase Exchange",
            Self::Fred => "FRED CSV",
            Self::Ice => "ICE Data Indices",
        }
    }

    pub const fn minimum(self) -> i64 {
        match self {
            Self::Gold | Self::Coinbase => 60,
            Self::Fred => 3600,
            Self::Ice => 86_400,
        }
    }
}

#[derive(Clone, Copy)]
pub struct Feed {
    pub id: &'static str,
    pub provider: Provider,
    pub symbol: &'static str,
    pub source: &'static str,
    pub date_only: bool,
}

pub const FEEDS: [Feed; 9] = [
    Feed {
        id: "gold",
        provider: Provider::Gold,
        symbol: "XAU",
        source: "Gold API · XAU",
        date_only: false,
    },
    Feed {
        id: "silver",
        provider: Provider::Gold,
        symbol: "XAG",
        source: "Gold API · XAG",
        date_only: false,
    },
    Feed {
        id: "dxy",
        provider: Provider::Ice,
        symbol: "DXY",
        source: "ICE Data Indices · DXY",
        date_only: false,
    },
    Feed {
        id: "usdcny",
        provider: Provider::Fred,
        symbol: "DEXCHUS",
        source: "Federal Reserve Board via FRED · DEXCHUS",
        date_only: true,
    },
    Feed {
        id: "sp500",
        provider: Provider::Fred,
        symbol: "SP500",
        source: "S&P Dow Jones Indices LLC via FRED · SP500",
        date_only: true,
    },
    Feed {
        id: "nasdaq",
        provider: Provider::Fred,
        symbol: "NASDAQCOM",
        source: "Nasdaq, Inc. via FRED · NASDAQCOM",
        date_only: true,
    },
    Feed {
        id: "vix",
        provider: Provider::Fred,
        symbol: "VIXCLS",
        source: "Cboe via FRED · VIXCLS",
        date_only: true,
    },
    Feed {
        id: "bitcoin",
        provider: Provider::Coinbase,
        symbol: "BTC-USD",
        source: "Coinbase Exchange · BTC-USD",
        date_only: false,
    },
    Feed {
        id: "wti",
        provider: Provider::Fred,
        symbol: "DCOILWTICO",
        source: "U.S. EIA via FRED · DCOILWTICO",
        date_only: true,
    },
];

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Kind {
    Quote,
    Day,
    Hour,
}

impl Kind {
    pub fn id(self) -> &'static str {
        match self {
            Self::Quote => "quote",
            Self::Day => "day",
            Self::Hour => "hour",
        }
    }
}

#[derive(Clone, Copy)]
pub struct Job {
    pub feed: Feed,
    pub kind: Kind,
}

impl Job {
    pub fn key(self) -> String {
        format!("{}:{}", self.feed.id, self.kind.id())
    }

    pub fn minimum(self) -> i64 {
        match (self.feed.provider, self.kind) {
            (Provider::Gold, Kind::Day) => 14_400,
            (Provider::Coinbase, Kind::Day) => 3600,
            (Provider::Coinbase, Kind::Hour) => 900,
            _ => self.feed.provider.minimum(),
        }
    }

    pub fn protected(self) -> bool {
        self.feed.provider == Provider::Gold && self.kind == Kind::Day
    }
}

pub type Points = BTreeMap<String, f64>;

pub struct Data {
    pub quote: Option<(String, f64)>,
    pub points: Points,
    pub previous: Option<f64>,
}

impl Data {
    fn history(points: Points) -> Result<Self, Failure> {
        if points.len() < 2 {
            return Err(Failure::NoData);
        }
        Ok(Self {
            quote: None,
            previous: None,
            points,
        })
    }

    fn quote(time: String, price: f64) -> Self {
        Self {
            quote: Some((time, price)),
            previous: None,
            points: Points::new(),
        }
    }
}

pub trait MarketDataProvider {
    fn fetch(
        &self,
        http: &dyn Transport,
        job: Job,
        now: DateTime<Utc>,
        key: Option<&str>,
    ) -> Result<Data, Failure>;
}

impl MarketDataProvider for Provider {
    fn fetch(
        &self,
        http: &dyn Transport,
        job: Job,
        now: DateTime<Utc>,
        key: Option<&str>,
    ) -> Result<Data, Failure> {
        match (*self, job.kind) {
            (Self::Gold, Kind::Quote) => {
                let url = endpoint(&format!(
                    "https://api.gold-api.com/price/{}/USD",
                    job.feed.symbol
                ))?;
                metal_quote(&http.get(&url, None)?, job.feed.symbol, now)
            }
            (Self::Gold, Kind::Day) => {
                let key = key.ok_or(Failure::Credentials)?;
                let end = now
                    .date_naive()
                    .and_hms_opt(0, 0, 0)
                    .ok_or(Failure::Format)?
                    .and_utc();
                let mut url = endpoint("https://api.gold-api.com/history")?;
                url.query_pairs_mut()
                    .append_pair("symbol", job.feed.symbol)
                    .append_pair("groupBy", "day")
                    .append_pair("aggregation", "avg")
                    .append_pair(
                        "startTimestamp",
                        &(end - Days::new(375)).timestamp().to_string(),
                    )
                    .append_pair("endTimestamp", &end.timestamp().to_string());
                Data::history(metal_history(
                    &http.get(&url, Some(key))?,
                    end.date_naive(),
                )?)
            }
            (Self::Coinbase, Kind::Quote) => {
                let url = coinbase_url(job.feed.symbol, "ticker")?;
                trade_quote(&http.get(&url, None)?, now)
            }
            (Self::Coinbase, kind) => {
                let step = if kind == Kind::Hour { 3600 } else { 86_400 };
                let end = now.timestamp().div_euclid(step) * step;
                let window = if kind == Kind::Hour { 8 * 24 } else { 189 };
                let mut points = Points::new();
                for segment in 0..if kind == Kind::Hour { 1 } else { 2 } {
                    let last = end - segment * step * window;
                    let first = last - step * window;
                    let mut url = coinbase_url(job.feed.symbol, "candles")?;
                    url.query_pairs_mut()
                        .append_pair("granularity", &step.to_string())
                        .append_pair("start", &epoch_iso(first)?)
                        .append_pair("end", &epoch_iso(last)?);
                    points.extend(candles(&http.get(&url, None)?, first, last, step)?);
                }
                Data::history(points)
            }
            (Self::Fred, Kind::Quote) => {
                let mut url = endpoint("https://fred.stlouisfed.org/graph/fredgraph.csv")?;
                url.query_pairs_mut()
                    .append_pair("id", job.feed.symbol)
                    .append_pair("cosd", &(now.date_naive() - Days::new(375)).to_string());
                daily_data(&http.get(&url, None)?, job.feed, now.date_naive())
            }
            _ => Err(Failure::NoData),
        }
    }
}

fn endpoint(path: &str) -> Result<Url, Failure> {
    Url::parse(path).map_err(|_| Failure::Format)
}

fn coinbase_url(symbol: &str, resource: &str) -> Result<Url, Failure> {
    endpoint(&format!(
        "https://api.exchange.coinbase.com/products/{symbol}/{resource}"
    ))
}

pub fn iso(time: DateTime<Utc>) -> String {
    time.to_rfc3339_opts(SecondsFormat::Millis, true)
}

fn epoch_iso(time: i64) -> Result<String, Failure> {
    DateTime::from_timestamp(time, 0)
        .map(iso)
        .ok_or(Failure::Format)
}

fn trade_time(time: &str, now: DateTime<Utc>) -> Result<String, Failure> {
    let time = DateTime::parse_from_rfc3339(time)
        .map_err(|_| Failure::Format)?
        .to_utc();
    if time.timestamp() > now.timestamp() + 120 || time.timestamp() < 1_500_000_000 {
        return Err(Failure::Format);
    }
    Ok(time.to_rfc3339_opts(SecondsFormat::Nanos, true))
}

fn checked_price(price: f64, can_be_negative: bool) -> Result<f64, Failure> {
    if price.is_finite() && price.abs() < 1e12 && (can_be_negative || price > 0.0) {
        Ok(price)
    } else {
        Err(Failure::Format)
    }
}

fn read_json<T: for<'de> Deserialize<'de>>(body: &[u8]) -> Result<T, Failure> {
    serde_json::from_slice(body).map_err(|_| Failure::Format)
}

fn metal_quote(body: &[u8], expected: &str, now: DateTime<Utc>) -> Result<Data, Failure> {
    #[derive(Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct Metal {
        symbol: String,
        currency: String,
        price: f64,
        updated_at: String,
    }
    let metal: Metal = read_json(body)?;
    if metal.symbol != expected || metal.currency != "USD" {
        return Err(Failure::Format);
    }
    Ok(Data::quote(
        trade_time(&metal.updated_at, now)?,
        checked_price(metal.price, false)?,
    ))
}

fn trade_quote(body: &[u8], now: DateTime<Utc>) -> Result<Data, Failure> {
    #[derive(Deserialize)]
    struct Trade {
        time: String,
        price: String,
    }
    let trade: Trade = read_json(body)?;
    let price = trade.price.parse().map_err(|_| Failure::Format)?;
    Ok(Data::quote(
        trade_time(&trade.time, now)?,
        checked_price(price, false)?,
    ))
}

fn metal_history(body: &[u8], end: NaiveDate) -> Result<Points, Failure> {
    #[derive(Deserialize)]
    struct Average {
        day: String,
        avg_price: f64,
    }
    let rows: Vec<Average> = read_json(body)?;
    let mut points = Points::new();
    for row in rows {
        let day = NaiveDate::parse_from_str(&row.day, "%Y-%m-%d").map_err(|_| Failure::Format)?;
        if day >= end - Days::new(375) && day < end {
            points.insert(day.to_string(), checked_price(row.avg_price, false)?);
        }
    }
    Ok(points)
}

fn candles(body: &[u8], start: i64, end: i64, step: i64) -> Result<Points, Failure> {
    let items: Vec<(i64, f64, f64, f64, f64, f64)> = read_json(body)?;
    if items.len() > 300 {
        return Err(Failure::Format);
    }
    let mut points = Points::new();
    for (interval_start, low, high, open, close, volume) in items {
        if interval_start < start || interval_start >= end {
            continue;
        }
        if interval_start % step != 0
            || !(low > 0.0
                && low <= open
                && open <= high
                && low <= close
                && close <= high
                && volume >= 0.0)
        {
            return Err(Failure::Format);
        }
        // The persisted timestamp is the end of the completed candle.
        points.insert(
            epoch_iso(interval_start + step)?,
            checked_price(close, false)?,
        );
    }
    Ok(points)
}

fn daily_data(body: &[u8], feed: Feed, today: NaiveDate) -> Result<Data, Failure> {
    let csv = std::str::from_utf8(body).map_err(|_| Failure::Format)?;
    let mut lines = csv.trim_start_matches('\u{feff}').lines();
    let (column, series) = lines
        .next()
        .and_then(|line| line.split_once(','))
        .ok_or(Failure::Format)?;
    if !matches!(column, "observation_date" | "DATE") || series != feed.symbol {
        return Err(Failure::Format);
    }
    let mut points = Points::new();
    for line in lines.filter(|line| !line.trim().is_empty()) {
        let (date, value) = line.split_once(',').ok_or(Failure::Format)?;
        let date = NaiveDate::parse_from_str(date, "%Y-%m-%d").map_err(|_| Failure::Format)?;
        let value = value.trim();
        if matches!(value, "" | ".") || date < today - Days::new(375) {
            continue;
        }
        if date > today {
            return Err(Failure::Format);
        }
        let price = checked_price(
            value.parse().map_err(|_| Failure::Format)?,
            feed.id == "wti",
        )?;
        points.insert(date.to_string(), price);
    }
    let mut values = points.iter().rev();
    let (date, price) = values.next().ok_or(Failure::NoData)?;
    Ok(Data {
        quote: Some((date.clone(), *price)),
        previous: values.next().map(|(_, price)| *price),
        points,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    #[ignore = "needs HTTPS access to public market sources"]
    fn public_adapters_return_observed_prices() {
        let http = crate::market::transport::MarketHttp;
        for feed in FEEDS
            .into_iter()
            .filter(|feed| feed.provider != Provider::Ice)
        {
            let job = Job {
                feed,
                kind: Kind::Quote,
            };
            let data = feed
                .provider
                .fetch(&http, job, Utc::now(), None)
                .unwrap_or_else(|error| panic!("{}: {}", feed.id, error.code()));
            let (time, price) = data.quote.unwrap();
            assert!(price.is_finite());
            println!("{} {} {}", feed.id, time, price);
        }
    }

    #[test]
    fn validates_identity_timestamps_and_daily_reference() {
        let now = DateTime::parse_from_rfc3339("2026-11-30T12:00:00Z")
            .unwrap()
            .to_utc();
        let metal =
            br#"{"symbol":"XAG","currency":"USD","price":44,"updatedAt":"2026-11-30T11:59:40Z"}"#;
        assert!(metal_quote(metal, "XAU", now).is_err());
        assert_eq!(
            metal_quote(metal, "XAG", now).unwrap().quote.unwrap().1,
            44.0
        );
        let feed = FEEDS.iter().find(|feed| feed.id == "wti").unwrap();
        let data = daily_data(
            b"observation_date,DCOILWTICO\n2026-11-26,-5\n2026-11-27,.\n2026-11-30,4\n",
            *feed,
            now.date_naive(),
        )
        .unwrap();
        assert_eq!(data.quote, Some(("2026-11-30".to_owned(), 4.0)));
        assert_eq!(data.previous, Some(-5.0));
        assert!(daily_data(
            b"observation_date,CL\n2026-11-30,4",
            *feed,
            now.date_naive()
        )
        .is_err());
    }

    #[test]
    fn ignores_extra_and_unfinished_candles() {
        let data = b"[[0,1,3,1,2,4],[3600,1,3,1,2,4],[7200,1,3,1,3,4]]";
        let points = candles(data, 3600, 7200, 3600).unwrap();
        assert_eq!(points.into_values().collect::<Vec<_>>(), vec![2.0]);
    }
}
