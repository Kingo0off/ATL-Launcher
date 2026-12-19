//! Device-to-device contacts. The transport authenticates the peer; the
//! payload cannot claim a different identity or ask for a file by path.
use super::*;
use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
use iroh::{
    endpoint::{presets, Connection},
    protocol::{AcceptError, ProtocolHandler, Router},
    Endpoint, EndpointId, SecretKey,
};
use std::collections::{BTreeMap, HashSet};
use tokio::time::timeout;

const PROTOCOL: &[u8] = b"atl/friends/1";
const FRIEND_REQUEST: u8 = 1;
const PROFILE_LOOKUP: u8 = 2;
// A hint to refresh over the authenticated peer connection. No code or payload
// is accepted from a notification. Older clients still use periodic polling.
const REFRESH: u8 = 3;
const FRIEND_CARD: u8 = 4;
const CARD_LIMIT: usize = 3 * 1024 * 1024;
const LIMIT: usize = 256 * 1024;
#[derive(Default, Debug)]
struct Presence {
    contacts: HashSet<String>,
    confirmed: HashSet<String>,
    owner: String,
    avatar: Value,
    requests: HashSet<String>,
    blocked: HashSet<String>,
    inbox: Option<PathBuf>,
    profile_dir: Option<PathBuf>,
    delivery: HashMap<String, &'static str>,
    outgoing: HashMap<String, Value>,
    peers: HashMap<String, (Instant, Value)>,
    busy: HashSet<String>,
}

impl Presence {
    fn restore(dir: &Path, cfg: &Value) -> Self {
        let path = dir.join("friends-inbox.json");
        let mut state = Self {
            inbox: Some(path.clone()),
            profile_dir: Some(dir.to_owned()),
            ..Self::default()
        };
        state.contacts = cfg["contacts"]
            .as_object()
            .into_iter()
            .flat_map(|m| m.keys().cloned())
            .collect();
        state.blocked = cfg["blocked"]
            .as_object()
            .into_iter()
            .flat_map(|m| m.keys().cloned())
            .collect();
        for v in read_json(&path)
            .as_ref()
            .and_then(Value::as_array)
            .into_iter()
            .flatten()
            .take(32)
        {
            if let Some(id) = v
                .as_str()
                .and_then(|v| v.parse::<EndpointId>().ok())
                .map(|v| v.to_string())
            {
                if !state.contacts.contains(&id) && !state.blocked.contains(&id) {
                    state.requests.insert(id);
                }
            }
        }
        state
    }

    fn save_requests(&self) -> std::io::Result<()> {
        if let Some(path) = &self.inbox {
            crate::util::write_json(path, &json!(self.requests))?;
        }
        Ok(())
    }

    fn reply(&mut self, id: &str) -> Value {
        if self.contacts.contains(id) {
            return self.outgoing.get(id).cloned().unwrap_or(Value::Null);
        }
        if self.blocked.contains(id) {
            return Value::Null;
        }
        if !self.requests.contains(id) {
            if self.requests.len() >= 32 {
                return Value::Null;
            }
            self.requests.insert(id.to_string());
            if self.save_requests().is_err() {
                self.requests.remove(id);
                return Value::Null;
            }
        }
        // A non-object is also safe for older clients: only a profile means approval.
        json!("queued")
    }

    fn received(&mut self, id: String, reply: Option<Value>) {
        self.busy.remove(&id);
        if !self.contacts.contains(&id) {
            return;
        }
        let status = match reply {
            Some(v) if v.is_object() => {
                self.peers.insert(id.clone(), (Instant::now(), v));
                "accepted"
            }
            Some(v) => {
                self.peers.remove(&id);
                if v == "queued" {
                    "delivered"
                } else {
                    "unknown"
                }
            }
            None => "unreachable",
        };
        self.delivery.insert(id, status);
    }
    fn friend_context(&self, id: &str) -> Option<(PathBuf, String, Value, Value)> {
        if self.blocked.contains(id) || !self.contacts.contains(id) || !self.confirmed.contains(id)
        {
            return None;
        }
        let v = self.outgoing.get(id)?;
        Some((
            self.profile_dir.clone()?,
            self.owner.clone(),
            v["details"].clone(),
            self.avatar.clone(),
        ))
    }
    fn peer(&self, id: &str) -> Option<&Value> {
        self.peers
            .get(id)
            .filter(|(at, _)| at.elapsed() < Duration::from_secs(55) && self.contacts.contains(id))
            .map(|(_, v)| v)
    }
}
#[derive(Clone, Debug)]
struct Handler(Arc<Mutex<Presence>>, Endpoint);
impl ProtocolHandler for Handler {
    async fn accept(&self, conn: Connection) -> Result<(), AcceptError> {
        let id = conn.remote_id().to_string();
        let _ = timeout(Duration::from_secs(8), async {
            let Ok((mut send, mut recv)) = conn.accept_bi().await else {
                return;
            };
            let op = recv.read_to_end(1).await.ok();
            let limit = if op.as_deref() == Some(&[FRIEND_CARD]) {
                CARD_LIMIT
            } else {
                LIMIT
            };
            let value = match op.as_deref() {
                Some([FRIEND_CARD]) => {
                    let ctx = self.0.lock().unwrap().friend_context(&id);
                    if let Some((dir, owner, extra, face)) = ctx {
                        tokio::task::spawn_blocking(move || {
                            read_card(&dir, Some((owner, extra, face)))
                        })
                        .await
                        .unwrap_or_default()
                    } else {
                        Value::Null
                    }
                }
                Some([FRIEND_REQUEST]) => self.0.lock().unwrap().reply(&id),
                Some([REFRESH]) => {
                    let allowed = {
                        let d = self.0.lock().unwrap();
                        d.contacts.contains(&id) && !d.blocked.contains(&id)
                    };
                    if allowed {
                        Link::request(&self.1, &self.0, id.clone());
                    }
                    Value::Null
                }
                Some([PROFILE_LOOKUP]) => {
                    // Looking up a public card must never add a contact or send an invitation.
                    let dir = {
                        let d = self.0.lock().unwrap();
                        if d.blocked.contains(&id) {
                            None
                        } else {
                            d.profile_dir.clone()
                        }
                    };
                    if let Some(dir) = dir {
                        tokio::task::spawn_blocking(move || public_profile(&dir))
                            .await
                            .unwrap_or_default()
                    } else {
                        Value::Null
                    }
                }
                _ => return,
            };
            let bytes = value.to_string();
            if bytes.len() <= limit && send.write_all(bytes.as_bytes()).await.is_ok() {
                let _ = send.finish();
                let _ = send.stopped().await;
            }
        })
        .await;
        Ok(())
    }
}

struct Link {
    endpoint: Endpoint,
    rt: tokio::runtime::Runtime,
    data: Arc<Mutex<Presence>>,
}
impl Link {
    fn open(key: SecretKey, initial: Presence) -> Result<Self, String> {
        let data = Arc::new(Mutex::new(initial));
        let rt = tokio::runtime::Builder::new_multi_thread()
            .worker_threads(2)
            .enable_all()
            .build()
            .map_err(|e| e.to_string())?;
        let endpoint = rt.block_on(async {
            let ep = Endpoint::builder(presets::N0)
                .secret_key(key)
                .bind()
                .await
                .map_err(|e| e.to_string())?;
            let router = Router::builder(ep.clone())
                .accept(PROTOCOL, Handler(data.clone(), ep.clone()))
                .spawn();
            tokio::spawn(async move {
                let _keep = router;
                std::future::pending::<()>().await;
            });
            Ok::<_, String>(ep)
        })?;
        // WebView timers can be throttled while the window is minimized.
        let ep = endpoint.clone();
        let shared = data.clone();
        rt.spawn(async move {
            loop {
                tokio::time::sleep(Duration::from_secs(15)).await;
                let ids: Vec<_> = shared.lock().unwrap().contacts.iter().cloned().collect();
                for id in ids {
                    Self::request(&ep, &shared, id);
                }
            }
        });
        Ok(Self { endpoint, rt, data })
    }
    fn notify(&self, id: &str) {
        let Ok(peer) = id.parse::<EndpointId>() else {
            return;
        };
        let ep = self.endpoint.clone();
        self.rt.spawn(async move {
            let _ = timeout(
                Duration::from_secs(12),
                Self::exchange(&ep, peer.into(), REFRESH),
            )
            .await;
        });
    }
    fn fetch(&self, id: String) {
        let _guard = self.rt.enter();
        Self::request(&self.endpoint, &self.data, id);
    }
    async fn exchange(ep: &Endpoint, peer: iroh::EndpointAddr, op: u8) -> Option<Value> {
        let c = ep.connect(peer, PROTOCOL).await.ok()?;
        let (mut send, mut recv) = c.open_bi().await.ok()?;
        send.write_all(&[op]).await.ok()?;
        send.finish().ok()?;
        let bytes = recv
            .read_to_end(match op {
                PROFILE_LOOKUP => 2048,
                FRIEND_CARD => CARD_LIMIT,
                _ => LIMIT,
            })
            .await
            .ok()?;
        serde_json::from_slice::<Value>(&bytes).ok()
    }
    fn request(endpoint: &Endpoint, data: &Arc<Mutex<Presence>>, id: String) {
        let Ok(peer) = id.parse::<EndpointId>() else {
            return;
        };
        if !data.lock().unwrap().busy.insert(id.clone()) {
            return;
        }
        let ep = endpoint.clone();
        let state = data.clone();
        tokio::spawn(async move {
            let _ = timeout(Duration::from_secs(8), ep.online()).await;
            let result = timeout(
                Duration::from_secs(25),
                Self::exchange(&ep, peer.into(), FRIEND_REQUEST),
            )
            .await;
            state.lock().unwrap().received(id, result.ok().flatten());
        });
    }
}
#[derive(Default)]
pub(super) struct Friends {
    link: Option<Link>,
    last: Option<Instant>,
    packs: HashMap<String, (String, Value)>,
    invites: HashMap<String, String>,
}

fn identity(dir: &Path) -> Result<SecretKey, String> {
    let file = dir.join("friends.key");
    if !file.exists() {
        use std::io::Write;
        let mut f = std::fs::OpenOptions::new()
            .create_new(true)
            .write(true)
            .open(&file)
            .map_err(|e| e.to_string())?;
        f.write_all(&rand::random::<[u8; 32]>())
            .map_err(|e| e.to_string())?;
    }
    let bytes: [u8; 32] = std::fs::read(file)
        .map_err(|e| e.to_string())?
        .try_into()
        .map_err(|_| "Invalid ATL Friends key")?;
    Ok(SecretKey::from_bytes(&bytes))
}
fn safe_text(v: &Value, max: usize) -> String {
    v.as_str()
        .unwrap_or("")
        .chars()
        .filter(|c| !c.is_control())
        .take(max)
        .collect()
}
fn card(name: &Value, profile: &Value) -> Value {
    let frame = match popt(profile, "frame") {
        v @ ("gold" | "ice" | "mint") => v,
        _ => "violet",
    };
    json!({"name":safe_text(name,32),"status":safe_text(&profile["status"],80),"frame":frame})
}

// Only small, fixed-size PNGs cross the wire. Never load a URL or path supplied by a peer.
fn png_value(bytes: &[u8], face: bool) -> Value {
    let (w, h, max) = if face {
        (8u32, 8u32, 1024)
    } else {
        (1200, 320, 2 * 1024 * 1024)
    };
    if bytes.len() < 33
        || bytes.len() > max
        || !bytes.starts_with(b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR")
        || bytes[16..20] != w.to_be_bytes()
        || bytes[20..24] != h.to_be_bytes()
    {
        return Value::Null;
    }
    json!(format!("data:image/png;base64,{}", B64.encode(bytes)))
}

fn checked_image(v: &Value, face: bool) -> Value {
    let Some(s) = v
        .as_str()
        .and_then(|s| s.strip_prefix("data:image/png;base64,"))
    else {
        return Value::Null;
    };
    if s.len() > if face { 1500 } else { CARD_LIMIT } {
        return Value::Null;
    }
    B64.decode(s)
        .ok()
        .map(|bytes| png_value(&bytes, face))
        .unwrap_or_default()
}

fn public_profile(dir: &Path) -> Value {
    read_card(dir, None)
}

fn read_card(dir: &Path, friend: Option<(String, Value, Value)>) -> Value {
    // Read the active account and its opt-in at request time, including after logout.
    let cfg = settings::load(dir);
    let selected = cfg
        .get("last_account")
        .and_then(Value::as_str)
        .unwrap_or_default();
    let list = accounts::load(dir);
    let Some(a) = list
        .iter()
        .find(|a| a["uuid"] == selected)
        .or_else(|| list.first())
    else {
        return Value::Null;
    };
    let uuid = popt(a, "uuid");
    if !valid_id(uuid) {
        return Value::Null;
    }
    let p = read_json(&dir.join("players").join(uuid).join("profile.json")).unwrap_or_default();
    if let Some((owner, extra, face)) = friend {
        if uuid != owner {
            return Value::Null;
        }
        let mut v = card(&a["name"], &p);
        v["avatar"] = face;
        if p["details"] == true {
            v["details"] = details(&extra);
        }
        if p["share_banner"] == true {
            let path = dir.join("players").join(uuid).join("banner.png");
            if path.metadata().is_ok_and(|m| m.len() <= 2 * 1024 * 1024) {
                if let Ok(b) = std::fs::read(path) {
                    v["banner"] = png_value(&b, false);
                }
            }
        }
        return v;
    }
    if p["public"] != true {
        return Value::Null;
    }
    card(&a["name"], &p)
}

fn details(value: &Value) -> Value {
    if !value.is_object() {
        return Value::Null;
    }
    json!({"favorite":safe_text(&value["favorite"],72),
        "seconds":value["seconds"].as_u64().unwrap_or(0).min(10_000_000_000),
        "sessions":value["sessions"].as_u64().unwrap_or(0).min(100_000_000)})
}

impl Api {
    pub(super) fn revoke_invites(&self) {
        let Ok(mut state) = self.friends.lock() else {
            return;
        };
        let invites = std::mem::take(&mut state.invites);
        if let Some(link) = &state.link {
            for id in invites.keys() {
                if let Some(v) = link.data.lock().unwrap().outgoing.get_mut(id) {
                    v["room"] = Value::Null;
                }
                link.notify(id);
            }
        }
    }

    pub(super) fn mark_profile_changed(&self) {
        let ids = {
            let Ok(mut state) = self.friends.lock() else {
                return;
            };
            state.last = None;
            let Some(link) = &state.link else { return };
            let mut d = link.data.lock().unwrap();
            for v in d.outgoing.values_mut() {
                v["details"] = Value::Null;
            }
            d.confirmed.clone()
        };
        if self.friends(&json!({})).is_ok() {
            if let Ok(state) = self.friends.lock() {
                if let Some(link) = &state.link {
                    for id in ids {
                        link.notify(&id);
                    }
                }
            }
        }
    }

    pub(super) fn lookup_profile(&self, code: &str, friend: bool) -> ApiResult {
        let peer = code
            .trim()
            .parse::<EndpointId>()
            .map_err(|_| "PROFILE_CODE")?;
        let (tx, rx) = std::sync::mpsc::sync_channel(1);
        {
            // Do not hold the friends lock while waiting for the remote device.
            let state = self.friends.lock().map_err(|_| "PROFILE_OFFLINE")?;
            let link = state.link.as_ref().ok_or("PROFILE_DISABLED")?;
            if peer == link.endpoint.id() {
                return Err("PROFILE_SELF".into());
            }
            if link
                .data
                .lock()
                .unwrap()
                .blocked
                .contains(&peer.to_string())
            {
                return Err("PROFILE_PRIVATE".into());
            }
            let ep = link.endpoint.clone();
            link.rt.spawn(async move {
                let v = timeout(
                    Duration::from_secs(14),
                    Link::exchange(
                        &ep,
                        peer.into(),
                        if friend { FRIEND_CARD } else { PROFILE_LOOKUP },
                    ),
                )
                .await;
                let _ = tx.send(v.ok().flatten());
            });
        }
        let v = rx
            .recv_timeout(Duration::from_secs(15))
            .ok()
            .flatten()
            .ok_or("PROFILE_OFFLINE")?;
        if popt(&v, "name").is_empty() {
            return Err("PROFILE_PRIVATE".into());
        }
        let mut profile = card(&v["name"], &v);
        if friend {
            profile["details"] = details(&v["details"]);
            profile["avatar"] = checked_image(&v["avatar"], true);
            profile["banner"] = checked_image(&v["banner"], false);
        }
        profile["id"] = json!(peer.to_string());
        Ok(profile)
    }

    pub(super) fn friends(&self, p: &Value) -> ApiResult {
        let mut state = self.friends.lock().map_err(|_| "Friends unavailable")?;
        let file = self.dir.join("friends.json");
        let mut cfg = read_json(&file).unwrap_or_else(|| json!({"contacts":{}}));
        let op = popt(p, "op");
        if op == "disable" || op == "enable" {
            cfg["enabled"] = json!(op == "enable");
        }
        if op == "reset" {
            *state = Friends::default();
            for f in [
                file,
                self.dir.join("friends.key"),
                self.dir.join("friends-inbox.json"),
            ] {
                if f.exists() {
                    std::fs::remove_file(f).map_err(|e| e.to_string())?;
                }
            }
            return Ok(json!({"enabled":false}));
        }
        if cfg["enabled"] != true {
            *state = Friends::default();
            if op == "disable" {
                crate::util::write_json(&file, &cfg).map_err(|e| e.to_string())?;
            }
            return Ok(json!({"enabled":false}));
        }
        if state.link.is_none() {
            state.link = Some(Link::open(
                identity(&self.dir)?,
                Presence::restore(&self.dir, &cfg),
            )?);
        }
        let link = state.link.as_ref().unwrap();
        let me = link.endpoint.id().to_string();
        let data = link.data.clone();
        let connected = link.endpoint.addr().relay_urls().next().is_some();
        let room = self
            .room
            .lock()
            .unwrap()
            .as_ref()
            .filter(|v| v.mode == "host")
            .map(|v| json!({"mode":"host","code":v.code}))
            .unwrap_or_default();
        let contacts = cfg["contacts"].as_object_mut().ok_or("Invalid contacts")?;
        let mut changed = false;
        {
            let d = data.lock().unwrap();
            for (id, contact) in contacts.iter_mut() {
                if d.delivery.get(id) == Some(&"accepted") && contact["confirmed"] != true {
                    contact["confirmed"] = json!(true);
                    changed = true;
                }
            }
        }
        if op == "retry" {
            let id = popt(p, "id");
            if !contacts.contains_key(id) {
                return Err("Unknown contact".into());
            }
            let mut d = data.lock().unwrap();
            if d.peer(id).is_none() {
                d.delivery.remove(id);
            }
        }
        let mut handled = None;
        if matches!(op, "add" | "remove" | "share" | "invite" | "dismiss") {
            let id = popt(p, "id")
                .trim()
                .parse::<EndpointId>()
                .map_err(|_| "Invalid ATL Friends code")?
                .to_string();
            if id == me {
                return Err("This is your own ATL Friends code".into());
            }
            match op {
                "add" => {
                    if !contacts.contains_key(&id) && contacts.len() >= 32 {
                        return Err("Maximum 32 contacts".into());
                    }
                    contacts.entry(id.clone()).or_insert(json!({}))["alias"] =
                        json!(safe_text(&p["alias"], 40));
                    if data.lock().unwrap().requests.contains(&id) {
                        contacts[&id]["confirmed"] = json!(true);
                    }
                    handled = Some(id.clone());
                }
                "dismiss" | "remove" => {
                    contacts.remove(&id);
                    state.invites.remove(&id);
                    handled = Some(id.clone());
                    cfg["blocked"][&id] = json!(true);
                }
                "invite" if contacts.contains_key(&id) && room["mode"] == "host" => {
                    if contacts[&id]["confirmed"] != true {
                        return Err("Дождись подтверждения дружбы / Wait for approval".into());
                    }
                    if state
                        .invites
                        .get(&id)
                        .is_some_and(|v| room["code"] == v.as_str())
                    {
                        state.invites.remove(&id);
                    } else {
                        state
                            .invites
                            .insert(id.clone(), popt(&room, "code").to_owned());
                    }
                }
                "share" if contacts.contains_key(&id) => {
                    let key = popt(p, "key");
                    if !key.is_empty() {
                        let instance = self.local_ref(key)?;
                        if contacts[&id]["confirmed"] != true {
                            return Err("Подожди подтверждения дружбы / Wait for approval".into());
                        }
                        let pack = super::sync_pack::snapshot(&instance, &mut state.packs)?;
                        if pack.to_string().len() > LIMIT - 8192 {
                            return Err(
                                "ATL Sync: список модов слишком большой / Mod list too large"
                                    .into(),
                            );
                        }
                    }
                    contacts[&id]["share"] = json!(key);
                }
                _ => return Err("Open a room first".into()),
            }
            if op == "add" {
                if let Some(b) = cfg["blocked"].as_object_mut() {
                    b.remove(&id);
                }
            }
        }
        if (!op.is_empty() && op != "retry") || changed {
            crate::util::write_json(&file, &cfg).map_err(|e| e.to_string())?;
        }
        if let Some(id) = handled {
            let mut d = data.lock().unwrap();
            if op == "add" {
                d.contacts.insert(id.clone());
                d.blocked.remove(&id);
            } else {
                d.contacts.remove(&id);
                d.blocked.insert(id.clone());
                d.peers.remove(&id);
                d.delivery.remove(&id);
                d.outgoing.remove(&id);
            }
            if d.requests.remove(&id) {
                d.save_requests().map_err(|e| e.to_string())?;
            }
        }
        let contacts = cfg["contacts"].as_object().unwrap();
        let acc = self.current_account().unwrap_or_default();
        let owner = popt(&acc, "uuid");
        let (avatar, face_changed) = {
            let mut d = data.lock().unwrap();
            let switched = owner != d.owner;
            let next = if !owner.is_empty() && p["avatar_owner"] == owner {
                checked_image(&p["avatar"], true)
            } else if switched {
                Value::Null
            } else {
                d.avatar.clone()
            };
            let updated = switched || d.avatar != next;
            d.owner = owner.to_string();
            d.avatar = next.clone();
            (next, updated)
        };
        let initial = state.last.is_none();
        let now = Instant::now();
        if changed
            || face_changed
            || !op.is_empty()
            || state
                .last
                .is_none_or(|t| t.elapsed() >= Duration::from_secs(15))
        {
            state.last = Some(now);
            let profile = self.profile_data();
            let summary = self.friend_details(&acc, &profile);
            let active = self.run.tasks.lock().ok().and_then(|m| {
                m.iter()
                    .find(|(_, t)| t.phase() == "running")
                    .map(|(k, _)| k.clone())
            });
            let playing = active.and_then(|k| self.local_ref(&k).ok()).map(|r| r.name);
            state
                .invites
                .retain(|_, code| room["mode"] == "host" && room["code"] == code.as_str());
            let mut outgoing = HashMap::new();
            let mut used = HashSet::new();
            for (id, c) in contacts {
                let key = popt(c, "share");
                let pack = self.local_ref(key).ok().and_then(|r| {
                    used.insert(key.to_string());
                    super::sync_pack::snapshot(&r, &mut state.packs).ok()
                });
                let mut payload = card(&acc["name"], &profile);
                payload["playing"] = json!(playing);
                payload["room"] = json!(state.invites.get(id));
                if c["confirmed"] == true {
                    payload["avatar"] = avatar.clone();
                    payload["details"] = details(&summary);
                    if let Some(pack) = pack {
                        if pack.to_string().len() <= LIMIT - 8192 {
                            payload["pack"] = pack;
                        }
                    }
                }
                outgoing.insert(id.clone(), payload);
            }
            state.packs.retain(|k, _| used.contains(k));
            {
                let mut d = data.lock().unwrap();
                d.confirmed = contacts
                    .iter()
                    .filter(|(_, c)| c["confirmed"] == true)
                    .map(|(id, _)| id.clone())
                    .collect();
                d.contacts = contacts.keys().cloned().collect();
                d.blocked = cfg["blocked"]
                    .as_object()
                    .into_iter()
                    .flat_map(|m| m.keys().cloned())
                    .collect();
                d.outgoing = outgoing;
            }
            if matches!(op, "share" | "invite") {
                state.link.as_ref().unwrap().notify(popt(p, "id"));
            }
            if initial || !op.is_empty() {
                for id in contacts.keys() {
                    if op != "retry" || id == popt(p, "id") {
                        state.link.as_ref().unwrap().fetch(id.clone());
                    }
                }
            }
        }
        let d = data.lock().unwrap();
        let mut list = BTreeMap::new();
        let mut revisions = None;
        for (id, c) in contacts {
            let online = d.peer(id);
            let v = online.unwrap_or(&Value::Null);
            let room = popt(v, "room")
                .parse::<EndpointId>()
                .ok()
                .map(|k| k.to_string());
            let pack = super::sync_pack::validated(&v["pack"]).ok();
            let installed = pack.as_ref().is_some_and(|p| {
                revisions
                    .get_or_insert_with(|| self.store.list())
                    .iter()
                    .any(|i| i["sync_revision"] == p["revision"])
            });
            let share_error = !popt(c, "share").is_empty()
                && d.outgoing.get(id).is_none_or(|v| v["pack"].is_null());
            let delivery = d.delivery.get(id).copied().unwrap_or("sending");
            list.insert(id,json!({"alias":c["alias"],"confirmed":c["confirmed"] == true || online.is_some(),
              "delivery":delivery, "online":online.is_some(),"name":safe_text(&v["name"],32),
              "avatar":checked_image(&v["avatar"], true), "frame":card(&v["name"],v)["frame"],"details":details(&v["details"]),
              "status":safe_text(&v["status"],80),"playing":safe_text(&v["playing"],80),"room":room,"pack":pack,
              "installed":installed,"share_error":share_error,"share":c["share"],"invited":state.invites.contains_key(id)}));
        }
        let mut requests: Vec<_> = d
            .requests
            .iter()
            .filter(|id| cfg["blocked"][id.as_str()] != true)
            .collect();
        requests.sort();
        Ok(
            json!({"enabled":true,"connected":connected,"code":me,"contacts":list,"requests":requests,"host":room["mode"]=="host"}),
        )
    }
    pub(super) fn remote_pack(&self, id: &str, rev: &str) -> ApiResult {
        let state = self.friends.lock().map_err(|_| "Friends unavailable")?;
        let link = state.link.as_ref().ok_or("ATL Friends offline")?;
        let d = link.data.lock().unwrap();
        let pack = super::sync_pack::validated(&d.peer(id).ok_or("Friend offline")?["pack"])?;
        if pack["revision"] != rev {
            return Err("Pack changed. Please review it again.".into());
        }
        Ok(pack)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn pending_request_survives_restart_and_only_acknowledgement_means_delivery() {
        let path = std::env::temp_dir().join(format!("atl-inbox-{}", rand::random::<u64>()));
        let id = SecretKey::from_bytes(&[3; 32]).public().to_string();
        let mut sender = Presence::default();
        sender.contacts.insert(id.clone());
        sender.received(id.clone(), None);
        assert_eq!(sender.delivery[&id], "unreachable");
        let mut receiver = Presence::restore(&path, &json!({}));
        sender.received(id.clone(), Some(receiver.reply(&id)));
        assert_eq!(sender.delivery[&id], "delivered");
        assert!(sender.peer(&id).is_none());
        let mut restarted = Presence::restore(&path, &json!({}));
        assert!(restarted.requests.contains(&id));
        assert_eq!(restarted.reply(&id), "queued");
        assert_eq!(restarted.requests.len(), 1);
        let mut blocked = Presence::restore(&path, &json!({"blocked":{(id.clone()):true}}));
        assert!(blocked.reply(&id).is_null());
        assert!(blocked.requests.is_empty());
        sender.received(id.clone(), Some(json!({"name":"ElyPlayer"})));
        assert_eq!(sender.peer(&id).unwrap()["name"], "ElyPlayer");
        assert!(
            Presence::restore(&path, &json!({"contacts":{(id.clone()):{}}}))
                .requests
                .is_empty()
        );
        std::fs::remove_file(path.join("friends-inbox.json")).unwrap();
        std::fs::remove_dir(path).unwrap();
    }
    #[test]
    fn ely_recipient_can_approve_pending_request_after_restart() {
        let dir = std::env::temp_dir().join(format!("atl-ely-friend-{}", rand::random::<u64>()));
        let peer = SecretKey::from_bytes(&[9; 32]).public().to_string();
        let cfg = json!({"enabled":true, "contacts":{}});
        crate::util::write_json(&dir.join("friends.json"), &cfg).unwrap();
        accounts::save(
            &dir,
            &[json!({"type":"ely","name":"ElyTester","uuid":"test"})],
        )
        .unwrap();
        assert_eq!(Presence::restore(&dir, &cfg).reply(&peer), "queued");
        let api = Api::new(dir.clone());
        // Keep this test local. Use a transport with no relay or discovery.
        let rt = tokio::runtime::Builder::new_multi_thread()
            .worker_threads(2)
            .enable_all()
            .build()
            .unwrap();
        let endpoint = rt.block_on(async {
            Endpoint::builder(presets::Minimal)
                .clear_ip_transports()
                .bind_addr("127.0.0.1:0")
                .unwrap()
                .bind()
                .await
                .unwrap()
        });
        let data = Arc::new(Mutex::new(Presence::restore(&dir, &cfg)));
        api.friends.lock().unwrap().link = Some(Link {
            rt,
            endpoint,
            data: data.clone(),
        });
        let requests = api.friends(&json!({})).unwrap();
        assert_eq!(requests["requests"][0], peer);
        let accepted = api
            .friends(&json!({"op":"add","id":peer,"alias":"Player"}))
            .unwrap();
        assert_eq!(accepted["requests"], json!([]));
        assert_eq!(accepted["contacts"][&peer]["confirmed"], true);
        assert_eq!(data.lock().unwrap().reply(&peer)["name"], "ElyTester");
        // A public card has a separate, much smaller allowlist than a friend reply.
        let local = api.store.save(&json!({"name":"Night Sky","mc_version":"1.21.1","loader":{"type":"fabric","version":"0.16.0"}})).unwrap();
        let key = format!("local:{}", local["id"].as_str().unwrap());
        api.player_call(
            "profile.save",
            &json!({"frame":"gold","favorite":key,"status":"hello","details":true}),
        )
        .unwrap();
        assert_eq!(public_profile(&dir), Value::Null);
        api.player_call(
            "profile.save",
            &json!({"frame":"gold","favorite":key,"status":"hello","details":true,"public":true}),
        )
        .unwrap();
        assert_eq!(
            public_profile(&dir),
            json!({"name":"ElyTester","status":"hello","frame":"gold"})
        );
        let shared = api
            .friends(&json!({"op":"share","id":peer,"key":key}))
            .unwrap();
        assert_eq!(shared["contacts"][&peer]["share"], key);
        let reply = data.lock().unwrap().reply(&peer);
        assert_eq!(reply["details"]["favorite"], "Night Sky");
        assert_eq!(reply["pack"]["name"], "Night Sky");
        let saved = api
            .player_call(
                "profile.visibility",
                &json!({"public":false,"details":false}),
            )
            .unwrap();
        assert_eq!(saved["profile"]["favorite"], key);
        assert_eq!(saved["profile"]["status"], "hello");
        assert!(public_profile(&dir).is_null());
        let reply = data.lock().unwrap().reply(&peer);
        assert!(reply["details"].is_null());
        assert_eq!(reply["pack"]["name"], "Night Sky");
        assert!(super::super::sync_pack::validated(&reply["pack"]).is_ok());
        api.friends(&json!({"op":"share","id":peer,"key":""}))
            .unwrap();
        assert!(data.lock().unwrap().reply(&peer)["pack"].is_null());
        api.player_call("profile.save", &json!({"public":false}))
            .unwrap();
        assert!(public_profile(&dir).is_null());
        let room_code = SecretKey::from_bytes(&[5; 32]).public().to_string();
        *api.room.lock().unwrap() = Some(crate::room::Active::test_host(room_code.clone()));
        let invite = json!({"op":"invite","id":peer});
        let sent = api.friends(&invite).unwrap();
        assert_eq!(sent["contacts"][&peer]["invited"], true);
        assert_eq!(data.lock().unwrap().reply(&peer)["room"], room_code);
        api.friends(&invite).unwrap();
        assert!(data.lock().unwrap().reply(&peer)["room"].is_null());
        api.friends(&invite).unwrap();
        api.room_leave();
        assert!(data.lock().unwrap().reply(&peer)["room"].is_null());
        api.friends(&json!({"op":"reset"})).unwrap();
        assert!(!dir.join("friends-inbox.json").exists());
        std::fs::remove_dir_all(dir).unwrap();
    }
    #[test]
    fn two_devices_only_share_after_approval() {
        let rt = tokio::runtime::Builder::new_multi_thread()
            .worker_threads(2)
            .enable_all()
            .build()
            .unwrap();
        rt.block_on(async {
            async fn local() -> Endpoint {
                Endpoint::builder(presets::Minimal)
                    .clear_ip_transports()
                    .bind_addr("127.0.0.1:0")
                    .unwrap()
                    .bind()
                    .await
                    .unwrap()
            }
            let host = local().await;
            let guest = local().await;
            let address = iroh::EndpointAddr::new(host.id()).with_ip_addr(host.bound_sockets()[0]);
            let dir =
                std::env::temp_dir().join(format!("atl-public-card-{}", rand::random::<u64>()));
            std::fs::create_dir_all(&dir).unwrap();
            accounts::save(
                &dir,
                &[json!({"name":"Mira","uuid":"abc","type":"ms","access_token":"secret"})],
            )
            .unwrap();
            let state = Arc::new(Mutex::new(Presence::restore(&dir, &json!({}))));
            let router = Router::builder(host.clone())
                .accept(PROTOCOL, Handler(state.clone(), host.clone()))
                .spawn();
            let id = guest.id().to_string();
            let lookup = || async {
                timeout(
                    Duration::from_secs(8),
                    Link::exchange(&guest, address.clone(), PROFILE_LOOKUP),
                )
                .await
                .unwrap()
                .unwrap()
            };
            assert!(lookup().await.is_null());
            crate::util::write_json(
                &dir.join("players/abc/profile.json"),
                &json!({"public":true,"status":"hello","favorite":"private","frame":"ice"}),
            )
            .unwrap();
            assert_eq!(
                lookup().await,
                json!({"name":"Mira","status":"hello","frame":"ice"})
            );
            assert!(state.lock().unwrap().requests.is_empty());
            state.lock().unwrap().blocked.insert(id.clone());
            assert!(lookup().await.is_null());
            state.lock().unwrap().blocked.clear();
            let read = || async {
                timeout(
                    Duration::from_secs(8),
                    Link::exchange(&guest, address.clone(), FRIEND_REQUEST),
                )
                .await
                .unwrap()
                .unwrap()
            };
            assert_eq!(read().await, json!("queued"));
            {
                let mut s = state.lock().unwrap();
                assert!(s.requests.remove(&id));
                s.contacts.insert(id.clone());
                s.outgoing.insert(
                    id.clone(),
                    json!({"status":"online","room":"invite","pack":{"name":"My pack"}}),
                );
            }
            assert_eq!(read().await["pack"]["name"], "My pack");
            let open_card = || async {
                timeout(
                    Duration::from_secs(8),
                    Link::exchange(&guest, address.clone(), FRIEND_CARD),
                )
                .await
                .unwrap()
                .unwrap()
            };
            assert!(open_card().await.is_null());
            let mut png = b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR".to_vec();
            png.extend(1200u32.to_be_bytes());
            png.extend(320u32.to_be_bytes());
            png.resize(40, 0);
            std::fs::write(dir.join("players/abc/banner.png"), &png).unwrap();
            let banner = png_value(&png, false);
            assert!(banner.is_string());
            assert!(checked_image(&banner, true).is_null());
            assert!(checked_image(&json!("https://example.org/photo"), false).is_null());
            png[16..20].copy_from_slice(&8u32.to_be_bytes());
            png[20..24].copy_from_slice(&8u32.to_be_bytes());
            let face = png_value(&png, true);
            {
                let mut s = state.lock().unwrap();
                s.confirmed.insert(id.clone());
                s.owner = "abc".into();
                s.avatar = face.clone();
                s.outgoing.get_mut(&id).unwrap()["details"] =
                    json!({"favorite":"Sky","seconds":300,"sessions":2});
            }
            assert!(open_card().await["banner"].is_null());
            let write =
                |v| crate::util::write_json(&dir.join("players/abc/profile.json"), &v).unwrap();
            write(json!({"share_banner":true,"details":true,"public":true}));
            let v = open_card().await;
            assert_eq!(v["avatar"], face);
            assert_eq!(v["banner"], banner);
            assert_eq!(v["details"]["favorite"], "Sky");
            assert!(v["room"].is_null() && v["pack"].is_null());
            assert!(read().await["banner"].is_null());
            assert_eq!(
                lookup().await,
                json!({"name":"Mira","frame":"violet","status":""})
            );
            write(json!({"share_banner":false,"details":false}));
            let v = open_card().await;
            assert!(v["banner"].is_null() && v["details"].is_null());
            state.lock().unwrap().contacts.remove(&id);
            assert!(open_card().await.is_null());
            assert_eq!(read().await, json!("queued"));
            router.shutdown().await.unwrap();
            guest.close().await;
            std::fs::remove_dir_all(&dir).unwrap();
        });
    }
}
