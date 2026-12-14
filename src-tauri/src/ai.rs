//! Optional AI extraction: send the receipt image to Claude and get back the same
//! fields the offline parser produces. Only used when the user has saved an API key.
//! Raw HTTP because there is no official Anthropic SDK for Rust.

use serde_json::{json, Value};
use std::time::Duration;

use crate::secrets::get_api_key;

const API_URL: &str = "https://api.anthropic.com/v1/messages";
const API_VERSION: &str = "2026-10-21";

const STRING_FIELDS: &[&str] = &[
    "bank", "status", "transactionType", "datetime", "refNo",
    "senderName", "senderBank", "senderAccount",
    "receiverName", "receiverBank", "receiverAccount", "note",
];
const MONEY_FIELDS: &[&str] = &["amount", "fee", "total"];

const PROMPT: &str = "This image is a bank transfer or e-wallet payment receipt from an Indonesian bank app \
(e.g. BCA, BRI, Mandiri, BNI, BSI, CIMB, SeaBank, Jago, DANA, OVO, GoPay, ShopeePay).\n\
Extract the fields exactly as printed on the receipt.\n\
- bank: the bank or app that issued this receipt (the sender's side), not the destination bank.\n\
- status: the transaction status as shown (e.g. Berhasil).\n\
- datetime: date and time as printed, including the time zone if shown.\n\
- refNo: the reference / transaction ID, copied character for character.\n\
- Account numbers: copy as printed, keeping any masking such as ****.\n\
- amount = the transferred amount, fee = admin fee, total = amount plus fee; whole rupiah as integers \
(\"Rp1.500.000,00\" is 1500000). A fee shown as Gratis/free is 0.\n\
- Use null for anything not visible on the receipt. Never guess or invent a value.";

fn schema() -> Value {
    let mut props = serde_json::Map::new();
    for f in STRING_FIELDS {
        props.insert((*f).into(), json!({ "anyOf": [{ "type": "string" }, { "type": "null" }] }));
    }
    for f in MONEY_FIELDS {
        props.insert((*f).into(), json!({ "anyOf": [{ "type": "integer" }, { "type": "null" }] }));
    }
    let required: Vec<&str> = STRING_FIELDS.iter().chain(MONEY_FIELDS).copied().collect();
    json!({ "type": "object", "properties": props, "required": required, "additionalProperties": false })
}

/// Returns the extracted fields as a JSON object string.
#[tauri::command]
pub async fn extract_with_claude(image_base64: String, media_type: String, model: String) -> Result<String, String> {
    let key = get_api_key().ok_or("API key belum diatur")?;
    let body = json!({
        "model": model,
        "max_tokens": 4096,
        // Reading fields off a receipt is simple work; low effort keeps it fast and cheap.
        "output_config": {
            "effort": "low",
            "format": { "type": "json_schema", "schema": schema() }
        },
        "messages": [{
            "role": "user",
            "content": [
                { "type": "image", "source": { "type": "base64", "media_type": media_type, "data": image_base64 } },
                { "type": "text", "text": PROMPT }
            ]
        }]
    });

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(90))
        .build()
        .map_err(|e| e.to_string())?;
    let res = client
        .post(API_URL)
        .header("x-api-key", key)
        .header("anthropic-version", API_VERSION)
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("tidak bisa menghubungi API: {e}"))?;

    let status = res.status();
    let value: Value = res.json().await.map_err(|e| e.to_string())?;
    if !status.is_success() {
        let msg = value["error"]["message"].as_str().unwrap_or("unknown error");
        return Err(format!("API {status}: {msg}"));
    }
    match value["stop_reason"].as_str() {
        Some("refusal") => return Err("AI menolak memproses gambar ini".into()),
        Some("max_tokens") => return Err("respons AI terpotong".into()),
        _ => {}
    }
    let text = value["content"]
        .as_array()
        .and_then(|blocks| blocks.iter().find(|b| b["type"] == "text"))
        .and_then(|b| b["text"].as_str())
        .ok_or("respons AI tanpa teks")?;
    // Validate before handing it to the UI.
    serde_json::from_str::<serde_json::Map<String, Value>>(text).map_err(|e| format!("JSON AI tidak valid: {e}"))?;
    Ok(text.to_string())
}
