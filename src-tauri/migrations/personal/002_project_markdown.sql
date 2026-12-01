ALTER TABLE projects ADD COLUMN body_markdown TEXT NOT NULL DEFAULT '';

CREATE INDEX city_country_name ON places(country_code, city COLLATE NOCASE);
CREATE INDEX project_milestones_due ON milestones(project_id, due_on);
