fn main() {
    let manifest = tauri_build::AppManifest::new().commands(&[
        "workspace_summary",
        "market_snapshot",
        "market_refresh",
        "market_history",
        "market_preferences",
        "market_set_key",
        "market_clear",
        "personal_read",
        "personal_write",
        "asset_read",
        "asset_write",
        "asset_backup",
        "save_asset_file",
        "choose_note_attachment",
        "open_project_target",
        "set_display_scale",
    ]);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest))
        .expect("Failed to configure PersonalOS desktop permissions");
}
