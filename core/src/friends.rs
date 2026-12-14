//! Device-to-device contacts. The transport authenticates the peer; the
//! payload cannot claim a different identity or ask for a file by path.
use super::*;
use iroh::{
    endpoint::{presets, Connection},
    protocol::{AcceptError, ProtocolHandler, Router},
    Endpoint, EndpointId, SecretKey,
};
use std::collections::{BTreeMap, HashSet};
use tokio::time::timeout;

const PROTOCOL: &[u8] = b"atl/friends/1";
const LIMIT: usize = 256 * 1024;
#[derive(Default, Debug)]
struct Presence {
    contacts: HashSet<String>,
    requests: HashSet<String>,
    blocked: HashSet<String>,
    outgoing: HashMap<String, Value>,
    peers: HashMap<String, (Instant, Value)>,
    busy: HashSet<String>,
}

impl Presence {
    fn reply(&mut self, id: &str) -> Value {
        if self.contacts.contains(id) {
            return self.outgoing.get(id).cloned().unwrap_or(Value::Null);
        }
        if self.requests.len() < 32 && !self.blocked.contains(id) {
            self.requests.insert(id.to_string());
        }
        Value::Null
    }
    fn peer(&self, id: &str) -> Option<&Value> {
        self.peers
            .get(id)
            .filter(|(at, _)| at.elapsed() < Duration::from_secs(55) && self.contacts.contains(id))
            .map(|(_, v)| v)
    }
}
#[derive(Clone, Debug)]
struct Handler(Arc<Mutex<Presence>>);
impl ProtocolHandler for Handler {
    async fn accept(&self, conn: Connection) -> Result<(), AcceptError> {
        let id = conn.remote_id().to_string();
        let _ = timeout(Duration::from_secs(8), async {
            let Ok((mut send, mut recv)) = conn.accept_bi().await else {
                return;
            };
            if recv.read_to_end(1).await.ok().as_deref() != Some(&[1][..]) {
                return;
            }
            let value = self.0.lock().unwrap().reply(&id);
            let bytes = value.to_string();
            if bytes.len() <= LIMIT && send.write_all(bytes.as_bytes()).await.is_ok() {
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
    fn open(key: SecretKey) -> Result<Self, String> {
        let data = Arc::new(Mutex::new(Presence::default()));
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
                .accept(PROTOCOL, Handler(data.clone()))
                .spawn();
            tokio::spawn(async move {
                let _keep = router;
                std::future::pending::<()>().await;
            });
            Ok::<_, String>(ep)
        })?;
        Ok(Self { endpoint, rt, data })
    }
    fn fetch(&self, id: String) {
        let Ok(peer) = id.parse::<EndpointId>() else {
            return;
        };
        if !self.data.lock().unwrap().busy.insert(id.clone()) {
            return;
        }
        let ep = self.endpoint.clone();
        let state = self.data.clone();
        self.rt.spawn(async move {
            let result = timeout(Duration::from_secs(12), async {
                let c = ep.connect(peer, PROTOCOL).await.ok()?;
                let (mut send, mut recv) = c.open_bi().await.ok()?;
                send.write_all(&[1]).await.ok()?;
                send.finish().ok()?;
                let bytes = recv.read_to_end(LIMIT).await.ok()?;
                serde_json::from_slice::<Value>(&bytes).ok()
            })
            .await;
            let mut s = state.lock().unwrap();
            s.busy.remove(&id);
            if let Ok(Some(v)) = result {
                if s.contacts.contains(&id) && v.is_object() {
                    s.peers.insert(id, (Instant::now(), v));
                } else {
                    s.peers.remove(&id);
                }
            }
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
impl Api {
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
            for f in [file, self.dir.join("friends.key")] {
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
            state.link = Some(Link::open(identity(&self.dir)?)?);
        }
        let link = state.link.as_ref().unwrap();
        let me = link.endpoint.id().to_string();
        let data = link.data.clone();
        let room = self
            .room
            .lock()
            .unwrap()
            .as_ref()
            .filter(|v| v.mode == "host")
            .map(|v| json!({"mode":"host","code":v.code}))
            .unwrap_or_default();
        let contacts = cfg["contacts"].as_object_mut().ok_or("Invalid contacts")?;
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
                    if contacts.len() >= 32 {
                        return Err("Maximum 32 contacts".into());
                    }
                    contacts.entry(id.clone()).or_insert(json!({}))["alias"] =
                        json!(safe_text(&p["alias"], 40));
                    data.lock().unwrap().requests.remove(&id);
                }
                "dismiss" | "remove" => {
                    contacts.remove(&id);
                    state.invites.remove(&id);
                    let mut d = data.lock().unwrap();
                    d.requests.remove(&id);
                    d.peers.remove(&id);
                    d.contacts.remove(&id);
                    d.outgoing.remove(&id);
                    cfg["blocked"][&id] = json!(true);
                }
                "invite" if contacts.contains_key(&id) && room["mode"] == "host" => {
                    if state
                        .invites
                        .get(&id)
                        .is_some_and(|v| room["code"] == v.as_str())
                    {
                        state.invites.remove(&id);
                    } else {
                        state.invites.insert(id, popt(&room, "code").to_owned());
                    }
                }
                "share" if contacts.contains_key(&id) => {
                    let key = popt(p, "key");
                    if !key.is_empty() {
                        self.local_ref(key)?;
                    }
                    contacts[&id]["share"] = json!(key);
                }
                _ => return Err("Open a room first".into()),
            }
            if op == "add" {
                if let Some(b) = cfg["blocked"].as_object_mut() {
                    b.remove(popt(p, "id").trim());
                }
            }
        }
        if !op.is_empty() {
            crate::util::write_json(&file, &cfg).map_err(|e| e.to_string())?;
        }
        let contacts = cfg["contacts"].as_object().unwrap();
        let now = Instant::now();
        if !op.is_empty()
            || state
                .last
                .is_none_or(|t| t.elapsed() >= Duration::from_secs(15))
        {
            state.last = Some(now);
            let acc = self.current_account().unwrap_or_default();
            let profile = self.profile_data();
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
                outgoing.insert(id.clone(),json!({"name":safe_text(&acc["name"],32),"status":profile["status"],"playing":playing,"room":state.invites.get(id),"pack":pack}));
            }
            state.packs.retain(|k, _| used.contains(k));
            {
                let mut d = data.lock().unwrap();
                d.contacts = contacts.keys().cloned().collect();
                d.blocked = cfg["blocked"]
                    .as_object()
                    .into_iter()
                    .flat_map(|m| m.keys().cloned())
                    .collect();
                d.outgoing = outgoing;
            }
            for id in contacts.keys() {
                state.link.as_ref().unwrap().fetch(id.clone());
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
            list.insert(id,json!({"alias":c["alias"],"online":online.is_some(),"name":safe_text(&v["name"],32),
              "status":safe_text(&v["status"],80),"playing":safe_text(&v["playing"],80),"room":room,"pack":pack,
              "installed":installed,"share_error":share_error,"share":c["share"],"invited":state.invites.contains_key(id)}));
        }
        let requests: Vec<_> = d
            .requests
            .iter()
            .filter(|id| cfg["blocked"][id.as_str()] != true)
            .collect();
        Ok(
            json!({"enabled":true,"code":me,"contacts":list,"requests":requests,"host":room["mode"]=="host"}),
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
            let state = Arc::new(Mutex::new(Presence::default()));
            let router = Router::builder(host.clone())
                .accept(PROTOCOL, Handler(state.clone()))
                .spawn();
            let id = guest.id().to_string();
            let read = || async {
                timeout(Duration::from_secs(8), async {
                    let conn = guest.connect(address.clone(), PROTOCOL).await.unwrap();
                    let (mut send, mut recv) = conn.open_bi().await.unwrap();
                    send.write_all(&[1]).await.unwrap();
                    send.finish().unwrap();
                    serde_json::from_slice::<Value>(&recv.read_to_end(LIMIT).await.unwrap())
                        .unwrap()
                })
                .await
                .unwrap()
            };
            assert_eq!(read().await, Value::Null);
            {
                let mut s = state.lock().unwrap();
                assert!(s.requests.contains(&id));
                s.contacts.insert(id.clone());
                s.outgoing.insert(
                    id.clone(),
                    json!({"status":"online","room":"invite","pack":{"name":"My pack"}}),
                );
            }
            assert_eq!(read().await["pack"]["name"], "My pack");
            state.lock().unwrap().contacts.remove(&id);
            assert!(read().await.is_null());
            router.shutdown().await.unwrap();
            guest.close().await;
        });
    }
}
