//! The Anthropic API key lives in the OS keychain (macOS Keychain, Windows
//! Credential Manager), never in the webview or a settings file.

const SERVICE: &str = "id.struktransfer.app";
const USER: &str = "anthropic-api-key";

fn entry() -> Result<keyring::Entry, String> {
    keyring::Entry::new(SERVICE, USER).map_err(|e| e.to_string())
}

pub fn get_api_key() -> Option<String> {
    entry().ok()?.get_password().ok().filter(|k| !k.trim().is_empty())
}

#[tauri::command]
pub fn has_api_key() -> bool {
    get_api_key().is_some()
}

#[tauri::command]
pub fn set_api_key(key: Option<String>) -> Result<(), String> {
    let entry = entry()?;
    match key.map(|k| k.trim().to_string()).filter(|k| !k.is_empty()) {
        Some(k) => entry.set_password(&k).map_err(|e| e.to_string()),
        None => match entry.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(e) => Err(e.to_string()),
        },
    }
}
