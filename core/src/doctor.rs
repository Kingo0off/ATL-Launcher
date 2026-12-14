//! Local-only crash triage and bounded startup probes in disposable game folders.
use super::*;
use std::collections::{BTreeSet, HashSet};
use std::fs;
use std::io::{Read, Seek, SeekFrom};

#[derive(Default)]
pub(super) struct Search {
    active: AtomicBool,
    cancel: AtomicBool,
    progress: Mutex<Value>,
}
#[derive(Default, Clone)]
struct Jar {
    name: String,
    ids: Vec<String>,
    requires: Vec<String>,
    kind: String,
    broken: bool,
}
fn inspect(path: &Path) -> Jar {
    let mut m = Jar {
        name: path
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .to_string(),
        ..Jar::default()
    };
    let Some(mut z) = fs::File::open(path)
        .ok()
        .and_then(|f| zip::ZipArchive::new(f).ok())
    else {
        m.broken = true;
        return m;
    };
    let mut read = |name: &str| -> Option<String> {
        let mut s = String::new();
        z.by_name(name)
            .ok()?
            .take(1024 * 1024)
            .read_to_string(&mut s)
            .ok()?;
        Some(s)
    };
    for (name, kind) in [
        ("META-INF/neoforge.mods.toml", "neoforge"),
        ("META-INF/mods.toml", "forge"),
    ] {
        if let Some(s) = read(name) {
            m.kind = kind.into();
            if let Ok(doc) = toml::from_str::<toml::Table>(s.trim_start_matches('\u{feff}')) {
                for item in doc
                    .get("mods")
                    .and_then(|v| v.as_array())
                    .into_iter()
                    .flatten()
                {
                    if let Some(id) = item.get("modId").and_then(|v| v.as_str()) {
                        m.ids.push(id.into())
                    }
                }
                for v in doc
                    .get("dependencies")
                    .and_then(|v| v.as_table())
                    .into_iter()
                    .flat_map(|t| t.values())
                {
                    for dep in v.as_array().into_iter().flatten() {
                        if dep.get("side").and_then(|v| v.as_str()) == Some("SERVER")
                            || dep.get("mandatory").and_then(|v| v.as_bool()) == Some(false)
                            || dep
                                .get("type")
                                .and_then(|v| v.as_str())
                                .is_some_and(|t| t != "required")
                        {
                            continue;
                        }
                        if let Some(id) = dep.get("modId").and_then(|v| v.as_str()) {
                            m.requires.push(id.into())
                        }
                    }
                }
            }
            break;
        }
    }
    for (file, kind) in [("fabric.mod.json", "fabric"), ("quilt.mod.json", "quilt")] {
        if let Some(s) = read(file) {
            m.kind = if m.kind.is_empty() {
                kind.into()
            } else {
                "multi".into()
            };
            if let Ok(d) = serde_json::from_str::<Value>(&s) {
                let doc = if kind == "quilt" {
                    &d["quilt_loader"]
                } else {
                    &d
                };
                if let Some(id) = doc["id"].as_str() {
                    m.ids.push(id.into())
                }
                if let Some(obj) = doc["depends"].as_object() {
                    m.requires.extend(obj.keys().cloned())
                }
                if let Some(deps) = doc["depends"].as_array() {
                    for dep in deps {
                        if let Some(id) = dep.as_str().or_else(|| dep["id"].as_str()) {
                            m.requires.push(id.into())
                        }
                    }
                }
            }
        }
    }
    m.ids.sort();
    m.ids.dedup();
    m
}
fn scan(root: &Path) -> Vec<Jar> {
    let mut out: Vec<_> = fs::read_dir(root.join("mods"))
        .into_iter()
        .flatten()
        .flatten()
        .filter(|e| {
            e.file_type().is_ok_and(|t| t.is_file())
                && e.file_name().to_string_lossy().ends_with(".jar")
        })
        .map(|e| inspect(&e.path()))
        .collect();
    out.sort_by(|a, b| a.name.cmp(&b.name));
    out
}
fn tail(path: &Path) -> String {
    let Ok(mut f) = fs::File::open(path) else {
        return String::new();
    };
    let n = f.metadata().map(|m| m.len()).unwrap_or(0);
    let _ = f.seek(SeekFrom::Start(n.saturating_sub(512 * 1024)));
    let mut b = Vec::new();
    let _ = f.take(512 * 1024).read_to_end(&mut b);
    String::from_utf8_lossy(&b).to_lowercase()
}
fn classify(log: &str) -> Vec<&'static str> {
    let rules: &[(&str, &[&str])] = &[
        (
            "ram",
            &[
                "outofmemoryerror",
                "could not reserve enough space",
                "gc overhead limit",
            ],
        ),
        (
            "java",
            &[
                "unsupportedclassversionerror",
                "unsupported class file major",
                "unable to locate the java runtime",
                "unrecognized vm option",
            ],
        ),
        (
            "modules",
            &[
                "export package net.minecraft",
                "exports package net.minecraft",
            ],
        ),
        (
            "duplicate",
            &["duplicate mods", "duplicate mod", "duplicateidexception"],
        ),
        (
            "dependency",
            &[
                "missing mandatory dependencies",
                "incompatible mod set",
                "requires version",
                "missing or unsupported mandatory",
                "modresolutionexception",
                "incompatible mods found",
            ],
        ),
        (
            "mixin",
            &[
                "mixinapplyerror",
                "injectionerror",
                "invalidmixinexception",
                "mixin transformation of",
                "mixin apply failed",
            ],
        ),
        (
            "class",
            &[
                "noclassdeffounderror",
                "classnotfoundexception",
                "nosuchmethoderror",
            ],
        ),
        (
            "gpu",
            &[
                "glfw error 65542",
                "opengl is not supported",
                "failed to create window",
            ],
        ),
        (
            "disk",
            &[
                "no space left on device",
                "недостаточно места",
                "not enough space on the disk",
            ],
        ),
        (
            "net",
            &[
                "unknownhostexception",
                "os error 10060",
                "tls connection init failed",
                "connect timed out",
            ],
        ),
        (
            "auth",
            &["invalid session", "invalid_grant", "unauthorized 401"],
        ),
    ];
    rules
        .iter()
        .filter(|(_, patterns)| patterns.iter().any(|s| log.contains(s)))
        .map(|(code, _)| *code)
        .collect()
}
#[cfg(windows)]
fn memory_mb() -> u64 {
    #[repr(C)]
    struct Status {
        length: u32,
        load: u32,
        total: u64,
        rest: [u64; 6],
    }
    #[link(name = "kernel32")]
    extern "system" {
        fn GlobalMemoryStatusEx(status: *mut Status) -> i32;
    }
    let mut s = Status {
        length: std::mem::size_of::<Status>() as u32,
        load: 0,
        total: 0,
        rest: [0; 6],
    };
    // SAFETY: MEMORYSTATUSEX layout above, initialized length and writable storage.
    if unsafe { GlobalMemoryStatusEx(&mut s) } != 0 {
        s.total >> 20
    } else {
        0
    }
}
#[cfg(not(windows))]
fn memory_mb() -> u64 {
    0
}
fn ram_target(physical: u64, mods: usize, oom: bool) -> u64 {
    if physical < 2048 {
        return 0;
    }
    let target = match mods {
        0 => 3072,
        1..=49 => 4096,
        50..=149 => 6144,
        150..=299 => 8192,
        _ => 10240,
    };
    let ceiling = (physical / 2 / 256) * 256;
    ceiling.min(target + if oom { 2048 } else { 0 })
}
fn audit(jars: &[Jar], kind: &str, log: &str) -> Vec<Value> {
    let mut issues = vec![];
    let mut seen = HashMap::new();
    let builtin = [
        "minecraft",
        "java",
        "fabricloader",
        "quilt_loader",
        "forge",
        "neoforge",
        "fabric-loader",
    ];
    let mut provided = HashSet::from(builtin);
    for j in jars {
        if j.broken {
            issues.push(json!({"code":"broken","name":j.name}))
        }
        if kind == "vanilla"
            || matches!(
                (kind, j.kind.as_str()),
                ("fabric" | "quilt", "forge" | "neoforge")
                    | ("forge", "neoforge" | "fabric" | "quilt")
                    | ("neoforge", "quilt" | "fabric")
                    | ("fabric", "quilt")
            )
        {
            issues.push(json!({"code":"loader","name":j.name}))
        }
        for id in &j.ids {
            provided.insert(id.as_str());
            if let Some(old) = seen.insert(id, &j.name) {
                issues.push(json!({"code":"duplicate","name":format!("{} + {}",old,j.name)}))
            }
        }
    }
    let errors = log
        .lines()
        .filter(|s| s.contains("error") || s.contains("exception") || s.contains("failed"))
        .collect::<Vec<_>>()
        .join("\n");
    let terms: HashSet<_> = errors
        .split(|c: char| !c.is_alphanumeric() && c != '_' && c != '-')
        .collect();
    for j in jars {
        for id in &j.requires {
            if !provided.contains(id.as_str()) {
                issues.push(json!({"code":"missing","name":format!("{} → {}",j.name,id)}))
            }
        }
        if errors.contains(&j.name.to_lowercase())
            || j.ids
                .iter()
                .any(|id| id.len() > 2 && terms.contains(id.as_str()))
        {
            issues.push(json!({"code":"suspect","name":j.name}))
        }
    }
    issues
}

impl Api {
    pub(super) fn diagnose(&self, key: &str) -> ApiResult {
        let r = self.local_ref(key)?;
        let task = self.run.tasks.lock().unwrap().get(key).cloned();
        let log = if let Some(t) = task {
            t.read(0).0.join("\n").to_lowercase()
        } else {
            tail(&r.gdir.join("logs/latest.log"))
        };
        let jars = scan(&r.gdir);
        let kind = popt(&r.loader, "type");
        let issues = audit(&jars, kind, &log);
        let codes = classify(&log);
        let ram = memory_mb();
        let mut target = ram_target(ram, jars.len(), codes.contains(&"ram"));
        if codes.contains(&"ram") {
            let current = r.inst["ram_mb"]
                .as_u64()
                .filter(|n| *n > 0)
                .or_else(|| self.settings.lock().ok()?.get("ram_mb")?.as_u64())
                .unwrap_or(4096);
            if current <= ram / 2 {
                target = target.max((current + 1024).min(ram / 512 * 256))
            }
        }
        let version = crate::mojang::Mojang::new(self.dir.clone(), self.endpoints.clone())
            .load_version(&r.mc)
            .ok();
        let java = version.and_then(|v| v["javaVersion"]["majorVersion"].as_u64());
        let installed: Vec<_> = jars.iter().flat_map(|j| j.ids.iter()).collect();
        Ok(
            json!({"issues":issues,"codes":codes,"mods":jars.len(),"memory":ram,"target":target,"java":java,"installed":installed,"threads":std::thread::available_parallelism().map(|n|n.get()).unwrap_or(0)}),
        )
    }
}

// Removing a library also removes its dependents. Never manufacture a missing
// dependency by splitting that chain between startup probes.
fn without(jars: &[Jar], current: &BTreeSet<usize>, omit: &[usize]) -> BTreeSet<usize> {
    let mut keep = current.clone();
    for i in omit {
        keep.remove(i);
    }
    loop {
        let missing: HashSet<_> = jars
            .iter()
            .enumerate()
            .filter(|(i, _)| !keep.contains(i))
            .flat_map(|(_, m)| m.ids.iter())
            .collect();
        let old = keep.len();
        keep.retain(|i| !jars[*i].requires.iter().any(|id| missing.contains(id)));
        if keep.len() == old {
            return keep;
        }
    }
}
fn narrow(
    jars: &[Jar],
    mut fails: impl FnMut(&BTreeSet<usize>) -> Result<bool, String>,
) -> Result<Value, String> {
    let mut set: BTreeSet<_> = (0..jars.len()).collect();
    if set.is_empty() {
        return Ok(json!({"stage":"empty"}));
    }
    if !fails(&set)? {
        return Ok(json!({"stage":"clean"}));
    }
    if fails(&BTreeSet::new())? {
        return Ok(json!({"stage":"base"}));
    }
    let mut left = 14;
    let mut divisions = 2;
    let mut tested = HashSet::new();
    while set.len() > 1 && left > 0 {
        let items: Vec<_> = set.iter().copied().collect();
        let mut smaller = None;
        for chunk in items.chunks(items.len().div_ceil(divisions)) {
            let next = without(jars, &set, chunk);
            if next.is_empty() || !tested.insert(next.clone()) {
                continue;
            }
            left -= 1;
            if fails(&next)? {
                smaller = Some(next);
                break;
            }
            if left == 0 {
                break;
            }
        }
        if let Some(s) = smaller {
            set = s;
            divisions = 2
        } else if divisions >= set.len() {
            break;
        } else {
            divisions = (divisions * 2).min(set.len())
        }
    }
    let names: Vec<_> = set.iter().map(|i| &jars[*i].name).collect();
    Ok(json!({"stage":"result","names":names,"limited":left==0}))
}

struct Scratch(PathBuf);
impl Drop for Scratch {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}
impl Search {
    fn check(&self) -> Result<(), String> {
        if self.cancel.load(Ordering::Acquire) {
            Err("cancelled".into())
        } else {
            Ok(())
        }
    }
    fn probe(
        &self,
        spec: &mut crate::launch::RunSpec,
        run: &RunState,
        src: &Path,
        jars: &[Jar],
        set: &BTreeSet<usize>,
    ) -> Result<bool, String> {
        self.check()?;
        let temp = spec
            .root
            .join("tmp")
            .join(format!("doctor-{:016x}", rand::random::<u64>()));
        fs::create_dir(&temp).map_err(|e| e.to_string())?;
        let _scratch = Scratch(temp.clone());
        spec.game_dir = temp.clone();
        let mods = temp.join("mods");
        fs::create_dir(&mods).map_err(|e| e.to_string())?;
        for i in set {
            self.check()?;
            let n = &jars[*i].name;
            fs::copy(src.join("mods").join(n), mods.join(n)).map_err(|e| e.to_string())?;
        }
        let mut cmd = {
            let _guard = run.prep.lock().map_err(|_| "Busy")?;
            self.check()?;
            crate::launch::prepare_game(spec, &crate::net::no_progress, &|_| {})?
        };
        self.check()?;
        let mut child = cmd.spawn().map_err(|e| e.to_string())?;
        let done = AtomicBool::new(false);
        let stop = AtomicBool::new(false);
        let ready = Mutex::new(None::<Instant>);
        let started = Instant::now();
        let code = std::thread::scope(|scope| {
            scope.spawn(|| {
                while !done.load(Ordering::Acquire) {
                    if self.cancel.load(Ordering::Acquire)
                        || started.elapsed() > Duration::from_secs(180)
                        || ready
                            .lock()
                            .unwrap()
                            .is_some_and(|t| t.elapsed() > Duration::from_secs(12))
                    {
                        stop.store(true, Ordering::Release);
                        break;
                    }
                    std::thread::sleep(Duration::from_millis(150));
                }
            });
            let c = crate::launch::pump(
                &mut child,
                &|s| {
                    let s = s.to_lowercase();
                    if s.contains("sound engine started")
                        || s.contains("textures/atlas/blocks.png")
                        || s.contains("minecraft:textures/atlas/gui.png")
                    {
                        ready.lock().unwrap().get_or_insert_with(Instant::now);
                    }
                },
                &stop,
            );
            done.store(true, Ordering::Release);
            c
        });
        self.check()?;
        if stop.load(Ordering::Acquire) {
            if started.elapsed() >= Duration::from_secs(180) {
                return Err("timeout".into());
            }
            return Ok(false);
        }
        if code == 0 || code == 143 || code == -15 {
            return Err("cancelled".into());
        }
        Ok(true)
    }
}
impl Api {
    pub(super) fn searching(&self) -> bool {
        self.search.active.load(Ordering::Acquire)
    }
    pub(super) fn search_call(&self, name: &str, p: &Value) -> ApiResult {
        let state = self.search.clone();
        if name == "doctor.cancel" {
            state.cancel.store(true, Ordering::Release);
            return Ok(json!({}));
        }
        if name == "doctor.status" {
            return Ok(state.progress.lock().unwrap().clone());
        }
        let key = pstr(p, "key")?.to_owned();
        let r = self.local_ref(&key)?;
        let acc = self
            .current_account()
            .filter(|a| a["type"] == "ms")
            .ok_or("Microsoft sign-in required")?;
        let mut spec = self.run_spec(&r, acc)?;
        let run = self.run.clone();
        {
            let tasks = run.tasks.lock().unwrap();
            if tasks
                .values()
                .any(|t| matches!(t.phase().as_str(), "preparing" | "running"))
                || state.active.swap(true, Ordering::AcqRel)
            {
                return Err("Close Minecraft / Закрой Minecraft".into());
            }
            state.cancel.store(false, Ordering::Release);
            *state.progress.lock().unwrap() = json!({"key":key,"stage":"starting"});
        }
        std::thread::spawn(move || {
            let result = std::panic::catch_unwind(std::panic::AssertUnwindSafe(
                || -> Result<Value, String> {
                    let jars = scan(&r.gdir);
                    spec.account = crate::auth::ensure_fresh(
                        &spec.root,
                        &spec.ep,
                        &spec.account,
                        &spec.ms_client_id,
                    )?;
                    let mut n = 0;
                    state.check()?;
                    narrow(&jars, |set| {
                        n += 1;
                        *state.progress.lock().unwrap() =
                            json!({"key":key,"stage":"running","round":n,"count":set.len()});
                        state.probe(&mut spec, &run, &r.gdir, &jars, set)
                    })
                },
            ))
            .unwrap_or_else(|_| Err("Probe failed".into()));
            let mut final_state = result.unwrap_or_else(|e| json!({"stage":"error","error":e}));
            final_state["key"] = json!(key);
            *state.progress.lock().unwrap() = final_state;
            state.active.store(false, Ordering::Release);
        });
        Ok(json!({}))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn detect_errors() {
        assert_eq!(
            classify("java.lang.outofmemoryerror: java heap space"),
            vec!["ram"]
        );
        assert_eq!(
            classify("modules a and b export package net.minecraft.client"),
            vec!["modules"]
        );
        assert!(classify("starting minecraft").is_empty());
        assert_eq!(ram_target(8192, 220, true), 4096);
        assert!(ram_target(16384, 10, false) < ram_target(16384, 100, false));
    }
    #[test]
    fn isolation_handles_multiple_offenders_and_dependencies() {
        let mut jars: Vec<_> = (0..8)
            .map(|i| Jar {
                name: format!("{i}.jar"),
                ids: vec![format!("m{i}")],
                ..Jar::default()
            })
            .collect();
        jars[2].requires.push("m1".to_string());
        let res = narrow(&jars, |set| {
            assert!(!set.contains(&2) || set.contains(&1));
            Ok(set.contains(&2) && set.contains(&7))
        })
        .unwrap();
        assert_eq!(res["names"], json!(["1.jar", "2.jar", "7.jar"]));
        assert_eq!(narrow(&jars, |_| Ok(false)).unwrap()["stage"], "clean");
        assert_eq!(narrow(&jars, |_| Ok(true)).unwrap()["stage"], "base");
    }
}
