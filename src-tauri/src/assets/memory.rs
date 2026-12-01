use super::{
    checked_text, ensure_changed, has_credentials, models::*, new_id, now, read_tags, sensitivity,
    tags, validation, MAX_TEXT,
};
use crate::{db::query, personal::Failure};
use rusqlite::{params, Connection};
use std::collections::{HashMap, HashSet};

pub fn list(db: &Connection) -> Result<Vec<Memory>, Failure> {
    Ok(query(db,
        "SELECT id,title,content,category,tags,source,status,sensitivity,supersedes_id,created_at,updated_at,import_id,project_id
         FROM memories ORDER BY updated_at DESC,id", [], |row| Ok(Memory {
            id: row.get(0)?, input: MemoryInput { title: row.get(1)?, content: row.get(2)?, category: row.get(3)?,
                tags: read_tags(row, 4)?, source: row.get(5)?, status: row.get(6)?, sensitivity: row.get(7)?, project_id: row.get(12)? },
            supersedes_id: row.get(8)?, created_at: row.get(9)?, updated_at: row.get(10)?, import_id: row.get(11)?,
        }))?)
}

fn validate(input: &MemoryInput) -> Result<(), Failure> {
    validation::text(&input.title, "标题", 360)?;
    validation::text(&input.category, "分类", 160)?;
    validation::text(&input.source, "来源", 1000)?;
    checked_text(&input.content, MAX_TEXT)?;
    if input.content.trim().is_empty() {
        return Err(Failure::invalid("请输入记忆正文。"));
    }
    sensitivity(&input.sensitivity)?;
    if [&input.title, &input.content, &input.category, &input.source]
        .into_iter()
        .chain(&input.tags)
        .any(|value| has_credentials(value))
    {
        return Err(Failure::invalid(
            "记忆中含有疑似密码、密钥或令牌，请移除后再保存。",
        ));
    }
    Ok(())
}

pub fn save(
    db: &Connection,
    id: Option<String>,
    input: &MemoryInput,
    replace: Option<&str>,
    import_id: Option<&str>,
) -> Result<String, Failure> {
    validate(input)?;
    validation::choice(
        &input.status,
        &["draft", "confirmed", "archived"],
        "请选择有效的记忆状态。",
    )?;
    let stored_tags = tags(&input.tags)?;
    let stamp = now();
    if let Some(id) = id {
        if replace.is_some() {
            return Err(Failure::invalid("请新建记忆来替代旧记录。"));
        }
        ensure_changed(db.execute(
            "UPDATE memories SET title=?,content=?,category=?,tags=?,source=?,status=?,sensitivity=?,project_id=?,updated_at=?
             WHERE id=? AND status!='superseded'",
            params![input.title.trim(),input.content,input.category.trim(),stored_tags,input.source.trim(),input.status,input.sensitivity,input.project_id,stamp,id],
        )?)?;
        return Ok(id);
    }
    if let Some(old) = replace {
        if input.status != "confirmed" {
            return Err(Failure::invalid("确认新记忆后才可替代旧记录。"));
        }
        ensure_changed(db.execute(
            "UPDATE memories SET status='superseded',updated_at=? WHERE id=? AND status IN ('draft','confirmed','archived')",
            params![stamp, old],
        )?)?;
    }
    let id = new_id();
    db.execute(
        "INSERT INTO memories(id,title,content,category,tags,source,status,sensitivity,supersedes_id,created_at,updated_at,import_id,project_id)
         VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
        params![id,input.title.trim(),input.content,input.category.trim(),stored_tags,input.source.trim(),input.status,input.sensitivity,replace,stamp,stamp,import_id,input.project_id],
    )?;
    Ok(id)
}

pub fn batch(
    db: &Connection,
    ids: Vec<String>,
    operation: MemoryOperation,
) -> Result<String, Failure> {
    if ids.is_empty() || ids.len() > 1000 {
        return Err(Failure::invalid("请选择 1 至 1000 条记忆。"));
    }
    let chosen: HashSet<_> = ids.iter().collect();
    if matches!(operation, MemoryOperation::Delete) {
        for id in &chosen {
            let protected: bool = db.query_row(
                "SELECT EXISTS(SELECT 1 FROM memories WHERE id=? AND (supersedes_id IS NOT NULL OR status='superseded' OR EXISTS(SELECT 1 FROM memories next WHERE next.supersedes_id=memories.id)))",
                [id.as_str()], |row| row.get(0),
            )?;
            if protected {
                return Err(Failure::invalid(
                    "替代链中的记忆用于保留历史，可归档目前的版本。",
                ));
            }
        }
    }
    let stamp = now();
    for id in &chosen {
        let count = match operation {
            MemoryOperation::Delete => db.execute("DELETE FROM memories WHERE id=?", [id.as_str()])?,
            MemoryOperation::Archive => db.execute("UPDATE memories SET status='archived',updated_at=? WHERE id=? AND status!='superseded'", params![stamp,id])?,
            MemoryOperation::Confirm => db.execute("UPDATE memories SET status='confirmed',updated_at=? WHERE id=? AND status!='superseded'", params![stamp,id])?,
        };
        ensure_changed(count)?;
    }
    Ok(chosen.len().to_string())
}

fn normalized(value: &str) -> String {
    value.replace("\r\n", "\n").trim().to_owned()
}

type EntryKey = (String, String);
fn key(input: &MemoryInput) -> EntryKey {
    (
        input.category.trim().to_lowercase(),
        input.title.trim().to_lowercase(),
    )
}

fn check_entries(db: &Connection, entries: &[&ImportEntry]) -> Result<Vec<ImportCheck>, Failure> {
    if entries.is_empty()
        || entries.len() > 200
        || entries
            .iter()
            .map(|item| item.input.content.len())
            .sum::<usize>()
            > MAX_TEXT
    {
        return Err(Failure::invalid(
            "每次可导入 1 至 200 条记忆，正文总计最多 2 MiB。",
        ));
    }
    let existing = list(db)?;
    let mut by_title: HashMap<EntryKey, Vec<&Memory>> = HashMap::new();
    let mut by_id: HashMap<&str, Vec<&Memory>> = HashMap::new();
    for memory in &existing {
        by_title.entry(key(&memory.input)).or_default().push(memory);
        by_id.entry(&memory.id).or_default().push(memory);
        if let Some(id) = &memory.import_id {
            by_id.entry(id).or_default().push(memory);
        }
    }
    let mut checked_titles: HashMap<EntryKey, HashSet<String>> = HashMap::new();
    let mut checked_ids: HashMap<&str, HashSet<(EntryKey, String)>> = HashMap::new();
    let mut seen = HashSet::new();
    for item in entries {
        let entry_key = key(&item.input);
        let body = normalized(&item.input.content);
        checked_titles
            .entry(entry_key.clone())
            .or_default()
            .insert(body.clone());
        if let Some(id) = &item.import_id {
            validation::text(id, "导入记录标识", 160)?;
            checked_ids.entry(id).or_default().insert((entry_key, body));
        }
    }
    let checks = entries
        .iter()
        .map(|item| {
            let entry_key = key(&item.input);
            let content = normalized(&item.input.content);
            let duplicate_in_batch = !seen.insert((entry_key.clone(), content.clone()));
            let candidates = by_title.get(&entry_key).into_iter().flatten().chain(
                item.import_id
                    .as_deref()
                    .and_then(|id| by_id.get(id))
                    .into_iter()
                    .flatten(),
            );
            let mut conflicts = Vec::new();
            let mut matched = HashSet::new();
            let mut duplicate = duplicate_in_batch;
            for candidate in candidates {
                if normalized(&candidate.input.content) == content
                    && key(&candidate.input) == entry_key
                {
                    duplicate = true;
                } else if candidate.input.status != "superseded" && matched.insert(&candidate.id) {
                    conflicts.push(Conflict {
                        id: candidate.id.clone(),
                        title: candidate.input.title.clone(),
                        status: candidate.input.status.clone(),
                    });
                }
            }
            ImportCheck {
                duplicate,
                conflicts,
                batch_conflict: checked_titles[&entry_key].len() > 1
                    || item
                        .import_id
                        .as_deref()
                        .and_then(|id| checked_ids.get(id))
                        .is_some_and(|items| items.len() > 1),
            }
        })
        .collect();
    Ok(checks)
}

pub fn checks(db: &Connection, entries: &[ImportEntry]) -> Result<Vec<ImportCheck>, Failure> {
    check_entries(db, &entries.iter().collect::<Vec<_>>())
}

pub fn import(db: &Connection, entries: &[ImportDecision]) -> Result<ImportResult, Failure> {
    let checks = check_entries(
        db,
        &entries.iter().map(|item| &item.entry).collect::<Vec<_>>(),
    )?;
    let mut report = ImportResult {
        inserted: 0,
        duplicates: 0,
    };
    for (item, check) in entries.iter().zip(checks) {
        if check.duplicate {
            report.duplicates += 1;
            continue;
        }
        if let Some(id) = &item.replace_id {
            if !check.conflicts.iter().any(|candidate| candidate.id == *id) {
                return Err(Failure::invalid("可替代的记录已变更，请重新检查冲突。"));
            }
        } else if (check.batch_conflict || !check.conflicts.is_empty()) && !item.keep_conflict {
            return Err(Failure::invalid("发现潜在冲突，请选择并存、替代或跳过。"));
        }
        let mut input = item.entry.input.clone();
        input.status = if item.replace_id.is_some() {
            "confirmed"
        } else {
            "draft"
        }
        .into();
        save(
            db,
            None,
            &input,
            item.replace_id.as_deref(),
            item.entry.import_id.as_deref(),
        )?;
        report.inserted += 1;
    }
    Ok(report)
}
