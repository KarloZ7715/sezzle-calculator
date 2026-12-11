# Specification: Sezzle Calculator

## Overview

Full-stack calculator backed by a Go REST service and a React + TypeScript frontend. All arithmetic runs on the backend; the frontend handles input, state transitions, and error presentation.

## Stack

- **Backend:** Go 1.27 (`net/http`, `log/slog`), `github.com/shopspring/decimal`
- **Frontend:** React 19, TypeScript (strict), Vite, `pnpm`, Vitest, React Testing Library
- **Containers:** Multi-stage Dockerfiles (`distroless/static:nonroot` for Go, `nginx:alpine` for frontend + `/api/*` reverse proxy) and `docker-compose.yml`
- **CI:** GitHub Actions with path filtering (Go vet/test/race/coverage, frontend typecheck/lint/test/coverage, Docker build)

## API Contract

Source of truth: `docs/openapi.yaml` (OpenAPI 3.1).

- **Inputs:** accept decimal values as JSON strings (`"0.1"`) or JSON numbers (`0.1`). Both are parsed from raw JSON bytes directly into `decimal.Decimal` (never through `float64`). Maximum input token length: 32 characters.
- **Outputs:** always return `"result"` as a JSON string (`"0.3"`) so clients never lose precision to IEEE 754 floats.
- **Media type:** all `POST` endpoints require `Content-Type: application/json`.

| Endpoint | Request | Response (`200 OK`) | Semantics |
|---|---|---|---|
| `GET /healthz` | none | `{ "status": "ok" }` | Liveness check |
| `POST /api/v1/operations/add` | `{ "a": "0.1", "b": "0.2" }` | `{ "operation": "add", "result": "0.3" }` | `a + b` |
| `POST /api/v1/operations/subtract` | `{ "a": "10", "b": "3" }` | `{ "operation": "subtract", "result": "7" }` | `a - b` |
| `POST /api/v1/operations/multiply` | `{ "a": "4", "b": "2.5" }` | `{ "operation": "multiply", "result": "10" }` | `a * b` |
| `POST /api/v1/operations/divide` | `{ "dividend": "10", "divisor": "4" }` | `{ "operation": "divide", "result": "2.5" }` | `dividend / divisor` |
| `POST /api/v1/operations/power` | `{ "base": "2", "exponent": "8" }` | `{ "operation": "power", "result": "256" }` | `base ^ exponent` |
| `POST /api/v1/operations/sqrt` | `{ "value": "9" }` | `{ "operation": "sqrt", "result": "3" }` | `sqrt(value)` |
| `POST /api/v1/operations/percentage` | `{ "value": "200", "percent": "15" }` | `{ "operation": "percentage", "result": "30" }` | `(value * percent) / 100` |

### Error Responses

Errors follow RFC 9457 (`application/problem+json`) with a stable `code` field and `request_id`:

```json
{
  "type": "urn:sezzle-calc:error:division-by-zero",
  "title": "Division by zero",
  "status": 422,
  "detail": "divisor must not be zero",
  "code": "DIVISION_BY_ZERO",
  "request_id": "req_01..."
}
```

| Condition | Status | `code` |
|---|---|---|
| Non-JSON `Content-Type` | `415` | `UNSUPPORTED_MEDIA_TYPE` |
| Body exceeds 16 KB | `413` | `PAYLOAD_TOO_LARGE` |
| Malformed JSON, unknown fields, trailing tokens | `400` | `INVALID_JSON` |
| Missing/null field, invalid decimal, token > 32 chars | `400` | `INVALID_INPUT` |
| Division by zero (`divisor == 0` or `0 ^ negative`) | `422` | `DIVISION_BY_ZERO` |
| Square root of a negative number | `422` | `NEGATIVE_SQRT` |
| Negative base with non-integer exponent (e.g. `(-2) ^ 0.5`) | `422` | `INVALID_OPERATION` |
| Exponent out of safe bounds (`\|exponent\| > 1000`) or non-finite/overflow result | `422` | `OVERFLOW` |
| Unhandled internal error | `500` | `INTERNAL_ERROR` |

## Backend Architecture

```text
backend/
  cmd/server/main.go        # config, wiring, graceful shutdown, -healthcheck flag
  internal/config/          # env parsing (PORT, CORS_ALLOWED_ORIGINS, LOG_LEVEL)
  internal/calculator/      # pure domain logic and sentinel errors
  internal/httpapi/         # generic op handler, decimal input parser, middleware, problem details
```

Key design choices:
- **Exact decimal math:** `add`, `subtract`, `multiply`, `divide` (16 decimal places, half-away-from-zero rounding, trailing zeros trimmed), and `percentage` run in `shopspring/decimal`.
- **Safe `power` and `sqrt`:** `0 ^ negative` maps to `ErrDivisionByZero`; negative base with non-integer exponent maps to `ErrInvalidOperation`; `|exponent| > 1000` and magnitude/non-finite overflows map to `ErrOverflow`.
- **Input validation:** custom transport wrapper validates required non-null decimal inputs (string or JSON number), caps raw token length at 32 characters, and parses directly from raw JSON bytes.
- **Single generic handler:** `handleOp[Req any](opName string, fn func(Req) (decimal.Decimal, error)) http.HandlerFunc` centralizes body limits, strict decoding (`DisallowUnknownFields`), error mapping, and response serialization.
- **Safe serialization:** responses marshal to `[]byte` before writing headers so a marshal error never produces a truncated `200`.
- **HTTP middleware:** `RequestID` -> `Recover` -> structured `slog` logger -> `CORS` (`OPTIONS` preflight `204 No Content` + `Vary: Origin`).
- **Server lifecycle:** explicit `http.Server` timeouts and graceful shutdown on `SIGINT`/`SIGTERM`.
- **Distroless healthcheck:** `-healthcheck` flag queries `GET http://127.0.0.1:<PORT>/healthz` so Docker Compose healthchecks work without `curl` or a shell.

## Frontend Architecture

```text
frontend/
  src/api/                  # typed fetch client, AbortController cancellation, problem-details parser
  src/calculator/           # pure state machine, keypad/display components, keyboard hook
  src/styles/               # design tokens, layout, reduced-motion rules
```

Key design choices:
- **Hybrid interaction model:** classic keypad and physical keyboard input paired with labeled operand slots in the display (e.g. `value: 200` / `percent: 15`, `base: 2` / `exp: 8`) so non-commutative operations stay unambiguous.
- **Explicit state machine:** pure reducer (`idle`, `editing`, `evaluating`, `result`, `error`). Supports sign toggle (`+/-`), digit reset after `error` or `result`, and operator chaining directly from `result`.
- **Locale and input control:** no `<input type="number">`; keyboard input normalizes `,` to `.` and guards against duplicate decimal points.
- **Stale response protection:** `AbortController` plus a monotonic request counter drops out-of-order responses when pressing `=` repeatedly or switching operations mid-flight.
- **Accessibility and motion:** monospace `tabular-nums` display, custom inline SVGs (no generic icon pack), keyboard focus handling, `aria-live="polite"` for results, `role="alert"` for errors, mobile support (`>= 360px`), and micro-interactions respecting `prefers-reduced-motion: reduce`.

## Testing and Verification

- **Backend (`go test -race -coverprofile=coverage.out ./...`):** table-driven domain tests (`internal/calculator`, target >= 90%) and `httptest` transport tests covering status codes, strict JSON validation, CORS preflight + `Vary: Origin`, body limit, Problem Details, and panic recovery (`internal/httpapi`, target >= 85%).
- **Frontend (`pnpm test -- --coverage`):** unit tests for the state machine (including `+/-`, chaining, error recovery) and React Testing Library tests with mocked `fetch` for user flows, keyboard input, stale-response cancellation, and error display (target >= 80%).
