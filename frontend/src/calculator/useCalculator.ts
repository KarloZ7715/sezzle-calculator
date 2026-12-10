import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  ApiError,
  RequestGate,
  createCalculatorClient,
  type BinaryOperation,
  type CalculatorClient,
  type OperationName,
} from '../api/calculator';
import {
  buildBinaryOperation,
  buildSqrtOperation,
  initialState,
  reduce,
  type CalculatorState,
  type PendingOperation,
} from './machine';

export interface TapeEntry {
  id: number;
  index: number;
  operation: OperationName;
  expression: string;
  result: string;
}

export interface UseCalculatorResult {
  state: CalculatorState;
  history: TapeEntry[];
  inputDigit: (digit: string) => void;
  inputDecimal: () => void;
  toggleSign: () => void;
  backspace: () => void;
  clear: () => void;
  selectBinaryOp: (op: BinaryOperation) => void;
  evaluate: () => Promise<void>;
  evaluateSqrt: () => Promise<void>;
  recallEntry: (entry: TapeEntry) => void;
  clearHistory: () => void;
}

const MAX_TAPE_ENTRIES = 25;

const defaultClient = createCalculatorClient({
  baseUrl: import.meta.env.VITE_API_BASE_URL ?? '',
});

export function useCalculator(client: CalculatorClient = defaultClient): UseCalculatorResult {
  const [state, dispatch] = useReducer(reduce, initialState);
  const [history, setHistory] = useState<TapeEntry[]>([]);
  const stateRef = useRef(state);
  const gateRef = useRef(new RequestGate());
  const entrySeqRef = useRef(0);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const gate = gateRef.current;
    return () => gate.cancel();
  }, []);

  const runOperation = useCallback(
    async (pending: PendingOperation) => {
      const { id, signal } = gateRef.current.next();
      dispatch({ type: 'REQUEST_START', requestId: id, expression: pending.expression });

      try {
        const res = await dispatchRequest(client, pending, signal);
        if (!gateRef.current.isLatest(id)) return;

        dispatch({
          type: 'REQUEST_SUCCESS',
          requestId: id,
          result: res.result,
          expression: pending.expression,
        });

        entrySeqRef.current += 1;
        const nextEntry: TapeEntry = {
          id: entrySeqRef.current,
          index: entrySeqRef.current,
          operation: pending.operation,
          expression: pending.expression,
          result: res.result,
        };
        setHistory((prev) => [nextEntry, ...prev].slice(0, MAX_TAPE_ENTRIES));
      } catch (err) {
        if (!gateRef.current.isLatest(id)) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;

        if (err instanceof ApiError) {
          dispatch({
            type: 'REQUEST_ERROR',
            requestId: id,
            code: err.code,
            message: err.detail || err.message,
          });
          return;
        }

        const isTimeout = err instanceof DOMException && err.name === 'TimeoutError';
        dispatch({
          type: 'REQUEST_ERROR',
          requestId: id,
          code: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
          message: isTimeout ? 'Request timed out' : 'Unable to reach calculation service',
        });
      }
    },
    [client],
  );

  const inputDigit = useCallback((digit: string) => {
    gateRef.current.cancel();
    dispatch({ type: 'DIGIT', digit });
  }, []);

  const inputDecimal = useCallback(() => {
    gateRef.current.cancel();
    dispatch({ type: 'DECIMAL' });
  }, []);

  const toggleSign = useCallback(() => {
    gateRef.current.cancel();
    dispatch({ type: 'TOGGLE_SIGN' });
  }, []);

  const backspace = useCallback(() => {
    gateRef.current.cancel();
    dispatch({ type: 'BACKSPACE' });
  }, []);

  const clear = useCallback(() => {
    gateRef.current.cancel();
    dispatch({ type: 'CLEAR' });
  }, []);

  const selectBinaryOp = useCallback((operator: BinaryOperation) => {
    gateRef.current.cancel();
    dispatch({ type: 'SELECT_BINARY_OP', operator });
  }, []);

  const evaluate = useCallback(async () => {
    const pending = buildBinaryOperation(stateRef.current);
    if (!pending) return;
    await runOperation(pending);
  }, [runOperation]);

  const evaluateSqrt = useCallback(async () => {
    const pending = buildSqrtOperation(stateRef.current);
    if (!pending) return;
    await runOperation(pending);
  }, [runOperation]);

  const recallEntry = useCallback((entry: TapeEntry) => {
    gateRef.current.cancel();
    dispatch({ type: 'RECALL_VALUE', value: entry.result, expression: entry.expression });
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    entrySeqRef.current = 0;
  }, []);

  return {
    state,
    history,
    inputDigit,
    inputDecimal,
    toggleSign,
    backspace,
    clear,
    selectBinaryOp,
    evaluate,
    evaluateSqrt,
    recallEntry,
    clearHistory,
  };
}

function dispatchRequest(
  client: CalculatorClient,
  pending: PendingOperation,
  signal: AbortSignal,
) {
  switch (pending.operation) {
    case 'add':
      return client.calculate('add', pending.payload, signal);
    case 'subtract':
      return client.calculate('subtract', pending.payload, signal);
    case 'multiply':
      return client.calculate('multiply', pending.payload, signal);
    case 'divide':
      return client.calculate('divide', pending.payload, signal);
    case 'power':
      return client.calculate('power', pending.payload, signal);
    case 'sqrt':
      return client.calculate('sqrt', pending.payload, signal);
    case 'percentage':
      return client.calculate('percentage', pending.payload, signal);
  }
}
