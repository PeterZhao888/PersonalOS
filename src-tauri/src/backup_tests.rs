use super::*;
use crate::assets::AssetChange;

struct Fixture {
    root: PathBuf,
    directory: PathBuf,
}
impl Fixture {
    fn new() -> Result<Self> {
        let root = local_files::real_path(&std::env::temp_dir())
            .map_err(|_| error("Test uses a local temporary directory"))?;
        let directory = root.join(format!("personalos-phase5-test-{}", new_id()));
        fs::create_dir(&directory)?;
        Ok(Self { root, directory })
    }
}
impl Drop for Fixture {
    fn drop(&mut self) {
        if local_files::real_path(&self.directory).is_ok_and(|actual| {
            actual.parent() == Some(self.root.as_path())
                && actual
                    .file_name()
                    .and_then(|name| name.to_str())
                    .is_some_and(|name| name.starts_with("personalos-phase5-test-"))
        }) {
            let _ = fs::remove_dir_all(&self.directory);
        }
    }
}

fn create_note(repo: &PersonalRepository) -> String {
    let res = repo.assets_write(serde_json::from_value::<AssetChange>(serde_json::json!({
        "kind":"saveNote","input":{"title":"Fictional observation","markdown":"An isolated fixture.","category":"research",
        "tags":[],"projectId":null,"sensitivity":"ordinary"}
    })).unwrap()).unwrap();
    let crate::assets::AssetResult::Id(note) = res else {
        panic!()
    };
    note
}

fn run(service: &BackupService, repo: &PersonalRepository, request: Request) -> Response {
    service.run(repo, request, 0).unwrap()
}

#[test]
fn zip_validates_attachments_restore_is_protected_and_survives_reopen() -> Result<()> {
    let fixture = Fixture::new()?;
    let root = &fixture.directory;
    let repo = PersonalRepository::open(root)?;
    let note = create_note(&repo);
    let fixture_bytes = b"isolated backup payload";
    let crate::assets::AssetResult::Id(attachment) = repo
        .assets_write(AssetChange::AddAttachment {
            note_id: note.clone(),
            name: "fixture.txt".into(),
            content: fixture_bytes.to_vec(),
        })
        .unwrap()
    else {
        panic!()
    };
    let service = BackupService::default();
    let Response::Created(archive) = run(&service, &repo, Request::Create) else {
        panic!()
    };
    let mut zip = ZipArchive::new(File::open(&archive)?)?;
    let manifest = read_manifest(&mut zip)?;
    assert_eq!(manifest.schema_version, PERSONAL_MIGRATIONS.len());
    assert_eq!(zip.len(), 3);
    assert!(zip.by_name("market-cache.db").is_err());
    assert_eq!(
        manifest.files[&format!("attachments/{attachment}")],
        sha(fixture_bytes.as_slice())?
    );
    drop(zip);

    repo.assets_write(AssetChange::DeleteNote { id: note.clone() })
        .unwrap();
    assert!(repo.attachment(&note, &attachment).is_err());
    assert!(service
        .run(
            &repo,
            Request::Restore {
                token: "without-preview".into()
            },
            0
        )
        .is_err());

    let name = Path::new(&archive)
        .file_name()
        .unwrap()
        .to_string_lossy()
        .into_owned();
    let Response::Preview(Some(preview)) = run(
        &service,
        &repo,
        Request::PreviewHistory {
            name,
            folder_id: folder_id(&default_folder(root)),
        },
    ) else {
        panic!()
    };
    assert_eq!(preview.counts["knowledge"], 1);
    let Response::Restored(protected) = run(
        &service,
        &repo,
        Request::Restore {
            token: preview.token,
        },
    ) else {
        panic!()
    };
    assert_eq!(inspect(Path::new(&protected), root)?.counts["knowledge"], 0);
    assert_eq!(
        repo.attachment(&note, &attachment).unwrap().1,
        fixture_bytes
    );
    drop(repo);
    let repo = PersonalRepository::open(root)?;
    assert_eq!(
        repo.attachment(&note, &attachment).unwrap().1,
        fixture_bytes
    );
    Ok(())
}

#[test]
fn tampered_zip_is_rejected_and_post_restore_failure_rolls_back() -> Result<()> {
    let fixture = Fixture::new()?;
    let root = &fixture.directory;
    let repo = PersonalRepository::open(root)?;
    create_note(&repo);
    let mut db = repo.connection.lock().unwrap();
    let archive = create_backup(&db, root, &default_folder(root), "manual")?;
    let damaged = root.join("tampered.zip");
    {
        let mut original = ZipArchive::new(File::open(&archive)?)?;
        let mut snapshot = Vec::new();
        original.by_name(DB)?.read_to_end(&mut snapshot)?;
        let last = snapshot.len() - 1;
        snapshot[last] ^= 1;
        let mut zip = ZipWriter::new(File::create(&damaged)?);
        zip.start_file(
            DB,
            SimpleFileOptions::default().compression_method(zip::CompressionMethod::Stored),
        )?;
        zip.write_all(&snapshot)?;
        zip.start_file(
            MANIFEST,
            SimpleFileOptions::default().compression_method(zip::CompressionMethod::Stored),
        )?;
        io::copy(&mut original.by_name(MANIFEST)?, &mut zip)?;
        zip.finish()?;
    }
    assert_eq!(
        inspect(&damaged, root).err().unwrap().to_string(),
        "Backup checksum mismatch"
    );
    db.execute(
        "UPDATE knowledge_notes SET title='Current original record'",
        [],
    )?;
    let verified = inspect(&archive, root)?;
    let result = restore(&mut db, root, verified, |destination| {
        assert_eq!(
            destination.query_row("SELECT title FROM knowledge_notes", [], |row| row
                .get::<_, String>(0))?,
            "Fictional observation"
        );
        Err(error("Forced verification failure"))
    });
    assert_eq!(
        result.unwrap_err().to_string(),
        "Forced verification failure"
    );
    assert_eq!(
        db.query_row("SELECT title FROM knowledge_notes", [], |row| row
            .get::<_, String>(0))?,
        "Current original record"
    );
    integrity(&db)?;
    Ok(())
}

#[test]
fn daily_backup_creates_once_per_local_day_and_legacy_snapshot_migrates() -> Result<()> {
    let fixture = Fixture::new()?;
    let root = &fixture.directory;
    let repo = PersonalRepository::open(root)?;
    let service = BackupService::default();
    run(&service, &repo, Request::Daily { enabled: true });
    service.daily(&repo);
    service.daily(&repo);
    let Response::Overview(state) = run(&service, &repo, Request::Overview) else {
        panic!()
    };
    assert_eq!(state.history.len(), 1);
    assert!(state.history[0].name.contains("-daily-"));
    assert_eq!(
        state.last_daily.as_deref(),
        Some(chrono::Local::now().format("%Y-%m-%d").to_string().as_str())
    );

    let staging = TempDir::create(root)?;
    let mut legacy = Connection::open(staging.database())?;
    migrate(&mut legacy, &PERSONAL_MIGRATIONS[..2])?;
    legacy.execute("INSERT INTO goals(id,title,category,horizon,status,updated_at) VALUES('legacy','Legacy goal','research','long','active','2025-01-01T00:00:00Z')", [])?;
    drop(legacy);
    let archive = write_archive(&staging, &default_folder(root), "legacy")?;
    let verified = inspect(&archive, root)?;
    assert_eq!(verified.manifest.schema_version, 2);
    let mut db = repo.connection.lock().unwrap();
    restore(&mut db, root, verified, integrity)?;
    assert_eq!(safe_version(&db)?, PERSONAL_MIGRATIONS.len());
    assert_eq!(
        db.query_row("SELECT title FROM goals", [], |row| row.get::<_, String>(0))?,
        "Legacy goal"
    );
    assert_eq!(setting(&db, DAILY_KEY)?.as_deref(), Some("1"));
    Ok(())
}
