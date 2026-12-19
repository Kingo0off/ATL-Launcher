use super::*;
use chrono::{Local, TimeZone, Timelike};
use std::fs;

pub(super) fn record(dir: &Path, uuid: &str, key: &str, start: i64, seconds: i64) {
    if !valid_id(uuid) || seconds < 1 {
        return;
    }
    let path = dir.join("players").join(uuid).join("activity.json");
    let mut v = read_json(&path).unwrap_or_else(|| json!({}));
    if !v.is_object() {
        return;
    }
    v["sessions"] = json!(v["sessions"].as_i64().unwrap_or(0) + 1);
    v["longest"] = json!(v["longest"].as_i64().unwrap_or(0).max(seconds));
    v["packs"][key] = json!(v["packs"][key].as_i64().unwrap_or(0) + seconds);
    let mut at = start;
    let end = start + seconds;
    while at < end {
        let Some(t) = Local.timestamp_opt(at, 0).single() else {
            break;
        };
        let day = t.format("%Y-%m-%d").to_string();
        let delta = (end - at).min(3600 - (t.minute() * 60 + t.second()) as i64);
        v["days"][&day] = json!(v["days"][&day].as_i64().unwrap_or(0) + delta);
        at += delta;
    }
    let _ = crate::util::write_json(&path, &v);
}
fn media_type(b: &[u8]) -> Option<&'static str> {
    if b.starts_with(b"GIF89a") || b.starts_with(b"GIF87a") {
        Some("image/gif")
    } else if b.get(4..8) == Some(b"ftyp") {
        Some("video/mp4")
    } else if b.starts_with(&[0x1a, 0x45, 0xdf, 0xa3]) {
        Some("video/webm")
    } else {
        catalog_icon_type(b)
    }
}
pub(super) fn read_media(path: &Path) -> Out {
    if !path.metadata().is_ok_and(|m| m.len() <= 32 << 20) {
        return Out::Missing;
    }
    let Ok(bytes) = fs::read(path) else {
        return Out::Missing;
    };
    match media_type(&bytes) {
        Some(t) => Out::Image(bytes, t),
        None => Out::Missing,
    }
}
impl Api {
    fn player_path(&self) -> Option<PathBuf> {
        let a = self.current_account()?;
        let uuid = popt(&a, "uuid");
        valid_id(uuid).then(|| self.dir.join("players").join(uuid))
    }
    pub(super) fn profile_data(&self) -> Value {
        let Some(dir) = self.player_path() else {
            return json!({});
        };
        let v = read_json(&dir.join("profile.json")).unwrap_or_default();
        json!({"status":popt(&v,"status"),"frame":popt(&v,"frame"),"favorite":popt(&v,"favorite"),"banner":dir.join("banner.png").exists(),"public":v["public"]==true,"details":v["details"]==true,"share_banner":v["share_banner"]==true})
    }
    /// Only aggregates and a display name may leave this device with consent.
    pub(super) fn friend_details(&self, account: &Value, profile: &Value) -> Value {
        let uuid = popt(account, "uuid");
        if profile["details"] != true || !valid_id(uuid) {
            return Value::Null;
        }
        let stats = read_json(&self.dir.join("players").join(uuid).join("activity.json"))
            .unwrap_or_default();
        let total = stats["packs"]
            .as_object()
            .into_iter()
            .flat_map(|m| m.values())
            .filter_map(Value::as_u64)
            .fold(0u64, u64::saturating_add);
        let favorite = self
            .local_ref(popt(profile, "favorite"))
            .ok()
            .map(|r| r.name);
        json!({"favorite":favorite,"seconds":total,"sessions":stats["sessions"].as_u64().unwrap_or(0)})
    }
    pub(super) fn player_call(&self, op: &str, p: &Value) -> ApiResult {
        if op == "cover.clear" {
            let r = self.local_ref(pstr(p, "key")?)?;
            let path = self.icon_path(&r.id).with_file_name("cover.bin");
            if path.exists() {
                fs::remove_file(path).map_err(|e| e.to_string())?;
            }
            return Ok(json!({}));
        }
        let dir = self.player_path().ok_or("Sign in / Войди в аккаунт")?;
        if op == "profile.save" {
            let status: String = popt(p, "status")
                .trim()
                .chars()
                .filter(|c| !c.is_control())
                .take(80)
                .collect();
            let favorite = popt(p, "favorite");
            if !favorite.is_empty() {
                self.local_ref(favorite)?;
            }
            let frame = match popt(p, "frame") {
                "gold" => "gold",
                "mint" => "mint",
                "ice" => "ice",
                _ => "violet",
            };
            crate::util::write_json(
                &dir.join("profile.json"),
                &json!({"status":status,"favorite":favorite,"frame":frame,"public":p["public"]==true,"details":p["details"]==true,"share_banner":p["share_banner"]==true}),
            )
            .map_err(|e| e.to_string())?;
            if p["clear"] == true && dir.join("banner.png").exists() {
                fs::remove_file(dir.join("banner.png")).map_err(|e| e.to_string())?;
            }
        }
        if op == "profile.visibility" {
            let path = dir.join("profile.json");
            let mut profile = read_json(&path).unwrap_or_else(|| json!({}));
            if !profile.is_object() {
                return Err("Invalid profile".into());
            }
            for key in ["public", "details", "share_banner"] {
                if p[key].is_boolean() {
                    profile[key] = p[key].clone();
                }
            }
            crate::util::write_json(&path, &profile).map_err(|e| e.to_string())?;
        }
        if matches!(op, "profile.save" | "profile.visibility") {
            self.mark_profile_changed();
        }
        let _g = self.run.stats.lock();
        Ok(
            json!({"profile":self.profile_data(),"stats":read_json(&dir.join("activity.json")).unwrap_or_default()}),
        )
    }
    pub(super) fn banner(&self) -> Out {
        self.player_path()
            .map(|d| read_media(&d.join("banner.png")))
            .unwrap_or(Out::Missing)
    }
    pub(super) fn upload_media(&self, kind: &str, q: &Value, tmp: &Path) -> ApiResult {
        use std::io::Read;
        let mut b = [0u8; 32];
        let n = fs::File::open(tmp)
            .and_then(|mut f| f.read(&mut b))
            .map_err(|e| e.to_string())?;
        let t = media_type(&b[..n]).ok_or("PNG, JPG, WebP, GIF, MP4 or WebM")?;
        let target = if kind == "banner" {
            if t != "image/png" {
                return Err("PNG required".into());
            }
            let d = self.player_path().ok_or("Sign in")?;
            fs::create_dir_all(&d).map_err(|e| e.to_string())?;
            d.join("banner.png")
        } else {
            let r = self.local_ref(pstr(q, "key")?)?;
            self.icon_path(&r.id).with_file_name("cover.bin")
        };
        fs::copy(tmp, target).map_err(|e| e.to_string())?;
        Ok(json!({"type":t}))
    }
    pub(super) fn cover_meta(&self, id: &str) -> Value {
        use std::io::Read;
        let path = self.icon_path(id).with_file_name("cover.bin");
        let mut b = [0u8; 32];
        let Ok(n) = fs::File::open(&path).and_then(|mut f| f.read(&mut b)) else {
            return Value::Null;
        };
        json!({"type":media_type(&b[..n]),"v":crate::util::mtime_secs(&path)})
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn stats_are_separate_and_split_across_midnight() {
        let dir = std::env::temp_dir().join(format!("atl-stats-{:016x}", rand::random::<u64>()));
        let t = Local
            .with_ymd_and_hms(2026, 1, 16, 23, 59, 50)
            .unwrap()
            .timestamp();
        record(&dir, "first", "local:test", t, 90);
        record(&dir, "second", "local:test", t, 20);
        record(&dir, "first", "local:test", t + 150, 40);
        let v = read_json(&dir.join("players/first/activity.json")).unwrap();
        assert_eq!(v["sessions"], 2);
        assert_eq!(v["packs"]["local:test"], 130);
        assert_eq!(v["longest"], 90);
        assert_eq!(v["days"]["2026-01-16"], 10);
        assert_eq!(v["days"]["2026-01-17"], 120);
        fs::remove_dir_all(dir).unwrap();
    }
}
