use std::fmt::Write as _;
use std::sync::OnceLock;

use axum::{
    extract::Query,
    http::{header, HeaderMap, HeaderValue, StatusCode},
    middleware,
    response::{Html, IntoResponse, Redirect, Response},
    Extension,
};
use chrono::Utc;
use loco_rs::prelude::*;
use serde::{Deserialize, Serialize};

use crate::{
    controllers::door::{list_for_user, open_for_user, OpenDoorOutput},
    middleware::browser_auth::{
        browser_auth_middleware, extract_authenticated_pid, AuthenticatedPid,
    },
    models::_entities::{door_confs, users},
    views::auth::CurrentResponse,
};

const SPA_INDEX_PATH: &str = "assets/static/app/index.html";
static INDEX_TEMPLATE_CACHE: OnceLock<String> = OnceLock::new();

#[derive(Deserialize)]
pub struct LoginQuery {
    pub next: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ServerBootstrapData {
    page: &'static str,
    user: Option<CurrentResponse>,
    generated_at: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    next: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    doors: Option<Vec<door_confs::Model>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    open: Option<OpenPageBootstrap>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct OpenPageBootstrap {
    uid: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    result: Option<OpenDoorOutput>,
    #[serde(skip_serializing_if = "Option::is_none")]
    error: Option<String>,
}

fn safe_next_path(raw: Option<&str>) -> String {
    match raw {
        Some(path)
            if path.starts_with('/') && !path.starts_with("//") && !path.starts_with("/login") =>
        {
            path.to_string()
        }
        _ => "/doors".to_string(),
    }
}

fn now_timestamp() -> String {
    Utc::now().format("%Y-%m-%d %H:%M:%S UTC").to_string()
}

async fn load_index_template() -> std::result::Result<String, std::io::Error> {
    if !cfg!(debug_assertions) {
        if let Some(cached) = INDEX_TEMPLATE_CACHE.get() {
            return Ok(cached.clone());
        }
        let html = tokio::fs::read_to_string(SPA_INDEX_PATH).await?;
        let _ = INDEX_TEMPLATE_CACHE.set(html.clone());
        return Ok(html);
    }
    tokio::fs::read_to_string(SPA_INDEX_PATH).await
}

fn escape_html(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for ch in input.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            _ => out.push(ch),
        }
    }
    out
}

fn escape_json_for_script(json: &str) -> String {
    let mut out = String::with_capacity(json.len() + 16);
    for ch in json.chars() {
        match ch {
            '<' => out.push_str("\\u003c"),
            '>' => out.push_str("\\u003e"),
            '&' => out.push_str("\\u0026"),
            '\u{2028}' => out.push_str("\\u2028"),
            '\u{2029}' => out.push_str("\\u2029"),
            _ => out.push(ch),
        }
    }
    out
}

fn infer_door_label(door_info: Option<&serde_json::Value>) -> Option<&str> {
    let obj = door_info?.as_object()?;
    const KEYS: &[&str] = &[
        "doorName",
        "door_name",
        "name",
        "title",
        "label",
        "deviceName",
        "device_name",
        "communityName",
    ];
    for key in KEYS {
        if let Some(val) = obj.get(*key).and_then(serde_json::Value::as_str) {
            let trimmed = val.trim();
            if !trimmed.is_empty() {
                return Some(trimmed);
            }
        }
    }
    None
}

fn render_shell_html(
    user: Option<&CurrentResponse>,
    show_nav: bool,
    timestamp: &str,
    main_html: &str,
) -> String {
    let home_href = if user.is_some() { "/doors" } else { "/login" };
    let mut html = String::with_capacity(main_html.len() + 1024);
    let _ = write!(
        html,
        r##"<div class="app-shell"><a class="skip" href="#main">Skip to content</a><header class="topbar"><div class="container topbar__inner"><a class="brand" href="{home_href}" aria-label="Door25 home"><img class="brand__logo" src="/static/logo.svg" alt="" width="28" height="28" /><span class="brand__name">Door25</span></a><div class="topbar__controls">"##
    );
    if show_nav && user.is_some() {
        html.push_str(
            r#"<nav class="topbar__nav" aria-label="Primary"><a class="topbar__link" href="/doors">Doors</a></nav>"#,
        );
    }
    if let Some(u) = user {
        let email = escape_html(&u.email);
        let _ = write!(
            html,
            r#"<div class="topbar__user"><span class="topbar__email">{email}</span></div>"#
        );
    }
    let ts = escape_html(timestamp);
    let _ = write!(
        html,
        r#"</div></div></header><main id="main" class="app-main container">{main_html}</main><footer class="app-footer"><div class="container app-footer__inner"><div class="app-footer__meta"><span class="app-footer__label">Synced</span><time class="measured app-footer__time">{ts}</time></div></div></footer></div>"#
    );
    html
}

fn render_login_ssr_main() -> &'static str {
    r#"<section class="auth-layout" aria-labelledby="login-heading"><div class="auth-head"><h1 id="login-heading">Log In</h1><p class="lead auth-head__lead">Sign in with your account to access your assigned doors.</p></div><div class="panel"><form class="auth-form" action="/login" method="post"><div class="field"><label class="field__label" for="ssr-email">Email</label><input class="field__input" id="ssr-email" name="email" type="email" autocomplete="email" required /></div><div class="field"><label class="field__label" for="ssr-password">Password</label><input class="field__input" id="ssr-password" name="password" type="password" autocomplete="current-password" required /></div><div class="auth-form__actions"><button class="btn btn--primary" type="submit">Login</button></div></form></div></section>"#
}

fn render_doors_ssr_main(doors: &[door_confs::Model]) -> String {
    let mut out = String::with_capacity(512 + doors.len() * 384);
    let count = doors.len();
    let _ = write!(
        out,
        r#"<section aria-labelledby="doors-heading"><div class="page-head"><div class="page-head__group"><h1 id="doors-heading">My Doors</h1><p class="page-head__sub">Select a door to dispatch an open request.</p></div><div class="page-head__actions"><span class="page-head__count"><span class="measured">{count}</span> assigned</span></div></div>"#
    );
    if doors.is_empty() {
        out.push_str(r#"<div class="panel empty-state"><h2>No doors assigned</h2><p>No door configurations are linked to this account yet. Ask an administrator to assign access.</p></div>"#);
    } else {
        out.push_str(r#"<div class="panel"><table class="door-table"><thead><tr><th scope="col">UID</th><th scope="col">Door Info</th><th scope="col">Actions</th></tr></thead><tbody>"#);
        for door in doors {
            let uid_escaped = escape_html(&door.uid);
            let payload_json = serde_json::to_string_pretty(&door.door_info)
                .unwrap_or_else(|_| "null".to_string());
            let payload_escaped = escape_html(&payload_json);
            out.push_str(
                r#"<tr><td class="door-table__uid" data-label="UID"><div class="door-uid-stack">"#,
            );
            if let Some(label) = infer_door_label(door.door_info.as_ref()) {
                let _ = write!(
                    out,
                    r#"<span class="door-name">{}</span>"#,
                    escape_html(label)
                );
            }
            let _ = write!(
                out,
                r#"<code class="measured door-uid">{uid_escaped}</code></div></td><td class="door-table__info" data-label="Door Info"><pre class="payload">{payload_escaped}</pre></td><td class="door-table__action" data-label="Actions"><a class="btn btn--row" href="/door/{uid_escaped}/open" aria-label="Open door {uid_escaped}">Open</a></td></tr>"#
            );
        }
        out.push_str("</tbody></table></div>");
    }
    out.push_str("</section>");
    out
}

fn render_open_ssr_main(open: &OpenPageBootstrap) -> String {
    let uid_escaped = escape_html(&open.uid);
    let mut out = String::with_capacity(1024);
    let chip = if open.error.is_some() {
        r#"<span class="status-chip status-chip--error">Failed</span>"#
    } else {
        r#"<span class="status-chip status-chip--ok">Dispatched</span>"#
    };
    let _ = write!(
        out,
        r#"<section aria-labelledby="open-heading"><div class="page-head"><div class="page-head__group"><h1 id="open-heading">Opening Door</h1><p class="measured page-head__id">{uid_escaped}</p></div><div class="page-head__actions">{chip}<a class="btn btn--secondary" href="/doors">Back to doors</a></div></div>"#
    );
    if let Some(err) = &open.error {
        let _ = write!(
            out,
            r#"<div class="panel empty-state" role="alert"><h2>Could not open door</h2><p>{}</p><div class="empty-state__actions"><a class="btn btn--primary" href="/door/{uid_escaped}/open">Retry dispatch</a><a class="btn btn--secondary" href="/doors">Back to doors</a></div></div>"#,
            escape_html(err)
        );
    } else if let Some(record) = &open.result {
        let door_json =
            serde_json::to_string_pretty(&record.door).unwrap_or_else(|_| "null".to_string());
        let resp_json =
            serde_json::to_string_pretty(&record.response).unwrap_or_else(|_| "null".to_string());
        let _ = write!(
            out,
            r#"<div class="panels dispatch-grid"><section class="dispatch-pane" aria-labelledby="door-payload-heading"><header class="dispatch-pane__head"><h2 id="door-payload-heading">Door</h2></header><pre class="payload">{}</pre></section><section class="dispatch-pane" aria-labelledby="response-payload-heading"><header class="dispatch-pane__head"><h2 id="response-payload-heading">Response</h2></header><pre class="payload">{}</pre></section></div>"#,
            escape_html(&door_json),
            escape_html(&resp_json)
        );
    }
    out.push_str("</section>");
    out
}

async fn render_ssr_response(
    status: StatusCode,
    title: &str,
    ssr_html: &str,
    data: &ServerBootstrapData,
) -> Response {
    let template = match load_index_template().await {
        Ok(t) => t,
        Err(err) => {
            tracing::error!(error = %err, path = SPA_INDEX_PATH, "failed to read SPA index.html");
            return (
                StatusCode::SERVICE_UNAVAILABLE,
                "Frontend bundle not built. Run `cd frontend && bun run build`.",
            )
                .into_response();
        }
    };

    let raw_json = serde_json::to_string(data).unwrap_or_else(|_| "{}".to_string());
    let safe_json = escape_json_for_script(&raw_json);

    let title_tag = format!("<title>{}</title>", escape_html(title));
    let app_payload = format!(
        r#"<div id="app">{ssr_html}</div><script id="__door25_data__" type="application/json">{safe_json}</script>"#
    );

    let html = template
        .replacen("<title>Door25</title>", &title_tag, 1)
        .replacen(r#"<div id="app"></div>"#, &app_payload, 1);

    let mut response = (status, Html(html)).into_response();
    response.headers_mut().insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static("no-store, no-cache, must-revalidate"),
    );
    response
}

async fn load_current_user(ctx: &AppContext, pid: &str) -> Option<CurrentResponse> {
    users::Model::find_by_pid(&ctx.db, pid)
        .await
        .ok()
        .map(|u| CurrentResponse::new(&u))
}

#[debug_handler]
pub async fn render_login_page(
    State(ctx): State<AppContext>,
    headers: HeaderMap,
    Query(query): Query<LoginQuery>,
) -> Response {
    let next = safe_next_path(query.next.as_deref());
    if let Ok(Some(pid)) = extract_authenticated_pid(&ctx, &headers) {
        if users::Model::find_by_pid(&ctx.db, &pid).await.is_ok() {
            return Redirect::to(&next).into_response();
        }
    }

    let ts = now_timestamp();
    let ssr_html = render_shell_html(None, false, &ts, render_login_ssr_main());
    let data = ServerBootstrapData {
        page: "login",
        user: None,
        generated_at: ts,
        next: query.next,
        doors: None,
        open: None,
    };
    render_ssr_response(StatusCode::OK, "Log In - Door25", &ssr_html, &data).await
}

#[debug_handler]
pub async fn render_home_redirect() -> Response {
    Redirect::to("/doors").into_response()
}

#[debug_handler]
pub async fn render_doors_page(
    State(ctx): State<AppContext>,
    Extension(AuthenticatedPid(pid)): Extension<AuthenticatedPid>,
) -> Response {
    let Some(user) = load_current_user(&ctx, &pid).await else {
        return Redirect::to("/login").into_response();
    };

    let doors = match list_for_user(&ctx, &pid).await {
        Ok(list) => list,
        Err(err) => {
            tracing::error!(error = %err, pid = %pid, "failed to load doors for SSR");
            Vec::new()
        }
    };

    let ts = now_timestamp();
    let main_html = render_doors_ssr_main(&doors);
    let ssr_html = render_shell_html(Some(&user), true, &ts, &main_html);
    let data = ServerBootstrapData {
        page: "doors",
        user: Some(user),
        generated_at: ts,
        next: None,
        doors: Some(doors),
        open: None,
    };
    render_ssr_response(StatusCode::OK, "My Doors - Door25", &ssr_html, &data).await
}

#[debug_handler]
pub async fn render_open_door_page(
    State(ctx): State<AppContext>,
    Extension(AuthenticatedPid(pid)): Extension<AuthenticatedPid>,
    Path(door_uid): Path<String>,
) -> Response {
    let Some(user) = load_current_user(&ctx, &pid).await else {
        return Redirect::to("/login").into_response();
    };

    let (status, open) = match open_for_user(&ctx, &pid, door_uid.clone()).await {
        Ok(output) => (
            StatusCode::OK,
            OpenPageBootstrap {
                uid: door_uid,
                result: Some(output),
                error: None,
            },
        ),
        Err(Error::NotFound) => (
            StatusCode::NOT_FOUND,
            OpenPageBootstrap {
                uid: door_uid,
                result: None,
                error: Some("Door not found or not assigned to your account.".to_string()),
            },
        ),
        Err(Error::BadRequest(msg)) => (
            StatusCode::OK,
            OpenPageBootstrap {
                uid: door_uid,
                result: None,
                error: Some(msg),
            },
        ),
        Err(err) => {
            tracing::error!(error = %err, pid = %pid, door_uid = %door_uid, "failed to open door during SSR");
            (
                StatusCode::OK,
                OpenPageBootstrap {
                    uid: door_uid,
                    result: None,
                    error: Some(err.to_string()),
                },
            )
        }
    };

    let ts = now_timestamp();
    let main_html = render_open_ssr_main(&open);
    let ssr_html = render_shell_html(Some(&user), true, &ts, &main_html);
    let data = ServerBootstrapData {
        page: "open",
        user: Some(user),
        generated_at: ts,
        next: None,
        doors: None,
        open: Some(open),
    };
    render_ssr_response(status, "Open Door - Door25", &ssr_html, &data).await
}

pub fn protected_routes(ctx: &AppContext) -> Routes {
    Routes::new()
        .add("/", get(render_home_redirect))
        .add("/doors", get(render_doors_page))
        .add("/door/{door_uid}/open", get(render_open_door_page))
        .layer(middleware::from_fn_with_state(
            ctx.clone(),
            browser_auth_middleware,
        ))
}
