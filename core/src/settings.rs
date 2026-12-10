use serde_json::{json, Map, Value};
use std::path::Path;

/// Настройки, которые видит интерфейс.
pub const PUBLIC: [&str; 6] = ["theme", "server_url", "cf_api_key", "ram_mb", "java_path", "site_dir"];

/// Одобренный Mojang публичный идентификатор приложения ATL Launcher.
pub const MS_CLIENT_ID: &str = "43dcb765-4792-4082-93f6-3fcbedf13027";

/// Ключ API CurseForge, вшитый при сборке (переменная FL_CF_API_KEY). Свой ключ из настроек важнее.
pub const BUILTIN_CF_KEY: &str = match option_env!("FL_CF_API_KEY") {
    Some(k) => k,
    None => "",
};

pub fn defaults() -> Map<String, Value> {
    let v = json!({
        "server_url": "",
        "ms_client_id": MS_CLIENT_ID,
        "cf_api_key": "",
        "ram_mb": 4096,
        "java_path": "",
        "last_account": "",
        "site_dir": "",
        "theme": {}
    });
    v.as_object().cloned().unwrap_or_default()
}

pub fn load(dir: &Path) -> Map<String, Value> {
    let mut data = defaults();
    if let Ok(text) = std::fs::read_to_string(dir.join("settings.json")) {
        if let Ok(Value::Object(m)) = serde_json::from_str::<Value>(text.trim_start_matches('\u{feff}')) {
            for (k, v) in m {
                data.insert(k, v);
            }
        }
    }
    // Старый Client ID из settings.json может принадлежать другому приложению.
    data.insert("ms_client_id".into(), json!(MS_CLIENT_ID));
    data
}

pub fn save(dir: &Path, data: &Map<String, Value>) -> std::io::Result<()> {
    let text = serde_json::to_string_pretty(&Value::Object(data.clone()))
        .map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e))?;
    std::fs::write(dir.join("settings.json"), text)
}

/// Проверка темы оформления: только известные ключи и цвета вида #rrggbb.
pub fn clean_theme(v: &Value) -> Result<Value, String> {
    let obj = match v {
        Value::Object(m) => m,
        Value::Null => return Ok(json!({})),
        _ => return Err("Тема должна быть объектом".into()),
    };
    let mut out = Map::new();
    for (k, val) in obj {
        match k.as_str() {
            "accent" | "play" | "bg" | "text" => {
                let t = val.as_str().ok_or("Цвет должен быть строкой")?;
                let ok = t.len() == 7 && t.starts_with('#') && t[1..].chars().all(|c| c.is_ascii_hexdigit());
                if !ok {
                    return Err(format!("Неверный цвет: {}", t));
                }
                out.insert(k.clone(), json!(t.to_lowercase()));
            }
            "event" => {
                let t = val.as_str().ok_or("Событие должно быть строкой")?;
                if !matches!(t, "" | "auto" | "winter" | "spring" | "summer" | "autumn" | "newyear" | "halloween" | "valentine") {
                    return Err("Неизвестное событие".into());
                }
                out.insert(k.clone(), json!(t));
            }
            "lang" => {
                let t = val.as_str().ok_or("Language must be a string")?;
                if !matches!(t, "ru" | "en") { return Err("Unknown language".into()); }
                out.insert(k.clone(), json!(t));
            }
            "sound" => {
                let t = val.as_str().ok_or("Звук должен быть строкой")?;
                if !matches!(t, "on" | "off") {
                    return Err("Неизвестное значение звука".into());
                }
                out.insert(k.clone(), json!(t));
            }
            "news_seen" => {
                let t = val.as_str().ok_or("Версия должна быть строкой")?;
                if t.len() > 24 || !t.chars().all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-') {
                    return Err("Неверная версия".into());
                }
                out.insert(k.clone(), json!(t));
            }
            "br_limit" => {
                let t = val.as_str().ok_or("Число должно быть строкой")?;
                if !matches!(t, "5" | "10" | "15" | "20" | "50" | "100") {
                    return Err("Неверное число модов на странице".into());
                }
                out.insert(k.clone(), json!(t));
            }
            "style" => {
                let t = val.as_str().ok_or("Стиль должен быть строкой")?;
                if !matches!(t, "" | "xp" | "win98" | "terminal" | "minecraft" | "aero" | "gameboy" | "cyberpunk" | "vapor" | "paper" | "notebook") {
                    return Err("Неизвестный стиль".into());
                }
                out.insert(k.clone(), json!(t));
            }
            "preset" => {
                let t = val.as_str().ok_or("Название темы должно быть строкой")?;
                if t.len() > 32 || !t.chars().all(|c| c.is_ascii_alphanumeric() || c == '_') {
                    return Err("Неверное название темы".into());
                }
                out.insert(k.clone(), json!(t));
            }
            _ => {}
        }
    }
    Ok(Value::Object(out))
}

#[cfg(test)]
mod language_tests {
    use super::*;
    #[test]
    fn approved_client_id_is_used_even_with_legacy_settings() {
        let dir = std::env::temp_dir().join(format!("atl-ms-id-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("settings.json"), r#"{"ms_client_id":"old-client","ram_mb":2048}"#).unwrap();
        let data = load(&dir);
        assert_eq!(data["ms_client_id"], MS_CLIENT_ID);
        assert_eq!(data["ram_mb"], 2048);
        let _ = std::fs::remove_dir_all(dir);
    }
    #[test]
    fn supported_languages_survive_theme_validation() {
        assert_eq!(clean_theme(&json!({"lang":"ru"})).unwrap()["lang"], "ru");
        assert_eq!(clean_theme(&json!({"lang":"en"})).unwrap()["lang"], "en");
        assert!(clean_theme(&json!({"lang":"unknown"})).is_err());
    }
}
