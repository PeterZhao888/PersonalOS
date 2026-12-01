ALTER TABLE visits ADD COLUMN updated_at TEXT;

ALTER TABLE memories ADD COLUMN tags TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(tags) AND json_type(tags) = 'array');
ALTER TABLE memories ADD COLUMN import_id TEXT;
ALTER TABLE memories ADD COLUMN project_id TEXT REFERENCES projects(id) ON DELETE SET NULL;
CREATE INDEX memory_project ON memories(project_id);
CREATE INDEX memory_import_id ON memories(import_id) WHERE import_id IS NOT NULL;
CREATE INDEX memory_title ON memories(category, title COLLATE NOCASE);
CREATE INDEX memory_replaces ON memories(supersedes_id);

ALTER TABLE knowledge_notes ADD COLUMN tags TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(tags) AND json_type(tags) = 'array');
ALTER TABLE knowledge_notes ADD COLUMN project_id TEXT REFERENCES projects(id) ON DELETE SET NULL;
ALTER TABLE knowledge_notes ADD COLUMN sensitivity TEXT NOT NULL DEFAULT 'ordinary' CHECK (sensitivity IN ('ordinary','private','high'));
CREATE INDEX knowledge_project ON knowledge_notes(project_id);

ALTER TABLE interests ADD COLUMN tags TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(tags) AND json_type(tags) = 'array');
ALTER TABLE interests ADD COLUMN rating TEXT;
ALTER TABLE interests ADD COLUMN recorded_on TEXT;

DROP INDEX goal_recent;
ALTER TABLE goals RENAME TO goals_v2;
CREATE TABLE goals (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    horizon TEXT NOT NULL CHECK (horizon IN ('short','medium','long')),
    status TEXT NOT NULL CHECK (status IN ('planned','active','completed','paused','archived')),
    due_on TEXT,
    notes TEXT,
    updated_at TEXT NOT NULL,
    started_on TEXT,
    project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
    progress INTEGER CHECK (progress BETWEEN 0 AND 100),
    CHECK (started_on IS NULL OR due_on IS NULL OR due_on >= started_on)
) STRICT;
INSERT INTO goals (id,title,category,horizon,status,due_on,notes,updated_at)
SELECT id,title,category,horizon,status,due_on,notes,updated_at FROM goals_v2;
DROP TABLE goals_v2;
CREATE INDEX goal_recent ON goals(status, updated_at DESC);
CREATE INDEX goal_project ON goals(project_id);
CREATE TABLE goal_milestones (
    id TEXT PRIMARY KEY NOT NULL,
    goal_id TEXT NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
    title TEXT NOT NULL CHECK (length(trim(title)) > 0),
    due_on TEXT,
    completed INTEGER NOT NULL CHECK (completed IN (0,1)),
    position INTEGER NOT NULL
) STRICT;
CREATE INDEX goal_milestone_order ON goal_milestones(goal_id, position);

CREATE TABLE note_attachments (
    attachment_id TEXT PRIMARY KEY NOT NULL REFERENCES attachments(id) ON DELETE CASCADE,
    note_id TEXT NOT NULL REFERENCES knowledge_notes(id) ON DELETE CASCADE,
    content BLOB NOT NULL
) STRICT;
CREATE INDEX note_attachment_note ON note_attachments(note_id);
CREATE TRIGGER cleanup_note_attachment AFTER DELETE ON note_attachments BEGIN
    DELETE FROM attachments WHERE id = OLD.attachment_id;
END;

CREATE TABLE project_files (
    id TEXT PRIMARY KEY NOT NULL,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    label TEXT NOT NULL CHECK (length(trim(label)) > 0),
    local_path TEXT NOT NULL,
    UNIQUE (project_id, local_path)
) STRICT;
