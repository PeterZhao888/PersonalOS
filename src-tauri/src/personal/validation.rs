use super::Failure;

pub fn text<'a>(value: &'a str, label: &'static str, max: usize) -> Result<&'a str, Failure> {
    let clean = value.trim();
    if clean.is_empty() || clean.len() > max || clean.contains('\0') {
        return Err(Failure::invalid(format!(
            "{label}不能为空，且须在长度限制内。"
        )));
    }
    Ok(clean)
}

pub fn optional<'a>(
    value: &'a Option<String>,
    label: &'static str,
    max: usize,
) -> Result<Option<&'a str>, Failure> {
    value
        .as_deref()
        .filter(|value| !value.trim().is_empty())
        .map(|value| text(value, label, max))
        .transpose()
}

pub fn choice(value: &str, allowed: &[&str], message: &'static str) -> Result<(), Failure> {
    if allowed.contains(&value) {
        Ok(())
    } else {
        Err(Failure::invalid(message))
    }
}

pub fn date(value: &str, precision: &str) -> bool {
    let bytes = value.as_bytes();
    let length = match precision {
        "year" => 4,
        "month" => 7,
        "day" => 10,
        _ => return false,
    };
    if bytes.len() != length
        || !bytes.iter().enumerate().all(|(index, byte)| {
            if index == 4 || index == 7 {
                *byte == b'-'
            } else {
                byte.is_ascii_digit()
            }
        })
    {
        return false;
    }
    let year: u32 = value[0..4].parse().unwrap_or(0);
    if year == 0 || length == 4 {
        return year != 0;
    }
    let month: usize = value[5..7].parse().unwrap_or(0);
    if !(1..=12).contains(&month) {
        return false;
    }
    if length == 7 {
        return true;
    }
    let day: u32 = value[8..10].parse().unwrap_or(0);
    let leap = year.is_multiple_of(4) && (!year.is_multiple_of(100) || year.is_multiple_of(400));
    let days = [
        31,
        if leap { 29 } else { 28 },
        31,
        30,
        31,
        30,
        31,
        31,
        30,
        31,
        30,
        31,
    ];
    (1..=days[month - 1]).contains(&day)
}

pub fn day(value: Option<&str>) -> Result<(), Failure> {
    if value.is_none_or(|value| date(value, "day")) {
        Ok(())
    } else {
        Err(Failure::invalid("请输入有效的完整日期。"))
    }
}

pub fn range(precision: &str, start: Option<&str>, end: Option<&str>) -> Result<(), Failure> {
    let valid = match (precision, start) {
        ("unknown", None) => end.is_none(),
        (_, Some(start)) => {
            date(start, precision) && end.is_none_or(|end| date(end, precision) && end >= start)
        }
        _ => false,
    };
    if valid {
        Ok(())
    } else {
        Err(Failure::invalid(
            "请按所选精度填写有效日期，结束时间须在开始时间之后或为同一天。",
        ))
    }
}

pub fn project_path(value: &str) -> bool {
    std::path::Path::new(value).is_absolute()
        && !value.starts_with(r"\\.\")
        && !value.starts_with(r"\\?\")
        && !value.chars().any(char::is_control)
}

pub fn project_url(value: &str) -> bool {
    !value.chars().any(char::is_control)
        && url::Url::parse(value).is_ok_and(|url| {
            matches!(url.scheme(), "https" | "http")
                && url.has_host()
                && url.username().is_empty()
                && url.password().is_none()
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_real_dates_and_partial_ranges() {
        assert!(date("2000-02-29", "day"));
        assert!(!date("1900-02-29", "day"));
        assert!(!date("2026-13", "month"));
        assert!(range("year", Some("2020"), Some("2022")).is_ok());
        assert!(range("month", Some("2022-06"), Some("2022-04")).is_err());
        assert!(range("unknown", None, Some("2020")).is_err());
    }
}
