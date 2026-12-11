import NumberFlow from '@number-flow/react';
import { AnimatePresence, motion } from 'motion/react';
import { OPERATIONS, type CalculatorState } from '../machine';

interface OledDisplayProps {
  state: CalculatorState;
}

const MAX_SAFE_ANIMATED_DIGITS = 15;
const PILL_SPRING = { type: 'spring' as const, duration: 0.24, bounce: 0 };

export function OledDisplay({ state }: OledDisplayProps) {
  const opMeta = state.operator ? OPERATIONS[state.operator] : null;
  const numericValue = toAnimatableNumber(state.display);

  const readoutSizeClass =
    state.display.length > 15
      ? 'oled-readout--compact'
      : state.display.length > 10
        ? 'oled-readout--medium'
        : '';

  return (
    <motion.section
      className="oled-window"
      aria-label="Calculator display"
      animate={state.status === 'error' ? { x: [0, -5, 5, -3, 3, 0] } : { x: 0 }}
      transition={{ duration: 0.28, ease: 'easeOut' }}
    >
      <div className="oled-sheen" aria-hidden="true" />

      <div className="oled-row-top">
        <div className="oled-slots" role="group" aria-label="Active operation context">
          <AnimatePresence mode="popLayout" initial={false}>
            {opMeta && (
              <motion.div
                key={`op-${opMeta.name}`}
                className="oled-slots"
                initial={{ opacity: 0, y: -4, filter: 'blur(3px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: 4, filter: 'blur(3px)' }}
                transition={PILL_SPRING}
              >
                <span className="oled-badge">{opMeta.name.toUpperCase()}</span>
                <span className="oled-pill">
                  <span className="oled-pill-label">{opMeta.firstLabel.toUpperCase()}</span>
                  <span className="oled-pill-value">{state.firstOperand ?? '0'}</span>
                </span>
                {opMeta.secondLabel && (
                  <span
                    className={`oled-pill ${!state.awaitingSecondOperand ? 'oled-pill--active' : ''}`}
                  >
                    <span className="oled-pill-label">{opMeta.secondLabel.toUpperCase()}</span>
                    <span className="oled-pill-value">
                      {state.awaitingSecondOperand ? '·' : state.display}
                    </span>
                  </span>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="oled-expression-wrap">
          <AnimatePresence mode="wait" initial={false}>
            {state.lastExpression && (
              <motion.span
                key={state.lastExpression}
                className="oled-expression"
                initial={{ opacity: 0, y: 4, filter: 'blur(2px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -4, filter: 'blur(2px)' }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
              >
                {state.lastExpression} =
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="oled-main">
        <AnimatePresence initial={false}>
          {state.status === 'error' && state.errorMessage ? (
            <motion.div
              key="error"
              role="alert"
              className="oled-error"
              initial={{ opacity: 0, y: 5, filter: 'blur(3px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -4, filter: 'blur(3px)' }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
            >
              <span className="oled-error-code">ERR · {formatErrorCode(state.errorCode)}</span>
              <span className="oled-error-detail">{state.errorMessage}</span>
            </motion.div>
          ) : (
            <div
              key="readout"
              className={`oled-readout ${readoutSizeClass} ${state.status === 'evaluating' ? 'oled-readout--evaluating' : ''}`}
              aria-live="polite"
              aria-atomic="true"
              data-testid="calculator-display"
            >
              {numericValue !== null ? (
                <NumberFlow
                  value={numericValue}
                  locales="en-US"
                  format={{ useGrouping: false, maximumFractionDigits: 15 }}
                  transformTiming={{ duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }}
                  spinTiming={{ duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }}
                  opacityTiming={{ duration: 140, easing: 'ease-out' }}
                />
              ) : (
                state.display
              )}
            </div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {state.status === 'evaluating' && (
          <motion.div
            className="oled-scanline"
            aria-hidden="true"
            initial={{ x: '-100%', opacity: 0 }}
            animate={{ x: '100%', opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              x: { repeat: Infinity, duration: 0.85, ease: 'easeInOut' },
              opacity: { duration: 0.14 },
            }}
          />
        )}
      </AnimatePresence>
    </motion.section>
  );
}

/**
 * Keep NumberFlow mounted across idle, editing, and result states so AC,
 * +/-, digit entry, and evaluations all animate smoothly. Fall back to exact
 * string rendering only when literal characters cannot survive JS number
 * round-tripping (trailing decimal, trailing fractional zero, -0, or >15 digits).
 */
function toAnimatableNumber(display: string): number | null {
  if (display === '-0' || display.endsWith('.')) return null;
  if (display.includes('.') && display.endsWith('0')) return null;

  const digitsOnly = display.replace(/[^0-9]/g, '');
  if (digitsOnly.length === 0 || digitsOnly.length > MAX_SAFE_ANIMATED_DIGITS) {
    return null;
  }

  const num = Number(display);
  if (!Number.isFinite(num) || String(num) !== display) {
    return null;
  }
  return num;
}

function formatErrorCode(code: string | null): string {
  return (code ?? 'ERROR').replace(/_/g, ' ');
}
