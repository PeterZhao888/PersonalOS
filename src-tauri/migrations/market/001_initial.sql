CREATE TABLE market_instruments (
    id TEXT PRIMARY KEY NOT NULL,
    symbol TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    category TEXT NOT NULL,
    quote_currency TEXT,
    unit TEXT NOT NULL,
    basis TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1)),
    display_order INTEGER NOT NULL
) STRICT;

CREATE TABLE market_provider_preferences (
    provider_id TEXT PRIMARY KEY NOT NULL,
    refresh_interval_seconds INTEGER NOT NULL CHECK (refresh_interval_seconds > 0),
    enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1)),
    last_success_at TEXT
) STRICT;

CREATE TABLE market_quotes_cache (
    instrument_id TEXT NOT NULL REFERENCES market_instruments(id) ON DELETE CASCADE,
    provider_id TEXT NOT NULL REFERENCES market_provider_preferences(provider_id) ON DELETE CASCADE,
    price REAL NOT NULL,
    currency TEXT,
    unit TEXT NOT NULL,
    change_value REAL,
    change_percent REAL,
    quote_timestamp TEXT NOT NULL,
    fetched_at TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('Live','Delayed','Closed','Stale')),
    source_label TEXT NOT NULL,
    PRIMARY KEY (instrument_id, provider_id)
) STRICT, WITHOUT ROWID;
