use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Component, Path, PathBuf};

use super::helper::load_config;

#[derive(Debug, Serialize, Deserialize)]
pub struct FileEntry {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub children: Option<Vec<FileEntry>>,
}

pub fn build_file_tree(dir: &PathBuf, base: &PathBuf) -> Vec<FileEntry> {
    let mut entries = Vec::new();
    if let Ok(items) = fs::read_dir(dir) {
        let mut sorted: Vec<_> = items.filter_map(|e| e.ok()).collect();
        sorted.sort_by(|a, b| {
            let a_dir = a.path().is_dir();
            let b_dir = b.path().is_dir();
            b_dir
                .cmp(&a_dir)
                .then_with(|| a.file_name().cmp(&b.file_name()))
        });
        for item in sorted {
            let path = item.path();
            let name = item.file_name().to_string_lossy().to_string();
            if name.starts_with('.') {
                continue;
            }
            let is_dir = path.is_dir();
            let relative = path
                .strip_prefix(base)
                .unwrap_or(&path)
                .to_string_lossy()
                .to_string();
            let children = if is_dir {
                Some(build_file_tree(&path, base))
            } else {
                None
            };
            entries.push(FileEntry {
                name,
                path: relative,
                is_dir,
                children,
            });
        }
    }
    entries
}

fn resolve_in_vault(vault: &str, relative: &str) -> Result<PathBuf, String> {
    let rel = relative.trim();
    if rel.is_empty() {
        return Err("Path cannot be empty".into());
    }

    let path = Path::new(rel);
    if path.is_absolute() || path.components().any(|c| matches!(c, Component::ParentDir)) {
        return Err("Invalid path".into());
    }

    Ok(PathBuf::from(vault).join(path))
}

#[tauri::command]
pub fn read_file(app: tauri::AppHandle, relative_path: String) -> Result<String, String> {
    let config = load_config(&app);
    let vault = config.vault_path.ok_or("Vault path not set")?;
    let path = resolve_in_vault(&vault, &relative_path)?;
    fs::read_to_string(&path).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn write_file(
    app: tauri::AppHandle,
    relative_path: String,
    content: String,
) -> Result<(), String> {
    let config = load_config(&app);
    let vault = config.vault_path.ok_or("Vault path not set")?;
    let path = resolve_in_vault(&vault, &relative_path)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    fs::write(&path, content).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_file(app: tauri::AppHandle, relative_path: String) -> Result<(), String> {
    let config = load_config(&app);
    let vault = config.vault_path.ok_or("Vault path not set")?;
    let path = resolve_in_vault(&vault, &relative_path)?;
    if path.exists() {
        return Err("File already exists".into());
    }
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    fs::write(&path, "").map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_folder(app: tauri::AppHandle, relative_path: String) -> Result<(), String> {
    let config = load_config(&app);
    let vault = config.vault_path.ok_or("Vault path not set")?;
    let path = resolve_in_vault(&vault, &relative_path)?;
    if path.exists() {
        return Err("A file or folder with that name already exists".into());
    }
    fs::create_dir_all(&path).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_file(app: tauri::AppHandle, relative_path: String) -> Result<(), String> {
    let config = load_config(&app);
    let vault = config.vault_path.ok_or("Vault path not set")?;
    let path = resolve_in_vault(&vault, &relative_path)?;
    if path.is_dir() {
        fs::remove_dir_all(&path).map_err(|e| e.to_string())
    } else {
        fs::remove_file(&path).map_err(|e| e.to_string())
    }
}

#[tauri::command]
pub fn rename_file(
    app: tauri::AppHandle,
    old_path: String,
    new_path: String,
) -> Result<(), String> {
    let config = load_config(&app);
    let vault = config.vault_path.ok_or("Vault path not set")?;
    let old = resolve_in_vault(&vault, &old_path)?;
    let new = resolve_in_vault(&vault, &new_path)?;
    if new.exists() {
        return Err("Target already exists".into());
    }
    fs::rename(&old, &new).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn move_file(app: tauri::AppHandle, old_path: String, new_path: String) -> Result<(), String> {
    let config = load_config(&app);
    let vault = config.vault_path.ok_or("Vault path not set")?;
    let old = resolve_in_vault(&vault, &old_path)?;
    let new = resolve_in_vault(&vault, &new_path)?;

    if !old.exists() {
        return Err("Source does not exist".into());
    }
    if new.exists() {
        return Err("Target already exists".into());
    }
    if old.is_dir() && new.starts_with(&old) {
        return Err("Cannot move a folder into itself".into());
    }

    if let Some(parent) = new.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    fs::rename(&old, &new).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_file_tree(app: tauri::AppHandle) -> Result<Vec<FileEntry>, String> {
    let config = load_config(&app);
    let vault = config.vault_path.ok_or("Vault path not set")?;
    let base = PathBuf::from(&vault);
    if !base.exists() {
        return Err("Vault directory does not exist".into());
    }
    Ok(build_file_tree(&base, &base))
}
