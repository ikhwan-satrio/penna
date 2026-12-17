mod modules;

use modules::{fs, helper, search, vault};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
#[allow(clippy::large_unopt_stack_frames)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_shell::init())
        .setup(|_app| Ok(()))
        .invoke_handler(tauri::generate_handler![
            helper::get_platform,
            vault::get_vault_path,
            vault::set_vault_path,
            vault::list_vaults,
            vault::create_vault,
            fs::get_file_tree,
            fs::read_file,
            fs::write_file,
            fs::create_file,
            fs::create_folder,
            fs::delete_file,
            fs::rename_file,
            fs::move_file,
            search::get_wiki_link_candidates,
            search::resolve_wiki_link,
            search::search_files,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
