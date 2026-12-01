use serde::{Deserialize, Serialize};

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MemoryInput {
    pub title: String,
    pub content: String,
    pub category: String,
    pub tags: Vec<String>,
    pub source: String,
    pub project_id: Option<String>,
    pub status: String,
    pub sensitivity: String,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Memory {
    pub id: String,
    #[serde(flatten)]
    pub input: MemoryInput,
    pub supersedes_id: Option<String>,
    pub created_at: String,
    pub updated_at: String,
    #[serde(skip)]
    pub import_id: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportEntry {
    pub input: MemoryInput,
    pub import_id: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportCheck {
    pub duplicate: bool,
    pub conflicts: Vec<Conflict>,
    pub batch_conflict: bool,
}

#[derive(Serialize)]
pub struct Conflict {
    pub id: String,
    pub title: String,
    pub status: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportDecision {
    #[serde(flatten)]
    pub entry: ImportEntry,
    pub replace_id: Option<String>,
    #[serde(default)]
    pub keep_conflict: bool,
}

#[derive(Serialize)]
pub struct ImportResult {
    pub inserted: usize,
    pub duplicates: usize,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NoteInput {
    pub title: String,
    pub markdown: String,
    pub category: String,
    pub tags: Vec<String>,
    pub project_id: Option<String>,
    pub sensitivity: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Note {
    pub id: String,
    #[serde(flatten)]
    pub input: NoteInput,
    pub updated_at: String,
    pub attachments: Vec<Attachment>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Attachment {
    pub id: String,
    pub name: String,
    pub size: i64,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GoalInput {
    pub title: String,
    pub category: String,
    pub horizon: String,
    pub status: String,
    pub started_on: Option<String>,
    pub due_on: Option<String>,
    pub notes: String,
    pub project_id: Option<String>,
    pub progress: Option<u8>,
    pub milestones: Vec<GoalMilestone>,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GoalMilestone {
    pub id: Option<String>,
    pub title: String,
    pub due_on: Option<String>,
    pub completed: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Goal {
    pub id: String,
    #[serde(flatten)]
    pub input: GoalInput,
    pub updated_at: String,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InterestInput {
    pub name: String,
    pub category: String,
    pub notes: String,
    pub rating: String,
    pub recorded_on: Option<String>,
    pub tags: Vec<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Interest {
    pub id: String,
    #[serde(flatten)]
    pub input: InterestInput,
    pub updated_at: String,
}

#[derive(Serialize)]
pub struct ProjectFile {
    pub id: String,
    pub label: String,
    pub path: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ProjectTarget {
    Folder,
    Link,
    File { id: String },
}

#[derive(Deserialize)]
#[serde(
    tag = "kind",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum AssetRead {
    Memories,
    Notes,
    Goals,
    Interests,
    Search { query: String },
    ImportCheck { entries: Vec<ImportEntry> },
    ProjectAssets { project_id: String },
    Context { options: super::context::Options },
}

#[derive(Serialize)]
#[serde(tag = "kind", content = "data", rename_all = "camelCase")]
pub enum AssetRecords {
    Memories(Vec<Memory>),
    Notes(Vec<Note>),
    Goals(Vec<Goal>),
    Interests(Vec<Interest>),
    Search(Vec<SearchHit>),
    ImportCheck(Vec<ImportCheck>),
    ProjectAssets(ProjectAssets),
    Context(super::context::ContextFiles),
}

#[derive(Serialize)]
pub struct SearchHit {
    pub page: &'static str,
    pub id: String,
    pub title: String,
}

#[derive(Serialize)]
pub struct ProjectAssets {
    pub files: Vec<ProjectFile>,
    pub notes: Vec<Note>,
}

#[derive(Deserialize)]
#[serde(
    tag = "kind",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum AssetChange {
    SaveMemory {
        id: Option<String>,
        input: MemoryInput,
        replace_id: Option<String>,
    },
    MemoryBatch {
        ids: Vec<String>,
        operation: MemoryOperation,
    },
    ImportMemories {
        entries: Vec<ImportDecision>,
    },
    SaveNote {
        id: Option<String>,
        input: NoteInput,
    },
    DeleteNote {
        id: String,
    },
    LinkNote {
        id: String,
        project_id: Option<String>,
    },
    AddAttachment {
        note_id: String,
        name: String,
        content: Vec<u8>,
    },
    DeleteAttachment {
        note_id: String,
        id: String,
    },
    SaveGoal {
        id: Option<String>,
        input: GoalInput,
    },
    DeleteGoal {
        id: String,
    },
    SaveInterest {
        id: Option<String>,
        input: InterestInput,
    },
    DeleteInterest {
        id: String,
    },
    SaveProjectFile {
        id: Option<String>,
        project_id: String,
        label: String,
        path: String,
    },
    DeleteProjectFile {
        project_id: String,
        id: String,
    },
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum MemoryOperation {
    Archive,
    Confirm,
    Delete,
}

#[derive(Serialize)]
#[serde(untagged)]
pub enum AssetResult {
    Id(String),
    Import(ImportResult),
}
