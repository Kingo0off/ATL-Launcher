//! Modrinth pack v1. Export a selection of content, never the entire game directory.
use super::{jerr, json, Endpoints, File, Path, PathBuf, Read, Value, Write};
use sha2::{Digest, Sha512};
use std::fs;

fn dependencies(ep: &Endpoints, inst: &Value) -> Result<Value, String> {
    let mc = inst["mc_version"]
        .as_str()
        .filter(|v| !v.is_empty())
        .ok_or("Missing Minecraft version")?;
    let mut deps = json!({"minecraft":mc});
    let kind = inst["loader"]["type"].as_str().unwrap_or("vanilla");
    let key = match kind {
        "vanilla" | "" => return Ok(deps),
        "forge" | "neoforge" => kind,
        "fabric" => "fabric-loader",
        "quilt" => "quilt-loader",
        _ => return Err("Unsupported loader / Неизвестный загрузчик".into()),
    };
    let pin = inst["loader"]["version"].as_str().unwrap_or("");
    let v = if pin.is_empty() || pin == "latest" {
        crate::loaders::loader_versions(ep, kind, mc)
            .map_err(|e| e.0)?
            .into_iter()
            .next()
            .ok_or("Укажи версию загрузчика / Select a loader version")?
    } else if kind == "forge" {
        crate::loaders::forge_replacement(ep, mc, pin).unwrap_or_else(|| pin.to_owned())
    } else {
        pin.to_owned()
    };
    deps[key] = json!(v);
    Ok(deps)
}

fn linked(md: &fs::Metadata) -> bool {
    if md.file_type().is_symlink() {
        return true;
    }
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        if md.file_attributes() & 0x400 != 0 {
            return true;
        }
    }
    false
}

fn collect(root: &Path, rel: &str, items: &mut Vec<String>) -> Result<(), String> {
    let dir = root.join(rel);
    let md = match fs::symlink_metadata(&dir) {
        Ok(md) => md,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(()),
        Err(e) => return Err(jerr(e)),
    };
    if linked(&md) || !md.is_dir() {
        return Ok(());
    }
    let top = !rel.contains('/');
    for e in fs::read_dir(dir).map_err(jerr)? {
        let e = e.map_err(jerr)?;
        let name = e
            .file_name()
            .into_string()
            .map_err(|_| "Invalid filename")?;
        crate::util::safe_name(&name)?;
        let lower = name.to_ascii_lowercase();
        if lower.starts_with('.')
            || lower.ends_with(".disabled")
            || lower.ends_with(".log")
            || lower.ends_with(".key")
            || lower.ends_with(".pem")
            || [
                "accounts.json",
                "launcher_accounts.json",
                "usercache.json",
                "servers.dat",
                "friends.json",
                "friends-inbox.json",
                "logs",
                "backups",
                "saves",
                "screenshots",
            ]
            .contains(&lower.as_str())
        {
            continue;
        }
        let md = fs::symlink_metadata(e.path()).map_err(jerr)?;
        if linked(&md) {
            continue;
        }
        let path = format!("{rel}/{name}");
        if md.is_dir() {
            if top
                && (rel == "mods"
                    || (rel == "shaderpacks" && !e.path().join("shaders").is_dir())
                    || (matches!(rel, "resourcepacks" | "datapacks")
                        && !e.path().join("pack.mcmeta").is_file()))
            {
                continue;
            }
            collect(root, &path, items)?;
        } else if md.is_file() {
            if top
                && match rel {
                    "mods" => !lower.ends_with(".jar"),
                    "shaderpacks" | "resourcepacks" | "datapacks" => !lower.ends_with(".zip"),
                    _ => false,
                }
            {
                continue;
            }
            items.push(path);
        }
    }
    Ok(())
}

fn file_hashes(path: &Path) -> Result<(String, String, u64), String> {
    let mut file = File::open(path).map_err(jerr)?;
    let (mut a, mut b) = (sha1::Sha1::new(), Sha512::new());
    let mut size = 0;
    let mut buf = [0; 65536];
    loop {
        let n = file.read(&mut buf).map_err(jerr)?;
        if n == 0 {
            break;
        }
        size += n as u64;
        a.update(&buf[..n]);
        b.update(&buf[..n]);
    }
    Ok((
        format!("{:x}", a.finalize()),
        format!("{:x}", b.finalize()),
        size,
    ))
}

fn manifest(
    ep: &Endpoints,
    root: &Path,
    paths: &[String],
    links: bool,
) -> Result<(Vec<Value>, Vec<String>), String> {
    let mut files = vec![];
    let mut bundled = vec![];
    let mut pending = vec![];
    for rel in paths {
        if links
            && rel.matches('/').count() == 1
            && matches!(
                rel.split('/').next(),
                Some("mods" | "shaderpacks" | "resourcepacks" | "datapacks")
            )
        {
            pending.push((rel, file_hashes(&root.join(rel))?));
        } else {
            bundled.push(rel.clone())
        }
    }
    for batch in pending.chunks(100) {
        let hashes: Vec<_> = batch.iter().map(|(_, h)| &h.0).collect();
        let reply = crate::net::http_json(
            &format!("{}/version_files", ep.modrinth),
            Some(&json!({"hashes":hashes,"algorithm":"sha1"})),
            None,
            &[],
            None,
        );
        let catalog = match reply {
            Ok((200, v)) => v,
            _ => Value::Null,
        };
        for (rel, (sha1, sha512, size)) in batch {
            let url = catalog[sha1.as_str()]["files"]
                .as_array()
                .into_iter()
                .flatten()
                .find(|f| {
                    f["hashes"]["sha1"] == sha1.as_str()
                        && f["hashes"]["sha512"] == sha512.as_str()
                        && f["size"].as_u64() == Some(*size)
                })
                .and_then(|f| f["url"].as_str())
                .filter(|v| v.starts_with("https://cdn.modrinth.com/"));
            if let Some(url) = url {
                files.push(json!({"path":rel,"hashes":{"sha1":sha1,"sha512":sha512},"downloads":[url],"fileSize":size}));
            } else {
                bundled.push((*rel).clone())
            }
        }
    }
    Ok((files, bundled))
}

pub fn export_mrpack(
    root: &Path,
    ep: &Endpoints,
    inst: &Value,
    gdir: &Path,
    config: bool,
    links: bool,
) -> Result<PathBuf, String> {
    let deps = dependencies(ep, inst)?;
    let mut paths = Vec::new();
    if gdir.exists() && linked(&fs::symlink_metadata(gdir).map_err(jerr)?) {
        return Err("Linked game directory".into());
    }
    for folder in ["mods", "resourcepacks", "shaderpacks", "datapacks"] {
        collect(gdir, folder, &mut paths)?
    }
    if config {
        for folder in ["config", "defaultconfigs", "kubejs", "scripts"] {
            collect(gdir, folder, &mut paths)?
        }
    }
    paths.sort();
    let (files, bundled) = manifest(ep, gdir, &paths, links)?;
    let name = inst["name"]
        .as_str()
        .filter(|n| !n.trim().is_empty())
        .unwrap_or("Instance");
    let id = format!(
        "{}-{:08x}",
        chrono::Local::now().format("%Y%m%d-%H%M%S"),
        rand::random::<u32>()
    );
    let index = json!({"formatVersion":1,"game":"minecraft","versionId":id,"name":name,"dependencies":deps,"files":files});
    let safe: String = name
        .chars()
        .take(52)
        .map(|c| {
            if c.is_control() || "\\/:*?\"<>|".contains(c) {
                '_'
            } else {
                c
            }
        })
        .collect();
    let exports = root.join("exports");
    fs::create_dir_all(&exports).map_err(jerr)?;
    let path = exports.join(format!("{}-{id}.mrpack", safe.trim()));
    let file = fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&path)
        .map_err(jerr)?;
    let write = (move || -> Result<(), String> {
        let mut z = zip::ZipWriter::new(file);
        let opts = zip::write::SimpleFileOptions::default()
            .compression_method(zip::CompressionMethod::Deflated);
        z.start_file("modrinth.index.json", opts).map_err(jerr)?;
        z.write_all(&serde_json::to_vec_pretty(&index).map_err(jerr)?)
            .map_err(jerr)?;
        for rel in bundled {
            let mut input = File::open(gdir.join(&rel)).map_err(jerr)?;
            z.start_file(
                format!("overrides/{rel}"),
                opts.large_file(input.metadata().map_err(jerr)?.len() >= u32::MAX as u64),
            )
            .map_err(jerr)?;
            std::io::copy(&mut input, &mut z).map_err(jerr)?;
        }
        z.finish().map_err(jerr)?.sync_all().map_err(jerr)?;
        Ok(())
    })();
    if let Err(e) = write {
        let _ = fs::remove_file(&path);
        return Err(e);
    }
    Ok(path)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::instances::Store;
    #[test]
    fn mrpack_roundtrip_and_private_files() {
        let root = std::env::temp_dir().join(format!("atl-mr-{}", rand::random::<u64>()));
        let src = root.join("game");
        for name in [
            "mods/One.jar",
            "mods/Off.jar.disabled",
            "mods/old/Unused.jar",
            "shaderpacks/Sky.zip",
            "resourcepacks/Blue/pack.mcmeta",
            "config/opt.toml",
            "config/accounts.json",
            "saves/world/level.dat",
            "options.txt",
            "accounts.json",
            "logs/latest.log",
            "servers.dat",
        ] {
            let path = src.join(name);
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            fs::write(path, "mock").unwrap();
        }
        let ep = Endpoints::default();
        let inst = json!({"name":"Луна","mc_version":"1.21.1","loader":{"type":"fabric","version":"0.16.0"},"java_args":"private"});
        let path = export_mrpack(&root, &ep, &inst, &src, false, false).unwrap();
        let mut archive = zip::ZipArchive::new(File::open(&path).unwrap()).unwrap();
        assert_eq!(archive.len(), 4);
        let index: Value = serde_json::from_str(
            &super::super::read_text(&mut archive, "modrinth.index.json").unwrap(),
        )
        .unwrap();
        assert_eq!(index["dependencies"]["fabric-loader"], "0.16.0");
        assert!(index["java_args"].is_null());
        drop(archive);
        let path = export_mrpack(&root, &ep, &inst, &src, true, false).unwrap();
        let store = Store::new(root.clone());
        let restored =
            super::super::import_archive(&store, &ep, "", &path, &crate::net::no_progress, &|_| {})
                .unwrap();
        assert_eq!(restored["loader"], inst["loader"]);
        let dest = store.game_dir(restored["id"].as_str().unwrap());
        for name in [
            "config/opt.toml",
            "mods/One.jar",
            "shaderpacks/Sky.zip",
            "resourcepacks/Blue/pack.mcmeta",
        ] {
            assert_eq!(fs::read(dest.join(name)).unwrap(), b"mock");
        }
        for name in [
            "config/accounts.json",
            "saves",
            "accounts.json",
            "logs",
            "mods/Off.jar.disabled",
            "servers.dat",
        ] {
            assert!(!dest.join(name).exists())
        }
        fs::remove_dir_all(&root).unwrap();
    }
    #[test]
    fn mrpack_uses_verified_downloads_and_bundles_unknown_files() {
        let root = std::env::temp_dir().join(format!("atl-mr-links-{}", rand::random::<u64>()));
        fs::create_dir_all(root.join("mods")).unwrap();
        fs::write(root.join("mods/test.jar"), "test").unwrap();
        fs::write(root.join("mods/local.jar"), "other").unwrap();
        let (sha, sha512, size) = file_hashes(&root.join("mods/test.jar")).unwrap();
        let server = tiny_http::Server::http("127.0.0.1:0").unwrap();
        let ep = Endpoints {
            modrinth: format!("http://{}", server.server_addr()),
            ..Endpoints::default()
        };
        let reply = json!({(sha.clone()):{"files":[{"url":"https://cdn.modrinth.com/test.jar","hashes":{"sha1":sha,"sha512":sha512},"size":size}]}});
        let worker = std::thread::spawn(move || {
            let rq = server.recv().unwrap();
            assert_eq!(rq.url(), "/version_files");
            rq.respond(tiny_http::Response::from_string(reply.to_string()))
                .unwrap();
        });
        let (files, bundled) = manifest(
            &ep,
            &root,
            &["mods/test.jar".into(), "mods/local.jar".into()],
            true,
        )
        .unwrap();
        worker.join().unwrap();
        assert_eq!(files.len(), 1);
        assert_eq!(files[0]["hashes"]["sha512"], sha512);
        assert_eq!(files[0]["fileSize"], 4);
        assert_eq!(bundled, ["mods/local.jar"]);
        fs::remove_dir_all(&root).unwrap();
    }
}
