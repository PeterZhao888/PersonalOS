use super::{
    checked_text, ensure_changed, models::*, new_id, now, read_tags, sensitivity, tags, validation,
    MAX_ATTACHMENT, MAX_TEXT,
};
use crate::{db::query, local_files::OpenTarget, personal::Failure};
use rusqlite::{params, Connection, OptionalExtension};
use std::collections::{HashMap, HashSet};

pub fn notes(db: &Connection) -> Result<Vec<Note>, Failure> {
    let links = query(db,
        "SELECT n.note_id,a.id,a.display_name,a.size_bytes FROM note_attachments n JOIN attachments a ON a.id=n.attachment_id ORDER BY a.display_name,a.id",
        [], |row| Ok((row.get::<_, String>(0)?, Attachment { id: row.get(1)?, name: row.get(2)?, size: row.get(3)? })))?;
    let mut attachments = HashMap::<_, Vec<_>>::new();
    for (note, attachment) in links {
        attachments.entry(note).or_default().push(attachment);
    }
    Ok(query(db,
        "SELECT id,title,markdown,category,tags,project_id,sensitivity,updated_at FROM knowledge_notes ORDER BY updated_at DESC,id",
        [], |row| {
            let id: String = row.get(0)?;
            Ok(Note { attachments: attachments.remove(&id).unwrap_or_default(), id,
                input: NoteInput { title: row.get(1)?, markdown: row.get(2)?, category: row.get(3)?,
                    tags: read_tags(row, 4)?, project_id: row.get(5)?, sensitivity: row.get(6)? },
                updated_at: row.get(7)? })
        })?)
}

pub fn goals(db: &Connection) -> Result<Vec<Goal>, Failure> {
    let mut milestones = HashMap::<_, Vec<_>>::new();
    for (goal, milestone) in query(db,
        "SELECT goal_id,id,title,due_on,completed FROM goal_milestones ORDER BY goal_id,position,id",
        [], |row| Ok((row.get::<_, String>(0)?, GoalMilestone { id: Some(row.get(1)?), title: row.get(2)?,
            due_on: row.get(3)?, completed: row.get(4)? })))? {
        milestones.entry(goal).or_default().push(milestone);
    }
    Ok(query(db,
        "SELECT id,title,category,horizon,status,started_on,due_on,coalesce(notes,''),project_id,progress,updated_at
         FROM goals ORDER BY status='archived', due_on IS NULL,due_on,updated_at DESC,id",
        [], |row| {
            let id: String = row.get(0)?;
            let input = GoalInput { title: row.get(1)?, category: row.get(2)?, horizon: row.get(3)?, status: row.get(4)?,
                started_on: row.get(5)?, due_on: row.get(6)?, notes: row.get(7)?, project_id: row.get(8)?,
                progress: row.get(9)?, milestones: milestones.remove(&id).unwrap_or_default() };
            Ok(Goal { id, input, updated_at: row.get(10)? })
        })?)
}

pub fn interests(db: &Connection) -> Result<Vec<Interest>, Failure> {
    Ok(query(
        db,
        "SELECT id,name,category,coalesce(notes,''),coalesce(rating,''),recorded_on,tags,updated_at
         FROM interests ORDER BY recorded_on IS NULL,recorded_on DESC,updated_at DESC,id",
        [],
        |row| {
            Ok(Interest {
                id: row.get(0)?,
                input: InterestInput {
                    name: row.get(1)?,
                    category: row.get(2)?,
                    notes: row.get(3)?,
                    rating: row.get(4)?,
                    recorded_on: row.get(5)?,
                    tags: read_tags(row, 6)?,
                },
                updated_at: row.get(7)?,
            })
        },
    )?)
}

pub fn search(db: &Connection, needle: &str) -> Result<Vec<SearchHit>, Failure> {
    let needle = needle.trim().to_lowercase();
    if needle.chars().count() < 2 || needle.len() > 360 {
        return Ok(Vec::new());
    }
    const QUERIES: [(&str, &str); 6] = [
        ("memory", "SELECT id,title FROM memories WHERE status IN ('draft','confirmed') AND sensitivity!='high'
                    AND instr(lower(title||' '||content||' '||category||' '||tags),?1)>0 ORDER BY updated_at DESC,id LIMIT 5"),
        ("knowledge", "SELECT id,title FROM knowledge_notes WHERE sensitivity!='high' AND instr(lower(title||' '||markdown||' '||category||' '||tags),?1)>0 ORDER BY updated_at DESC,id LIMIT 5"),
        ("goals", "SELECT id,title FROM goals WHERE status!='archived' AND instr(lower(title||' '||coalesce(notes,'')||' '||category),?1)>0 ORDER BY updated_at DESC,id LIMIT 5"),
        ("interests", "SELECT id,name FROM interests WHERE instr(lower(name||' '||coalesce(notes,'')||' '||category||' '||tags),?1)>0 ORDER BY updated_at DESC,id LIMIT 5"),
        ("projects", "SELECT id,title FROM projects WHERE status!='archived' AND instr(lower(title||' '||coalesce(summary,'')||' '||body_markdown),?1)>0 ORDER BY updated_at DESC,id LIMIT 5"),
        ("timeline", "SELECT id,title FROM timeline_events WHERE instr(lower(title||' '||coalesce(description,'')),?1)>0 ORDER BY updated_at DESC,id LIMIT 5"),
    ];
    let mut hits = Vec::new();
    for (page, sql) in QUERIES {
        hits.extend(query(db, sql, [&needle], |row| {
            Ok(SearchHit {
                page,
                id: row.get(0)?,
                title: row.get(1)?,
            })
        })?);
    }
    Ok(hits)
}

pub fn project_assets(db: &Connection, id: &str) -> Result<ProjectAssets, Failure> {
    let files = query(
        db,
        "SELECT id,label,local_path FROM project_files WHERE project_id=? ORDER BY label,id",
        [id],
        |row| {
            Ok(ProjectFile {
                id: row.get(0)?,
                label: row.get(1)?,
                path: row.get(2)?,
            })
        },
    )?;
    let notes = notes(db)?
        .into_iter()
        .filter(|note| note.input.project_id.as_deref() == Some(id))
        .collect();
    Ok(ProjectAssets { files, notes })
}

pub fn project_target(
    db: &Connection,
    project_id: &str,
    target: ProjectTarget,
) -> Result<OpenTarget, Failure> {
    let value: Option<String> = match target {
        ProjectTarget::Folder => db.query_row(
            "SELECT local_path FROM projects WHERE id=?",
            [project_id],
            |row| row.get(0),
        )?,
        ProjectTarget::Link => db.query_row(
            "SELECT external_url FROM projects WHERE id=?",
            [project_id],
            |row| row.get(0),
        )?,
        ProjectTarget::File { ref id } => db
            .query_row(
                "SELECT local_path FROM project_files WHERE project_id=? AND id=?",
                (project_id, id),
                |row| row.get(0),
            )
            .optional()?,
    };
    let value = value.ok_or(Failure::Missing)?;
    Ok(match target {
        ProjectTarget::Folder => OpenTarget::Folder(value),
        ProjectTarget::Link => OpenTarget::Url(value),
        ProjectTarget::File { .. } => OpenTarget::Document(value),
    })
}

fn save_goal(db: &Connection, id: Option<String>, input: GoalInput) -> Result<String, Failure> {
    let title = validation::text(&input.title, "目标标题", 360)?;
    let category = validation::text(&input.category, "目标分类", 160)?;
    checked_text(&input.notes, MAX_TEXT)?;
    validation::choice(
        &input.horizon,
        &["short", "medium", "long"],
        "请选择有效的目标周期。",
    )?;
    validation::choice(
        &input.status,
        &["planned", "active", "completed", "paused", "archived"],
        "请选择有效的目标状态。",
    )?;
    validation::day(input.started_on.as_deref())?;
    validation::day(input.due_on.as_deref())?;
    if matches!((&input.started_on, &input.due_on), (Some(start), Some(end)) if start > end) {
        return Err(Failure::invalid("截止日期须在开始日期之后或为同一天。"));
    }
    if input.progress.is_some_and(|progress| progress > 100) || input.milestones.len() > 100 {
        return Err(Failure::invalid(
            "进度须在 0 到 100 之间，每个目标最多 100 个里程碑。",
        ));
    }
    let stamp = now();
    let existing = id.is_some();
    let id = id.unwrap_or_else(new_id);
    if existing {
        ensure_changed(db.execute(
            "UPDATE goals SET title=?,category=?,horizon=?,status=?,started_on=?,due_on=?,notes=?,project_id=?,progress=?,updated_at=? WHERE id=?",
            params![title,category,input.horizon,input.status,input.started_on,input.due_on,input.notes,input.project_id,input.progress,stamp,id],
        )?)?;
    } else {
        db.execute(
            "INSERT INTO goals(title,category,horizon,status,started_on,due_on,notes,project_id,progress,updated_at,id) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
            params![title,category,input.horizon,input.status,input.started_on,input.due_on,input.notes,input.project_id,input.progress,stamp,id],
        )?;
    }
    let previous: HashSet<String> = query(
        db,
        "SELECT id FROM goal_milestones WHERE goal_id=?",
        [&id],
        |row| row.get(0),
    )?
    .into_iter()
    .collect();
    db.execute("DELETE FROM goal_milestones WHERE goal_id=?", [&id])?;
    for (position, step) in input.milestones.iter().enumerate() {
        let title = validation::text(&step.title, "里程碑名称", 360)?;
        validation::day(step.due_on.as_deref())?;
        match &step.id {
            Some(step_id) if !previous.contains(step_id) => return Err(Failure::Missing),
            _ => {}
        }
        let step_id = step.id.clone().unwrap_or_else(new_id);
        db.execute("INSERT INTO goal_milestones(id,goal_id,title,due_on,completed,position) VALUES(?,?,?,?,?,?)",
            params![step_id,id,title,step.due_on,step.completed,position as i64])?;
    }
    Ok(id)
}

pub fn write(db: &Connection, change: AssetChange) -> Result<String, Failure> {
    match change {
        AssetChange::SaveNote { id, input } => {
            let title = validation::text(&input.title, "笔记标题", 360)?;
            let category = validation::text(&input.category, "笔记分类", 160)?;
            let stored_tags = tags(&input.tags)?;
            checked_text(&input.markdown, MAX_TEXT)?;
            sensitivity(&input.sensitivity)?;
            let stamp = now();
            if let Some(id) = id {
                ensure_changed(db.execute(
                    "UPDATE knowledge_notes SET title=?,markdown=?,category=?,tags=?,project_id=?,sensitivity=?,updated_at=? WHERE id=?",
                    params![title,input.markdown,category,stored_tags,input.project_id,input.sensitivity,stamp,id],
                )?)?;
                return Ok(id);
            }
            let id = new_id();
            db.execute("INSERT INTO knowledge_notes(title,markdown,category,tags,project_id,sensitivity,updated_at,id) VALUES(?,?,?,?,?,?,?,?)",
                params![title,input.markdown,category,stored_tags,input.project_id,input.sensitivity,stamp,id])?;
            Ok(id)
        }
        AssetChange::DeleteNote { id } => {
            ensure_changed(db.execute("DELETE FROM knowledge_notes WHERE id=?", [&id])?)?;
            Ok(id)
        }
        AssetChange::LinkNote { id, project_id } => {
            ensure_changed(db.execute(
                "UPDATE knowledge_notes SET project_id=?,updated_at=? WHERE id=?",
                params![project_id, now(), id],
            )?)?;
            Ok(id)
        }
        AssetChange::AddAttachment {
            note_id,
            name,
            content,
        } => {
            let name = validation::text(&name, "附件名称", 255)?;
            if name.contains(['/', '\\', ':'])
                || name.chars().any(char::is_control)
                || matches!(name, "." | "..")
                || content.len() > MAX_ATTACHMENT
            {
                return Err(Failure::invalid("附件名称无效，或文件超过 20 MiB。"));
            }
            let id = new_id();
            let stamp = now();
            db.execute("INSERT INTO attachments(id,relative_path,display_name,size_bytes,created_at) VALUES(?,?,?,?,?)",
                params![id,id,name,content.len() as i64,stamp])?;
            db.execute(
                "INSERT INTO note_attachments(attachment_id,note_id,content) VALUES(?,?,?)",
                params![id, note_id, content],
            )?;
            db.execute(
                "UPDATE knowledge_notes SET updated_at=? WHERE id=?",
                params![stamp, note_id],
            )?;
            Ok(id)
        }
        AssetChange::DeleteAttachment { note_id, id } => {
            ensure_changed(db.execute(
                "DELETE FROM note_attachments WHERE attachment_id=? AND note_id=?",
                params![id, note_id],
            )?)?;
            db.execute(
                "UPDATE knowledge_notes SET updated_at=? WHERE id=?",
                params![now(), note_id],
            )?;
            Ok(id)
        }
        AssetChange::SaveGoal { id, input } => save_goal(db, id, input),
        AssetChange::DeleteGoal { id } => {
            ensure_changed(db.execute("DELETE FROM goals WHERE id=?", [&id])?)?;
            Ok(id)
        }
        AssetChange::SaveInterest { id, input } => {
            let name = validation::text(&input.name, "兴趣名称", 360)?;
            let category = validation::text(&input.category, "兴趣分类", 160)?;
            checked_text(&input.notes, MAX_TEXT)?;
            checked_text(&input.rating, 4000)?;
            validation::day(input.recorded_on.as_deref())?;
            let stored_tags = tags(&input.tags)?;
            let stamp = now();
            if let Some(id) = id {
                ensure_changed(db.execute(
                    "UPDATE interests SET name=?,category=?,notes=?,rating=?,recorded_on=?,tags=?,updated_at=? WHERE id=?",
                    params![name,category,input.notes,input.rating,input.recorded_on,stored_tags,stamp,id],
                )?)?;
                return Ok(id);
            }
            let id = new_id();
            db.execute("INSERT INTO interests(name,category,notes,rating,recorded_on,tags,updated_at,id) VALUES(?,?,?,?,?,?,?,?)",
                params![name,category,input.notes,input.rating,input.recorded_on,stored_tags,stamp,id])?;
            Ok(id)
        }
        AssetChange::DeleteInterest { id } => {
            ensure_changed(db.execute("DELETE FROM interests WHERE id=?", [&id])?)?;
            Ok(id)
        }
        AssetChange::SaveProjectFile {
            id,
            project_id,
            label,
            path,
        } => {
            let label = validation::text(&label, "文件名称", 360)?;
            let path = validation::text(&path, "本地文件路径", 4000)?;
            if !validation::project_path(path) {
                return Err(Failure::invalid("请输入有效的本地绝对路径。"));
            }
            if let Some(id) = id {
                ensure_changed(db.execute(
                    "UPDATE project_files SET label=?,local_path=? WHERE id=? AND project_id=?",
                    params![label, path, id, project_id],
                )?)?;
                return Ok(id);
            }
            let id = new_id();
            db.execute(
                "INSERT INTO project_files(id,project_id,label,local_path) VALUES(?,?,?,?)",
                params![id, project_id, label, path],
            )?;
            Ok(id)
        }
        AssetChange::DeleteProjectFile { project_id, id } => {
            ensure_changed(db.execute(
                "DELETE FROM project_files WHERE id=? AND project_id=?",
                params![id, project_id],
            )?)?;
            Ok(id)
        }
        _ => unreachable!("Memory writes are handled separately"),
    }
}
