dev:
  cargo loco start

frontend-dev:
  cd frontend && bun run dev

frontend-build:
  cd frontend && bun run build

build:
  cd frontend && bun run build
  cargo build --release
