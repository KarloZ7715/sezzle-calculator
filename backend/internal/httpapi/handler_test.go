package httpapi

import (
	"bytes"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func newTestRouter() http.Handler {
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	return NewRouter(logger, []string{"http://localhost:5173"})
}

func TestHealthz(t *testing.T) {
	t.Parallel()
	h := newTestRouter()

	req := httptest.NewRequest(http.MethodGet, "/healthz", nil)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", rec.Code)
	}
	if rec.Header().Get("X-Request-Id") == "" {
		t.Error("expected X-Request-Id header")
	}
	var body map[string]string
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("invalid json: %v", err)
	}
	if body["status"] != "ok" {
		t.Errorf("status = %q, want ok", body["status"])
	}
}

func TestOperationsHappyPaths(t *testing.T) {
	t.Parallel()
	h := newTestRouter()

	tests := []struct {
		name     string
		path     string
		payload  string
		wantOp   string
		wantRes  string
	}{
		{name: "add strings", path: "/api/v1/operations/add", payload: `{"a":"0.1","b":"0.2"}`, wantOp: "add", wantRes: "0.3"},
		{name: "add raw json numbers exact", path: "/api/v1/operations/add", payload: `{"a":0.1,"b":0.2}`, wantOp: "add", wantRes: "0.3"},
		{name: "subtract", path: "/api/v1/operations/subtract", payload: `{"a":"10","b":"3"}`, wantOp: "subtract", wantRes: "7"},
		{name: "multiply", path: "/api/v1/operations/multiply", payload: `{"a":"4","b":"2.5"}`, wantOp: "multiply", wantRes: "10"},
		{name: "divide", path: "/api/v1/operations/divide", payload: `{"dividend":"10","divisor":"4"}`, wantOp: "divide", wantRes: "2.5"},
		{name: "power", path: "/api/v1/operations/power", payload: `{"base":"2","exponent":"8"}`, wantOp: "power", wantRes: "256"},
		{name: "sqrt", path: "/api/v1/operations/sqrt", payload: `{"value":"9"}`, wantOp: "sqrt", wantRes: "3"},
		{name: "percentage", path: "/api/v1/operations/percentage", payload: `{"value":"200","percent":"15"}`, wantOp: "percentage", wantRes: "30"},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			req := httptest.NewRequest(http.MethodPost, tc.path, strings.NewReader(tc.payload))
			req.Header.Set("Content-Type", "application/json")
			rec := httptest.NewRecorder()

			h.ServeHTTP(rec, req)

			if rec.Code != http.StatusOK {
				t.Fatalf("status = %d, body = %s", rec.Code, rec.Body.String())
			}
			var resp operationResponse
			if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
				t.Fatalf("invalid json response: %v", err)
			}
			if resp.Operation != tc.wantOp || resp.Result != tc.wantRes {
				t.Errorf("got %+v, want operation=%q result=%q", resp, tc.wantOp, tc.wantRes)
			}
		})
	}
}

func TestOperationErrorResponses(t *testing.T) {
	t.Parallel()
	h := newTestRouter()

	tests := []struct {
		name        string
		path        string
		contentType string
		payload     string
		wantStatus  int
		wantCode    string
	}{
		{
			name:        "missing content-type",
			path:        "/api/v1/operations/add",
			contentType: "text/plain",
			payload:     `{"a":"1","b":"2"}`,
			wantStatus:  http.StatusUnsupportedMediaType,
			wantCode:    "UNSUPPORTED_MEDIA_TYPE",
		},
		{
			name:        "payload too large",
			path:        "/api/v1/operations/add",
			contentType: "application/json",
			payload:     `{"a":"` + strings.Repeat("1", 17000) + `","b":"1"}`,
			wantStatus:  http.StatusRequestEntityTooLarge,
			wantCode:    "PAYLOAD_TOO_LARGE",
		},
		{
			name:        "payload too large trailing whitespace",
			path:        "/api/v1/operations/add",
			contentType: "application/json",
			payload:     `{"a":"1","b":"2"}` + strings.Repeat(" ", 17000),
			wantStatus:  http.StatusRequestEntityTooLarge,
			wantCode:    "PAYLOAD_TOO_LARGE",
		},
		{
			name:        "unknown field rejected",
			path:        "/api/v1/operations/add",
			contentType: "application/json",
			payload:     `{"a":"1","b":"2","c":"3"}`,
			wantStatus:  http.StatusBadRequest,
			wantCode:    "INVALID_JSON",
		},
		{
			name:        "trailing json rejected",
			path:        "/api/v1/operations/add",
			contentType: "application/json",
			payload:     `{"a":"1","b":"2"}{"extra":true}`,
			wantStatus:  http.StatusBadRequest,
			wantCode:    "INVALID_JSON",
		},
		{
			name:        "missing required field",
			path:        "/api/v1/operations/divide",
			contentType: "application/json",
			payload:     `{"dividend":"10"}`,
			wantStatus:  http.StatusBadRequest,
			wantCode:    "INVALID_INPUT",
		},
		{
			name:        "null field rejected",
			path:        "/api/v1/operations/sqrt",
			contentType: "application/json",
			payload:     `{"value":null}`,
			wantStatus:  http.StatusBadRequest,
			wantCode:    "INVALID_INPUT",
		},
		{
			name:        "non-numeric string rejected",
			path:        "/api/v1/operations/sqrt",
			contentType: "application/json",
			payload:     `{"value":"abc"}`,
			wantStatus:  http.StatusBadRequest,
			wantCode:    "INVALID_INPUT",
		},
		{
			name:        "boolean rejected",
			path:        "/api/v1/operations/sqrt",
			contentType: "application/json",
			payload:     `{"value":true}`,
			wantStatus:  http.StatusBadRequest,
			wantCode:    "INVALID_INPUT",
		},
		{
			name:        "token exceeds max length",
			path:        "/api/v1/operations/sqrt",
			contentType: "application/json",
			payload:     `{"value":"` + strings.Repeat("9", MaxDecimalTokenLen+1) + `"}`,
			wantStatus:  http.StatusBadRequest,
			wantCode:    "INVALID_INPUT",
		},
		{
			name:        "division by zero",
			path:        "/api/v1/operations/divide",
			contentType: "application/json",
			payload:     `{"dividend":"10","divisor":"0"}`,
			wantStatus:  http.StatusUnprocessableEntity,
			wantCode:    "DIVISION_BY_ZERO",
		},
		{
			name:        "zero to negative power",
			path:        "/api/v1/operations/power",
			contentType: "application/json",
			payload:     `{"base":"0","exponent":"-1"}`,
			wantStatus:  http.StatusUnprocessableEntity,
			wantCode:    "DIVISION_BY_ZERO",
		},
		{
			name:        "negative sqrt",
			path:        "/api/v1/operations/sqrt",
			contentType: "application/json",
			payload:     `{"value":"-9"}`,
			wantStatus:  http.StatusUnprocessableEntity,
			wantCode:    "NEGATIVE_SQRT",
		},
		{
			name:        "negative base fractional exponent",
			path:        "/api/v1/operations/power",
			contentType: "application/json",
			payload:     `{"base":"-2","exponent":"0.5"}`,
			wantStatus:  http.StatusUnprocessableEntity,
			wantCode:    "INVALID_OPERATION",
		},
		{
			name:        "exponent overflow",
			path:        "/api/v1/operations/power",
			contentType: "application/json",
			payload:     `{"base":"2","exponent":"1001"}`,
			wantStatus:  http.StatusUnprocessableEntity,
			wantCode:    "OVERFLOW",
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			req := httptest.NewRequest(http.MethodPost, tc.path, bytes.NewBufferString(tc.payload))
			req.Header.Set("Content-Type", tc.contentType)
			req.Header.Set("X-Request-Id", "req_test_123")
			rec := httptest.NewRecorder()

			h.ServeHTTP(rec, req)

			if rec.Code != tc.wantStatus {
				t.Fatalf("status = %d, want %d (body=%s)", rec.Code, tc.wantStatus, rec.Body.String())
			}
			if ct := rec.Header().Get("Content-Type"); ct != "application/problem+json" {
				t.Errorf("Content-Type = %q, want application/problem+json", ct)
			}
			var prob Problem
			if err := json.Unmarshal(rec.Body.Bytes(), &prob); err != nil {
				t.Fatalf("invalid problem json: %v", err)
			}
			if prob.Code != tc.wantCode {
				t.Errorf("code = %q, want %q", prob.Code, tc.wantCode)
			}
			if prob.Status != tc.wantStatus {
				t.Errorf("problem.status = %d, want %d", prob.Status, tc.wantStatus)
			}
			if prob.RequestID != "req_test_123" {
				t.Errorf("request_id = %q, want req_test_123", prob.RequestID)
			}
		})
	}
}

func TestCORSPreflightAndVaryHeader(t *testing.T) {
	t.Parallel()
	h := newTestRouter()

	req := httptest.NewRequest(http.MethodOptions, "/api/v1/operations/add", nil)
	req.Header.Set("Origin", "http://localhost:5173")
	req.Header.Set("Access-Control-Request-Method", "POST")
	rec := httptest.NewRecorder()

	h.ServeHTTP(rec, req)

	if rec.Code != http.StatusNoContent {
		t.Fatalf("status = %d, want 204", rec.Code)
	}
	if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "http://localhost:5173" {
		t.Errorf("Allow-Origin = %q, want http://localhost:5173", got)
	}
	if !strings.Contains(strings.Join(rec.Header().Values("Vary"), ","), "Origin") {
		t.Errorf("expected Vary: Origin, got %v", rec.Header().Values("Vary"))
	}

	// Disallowed origin should not get Allow-Origin.
	badReq := httptest.NewRequest(http.MethodOptions, "/api/v1/operations/add", nil)
	badReq.Header.Set("Origin", "https://evil.example.com")
	badRec := httptest.NewRecorder()
	h.ServeHTTP(badRec, badReq)

	if got := badRec.Header().Get("Access-Control-Allow-Origin"); got != "" {
		t.Errorf("expected empty Allow-Origin for disallowed origin, got %q", got)
	}
}

func TestRecoverMiddleware(t *testing.T) {
	t.Parallel()
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	panicHandler := requestIDMiddleware(recoverMiddleware(logger)(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		panic("boom")
	})))

	req := httptest.NewRequest(http.MethodGet, "/panic", nil)
	rec := httptest.NewRecorder()
	panicHandler.ServeHTTP(rec, req)

	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("status = %d, want 500", rec.Code)
	}
	var prob Problem
	if err := json.Unmarshal(rec.Body.Bytes(), &prob); err != nil {
		t.Fatalf("invalid problem json: %v", err)
	}
	if prob.Code != "INTERNAL_ERROR" {
		t.Errorf("code = %q, want INTERNAL_ERROR", prob.Code)
	}
}

func TestRequestIDSanitization(t *testing.T) {
	t.Parallel()
	h := newTestRouter()

	req := httptest.NewRequest(http.MethodGet, "/healthz", nil)
	req.Header.Set("X-Request-Id", `"><script>alert(1)</script>`)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)

	got := rec.Header().Get("X-Request-Id")
	if strings.ContainsAny(got, `<>'"`) || !strings.HasPrefix(got, "req_") {
		t.Errorf("expected unsafe X-Request-Id to be replaced, got %q", got)
	}
}
