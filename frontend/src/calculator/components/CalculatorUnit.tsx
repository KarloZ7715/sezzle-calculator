import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import type { CalculatorClient } from '../../api/calculator';
import { useCalculator } from '../useCalculator';
import { useKeyboard } from '../useKeyboard';
import { ChassisBezel } from './ChassisBezel';
import { FlexBay } from './FlexBay';
import { Keypad } from './Keypad';
import { OledDisplay } from './OledDisplay';
import { FEED_SPRING, TapeDrawer } from './TapeDrawer';

export type ChassisFinish = 'graphite' | 'titanium';

interface CalculatorUnitProps {
  client?: CalculatorClient;
}

const FINISH_OPTIONS: { id: ChassisFinish; label: string }[] = [
  { id: 'graphite', label: 'Graphite' },
  { id: 'titanium', label: 'Titanium' },
];

// Exact half of --tape-w (252px) so the unit + open tape re-center smoothly via GPU transform only.
const DESKTOP_TAPE_SHIFT_X = -126;

function useIsCompactViewport(): boolean {
  const [compact, setCompact] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 680px)').matches
      : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 680px)');
    const onChange = (e: MediaQueryListEvent) => setCompact(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return compact;
}

export function CalculatorUnit({ client }: CalculatorUnitProps) {
  const calc = useCalculator(client);
  const [finish, setFinish] = useState<ChassisFinish>('graphite');
  const [tapeOpen, setTapeOpen] = useState(false);
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const pressTimerRef = useRef<number | null>(null);
  const isCompact = useIsCompactViewport();

  const triggerVisualKey = useCallback((keyId: string) => {
    setPressedKey(keyId);
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
    }
    pressTimerRef.current = window.setTimeout(() => {
      setPressedKey(null);
      pressTimerRef.current = null;
    }, 115);
  }, []);

  useEffect(() => {
    return () => {
      if (pressTimerRef.current !== null) {
        window.clearTimeout(pressTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
    if (meta) {
      meta.content = finish === 'graphite' ? 'dark' : 'light';
    }
  }, [finish]);

  const toggleTape = useCallback(() => {
    setTapeOpen((prev) => !prev);
  }, []);

  const keyboardHandlers = useMemo(
    () => ({
      onDigit: calc.inputDigit,
      onDecimal: calc.inputDecimal,
      onToggleSign: calc.toggleSign,
      onBackspace: calc.backspace,
      onClear: calc.clear,
      onBinaryOp: calc.selectBinaryOp,
      onEvaluate: () => {
        void calc.evaluate();
      },
      onSqrt: () => {
        void calc.evaluateSqrt();
      },
      onToggleTape: toggleTape,
      onKeyPressVisual: triggerVisualKey,
    }),
    [calc, toggleTape, triggerVisualKey],
  );

  useKeyboard(keyboardHandlers);

  return (
    <MotionConfig reducedMotion="user">
      <main className="studio-stage" data-finish={finish}>
        <h1 className="sr-only">Sezzle Calculator</h1>
        <div className="finish-bar" role="group" aria-label="Chassis finish">
          {FINISH_OPTIONS.map((opt) => {
            const active = finish === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                className={`finish-pill ${active ? 'is-active' : ''}`}
                onClick={() => setFinish(opt.id)}
                aria-pressed={active}
              >
                {active && (
                  <motion.span
                    layoutId="finish-thumb"
                    className="finish-thumb"
                    transition={{ type: 'spring', stiffness: 520, damping: 36, bounce: 0 }}
                  />
                )}
                <span className="finish-pill-label">{opt.label}</span>
              </button>
            );
          })}
        </div>

        <div className="desk-anchor">
          <motion.div
            className="unit-stage"
            animate={{ x: !isCompact && tapeOpen ? DESKTOP_TAPE_SHIFT_X : 0 }}
            transition={FEED_SPRING}
          >
            <div className="chassis-shadow-wrap">
              <section className="chassis" aria-label="Sezzle Calculator">
                <svg className="chassis-grain" aria-hidden="true">
                  <filter id="chassis-grain-filter">
                    <feTurbulence
                      type="fractalNoise"
                      baseFrequency="0.9"
                      numOctaves="2"
                      stitchTiles="stitch"
                    />
                  </filter>
                  <rect width="100%" height="100%" filter="url(#chassis-grain-filter)" />
                </svg>

                <ChassisBezel />

                <header className="top-bay">
                  <FlexBay status={calc.state.status} resultId={calc.history[0]?.id ?? 0} />

                  <div className="tape-switch-wrap">
                    <span className="tape-switch-label" aria-hidden="true">
                      TAPE
                    </span>
                    <div className="tape-switch-bezel">
                      <button
                        type="button"
                        className="tape-switch"
                        onClick={toggleTape}
                        aria-expanded={tapeOpen}
                        aria-label="Toggle calculation history tape"
                      >
                        <motion.span
                          className="tape-switch-lever"
                          animate={{ y: tapeOpen ? 14 : 0 }}
                          transition={{ type: 'spring', stiffness: 480, damping: 32, bounce: 0 }}
                        >
                          <span className="tape-switch-shaft" aria-hidden="true" />
                          <span className="tape-switch-bat" aria-hidden="true" />
                        </motion.span>
                      </button>
                    </div>
                    <span className={`tape-jewel ${tapeOpen ? 'is-on' : ''}`} aria-hidden="true" />
                  </div>
                </header>

                <OledDisplay state={calc.state} />

                <Keypad
                  activeOperator={calc.state.operator}
                  pressedKey={pressedKey}
                  disabled={calc.state.status === 'evaluating'}
                  onDigit={calc.inputDigit}
                  onDecimal={calc.inputDecimal}
                  onToggleSign={calc.toggleSign}
                  onBackspace={calc.backspace}
                  onClear={calc.clear}
                  onBinaryOp={calc.selectBinaryOp}
                  onEvaluate={() => void calc.evaluate()}
                  onSqrt={() => void calc.evaluateSqrt()}
                />
              </section>
            </div>

            <TapeDrawer
              open={tapeOpen}
              isCompact={isCompact}
              entries={calc.history}
              onRecall={calc.recallEntry}
              onClear={calc.clearHistory}
            />
          </motion.div>
        </div>
      </main>
    </MotionConfig>
  );
}
