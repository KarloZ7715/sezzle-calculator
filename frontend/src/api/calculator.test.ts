import { describe, expect, it, vi } from 'vitest';
import { ApiError, RequestGate, createCalculatorClient } from './calculator';

function jsonResponse(body: unknown, status = 200, contentType = 'application/json'): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': contentType },
  });
}

describe('createCalculatorClient', () => {
  it('posts typed JSON payload and returns exact string result', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({ operation: 'add', result: '0.3' }),
    );
    const client = createCalculatorClient({
      baseUrl: 'http://localhost:8080/',
      fetchImpl: fetchMock,
    });

    const res = await client.calculate('add', { a: '0.1', b: '0.2' });

    expect(res).toEqual({ operation: 'add', result: '0.3' });
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8080/api/v1/operations/add',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ a: '0.1', b: '0.2' }),
      }),
    );
  });

  it('maps RFC 9457 Problem Details into ApiError', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse(
        {
          type: 'urn:sezzle-calc:error:division-by-zero',
          title: 'Division by zero',
          status: 422,
          detail: 'cannot divide by zero',
          code: 'DIVISION_BY_ZERO',
          request_id: 'req_abc',
        },
        422,
        'application/problem+json',
      ),
    );
    const client = createCalculatorClient({ fetchImpl: fetchMock });

    await expect(
      client.calculate('divide', { dividend: '10', divisor: '0' }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      code: 'DIVISION_BY_ZERO',
      status: 422,
      detail: 'cannot divide by zero',
      requestId: 'req_abc',
    });
  });

  it('throws ApiError on malformed 200 payload', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ unexpected: true }));
    const client = createCalculatorClient({ fetchImpl: fetchMock });

    await expect(client.calculate('sqrt', { value: '9' })).rejects.toBeInstanceOf(ApiError);
  });

  it('aborts request when caller signal aborts', async () => {
    const fetchMock = vi.fn<typeof fetch>((_input, init) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
    });

    const client = createCalculatorClient({ fetchImpl: fetchMock });
    const controller = new AbortController();
    const promise = client.calculate('power', { base: '2', exponent: '8' }, controller.signal);
    controller.abort();

    await expect(promise).rejects.toThrow('Aborted');
  });

  it('aborts request on timeout', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn<typeof fetch>((_input, init) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(init.signal?.reason ?? new DOMException('Timed out', 'TimeoutError'));
        });
      });
    });

    const client = createCalculatorClient({ fetchImpl: fetchMock, timeoutMs: 50 });
    const promise = client.calculate('sqrt', { value: '9' });
    vi.advanceTimersByTime(60);

    await expect(promise).rejects.toThrow('Request timed out');
    vi.useRealTimers();
  });
});

describe('RequestGate', () => {
  it('cancels prior request and invalidates older ids', () => {
    const gate = new RequestGate();
    const first = gate.next();
    expect(gate.isLatest(first.id)).toBe(true);
    expect(first.signal.aborted).toBe(false);

    const second = gate.next();
    expect(first.signal.aborted).toBe(true);
    expect(gate.isLatest(first.id)).toBe(false);
    expect(gate.isLatest(second.id)).toBe(true);

    gate.cancel();
    expect(second.signal.aborted).toBe(true);
  });
});
