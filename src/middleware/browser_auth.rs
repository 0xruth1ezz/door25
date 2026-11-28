use axum::{
    extract::Request,
    http::{HeaderMap, StatusCode},
    middleware::Next,
    response::{IntoResponse, Redirect, Response},
};
use loco_rs::{auth::jwt::JWT, prelude::*};

#[derive(Clone, Debug)]
pub struct AuthenticatedPid(pub String);

fn login_redirect_target(request: &Request) -> String {
    let path_and_query = request
        .uri()
        .path_and_query()
        .map(|pq| pq.as_str())
        .unwrap_or("/");
    if path_and_query == "/" || path_and_query.starts_with("/login") {
        return "/login".to_string();
    }
    let mut encoded = String::with_capacity(path_and_query.len());
    for byte in path_and_query.bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                encoded.push(byte as char);
            }
            _ => {
                use std::fmt::Write;
                let _ = write!(encoded, "%{byte:02X}");
            }
        }
    }
    format!("/login?next={encoded}")
}

/// Extracts and validates the JWT `token` cookie, returning the user `pid` if valid.
pub fn extract_authenticated_pid(
    ctx: &AppContext,
    headers: &HeaderMap,
) -> std::result::Result<Option<String>, StatusCode> {
    let token = headers
        .get("cookie")
        .and_then(|cookie_header| cookie_header.to_str().ok())
        .and_then(|cookies| {
            cookies
                .split(';')
                .map(str::trim)
                .find_map(|s| s.strip_prefix("token="))
        });

    let Some(token) = token.filter(|t| !t.is_empty()) else {
        return Ok(None);
    };

    let jwt_config = ctx.config.get_jwt_config().map_err(|e| {
        tracing::error!("Failed to get JWT config: {}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    match JWT::new(&jwt_config.secret).validate(token) {
        Ok(claims) if !claims.claims.pid.is_empty() => Ok(Some(claims.claims.pid)),
        Ok(_) => Ok(None),
        Err(e) => {
            tracing::debug!("Invalid token cookie: {}", e);
            Ok(None)
        }
    }
}

/// Middleware that checks for a valid JWT token in cookies.
/// If the token is missing or invalid, redirects to the login page.
/// Validated user `pid` is stored in request extensions so handlers avoid re-verifying the JWT.
pub async fn browser_auth_middleware(
    State(ctx): State<AppContext>,
    mut request: Request,
    next: Next,
) -> Response {
    let redirect_to = login_redirect_target(&request);

    match extract_authenticated_pid(&ctx, request.headers()) {
        Ok(Some(pid)) => {
            request.extensions_mut().insert(AuthenticatedPid(pid));
            next.run(request).await
        }
        Ok(None) => {
            tracing::debug!(
                "Unauthenticated browser request, redirecting to {}",
                redirect_to
            );
            Redirect::to(&redirect_to).into_response()
        }
        Err(status) => status.into_response(),
    }
}
