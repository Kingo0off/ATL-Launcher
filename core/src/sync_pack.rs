//! Sync sends a manifest only. Resolve bytes independently from the catalogs.
//! A peer cannot choose a download URL, local path, JVM arguments or account.
use super::*;
use crate::net::{sha1_file, Task};
use sha2::{Digest, Sha256};
use std::collections::HashSet;
use std::fs;

fn hash(v: &Value) -> String {
    format!("{:x}", Sha256::digest(v.to_string()))
}
fn version(s: &str) -> bool {
    s.len() <= 80
        && s.starts_with(|c: char| c.is_ascii_alphanumeric())
        && !s.contains("..")
        && s.bytes()
            .all(|c| c.is_ascii_alphanumeric() || b".-+_".contains(&c))
}
pub(super) fn validated(input: &Value) -> ApiResult {
    let mc = popt(input, "mc");
    let loader = Api::clean_loader(&input["loader"])?;
    if !version(mc) || (!popt(&loader, "version").is_empty() && !version(popt(&loader, "version")))
    {
        return Err("Invalid Minecraft or loader version".into());
    }
    let list = input["mods"]
        .as_array()
        .filter(|v| v.len() <= 800)
        .ok_or("Invalid mod count (max 800)")?;
    let mut seen = HashSet::new();
    let mut mods = vec![];
    for m in list {
        let sha = popt(m, "sha1");
        let name = crate::util::safe_name(popt(m, "name"))?;
        if sha.len() != 40
            || !sha.bytes().all(|b| b.is_ascii_hexdigit())
            || !seen.insert(sha)
            || name.len() > 160
            || !name.ends_with(".jar")
            || name.chars().any(|c| c.is_control())
        {
            return Err("Invalid or duplicate mod in manifest".into());
        }
        mods.push(json!({"name":name,"sha1":sha,"cf":m["cf"].as_u64()}));
    }
    let name: String = popt(input, "name")
        .chars()
        .filter(|c| !c.is_control())
        .take(72)
        .collect();
    let mut pack = json!({"name":name,"mc":mc,"loader":loader,"mods":mods});
    pack["revision"] = json!(hash(&pack));
    Ok(pack)
}

pub(super) fn snapshot(r: &Ref, cache: &mut HashMap<String, (String, Value)>) -> ApiResult {
    let dir = r.gdir.join("mods");
    let key = format!("local:{}", r.id);
    let mut files = vec![];
    if dir.exists() {
        for e in fs::read_dir(&dir).map_err(|e| e.to_string())? {
            let e = e.map_err(|e| e.to_string())?;
            let n = e.file_name().to_string_lossy().to_string();
            if n.ends_with(".jar") && e.file_type().is_ok_and(|t| t.is_file()) {
                let md = e.metadata().map_err(|e| e.to_string())?;
                files.push((n, md.len(), md.modified().ok()));
            }
        }
    }
    files.sort();
    let stamp = format!("{:?}:{}:{}:{}", files, r.name, r.mc, r.loader);
    if let Some((old, v)) = cache.get(&key) {
        if *old == stamp {
            return Ok(v.clone());
        }
    }
    let track = load_track(&r.gdir);
    let mut mods = vec![];
    for (name, _, _) in files {
        let m = track.get(&format!("mods/{name}"));
        let cf = m
            .filter(|v| v["source"] == "curseforge")
            .and_then(|v| popt(v, "version_id").parse::<u64>().ok());
        let sha = sha1_file(&dir.join(&name)).map_err(|e| e.to_string())?;
        mods.push(json!({"name":name,"sha1":sha,"cf":cf}));
    }
    let pack = validated(&json!({"name":r.name,"mc":r.mc,"loader":r.loader,"mods":mods}))?;
    cache.insert(key, (stamp, pack.clone()));
    Ok(pack)
}

fn plan(api: &Api, mods: &[Value], dest: &Path) -> Result<(Vec<Task>, Map<String, Value>), String> {
    let ids: Vec<_> = mods.iter().filter_map(|v| v["cf"].as_i64()).collect();
    let cf = if ids.is_empty() {
        Map::new()
    } else {
        crate::catalog::cf_lookup_files(&api.endpoints, &api.cf_key(), &ids)?
    };
    let mut mr = Map::new();
    let hashes: Vec<_> = mods
        .iter()
        .filter(|v| v["cf"].is_null())
        .map(|v| &v["sha1"])
        .collect();
    for chunk in hashes.chunks(100) {
        let url = format!("{}/version_files", api.endpoints.modrinth);
        let (st, js) = crate::net::http_json(
            &url,
            Some(&json!({"hashes":chunk,"algorithm":"sha1"})),
            None,
            &[],
            None,
        )
        .map_err(|e| e.0)?;
        if st != 200 {
            return Err(format!("Modrinth HTTP {st}"));
        }
        mr.extend(js.as_object().cloned().ok_or("Invalid Modrinth response")?);
    }
    let mut tasks = vec![];
    let mut track = Map::new();
    let mut names = HashSet::new();
    let mut total = 0u64;
    for m in mods {
        let sha = popt(m, "sha1");
        let missing = || {
            format!(
                "File unavailable in catalog / Нет файла в каталоге: {}",
                popt(m, "name")
            )
        };
        let (url, name, size, meta) = if let Some(id) = m["cf"].as_u64() {
            let f = cf.get(&id.to_string()).ok_or_else(missing)?;
            if crate::catalog::cf_sha1(f).as_deref() != Some(sha) {
                return Err(missing());
            }
            (
                popt(f, "downloadUrl"),
                popt(f, "fileName"),
                f["fileLength"].as_u64(),
                json!({"source":"curseforge","project_id":format!("cf:{}",f["modId"]),"version_id":id.to_string(),"sha1":sha}),
            )
        } else {
            let ver = mr.get(sha).ok_or_else(missing)?;
            let f = ver["files"]
                .as_array()
                .and_then(|a| a.iter().find(|f| f["hashes"]["sha1"] == sha))
                .ok_or_else(missing)?;
            (
                popt(f, "url"),
                popt(f, "filename"),
                f["size"].as_u64(),
                json!({"project_id":ver["project_id"],"version_id":ver["id"],"version_number":ver["version_number"],"sha1":sha}),
            )
        };
        let size = size
            .filter(|v| *v > 0 && *v <= 512 << 20)
            .ok_or_else(missing)?;
        total += size;
        if total > 8u64 << 30 {
            return Err("ATL Sync: max 8 GiB".into());
        }
        if name != popt(m, "name") {
            return Err(format!(
                "Catalog filename mismatch / Имя файла в каталоге отличается: {name}"
            ));
        }
        if !url.starts_with("https://")
            || !name.ends_with(".jar")
            || !names.insert(name.to_lowercase())
        {
            return Err(missing());
        }
        tasks.push(Task {
            url: url.into(),
            dest: dest.join(crate::util::safe_name(name)?),
            sha1: Some(sha.into()),
            size: Some(size),
        });
        track.insert(format!("mods/{name}"), meta);
    }
    Ok((tasks, track))
}
impl Api {
    pub(super) fn sync_install(&self, p: &Value) -> ApiResult {
        let _guard = self.sync_guard.try_lock().map_err(|_| "ATL Sync busy")?;
        let pack = self.remote_pack(popt(p, "id"), popt(p, "revision"))?;
        let id = format!("sync-{:016x}", rand::random::<u64>());
        let root = self.store.local_dir().join(&id);
        fs::create_dir_all(self.store.local_dir()).map_err(|e| e.to_string())?;
        fs::create_dir(&root).map_err(|e| e.to_string())?;
        let result = (|| -> ApiResult {
            let game = root.join("minecraft");
            let (tasks, track) = plan(self, pack["mods"].as_array().unwrap(), &game.join("mods"))?;
            let progress = |d, t, _: &str| self.run.set_progress("global", d, t, "ATL Sync");
            crate::net::download_many(&tasks, &progress, "ATL Sync", 4).map_err(|e| e.0)?;
            crate::util::write_json(&game.join(crate::instances::TRACK), &Value::Object(track))
                .map_err(|e| e.to_string())?;
            self.store.save(&json!({"id":id,"name":format!("{} · Sync",popt(&pack,"name")),"loader":pack["loader"],"mc_version":pack["mc"],"sync_revision":pack["revision"]}))?;
            Ok(json!({"key":format!("local:{id}")}))
        })();
        self.run.clear_progress("global");
        if result.is_err() {
            let _ = fs::remove_dir_all(&root);
        }
        result
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn manifest_is_an_allow_list() {
        let mut v = json!({"name":"A","mc":"1.21.1","loader":{"type":"fabric","version":"0.16.0","args":"stripped"},"mods":[{"name":"a.jar","sha1":"a".repeat(40),"url":"https://example.org/a.jar"}],"java_args":"stripped"});
        let pack = validated(&v).unwrap();
        assert!(pack["mods"][0]["url"].is_null());
        assert!(pack["java_args"].is_null() && pack["loader"]["args"].is_null());
        assert_eq!(validated(&pack).unwrap(), pack);
        v["mods"][0]["name"] = json!("../a.jar");
        assert!(validated(&v).is_err());
        v["mods"] = json!([]);
        v["mc"] = json!("../../foo");
        assert!(validated(&v).is_err());
    }
}
