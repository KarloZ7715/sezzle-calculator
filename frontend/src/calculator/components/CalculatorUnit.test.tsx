import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError, type CalculatorClient, type OperationResponse } from '../../api/calculator';
import { CalculatorUnit } from './CalculatorUnit';
import { pickResultPattern } from './FlexBay';

function mockClient(
  impl: (
    op: string,
    payload: unknown,
    signal?: AbortSignal,
  ) => Promise<{ operation: string; result: string }>,
) {
  const spy = vi.fn(impl);
  const client: CalculatorClient = {
    calculate: (op, payload, signal) =>
      spy(op, payload, signal) as Promise<OperationResponse<typeof op>>,
  };
  return { client, spy };
}

describe('CalculatorUnit', () => {
  it('shows semantic operand pills and evaluates percentage via backend client', async () => {
    const user = userEvent.setup();
    const { client, spy } = mockClient(async (op) => ({
      operation: op,
      result: '30',
    }));

    render(<CalculatorUnit client={client} />);

    await user.click(screen.getByRole('button', { name: '2' }));
    await user.click(screen.getByRole('button', { name: '0' }));
    await user.click(screen.getByRole('button', { name: '0' }));
    await user.click(screen.getByRole('button', { name: 'Percentage' }));

    expect(screen.getByText('PERCENTAGE')).toBeInTheDocument();
    expect(screen.getByText('VALUE')).toBeInTheDocument();
    expect(screen.getByText('PERCENT')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '1' }));
    await user.click(screen.getByRole('button', { name: '5' }));
    await user.click(screen.getByRole('button', { name: 'Equals' }));

    await waitFor(() => {
      expect(screen.getByTestId('calculator-display')).toHaveTextContent('30');
    });

    expect(spy).toHaveBeenCalledWith(
      'percentage',
      { value: '200', percent: '15' },
      expect.any(AbortSignal),
    );
  });

  it('normalizes comma decimals from physical keyboard and evaluates on Enter', async () => {
    const user = userEvent.setup();
    const { client, spy } = mockClient(async (op) => ({
      operation: op,
      result: '0.3',
    }));

    render(<CalculatorUnit client={client} />);

    await user.keyboard('0,1+0,2{Enter}');

    await waitFor(() => {
      expect(screen.getByTestId('calculator-display')).toHaveTextContent('0.3');
    });

    expect(spy).toHaveBeenCalledWith('add', { a: '0.1', b: '0.2' }, expect.any(AbortSignal));
  });

  it('displays API errors inline and clears error when typing a new digit', async () => {
    const user = userEvent.setup();
    const { client } = mockClient(async () => {
      throw new ApiError({
        type: 'urn:sezzle-calc:error:division-by-zero',
        title: 'Division by zero',
        status: 422,
        detail: 'cannot divide by zero',
        code: 'DIVISION_BY_ZERO',
      });
    });

    render(<CalculatorUnit client={client} />);

    await user.keyboard('9/0{Enter}');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('cannot divide by zero');

    await user.keyboard('4');
    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
    expect(screen.getByTestId('calculator-display')).toHaveTextContent('4');
  });

  it('keeps tape collapsed by default, records results, recalls on click, and clears', async () => {
    const user = userEvent.setup();
    const { client } = mockClient(async (op) => ({
      operation: op,
      result: '256',
    }));

    render(<CalculatorUnit client={client} />);

    expect(screen.queryByLabelText('Calculation history tape')).not.toBeInTheDocument();

    await user.keyboard('2^8{Enter}');
    await waitFor(() => {
      expect(screen.getByTestId('calculator-display')).toHaveTextContent('256');
    });

    await user.click(screen.getByRole('button', { name: 'All clear' }));
    expect(screen.getByTestId('calculator-display')).toHaveTextContent('0');

    await user.click(screen.getByRole('button', { name: 'Toggle calculation history tape' }));
    const tape = screen.getByLabelText('Calculation history tape');
    expect(tape).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /2 \^ 8/i }));
    expect(screen.getByTestId('calculator-display')).toHaveTextContent('256');

    await user.click(screen.getByRole('button', { name: 'Clear history' }));
    expect(screen.getByText('EMPTY TAPE')).toBeInTheDocument();
  });

  it('switches between graphite and titanium chassis finishes', async () => {
    const user = userEvent.setup();
    const { client } = mockClient(async (op) => ({
      operation: op,
      result: '0',
    }));

    render(<CalculatorUnit client={client} />);

    const stage = screen.getByRole('main');
    expect(stage).toHaveAttribute('data-finish', 'graphite');

    await user.click(screen.getByRole('button', { name: 'Titanium' }));
    expect(stage).toHaveAttribute('data-finish', 'titanium');
  });

  it('supports sign toggle and unary sqrt evaluation', async () => {
    const user = userEvent.setup();
    const { client, spy } = mockClient(async () => {
      throw new ApiError({
        type: 'urn:sezzle-calc:error:negative-sqrt',
        title: 'Negative square root',
        status: 422,
        detail: 'cannot compute square root of a negative number',
        code: 'NEGATIVE_SQRT',
      });
    });

    render(<CalculatorUnit client={client} />);

    await user.click(screen.getByRole('button', { name: '9' }));
    await user.click(screen.getByRole('button', { name: 'Toggle sign' }));
    await user.click(screen.getByRole('button', { name: 'Square root' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'cannot compute square root of a negative number',
    );
    expect(spy).toHaveBeenCalledWith('sqrt', { value: '-9' }, expect.any(AbortSignal));
  });

  it('triggers reactive Glyph LED modes on result/error without consecutive pattern repeats', async () => {
    const user = userEvent.setup();
    const { client } = mockClient(async (op) => ({
      operation: op,
      result: '3',
    }));

    const { container } = render(<CalculatorUnit client={client} />);
    expect(container.querySelector('[data-glyph-mode]')).toBeNull();

    await user.keyboard('1+2{Enter}');
    await waitFor(() => {
      expect(container.querySelector('[data-glyph-mode="result"]')).not.toBeNull();
    });

    for (let seed = 0; seed < 16; seed += 1) {
      let prev = -1;
      for (let id = 1; id <= 20; id += 1) {
        const next = pickResultPattern(id, seed);
        expect(next).not.toBe(prev);
        prev = next;
      }
    }
  });
});
