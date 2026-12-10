package httpapi

import (
	"encoding/json"
	"net/http"
)

// Problem follows RFC 9457 (application/problem+json).
type Problem struct {
	Type      string `json:"type"`
	Title     string `json:"title"`
	Status    int    `json:"status"`
	Detail    string `json:"detail"`
	Code      string `json:"code"`
	RequestID string `json:"request_id,omitempty"`
}

// writeJSON marshals payload to bytes before writing headers so a marshal error
// can never produce a truncated 200 response.
func writeJSON(w http.ResponseWriter, status int, payload any) {
	body, err := json.Marshal(payload)
	if err != nil {
		http.Error(w, `{"code":"INTERNAL_ERROR","title":"Internal server error","status":500}`, http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_, _ = w.Write(body)
}

func writeProblem(w http.ResponseWriter, r *http.Request, status int, code, slug, title, detail string) {
	p := Problem{
		Type:      "urn:sezzle-calc:error:" + slug,
		Title:     title,
		Status:    status,
		Detail:    detail,
		Code:      code,
		RequestID: RequestIDFromContext(r.Context()),
	}
	body, err := json.Marshal(p)
	if err != nil {
		http.Error(w, `{"code":"INTERNAL_ERROR","title":"Internal server error","status":500}`, http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/problem+json")
	w.WriteHeader(status)
	_, _ = w.Write(body)
}
