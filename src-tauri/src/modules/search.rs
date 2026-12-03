use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

use super::helper::load_config;

#[derive(Debug, Serialize, Deserialize)]
pub struct WikiLinkCandidate {
    pub name: String,
    pub path: String,
}

#[derive(Debug, Serialize)]
pub struct SearchMatch {
    pub path: String,
    pub name: String,
    pub line: usize,
    pub text: String,
}

const MAX_SEARCH_RESULTS: usize = 200;
const SEARCHABLE_EXTENSIONS: &[&str] = &["md", "markdown", "txt"];

pub fn collect_wiki_candidates(
    dir: &PathBuf,
    base: &PathBuf,
    candidates: &mut Vec<WikiLinkCandidate>,
) {
    if let Ok(items) = fs::read_dir(dir) {
        for item in items.flatten() {
            let path = item.path();
            let name = item.file_name().to_string_lossy().to_string();
            if name.starts_with('.') {
                continue;
            }
            if path.is_dir() {
                collect_wiki_candidates(&path, base, candidates);
            } else if name.ends_with(".md") || name.ends_with(".markdown") {
                let stem = name.rsplit_once('.').map(|(s, _)| s).unwrap_or(&name);
                let relative = path
                    .strip_prefix(base)
                    .unwrap_or(&path)
                    .to_string_lossy()
                    .to_string();
                candidates.push(WikiLinkCandidate {
                    name: stem.to_string(),
                    path: relative,
                });
            }
        }
    }
}

pub fn search_dir(dir: &PathBuf, base: &PathBuf, query: &str, results: &mut Vec<SearchMatch>) {
    if results.len() >= MAX_SEARCH_RESULTS {
        return;
    }

    let Ok(items) = fs::read_dir(dir) else {
        return;
    };

    let mut sorted: Vec<_> = items.filter_map(|entry| entry.ok()).collect();
    sorted.sort_by_key(|entry| entry.file_name());

    for item in sorted {
        if results.len() >= MAX_SEARCH_RESULTS {
            return;
        }

        let path = item.path();
        let name = item.file_name().to_string_lossy().to_string();
        if name.starts_with('.') {
            continue;
        }

        if path.is_dir() {
            search_dir(&path, base, query, results);
            continue;
        }

        let extension = path
            .extension()
            .and_then(|ext| ext.to_str())
            .unwrap_or_default()
            .to_lowercase();
        if !SEARCHABLE_EXTENSIONS.contains(&extension.as_str()) {
            continue;
        }

        let Ok(content) = fs::read_to_string(&path) else {
            continue;
        };

        let relative = path
            .strip_prefix(base)
            .unwrap_or(&path)
            .to_string_lossy()
            .to_string();

        for (index, line) in content.lines().enumerate() {
            if results.len() >= MAX_SEARCH_RESULTS {
                return;
            }
            if line.to_lowercase().contains(query) {
                results.push(SearchMatch {
                    path: relative.clone(),
                    name: name.clone(),
                    line: index + 1,
                    text: line.trim().to_string(),
                });
            }
        }
    }
}

#[tauri::command]
pub fn get_wiki_link_candidates(app: tauri::AppHandle) -> Result<Vec<WikiLinkCandidate>, String> {
    let config = load_config(&app);
    let vault = config.vault_path.ok_or("Vault path not set")?;
    let base = PathBuf::from(&vault);
    if !base.exists() {
        return Err("Vault directory does not exist".into());
    }
    let mut candidates = Vec::new();
    collect_wiki_candidates(&base, &base, &mut candidates);
    candidates.sort_by(|a, b| a.name.cmp(&b.name));
    Ok(candidates)
}

#[tauri::command]
pub fn search_files(app: tauri::AppHandle, query: String) -> Result<Vec<SearchMatch>, String> {
    let trimmed = query.trim();
    if trimmed.is_empty() {
        return Ok(Vec::new());
    }

    let config = load_config(&app);
    let vault = config.vault_path.ok_or("Vault path not set")?;
    let base = PathBuf::from(&vault);
    if !base.exists() {
        return Err("Vault directory does not exist".into());
    }

    let needle = trimmed.to_lowercase();
    let mut results = Vec::new();
    search_dir(&base, &base, &needle, &mut results);
    Ok(results)
}

#[tauri::command]
pub fn resolve_wiki_link(
    app: tauri::AppHandle,
    link_name: String,
) -> Result<Option<String>, String> {
    let config = load_config(&app);
    let vault = config.vault_path.ok_or("Vault path not set")?;
    let base = PathBuf::from(&vault);
    if !base.exists() {
        return Ok(None);
    }
    let mut candidates = Vec::new();
    collect_wiki_candidates(&base, &base, &mut candidates);

    if let Some(candidate) = candidates.iter().find(|c| c.name == link_name) {
        return Ok(Some(candidate.path.clone()));
    }

    let lower = link_name.to_lowercase();
    if let Some(candidate) = candidates.iter().find(|c| c.name.to_lowercase() == lower) {
        return Ok(Some(candidate.path.clone()));
    }

    Ok(None)
}
