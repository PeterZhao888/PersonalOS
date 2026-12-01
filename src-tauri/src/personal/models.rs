use serde::{Deserialize, Serialize};

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Read {
    Profile,
    Projects,
    Project { id: String },
    Timeline,
    Travel,
    DisplayScale,
}

#[derive(Serialize)]
#[serde(tag = "kind", content = "data", rename_all = "camelCase")]
pub enum Records {
    Profile(Option<Profile>),
    Projects(Vec<Project>),
    Project(ProjectDetail),
    Timeline(Vec<Event>),
    Travel(Travel),
    DisplayScale(u16),
}

#[derive(Deserialize)]
#[serde(
    tag = "kind",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum Change {
    SaveProfile {
        id: Option<String>,
        input: ProfileInput,
    },
    DeleteProfile {
        id: String,
    },
    SaveProject {
        id: Option<String>,
        input: ProjectInput,
    },
    ArchiveProject {
        id: String,
    },
    DeleteProject {
        id: String,
    },
    SaveLog {
        id: Option<String>,
        project_id: String,
        input: LogInput,
    },
    DeleteLog {
        id: String,
        project_id: String,
    },
    SaveMilestone {
        id: Option<String>,
        project_id: String,
        input: MilestoneInput,
    },
    DeleteMilestone {
        id: String,
        project_id: String,
    },
    SaveEvent {
        id: Option<String>,
        input: EventInput,
    },
    DeleteEvent {
        id: String,
    },
    SavePlace {
        id: Option<String>,
        input: PlaceInput,
    },
    DeletePlace {
        id: String,
    },
    SaveVisit {
        id: Option<String>,
        place_id: String,
        input: VisitInput,
    },
    DeleteVisit {
        id: String,
        place_id: String,
    },
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileInput {
    pub display_name: String,
    pub bio: Option<String>,
    pub items: Vec<ProfileItem>,
    #[serde(default)]
    pub removed_item_ids: Vec<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Profile {
    pub id: String,
    pub display_name: String,
    pub bio: Option<String>,
    pub items: Vec<ProfileItem>,
}

#[derive(Deserialize, Serialize)]
pub struct ProfileItem {
    pub id: Option<String>,
    pub section: String,
    pub label: String,
    pub value: String,
    pub sensitivity: String,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectInput {
    pub title: String,
    pub category: String,
    pub status: String,
    pub summary: Option<String>,
    pub started_on: Option<String>,
    pub local_path: Option<String>,
    pub external_url: Option<String>,
    pub body_markdown: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub id: String,
    pub title: String,
    pub category: String,
    pub status: String,
    pub summary: Option<String>,
    pub started_on: Option<String>,
}

#[derive(Serialize)]
pub struct ProjectDetail {
    pub id: String,
    #[serde(flatten)]
    pub input: ProjectInput,
    pub logs: Vec<ProjectLog>,
    pub milestones: Vec<Milestone>,
}

#[derive(Deserialize, Serialize)]
pub struct LogInput {
    pub date: String,
    pub kind: String,
    pub content: String,
}

#[derive(Serialize)]
pub struct ProjectLog {
    pub id: String,
    #[serde(flatten)]
    pub input: LogInput,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MilestoneInput {
    pub title: String,
    pub status: String,
    pub due_on: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Milestone {
    pub id: String,
    #[serde(flatten)]
    pub input: MilestoneInput,
    pub completed_on: Option<String>,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EventInput {
    pub title: String,
    pub category: String,
    pub status: String,
    pub date_start: Option<String>,
    pub date_end: Option<String>,
    pub date_precision: String,
    pub description: Option<String>,
    pub project_ids: Vec<String>,
    pub place_ids: Vec<String>,
}

#[derive(Serialize)]
pub struct Event {
    pub id: String,
    #[serde(flatten)]
    pub input: EventInput,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaceInput {
    pub city: String,
    pub country_code: String,
    pub country_name: String,
    pub latitude: f64,
    pub longitude: f64,
}

#[derive(Serialize)]
pub struct Place {
    pub id: String,
    #[serde(flatten)]
    pub input: PlaceInput,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VisitInput {
    pub date_start: Option<String>,
    pub date_end: Option<String>,
    pub date_precision: String,
    pub status: String,
    pub purpose: Option<String>,
    pub notes: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Visit {
    pub id: String,
    pub place_id: String,
    #[serde(flatten)]
    pub input: VisitInput,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaceEvent {
    pub place_id: String,
    pub id: String,
    pub title: String,
    pub date_start: Option<String>,
    pub status: String,
}

#[derive(Serialize)]
pub struct Travel {
    pub places: Vec<Place>,
    pub visits: Vec<Visit>,
    pub events: Vec<PlaceEvent>,
}
