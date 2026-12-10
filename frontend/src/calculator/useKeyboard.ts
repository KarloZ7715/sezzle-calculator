import { useEffect } from 'react';
import type { BinaryOperation } from '../api/calculator';

export interface KeyboardHandlers {
  onDigit: (digit: string) => void;
  onDecimal: () => void;
  onToggleSign: () => void;
  onBackspace: () => void;
  onClear: () => void;
  onBinaryOp: (op: BinaryOperation) => void;
  onEvaluate: () => void;
  onSqrt: () => void;
  onToggleTape: () => void;
  onKeyPressVisual: (keyId: string) => void;
}

const BINARY_KEY_MAP: Record<string, { op: BinaryOperation; keyId: string }> = {
  '+': { op: 'add', keyId: 'add' },
  '-': { op: 'subtract', keyId: 'subtract' },
  '*': { op: 'multiply', keyId: 'multiply' },
  x: { op: 'multiply', keyId: 'multiply' },
  X: { op: 'multiply', keyId: 'multiply' },
  '/': { op: 'divide', keyId: 'divide' },
  '^': { op: 'power', keyId: 'power' },
  '%': { op: 'percentage', keyId: 'percentage' },
};

export function useKeyboard(handlers: KeyboardHandlers): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      const { key } = event;

      if (/^[0-9]$/.test(key)) {
        event.preventDefault();
        handlers.onKeyPressVisual(key);
        handlers.onDigit(key);
        return;
      }

      // Normalize both '.' and locale ',' to decimal point.
      if (key === '.' || key === ',') {
        event.preventDefault();
        handlers.onKeyPressVisual('.');
        handlers.onDecimal();
        return;
      }

      const bin = BINARY_KEY_MAP[key];
      if (bin) {
        event.preventDefault();
        handlers.onKeyPressVisual(bin.keyId);
        handlers.onBinaryOp(bin.op);
        return;
      }

      if (key === 'Enter' || key === '=') {
        event.preventDefault();
        handlers.onKeyPressVisual('equals');
        handlers.onEvaluate();
        return;
      }

      if (key === 'Backspace') {
        event.preventDefault();
        handlers.onKeyPressVisual('backspace');
        handlers.onBackspace();
        return;
      }

      if (key === 'Escape' || key === 'Delete') {
        event.preventDefault();
        handlers.onKeyPressVisual('clear');
        handlers.onClear();
        return;
      }

      if (key === 'r' || key === 'R') {
        event.preventDefault();
        handlers.onKeyPressVisual('sqrt');
        handlers.onSqrt();
        return;
      }

      if (key === 'n' || key === 'N') {
        event.preventDefault();
        handlers.onKeyPressVisual('sign');
        handlers.onToggleSign();
        return;
      }

      if (key === 't' || key === 'T') {
        event.preventDefault();
        handlers.onToggleTape();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlers]);
}
