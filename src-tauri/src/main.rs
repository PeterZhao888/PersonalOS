#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod asset_commands;
mod assets;
mod backup;
mod db;
mod local_files;

use asset_commands::*;
mod market;
mod personal;

use db::{PersonalRepository, Workspace};
use market::{History, MarketService, Preferences, Range, Snapshot};
use std::{path::PathBuf, sync::Arc};
use tauri::utils::config::AppDirectoriesOverride;
use tauri::{Manager, State};

#[tauri::command]
fn workspace_summary(repository: State<'_, PersonalRepository>) -> Result<Workspace, &'static str> {
    repository.summary().map_err(|_| "workspace_unavailable")
}

#[tauri::command]
fn market_snapshot(
    service: State<'_, Option<Arc<MarketService>>>,
) -> Result<Snapshot, &'static str> {
    service.as_ref().ok_or("market_storage")?.snapshot()
}

#[tauri::command]
async fn market_refresh(
    service: State<'_, Option<Arc<MarketService>>>,
    window: tauri::WebviewWindow,
    manual: bool,
) -> Result<Snapshot, &'static str> {
    let service = service.as_ref().cloned().ok_or("market_storage")?;
    let foreground = window.is_visible().unwrap_or(false)
        && window.is_focused().unwrap_or(false)
        && !window.is_minimized().unwrap_or(true);
    tauri::async_runtime::spawn_blocking(move || service.refresh(manual, foreground))
        .await
        .map_err(|_| "market_unavailable")?
}

#[tauri::command]
fn market_history(
    service: State<'_, Option<Arc<MarketService>>>,
    id: String,
    range: Range,
) -> Result<History, &'static str> {
    service
        .as_ref()
        .ok_or("market_storage")?
        .history(&id, range)
}

#[tauri::command]
fn market_preferences(
    service: State<'_, Option<Arc<MarketService>>>,
    preferences: Preferences,
) -> Result<Snapshot, &'static str> {
    service
        .as_ref()
        .ok_or("market_storage")?
        .update(preferences)
}

#[tauri::command]
fn market_set_key(
    service: State<'_, Option<Arc<MarketService>>>,
    key: Option<String>,
) -> Result<Snapshot, &'static str> {
    service
        .as_ref()
        .ok_or("market_storage")?
        .save_key(key.as_deref())
}

#[tauri::command]
fn market_clear(service: State<'_, Option<Arc<MarketService>>>) -> Result<Snapshot, &'static str> {
    service.as_ref().ok_or("market_storage")?.clear()
}

#[tauri::command]
fn personal_read(
    repository: State<'_, PersonalRepository>,
    request: personal::Read,
) -> Result<personal::Records, String> {
    repository
        .personal_records(request)
        .map_err(personal::Failure::message)
}

#[tauri::command]
fn personal_write(
    repository: State<'_, PersonalRepository>,
    change: personal::Change,
) -> Result<String, String> {
    repository
        .change(change)
        .map_err(personal::Failure::message)
}

#[tauri::command]
fn set_display_scale(
    repository: State<'_, PersonalRepository>,
    window: tauri::WebviewWindow,
    percent: u16,
) -> Result<(), String> {
    repository
        .change_scale(percent, |scale| window.set_zoom(f64::from(scale) / 100.0))
        .map_err(personal::Failure::message)
}

fn main() {
    let mut context = tauri::generate_context!();
    let override_path = std::env::var_os("PERSONALOS_DATA_DIR");
    let isolated = override_path.is_some();
    if let Some(path) = override_path {
        let path = PathBuf::from(path);
        assert!(
            path.is_absolute(),
            "PERSONALOS_DATA_DIR must be an absolute path"
        );
        context.config_mut().app.app_directories_override =
            Some(AppDirectoriesOverride::Root(path));
    }
    tauri::Builder::default()
        .setup(move |app| {
            let directory = app.path().app_local_data_dir()?;
            std::fs::create_dir_all(&directory)?;
            let lock = std::fs::OpenOptions::new()
                .read(true)
                .write(true)
                .create(true)
                .truncate(false)
                .open(directory.join("instance.lock"))?;
            lock.try_lock()?;
            app.manage(lock);
            backup::cleanup_staging(&directory);
            let repository = PersonalRepository::open(&directory)?;
            if let Ok(scale) = repository.display_scale() {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.set_zoom(f64::from(scale) / 100.0);
                }
            }
            app.manage(repository);
            app.manage(backup::BackupService::default());
            let handle = app.handle().clone();
            std::thread::spawn(move || loop {
                handle
                    .state::<backup::BackupService>()
                    .daily(&handle.state::<PersonalRepository>());
                std::thread::sleep(std::time::Duration::from_secs(60));
            });
            app.manage(MarketService::open(&directory, isolated).ok().map(Arc::new));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            workspace_summary,
            market_snapshot,
            market_refresh,
            market_history,
            market_preferences,
            market_set_key,
            market_clear,
            personal_read,
            personal_write,
            asset_read,
            asset_write,
            asset_backup,
            save_asset_file,
            choose_note_attachment,
            open_project_target,
            set_display_scale
        ])
        .run(context)
        .expect("Failed to start PersonalOS");
}
