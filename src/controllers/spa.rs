use axum::{
    http::{header, HeaderValue, StatusCode},
    middleware,
    response::{Html, IntoResponse, Response},
};
use loco_rs::prelude::*;

use crate::middleware::browser_auth_middleware;

const SPA_INDEX_PATH: &str = "assets/static/app/index.html";

#[debug_handler]
pub async fn serve_spa() -> Response {
    match tokio::fs::read_to_string(SPA_INDEX_PATH).await {
        Ok(html) => {
            let mut response = Html(html).into_response();
            response
                .headers_mut()
                .insert(header::CACHE_CONTROL, HeaderValue::from_static("no-cache"));
            response
        }
        Err(err) => {
            tracing::error!(error = %err, path = SPA_INDEX_PATH, "failed to read SPA index.html");
            (
                StatusCode::SERVICE_UNAVAILABLE,
                "Frontend bundle not built. Run `cd frontend && bun run build`.",
            )
                .into_response()
        }
    }
}

pub fn protected_routes(ctx: &AppContext) -> Routes {
    Routes::new()
        .add("/", get(serve_spa))
        .add("/doors", get(serve_spa))
        .add("/door/{door_uid}/open", get(serve_spa))
        .layer(middleware::from_fn_with_state(
            ctx.clone(),
            browser_auth_middleware,
        ))
}
