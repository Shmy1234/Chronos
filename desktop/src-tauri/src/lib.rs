use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::process::Command;

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceCodeResponse {
    pub device_code: String,
    pub user_code: String,
    pub expires_at: String,
    pub verification_path: String,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DevicePollResponse {
    pub status: String,
    pub token: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PushResponse {
    pub ok: bool,
    pub run_id: Option<String>,
    pub item_id: Option<String>,
}

pub fn resolve_sidecar_command() -> (String, Vec<String>) {
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            let bundled = dir.join(if cfg!(windows) {
                "chronos-engine.exe"
            } else {
                "chronos-engine"
            });
            if bundled.exists() {
                return (bundled.to_string_lossy().to_string(), Vec::new());
            }
        }
    }
    let script = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .map(|p| p.join("sidecar").join("chronos_sidecar.py"))
        .unwrap_or_else(|| PathBuf::from("sidecar/chronos_sidecar.py"));
    ("python".to_string(), vec![script.to_string_lossy().to_string()])
}

#[tauri::command]
pub fn run_local_replay(
    seed: i64,
    events: i64,
    csv_path: Option<String>,
    engine: Option<String>,
) -> Result<serde_json::Value, String> {
    if events <= 0 {
        return Err("Event count must be positive".to_string());
    }
    let (program, mut args) = resolve_sidecar_command();
    args.push("--seed".to_string());
    args.push(seed.to_string());
    args.push("--events".to_string());
    args.push(events.to_string());
    args.push("--engine".to_string());
    args.push(engine.unwrap_or_else(|| "auto".to_string()));
    if let Some(path) = csv_path {
        if !path.trim().is_empty() {
            args.push("--input".to_string());
            args.push(path);
        }
    }

    let output = Command::new(&program)
        .args(&args)
        .output()
        .map_err(|err| format!("Failed to start Chronos engine sidecar: {err}"))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("Chronos engine failed: {}", stderr.trim()));
    }

    serde_json::from_slice(&output.stdout)
        .map_err(|err| format!("Invalid JSON from Chronos engine: {err}"))
}

#[tauri::command]
pub async fn start_device_signin(site_url: String) -> Result<DeviceCodeResponse, String> {
    let base = site_url.trim_end_matches('/');
    let client = reqwest::Client::new();
    let res = client
        .post(format!("{base}/api/device"))
        .send()
        .await
        .map_err(|err| format!("Could not reach {base}: {err}"))?;
    if !res.status().is_success() {
        return Err(format!("Device code request failed with status {}", res.status()));
    }
    res.json::<DeviceCodeResponse>()
        .await
        .map_err(|err| format!("Malformed device code response: {err}"))
}

#[tauri::command]
pub async fn poll_device_token(
    site_url: String,
    device_code: String,
) -> Result<DevicePollResponse, String> {
    let base = site_url.trim_end_matches('/');
    let client = reqwest::Client::new();
    let res = client
        .get(format!("{base}/api/device"))
        .query(&[("code", device_code)])
        .send()
        .await
        .map_err(|err| format!("Device poll failed: {err}"))?;
    res.json::<DevicePollResponse>()
        .await
        .map_err(|err| format!("Malformed poll response: {err}"))
}

#[tauri::command]
pub async fn push_run_to_library(
    site_url: String,
    token: String,
    title: String,
    report: serde_json::Value,
) -> Result<PushResponse, String> {
    let base = site_url.trim_end_matches('/');
    let client = reqwest::Client::new();
    let body = serde_json::json!({
        "title": title,
        "summary": "Live replay pushed from Chronos Desktop.",
        "report": report,
    });
    let res = client
        .post(format!("{base}/api/device/push"))
        .bearer_auth(token)
        .json(&body)
        .send()
        .await
        .map_err(|err| format!("Push to Library failed: {err}"))?;
    if !res.status().is_success() {
        let text = res.text().await.unwrap_or_default();
        return Err(format!("Push rejected: {text}"));
    }
    res.json::<PushResponse>()
        .await
        .map_err(|err| format!("Malformed push response: {err}"))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            run_local_replay,
            start_device_signin,
            poll_device_token,
            push_run_to_library
        ])
        .run(tauri::generate_context!())
        .expect("error while running Chronos desktop application");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_non_positive_event_count() {
        let err = run_local_replay(7, 0, None, None).unwrap_err();
        assert!(err.contains("positive"));
    }

    #[test]
    fn resolves_sidecar_command() {
        let (program, _) = resolve_sidecar_command();
        assert!(!program.is_empty());
    }
}
