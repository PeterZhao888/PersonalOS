use crate::{
    assets::{AssetChange, AssetRead, AssetRecords, AssetResult, ProjectTarget},
    backup,
    db::PersonalRepository,
    local_files,
    personal::Failure,
};
use serde::Deserialize;
use tauri::{AppHandle, Manager, State, WebviewWindow};

#[tauri::command]
pub async fn asset_read(app: AppHandle, request: AssetRead) -> Result<AssetRecords, String> {
    tauri::async_runtime::spawn_blocking(move || {
        app.state::<PersonalRepository>()
            .assets_read(request)
            .map_err(Failure::message)
    })
    .await
    .map_err(|_| "本地读取任务暂时不可用。".to_owned())?
}

#[tauri::command]
pub async fn asset_write(app: AppHandle, change: AssetChange) -> Result<AssetResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        app.state::<PersonalRepository>()
            .assets_write(change)
            .map_err(Failure::message)
    })
    .await
    .map_err(|_| "本地写入任务暂时不可用。".to_owned())?
}

#[tauri::command]
pub async fn asset_backup(
    app: AppHandle,
    window: WebviewWindow,
    request: backup::Request,
) -> Result<backup::Response, String> {
    let parent = local_files::parent(&window);
    tauri::async_runtime::spawn_blocking(move || {
        let response = app
            .state::<backup::BackupService>()
            .run(&app.state::<PersonalRepository>(), request, parent)
            .map_err(Failure::message)?;
        if matches!(response, backup::Response::Restored(_)) {
            if let Ok(scale) = app.state::<PersonalRepository>().display_scale() {
                let _ = window.set_zoom(f64::from(scale) / 100.0);
            }
        }
        Ok(response)
    })
    .await
    .map_err(|_| "本地备份任务暂时不可用。".to_owned())?
}

#[tauri::command]
pub fn open_project_target(
    repository: State<'_, PersonalRepository>,
    window: WebviewWindow,
    project_id: String,
    target: ProjectTarget,
) -> Result<(), String> {
    let target = repository
        .project_target(&project_id, target)
        .map_err(Failure::message)?;
    local_files::open(target, local_files::parent(&window)).map_err(Failure::message)
}

#[tauri::command]
pub async fn choose_note_attachment(
    app: AppHandle,
    window: WebviewWindow,
    note_id: String,
) -> Result<bool, String> {
    let parent = local_files::parent(&window);
    tauri::async_runtime::spawn_blocking(move || {
        let Some((name, content)) =
            local_files::select_attachment(parent, crate::assets::MAX_ATTACHMENT)
                .map_err(Failure::message)?
        else {
            return Ok(false);
        };
        app.state::<PersonalRepository>()
            .assets_write(AssetChange::AddAttachment {
                note_id,
                name,
                content,
            })
            .map_err(Failure::message)?;
        Ok(true)
    })
    .await
    .map_err(|_| "附件操作暂时不可用。".to_owned())?
}

#[derive(Deserialize)]
#[serde(
    tag = "kind",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum FileRequest {
    ContextMarkdown { text: String },
    ContextJson { text: String },
    Note { text: String },
    Attachment { note_id: String, id: String },
}

#[tauri::command]
pub async fn save_asset_file(
    app: AppHandle,
    window: WebviewWindow,
    request: FileRequest,
) -> Result<bool, String> {
    let parent = local_files::parent(&window);
    tauri::async_runtime::spawn_blocking(move || {
        let repository = app.state::<PersonalRepository>();
        let (name, bytes) = match request {
            FileRequest::ContextMarkdown { text } => ("AI_CONTEXT.md".into(), text.into_bytes()),
            FileRequest::ContextJson { text } => {
                ("personalos_context.json".into(), text.into_bytes())
            }
            FileRequest::Note { text } => ("personalos_note.md".into(), text.into_bytes()),
            FileRequest::Attachment { note_id, id } => repository
                .attachment(&note_id, &id)
                .map_err(Failure::message)?,
        };
        if bytes.len() > 64 * 1024 * 1024 {
            return Err("导出文件超过 64 MiB。请缩小导出范围。".into());
        }
        local_files::save(
            parent,
            &name,
            &bytes,
            std::path::Path::new(&repository.data_directory),
        )
        .map_err(Failure::message)
    })
    .await
    .map_err(|_| "文件导出暂时不可用。".to_owned())?
}
