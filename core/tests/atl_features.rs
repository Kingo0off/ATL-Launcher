use friendlauncher_core::{
    accounts,
    api::{Api, Out},
};
use serde_json::json;
use std::fs;

#[test]
fn profile_cover_and_local_crash_diagnosis() {
    let root = std::env::temp_dir().join(format!("atl-app-{:016x}", rand::random::<u64>()));
    fs::create_dir_all(&root).unwrap();
    let api = Api::new(root.clone());
    let pack = api
        .call(
            "instances.create",
            &json!({"name":"A","mc_version":"1.21.1"}),
        )
        .unwrap()["instance"]
        .clone();
    let arg = json!({"key":pack["key"]});
    assert_eq!(api.call("friends", &json!({})).unwrap()["enabled"], false);
    assert!(!root.join("friends.key").exists());
    assert!(api.call("doctor.start", &arg).is_err());
    let game = api.store.game_dir(pack["id"].as_str().unwrap());
    fs::create_dir_all(game.join("logs")).unwrap();
    fs::write(
        game.join("logs/latest.log"),
        "java.lang.OutOfMemoryError: Java heap space",
    )
    .unwrap();
    fs::create_dir_all(game.join("mods")).unwrap();
    fs::write(game.join("mods/bad.jar"), "bad").unwrap();
    let d = api.call("doctor", &arg).unwrap();
    assert_eq!(d["codes"], json!(["ram"]));
    assert_eq!(d["issues"][0]["code"], "broken");
    let file = root.join("upload.tmp");
    fs::write(&file, b"bad").unwrap();
    assert!(api.upload("cover", &arg, &file).is_err());
    fs::write(&file, b"GIF89atest").unwrap();
    api.upload("cover", &arg, &file).unwrap();
    assert!(matches!(
        api.call_out("cover", &arg).unwrap(),
        Out::Image(_, "image/gif")
    ));
    api.call("cover.clear", &arg).unwrap();
    assert!(matches!(api.call_out("cover", &arg).unwrap(), Out::Missing));
    accounts::save(
        &root,
        &[
            json!({"uuid":"a","type":"ms"}),
            json!({"uuid":"b","type":"ms"}),
        ],
    )
    .unwrap();
    api.call("accounts.select", &json!({"uuid":"a"})).unwrap();
    api.call(
        "profile.save",
        &json!({"status":"Playing","favorite":pack["key"],"frame":"mint"}),
    )
    .unwrap();
    assert_eq!(
        api.call("profile", &json!({})).unwrap()["profile"]["status"],
        "Playing"
    );
    api.call("accounts.select", &json!({"uuid":"b"})).unwrap();
    assert_eq!(
        api.call("profile", &json!({})).unwrap()["profile"]["status"],
        ""
    );
    fs::remove_dir_all(root).unwrap();
}
