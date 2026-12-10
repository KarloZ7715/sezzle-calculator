import type { BinaryOperation } from '../../api/calculator';

interface KeypadProps {
  activeOperator: BinaryOperation | null;
  pressedKey: string | null;
  disabled?: boolean;
  onDigit: (digit: string) => void;
  onDecimal: () => void;
  onToggleSign: () => void;
  onBackspace: () => void;
  onClear: () => void;
  onBinaryOp: (op: BinaryOperation) => void;
  onEvaluate: () => void;
  onSqrt: () => void;
}

export function Keypad({
  activeOperator,
  pressedKey,
  disabled = false,
  onDigit,
  onDecimal,
  onToggleSign,
  onBackspace,
  onClear,
  onBinaryOp,
  onEvaluate,
  onSqrt,
}: KeypadProps) {
  const isPressed = (id: string) => pressedKey === id;

  return (
    <div className="keypad-section" role="group" aria-label="Calculator keypad">
      {/* 6 recessed function pills matching Concept 02 */}
      <div className="fn-row">
        <div className="pill-well">
          <button
            type="button"
            className={`key-pill ${isPressed('clear') ? 'is-pressed' : ''}`}
            onClick={onClear}
            aria-label="All clear"
          >
            AC
          </button>
        </div>

        <div className="pill-well">
          <button
            type="button"
            className={`key-pill ${isPressed('backspace') ? 'is-pressed' : ''}`}
            onClick={onBackspace}
            aria-label="Backspace"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
              className="key-icon"
            >
              <path
                d="M7.5 4.5H16.5C17.0523 4.5 17.5 4.94772 17.5 5.5V14.5C17.5 15.0523 17.0523 15.5 16.5 15.5H7.5L2.75 10L7.5 4.5Z"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path
                d="M10.25 7.75L14.25 11.75M14.25 7.75L10.25 11.75"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <div className="pill-well">
          <button
            type="button"
            className={`key-pill ${isPressed('sign') ? 'is-pressed' : ''}`}
            onClick={onToggleSign}
            aria-label="Toggle sign"
          >
            +/−
          </button>
        </div>

        <div className="pill-well">
          <button
            type="button"
            className={`key-pill ${isPressed('sqrt') ? 'is-pressed' : ''}`}
            onClick={onSqrt}
            disabled={disabled}
            aria-label="Square root"
          >
            √
          </button>
        </div>

        <div className="pill-well">
          <button
            type="button"
            className={`key-pill ${activeOperator === 'power' ? 'is-armed' : ''} ${isPressed('power') ? 'is-pressed' : ''}`}
            onClick={() => onBinaryOp('power')}
            aria-label="Power"
            aria-pressed={activeOperator === 'power'}
          >
            <span>
              x<sup>y</sup>
            </span>
            {activeOperator === 'power' && <span className="key-led" aria-hidden="true" />}
          </button>
        </div>

        <div className="pill-well">
          <button
            type="button"
            className={`key-pill ${activeOperator === 'percentage' ? 'is-armed' : ''} ${isPressed('percentage') ? 'is-pressed' : ''}`}
            onClick={() => onBinaryOp('percentage')}
            aria-label="Percentage"
            aria-pressed={activeOperator === 'percentage'}
          >
            <span>%</span>
            {activeOperator === 'percentage' && <span className="key-led" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Main 4x4 sculpted double-tiered key grid */}
      <div className="key-grid">
        {(['7', '8', '9'] as const).map((d) => (
          <div className="key-well" key={d}>
            <button
              type="button"
              className={`key-cap ${isPressed(d) ? 'is-pressed' : ''}`}
              onClick={() => onDigit(d)}
            >
              <span className="key-cap-glyph">{d}</span>
            </button>
          </div>
        ))}
        <div className="key-well">
          <button
            type="button"
            className={`key-cap ${activeOperator === 'divide' ? 'is-armed' : ''} ${isPressed('divide') ? 'is-pressed' : ''}`}
            onClick={() => onBinaryOp('divide')}
            aria-label="Divide"
            aria-pressed={activeOperator === 'divide'}
          >
            <span className="key-cap-glyph">÷</span>
            {activeOperator === 'divide' && <span className="key-led" aria-hidden="true" />}
          </button>
        </div>

        {(['4', '5', '6'] as const).map((d) => (
          <div className="key-well" key={d}>
            <button
              type="button"
              className={`key-cap ${isPressed(d) ? 'is-pressed' : ''}`}
              onClick={() => onDigit(d)}
            >
              <span className="key-cap-glyph">{d}</span>
              {d === '5' && <span className="homing-bar" aria-hidden="true" />}
            </button>
          </div>
        ))}
        <div className="key-well">
          <button
            type="button"
            className={`key-cap ${activeOperator === 'multiply' ? 'is-armed' : ''} ${isPressed('multiply') ? 'is-pressed' : ''}`}
            onClick={() => onBinaryOp('multiply')}
            aria-label="Multiply"
            aria-pressed={activeOperator === 'multiply'}
          >
            <span className="key-cap-glyph">×</span>
            {activeOperator === 'multiply' && <span className="key-led" aria-hidden="true" />}
          </button>
        </div>

        {(['1', '2', '3'] as const).map((d) => (
          <div className="key-well" key={d}>
            <button
              type="button"
              className={`key-cap ${isPressed(d) ? 'is-pressed' : ''}`}
              onClick={() => onDigit(d)}
            >
              <span className="key-cap-glyph">{d}</span>
            </button>
          </div>
        ))}
        <div className="key-well">
          <button
            type="button"
            className={`key-cap ${activeOperator === 'subtract' ? 'is-armed' : ''} ${isPressed('subtract') ? 'is-pressed' : ''}`}
            onClick={() => onBinaryOp('subtract')}
            aria-label="Subtract"
            aria-pressed={activeOperator === 'subtract'}
          >
            <span className="key-cap-glyph">−</span>
            {activeOperator === 'subtract' && <span className="key-led" aria-hidden="true" />}
          </button>
        </div>

        <div className="key-well">
          <button
            type="button"
            className={`key-cap ${isPressed('0') ? 'is-pressed' : ''}`}
            onClick={() => onDigit('0')}
          >
            <span className="key-cap-glyph">0</span>
          </button>
        </div>
        <div className="key-well">
          <button
            type="button"
            className={`key-cap ${isPressed('.') ? 'is-pressed' : ''}`}
            onClick={onDecimal}
            aria-label="Decimal point"
          >
            <span className="key-cap-glyph">.</span>
          </button>
        </div>
        <div className="key-well">
          <button
            type="button"
            className={`key-cap ${activeOperator === 'add' ? 'is-armed' : ''} ${isPressed('add') ? 'is-pressed' : ''}`}
            onClick={() => onBinaryOp('add')}
            aria-label="Add"
            aria-pressed={activeOperator === 'add'}
          >
            <span className="key-cap-glyph">+</span>
            {activeOperator === 'add' && <span className="key-led" aria-hidden="true" />}
          </button>
        </div>
        <div className="key-well key-well--round">
          <button
            type="button"
            className={`key-cap key-cap--equals ${isPressed('equals') ? 'is-pressed' : ''}`}
            onClick={onEvaluate}
            disabled={disabled}
            aria-label="Equals"
          >
            <span className="key-cap-glyph">=</span>
          </button>
        </div>
      </div>
    </div>
  );
}
