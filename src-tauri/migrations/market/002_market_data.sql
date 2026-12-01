CREATE TABLE market_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    enabled INTEGER NOT NULL CHECK (enabled IN (0, 1)),
    refresh_minutes INTEGER NOT NULL CHECK (refresh_minutes BETWEEN 5 AND 60),
    rise_is_green INTEGER NOT NULL CHECK (rise_is_green IN (0, 1))
) STRICT;
INSERT INTO market_settings VALUES (1, 1, 5, 1);

CREATE TABLE market_history (
    instrument_id TEXT NOT NULL REFERENCES market_instruments(id) ON DELETE CASCADE,
    provider_id TEXT NOT NULL REFERENCES market_provider_preferences(provider_id) ON DELETE CASCADE,
    interval TEXT NOT NULL CHECK (interval IN ('hour', 'day')),
    observed_at TEXT NOT NULL,
    price REAL NOT NULL,
    PRIMARY KEY (instrument_id, provider_id, interval, observed_at)
) STRICT, WITHOUT ROWID;

CREATE TABLE market_checks (
    request_id TEXT PRIMARY KEY NOT NULL,
    provider_id TEXT NOT NULL REFERENCES market_provider_preferences(provider_id) ON DELETE CASCADE,
    attempted_at INTEGER NOT NULL,
    retry_after INTEGER NOT NULL DEFAULT 0,
    failure_count INTEGER NOT NULL DEFAULT 0,
    error_code TEXT
) STRICT, WITHOUT ROWID;
