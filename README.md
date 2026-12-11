# Sezzle Calculator

Full-stack calculator built with a Go REST microservice and a React + TypeScript frontend. All arithmetic runs on the backend; the frontend handles input, keyboard shortcuts, state transitions, history recall, and error display.

![Sezzle Calculator](docs/preview.png)

## Prerequisites

- **Local development:** Go 1.27+, Node.js 22+, `pnpm` 11+
- **Containerized run:** Docker + Docker Compose

## Quick Start

### Option 1: Docker Compose (recommended)

```bash
docker compose up --build
```

- Frontend (via nginx reverse proxy): http://localhost:3000
- Backend API: http://localhost:8080
- Liveness check: http://localhost:3000/healthz

### Option 2: Run locally

Start the Go backend (defaults to `:8080`, allowing CORS from `http://localhost:5173`):

```bash
cd backend
go run ./cmd/server
```

In a second terminal, start the React dev server (proxies `/api` and `/healthz` to `:8080`):

```bash
cd frontend
pnpm install
pnpm dev
```

Open http://localhost:5173.

A root `Makefile` also wraps the common targets (`make backend-dev`, `make frontend-dev`, `make backend-cover`, `make frontend-cover`, `make docker-up`).

### Backend Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `8080` | HTTP listen port (`1` to `65535`) |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173` | Comma-separated allowed `Origin` list |
| `LOG_LEVEL` | `info` | `slog` level (`debug`, `info`, `warn`, `error`) |

## REST API Usage

Full OpenAPI 3.1 contract: [docs/openapi.yaml](docs/openapi.yaml).

All `POST` endpoints require `Content-Type: application/json`. Numeric inputs accept JSON strings (`"0.1"`, recommended) or JSON numbers (`0.1`) and are parsed directly from raw JSON bytes without passing through `float64`. Results are always returned as exact decimal strings.

### Health check

```bash
curl -s http://localhost:8080/healthz
# {"status":"ok"}
```

### Operations

```bash
# Addition (exact decimal math)
curl -s -X POST http://localhost:8080/api/v1/operations/add \
  -H "Content-Type: application/json" \
  -d '{"a":"0.1","b":"0.2"}'
# {"operation":"add","result":"0.3"}

# Subtraction
curl -s -X POST http://localhost:8080/api/v1/operations/subtract \
  -H "Content-Type: application/json" \
  -d '{"a":"10","b":"3"}'
# {"operation":"subtract","result":"7"}

# Multiplication
curl -s -X POST http://localhost:8080/api/v1/operations/multiply \
  -H "Content-Type: application/json" \
  -d '{"a":"4","b":"2.5"}'
# {"operation":"multiply","result":"10"}

# Division
curl -s -X POST http://localhost:8080/api/v1/operations/divide \
  -H "Content-Type: application/json" \
  -d '{"dividend":"10","divisor":"4"}'
# {"operation":"divide","result":"2.5"}

# Exponentiation
curl -s -X POST http://localhost:8080/api/v1/operations/power \
  -H "Content-Type: application/json" \
  -d '{"base":"2","exponent":"8"}'
# {"operation":"power","result":"256"}

# Square root
curl -s -X POST http://localhost:8080/api/v1/operations/sqrt \
  -H "Content-Type: application/json" \
  -d '{"value":"9"}'
# {"operation":"sqrt","result":"3"}

# Percentage (percent% of value)
curl -s -X POST http://localhost:8080/api/v1/operations/percentage \
  -H "Content-Type: application/json" \
  -d '{"value":"200","percent":"15"}'
# {"operation":"percentage","result":"30"}
```

### Error Format (RFC 9457)

Errors return `application/problem+json` with a stable `code` and `request_id`:

```bash
curl -s -X POST http://localhost:8080/api/v1/operations/divide \
  -H "Content-Type: application/json" \
  -d '{"dividend":"10","divisor":"0"}'
```

```json
{
  "type": "urn:sezzle-calc:error:division-by-zero",
  "title": "Division by zero",
  "status": 422,
  "detail": "cannot divide by zero",
  "code": "DIVISION_BY_ZERO",
  "request_id": "req_01ab23cd45ef6789"
}
```

Status mapping: `415` (`UNSUPPORTED_MEDIA_TYPE`), `413` (`PAYLOAD_TOO_LARGE` > 16 KB), `400` (`INVALID_JSON`, `INVALID_INPUT`), `422` (`DIVISION_BY_ZERO`, `NEGATIVE_SQRT`, `INVALID_OPERATION`, `OVERFLOW`), `500` (`INTERNAL_ERROR`).

## Tests and Coverage

### Backend (Go)

```bash
cd backend
go vet ./...
go test -race -coverprofile=coverage.out ./...
go tool cover -func=coverage.out
```

Measured statement coverage:

| Package | Coverage |
| --- | --- |
| `internal/config` | 100.0% |
| `internal/calculator` | 90.6% |
| `internal/httpapi` | 88.2% |

### Frontend (React + TypeScript)

```bash
cd frontend
pnpm typecheck
pnpm lint
pnpm test -- --coverage
pnpm build
```

Measured coverage across 19 tests (Vitest + React Testing Library):

| Scope | Statements | Lines | Functions |
| --- | --- | --- | --- |
| All files (`src/`) | 81.11% | 83.00% | 88.37% |
| `src/api/calculator.ts` | 90.56% | 94.00% | 100.0% |
| `src/calculator/machine.ts` | 81.08% | 81.08% | 100.0% |
| `src/calculator/components/` | 86.08% | 87.50% | 83.67% |

GitHub Actions (`.github/workflows/ci.yml`) runs path-filtered jobs on every pull request: `Backend (Go)` (`vet`, `build`, `test -race`), `Frontend (React)` (`typecheck`, `lint`, `test --coverage`, `build`), and `Docker Build` (builds Compose images and runs live `curl` smoke tests through nginx).

## Project Structure

```text
sezzle-calculator/
├── .github/workflows/ci.yml
├── docs/openapi.yaml
├── backend/
│   ├── cmd/server/main.go        # config, server timeouts, graceful shutdown, -healthcheck
│   ├── internal/config/          # injectable env configuration
│   ├── internal/calculator/      # pure domain math and sentinel errors
│   ├── internal/httpapi/         # generic op handler, decimal parser, middleware, Problem Details
│   └── Dockerfile
├── frontend/
│   ├── src/api/                  # typed fetch client, RequestGate (AbortController), ApiError
│   ├── src/calculator/           # pure state machine, hooks, hardware UI components
│   ├── src/styles/               # Graphite/Titanium design tokens and responsive CSS
│   ├── nginx.conf
│   └── Dockerfile
├── docker-compose.yml
└── Makefile
```

## Design Decisions and Assumptions

- **Typed per-operation endpoints behind a single generic handler:** Instead of a single endpoint with nullable operand fields (`a`/`b`), each operation exposes its own strict request schema (`dividend`/`divisor`, `base`/`exponent`, `value`/`percent`, `value`) while sharing one generic `handleOp[Req validatable]` handler in Go. Adding a new operation does not alter existing contracts or duplicate transport code.
- **Exact decimal arithmetic (`shopspring/decimal`):** Standard IEEE 754 floats turn `0.1 + 0.2` into `0.30000000000000004`. Inputs are parsed from raw JSON bytes directly into `decimal.Decimal` (capped at 32 characters) and results are returned as strings. Division rounds to 16 decimal places (`half-away-from-zero`) with trailing zeros trimmed; `Sqrt` refines a float seed with Newton-Raphson in decimal arithmetic; `Power` guards exponent bounds (`|exponent| <= 1000`), result magnitude (`<= 100` digits), `0^-n` (`DIVISION_BY_ZERO`), and negative bases with fractional exponents (`INVALID_OPERATION`).
- **HTTP robustness on stdlib `net/http`:** Go 1.22+ method routing removes the need for a third-party router. Responses marshal to `[]byte` before `WriteHeader` so serialization errors never emit truncated `200` responses. The middleware stack adds `X-Request-Id`, panic recovery, structured `slog` logging, `MaxBytesReader` (16 KB), strict JSON decoding (`DisallowUnknownFields` + trailing token check), and CORS with `OPTIONS` preflight (`204`) and `Vary: Origin`.
- **Distroless container healthcheck:** `backend/Dockerfile` ends on `gcr.io/distroless/static-debian12:nonroot` (no shell, no `curl`). The server binary accepts `-healthcheck` to probe `/healthz` directly so Docker Compose `service_healthy` works cleanly.
- **Frontend state machine and concurrency control:** All state transitions live in a pure reducer (`src/calculator/machine.ts`), decoupled from React. `RequestGate` pairs `AbortController` with a monotonic sequence ID so rapid `=` presses or operator changes drop stale responses. Physical keyboard input normalizes `,` to `.` (no `<input type="number">` locale surprises), and the history tape animates via compositor-only `transform: translateX` with `prefers-reduced-motion` support.
