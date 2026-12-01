pub(crate) mod models;
pub(crate) mod read;
pub(crate) mod validation;
mod write;

use crate::db::PersonalRepository;
pub use models::{Change, Read, Records};
use rusqlite::TransactionBehavior;

pub const SCALES: [u16; 5] = [90, 100, 110, 125, 150];

#[derive(Debug)]
pub enum Failure {
    Invalid(String),
    Missing,
    Sql(rusqlite::Error),
}

impl Failure {
    pub fn invalid(message: impl Into<String>) -> Self {
        Self::Invalid(message.into())
    }

    pub fn message(self) -> String {
        match self {
            Self::Invalid(message) => message,
            Self::Missing | Self::Sql(rusqlite::Error::QueryReturnedNoRows) => {
                "这条记录已不存在，请刷新后重试。".into()
            }
            Self::Sql(rusqlite::Error::SqliteFailure(error, _))
                if error.code == rusqlite::ErrorCode::ConstraintViolation =>
            {
                "关联记录已变更或数据不符合要求，请刷新后重试。".into()
            }
            Self::Sql(_) => "本地数据库暂时无法完成操作。".into(),
        }
    }
}

impl From<rusqlite::Error> for Failure {
    fn from(error: rusqlite::Error) -> Self {
        Self::Sql(error)
    }
}

impl PersonalRepository {
    pub fn personal_records(&self, request: Read) -> Result<Records, Failure> {
        let mut connection = self
            .connection
            .lock()
            .map_err(|_| rusqlite::Error::InvalidQuery)?;
        let snapshot = connection.transaction()?;
        let response = read::records(&snapshot, request)?;
        snapshot.commit()?;
        Ok(response)
    }

    pub fn change(&self, change: Change) -> Result<String, Failure> {
        let mut connection = self
            .connection
            .lock()
            .map_err(|_| rusqlite::Error::InvalidQuery)?;
        let transaction = connection.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let id = write::apply(&transaction, change)?;
        transaction.commit()?;
        Ok(id)
    }

    pub fn display_scale(&self) -> Result<u16, Failure> {
        let connection = self
            .connection
            .lock()
            .map_err(|_| rusqlite::Error::InvalidQuery)?;
        Ok(read::display_scale(&connection)?)
    }

    pub fn change_scale(
        &self,
        percent: u16,
        apply: impl Fn(u16) -> tauri::Result<()>,
    ) -> Result<(), Failure> {
        if !SCALES.contains(&percent) {
            return Err(Failure::invalid("请选择支持的显示比例。"));
        }
        let mut connection = self
            .connection
            .lock()
            .map_err(|_| rusqlite::Error::InvalidQuery)?;
        let transaction = connection.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let previous = read::display_scale(&transaction)?;
        transaction.execute(
            "INSERT INTO app_settings (key, value) VALUES ('display_scale', ?1)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            [percent.to_string()],
        )?;
        apply(percent).map_err(|_| Failure::invalid("当前窗口无法应用显示比例。"))?;
        if let Err(error) = transaction.commit() {
            let _ = apply(previous);
            return Err(error.into());
        }
        Ok(())
    }
}
