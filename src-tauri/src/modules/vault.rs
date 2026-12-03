use super::helper::{load_config, save_config};

#[tauri::command]
pub fn get_vault_path(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let config = load_config(&app);
    Ok(config.vault_path)
}

#[tauri::command]
pub fn set_vault_path(app: tauri::AppHandle, path: String) -> Result<(), String> {
    let mut config = load_config(&app);
    config.vault_path = Some(path);
    save_config(&app, &config)
}
