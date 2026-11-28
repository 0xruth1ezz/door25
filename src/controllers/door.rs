#![allow(clippy::missing_errors_doc)]
#![allow(clippy::unnecessary_struct_initialization)]
#![allow(clippy::unused_async)]
use loco_rs::prelude::*;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use std::{sync::OnceLock, time::Duration};

use crate::models::_entities::{
    door_confs::{ActiveModel, Column, Entity, Model},
    oct_confs, user_doors,
};

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Params {
    pub door_info: Option<serde_json::Value>,
}

impl Params {
    fn apply(&self, item: &mut ActiveModel) {
        item.door_info = Set(self.door_info.clone());
    }
}

pub(crate) const OCT_OPEN_URL: &str =
    "https://octlife.octlife.cn/consumer/mall-applets-management/entrance/openDor";
static HTTP_CLIENT: OnceLock<Client> = OnceLock::new();

pub(crate) fn http_client() -> &'static Client {
    HTTP_CLIENT.get_or_init(|| {
        Client::builder()
            .pool_idle_timeout(None)
            .tcp_keepalive(Duration::from_secs(30))
            .build()
            .expect("Failed to build HTTP client")
    })
}

const OCT_MAX_RETRIES: u32 = 3;

async fn call_octlife_open_door(
    openid: &str,
    token: &str,
    door_info: Option<serde_json::Value>,
) -> Result<serde_json::Value> {
    let payload = door_info.unwrap_or(serde_json::Value::Null);
    let mut last_err = None;

    for attempt in 1..=OCT_MAX_RETRIES {
        let resp = http_client()
            .post(OCT_OPEN_URL)
            .header("openid", openid)
            .header("token", token)
            .timeout(Duration::from_secs(5))
            .json(&payload)
            .send()
            .await;

        match resp {
            Ok(r) => {
                return r
                    .json::<serde_json::Value>()
                    .await
                    .map_err(|e| Error::BadRequest(format!("Failed to read response: {}", e)));
            }
            Err(e) => {
                tracing::warn!("OCT request attempt {attempt}/{OCT_MAX_RETRIES} failed: {e}");
                last_err = Some(e);
                if attempt < OCT_MAX_RETRIES {
                    tokio::time::sleep(Duration::from_millis(200 * u64::from(attempt))).await;
                }
            }
        }
    }

    Err(Error::BadRequest(format!(
        "Failed to send request after {OCT_MAX_RETRIES} attempts: {}",
        last_err.unwrap()
    )))
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct OpenDoorOutput {
    pub door: Model,
    pub response: serde_json::Value,
}

async fn load_item(ctx: &AppContext, uid: String) -> Result<Model> {
    let item = Entity::find()
        .filter(Column::Uid.eq(uid))
        .one(&ctx.db)
        .await?;
    item.ok_or_else(|| Error::NotFound)
}

pub async fn list_for_user(ctx: &AppContext, user_pid: &str) -> Result<Vec<Model>> {
    let door_links = user_doors::Entity::find()
        .filter(user_doors::Column::UserPid.eq(user_pid))
        .all(&ctx.db)
        .await?;
    if door_links.is_empty() {
        return Ok(Vec::new());
    }
    let door_uids: Vec<String> = door_links.into_iter().map(|link| link.door_uid).collect();
    let doors = Entity::find()
        .filter(Column::Uid.is_in(door_uids))
        .all(&ctx.db)
        .await?;
    Ok(doors)
}

pub async fn open_for_user(
    ctx: &AppContext,
    user_pid: &str,
    uid: String,
) -> Result<OpenDoorOutput> {
    let door_link = user_doors::Entity::find()
        .filter(
            user_doors::Column::UserPid
                .eq(user_pid)
                .and(user_doors::Column::DoorUid.eq(uid.clone())),
        )
        .one(&ctx.db)
        .await?;
    if door_link.is_none() {
        return Err(Error::NotFound);
    }
    let door = load_item(ctx, uid).await?;

    let oct_conf = oct_confs::Entity::find()
        .filter(
            oct_confs::Column::UserPid
                .eq(user_pid)
                .and(oct_confs::Column::Token.is_not_null()),
        )
        .one(&ctx.db)
        .await?;
    let Some(oct_conf) = oct_conf else {
        return Err(Error::BadRequest("OCT configuration not found".to_string()));
    };

    let openid = oct_conf
        .openid
        .as_deref()
        .ok_or_else(|| Error::BadRequest("OCT openid missing".to_string()))?;
    let token = oct_conf
        .token
        .as_deref()
        .ok_or_else(|| Error::BadRequest("OCT token missing".to_string()))?;
    let body = call_octlife_open_door(openid, token, door.door_info.clone()).await?;

    Ok(OpenDoorOutput {
        door,
        response: body,
    })
}

#[debug_handler]
pub async fn list(auth: auth::JWT, State(ctx): State<AppContext>) -> Result<Response> {
    let doors = list_for_user(&ctx, &auth.claims.pid).await?;
    format::json(doors)
}

#[debug_handler]
pub async fn add(
    auth: auth::JWT,
    State(ctx): State<AppContext>,
    Json(params): Json<Params>,
) -> Result<Response> {
    let mut item = ActiveModel {
        uid: Set(uuid::Uuid::new_v4().to_string()),
        ..Default::default()
    };
    params.apply(&mut item);
    let item = item.insert(&ctx.db).await?;
    let user_pid = auth.claims.pid.to_string();
    let link = user_doors::ActiveModel {
        user_pid: Set(user_pid),
        door_uid: Set(item.uid.to_string()),
        ..Default::default()
    };
    link.insert(&ctx.db).await?;
    format::json(item)
}

#[debug_handler]
pub async fn open(
    auth: auth::JWT,
    Path(uid): Path<String>,
    State(ctx): State<AppContext>,
) -> Result<Response> {
    let output = open_for_user(&ctx, &auth.claims.pid, uid).await?;
    format::json(output)
}

#[debug_handler]
pub async fn get_one(Path(uid): Path<String>, State(ctx): State<AppContext>) -> Result<Response> {
    format::json(load_item(&ctx, uid).await?)
}

pub fn routes() -> Routes {
    Routes::new()
        .prefix("api/doors/")
        .add("/", post(add))
        .add("/", get(list))
        .add("/open/{door_uid}", post(open))
        .add("{door_uid}", get(get_one))
}
