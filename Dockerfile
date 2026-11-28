FROM oven/bun:1-slim AS frontend-builder

WORKDIR /usr/src/frontend
COPY frontend/package.json frontend/bun.lock ./
RUN bun install --frozen-lockfile
COPY frontend/ ./
RUN bun run build

FROM rust:1-slim AS builder

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        build-essential \
        pkg-config \
        libsqlite3-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /usr/src/

COPY Cargo.toml Cargo.lock ./
COPY migration/Cargo.toml migration/Cargo.toml
COPY src src
COPY migration migration
COPY examples examples

RUN cargo build --release

FROM debian:trixie-slim

WORKDIR /usr/app

COPY assets assets
COPY --from=frontend-builder /usr/src/assets/static/app assets/static/app
COPY config config
COPY --from=builder /usr/src/target/release/door25-cli door25-cli

ENTRYPOINT ["/usr/app/door25-cli"]
