package calculator

import (
	"errors"
	"math"

	"github.com/shopspring/decimal"
)

const (
	// DefaultPrecision is the number of fractional digits retained for
	// non-terminating operations (division, negative powers, fractional powers, sqrt).
	DefaultPrecision int32 = 16

	// MaxExponentAbs caps exponent magnitude to prevent CPU/memory exhaustion.
	MaxExponentAbs = 1000

	// MaxResultDigits caps estimated base-10 digits of power results.
	MaxResultDigits = 100
)

var (
	ErrDivisionByZero   = errors.New("division by zero")
	ErrNegativeSqrt     = errors.New("square root of negative number")
	ErrInvalidOperation = errors.New("invalid mathematical operation")
	ErrOverflow         = errors.New("numeric overflow")

	hundred = decimal.NewFromInt(100)
	two     = decimal.NewFromInt(2)
	one     = decimal.NewFromInt(1)
	half    = decimal.RequireFromString("0.5")
	maxExp  = decimal.NewFromInt(MaxExponentAbs)
)

func Add(a, b decimal.Decimal) (decimal.Decimal, error) {
	return normalize(a.Add(b)), nil
}

func Subtract(a, b decimal.Decimal) (decimal.Decimal, error) {
	return normalize(a.Sub(b)), nil
}

func Multiply(a, b decimal.Decimal) (decimal.Decimal, error) {
	return normalize(a.Mul(b)), nil
}

// Divide returns dividend / divisor rounded to DefaultPrecision decimal places
// using half-away-from-zero rounding, with trailing fractional zeros trimmed.
func Divide(dividend, divisor decimal.Decimal) (decimal.Decimal, error) {
	if divisor.IsZero() {
		return decimal.Zero, ErrDivisionByZero
	}
	return normalize(dividend.DivRound(divisor, DefaultPrecision)), nil
}

func Percentage(value, percent decimal.Decimal) (decimal.Decimal, error) {
	return normalize(value.Mul(percent).DivRound(hundred, DefaultPrecision)), nil
}

func Sqrt(value decimal.Decimal) (decimal.Decimal, error) {
	if value.IsNegative() {
		return decimal.Zero, ErrNegativeSqrt
	}
	if value.IsZero() {
		return decimal.Zero, nil
	}

	f, _ := value.Float64()
	if math.IsInf(f, 0) || math.IsNaN(f) || f <= 0 {
		return decimal.Zero, ErrOverflow
	}

	seedF := math.Sqrt(f)
	if seedF < 1e-17 {
		return decimal.Zero, nil
	}

	// Seed with float64 sqrt, then refine via Newton-Raphson in exact decimal
	// arithmetic so results like sqrt(4)=2 and sqrt(0.25)=0.5 are exact.
	x := decimal.NewFromFloat(seedF)
	workPrec := DefaultPrecision + 4
	for range 6 {
		if x.IsZero() {
			return decimal.Zero, nil
		}
		next := x.Add(value.DivRound(x, workPrec)).DivRound(two, workPrec)
		if next.Equal(x) {
			break
		}
		x = next
	}

	return normalize(x.Round(DefaultPrecision)), nil
}

func Power(base, exponent decimal.Decimal) (decimal.Decimal, error) {
	if exponent.Abs().GreaterThan(maxExp) {
		return decimal.Zero, ErrOverflow
	}

	if base.IsZero() {
		if exponent.IsNegative() {
			return decimal.Zero, ErrDivisionByZero
		}
		if exponent.IsZero() {
			return one, nil
		}
		return decimal.Zero, nil
	}

	if exponent.IsInteger() {
		return intPower(base, exponent)
	}

	if base.IsNegative() {
		return decimal.Zero, ErrInvalidOperation
	}

	if exponent.Equal(half) {
		return Sqrt(base)
	}

	baseF, _ := base.Float64()
	expF, _ := exponent.Float64()
	resF := math.Pow(baseF, expF)
	if math.IsNaN(resF) || math.IsInf(resF, 0) {
		return decimal.Zero, ErrOverflow
	}

	res := decimal.NewFromFloat(resF)
	if estimatedDigits(res) > MaxResultDigits {
		return decimal.Zero, ErrOverflow
	}
	return normalize(res.Round(DefaultPrecision)), nil
}

func intPower(base, exponent decimal.Decimal) (decimal.Decimal, error) {
	// Guard magnitude using exact base-10 order (not float64) so extreme
	// fractional bases like 1e-10000 ^ -1000 cannot amplify CPU/memory.
	expAbs := exponent.Abs().IntPart()
	if !base.Abs().Equal(one) {
		mag := int64(len(base.Coefficient().String())-1) + int64(base.Exponent())
		if mag < 0 {
			mag = -mag
		}
		if (mag+1)*expAbs > MaxResultDigits {
			return decimal.Zero, ErrOverflow
		}
		baseAbsF, _ := base.Abs().Float64()
		if math.IsInf(baseAbsF, 0) || math.IsNaN(baseAbsF) {
			return decimal.Zero, ErrOverflow
		}
		if baseAbsF > 0 && math.Abs(math.Log10(baseAbsF))*float64(expAbs) > MaxResultDigits {
			return decimal.Zero, ErrOverflow
		}
	}

	if exponent.IsNegative() {
		posPow := base.Pow(exponent.Abs())
		if posPow.IsZero() {
			return decimal.Zero, ErrDivisionByZero
		}
		return normalize(one.DivRound(posPow, DefaultPrecision)), nil
	}

	res := base.Pow(exponent)
	if estimatedDigits(res) > MaxResultDigits {
		return decimal.Zero, ErrOverflow
	}
	return normalize(res), nil
}

func estimatedDigits(d decimal.Decimal) int {
	if d.IsZero() {
		return 1
	}
	return len(d.Coefficient().String()) + int(d.Exponent())
}

// normalize strips trailing fractional zeros and canonicalizes -0 to 0.
func normalize(d decimal.Decimal) decimal.Decimal {
	if d.IsZero() {
		return decimal.Zero
	}
	return d.Normalize()
}
