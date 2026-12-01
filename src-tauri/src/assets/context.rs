use super::{memory, records, redact};
use crate::{
    db::query,
    personal::{self, Failure},
};
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};

#[derive(Clone, Copy, Deserialize, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
enum Template {
    General,
    Research,
    Project,
}

#[derive(Clone, Copy, Deserialize, PartialEq, Eq, Hash)]
#[serde(rename_all = "camelCase")]
enum Scope {
    Profile,
    Education,
    Research,
    Projects,
    Timeline,
    Travel,
    Interests,
    Goals,
    AiInstructions,
    Memories,
    Knowledge,
}

impl Scope {
    const ALL: [Self; 11] = [
        Self::Profile,
        Self::Education,
        Self::Research,
        Self::Projects,
        Self::Timeline,
        Self::Travel,
        Self::Interests,
        Self::Goals,
        Self::AiInstructions,
        Self::Memories,
        Self::Knowledge,
    ];

    fn labels(self) -> (&'static str, &'static str) {
        match self {
            Self::Profile => ("profile", "个人档案"),
            Self::Education => ("education", "教育经历"),
            Self::Research => ("research", "科研方向"),
            Self::Projects => ("projects", "项目详情"),
            Self::Timeline => ("timeline", "人生时间线"),
            Self::Travel => ("travel", "旅行足迹"),
            Self::Interests => ("interests", "兴趣爱好"),
            Self::Goals => ("goals", "长期目标"),
            Self::AiInstructions => ("aiInstructions", "AI 交互指令"),
            Self::Memories => ("memories", "已确认记忆"),
            Self::Knowledge => ("knowledge", "知识文档"),
        }
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Options {
    template: Template,
    scopes: HashSet<Scope>,
    category: Option<String>,
    tag: Option<String>,
    project_id: Option<String>,
    updated_since: Option<String>,
    #[serde(default)]
    note_ids: HashSet<String>,
    #[serde(default)]
    include_high: bool,
}

impl Options {
    fn matches(&self, category: &str, tags: &[String], updated: &str) -> bool {
        self.category
            .as_ref()
            .is_none_or(|value| category.to_lowercase() == value.trim().to_lowercase())
            && self.tag.as_ref().is_none_or(|value| {
                tags.iter()
                    .any(|tag| tag.to_lowercase() == value.trim().to_lowercase())
            })
            && self
                .updated_since
                .as_ref()
                .is_none_or(|value| updated >= value.as_str())
    }

    fn sensitivity(&self, value: &str) -> bool {
        value != "high" || self.include_high
    }
}

#[derive(Serialize)]
pub struct ContextFiles {
    markdown: String,
    json: String,
    count: usize,
}

fn serialize(value: impl Serialize) -> Value {
    serde_json::to_value(value).expect("Personal records have JSON-compatible fields")
}

fn updates(db: &Connection, sql: &str) -> rusqlite::Result<HashMap<String, String>> {
    Ok(query(db, sql, [], |row| Ok((row.get(0)?, row.get(1)?)))?
        .into_iter()
        .collect())
}

pub fn generate(db: &Connection, options: Options) -> Result<ContextFiles, Failure> {
    use personal::models::{Read, Records};
    use personal::read::records as read;
    if options.scopes.is_empty() {
        return Err(Failure::invalid("至少选择一个导出范围。"));
    }
    if options.template == Template::Project && options.project_id.is_none() {
        return Err(Failure::invalid("请选择上下文对应的项目。"));
    }
    super::validation::day(options.updated_since.as_deref())?;
    let Records::Projects(projects) = read(db, Read::Projects)? else {
        unreachable!()
    };
    if let Some(id) = &options.project_id {
        if !projects.iter().any(|item| &item.id == id) {
            return Err(Failure::Missing);
        }
    }
    let project_matches = |id: Option<&str>| -> bool {
        if let Some(project) = options.project_id.as_deref() {
            return Some(project) == id;
        }
        options.template != Template::Research
            || id.is_some_and(|id| {
                projects
                    .iter()
                    .any(|item| item.id == id && item.category == "research")
            })
    };
    let profile = if options
        .scopes
        .iter()
        .any(|item| matches!(item, Scope::Profile | Scope::Education | Scope::Research))
    {
        let Records::Profile(profile) = read(db, Read::Profile)? else {
            unreachable!()
        };
        profile
    } else {
        None
    };
    let profile_updates = if profile.is_some() {
        updates(
            db,
            "SELECT id,updated_at FROM profile UNION ALL SELECT id,updated_at FROM profile_items",
        )?
    } else {
        HashMap::new()
    };
    let memory_scopes = options.scopes.contains(&Scope::Memories)
        || options.scopes.contains(&Scope::AiInstructions);
    let memories = if memory_scopes {
        memory::list(db)?
    } else {
        Vec::new()
    };
    let mut selections = serde_json::Map::new();
    for scope in Scope::ALL {
        if !options.scopes.contains(&scope) {
            continue;
        }
        let entries = match scope {
            Scope::Profile | Scope::Education | Scope::Research => {
                let mut items = Vec::new();
                if let Some(profile) = &profile {
                    if scope == Scope::Profile
                        && options.matches("profile", &[], &profile_updates[&profile.id])
                    {
                        items.push(json!({"displayName":profile.display_name,"bio":profile.bio,"updatedAt":profile_updates[&profile.id]}));
                    }
                    for item in &profile.items {
                        let section = match scope {
                            Scope::Education => item.section == "education",
                            Scope::Research => item.section == "research",
                            _ => !matches!(item.section.as_str(), "education" | "research"),
                        };
                        let stamp = item
                            .id
                            .as_deref()
                            .and_then(|id| profile_updates.get(id))
                            .map(String::as_str)
                            .unwrap_or("");
                        if section
                            && options.sensitivity(&item.sensitivity)
                            && options.matches(&item.section, &[], stamp)
                        {
                            items.push(json!({"label":item.label,"value":item.value,"section":item.section,"updatedAt":stamp}));
                        }
                    }
                }
                items
            }
            Scope::Projects => {
                let timestamps = updates(db, "SELECT id,updated_at FROM projects")?;
                let mut details = Vec::new();
                for project in &projects {
                    let stamp = &timestamps[&project.id];
                    if !project_matches(Some(&project.id))
                        || !options.matches(&project.category, &[], stamp)
                    {
                        continue;
                    }
                    let Records::Project(mut detail) = read(
                        db,
                        Read::Project {
                            id: project.id.clone(),
                        },
                    )?
                    else {
                        unreachable!()
                    };
                    detail.input.local_path = None;
                    detail.input.external_url = None;
                    let mut value = serialize(detail);
                    let map = value.as_object_mut().unwrap();
                    map.remove("localPath");
                    map.remove("externalUrl");
                    map.insert("updatedAt".into(), json!(stamp));
                    details.push(value);
                }
                details
            }
            Scope::Timeline => {
                let timestamps = updates(db, "SELECT id,updated_at FROM timeline_events")?;
                let Records::Timeline(events) = read(db, Read::Timeline)? else {
                    unreachable!()
                };
                events
                    .into_iter()
                    .filter_map(|event| {
                        let stamp = &timestamps[&event.id];
                        let relevant = if options.project_id.is_some() {
                            event
                                .input
                                .project_ids
                                .iter()
                                .any(|id| project_matches(Some(id)))
                        } else if options.template == Template::Research {
                            matches!(event.input.category.as_str(), "research" | "education")
                                || event
                                    .input
                                    .project_ids
                                    .iter()
                                    .any(|id| project_matches(Some(id)))
                        } else {
                            true
                        };
                        (relevant && options.matches(&event.input.category, &[], stamp)).then(
                            || {
                                let mut value = serialize(event);
                                value["updatedAt"] = json!(stamp);
                                value
                            },
                        )
                    })
                    .collect()
            }
            Scope::Travel => {
                let timestamps = updates(db, "SELECT id,coalesce(updated_at,'') FROM visits")?;
                let Records::Travel(travel) = read(db, Read::Travel)? else {
                    unreachable!()
                };
                let places: HashMap<_, _> = travel
                    .places
                    .into_iter()
                    .map(|place| (place.id.clone(), place))
                    .collect();
                travel
                    .visits
                    .into_iter()
                    .filter(|visit| {
                        visit.input.status == "visited"
                            && options.matches("travel", &[], &timestamps[&visit.id])
                    })
                    .filter_map(|visit| {
                        places.get(&visit.place_id).map(|place| {
                            let stamp = &timestamps[&visit.id];
                            let mut value = serialize(visit);
                            if !stamp.is_empty() {
                                value["updatedAt"] = json!(stamp);
                            }
                            value["city"] = json!(place.input.city);
                            value["country"] = json!(place.input.country_name);
                            value["countryCode"] = json!(place.input.country_code);
                            value
                        })
                    })
                    .collect()
            }
            Scope::Interests => records::interests(db)?
                .into_iter()
                .filter(|item| {
                    options.matches(&item.input.category, &item.input.tags, &item.updated_at)
                })
                .map(serialize)
                .collect(),
            Scope::Goals => records::goals(db)?
                .into_iter()
                .filter(|item| {
                    item.input.status != "archived"
                        && (options.template != Template::General || item.input.horizon == "long")
                        && (options.project_id.is_none() && options.template != Template::Research
                            || project_matches(item.input.project_id.as_deref())
                            || options.project_id.is_none()
                                && matches!(
                                    item.input.category.as_str(),
                                    "research" | "academic" | "科研" | "学业"
                                ))
                        && options.matches(&item.input.category, &[], &item.updated_at)
                })
                .map(serialize)
                .collect(),
            Scope::AiInstructions | Scope::Memories => memories
                .iter()
                .filter(|item| {
                    let input = &item.input;
                    let instruction = matches!(
                        input.category.to_lowercase().as_str(),
                        "ai_instructions" | "ai instructions" | "ai 交互指令"
                    );
                    let relevant = if options.project_id.is_some() {
                        project_matches(input.project_id.as_deref())
                    } else if options.template == Template::Research {
                        matches!(input.category.as_str(), "research" | "education")
                            || instruction
                            || project_matches(input.project_id.as_deref())
                    } else {
                        true
                    };
                    input.status == "confirmed"
                        && instruction == (scope == Scope::AiInstructions)
                        && relevant
                        && options.sensitivity(&input.sensitivity)
                        && options.matches(&input.category, &input.tags, &item.updated_at)
                })
                .map(|item| {
                    let mut value = serialize(item);
                    value.as_object_mut().unwrap().remove("supersedesId");
                    value
                })
                .collect(),
            Scope::Knowledge => records::notes(db)?
                .into_iter()
                .filter(|item| {
                    options.note_ids.contains(&item.id)
                        && (options.project_id.is_none()
                            || project_matches(item.input.project_id.as_deref()))
                        && options.sensitivity(&item.input.sensitivity)
                        && options.matches(&item.input.category, &item.input.tags, &item.updated_at)
                })
                .map(|note| {
                    let mut value = serialize(note);
                    value.as_object_mut().unwrap().remove("attachments");
                    value
                })
                .collect(),
        };
        selections.insert(scope.labels().0.into(), Value::Array(entries));
    }
    let mut output = json!({"format":"personalos-context","version":1,"template":options.template,"sections":selections});
    redact(&mut output);
    let mut markdown = format!("# {}\n\n此文件可作为其他 AI 的上下文。目标平台是否将内容写入原生长期记忆，由该平台决定。\n", match options.template {
        Template::General => "General Context · 个人背景",
        Template::Research => "Research Context · 科研背景",
        Template::Project => "Project Context · 项目上下文",
    });
    let mut count = 0;
    for scope in Scope::ALL {
        let (key, label) = scope.labels();
        if let Some(entries) = output["sections"][key].as_array() {
            markdown.push_str(&format!("\n## {label}\n"));
            if entries.is_empty() {
                markdown.push_str("\n（无匹配记录）\n");
            }
            for entry in entries {
                markdown_entry(&mut markdown, entry);
                count += 1;
            }
        }
    }
    Ok(ContextFiles {
        markdown,
        json: serde_json::to_string_pretty(&output).expect("Context JSON is serializable") + "\n",
        count,
    })
}

fn markdown_entry(output: &mut String, entry: &Value) {
    let Some(fields) = entry.as_object() else {
        return;
    };
    let heading_fields = ["title", "displayName", "name", "label", "city"];
    if let Some(title) = heading_fields
        .iter()
        .find_map(|key| fields.get(*key).and_then(Value::as_str))
    {
        output.push_str(&format!(
            "\n### {}\n",
            title.split_whitespace().collect::<Vec<_>>().join(" ")
        ));
    }
    for (key, value) in fields {
        if heading_fields.contains(&key.as_str())
            || key == "id"
            || key.ends_with("Id")
            || key.ends_with("Ids")
            || value.is_null()
        {
            continue;
        }
        let label = match key.as_str() {
            "bio" => "简介",
            "category" => "分类",
            "summary" => "摘要",
            "status" => "状态",
            "source" => "来源",
            "date" | "dateStart" | "startedOn" | "recordedOn" => "日期",
            "dateEnd" => "结束时间",
            "datePrecision" => "日期精度",
            "dueOn" => "截止日期",
            "completedOn" => "完成日期",
            "createdAt" => "创建时间",
            "updatedAt" => "更新时间",
            "country" => "国家或地区",
            "countryCode" => "国家或地区代码",
            "rating" => "评价",
            "purpose" => "目的",
            "sensitivity" => "敏感程度",
            "section" => "档案分组",
            "kind" => "类型",
            "value" => "内容",
            "completed" => "已完成",
            "horizon" => "目标周期",
            "progress" => "手动进度（%）",
            "tags" => "标签",
            "logs" => "项目日志",
            "milestones" => "里程碑",
            _ => key,
        };
        match value {
            Value::String(text) if !text.is_empty() => {
                if matches!(
                    key.as_str(),
                    "markdown" | "bodyMarkdown" | "content" | "notes" | "description"
                ) {
                    output.push_str(&format!("\n{text}\n"));
                } else {
                    output.push_str(&format!("- {label}：{text}\n"));
                }
            }
            Value::Array(items) if !items.is_empty() => {
                if items.iter().all(Value::is_string) {
                    let joined = items
                        .iter()
                        .filter_map(Value::as_str)
                        .collect::<Vec<_>>()
                        .join("、");
                    output.push_str(&format!("- {label}：{joined}\n"));
                } else {
                    output.push_str(&format!("\n**{label}**\n"));
                    for item in items {
                        markdown_entry(output, item);
                    }
                }
            }
            Value::Number(_) | Value::Bool(_) => output.push_str(&format!("- {label}：{value}\n")),
            _ => {}
        }
    }
}
