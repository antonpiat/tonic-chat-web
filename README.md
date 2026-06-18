# Tonic Chat

Rust real-time chat server using tonic gRPC, with a Next.js web client.

## Project layout

```
proto/          # gRPC protobuf definitions
server/         # Rust gRPC server
client/         # Next.js web frontend (pnpm) with gRPC backend proxy
```

## Architecture

Browsers cannot speak native gRPC, so the Next.js server acts as a **BFF proxy**:

```
Browser ──HTTP/SSE──► Next.js API routes ──gRPC──► Rust tonic server
```

- `GET /api/stream` — SSE stream proxied from `ConnectToServer`
- `POST /api/message` — unary call proxied to `SendMessage`

This keeps the Rust server as pure gRPC (no WebSocket bridge, no CLI client).

### gRPC-Web vs BFF proxy

| Approach | Browser talks to | Server needs |
|----------|------------------|--------------|
| **gRPC-Web** | gRPC-Web gateway directly | `tonic-web`, Envoy, or similar |
| **BFF proxy** (this project) | Next.js HTTP/SSE | Only native gRPC on Rust |
| **Connect** | Connect protocol | Connect-compatible server |

For a Next.js app, a **backend proxy** is a common and practical choice: the browser uses normal HTTP, and gRPC stays on the server side.

## Prerequisites

- Rust toolchain (`rustup`)
- Node.js 20+ and pnpm

## Install

```bash
# Rust server
cd server && cargo build

# Web client
cd client && pnpm install
```

## Run

**Terminal 1 — gRPC server** (`127.0.0.1:50051`):

```bash
cd server
cargo run --bin server
```

**Terminal 2 — Next.js client** (`http://localhost:3000`):

```bash
cd client
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000), enter a username, and chat.

## Configuration

| Setting | Default | Location |
|---------|---------|----------|
| gRPC listen address | `127.0.0.1:50051` | `cargo run --bin server <port>` |
| Upstream gRPC URL | `127.0.0.1:50051` | `client/.env.local` → `GRPC_SERVER_URL` |

## Proto

See [`proto/chat.proto`](proto/chat.proto):

- `ConnectToServer(ConnectionRequest) returns (stream Message)`
- `SendMessage(Message) returns (Empty)`
- `Leave(LeaveRequest) returns (Empty)`
