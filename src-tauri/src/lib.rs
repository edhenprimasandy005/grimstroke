mod ai;
mod print;
mod secrets;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            print::list_printers,
            print::print_raw,
            print::print_tcp,
            print::save_receipt_file,
            secrets::has_api_key,
            secrets::set_api_key,
            ai::extract_with_claude,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
