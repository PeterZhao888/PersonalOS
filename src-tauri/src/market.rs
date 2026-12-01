mod credentials;
mod providers;
mod transport;

use crate::db::{open_database, query, MARKET_MIGRATIONS};
use chrono::{DateTime, Datelike, Days, NaiveDate, Timelike, Utc, Weekday};
use providers::{iso, Data, Failure, Feed, Job, Kind, MarketDataProvider, Provider, FEEDS};
use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use serde::{Deserialize, Serialize};
use std::{
    collections::HashSet,
    path::Path,
    sync::{Mutex, MutexGuard},
    time::Duration,
};
use transport::{MarketHttp, Transport};

type Result<T> = std::result::Result<T, &'static str>;
const DB_ERROR: &str = "market_storage";
const BUSY: &str = "market_busy";

#[derive(Deserialize)]
struct Instrument {
    id: String,
    symbol: String,
    name: String,
    category: String,
    currency: Option<String>,
    unit: String,
    basis: String,
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Preferences {
    enabled: bool,
    refresh_minutes: u16,
    rise_is_green: bool,
    instruments: Vec<Selection>,
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct Selection {
    id: String,
    enabled: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    preferences: Preferences,
    quotes: Vec<Quote>,
    providers: Vec<ProviderState>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Quote {
    instrument_id: &'static str,
    status: &'static str,
    price: Option<f64>,
    source: Option<String>,
    quote_timestamp: Option<String>,
    fetched_at: Option<String>,
    change_value: Option<f64>,
    change_percent: Option<f64>,
    sparkline: Vec<f64>,
    issue: Option<String>,
    history_revision: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ProviderState {
    id: &'static str,
    name: &'static str,
    status: String,
    last_success_at: Option<String>,
    key_configured: bool,
}

#[derive(Clone, Copy, Deserialize, Serialize, PartialEq)]
pub enum Range {
    #[serde(rename = "1D")]
    Day,
    #[serde(rename = "1W")]
    Week,
    #[serde(rename = "1M")]
    Month,
    #[serde(rename = "3M")]
    Quarter,
    #[serde(rename = "1Y")]
    Year,
}

impl Range {
    fn days(self) -> u64 {
        match self {
            Self::Day => 1,
            Self::Week => 7,
            Self::Month => 30,
            Self::Quarter => 90,
            Self::Year => 365,
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct History {
    points: Vec<Point>,
    ranges: Vec<Range>,
    interval: &'static str,
    issue: Option<String>,
}

#[derive(Serialize)]
struct Point {
    time: String,
    price: f64,
}

pub struct MarketService {
    connection: Mutex<Connection>,
    refresh_lock: Mutex<()>,
    credentials: credentials::Store,
    http: Box<dyn Transport>,
}

impl MarketService {
    pub fn open(directory: &Path, isolated: bool) -> Result<Self> {
        let mut connection = open_database(&directory.join("market-cache.db"), MARKET_MIGRATIONS)
            .map_err(|_| DB_ERROR)?;
        let instruments: Vec<Instrument> =
            serde_json::from_str(include_str!("../../src/features/world/instruments.json"))
                .map_err(|_| DB_ERROR)?;
        let transaction = connection
            .transaction_with_behavior(TransactionBehavior::Immediate)
            .map_err(|_| DB_ERROR)?;
        for (index, instrument) in instruments.iter().enumerate() {
            transaction.execute(
                "INSERT INTO market_instruments
                   (id, symbol, display_name, category, quote_currency, unit, basis, display_order)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
                 ON CONFLICT (id) DO UPDATE SET symbol=excluded.symbol, display_name=excluded.display_name,
                 category=excluded.category, quote_currency=excluded.quote_currency, unit=excluded.unit, basis=excluded.basis",
                params![instrument.id, instrument.symbol, instrument.name, instrument.category,
                    instrument.currency, instrument.unit, instrument.basis, index as i64],
            ).map_err(|_| DB_ERROR)?;
        }
        for provider in Provider::ALL {
            transaction.execute(
                "INSERT INTO market_provider_preferences (provider_id, refresh_interval_seconds, enabled)
                 VALUES (?1, ?2, ?3) ON CONFLICT (provider_id) DO NOTHING",
                params![provider.id(), provider.minimum(), provider != Provider::Ice],
            ).map_err(|_| DB_ERROR)?;
        }
        transaction.commit().map_err(|_| DB_ERROR)?;
        Ok(Self {
            connection: Mutex::new(connection),
            refresh_lock: Mutex::new(()),
            credentials: credentials::Store::new(isolated),
            http: Box::new(MarketHttp),
        })
    }

    fn db(&self) -> Result<MutexGuard<'_, Connection>> {
        self.connection.lock().map_err(|_| DB_ERROR)
    }

    pub fn snapshot(&self) -> Result<Snapshot> {
        let connection = self.db()?;
        let now = Utc::now();
        let preferences = preferences(&connection)?;
        let key = self.credentials.read();
        let mut quotes = Vec::new();
        for selection in preferences
            .instruments
            .iter()
            .filter(|item| preferences.enabled && item.enabled)
        {
            let feed = feed(&selection.id)?;
            quotes.push(load_quote(&connection, feed, &preferences, now)?);
        }
        let mut providers = Vec::new();
        for provider in Provider::ALL {
            let last_success_at: Option<String> = connection.query_row(
                "SELECT last_success_at FROM market_provider_preferences WHERE provider_id = ?1",
                [provider.id()], |row| row.get(0),
            ).map_err(|_| DB_ERROR)?;
            let issues = query(&connection,
                "SELECT request_id, error_code FROM market_checks WHERE provider_id = ?1 AND error_code IS NOT NULL ORDER BY attempted_at DESC",
                [provider.id()], |row| Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?)),
            ).map_err(|_| DB_ERROR)?;
            let status = if !preferences.enabled {
                "disabled"
            } else if provider == Provider::Ice {
                "unlicensed"
            } else if provider == Provider::Gold && key.is_err() {
                "credential_storage"
            } else if let Some((_, issue)) = issues.iter().find(|(id, _)| {
                preferences.instruments.iter().any(|item| {
                    item.enabled
                        && id
                            .split_once(':')
                            .is_some_and(|(instrument, _)| instrument == item.id)
                })
            }) {
                issue
            } else if last_success_at.is_some() {
                "ok"
            } else {
                "pending"
            };
            providers.push(ProviderState {
                id: provider.id(),
                name: provider.name(),
                status: status.to_owned(),
                last_success_at,
                key_configured: provider == Provider::Gold && matches!(key, Ok(Some(_))),
            });
        }
        Ok(Snapshot {
            preferences,
            quotes,
            providers,
        })
    }

    pub fn update(&self, preferences: Preferences) -> Result<Snapshot> {
        let ids = preferences
            .instruments
            .iter()
            .map(|item| item.id.as_str())
            .collect::<HashSet<_>>();
        if !(5..=60).contains(&preferences.refresh_minutes)
            || ids.len() != FEEDS.len()
            || preferences.instruments.len() != FEEDS.len()
            || FEEDS.iter().any(|feed| !ids.contains(feed.id))
        {
            return Err("invalid_market_preferences");
        }
        {
            let mut connection = self.db()?;
            let transaction = connection
                .transaction_with_behavior(TransactionBehavior::Immediate)
                .map_err(|_| DB_ERROR)?;
            transaction.execute("UPDATE market_settings SET enabled=?1, refresh_minutes=?2, rise_is_green=?3 WHERE id=1",
                params![preferences.enabled, preferences.refresh_minutes, preferences.rise_is_green]).map_err(|_| DB_ERROR)?;
            for (index, item) in preferences.instruments.iter().enumerate() {
                transaction
                    .execute(
                        "UPDATE market_instruments SET enabled=?1, display_order=?2 WHERE id=?3",
                        params![item.enabled, index as i64, item.id],
                    )
                    .map_err(|_| DB_ERROR)?;
            }
            transaction.commit().map_err(|_| DB_ERROR)?;
        }
        self.snapshot()
    }

    pub fn save_key(&self, key: Option<&str>) -> Result<Snapshot> {
        let _guard = self.refresh_lock.try_lock().map_err(|_| BUSY)?;
        self.credentials.save(key)?;
        let connection = self.db()?;
        connection.execute("DELETE FROM market_checks WHERE provider_id=?1 AND error_code=?2 AND request_id LIKE '%:day'",
            params![Provider::Gold.id(), "credentials"]).map_err(|_| DB_ERROR)?;
        drop(connection);
        self.snapshot()
    }

    pub fn clear(&self) -> Result<Snapshot> {
        let _guard = self.refresh_lock.try_lock().map_err(|_| BUSY)?;
        {
            let mut connection = self.db()?;
            let transaction = connection
                .transaction_with_behavior(TransactionBehavior::Immediate)
                .map_err(|_| DB_ERROR)?;
            transaction
                .execute_batch(
                    "DELETE FROM market_quotes_cache; DELETE FROM market_history;
                 UPDATE market_provider_preferences SET last_success_at=NULL;",
                )
                .map_err(|_| DB_ERROR)?;
            transaction.commit().map_err(|_| DB_ERROR)?;
        }
        self.snapshot()
    }

    pub fn history(&self, id: &str, range: Range) -> Result<History> {
        let feed = feed(id)?;
        let connection = self.db()?;
        let now = Utc::now();
        let (interval, ranges) = match feed.provider {
            Provider::Ice => {
                return Ok(History {
                    points: vec![],
                    ranges: vec![],
                    interval: "day",
                    issue: Some("unlicensed".into()),
                })
            }
            Provider::Coinbase => (
                if matches!(range, Range::Day | Range::Week) {
                    "hour"
                } else {
                    "day"
                },
                vec![
                    Range::Day,
                    Range::Week,
                    Range::Month,
                    Range::Quarter,
                    Range::Year,
                ],
            ),
            _ => (
                "day",
                vec![Range::Week, Range::Month, Range::Quarter, Range::Year],
            ),
        };
        if !ranges.contains(&range) {
            return Err("invalid_market_range");
        }
        let cutoff = if interval == "hour" {
            iso(now - Days::new(range.days()))
        } else {
            (now.date_naive() - Days::new(range.days())).to_string()
        };
        let points = query(&connection,
            "SELECT observed_at, price FROM market_history WHERE instrument_id=?1 AND provider_id=?2
             AND interval=?3 AND observed_at>=?4 ORDER BY observed_at",
            params![feed.id, feed.provider.id(), interval, cutoff],
            |row| Ok(Point { time: row.get(0)?, price: row.get(1)? }),
        ).map_err(|_| DB_ERROR)?;
        let issue = if points.len() > 1 {
            None
        } else if feed.provider == Provider::Gold
            && !matches!(self.credentials.read(), Ok(Some(_)))
        {
            Some("history_key_required".into())
        } else {
            check(
                &connection,
                Job {
                    feed,
                    kind: if feed.date_only {
                        Kind::Quote
                    } else if interval == "hour" {
                        Kind::Hour
                    } else {
                        Kind::Day
                    },
                },
            )?
            .error
        };
        Ok(History {
            points,
            ranges,
            interval,
            issue,
        })
    }

    pub fn refresh(&self, manual: bool, foreground: bool) -> Result<Snapshot> {
        let Ok(_guard) = self.refresh_lock.try_lock() else {
            return self.snapshot();
        };
        let configuration = {
            let connection = self.db()?;
            preferences(&connection)?
        };
        if !configuration.enabled {
            return self.snapshot();
        }
        let key = self.credentials.read().unwrap_or_default();
        let mut quotes = Vec::new();
        let mut history = Vec::new();
        for selection in configuration.instruments.iter().filter(|item| item.enabled) {
            let feed = feed(&selection.id)?;
            if feed.provider == Provider::Ice {
                continue;
            }
            quotes.push(Job {
                feed,
                kind: Kind::Quote,
            });
            if feed.provider == Provider::Coinbase {
                history.extend([
                    Job {
                        feed,
                        kind: Kind::Hour,
                    },
                    Job {
                        feed,
                        kind: Kind::Day,
                    },
                ]);
            } else if feed.provider == Provider::Gold && key.is_some() {
                history.push(Job {
                    feed,
                    kind: Kind::Day,
                });
            }
        }
        let interval = i64::from(configuration.refresh_minutes) * if foreground { 60 } else { 180 };
        for queue in [&quotes, &history] {
            for batch in queue.chunks(3) {
                let mut jobs = Vec::new();
                for job in batch {
                    if self.reserve(*job, manual, interval)? {
                        jobs.push(*job);
                    }
                }
                std::thread::scope(|scope| -> Result<()> {
                    let handles: Vec<_> = jobs
                        .iter()
                        .map(|&job| {
                            let key = key.as_deref();
                            (
                                job,
                                scope.spawn(move || {
                                    let result = job.feed.provider.fetch(
                                        self.http.as_ref(),
                                        job,
                                        Utc::now(),
                                        key,
                                    );
                                    if matches!(result, Err(Failure::Network | Failure::Server)) {
                                        std::thread::sleep(Duration::from_millis(700));
                                        return job.feed.provider.fetch(
                                            self.http.as_ref(),
                                            job,
                                            Utc::now(),
                                            key,
                                        );
                                    }
                                    result
                                }),
                            )
                        })
                        .collect();
                    for (job, task) in handles {
                        self.store(job, task.join().unwrap_or(Err(Failure::Format)))?;
                    }
                    Ok(())
                })?;
            }
        }
        self.snapshot()
    }

    fn reserve(&self, job: Job, manual: bool, interval: i64) -> Result<bool> {
        let connection = self.db()?;
        let now = Utc::now().timestamp();
        let provider = job.feed.provider;
        let check = check(&connection, job)?;
        let cooldown: Option<i64> = connection.query_row(
            "SELECT max(retry_after) FROM market_checks WHERE provider_id=?1 AND error_code='quota'
             AND (?2!='gold-api' OR (request_id LIKE '%:day')=?3)",
            params![provider.id(), provider.id(), job.protected()], |row| row.get(0),
        ).map_err(|_| DB_ERROR)?;
        let floor = job.minimum();
        let interval = if manual { floor } else { interval.max(floor) };
        if !due(
            now,
            check.attempted,
            interval,
            check.retry_after.max(cooldown.unwrap_or_default()),
        ) {
            return Ok(false);
        }
        let enabled: bool = connection.query_row(
            "SELECT s.enabled AND i.enabled FROM market_settings s JOIN market_instruments i ON i.id=?1 WHERE s.id=1",
            [job.feed.id], |row| row.get(0),
        ).map_err(|_| DB_ERROR)?;
        if !enabled {
            return Ok(false);
        }
        connection
            .execute(
                "INSERT INTO market_checks(request_id, provider_id, attempted_at) VALUES(?1,?2,?3)
             ON CONFLICT(request_id) DO UPDATE SET attempted_at=excluded.attempted_at",
                params![job.key(), provider.id(), now],
            )
            .map_err(|_| DB_ERROR)?;
        Ok(true)
    }

    fn store(&self, job: Job, result: std::result::Result<Data, Failure>) -> Result<()> {
        let mut connection = self.db()?;
        let transaction = connection
            .transaction_with_behavior(TransactionBehavior::Immediate)
            .map_err(|_| DB_ERROR)?;
        let feed = job.feed;
        let now = Utc::now();
        let previous = check(&transaction, job)?;
        let mut result = result;
        if let Ok(data) = &result {
            if let Some((observed, _)) = &data.quote {
                let cached: Option<String> = transaction.query_row(
                    "SELECT quote_timestamp FROM market_quotes_cache WHERE instrument_id=?1 AND provider_id=?2",
                    params![feed.id, feed.provider.id()], |row| row.get(0),
                ).optional().map_err(|_| DB_ERROR)?;
                if cached.as_ref().is_some_and(|cached| observed < cached) {
                    result = Err(Failure::NoData);
                }
            }
        }
        match result {
            Ok(data) => {
                let provider = feed.provider.id();
                let fetched = iso(now);
                if let Some((time, price)) = data.quote {
                    let (change, percent) = difference(price, data.previous);
                    transaction.execute(
                        "INSERT INTO market_quotes_cache
                         (instrument_id, provider_id, price, currency, unit, change_value, change_percent, quote_timestamp, fetched_at, status, source_label)
                         SELECT id, ?2, ?3, quote_currency, unit, ?4, ?5, ?6, ?7, ?8, ?9 FROM market_instruments WHERE id=?1
                         ON CONFLICT(instrument_id,provider_id) DO UPDATE SET price=excluded.price, currency=excluded.currency,
                         unit=excluded.unit, change_value=excluded.change_value, change_percent=excluded.change_percent,
                         quote_timestamp=excluded.quote_timestamp, fetched_at=excluded.fetched_at,
                         status=excluded.status, source_label=excluded.source_label",
                        params![feed.id, provider, price, change, percent, time, fetched, if feed.date_only { "Delayed" } else { "Live" }, feed.source],
                    ).map_err(|_| DB_ERROR)?;
                }
                if !data.points.is_empty() {
                    let interval = if job.kind == Kind::Hour {
                        "hour"
                    } else {
                        "day"
                    };
                    let retain = if job.kind == Kind::Hour { 10 } else { 380 };
                    let cutoff = (now.date_naive() - Days::new(retain)).to_string();
                    transaction.execute(
                        "DELETE FROM market_history WHERE instrument_id=?1 AND provider_id=?2 AND interval=?3 AND observed_at<?4",
                        params![feed.id, provider, interval, cutoff],
                    ).map_err(|_| DB_ERROR)?;
                    let mut insert = transaction.prepare(
                        "INSERT INTO market_history VALUES(?1,?2,?3,?4,?5)
                         ON CONFLICT(instrument_id,provider_id,interval,observed_at) DO UPDATE SET price=excluded.price",
                    ).map_err(|_| DB_ERROR)?;
                    for (time, price) in data.points {
                        insert
                            .execute(params![feed.id, provider, interval, time, price])
                            .map_err(|_| DB_ERROR)?;
                    }
                }
                transaction.execute("UPDATE market_checks SET retry_after=0, failure_count=0, error_code=NULL WHERE request_id=?1",
                    [job.key()]).map_err(|_| DB_ERROR)?;
                transaction.execute("UPDATE market_provider_preferences SET last_success_at=?2 WHERE provider_id=?1",
                    params![provider, fetched]).map_err(|_| DB_ERROR)?;
            }
            Err(error) => {
                let attempts = previous.failures.saturating_add(1).min(8);
                let delay = match error {
                    Failure::Quota(seconds) => seconds,
                    Failure::Access | Failure::Credentials => 3600,
                    _ => 60_i64 * (1 << attempts.min(5)),
                };
                transaction.execute("UPDATE market_checks SET retry_after=?2, failure_count=?3, error_code=?4 WHERE request_id=?1",
                    params![job.key(), now.timestamp().saturating_add(delay), attempts, error.code()]).map_err(|_| DB_ERROR)?;
            }
        }
        transaction.commit().map_err(|_| DB_ERROR)
    }
}

fn feed(id: &str) -> Result<Feed> {
    FEEDS
        .iter()
        .find(|feed| feed.id == id)
        .copied()
        .ok_or("unknown_instrument")
}

fn preferences(connection: &Connection) -> Result<Preferences> {
    let (enabled, refresh_minutes, rise_is_green) = connection
        .query_row(
            "SELECT enabled, refresh_minutes, rise_is_green FROM market_settings WHERE id=1",
            [],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
        )
        .map_err(|_| DB_ERROR)?;
    let instruments = query(
        connection,
        "SELECT id, enabled FROM market_instruments ORDER BY display_order, id",
        [],
        |row| {
            Ok(Selection {
                id: row.get(0)?,
                enabled: row.get(1)?,
            })
        },
    )
    .map_err(|_| DB_ERROR)?;
    Ok(Preferences {
        enabled,
        refresh_minutes,
        rise_is_green,
        instruments,
    })
}

#[derive(Default)]
struct Check {
    attempted: i64,
    retry_after: i64,
    failures: u32,
    error: Option<String>,
}

fn check(connection: &Connection, job: Job) -> Result<Check> {
    connection.query_row("SELECT attempted_at, retry_after, failure_count, error_code FROM market_checks WHERE request_id=?1",
        [job.key()], |row| Ok(Check { attempted: row.get(0)?, retry_after: row.get(1)?, failures: row.get(2)?, error: row.get(3)? }),
    ).optional().map(|item| item.unwrap_or_default()).map_err(|_| DB_ERROR)
}

fn due(now: i64, attempted: i64, interval: i64, cooldown: i64) -> bool {
    now >= cooldown && (attempted > now + 120 || now.saturating_sub(attempted) >= interval)
}

fn difference(price: f64, reference: Option<f64>) -> (Option<f64>, Option<f64>) {
    let Some(reference) = reference else {
        return (None, None);
    };
    let change = price - reference;
    (
        Some(change),
        (reference > 0.0)
            .then(|| change / reference * 100.0)
            .filter(|value| value.is_finite()),
    )
}

fn load_quote(
    connection: &Connection,
    feed: Feed,
    preferences: &Preferences,
    now: DateTime<Utc>,
) -> Result<Quote> {
    let mut quote = connection
        .query_row(
            "SELECT price, source_label, quote_timestamp, fetched_at, change_value, change_percent
         FROM market_quotes_cache WHERE instrument_id=?1 AND provider_id=?2",
            params![feed.id, feed.provider.id()],
            |row| {
                Ok(Quote {
                    instrument_id: feed.id,
                    status: "Unavailable",
                    price: row.get(0)?,
                    source: row.get(1)?,
                    quote_timestamp: row.get(2)?,
                    fetched_at: row.get(3)?,
                    change_value: row.get(4)?,
                    change_percent: row.get(5)?,
                    sparkline: vec![],
                    issue: None,
                    history_revision: 0,
                })
            },
        )
        .optional()
        .map_err(|_| DB_ERROR)?
        .unwrap_or(Quote {
            instrument_id: feed.id,
            status: "Unavailable",
            price: None,
            source: None,
            quote_timestamp: None,
            fetched_at: None,
            change_value: None,
            change_percent: None,
            sparkline: vec![],
            issue: None,
            history_revision: 0,
        });
    quote.issue = if feed.provider == Provider::Ice {
        Some("unlicensed".into())
    } else {
        check(
            connection,
            Job {
                feed,
                kind: Kind::Quote,
            },
        )?
        .error
    };
    quote.history_revision = if feed.date_only {
        check(
            connection,
            Job {
                feed,
                kind: Kind::Quote,
            },
        )?
        .attempted
    } else {
        check(
            connection,
            Job {
                feed,
                kind: Kind::Day,
            },
        )?
        .attempted
        .max(
            check(
                connection,
                Job {
                    feed,
                    kind: Kind::Hour,
                },
            )?
            .attempted,
        )
    };
    let (Some(price), Some(observed), Some(fetched)) =
        (quote.price, &quote.quote_timestamp, &quote.fetched_at)
    else {
        return Ok(quote);
    };
    let cutoff = (now.date_naive() - Days::new(14)).to_string();
    let history = query(connection, "SELECT observed_at, price FROM market_history
        WHERE instrument_id=?1 AND provider_id=?2 AND interval='day' AND observed_at>=?3 ORDER BY observed_at DESC LIMIT 14",
        params![feed.id, feed.provider.id(), cutoff], |row| Ok((row.get::<_, String>(0)?, row.get::<_, f64>(1)?)),
    ).map_err(|_| DB_ERROR)?;
    quote.sparkline = history.iter().rev().map(|(_, price)| *price).collect();
    if !feed.date_only {
        let reference = if feed.provider == Provider::Coinbase {
            DateTime::parse_from_rfc3339(observed)
                .ok()
                .and_then(|time| {
                    let midnight = time.to_utc().date_naive().and_hms_opt(0, 0, 0)?.and_utc();
                    history
                        .iter()
                        .find(|(date, _)| *date == iso(midnight))
                        .map(|(_, price)| *price)
                })
        } else {
            observed.get(..10).and_then(|day| {
                history
                    .iter()
                    .find(|(date, _)| date.as_str() < day)
                    .map(|(_, price)| *price)
            })
        };
        (quote.change_value, quote.change_percent) = difference(price, reference);
    }
    let age = |time: &str| {
        DateTime::parse_from_rfc3339(time)
            .ok()
            .map(|value| (now - value.to_utc()).num_seconds())
            .unwrap_or(i64::MAX)
    };
    let cache_max = if feed.date_only {
        14_400
    } else {
        (i64::from(preferences.refresh_minutes) * 180 + 60).max(1200)
    };
    let age_limit = if feed.id == "usdcny" {
        14
    } else if feed.id == "wti" {
        10
    } else {
        7
    };
    let old_date = feed.date_only
        && NaiveDate::parse_from_str(observed, "%Y-%m-%d").map_or(true, |date| {
            (now.date_naive() - date).num_days() > age_limit
        });
    let closed = session_closed(feed, now);
    quote.status = if quote.issue.is_some() || age(fetched) > cache_max || old_date {
        "Stale"
    } else if closed {
        "Closed"
    } else if feed.date_only {
        "Delayed"
    } else if age(observed) <= 600 {
        "Live"
    } else {
        "Stale"
    };
    Ok(quote)
}

fn session_closed(feed: Feed, now: DateTime<Utc>) -> bool {
    if !matches!(feed.id, "sp500" | "nasdaq" | "vix") {
        return false;
    }
    // Use US Eastern wall time for the equity regular session, including normal DST changes.
    let year = now.year();
    let sunday = |month, first| {
        let date = NaiveDate::from_ymd_opt(year, month, first).unwrap();
        date + Days::new(u64::from((7 - date.weekday().num_days_from_sunday()) % 7))
    };
    let starts = sunday(3, 8).and_hms_opt(7, 0, 0).unwrap().and_utc();
    let ends = sunday(11, 1).and_hms_opt(6, 0, 0).unwrap().and_utc();
    let eastern = now - chrono::Duration::hours(if now >= starts && now < ends { 4 } else { 5 });
    let day = eastern.weekday();
    let minutes = eastern.hour() * 60 + eastern.minute();
    if matches!(day, Weekday::Sat | Weekday::Sun) {
        return true;
    }
    if feed.id == "vix" {
        return !(195..565).contains(&minutes) && !(570..975).contains(&minutes);
    }
    // Published NYSE and Nasdaq U.S. cash-equity calendars, in MMDD form.
    let month_day = eastern.month() * 100 + eastern.day();
    let (holidays, early): (&[u32], &[u32]) = match eastern.year() {
        2026 => (
            &[101, 119, 216, 403, 525, 619, 703, 907, 1126, 1225],
            &[1127, 1224],
        ),
        2027 => (
            &[101, 118, 215, 326, 531, 618, 705, 906, 1125, 1224],
            &[1126],
        ),
        _ => (&[], &[]),
    };
    let close = if early.contains(&month_day) { 780 } else { 960 };
    holidays.contains(&month_day) || !(570..close).contains(&minutes)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use url::Url;

    struct FakeHttp(Option<Failure>);

    impl Transport for FakeHttp {
        fn get(&self, url: &Url, _: Option<&str>) -> std::result::Result<Vec<u8>, Failure> {
            if let Some(error) = self.0 {
                return Err(error);
            }
            let today = Utc::now().date_naive();
            if url.path().ends_with("fredgraph.csv") {
                let series = url.query_pairs().find(|(name, _)| name == "id").unwrap().1;
                return Ok(format!(
                    "observation_date,{series}\n{},100\n{today},105\n",
                    today - Days::new(1)
                )
                .into_bytes());
            }
            Err(Failure::Network)
        }
    }

    #[test]
    fn persists_quotas_and_price_across_reopen_without_touching_personal_data() {
        let path = std::env::temp_dir().join(format!("personalos-market-{}", uuid::Uuid::new_v4()));
        fs::create_dir(&path).unwrap();
        let mut service = MarketService::open(&path, true).unwrap();
        let initial = service.snapshot().unwrap();
        assert!(initial
            .quotes
            .iter()
            .all(|quote| quote.status == "Unavailable" && quote.price.is_none()));
        let mut prefs = initial.preferences;
        prefs
            .instruments
            .iter_mut()
            .for_each(|item| item.enabled = item.id == "sp500");
        service.update(prefs).unwrap();
        service.http = Box::new(FakeHttp(None));
        let snapshot = service.refresh(true, true).unwrap();
        assert_eq!(snapshot.quotes[0].price, Some(105.0));
        assert_eq!(snapshot.quotes[0].change_percent, Some(5.0));
        assert_eq!(
            service.history("sp500", Range::Month).unwrap().points.len(),
            2
        );
        assert_eq!(
            service.refresh(true, true).unwrap().quotes[0].price,
            Some(105.0)
        );
        service
            .db()
            .unwrap()
            .execute("UPDATE market_checks SET attempted_at=0", [])
            .unwrap();
        service.http = Box::new(FakeHttp(Some(Failure::Network)));
        let offline = service.refresh(true, true).unwrap();
        assert_eq!(offline.quotes[0].status, "Stale");
        assert_eq!(offline.quotes[0].price, Some(105.0));
        service
            .db()
            .unwrap()
            .execute("UPDATE market_checks SET attempted_at=0, retry_after=0", [])
            .unwrap();
        service.http = Box::new(FakeHttp(Some(Failure::Quota(600))));
        let snapshot = service.refresh(true, true).unwrap();
        assert_eq!(snapshot.quotes[0].status, "Stale");
        assert_eq!(snapshot.quotes[0].price, Some(105.0));
        drop(service);
        let service = MarketService::open(&path, true).unwrap();
        let snapshot = service.snapshot().unwrap();
        assert_eq!(snapshot.quotes[0].issue.as_deref(), Some("quota"));
        assert_eq!(snapshot.quotes[0].price, Some(105.0));
        assert!(!service
            .reserve(
                Job {
                    feed: feed("nasdaq").unwrap(),
                    kind: Kind::Quote
                },
                true,
                300
            )
            .unwrap());
        assert_eq!(service.clear().unwrap().quotes[0].status, "Unavailable");
        assert_eq!(
            service.history("sp500", Range::Month).unwrap().points.len(),
            0
        );
        assert!(!path.join("personalos.db").exists());
        drop(service);
        fs::remove_dir_all(path).unwrap();
    }

    #[test]
    fn computes_change_without_a_misleading_percent_for_negative_oil() {
        assert_eq!(difference(-5.0, Some(-10.0)), (Some(5.0), None));
        assert_eq!(difference(100.0, Some(80.0)), (Some(20.0), Some(25.0)));
        assert!(!due(3600, 1, 3600, 0));
        assert!(!due(3601, 1, 3600, 3700));
        assert!(due(3700, 1, 3600, 3700));
    }

    #[test]
    fn distinguishes_equity_holidays_early_closes_and_vix_sessions() {
        let at = |text| DateTime::parse_from_rfc3339(text).unwrap().to_utc();
        let equity = feed("sp500").unwrap();
        let vix = feed("vix").unwrap();
        assert!(session_closed(equity, at("2026-11-26T16:00:00Z")));
        assert!(!session_closed(equity, at("2026-11-27T17:59:00Z")));
        assert!(session_closed(equity, at("2026-11-27T18:00:00Z")));
        assert!(!session_closed(equity, at("2026-06-01T13:30:00Z")));
        assert!(session_closed(vix, at("2026-11-30T14:27:00Z")));
    }
}
