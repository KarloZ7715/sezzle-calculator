package httpapi

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"strings"

	"github.com/shopspring/decimal"
)

// MaxDecimalTokenLen caps the character length of any numeric input token.
const MaxDecimalTokenLen = 32

var errInvalidDecimalInput = errors.New("invalid decimal input")

// DecimalInput accepts either a JSON string ("0.1") or a JSON number (0.1),
// parsing directly from raw JSON bytes without passing through float64.
type DecimalInput struct {
	Value decimal.Decimal
	Set   bool
}

func (d *DecimalInput) UnmarshalJSON(b []byte) error {
	trimmed := bytes.TrimSpace(b)
	if len(trimmed) == 0 || bytes.Equal(trimmed, []byte("null")) {
		return fmt.Errorf("%w: value must not be null", errInvalidDecimalInput)
	}

	var raw string
	switch trimmed[0] {
	case '"':
		if err := json.Unmarshal(trimmed, &raw); err != nil {
			return fmt.Errorf("%w: malformed string", errInvalidDecimalInput)
		}
		if raw == "" || strings.TrimSpace(raw) != raw {
			return fmt.Errorf("%w: decimal string must not be empty or padded", errInvalidDecimalInput)
		}
	case '-', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9':
		raw = string(trimmed)
	default:
		return fmt.Errorf("%w: expected a decimal string or number", errInvalidDecimalInput)
	}

	if len(raw) > MaxDecimalTokenLen {
		return fmt.Errorf("%w: exceeds maximum length of %d characters", errInvalidDecimalInput, MaxDecimalTokenLen)
	}

	parsed, err := decimal.NewFromString(raw)
	if err != nil {
		return fmt.Errorf("%w: %q is not a valid decimal", errInvalidDecimalInput, raw)
	}

	d.Value = parsed
	d.Set = true
	return nil
}
