use super::{AssetChange, AssetRead, AssetRecords, AssetResult};
use crate::{
    db::{migrate, PersonalRepository, PERSONAL_MIGRATIONS},
    personal::Failure,
};
use rusqlite::Connection;
use serde_json::{json, Value};
use std::sync::Mutex;

fn repository() -> rusqlite::Result<PersonalRepository> {
    let mut db = Connection::open_in_memory()?;
    db.pragma_update(None, "foreign_keys", "ON")?;
    migrate(&mut db, PERSONAL_MIGRATIONS)?;
    Ok(PersonalRepository {
        connection: Mutex::new(db),
        data_directory: String::new(),
    })
}

fn write(repo: &PersonalRepository, value: Value) -> Result<AssetResult, Failure> {
    repo.assets_write(serde_json::from_value::<AssetChange>(value).unwrap())
}

fn id(result: Result<AssetResult, Failure>) -> String {
    let AssetResult::Id(id) = result.unwrap() else {
        panic!("expected record id")
    };
    id
}

fn read(repo: &PersonalRepository, request: Value) -> AssetRecords {
    repo.assets_read(serde_json::from_value::<AssetRead>(request).unwrap())
        .unwrap()
}

fn memory(title: &str, content: &str) -> Value {
    json!({"title":title,"content":content,"category":"research","tags":["atlas"],"source":"Synthetic fixture",
        "sensitivity":"ordinary","status":"confirmed","projectId":null})
}

#[test]
fn memory_import_preview_checks_duplicates_conflicts_and_supersession_atomically() {
    let repo = repository().unwrap();
    let entry =
        json!({"input":memory("Fictional experiment", "Initial text"),"importId":"fixture-01"});
    let report = write(&repo, json!({"kind":"importMemories","entries":[entry]})).unwrap();
    assert!(
        matches!(report, AssetResult::Import(report) if report.inserted == 1 && report.duplicates == 0)
    );
    let AssetRecords::Memories(list) = read(&repo, json!({"kind":"memories"})) else {
        panic!()
    };
    let original = &list[0].id;
    assert_eq!(list[0].input.status, "draft");

    let AssetRecords::ImportCheck(check) =
        read(&repo, json!({"kind":"importCheck","entries":[entry]}))
    else {
        panic!()
    };
    assert!(check[0].duplicate);
    let report = write(&repo, json!({"kind":"importMemories","entries":[entry]})).unwrap();
    assert!(
        matches!(report, AssetResult::Import(report) if report.inserted == 0 && report.duplicates == 1)
    );

    let changed =
        json!({"input":memory("Fictional experiment", "Revised text"),"importId":"fixture-01"});
    let AssetRecords::ImportCheck(check) =
        read(&repo, json!({"kind":"importCheck","entries":[changed]}))
    else {
        panic!()
    };
    assert_eq!(check[0].conflicts[0].id, *original);
    assert!(write(&repo, json!({"kind":"importMemories","entries":[changed]})).is_err());
    let mut replacement = changed;
    replacement["replaceId"] = json!(original);
    assert!(write(
        &repo,
        json!({"kind":"importMemories","entries":[replacement]})
    )
    .is_ok());
    let AssetRecords::Memories(list) = read(&repo, json!({"kind":"memories"})) else {
        panic!()
    };
    let new = list.iter().find(|item| item.id != *original).unwrap();
    assert_eq!(new.supersedes_id.as_deref(), Some(original.as_str()));
    assert_eq!(new.input.status, "confirmed");
    assert!(list
        .iter()
        .any(|item| item.id == *original && item.input.status == "superseded"));
    assert!(write(
        &repo,
        json!({"kind":"memoryBatch","ids":[original],"operation":"delete"})
    )
    .is_err());
    assert!(write(&repo,json!({"kind":"saveMemory","id":null,"input":memory("Key","API key: fiction-should-be-blocked")})).is_err());
    let transient = id(write(
        &repo,
        json!({"kind":"saveMemory","id":null,"input":memory("Temporary","A removable record.")}),
    ));
    let mut updated = memory("Temporary updated", "Edited note");
    updated["status"] = json!("archived");
    id(write(
        &repo,
        json!({"kind":"saveMemory","id":transient,"input":updated}),
    ));
    let AssetRecords::Search(hits) = read(&repo, json!({"kind":"search","query":"temporary"}))
    else {
        panic!()
    };
    assert!(hits.is_empty());
    id(write(
        &repo,
        json!({"kind":"memoryBatch","ids":[transient],"operation":"delete"}),
    ));
}

#[test]
fn context_templates_are_deterministic_and_exclude_high_secrets_and_inactive_memories() {
    let repo = repository().unwrap();
    let project = repo.change(serde_json::from_value(json!({"kind":"saveProject","id":null,"input":{
        "title":"Fictional lunar observatory","category":"research","status":"active",
        "summary":"A synthetic research fixture.","bodyMarkdown":"# Dataset\nFictional inputs",
    }})).unwrap()).unwrap();
    let mut item = memory("Public fixture", "Ordinary synthetic text");
    item["projectId"] = json!(project);
    id(write(
        &repo,
        json!({"kind":"saveMemory","id":null,"input":item}),
    ));
    for (title, sensitivity, status) in [
        ("High fixture", "high", "confirmed"),
        ("Draft fixture", "ordinary", "draft"),
        ("Archive fixture", "ordinary", "archived"),
    ] {
        let mut item = memory(title, "Nonexport text");
        item["sensitivity"] = json!(sensitivity);
        item["status"] = json!(status);
        id(write(
            &repo,
            json!({"kind":"saveMemory","id":null,"input":item}),
        ));
    }
    let note = id(write(
        &repo,
        json!({"kind":"saveNote","id":null,"input":{
            "title":"Fictional linked note","category":"research","markdown":"API Key: fixture-secret-value\n",
            "projectId":project,"tags":["atlas"],"sensitivity":"ordinary",
        }}),
    ));
    let request = json!({"kind":"context","options":{"template":"project","projectId":project,
        "scopes":["projects","memories","knowledge"],"noteIds":[note]}});
    let response = serde_json::to_value(read(&repo, request.clone())).unwrap();
    assert_eq!(
        response,
        serde_json::to_value(read(&repo, request)).unwrap()
    );
    let docs = response["data"]["markdown"].as_str().unwrap();
    assert!(
        docs.contains("Fictional lunar observatory")
            && docs.contains("Public fixture")
            && docs.contains("Fictional linked note")
    );
    for excluded in [
        "High fixture",
        "Draft fixture",
        "Archive fixture",
        "fixture-secret-value",
    ] {
        assert!(!docs.contains(excluded));
        assert!(!response["data"]["json"]
            .as_str()
            .unwrap()
            .contains(excluded));
    }
    let filtered = serde_json::to_value(read(
        &repo,
        json!({"kind":"context","options":{
            "template":"research","scopes":["memories","knowledge"],"noteIds":[note],
            "tag":"atlas","category":"research","updatedSince":"2020-01-01"
        }}),
    ))
    .unwrap();
    assert_eq!(filtered["data"]["count"], 2);
}

#[test]
fn knowledge_goals_interests_validate_and_project_deletion_preserves_records() {
    let repo = repository().unwrap();
    let project = repo
        .change(
            serde_json::from_value(json!({"kind":"saveProject","id":null,"input":{
                "title":"Synthetic team","category":"research","status":"active","bodyMarkdown":"",
            }}))
            .unwrap(),
        )
        .unwrap();
    let note = id(write(
        &repo,
        json!({"kind":"saveNote","id":null,"input":{"title":"Fictional lab notes",
        "category":"research","markdown":"Observations","tags":[],"projectId":project,"sensitivity":"ordinary"}}),
    ));
    let attachment = id(write(
        &repo,
        json!({"kind":"addAttachment","noteId":note,"name":"sample.txt","content":[1,2,3]}),
    ));
    assert_eq!(repo.attachment(&note, &attachment).unwrap().1, [1, 2, 3]);
    assert!(write(
        &repo,
        json!({"kind":"addAttachment","noteId":note,"name":"../invalid","content":[1]})
    )
    .is_err());
    let mut goal = json!({"kind":"saveGoal","id":null,"input":{"title":"Finish fictional analysis","category":"research","horizon":"medium",
        "status":"active","startedOn":"2026-01-01","dueOn":"2026-06-01","notes":"Synthetic notes","projectId":project,"progress":null,
        "milestones":[{"id":null,"title":"Collect mock data","dueOn":null,"completed":true}]}});
    let goal_id = id(write(&repo, goal.clone()));
    goal["id"] = json!(goal_id);
    goal["input"]["progress"] = json!(200);
    assert!(write(&repo, goal).is_err());
    id(write(
        &repo,
        json!({"kind":"saveInterest","id":null,"input":{"name":"Fictional book","category":"Cartography",
        "notes":"Long notes","rating":"Recommended","recordedOn":"2026-02-01","tags":["map"]}}),
    ));
    let AssetRecords::ProjectAssets(related) =
        read(&repo, json!({"kind":"projectAssets","projectId":project}))
    else {
        panic!()
    };
    assert_eq!(related.notes[0].id, note);
    repo.change(serde_json::from_value(json!({"kind":"deleteProject","id":project})).unwrap())
        .unwrap();
    let AssetRecords::Goals(goals) = read(&repo, json!({"kind":"goals"})) else {
        panic!()
    };
    assert_eq!(goals[0].id, goal_id);
    assert_eq!(goals[0].input.progress, None);
    assert!(goals[0].input.project_id.is_none() && goals[0].input.milestones[0].completed);
    let AssetRecords::Notes(notes) = read(&repo, json!({"kind":"notes"})) else {
        panic!()
    };
    assert!(notes[0].input.project_id.is_none());
    id(write(&repo, json!({"kind":"deleteNote","id":note})));
    assert!(repo.attachment(&note, &attachment).is_err());
    let stored = repo
        .connection
        .lock()
        .unwrap()
        .query_row("SELECT count(*) FROM attachments", [], |row| {
            row.get::<_, i32>(0)
        })
        .unwrap();
    assert_eq!(stored, 0);
}
