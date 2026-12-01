use rusqlite::{Connection, OptionalExtension, Params, Result, Row, TransactionBehavior};
use serde::Serialize;
use std::{path::Path, sync::Mutex, time::Duration};

pub(crate) const PERSONAL_MIGRATIONS: &[&str] = &[
    include_str!("../migrations/personal/001_initial.sql"),
    include_str!("../migrations/personal/002_project_markdown.sql"),
    include_str!("../migrations/personal/003_digital_assets.sql"),
];
pub const MARKET_MIGRATIONS: &[&str] = &[
    include_str!("../migrations/market/001_initial.sql"),
    include_str!("../migrations/market/002_market_data.sql"),
];

pub fn open_database(path: &Path, migrations: &[&str]) -> Result<Connection> {
    let mut connection = Connection::open(path)?;
    connection.busy_timeout(Duration::from_secs(5))?;
    connection.pragma_update(None, "foreign_keys", "ON")?;
    connection.pragma_update(None, "journal_mode", "WAL")?;
    migrate(&mut connection, migrations)?;
    Ok(connection)
}

pub(crate) fn migrate(connection: &mut Connection, migrations: &[&str]) -> Result<()> {
    let transaction = connection.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let version: i64 = transaction.pragma_query_value(None, "user_version", |row| row.get(0))?;
    let version = usize::try_from(version).map_err(|_| rusqlite::Error::InvalidQuery)?;
    if version > migrations.len() {
        return Err(rusqlite::Error::InvalidQuery);
    }
    for (index, sql) in migrations.iter().enumerate().skip(version) {
        transaction.execute_batch(sql)?;
        transaction.pragma_update(None, "user_version", (index + 1) as i64)?;
    }
    transaction.commit()
}

pub struct PersonalRepository {
    pub(crate) connection: Mutex<Connection>,
    pub(crate) data_directory: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Workspace {
    profile: Option<Profile>,
    counts: Counts,
    projects: Vec<Project>,
    project_statuses: Vec<ProjectStatus>,
    events: Vec<Record>,
    memories: Vec<Record>,
    goals: Vec<Record>,
    data_directory: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Profile {
    display_name: String,
    bio: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Counts {
    projects: i64,
    visited_cities: i64,
    visited_countries: i64,
    visit_count: i64,
    memories: i64,
}

#[derive(Serialize)]
struct Record {
    id: String,
    title: String,
    detail: Option<String>,
}

#[derive(Serialize)]
struct Project {
    #[serde(flatten)]
    record: Record,
    category: String,
    status: String,
}

#[derive(Serialize)]
struct ProjectStatus {
    status: String,
    count: i64,
}

fn record(row: &Row<'_>) -> Result<Record> {
    Ok(Record {
        id: row.get(0)?,
        title: row.get(1)?,
        detail: row.get(2)?,
    })
}

pub(crate) fn query<T>(
    connection: &Connection,
    sql: &str,
    params: impl Params,
    map: impl FnMut(&Row<'_>) -> Result<T>,
) -> Result<Vec<T>> {
    let mut statement = connection.prepare(sql)?;
    let rows = statement.query_map(params, map)?;
    rows.collect()
}

impl PersonalRepository {
    pub fn open(directory: &Path) -> Result<Self> {
        Ok(Self {
            connection: Mutex::new(open_database(
                &directory.join("personalos.db"),
                PERSONAL_MIGRATIONS,
            )?),
            data_directory: directory.to_string_lossy().into_owned(),
        })
    }

    pub fn summary(&self) -> Result<Workspace> {
        let mut connection = self
            .connection
            .lock()
            .map_err(|_| rusqlite::Error::InvalidQuery)?;
        let snapshot = connection.transaction()?;
        let profile = snapshot
            .query_row(
                "SELECT display_name, bio FROM profile ORDER BY updated_at DESC, id LIMIT 1",
                [],
                |row| {
                    Ok(Profile {
                        display_name: row.get(0)?,
                        bio: row.get(1)?,
                    })
                },
            )
            .optional()?;
        let counts = Counts {
            projects: snapshot.query_row(
                "SELECT count(*) FROM projects WHERE status != ?1",
                ["archived"],
                |row| row.get(0),
            )?,
            visited_cities: snapshot.query_row(
                "SELECT count(DISTINCT place_id) FROM visits WHERE status = ?1",
                ["visited"],
                |row| row.get(0),
            )?,
            visited_countries: snapshot.query_row(
                "SELECT count(DISTINCT p.country_code) FROM visits v JOIN places p ON p.id = v.place_id WHERE v.status = 'visited'",
                [],
                |row| row.get(0),
            )?,
            visit_count: snapshot.query_row(
                "SELECT count(*) FROM visits WHERE status = 'visited'",
                [],
                |row| row.get(0),
            )?,
            memories: snapshot.query_row(
                "SELECT count(*) FROM memories WHERE status = ?1",
                ["confirmed"],
                |row| row.get(0),
            )?,
        };
        let projects = query(&snapshot,
            "SELECT id, title, summary, category, status FROM projects WHERE status != ?1 ORDER BY updated_at DESC, id LIMIT 12",
            ["archived"],
            |row| Ok(Project { record: record(row)?, category: row.get(3)?, status: row.get(4)? }),
        )?;
        let project_statuses = query(&snapshot,
            "SELECT status, count(*) FROM projects WHERE status != ?1 GROUP BY status ORDER BY status",
            ["archived"],
            |row| Ok(ProjectStatus { status: row.get(0)?, count: row.get(1)? }),
        )?;
        let events = query(&snapshot,
            "SELECT id, title, date_start FROM timeline_events WHERE status = ?1 ORDER BY date_start DESC, updated_at DESC, id LIMIT 4",
            ["occurred"], record,
        )?;
        let memories = query(&snapshot,
            "SELECT id, title, category FROM memories WHERE status = ?1 AND sensitivity != 'high' ORDER BY updated_at DESC, id LIMIT 4",
            ["confirmed"], record,
        )?;
        let goals = query(&snapshot,
            "SELECT id, title, due_on FROM goals WHERE status = ?1 AND (started_on IS NULL OR started_on <= date('now','localtime')) ORDER BY due_on IS NULL, due_on, updated_at DESC, id LIMIT 4",
            ["active"], record,
        )?;
        snapshot.commit()?;
        Ok(Workspace {
            profile,
            counts,
            projects,
            project_statuses,
            events,
            memories,
            goals,
            data_directory: self.data_directory.clone(),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn migrations_keep_data_and_keep_databases_separate() -> Result<()> {
        let mut personal = Connection::open_in_memory()?;
        personal.pragma_update(None, "foreign_keys", "ON")?;
        migrate(&mut personal, &PERSONAL_MIGRATIONS[..1])?;
        assert_eq!(
            personal.query_row("SELECT count(*) FROM profile", [], |row| row
                .get::<_, u32>(0))?,
            0
        );
        personal.execute(
            "INSERT INTO profile (id, display_name, updated_at) VALUES (?1, ?2, ?3)",
            ["test", "Test fixture", "2026-01-01T00:00:00Z"],
        )?;
        personal.execute(
            "INSERT INTO projects (id, title, category, status, summary, updated_at) VALUES ('first','Legacy','research','active','Existing summary','2026-01-01T00:00:00Z')",
            [],
        )?;
        migrate(&mut personal, PERSONAL_MIGRATIONS)?;
        assert_eq!(
            personal.query_row(
                "SELECT summary || ':' || body_markdown FROM projects WHERE id = 'first'",
                [],
                |row| row.get::<_, String>(0)
            )?,
            "Existing summary:"
        );
        assert_eq!(
            personal.query_row("SELECT count(*) FROM profile", [], |row| row
                .get::<_, u32>(0))?,
            1
        );
        assert!(personal
            .prepare("SELECT * FROM market_quotes_cache")
            .is_err());
        assert!(personal
            .execute(
                "INSERT INTO visits (id, place_id, date_precision, status) VALUES (?1, ?2, ?3, ?4)",
                ["visit", "missing", "unknown", "visited"],
            )
            .is_err());
        let mut market = Connection::open_in_memory()?;
        migrate(&mut market, MARKET_MIGRATIONS)?;
        assert!(market.prepare("SELECT * FROM profile").is_err());
        assert_eq!(
            market.query_row("SELECT count(*) FROM market_quotes_cache", [], |row| row
                .get::<_, u32>(0))?,
            0
        );
        Ok(())
    }

    #[test]
    fn migration_failure_rolls_back_and_future_versions_are_rejected() -> Result<()> {
        let mut database = Connection::open_in_memory()?;
        assert!(migrate(
            &mut database,
            &["CREATE TABLE valid (id TEXT);", "THIS FAILS;"]
        )
        .is_err());
        assert!(database.prepare("SELECT * FROM valid").is_err());
        assert_eq!(
            database.pragma_query_value(None, "user_version", |row| row.get::<_, i64>(0))?,
            0
        );
        database.pragma_update(None, "user_version", 42)?;
        assert!(migrate(&mut database, PERSONAL_MIGRATIONS).is_err());
        Ok(())
    }

    #[test]
    fn overview_counts_actual_visits_and_confirmed_memories() -> Result<()> {
        let mut connection = Connection::open_in_memory()?;
        connection.pragma_update(None, "foreign_keys", "ON")?;
        migrate(&mut connection, PERSONAL_MIGRATIONS)?;
        connection.execute_batch(
            "INSERT INTO places (id, city, country_code, country_name, latitude, longitude, updated_at) VALUES
              ('a', 'Fixture A', 'XX', 'Test country', 12.0, 34.0, '2026-01-01T00:00:00Z'),
              ('b', 'Fixture B', 'XX', 'Test country', 43.0, 21.0, '2026-01-01T00:00:00Z');
             INSERT INTO visits (id, place_id, date_precision, status) VALUES
              ('first', 'a', 'unknown', 'visited'),
              ('return', 'a', 'unknown', 'visited'),
              ('later', 'b', 'unknown', 'planned'),
              ('remote', 'b', 'unknown', 'remote');
             INSERT INTO memories (id, category, title, content, source, status, sensitivity, created_at, updated_at) VALUES
              ('draft', 'test', 'Draft', '', 'test fixture', 'draft', 'ordinary', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z'),
              ('confirmed', 'test', 'Confirmed', '', 'test fixture', 'confirmed', 'ordinary', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z');",
        )?;
        let repository = PersonalRepository {
            connection: Mutex::new(connection),
            data_directory: String::new(),
        };
        let snapshot = repository.summary()?;
        assert_eq!(snapshot.counts.visited_cities, 1);
        assert_eq!(snapshot.counts.visited_countries, 1);
        assert_eq!(snapshot.counts.visit_count, 2);
        assert_eq!(snapshot.counts.memories, 1);
        assert_eq!(snapshot.memories[0].id, "confirmed");
        Ok(())
    }

    #[test]
    fn personal_writes_validate_and_rollback_related_changes() -> Result<()> {
        use crate::personal::{Change, Read, Records};
        use serde_json::json;

        let mut connection = Connection::open_in_memory()?;
        connection.pragma_update(None, "foreign_keys", "ON")?;
        migrate(&mut connection, PERSONAL_MIGRATIONS)?;
        let repository = PersonalRepository {
            connection: Mutex::new(connection),
            data_directory: String::new(),
        };
        let write = |value| repository.change(serde_json::from_value::<Change>(value).unwrap());
        let place_input = json!({"city":"Fixture","countryCode":"FR","countryName":"Fixture country","latitude":45.0,"longitude":2.0});
        let place = write(json!({"kind":"savePlace","id":null,"input":place_input})).unwrap();
        assert!(write(json!({"kind":"savePlace","id":null,"input":place_input})).is_err());
        let visit = write(
            json!({"kind":"saveVisit","id":null,"placeId":place,"input":{
                "status":"visited","datePrecision":"month","dateStart":"2022-02","dateEnd":null
            }}),
        )
        .unwrap();
        assert!(write(json!({"kind":"deleteVisit","id":visit,"placeId":"unrelated"})).is_err());
        let project = write(json!({"kind":"saveProject","id":null,"input":{
            "title":"Fixture","category":"research","status":"active","bodyMarkdown":"# Local"
        }}))
        .unwrap();
        let mut event_input = json!({"title":"Fixture timeline","category":"travel","status":"occurred",
            "datePrecision":"year","dateStart":"2022","projectIds":[project],"placeIds":[place]});
        let event = write(json!({"kind":"saveEvent","id":null,"input":event_input})).unwrap();
        event_input["title"] = json!("Should roll back");
        event_input["placeIds"] = json!(["missing"]);
        assert!(write(json!({"kind":"saveEvent","id":event,"input":event_input})).is_err());
        let Records::Timeline(events) = repository.personal_records(Read::Timeline).unwrap() else {
            panic!()
        };
        assert_eq!(events[0].input.title, "Fixture timeline");
        assert_eq!(events[0].input.place_ids, [place.clone()]);
        write(json!({"kind":"deletePlace","id":place})).unwrap();
        let Records::Timeline(events) = repository.personal_records(Read::Timeline).unwrap() else {
            panic!()
        };
        assert!(events[0].input.place_ids.is_empty());
        assert_eq!(events[0].input.project_ids, [project]);
        assert_eq!(repository.summary()?.counts.visit_count, 0);
        assert!(repository.change_scale(127, |_| panic!()).is_err());
        repository.change_scale(125, |_| Ok(())).unwrap();
        assert_eq!(repository.display_scale().unwrap(), 125);
        Ok(())
    }
}
