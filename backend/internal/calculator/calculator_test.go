package calculator

import (
	"errors"
	"testing"

	"github.com/shopspring/decimal"
)

func dec(t *testing.T, s string) decimal.Decimal {
	t.Helper()
	d, err := decimal.NewFromString(s)
	if err != nil {
		t.Fatalf("invalid test decimal %q: %v", s, err)
	}
	return d
}

func TestBinaryOperations(t *testing.T) {
	t.Parallel()

	type binaryFn func(decimal.Decimal, decimal.Decimal) (decimal.Decimal, error)

	tests := []struct {
		name    string
		fn      binaryFn
		a, b    string
		want    string
		wantErr error
	}{
		// Add
		{name: "add exact decimals", fn: Add, a: "0.1", b: "0.2", want: "0.3"},
		{name: "add negatives", fn: Add, a: "-5.5", b: "5.5", want: "0"},
		{name: "add large values", fn: Add, a: "999999999999999999", b: "1", want: "1000000000000000000"},

		// Subtract
		{name: "subtract basic", fn: Subtract, a: "10", b: "3", want: "7"},
		{name: "subtract decimal precision", fn: Subtract, a: "1", b: "0.9", want: "0.1"},
		{name: "subtract negative result", fn: Subtract, a: "3", b: "10", want: "-7"},

		// Multiply
		{name: "multiply basic", fn: Multiply, a: "4", b: "2.5", want: "10"},
		{name: "multiply negatives", fn: Multiply, a: "-3", b: "-4", want: "12"},
		{name: "multiply zero", fn: Multiply, a: "-5.5", b: "0", want: "0"},

		// Divide
		{name: "divide exact", fn: Divide, a: "10", b: "4", want: "2.5"},
		{name: "divide repeating rounded", fn: Divide, a: "1", b: "3", want: "0.3333333333333333"},
		{name: "divide by zero", fn: Divide, a: "10", b: "0", wantErr: ErrDivisionByZero},

		// Percentage
		{name: "percentage basic", fn: Percentage, a: "200", b: "15", want: "30"},
		{name: "percentage fractional", fn: Percentage, a: "99.99", b: "10", want: "9.999"},
		{name: "percentage zero", fn: Percentage, a: "200", b: "0", want: "0"},

		// Power
		{name: "power positive int", fn: Power, a: "2", b: "8", want: "256"},
		{name: "power exact decimal base", fn: Power, a: "0.1", b: "3", want: "0.001"},
		{name: "power negative int", fn: Power, a: "2", b: "-2", want: "0.25"},
		{name: "power zero exponent", fn: Power, a: "5", b: "0", want: "1"},
		{name: "power zero to zero", fn: Power, a: "0", b: "0", want: "1"},
		{name: "power zero to positive", fn: Power, a: "0", b: "5", want: "0"},
		{name: "power zero to negative is div by zero", fn: Power, a: "0", b: "-1", wantErr: ErrDivisionByZero},
		{name: "power negative base fractional exp", fn: Power, a: "-2", b: "0.5", wantErr: ErrInvalidOperation},
		{name: "power fractional positive base", fn: Power, a: "9", b: "0.5", want: "3"},
		{name: "power half matches sqrt precision", fn: Power, a: "2", b: "0.5", want: "1.414213562373095"},
		{name: "power fractional overflow", fn: Power, a: "100000000000000000000", b: "10.5", wantErr: ErrOverflow},
		{name: "power exponent exceeds cap", fn: Power, a: "2", b: "1001", wantErr: ErrOverflow},
		{name: "power huge magnitude overflow", fn: Power, a: "10000000000", b: "50", wantErr: ErrOverflow},
		{name: "power tiny base negative exp amplifier blocked", fn: Power, a: "1e-10000", b: "-1000", wantErr: ErrOverflow},
		{name: "power tiny base positive exp amplifier blocked", fn: Power, a: "1e-10000", b: "1000", wantErr: ErrOverflow},
		{name: "power one to max exponent allowed", fn: Power, a: "1", b: "1000", want: "1"},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			got, err := tc.fn(dec(t, tc.a), dec(t, tc.b))
			if tc.wantErr != nil {
				if !errors.Is(err, tc.wantErr) {
					t.Fatalf("err = %v, want %v", err, tc.wantErr)
				}
				return
			}
			if err != nil {
				t.Fatalf("unexpected error: %v", err)
			}
			if got.String() != tc.want {
				t.Errorf("got %s, want %s", got.String(), tc.want)
			}
		})
	}
}

func TestSqrt(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name    string
		val     string
		want    string
		wantErr error
	}{
		{name: "perfect square", val: "9", want: "3"},
		{name: "zero", val: "0", want: "0"},
		{name: "decimal square", val: "0.25", want: "0.5"},
		{name: "irrational rounded to 16 places", val: "2", want: "1.414213562373095"},
		{name: "very small positive decimal does not panic", val: "1e-100", want: "0"},
		{name: "subnormal small positive decimal does not panic", val: "1e-320", want: "0"},
		{name: "negative number", val: "-1", wantErr: ErrNegativeSqrt},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			got, err := Sqrt(dec(t, tc.val))
			if tc.wantErr != nil {
				if !errors.Is(err, tc.wantErr) {
					t.Fatalf("err = %v, want %v", err, tc.wantErr)
				}
				return
			}
			if err != nil {
				t.Fatalf("unexpected error: %v", err)
			}
			if got.String() != tc.want {
				t.Errorf("got %s, want %s", got.String(), tc.want)
			}
		})
	}
}
