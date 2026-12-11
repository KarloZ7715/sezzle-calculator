import type { CSSProperties } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { OPERATIONS, type CalculatorState } from '../machine';

interface OledDisplayProps {
  state: CalculatorState;
}

const PILL_SPRING = { type: 'spring' as const, duration: 0.24, bounce: 0 };
const SLOT_EASE = [0.22, 1, 0.36, 1] as const;

export function OledDisplay({ state }: OledDisplayProps) {
  const opMeta = state.operator ? OPERATIONS[state.operator] : null;
  const len = state.display.length;

  const readoutSizeClass =
    len > 22
      ? 'oled-readout--micro'
      : len > 15
        ? 'oled-readout--compact'
        : len > 10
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
              <OledDigits value={state.display} stagger={state.status === 'result'} />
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
 * Unified exact-string odometer display. Keeps one consistent baseline and height
 * across idle, editing, result, and tape recall for arbitrary-length decimals
 * without float64 conversion. Left-to-right slot keying keeps the typed prefix
 * still while incoming/deleted characters enter or exit smoothly and changed
 * slots roll along a 0-9 vertical wheel.
 */
function OledDigits({ value, stagger }: { value: string; stagger: boolean }) {
  const negative = value.startsWith('-');
  const body = negative ? value.slice(1) : value;

  return (
    <span className="oled-digits">
      <AnimatePresence mode="popLayout" initial={false}>
        {negative && (
          <motion.span
            key="sign"
            className="oled-punct-slot"
            initial={{ opacity: 0, y: '0.5em' }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: '-0.5em' }}
            transition={{ duration: 0.22, ease: SLOT_EASE }}
          >
            -
          </motion.span>
        )}
        {Array.from(body).map((ch, idx) => {
          const isDigit = ch >= '0' && ch <= '9';
          const delay = stagger ? Math.min(idx * 0.012, 0.16) : 0;

          if (isDigit) {
            return (
              <motion.span
                key={`d-${idx}`}
                className="oled-digit-slot"
                style={{ '--digit': Number(ch) } as CSSProperties}
                initial={{ opacity: 0, y: '0.6em' }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: '0.6em' }}
                transition={{ duration: 0.24, delay, ease: SLOT_EASE }}
              >
                <span className="sr-only">{ch}</span>
                <span className="oled-digit-wheel" aria-hidden="true" />
              </motion.span>
            );
          }

          return (
            <motion.span
              key={`p-${idx}-${ch}`}
              className="oled-punct-slot"
              initial={{ opacity: 0, y: '0.5em' }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: '0.5em' }}
              transition={{ duration: 0.22, delay, ease: SLOT_EASE }}
            >
              {ch}
            </motion.span>
          );
        })}
      </AnimatePresence>
    </span>
  );
}

function formatErrorCode(code: string | null): string {
  return (code ?? 'ERROR').replace(/_/g, ' ');
}
