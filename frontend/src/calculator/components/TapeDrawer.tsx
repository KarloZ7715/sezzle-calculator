import { AnimatePresence, motion } from 'motion/react';
import type { TapeEntry } from '../useCalculator';

interface TapeDrawerProps {
  open: boolean;
  isCompact: boolean;
  entries: TapeEntry[];
  onRecall: (entry: TapeEntry) => void;
  onClear: () => void;
}

export const FEED_SPRING = {
  type: 'spring' as const,
  stiffness: 320,
  damping: 34,
  bounce: 0,
};

export function TapeDrawer({ open, isCompact, entries, onRecall, onClear }: TapeDrawerProps) {
  return (
    <div className="tape-mask" aria-hidden={!open}>
      <AnimatePresence initial={false}>
        {open && (
          <motion.aside
            className="tape-drawer"
            aria-label="Calculation history tape"
            initial={isCompact ? { y: '-104%' } : { x: '-104%' }}
            animate={isCompact ? { y: '0%' } : { x: '0%' }}
            exit={isCompact ? { y: '-104%' } : { x: '-104%' }}
            transition={FEED_SPRING}
          >
            <div className="tape-perforation" aria-hidden="true" />

            <div className="tape-header">
              <span className="tape-title">
                TAPE · {String(entries.length).padStart(2, '0')}
              </span>
              {entries.length > 0 && (
                <button
                  type="button"
                  className="tape-clear"
                  onClick={onClear}
                  aria-label="Clear history"
                >
                  CLEAR
                </button>
              )}
            </div>

            {entries.length === 0 ? (
              <div className="tape-empty">
                <span>EMPTY TAPE</span>
                <span className="tape-empty-sub">Results feed here. Click any line to recall.</span>
              </div>
            ) : (
              <ol className="tape-list">
                <AnimatePresence initial={false}>
                  {entries.map((entry) => (
                    <motion.li
                      key={entry.id}
                      layout="position"
                      className="tape-item"
                      initial={{ opacity: 0, y: -12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.18, ease: 'easeOut' }}
                    >
                      <button
                        type="button"
                        className="tape-entry-btn"
                        onClick={() => onRecall(entry)}
                        title={`Recall ${entry.result}`}
                      >
                        <span className="tape-entry-top">
                          <span className="tape-index">
                            {String(entry.index).padStart(2, '0')}
                          </span>
                          <span className="tape-expr">{entry.expression}</span>
                        </span>
                        <span className="tape-entry-bottom">
                          <span className="tape-recall-hint" aria-hidden="true">
                            Recall ↵
                          </span>
                          <span className="tape-result">= {entry.result}</span>
                        </span>
                      </button>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ol>
            )}
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}
