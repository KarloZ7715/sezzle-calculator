package httpapi

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"mime"
	"net/http"

	"github.com/shopspring/decimal"

	"github.com/KarloZ7715/sezzle-calculator/backend/internal/calculator"
)

const maxBodyBytes int64 = 16 * 1024

type validatable interface {
	Validate() error
}

type binaryRequest struct {
	A DecimalInput `json:"a"`
	B DecimalInput `json:"b"`
}

func (r binaryRequest) Validate() error {
	if !r.A.Set {
		return errors.New("field 'a' is required")
	}
	if !r.B.Set {
		return errors.New("field 'b' is required")
	}
	return nil
}

type divideRequest struct {
	Dividend DecimalInput `json:"dividend"`
	Divisor  DecimalInput `json:"divisor"`
}

func (r divideRequest) Validate() error {
	if !r.Dividend.Set {
		return errors.New("field 'dividend' is required")
	}
	if !r.Divisor.Set {
		return errors.New("field 'divisor' is required")
	}
	return nil
}

type powerRequest struct {
	Base     DecimalInput `json:"base"`
	Exponent DecimalInput `json:"exponent"`
}

func (r powerRequest) Validate() error {
	if !r.Base.Set {
		return errors.New("field 'base' is required")
	}
	if !r.Exponent.Set {
		return errors.New("field 'exponent' is required")
	}
	return nil
}

type sqrtRequest struct {
	Value DecimalInput `json:"value"`
}

func (r sqrtRequest) Validate() error {
	if !r.Value.Set {
		return errors.New("field 'value' is required")
	}
	return nil
}

type percentageRequest struct {
	Value   DecimalInput `json:"value"`
	Percent DecimalInput `json:"percent"`
}

func (r percentageRequest) Validate() error {
	if !r.Value.Set {
		return errors.New("field 'value' is required")
	}
	if !r.Percent.Set {
		return errors.New("field 'percent' is required")
	}
	return nil
}

type operationResponse struct {
	Operation string `json:"operation"`
	Result    string `json:"result"`
}

// NewRouter wires all calculator routes behind the standard middleware chain.
func NewRouter(logger *slog.Logger, allowedOrigins []string) http.Handler {
	if logger == nil {
		logger = slog.New(slog.NewTextHandler(io.Discard, nil))
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", handleHealthz)

	mux.HandleFunc("POST /api/v1/operations/add", handleOp("add", func(r binaryRequest) (decimal.Decimal, error) {
		return calculator.Add(r.A.Value, r.B.Value)
	}))
	mux.HandleFunc("POST /api/v1/operations/subtract", handleOp("subtract", func(r binaryRequest) (decimal.Decimal, error) {
		return calculator.Subtract(r.A.Value, r.B.Value)
	}))
	mux.HandleFunc("POST /api/v1/operations/multiply", handleOp("multiply", func(r binaryRequest) (decimal.Decimal, error) {
		return calculator.Multiply(r.A.Value, r.B.Value)
	}))
	mux.HandleFunc("POST /api/v1/operations/divide", handleOp("divide", func(r divideRequest) (decimal.Decimal, error) {
		return calculator.Divide(r.Dividend.Value, r.Divisor.Value)
	}))
	mux.HandleFunc("POST /api/v1/operations/power", handleOp("power", func(r powerRequest) (decimal.Decimal, error) {
		return calculator.Power(r.Base.Value, r.Exponent.Value)
	}))
	mux.HandleFunc("POST /api/v1/operations/sqrt", handleOp("sqrt", func(r sqrtRequest) (decimal.Decimal, error) {
		return calculator.Sqrt(r.Value.Value)
	}))
	mux.HandleFunc("POST /api/v1/operations/percentage", handleOp("percentage", func(r percentageRequest) (decimal.Decimal, error) {
		return calculator.Percentage(r.Value.Value, r.Percent.Value)
	}))

	var h http.Handler = mux
	h = corsMiddleware(allowedOrigins)(h)
	h = loggerMiddleware(logger)(h)
	h = recoverMiddleware(logger)(h)
	h = requestIDMiddleware(h)
	return h
}

func handleHealthz(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func handleOp[Req validatable](opName string, fn func(Req) (decimal.Decimal, error)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !hasJSONContentType(r) {
			writeProblem(w, r, http.StatusUnsupportedMediaType,
				"UNSUPPORTED_MEDIA_TYPE", "unsupported-media-type",
				"Unsupported media type", "Content-Type must be application/json",
			)
			return
		}

		r.Body = http.MaxBytesReader(w, r.Body, maxBodyBytes)
		dec := json.NewDecoder(r.Body)
		dec.DisallowUnknownFields()

		var req Req
		if err := dec.Decode(&req); err != nil {
			writeDecodeError(w, r, err)
			return
		}

		var extra any
		if err := dec.Decode(&extra); !errors.Is(err, io.EOF) {
			var maxBytesErr *http.MaxBytesError
			if errors.As(err, &maxBytesErr) {
				writeDecodeError(w, r, err)
				return
			}
			writeProblem(w, r, http.StatusBadRequest,
				"INVALID_JSON", "invalid-json",
				"Invalid JSON", "request body must contain a single JSON object",
			)
			return
		}

		if err := req.Validate(); err != nil {
			writeProblem(w, r, http.StatusBadRequest,
				"INVALID_INPUT", "invalid-input",
				"Invalid input", err.Error(),
			)
			return
		}

		result, err := fn(req)
		if err != nil {
			writeDomainError(w, r, err)
			return
		}

		writeJSON(w, http.StatusOK, operationResponse{
			Operation: opName,
			Result:    result.String(),
		})
	}
}

func hasJSONContentType(r *http.Request) bool {
	ct := r.Header.Get("Content-Type")
	if ct == "" {
		return false
	}
	mediaType, _, err := mime.ParseMediaType(ct)
	return err == nil && mediaType == "application/json"
}

func writeDecodeError(w http.ResponseWriter, r *http.Request, err error) {
	var maxBytesErr *http.MaxBytesError
	if errors.As(err, &maxBytesErr) {
		writeProblem(w, r, http.StatusRequestEntityTooLarge,
			"PAYLOAD_TOO_LARGE", "payload-too-large",
			"Payload too large", fmt.Sprintf("request body must not exceed %d bytes", maxBodyBytes),
		)
		return
	}

	if errors.Is(err, errInvalidDecimalInput) {
		writeProblem(w, r, http.StatusBadRequest,
			"INVALID_INPUT", "invalid-input",
			"Invalid input", err.Error(),
		)
		return
	}

	writeProblem(w, r, http.StatusBadRequest,
		"INVALID_JSON", "invalid-json",
		"Invalid JSON", err.Error(),
	)
}

func writeDomainError(w http.ResponseWriter, r *http.Request, err error) {
	switch {
	case errors.Is(err, calculator.ErrDivisionByZero):
		writeProblem(w, r, http.StatusUnprocessableEntity,
			"DIVISION_BY_ZERO", "division-by-zero",
			"Division by zero", "cannot divide by zero",
		)
	case errors.Is(err, calculator.ErrNegativeSqrt):
		writeProblem(w, r, http.StatusUnprocessableEntity,
			"NEGATIVE_SQRT", "negative-sqrt",
			"Negative square root", "cannot compute square root of a negative number",
		)
	case errors.Is(err, calculator.ErrInvalidOperation):
		writeProblem(w, r, http.StatusUnprocessableEntity,
			"INVALID_OPERATION", "invalid-operation",
			"Invalid operation", "operation produces a non-real result",
		)
	case errors.Is(err, calculator.ErrOverflow):
		writeProblem(w, r, http.StatusUnprocessableEntity,
			"OVERFLOW", "overflow",
			"Numeric overflow", "result or exponent exceeds supported bounds",
		)
	default:
		writeProblem(w, r, http.StatusInternalServerError,
			"INTERNAL_ERROR", "internal-error",
			"Internal server error", "an unexpected error occurred",
		)
	}
}
