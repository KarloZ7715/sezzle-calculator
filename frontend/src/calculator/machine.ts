import type { BinaryOperation, OperationName, OperationRequestMap } from '../api/calculator';

export const MAX_INPUT_LENGTH = 32;

export type CalculatorStatus = 'idle' | 'editing' | 'evaluating' | 'result' | 'error';

export interface OperationMeta {
  name: OperationName;
  symbol: string;
  firstLabel: string;
  secondLabel?: string;
}

export const OPERATIONS: Record<OperationName, OperationMeta> = {
  add: { name: 'add', symbol: '+', firstLabel: 'a', secondLabel: 'b' },
  subtract: { name: 'subtract', symbol: '−', firstLabel: 'a', secondLabel: 'b' },
  multiply: { name: 'multiply', symbol: '×', firstLabel: 'a', secondLabel: 'b' },
  divide: { name: 'divide', symbol: '÷', firstLabel: 'dividend', secondLabel: 'divisor' },
  power: { name: 'power', symbol: '^', firstLabel: 'base', secondLabel: 'exp' },
  percentage: { name: 'percentage', symbol: '%', firstLabel: 'value', secondLabel: 'percent' },
  sqrt: { name: 'sqrt', symbol: '√', firstLabel: 'value' },
};

export interface CalculatorState {
  status: CalculatorStatus;
  display: string;
  firstOperand: string | null;
  operator: BinaryOperation | null;
  awaitingSecondOperand: boolean;
  lastExpression: string;
  activeRequestId: number | null;
  errorMessage: string | null;
  errorCode: string | null;
}

export type CalculatorAction =
  | { type: 'DIGIT'; digit: string }
  | { type: 'DECIMAL' }
  | { type: 'TOGGLE_SIGN' }
  | { type: 'BACKSPACE' }
  | { type: 'CLEAR' }
  | { type: 'SELECT_BINARY_OP'; operator: BinaryOperation }
  | { type: 'RECALL_VALUE'; value: string; expression?: string }
  | { type: 'REQUEST_START'; requestId: number; expression: string }
  | { type: 'REQUEST_SUCCESS'; requestId: number; result: string; expression: string }
  | { type: 'REQUEST_ERROR'; requestId: number; code: string; message: string };

export const initialState: CalculatorState = {
  status: 'idle',
  display: '0',
  firstOperand: null,
  operator: null,
  awaitingSecondOperand: false,
  lastExpression: '',
  activeRequestId: null,
  errorMessage: null,
  errorCode: null,
};

export function reduce(state: CalculatorState, action: CalculatorAction): CalculatorState {
  switch (action.type) {
    case 'CLEAR':
      return { ...initialState };

    case 'DIGIT': {
      if (!/^[0-9]$/.test(action.digit)) {
        return state;
      }

      if (state.status === 'error' || state.status === 'result') {
        return {
          ...initialState,
          status: 'editing',
          display: action.digit,
        };
      }

      if (state.awaitingSecondOperand) {
        return {
          ...state,
          status: 'editing',
          display: action.digit,
          awaitingSecondOperand: false,
          errorMessage: null,
          errorCode: null,
        };
      }

      if (state.display.length >= MAX_INPUT_LENGTH) {
        return state;
      }

      const nextDisplay =
        state.display === '0'
          ? action.digit
          : state.display === '-0'
            ? `-${action.digit}`
            : state.display + action.digit;

      return {
        ...state,
        status: 'editing',
        display: nextDisplay,
        errorMessage: null,
        errorCode: null,
      };
    }

    case 'DECIMAL': {
      if (state.status === 'error' || state.status === 'result') {
        return {
          ...initialState,
          status: 'editing',
          display: '0.',
        };
      }

      if (state.awaitingSecondOperand) {
        return {
          ...state,
          status: 'editing',
          display: '0.',
          awaitingSecondOperand: false,
        };
      }

      if (state.display.includes('.') || state.display.length >= MAX_INPUT_LENGTH - 1) {
        return state;
      }

      return {
        ...state,
        status: 'editing',
        display: `${state.display}.`,
      };
    }

    case 'TOGGLE_SIGN': {
      if (state.status === 'error') {
        return { ...initialState };
      }

      if (state.awaitingSecondOperand) {
        return {
          ...state,
          status: 'editing',
          display: '-0',
          awaitingSecondOperand: false,
        };
      }

      if (state.display === '0') {
        return state;
      }

      const nextDisplay = state.display.startsWith('-')
        ? state.display.slice(1)
        : `-${state.display}`;

      return {
        ...state,
        status: 'editing',
        display: nextDisplay,
      };
    }

    case 'BACKSPACE': {
      if (state.status === 'error' || state.status === 'result') {
        return { ...initialState };
      }

      if (state.awaitingSecondOperand) {
        return state;
      }

      const trimmed = state.display.slice(0, -1);
      const nextDisplay = trimmed === '' || trimmed === '-' ? '0' : trimmed;
      return {
        ...state,
        status: nextDisplay === '0' && !state.operator ? 'idle' : 'editing',
        display: nextDisplay,
      };
    }

    case 'SELECT_BINARY_OP': {
      if (state.status === 'error') {
        return state;
      }

      // Allow switching the operator cleanly before the second operand is typed.
      if (state.operator && state.awaitingSecondOperand) {
        return {
          ...state,
          operator: action.operator,
        };
      }

      return {
        ...state,
        status: 'editing',
        firstOperand: normalizeOperand(state.display),
        operator: action.operator,
        awaitingSecondOperand: true,
        errorMessage: null,
        errorCode: null,
      };
    }

    case 'RECALL_VALUE': {
      if (state.operator && state.awaitingSecondOperand) {
        return {
          ...state,
          status: 'editing',
          display: action.value,
          awaitingSecondOperand: false,
          errorMessage: null,
          errorCode: null,
        };
      }
      return {
        ...initialState,
        status: 'result',
        display: action.value,
        lastExpression: action.expression ?? '',
      };
    }

    case 'REQUEST_START':
      return {
        ...state,
        status: 'evaluating',
        activeRequestId: action.requestId,
        lastExpression: action.expression,
        errorMessage: null,
        errorCode: null,
      };

    case 'REQUEST_SUCCESS': {
      if (state.activeRequestId !== action.requestId) {
        return state;
      }
      return {
        ...initialState,
        status: 'result',
        display: action.result,
        lastExpression: action.expression,
      };
    }

    case 'REQUEST_ERROR': {
      if (state.activeRequestId !== action.requestId) {
        return state;
      }
      return {
        ...state,
        status: 'error',
        activeRequestId: null,
        errorCode: action.code,
        errorMessage: action.message,
      };
    }
  }
}

export type PendingOperation = {
  [Op in OperationName]: {
    operation: Op;
    payload: OperationRequestMap[Op];
    expression: string;
  };
}[OperationName];

export function buildBinaryOperation(state: CalculatorState): PendingOperation | null {
  if (!state.operator || state.firstOperand === null) {
    return null;
  }

  const first = normalizeOperand(state.firstOperand);
  const second = normalizeOperand(state.display);
  const sym = OPERATIONS[state.operator].symbol;
  const expression = `${first} ${sym} ${second}`;

  switch (state.operator) {
    case 'add':
      return { operation: 'add', payload: { a: first, b: second }, expression };
    case 'subtract':
      return { operation: 'subtract', payload: { a: first, b: second }, expression };
    case 'multiply':
      return { operation: 'multiply', payload: { a: first, b: second }, expression };
    case 'divide':
      return { operation: 'divide', payload: { dividend: first, divisor: second }, expression };
    case 'power':
      return { operation: 'power', payload: { base: first, exponent: second }, expression };
    case 'percentage':
      return { operation: 'percentage', payload: { value: first, percent: second }, expression };
  }
}

export function buildSqrtOperation(state: CalculatorState): PendingOperation | null {
  if (state.status === 'error') {
    return null;
  }
  const value = normalizeOperand(state.display);
  return {
    operation: 'sqrt',
    payload: { value },
    expression: `√(${value})`,
  };
}

function normalizeOperand(raw: string): string {
  if (raw.endsWith('.')) {
    return raw.slice(0, -1) || '0';
  }
  if (raw === '-0') {
    return '0';
  }
  return raw;
}
