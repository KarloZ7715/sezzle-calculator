import { describe, expect, it } from 'vitest';
import {
  MAX_INPUT_LENGTH,
  buildBinaryOperation,
  buildSqrtOperation,
  initialState,
  reduce,
  type CalculatorAction,
  type CalculatorState,
} from './machine';

function run(actions: CalculatorAction[], start: CalculatorState = initialState): CalculatorState {
  return actions.reduce(reduce, start);
}

describe('calculator state machine', () => {
  it('builds numbers, prevents duplicate decimals, and enforces max length', () => {
    const state = run([
      { type: 'DIGIT', digit: '0' },
      { type: 'DECIMAL' },
      { type: 'DECIMAL' },
      { type: 'DIGIT', digit: '5' },
    ]);
    expect(state.display).toBe('0.5');
    expect(state.status).toBe('editing');

    const overflow = run(
      Array.from({ length: MAX_INPUT_LENGTH + 5 }, () => ({ type: 'DIGIT' as const, digit: '9' })),
    );
    expect(overflow.display).toHaveLength(MAX_INPUT_LENGTH);
  });

  it('toggles sign and handles backspace down to zero', () => {
    const neg = run([
      { type: 'DIGIT', digit: '9' },
      { type: 'TOGGLE_SIGN' },
    ]);
    expect(neg.display).toBe('-9');

    const back = reduce(neg, { type: 'BACKSPACE' });
    expect(back.display).toBe('0');
    expect(back.status).toBe('idle');

    const toggledAgain = run([
      { type: 'DIGIT', digit: '4' },
      { type: 'TOGGLE_SIGN' },
      { type: 'TOGGLE_SIGN' },
    ]);
    expect(toggledAgain.display).toBe('4');
  });

  it('allows switching binary operator before second operand is entered', () => {
    const state = run([
      { type: 'DIGIT', digit: '2' },
      { type: 'SELECT_BINARY_OP', operator: 'add' },
      { type: 'SELECT_BINARY_OP', operator: 'power' },
      { type: 'DIGIT', digit: '8' },
    ]);

    expect(state.firstOperand).toBe('2');
    expect(state.operator).toBe('power');
    expect(state.display).toBe('8');
    expect(buildBinaryOperation(state)).toEqual({
      operation: 'power',
      payload: { base: '2', exponent: '8' },
      expression: '2 ^ 8',
    });
  });

  it('chains a new operator directly from result and resets on new digit after result', () => {
    const afterResult = run([
      { type: 'DIGIT', digit: '1' },
      { type: 'DIGIT', digit: '0' },
      { type: 'SELECT_BINARY_OP', operator: 'add' },
      { type: 'DIGIT', digit: '5' },
      { type: 'REQUEST_START', requestId: 1, expression: '10 + 5' },
      { type: 'REQUEST_SUCCESS', requestId: 1, result: '15', expression: '10 + 5' },
    ]);
    expect(afterResult.status).toBe('result');
    expect(afterResult.display).toBe('15');

    const chained = run(
      [
        { type: 'SELECT_BINARY_OP', operator: 'multiply' },
        { type: 'DIGIT', digit: '2' },
      ],
      afterResult,
    );
    expect(buildBinaryOperation(chained)).toEqual({
      operation: 'multiply',
      payload: { a: '15', b: '2' },
      expression: '15 × 2',
    });

    const freshDigit = reduce(afterResult, { type: 'DIGIT', digit: '7' });
    expect(freshDigit.display).toBe('7');
    expect(freshDigit.operator).toBeNull();
    expect(freshDigit.status).toBe('editing');
  });

  it('clears error cleanly when typing a new digit or decimal', () => {
    const errored = run([
      { type: 'DIGIT', digit: '1' },
      { type: 'SELECT_BINARY_OP', operator: 'divide' },
      { type: 'DIGIT', digit: '0' },
      { type: 'REQUEST_START', requestId: 2, expression: '1 ÷ 0' },
      {
        type: 'REQUEST_ERROR',
        requestId: 2,
        code: 'DIVISION_BY_ZERO',
        message: 'cannot divide by zero',
      },
    ]);
    expect(errored.status).toBe('error');
    expect(errored.errorCode).toBe('DIVISION_BY_ZERO');

    const recovered = reduce(errored, { type: 'DIGIT', digit: '5' });
    expect(recovered.status).toBe('editing');
    expect(recovered.display).toBe('5');
    expect(recovered.errorMessage).toBeNull();
    expect(recovered.errorCode).toBeNull();

    const recoveredDecimal = reduce(errored, { type: 'DECIMAL' });
    expect(recoveredDecimal.display).toBe('0.');
    expect(recoveredDecimal.errorMessage).toBeNull();
  });

  it('ignores stale request completions and errors', () => {
    const evaluating = run([
      { type: 'DIGIT', digit: '2' },
      { type: 'REQUEST_START', requestId: 5, expression: '√(2)' },
    ]);

    const afterStaleSuccess = reduce(evaluating, {
      type: 'REQUEST_SUCCESS',
      requestId: 4,
      result: '999',
      expression: 'old',
    });
    expect(afterStaleSuccess.status).toBe('evaluating');
    expect(afterStaleSuccess.display).toBe('2');

    const afterStaleError = reduce(evaluating, {
      type: 'REQUEST_ERROR',
      requestId: 4,
      code: 'OVERFLOW',
      message: 'stale error',
    });
    expect(afterStaleError.status).toBe('evaluating');
    expect(afterStaleError.errorMessage).toBeNull();
  });

  it('builds semantic payloads for divide, percentage, and sqrt', () => {
    const pct = run([
      { type: 'DIGIT', digit: '2' },
      { type: 'DIGIT', digit: '0' },
      { type: 'DIGIT', digit: '0' },
      { type: 'SELECT_BINARY_OP', operator: 'percentage' },
      { type: 'DIGIT', digit: '1' },
      { type: 'DIGIT', digit: '5' },
    ]);
    expect(buildBinaryOperation(pct)).toEqual({
      operation: 'percentage',
      payload: { value: '200', percent: '15' },
      expression: '200 % 15',
    });

    const sqrtNeg = run([
      { type: 'DIGIT', digit: '9' },
      { type: 'TOGGLE_SIGN' },
    ]);
    expect(buildSqrtOperation(sqrtNeg)).toEqual({
      operation: 'sqrt',
      payload: { value: '-9' },
      expression: '√(-9)',
    });
  });
});
