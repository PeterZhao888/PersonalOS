mod context;
mod memory;
mod models;
mod records;

use crate::db::PersonalRepository;
use crate::personal::{validation, Failure};
use rusqlite::TransactionBehavior;
use serde_json::Value;
use std::sync::LazyLock;

pub use models::{AssetChange, AssetRead, AssetRecords, AssetResult, ProjectTarget};

const MAX_TEXT: usize = 2 * 1024 * 1024;
pub const MAX_ATTACHMENT: usize = 20 * 1024 * 1024;

pub(crate) fn now() -> String {
    chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true)
}

pub(crate) fn new_id() -> String {
    uuid::Uuid::new_v4().to_string()
}

fn checked_text(value: &str, limit: usize) -> Result<&str, Failure> {
    if value.len() > limit || value.contains('\0') {
        return Err(Failure::invalid("文本超出大小上限或包含无效字符。"));
    }
    Ok(value)
}

fn tags(values: &[String]) -> Result<String, Failure> {
    if values.len() > 50 {
        return Err(Failure::invalid("每条记录最多可保存 50 个标签。"));
    }
    let valid: std::collections::BTreeSet<_> = values
        .iter()
        .map(|value| validation::text(value, "标签", 100))
        .collect::<Result<_, _>>()?;
    Ok(serde_json::to_string(&valid).expect("Serializing string tags cannot fail"))
}

fn read_tags(row: &rusqlite::Row<'_>, index: usize) -> rusqlite::Result<Vec<String>> {
    let value: String = row.get(index)?;
    serde_json::from_str(&value).map_err(|error| {
        rusqlite::Error::FromSqlConversionFailure(
            index,
            rusqlite::types::Type::Text,
            Box::new(error),
        )
    })
}

fn sensitivity(value: &str) -> Result<(), Failure> {
    validation::choice(
        value,
        &["ordinary", "private", "high"],
        "请选择有效的敏感级别。",
    )
}

fn ensure_changed(count: usize) -> Result<(), Failure> {
    if count == 1 {
        Ok(())
    } else {
        Err(Failure::Missing)
    }
}

static CREDENTIAL: LazyLock<regex::Regex> = LazyLock::new(|| {
    regex::Regex::new(
    r#"(?im)-----BEGIN [^-\r\n]*PRIVATE KEY-----|\b(?:sk-(?:proj-|ant-)?[a-z0-9_-]{12,}|gh[pousr]_[a-z0-9_]{12,}|github_pat_[a-z0-9_]{12,}|AIza[a-z0-9_-]{20,}|AKIA[A-Z0-9]{16})\b|\bBearer[ \t]+[a-z0-9._~+/-]{12,}|(?:\b(?:api[ _-]?key|password|passwd|secret|access[ _-]?token|refresh[ _-]?token|client[ _-]?secret|authorization|cookie)\b|密码|密钥|访问令牌|凭据)["']?[ \t]*[:=：][ \t]*["']?\S+"#
).expect("Valid credential pattern")
});

fn has_credentials(text: &str) -> bool {
    CREDENTIAL.is_match(text)
}

fn redact(value: &mut Value) {
    match value {
        Value::String(text) if has_credentials(text) => *text = "[已隐藏疑似凭据]".into(),
        Value::Array(values) => values.iter_mut().for_each(redact),
        Value::Object(values) => values.values_mut().for_each(redact),
        _ => {}
    }
}

impl PersonalRepository {
    pub fn assets_read(&self, request: AssetRead) -> Result<AssetRecords, Failure> {
        let mut connection = self
            .connection
            .lock()
            .map_err(|_| rusqlite::Error::InvalidQuery)?;
        let snapshot = connection.transaction()?;
        let response = match request {
            AssetRead::Memories => AssetRecords::Memories(memory::list(&snapshot)?),
            AssetRead::Notes => AssetRecords::Notes(records::notes(&snapshot)?),
            AssetRead::Goals => AssetRecords::Goals(records::goals(&snapshot)?),
            AssetRead::Interests => AssetRecords::Interests(records::interests(&snapshot)?),
            AssetRead::Search { query } => {
                AssetRecords::Search(records::search(&snapshot, &query)?)
            }
            AssetRead::ImportCheck { entries } => {
                AssetRecords::ImportCheck(memory::checks(&snapshot, &entries)?)
            }
            AssetRead::ProjectAssets { project_id } => {
                AssetRecords::ProjectAssets(records::project_assets(&snapshot, &project_id)?)
            }
            AssetRead::Context { options } => {
                AssetRecords::Context(context::generate(&snapshot, options)?)
            }
        };
        snapshot.commit()?;
        Ok(response)
    }

    pub fn assets_write(&self, change: AssetChange) -> Result<AssetResult, Failure> {
        let mut connection = self
            .connection
            .lock()
            .map_err(|_| rusqlite::Error::InvalidQuery)?;
        let transaction = connection.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let result = match change {
            AssetChange::SaveMemory {
                id,
                input,
                replace_id,
            } => AssetResult::Id(memory::save(
                &transaction,
                id,
                &input,
                replace_id.as_deref(),
                None,
            )?),
            AssetChange::MemoryBatch { ids, operation } => {
                AssetResult::Id(memory::batch(&transaction, ids, operation)?)
            }
            AssetChange::ImportMemories { entries } => {
                AssetResult::Import(memory::import(&transaction, &entries)?)
            }
            other => AssetResult::Id(records::write(&transaction, other)?),
        };
        transaction.commit()?;
        Ok(result)
    }

    pub fn project_target(
        &self,
        project_id: &str,
        target: ProjectTarget,
    ) -> Result<crate::local_files::OpenTarget, Failure> {
        let connection = self
            .connection
            .lock()
            .map_err(|_| rusqlite::Error::InvalidQuery)?;
        records::project_target(&connection, project_id, target)
    }

    pub fn attachment(&self, note_id: &str, id: &str) -> Result<(String, Vec<u8>), Failure> {
        let connection = self
            .connection
            .lock()
            .map_err(|_| rusqlite::Error::InvalidQuery)?;
        Ok(connection.query_row(
            "SELECT a.display_name, n.content FROM note_attachments n JOIN attachments a ON a.id = n.attachment_id WHERE n.note_id = ? AND n.attachment_id = ?",
            (note_id, id), |row| Ok((row.get(0)?, row.get(1)?)),
        )?)
    }
}

#[cfg(test)]
mod tests;
