use super::helper::{load_config, save_config};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::Manager;

const DEFAULT_VAULT_NAME: &str = "Notes";

fn is_mobile() -> bool {
    cfg!(any(target_os = "android", target_os = "ios"))
}

fn vaults_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("vaults");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir)
}

fn is_inside(root: &Path, candidate: &Path) -> bool {
    let root = root.to_string_lossy().replace('\\', "/");
    let candidate = candidate.to_string_lossy().replace('\\', "/");

    if candidate.split('/').any(|segment| segment == "..") {
        return false;
    }

    candidate == root || candidate.starts_with(&format!("{root}/"))
}

fn default_vault_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = vaults_dir(app)?.join(DEFAULT_VAULT_NAME);
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir)
}

fn sanitize_vault_name(name: &str) -> Result<String, String> {
    let trimmed = name.trim();

    if trimmed.is_empty() {
        return Err("Vault name cannot be empty.".into());
    }

    if trimmed == "." || trimmed == ".." {
        return Err("Invalid vault name.".into());
    }

    if trimmed.contains('/') || trimmed.contains('\\') || trimmed.contains('\0') {
        return Err("Vault name cannot contain path separators.".into());
    }

    let cleaned: String = trimmed.chars().filter(|c| !c.is_control()).collect();
    if cleaned.trim().is_empty() {
        return Err("Vault name cannot be empty.".into());
    }

    Ok(cleaned)
}

#[tauri::command]
pub fn get_vault_path(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let mut config = load_config(&app);

    if !is_mobile() {
        return Ok(config.vault_path);
    }

    let root = vaults_dir(&app)?;
    let stored = config
        .vault_path
        .as_deref()
        .map(Path::new)
        .filter(|path| is_inside(&root, path));

    let path = match stored {
        Some(path) => {
            fs::create_dir_all(path).map_err(|e| e.to_string())?;
            path.to_path_buf()
        }
        None => default_vault_path(&app)?,
    };

    let path = path.to_string_lossy().to_string();
    if config.vault_path.as_deref() != Some(path.as_str()) {
        config.vault_path = Some(path.clone());
        save_config(&app, &config)?;
    }

    Ok(Some(path))
}

#[tauri::command]
pub fn set_vault_path(app: tauri::AppHandle, path: String) -> Result<(), String> {
    if is_mobile() {
        let root = vaults_dir(&app)?;
        if !is_inside(&root, Path::new(&path)) {
            return Err("Vault must be stored inside app storage on this platform.".into());
        }
        fs::create_dir_all(&path).map_err(|e| e.to_string())?;
    }

    let mut config = load_config(&app);
    config.vault_path = Some(path);
    save_config(&app, &config)
}

#[tauri::command]
pub fn list_vaults(app: tauri::AppHandle) -> Result<Vec<String>, String> {
    let root = vaults_dir(&app)?;
    let mut vaults = Vec::new();

    if let Ok(entries) = fs::read_dir(&root) {
        for entry in entries.flatten() {
            if entry.path().is_dir() {
                vaults.push(entry.path().to_string_lossy().to_string());
            }
        }
    }

    vaults.sort();
    Ok(vaults)
}

#[tauri::command]
pub fn create_vault(app: tauri::AppHandle, name: String) -> Result<String, String> {
    let name = sanitize_vault_name(&name)?;
    let path = vaults_dir(&app)?.join(name);
    fs::create_dir_all(&path).map_err(|e| e.to_string())?;
    Ok(path.to_string_lossy().to_string())
}
