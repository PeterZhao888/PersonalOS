use crate::{
    assets::{new_id, now},
    db::{migrate, PersonalRepository, PERSONAL_MIGRATIONS},
    local_files,
    personal::Failure,
};
use rusqlite::{
    backup::{Backup, StepResult},
    Connection, OpenFlags, OptionalExtension,
};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    collections::{BTreeMap, HashSet},
    fs::{self, File, OpenOptions},
    io::{self, Read, Write},
    path::{Path, PathBuf},
    sync::Mutex,
    time::{Duration, Instant},
};
use zip::{write::SimpleFileOptions, ZipArchive, ZipWriter};

type Result<T> = std::result::Result<T, Box<dyn std::error::Error + Send + Sync>>;
const DB: &str = "personalos.db";
const MANIFEST: &str = "manifest.json";
const MAX_ARCHIVE: u64 = 2 * 1024 * 1024 * 1024;
const MAX_DATABASE: u64 = 1024 * 1024 * 1024;
const MAX_MANIFEST: u64 = 2 * 1024 * 1024;
const MAX_ENTRIES: usize = 10_000;
const DIR_KEY: &str = "backup_directory";
const DIR_HISTORY_KEY: &str = "backup_directories";
const DAILY_KEY: &str = "backup_daily";
const LAST_KEY: &str = "backup_last_daily";

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Entry {
    bytes: u64,
    sha256: String,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Manifest {
    format: String,
    version: u8,
    app_version: String,
    schema_version: usize,
    created_at: String,
    files: BTreeMap<String, Entry>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct BackupItem {
    name: String,
    folder_id: String,
    directory: String,
    created_at: String,
    bytes: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Overview {
    directory: String,
    default_directory: String,
    daily: bool,
    last_daily: Option<String>,
    daily_error: bool,
    history: Vec<BackupItem>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Preview {
    token: String,
    name: String,
    bytes: u64,
    manifest: Manifest,
    counts: BTreeMap<String, i64>,
}

struct Verified {
    staging: TempDir,
    manifest: Manifest,
    counts: BTreeMap<String, i64>,
}

pub struct BackupService {
    state: Mutex<ServiceState>,
}

#[derive(Default)]
struct ServiceState {
    preview: Option<(String, Verified)>,
    daily_error: bool,
}

impl Default for BackupService {
    fn default() -> Self {
        Self {
            state: Mutex::new(ServiceState::default()),
        }
    }
}

#[derive(Deserialize)]
#[serde(
    tag = "kind",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum Request {
    Overview,
    Create,
    ExportData,
    ChooseDirectory,
    ResetDirectory,
    Daily { enabled: bool },
    PreviewFile,
    PreviewHistory { name: String, folder_id: String },
    Restore { token: String },
    CancelPreview,
}

#[derive(Serialize)]
#[serde(tag = "kind", content = "data", rename_all = "camelCase")]
pub enum Response {
    Overview(Overview),
    Created(String),
    Exported(Option<String>),
    Preview(Option<Preview>),
    Restored(String),
    Cancelled,
}

const STAGING: &str = "backup-staging";

pub fn cleanup_staging(root: &Path) {
    let Ok(root) = local_files::real_path(root) else {
        return;
    };
    let folder = root.join(STAGING);
    if !local_files::real_path(&folder).is_ok_and(|actual| actual == folder) {
        return;
    }
    let Ok(entries) = fs::read_dir(&folder) else {
        return;
    };
    for entry in entries.flatten() {
        if entry
            .file_name()
            .to_str()
            .is_some_and(|name| uuid::Uuid::parse_str(name).is_ok())
            && entry.file_type().is_ok_and(|kind| kind.is_dir())
            && local_files::real_path(&entry.path())
                .is_ok_and(|actual| actual.parent() == Some(folder.as_path()))
        {
            drop(TempDir(entry.path()));
        }
    }
}

struct TempDir(PathBuf);

impl TempDir {
    fn create(root: &Path) -> Result<Self> {
        let root = root.join(STAGING);
        fs::create_dir_all(&root)?;
        let path = root.join(new_id());
        fs::create_dir(&path)?;
        Ok(Self(path))
    }
    fn database(&self) -> PathBuf {
        self.0.join(DB)
    }
}

impl Drop for TempDir {
    fn drop(&mut self) {
        let _ = fs::remove_file(self.database());
        let _ = fs::remove_file(self.0.join("personalos.db-wal"));
        let _ = fs::remove_file(self.0.join("personalos.db-shm"));
        let _ = fs::remove_file(self.0.join("personalos.db-journal"));
        let _ = fs::remove_dir(&self.0);
    }
}

fn sha(mut stream: impl Read) -> Result<Entry> {
    use std::fmt::Write as _;
    let mut hasher = Sha256::new();
    let mut buffer = [0u8; 32 * 1024];
    let mut bytes = 0u64;
    loop {
        let read = stream.read(&mut buffer)?;
        if read == 0 {
            break;
        }
        hasher.update(&buffer[..read]);
        bytes += read as u64;
    }
    let mut sha256 = String::with_capacity(64);
    for byte in hasher.finalize() {
        write!(sha256, "{byte:02x}").expect("Writing hexadecimal to String cannot fail");
    }
    Ok(Entry { bytes, sha256 })
}

fn error(message: &'static str) -> Box<dyn std::error::Error + Send + Sync> {
    message.into()
}

fn copy_db(source: &Connection, destination: &mut Connection) -> Result<()> {
    let job = Backup::new(source, destination)?;
    let start = Instant::now();
    loop {
        match job.step(256)? {
            StepResult::Done => return Ok(()),
            StepResult::Busy | StepResult::Locked => std::thread::sleep(Duration::from_millis(25)),
            _ => {}
        }
        if start.elapsed() > Duration::from_secs(120) {
            return Err(error("SQLite snapshot timeout"));
        }
    }
}

fn safe_version(db: &Connection) -> Result<usize> {
    let raw: u32 = db.pragma_query_value(None, "user_version", |row| row.get(0))?;
    let version = raw as usize;
    if version == 0 || version > PERSONAL_MIGRATIONS.len() {
        return Err(error("Unsupported schema version"));
    }
    Ok(version)
}

fn integrity(db: &Connection) -> Result<()> {
    let healthy = db.query_row("PRAGMA integrity_check(1)", [], |row| {
        row.get::<_, String>(0)
    })? == "ok";
    let bad_keys = db.prepare("PRAGMA foreign_key_check")?.exists([])?;
    if !healthy || bad_keys {
        return Err(error("Invalid SQLite integrity or foreign keys"));
    }
    Ok(())
}

fn schema(db: &Connection) -> Result<Vec<(String, String, String, Option<String>)>> {
    Ok(crate::db::query(
        db,
        "SELECT type,name,tbl_name,sql FROM sqlite_schema ORDER BY type,name",
        [],
        |row| {
            Ok((
                row.get(0)?,
                row.get(1)?,
                row.get(2)?,
                row.get::<_, Option<String>>(3)?
                    .map(|sql| sql.replace("\r\n", "\n")),
            ))
        },
    )?)
}

fn verify_schema(db: &Connection, version: usize) -> Result<()> {
    let mut expected = Connection::open_in_memory()?;
    expected.pragma_update(None, "foreign_keys", "ON")?;
    migrate(&mut expected, &PERSONAL_MIGRATIONS[..version])?;
    if schema(db)? != schema(&expected)? {
        return Err(error("Unrecognized database schema"));
    }
    integrity(db)
}

fn snapshot(db: &Connection, root: &Path) -> Result<TempDir> {
    let staging = TempDir::create(root)?;
    let mut destination = Connection::open(staging.database())?;
    copy_db(db, &mut destination)?;
    destination.pragma_update(None, "journal_mode", "DELETE")?;
    integrity(&destination)?;
    Ok(staging)
}

fn attachments(db: &Connection, mut visit: impl FnMut(&str, &[u8]) -> Result<()>) -> Result<()> {
    let mut statement = db.prepare("SELECT a.relative_path,a.size_bytes,length(n.content),n.content
        FROM attachments a JOIN note_attachments n ON n.attachment_id=a.id ORDER BY a.relative_path")?;
    let mut rows = statement.query([])?;
    while let Some(row) = rows.next()? {
        let id: String = row.get(0)?;
        let size: i64 = row.get(1)?;
        let actual: i64 = row.get(2)?;
        if uuid::Uuid::parse_str(&id).is_err()
            || size > crate::assets::MAX_ATTACHMENT as i64
            || size != actual
        {
            return Err(error("Invalid managed attachment"));
        }
        visit(&format!("attachments/{id}"), row.get_ref(3)?.as_blob()?)?;
    }
    Ok(())
}

fn open_read(path: &Path) -> Result<Connection> {
    let db = Connection::open_with_flags(
        path,
        OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NOFOLLOW,
    )?;
    db.pragma_update(None, "trusted_schema", "OFF")?;
    Ok(db)
}

fn write_archive(snapshot: &TempDir, folder: &Path, prefix: &str) -> Result<PathBuf> {
    let folder = local_files::real_path(folder).map_err(|_| error("Invalid backup directory"))?;
    let date = chrono::Utc::now().format("%Y%m%dT%H%M%SZ");
    let name = format!("personalos-{prefix}-{date}-{}.zip", new_id());
    let destination = folder.join(name);
    write_archive_at(snapshot, &destination)?;
    Ok(destination)
}

fn write_archive_at(snapshot: &TempDir, destination: &Path) -> Result<()> {
    let folder = destination
        .parent()
        .ok_or_else(|| error("Invalid backup destination"))?;
    let partial = folder.join(format!(".personalos-{}.partial", new_id()));
    let file = OpenOptions::new()
        .create_new(true)
        .write(true)
        .open(&partial)?;
    let result = (|| {
        let mut zip = ZipWriter::new(file);
        let options =
            SimpleFileOptions::default().compression_method(zip::CompressionMethod::Stored);
        let database = snapshot.database();
        let mut manifest = Manifest {
            format: "personalos-backup".into(),
            version: 1,
            app_version: env!("CARGO_PKG_VERSION").into(),
            schema_version: 0,
            created_at: now(),
            files: BTreeMap::new(),
        };
        let db = open_read(&database)?;
        manifest.schema_version = safe_version(&db)?;
        let entry = sha(File::open(&database)?)?;
        if entry.bytes > MAX_DATABASE {
            return Err(error("Database exceeds backup size limit"));
        }
        let mut total = entry.bytes;
        manifest.files.insert(DB.into(), entry);
        zip.start_file(DB, options)?;
        io::copy(&mut File::open(&database)?, &mut zip)?;
        if manifest.schema_version >= 3 {
            attachments(&db, |path, bytes| {
                total += bytes.len() as u64;
                if total > MAX_ARCHIVE || manifest.files.len() + 1 >= MAX_ENTRIES {
                    return Err(error("Backup exceeds limits"));
                }
                zip.start_file(path, options)?;
                zip.write_all(bytes)?;
                manifest.files.insert(path.to_owned(), sha(bytes)?);
                Ok(())
            })?;
        }
        zip.start_file(MANIFEST, options)?;
        let manifest = serde_json::to_vec_pretty(&manifest)?;
        if manifest.len() as u64 > MAX_MANIFEST {
            return Err(error("Manifest exceeds size limit"));
        }
        zip.write_all(&manifest)?;
        let file = zip.finish()?;
        file.sync_all()?;
        if file.metadata()?.len() > MAX_ARCHIVE {
            return Err(error("Backup exceeds size limit"));
        }
        drop(file);
        fs::rename(&partial, destination)?;
        Ok(())
    })();
    if result.is_err() {
        let _ = fs::remove_file(partial);
    }
    result
}

fn read_manifest(zip: &mut ZipArchive<File>) -> Result<Manifest> {
    let mut file = zip.by_name(MANIFEST)?;
    if !file.is_file() || file.size() > MAX_MANIFEST {
        return Err(error("Invalid manifest"));
    }
    let mut data = Vec::new();
    (&mut file).take(MAX_MANIFEST + 1).read_to_end(&mut data)?;
    if data.len() as u64 != file.size() {
        return Err(error("Invalid manifest size"));
    }
    let manifest: Manifest = serde_json::from_slice(&data)?;
    if manifest.format != "personalos-backup"
        || manifest.version != 1
        || chrono::DateTime::parse_from_rfc3339(&manifest.created_at).is_err()
        || manifest.schema_version == 0
        || manifest.schema_version > PERSONAL_MIGRATIONS.len()
        || manifest.app_version.len() > 80
    {
        return Err(error("Unsupported manifest"));
    }
    Ok(manifest)
}

fn inspect(path: &Path, root: &Path) -> Result<Verified> {
    let file = File::open(path)?;
    let meta = file.metadata()?;
    if !meta.is_file() || meta.len() > MAX_ARCHIVE {
        return Err(error("Invalid backup size"));
    }
    let mut zip = ZipArchive::new(file)?;
    if !(2..=MAX_ENTRIES).contains(&zip.len()) {
        return Err(error("Invalid ZIP entry count"));
    }
    let manifest = read_manifest(&mut zip)?;
    if zip.len() != manifest.files.len() + 1 || !manifest.files.contains_key(DB) {
        return Err(error("ZIP does not match manifest"));
    }
    let staging = TempDir::create(root)?;
    let mut names = HashSet::new();
    let mut total = 0u64;
    for index in 0..zip.len() {
        let mut entry = zip.by_index(index)?;
        let name = entry.name().to_owned();
        if !entry.is_file()
            || entry.is_symlink()
            || entry.encrypted()
            || !names.insert(name.clone())
        {
            return Err(error("Invalid ZIP entry"));
        }
        if name == MANIFEST {
            continue;
        }
        let expected = manifest
            .files
            .get(&name)
            .ok_or_else(|| error("Unexpected ZIP entry"))?;
        let limit = if name == DB {
            MAX_DATABASE
        } else {
            let id = name
                .strip_prefix("attachments/")
                .ok_or_else(|| error("Unexpected ZIP path"))?;
            if uuid::Uuid::parse_str(id).is_err() {
                return Err(error("Invalid attachment path"));
            }
            crate::assets::MAX_ATTACHMENT as u64
        };
        total = total
            .checked_add(expected.bytes)
            .ok_or_else(|| error("Invalid backup size"))?;
        if total > MAX_ARCHIVE || expected.bytes > limit || entry.size() != expected.bytes {
            return Err(error("Invalid ZIP entry size"));
        }
        let bounded = (&mut entry).take(expected.bytes + 1);
        let actual = if name == DB {
            let mut output = OpenOptions::new()
                .create_new(true)
                .write(true)
                .open(staging.database())?;
            let written = io::copy(&mut io::BufReader::new(bounded), &mut output)?;
            if written != expected.bytes {
                return Err(error("Database snapshot size mismatch"));
            }
            drop(output);
            sha(File::open(staging.database())?)?
        } else {
            sha(bounded)?
        };
        if &actual != expected {
            return Err(error("Backup checksum mismatch"));
        }
    }
    let db = open_read(&staging.database())?;
    let version = safe_version(&db)?;
    if version != manifest.schema_version {
        return Err(error("Database schema version mismatch"));
    }
    verify_schema(&db, version)?;
    let mut managed = 0;
    if version >= 3 {
        attachments(&db, |path, content| {
            if manifest.files.get(path) != Some(&sha(content)?) {
                return Err(error("Managed attachment differs from snapshot"));
            }
            managed += 1;
            Ok(())
        })?;
    }
    if managed + 1 != manifest.files.len() {
        return Err(error("Attachment index mismatch"));
    }
    let mut counts = BTreeMap::new();
    for (key, sql) in [
        ("projects", "SELECT count(*) FROM projects"),
        ("memories", "SELECT count(*) FROM memories"),
        ("knowledge", "SELECT count(*) FROM knowledge_notes"),
        ("goals", "SELECT count(*) FROM goals"),
        ("interests", "SELECT count(*) FROM interests"),
        ("visits", "SELECT count(*) FROM visits"),
    ] {
        counts.insert(key.into(), db.query_row(sql, [], |row| row.get(0))?);
    }
    drop(db);
    Ok(Verified {
        staging,
        manifest,
        counts,
    })
}

fn default_folder(root: &Path) -> PathBuf {
    root.join("backups")
}

fn setting(db: &Connection, key: &str) -> rusqlite::Result<Option<String>> {
    db.query_row("SELECT value FROM app_settings WHERE key=?", [key], |row| {
        row.get(0)
    })
    .optional()
}

fn set_setting(db: &Connection, key: &str, value: Option<&str>) -> rusqlite::Result<()> {
    if let Some(value) = value {
        db.execute("INSERT INTO app_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", (key,value))?;
    } else {
        db.execute("DELETE FROM app_settings WHERE key=?", [key])?;
    }
    Ok(())
}

fn configured_folder(db: &Connection, root: &Path) -> rusqlite::Result<PathBuf> {
    Ok(setting(db, DIR_KEY)?
        .map(PathBuf::from)
        .unwrap_or_else(|| default_folder(root)))
}

fn history_folders(db: &Connection, root: &Path) -> Result<Vec<PathBuf>> {
    let prior = setting(db, DIR_HISTORY_KEY)?
        .and_then(|value| serde_json::from_str::<Vec<PathBuf>>(&value).ok())
        .unwrap_or_default();
    let mut folders = vec![default_folder(root)];
    for folder in std::iter::once(configured_folder(db, root)?).chain(prior.into_iter().take(32)) {
        if !folders.contains(&folder) {
            folders.push(folder);
        }
    }
    Ok(folders)
}

fn folder_id(folder: &Path) -> String {
    sha(folder.to_string_lossy().as_bytes())
        .expect("Hashing an in-memory path cannot fail")
        .sha256
}

fn backup_name(name: &str) -> bool {
    name.starts_with("personalos-")
        && name.ends_with(".zip")
        && name.len() < 150
        && name
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'.'))
}

fn list(folder: &Path) -> Vec<BackupItem> {
    if !local_files::real_path(folder).is_ok_and(|actual| actual.is_dir()) {
        return Vec::new();
    }
    let Ok(entries) = fs::read_dir(folder) else {
        return Vec::new();
    };
    let id = folder_id(folder);
    let directory = folder.to_string_lossy();
    entries
        .filter_map(|entry| {
            let entry = entry.ok()?;
            let name = entry.file_name().into_string().ok()?;
            if !backup_name(&name) || !entry.file_type().ok()?.is_file() {
                return None;
            }
            let bytes = entry.metadata().ok()?.len();
            let modified: chrono::DateTime<chrono::Utc> =
                entry.metadata().ok()?.modified().ok()?.into();
            let created_at = name
                .split('-')
                .nth(2)
                .and_then(|stamp| {
                    chrono::NaiveDateTime::parse_from_str(stamp, "%Y%m%dT%H%M%SZ").ok()
                })
                .map_or_else(
                    || modified.to_rfc3339(),
                    |stamp| stamp.and_utc().to_rfc3339(),
                );
            Some(BackupItem {
                name,
                folder_id: id.clone(),
                directory: directory.to_string(),
                created_at,
                bytes,
            })
        })
        .collect()
}

fn overview(db: &Connection, root: &Path, daily_error: bool) -> Result<Overview> {
    let default = default_folder(root);
    let configured = configured_folder(db, root)?;
    let mut history: Vec<_> = history_folders(db, root)?
        .iter()
        .flat_map(|folder| list(folder))
        .collect();
    history.sort_by(|a, b| {
        b.created_at
            .cmp(&a.created_at)
            .then_with(|| b.name.cmp(&a.name))
    });
    history.truncate(250);
    Ok(Overview {
        directory: configured.to_string_lossy().into_owned(),
        default_directory: default.to_string_lossy().into_owned(),
        daily: setting(db, DAILY_KEY)?.as_deref() == Some("1"),
        last_daily: setting(db, LAST_KEY)?,
        daily_error,
        history,
    })
}

fn create_backup(db: &Connection, root: &Path, folder: &Path, prefix: &str) -> Result<PathBuf> {
    if folder == default_folder(root) {
        fs::create_dir_all(folder)?;
    }
    let staging = snapshot(db, root)?;
    write_archive(&staging, folder, prefix)
}

fn restore(
    db: &mut Connection,
    root: &Path,
    verified: Verified,
    verify: impl FnOnce(&Connection) -> Result<()>,
) -> Result<PathBuf> {
    let mut incoming = Connection::open(verified.staging.database())?;
    incoming.pragma_update(None, "foreign_keys", "ON")?;
    incoming.pragma_update(None, "trusted_schema", "OFF")?;
    migrate(&mut incoming, PERSONAL_MIGRATIONS)?;
    for key in [DIR_KEY, DIR_HISTORY_KEY, DAILY_KEY, LAST_KEY] {
        set_setting(&incoming, key, setting(db, key)?.as_deref())?;
    }
    verify_schema(&incoming, PERSONAL_MIGRATIONS.len())?;
    let protection = snapshot(db, root)?;
    fs::create_dir_all(default_folder(root))?;
    let safety = write_archive(&protection, &default_folder(root), "protection")?;
    copy_db(&incoming, db)?;
    if let Err(failure) = verify(db) {
        let backup = open_read(&protection.database())?;
        copy_db(&backup, db)?;
        return Err(failure);
    }
    Ok(safety)
}

impl BackupService {
    pub fn run(
        &self,
        repo: &PersonalRepository,
        request: Request,
        parent: isize,
    ) -> std::result::Result<Response, Failure> {
        let root = Path::new(&repo.data_directory);
        let result = (|| -> Result<Response> {
            let mut service = self
                .state
                .lock()
                .map_err(|_| error("Backup service is busy"))?;
            match request {
                Request::Overview => {
                    let db = repo
                        .connection
                        .lock()
                        .map_err(|_| error("Database is busy"))?;
                    Ok(Response::Overview(overview(
                        &db,
                        root,
                        service.daily_error,
                    )?))
                }
                Request::ChooseDirectory => {
                    if let Some(folder) =
                        local_files::directory(parent).map_err(|_| error("Invalid directory"))?
                    {
                        let mut db = repo
                            .connection
                            .lock()
                            .map_err(|_| error("Database is busy"))?;
                        let tx = db.transaction()?;
                        let folder_name = folder.to_str().ok_or_else(|| error("Invalid path"))?;
                        let mut prior = history_folders(&tx, root)?;
                        prior.retain(|item| item != &default_folder(root) && item != &folder);
                        prior.truncate(32);
                        set_setting(&tx, DIR_HISTORY_KEY, Some(&serde_json::to_string(&prior)?))?;
                        set_setting(&tx, DIR_KEY, Some(folder_name))?;
                        tx.commit()?;
                    }
                    let db = repo
                        .connection
                        .lock()
                        .map_err(|_| error("Database is busy"))?;
                    Ok(Response::Overview(overview(
                        &db,
                        root,
                        service.daily_error,
                    )?))
                }
                Request::ResetDirectory | Request::Daily { .. } => {
                    let db = repo
                        .connection
                        .lock()
                        .map_err(|_| error("Database is busy"))?;
                    if let Request::Daily { enabled } = request {
                        set_setting(&db, DAILY_KEY, enabled.then_some("1"))?;
                        service.daily_error = false;
                    } else {
                        let mut prior = history_folders(&db, root)?;
                        prior.retain(|item| item != &default_folder(root));
                        prior.truncate(32);
                        set_setting(&db, DIR_HISTORY_KEY, Some(&serde_json::to_string(&prior)?))?;
                        set_setting(&db, DIR_KEY, None)?;
                    }
                    Ok(Response::Overview(overview(
                        &db,
                        root,
                        service.daily_error,
                    )?))
                }
                Request::ExportData => {
                    let Some(path) =
                        local_files::save_destination(parent, "personalos-data.zip", root)
                            .map_err(|_| error("Invalid export destination"))?
                    else {
                        return Ok(Response::Exported(None));
                    };
                    let db = repo
                        .connection
                        .lock()
                        .map_err(|_| error("Database is busy"))?;
                    let staging = snapshot(&db, root)?;
                    write_archive_at(&staging, &path)?;
                    Ok(Response::Exported(Some(
                        path.to_string_lossy().into_owned(),
                    )))
                }
                Request::Create => {
                    let db = repo
                        .connection
                        .lock()
                        .map_err(|_| error("Database is busy"))?;
                    let path = create_backup(&db, root, &configured_folder(&db, root)?, "manual")?;
                    Ok(Response::Created(path.to_string_lossy().into_owned()))
                }
                Request::PreviewFile | Request::PreviewHistory { .. } => {
                    service.preview = None;
                    let path = if let Request::PreviewHistory {
                        name,
                        folder_id: id,
                    } = request
                    {
                        if !backup_name(&name) {
                            return Err(error("Invalid backup name"));
                        }
                        let db = repo
                            .connection
                            .lock()
                            .map_err(|_| error("Database is busy"))?;
                        let folder = history_folders(&db, root)?
                            .into_iter()
                            .find(|folder| folder_id(folder) == id)
                            .ok_or_else(|| error("Unknown backup directory"))?;
                        let folder = local_files::real_path(&folder)
                            .map_err(|_| error("Invalid backup folder"))?;
                        let path = folder.join(name);
                        if !fs::symlink_metadata(&path)?.is_file() {
                            return Err(error("Backup is not a regular file"));
                        }
                        path
                    } else {
                        let Some(path) = local_files::zip_file(parent)
                            .map_err(|_| error("Invalid backup file"))?
                        else {
                            return Ok(Response::Preview(None));
                        };
                        path
                    };
                    let verified = inspect(&path, root)?;
                    let token = new_id();
                    let preview = Preview {
                        token: token.clone(),
                        name: path
                            .file_name()
                            .unwrap_or_default()
                            .to_string_lossy()
                            .into_owned(),
                        bytes: fs::metadata(&path)?.len(),
                        manifest: verified.manifest.clone(),
                        counts: verified.counts.clone(),
                    };
                    service.preview = Some((token, verified));
                    Ok(Response::Preview(Some(preview)))
                }
                Request::Restore { token } => {
                    if service
                        .preview
                        .as_ref()
                        .is_none_or(|prior| prior.0 != token)
                    {
                        return Err(error("Restore requires preview"));
                    }
                    let (_, verified) = service.preview.take().unwrap();
                    let mut db = repo
                        .connection
                        .lock()
                        .map_err(|_| error("Database is busy"))?;
                    let safety = restore(&mut db, root, verified, integrity)?;
                    Ok(Response::Restored(safety.to_string_lossy().into_owned()))
                }
                Request::CancelPreview => {
                    service.preview = None;
                    Ok(Response::Cancelled)
                }
            }
        })();
        result.map_err(|reason| {
            Failure::invalid(match reason.to_string().as_str() {
                "Restore requires preview" => "请先校验备份并确认预览。",
                _ => "备份操作未能完成。请检查文件完整性、版本、磁盘空间及本地目录权限。",
            })
        })
    }

    pub fn daily(&self, repo: &PersonalRepository) {
        let Ok(mut service) = self.state.try_lock() else {
            return;
        };
        let Ok(db) = repo.connection.try_lock() else {
            return;
        };
        let attempt = (|| -> Result<()> {
            if setting(&db, DAILY_KEY)?.as_deref() != Some("1") {
                return Ok(());
            }
            let date = chrono::Local::now().format("%Y-%m-%d").to_string();
            if setting(&db, LAST_KEY)?.as_deref() == Some(date.as_str()) {
                return Ok(());
            }
            let root = Path::new(&repo.data_directory);
            create_backup(&db, root, &configured_folder(&db, root)?, "daily")?;
            set_setting(&db, LAST_KEY, Some(&date))?;
            Ok(())
        })();
        service.daily_error = attempt.is_err();
    }
}

#[cfg(test)]
#[path = "backup_tests.rs"]
mod tests;
