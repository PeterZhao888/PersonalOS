CREATE TABLE profile (
    id TEXT PRIMARY KEY NOT NULL,
    display_name TEXT NOT NULL CHECK (length(trim(display_name)) > 0),
    bio TEXT,
    locale TEXT NOT NULL DEFAULT 'zh-CN',
    updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE profile_items (
    id TEXT PRIMARY KEY NOT NULL,
    profile_id TEXT NOT NULL REFERENCES profile(id) ON DELETE CASCADE,
    section TEXT NOT NULL,
    label TEXT NOT NULL,
    value TEXT NOT NULL,
    sensitivity TEXT NOT NULL CHECK (sensitivity IN ('ordinary','private','high')),
    updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE timeline_events (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('education','research','travel','career','achievement','personal','other')),
    date_start TEXT,
    date_end TEXT,
    date_precision TEXT NOT NULL CHECK (date_precision IN ('day','month','year','unknown')),
    status TEXT NOT NULL CHECK (status IN ('occurred','planned')),
    description TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK ((date_start IS NULL) = (date_precision = 'unknown')),
    CHECK (date_end IS NULL OR (date_start IS NOT NULL AND date_end >= date_start))
) STRICT;

CREATE TABLE projects (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('research','learning','personal','open_source','other')),
    status TEXT NOT NULL CHECK (status IN ('planned','active','paused','completed','archived')),
    summary TEXT,
    started_on TEXT,
    local_path TEXT,
    external_url TEXT,
    updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE project_logs (
    id TEXT PRIMARY KEY NOT NULL,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    kind TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL
) STRICT;

CREATE TABLE milestones (
    id TEXT PRIMARY KEY NOT NULL,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('pending','completed')),
    due_on TEXT,
    completed_on TEXT
) STRICT;

CREATE TABLE places (
    id TEXT PRIMARY KEY NOT NULL,
    city TEXT NOT NULL CHECK (length(trim(city)) > 0),
    country_code TEXT NOT NULL CHECK (country_code GLOB '[A-Z][A-Z]'),
    country_name TEXT NOT NULL,
    latitude REAL NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude REAL NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE visits (
    id TEXT PRIMARY KEY NOT NULL,
    place_id TEXT NOT NULL REFERENCES places(id) ON DELETE RESTRICT,
    date_start TEXT,
    date_end TEXT,
    date_precision TEXT NOT NULL CHECK (date_precision IN ('day','month','year','unknown')),
    status TEXT NOT NULL CHECK (status IN ('visited','planned','remote')),
    purpose TEXT,
    notes TEXT,
    CHECK ((date_start IS NULL) = (date_precision = 'unknown')),
    CHECK (date_end IS NULL OR (date_start IS NOT NULL AND date_end >= date_start))
) STRICT;

CREATE TABLE event_places (
    event_id TEXT REFERENCES timeline_events(id) ON DELETE CASCADE,
    place_id TEXT REFERENCES places(id) ON DELETE RESTRICT,
    PRIMARY KEY (event_id, place_id)
) STRICT, WITHOUT ROWID;

CREATE TABLE event_projects (
    event_id TEXT REFERENCES timeline_events(id) ON DELETE CASCADE,
    project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
    PRIMARY KEY (event_id, project_id)
) STRICT, WITHOUT ROWID;

CREATE TABLE memories (
    id TEXT PRIMARY KEY NOT NULL,
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    source TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('draft','confirmed','superseded','archived')),
    sensitivity TEXT NOT NULL CHECK (sensitivity IN ('ordinary','private','high')),
    supersedes_id TEXT REFERENCES memories(id) ON DELETE RESTRICT CHECK (supersedes_id != id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE goals (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    horizon TEXT NOT NULL CHECK (horizon IN ('short','long')),
    status TEXT NOT NULL CHECK (status IN ('planned','active','completed','archived')),
    due_on TEXT,
    notes TEXT,
    updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE interests (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    notes TEXT,
    updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE knowledge_notes (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    markdown TEXT NOT NULL,
    category TEXT NOT NULL,
    updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE attachments (
    id TEXT PRIMARY KEY NOT NULL,
    relative_path TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    mime_type TEXT,
    size_bytes INTEGER NOT NULL CHECK (size_bytes >= 0),
    created_at TEXT NOT NULL
) STRICT;

CREATE TABLE app_settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
) STRICT;

CREATE INDEX timeline_recent ON timeline_events(status, date_start DESC, updated_at DESC);
CREATE INDEX project_recent ON projects(updated_at DESC);
CREATE INDEX project_log_date ON project_logs(project_id, date DESC);
CREATE INDEX milestone_project ON milestones(project_id);
CREATE INDEX visit_status_place ON visits(status, place_id);
CREATE INDEX visit_place ON visits(place_id);
CREATE INDEX event_place_reverse ON event_places(place_id);
CREATE INDEX event_project_reverse ON event_projects(project_id);
CREATE INDEX memory_recent ON memories(status, updated_at DESC);
CREATE INDEX goal_recent ON goals(status, updated_at DESC);
