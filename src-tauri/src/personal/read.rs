use super::models::*;
use crate::db::query;
use rusqlite::{Connection, OptionalExtension, Result, Row};
use std::collections::HashMap;

fn links(connection: &Connection, sql: &str) -> Result<HashMap<String, Vec<String>>> {
    let pairs = query(connection, sql, [], |row| Ok((row.get(0)?, row.get(1)?)))?;
    let mut grouped: HashMap<String, Vec<String>> = HashMap::new();
    for (event, target) in pairs {
        grouped.entry(event).or_default().push(target);
    }
    Ok(grouped)
}

fn project(row: &Row<'_>) -> Result<Project> {
    Ok(Project {
        id: row.get(0)?,
        title: row.get(1)?,
        category: row.get(2)?,
        status: row.get(3)?,
        summary: row.get(4)?,
        started_on: row.get(5)?,
    })
}

pub fn records(connection: &Connection, request: Read) -> Result<Records> {
    Ok(match request {
        Read::Profile => {
            let mut profile = connection.query_row(
                "SELECT id, display_name, bio FROM profile ORDER BY updated_at DESC, id LIMIT 1", [],
                |row| Ok(Profile { id: row.get(0)?, display_name: row.get(1)?, bio: row.get(2)?, items: Vec::new() }),
            ).optional()?;
            if let Some(profile) = &mut profile {
                profile.items = query(connection,
                    "SELECT id, section, label, value, sensitivity FROM profile_items WHERE profile_id = ?1 ORDER BY rowid",
                    [&profile.id],
                    |row| Ok(ProfileItem { id: Some(row.get(0)?), section: row.get(1)?, label: row.get(2)?, value: row.get(3)?, sensitivity: row.get(4)? }),
                )?;
            }
            Records::Profile(profile)
        }
        Read::Projects => Records::Projects(query(connection,
            "SELECT id, title, category, status, summary, started_on FROM projects
             ORDER BY status = 'archived', updated_at DESC, id", [], project,
        )?),
        Read::Project { id } => {
            let input = connection.query_row(
                "SELECT title, category, status, summary, started_on, local_path, external_url, body_markdown FROM projects WHERE id = ?1",
                [&id],
                |row| Ok(ProjectInput { title: row.get(0)?, category: row.get(1)?, status: row.get(2)?,
                    summary: row.get(3)?, started_on: row.get(4)?, local_path: row.get(5)?,
                    external_url: row.get(6)?, body_markdown: row.get(7)? }),
            )?;
            let logs = query(connection,
                "SELECT id, date, kind, content FROM project_logs WHERE project_id = ?1 ORDER BY date DESC, created_at DESC, id",
                [&id], |row| Ok(ProjectLog { id: row.get(0)?, input: LogInput { date: row.get(1)?, kind: row.get(2)?, content: row.get(3)? } }),
            )?;
            let milestones = query(connection,
                "SELECT id, title, status, due_on, completed_on FROM milestones WHERE project_id = ?1 ORDER BY status = 'completed', due_on IS NULL, due_on, id",
                [&id], |row| Ok(Milestone { id: row.get(0)?, input: MilestoneInput { title: row.get(1)?, status: row.get(2)?, due_on: row.get(3)? }, completed_on: row.get(4)? }),
            )?;
            Records::Project(ProjectDetail { id, input, logs, milestones })
        }
        Read::Timeline => {
            let mut projects = links(connection, "SELECT event_id, project_id FROM event_projects ORDER BY project_id")?;
            let mut places = links(connection, "SELECT event_id, place_id FROM event_places ORDER BY place_id")?;
            Records::Timeline(query(connection,
                "SELECT id, title, category, status, date_start, date_end, date_precision, description
                 FROM timeline_events ORDER BY date_start DESC, updated_at DESC, id",
                [], |row| {
                    let id: String = row.get(0)?;
                    let input = EventInput {
                        title: row.get(1)?, category: row.get(2)?, status: row.get(3)?,
                        date_start: row.get(4)?, date_end: row.get(5)?, date_precision: row.get(6)?, description: row.get(7)?,
                        project_ids: projects.remove(&id).unwrap_or_default(), place_ids: places.remove(&id).unwrap_or_default(),
                    };
                    Ok(Event { id, input })
                },
            )?)
        }
        Read::Travel => Records::Travel(Travel {
            places: query(connection,
                "SELECT id, city, country_code, country_name, latitude, longitude FROM places ORDER BY country_code, city, id",
                [], |row| Ok(Place { id: row.get(0)?, input: PlaceInput {
                    city: row.get(1)?, country_code: row.get(2)?, country_name: row.get(3)?, latitude: row.get(4)?, longitude: row.get(5)?,
                } }),
            )?,
            visits: query(connection,
                "SELECT id, place_id, date_start, date_end, date_precision, status, purpose, notes
                 FROM visits ORDER BY date_start DESC, id",
                [], |row| Ok(Visit { id: row.get(0)?, place_id: row.get(1)?, input: VisitInput {
                    date_start: row.get(2)?, date_end: row.get(3)?, date_precision: row.get(4)?,
                    status: row.get(5)?, purpose: row.get(6)?, notes: row.get(7)?,
                } }),
            )?,
            events: query(connection,
                "SELECT p.place_id, e.id, e.title, e.date_start, e.status FROM event_places p
                 JOIN timeline_events e ON e.id = p.event_id ORDER BY e.date_start DESC, e.id",
                [], |row| Ok(PlaceEvent { place_id: row.get(0)?, id: row.get(1)?, title: row.get(2)?, date_start: row.get(3)?, status: row.get(4)? }),
            )?,
        }),
        Read::DisplayScale => Records::DisplayScale(display_scale(connection)?),
    })
}

pub fn display_scale(connection: &Connection) -> Result<u16> {
    let value: Option<String> = connection
        .query_row(
            "SELECT value FROM app_settings WHERE key = 'display_scale'",
            [],
            |row| row.get(0),
        )
        .optional()?;
    Ok(value
        .and_then(|value| value.parse().ok())
        .filter(|scale| super::SCALES.contains(scale))
        .unwrap_or(100))
}
