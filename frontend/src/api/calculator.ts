export type BinaryOperation =
  | 'add'
  | 'subtract'
  | 'multiply'
  | 'divide'
  | 'power'
  | 'percentage';

export type UnaryOperation = 'sqrt';
export type OperationName = BinaryOperation | UnaryOperation;

export interface OperationRequestMap {
  add: { a: string; b: string };
  subtract: { a: string; b: string };
  multiply: { a: string; b: string };
  divide: { dividend: string; divisor: string };
  power: { base: string; exponent: string };
  sqrt: { value: string };
  percentage: { value: string; percent: string };
}

export interface OperationResponse<Op extends OperationName = OperationName> {
  operation: Op;
  result: string;
}

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  code: string;
  request_id?: string;
}

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly detail: string;
  readonly requestId?: string;

  constructor(problem: ProblemDetails) {
    super(problem.detail || problem.title);
    this.name = 'ApiError';
    this.code = problem.code;
    this.status = problem.status;
    this.detail = problem.detail;
    this.requestId = problem.request_id;
  }
}

export interface CalculatorClientOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export interface CalculatorClient {
  calculate<Op extends OperationName>(
    operation: Op,
    payload: OperationRequestMap[Op],
    signal?: AbortSignal,
  ): Promise<OperationResponse<Op>>;
}

const DEFAULT_TIMEOUT_MS = 8000;

export function createCalculatorClient(
  options: CalculatorClientOptions = {},
): CalculatorClient {
  const baseUrl = (options.baseUrl ?? '').replace(/\/+$/, '');
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  return {
    async calculate<Op extends OperationName>(
      operation: Op,
      payload: OperationRequestMap[Op],
      callerSignal?: AbortSignal,
    ): Promise<OperationResponse<Op>> {
      const controller = new AbortController();
      const onCallerAbort = () => controller.abort(callerSignal?.reason);

      if (callerSignal?.aborted) {
        controller.abort(callerSignal.reason);
      } else {
        callerSignal?.addEventListener('abort', onCallerAbort, { once: true });
      }

      const timer = setTimeout(() => {
        controller.abort(new DOMException('Request timed out', 'TimeoutError'));
      }, timeoutMs);

      try {
        const response = await fetchImpl(`${baseUrl}/api/v1/operations/${operation}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        const text = await response.text();
        const parsed = parseJSON(text);

        if (!response.ok) {
          throw toApiError(response.status, parsed);
        }

        if (!isOperationResponse<Op>(parsed)) {
          throw new ApiError({
            type: 'urn:sezzle-calc:error:invalid-response',
            title: 'Invalid server response',
            status: response.status,
            detail: 'Server returned an unexpected response shape',
            code: 'INVALID_RESPONSE',
          });
        }

        return parsed;
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener('abort', onCallerAbort);
      }
    },
  };
}

/**
 * Tracks monotonic request IDs and aborts any previous in-flight request so
 * rapid inputs or operator changes cannot overwrite newer state.
 */
export class RequestGate {
  private seq = 0;
  private activeController: AbortController | null = null;

  next(): { id: number; signal: AbortSignal } {
    this.cancel();
    this.seq += 1;
    this.activeController = new AbortController();
    return { id: this.seq, signal: this.activeController.signal };
  }

  isLatest(id: number): boolean {
    return id === this.seq;
  }

  cancel(): void {
    this.activeController?.abort();
    this.activeController = null;
  }
}

function parseJSON(raw: string): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function isOperationResponse<Op extends OperationName>(
  value: unknown,
): value is OperationResponse<Op> {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return typeof record.operation === 'string' && typeof record.result === 'string';
}

function toApiError(status: number, body: unknown): ApiError {
  if (typeof body === 'object' && body !== null) {
    const p = body as Partial<ProblemDetails>;
    if (typeof p.code === 'string' && typeof p.title === 'string') {
      return new ApiError({
        type: p.type ?? 'about:blank',
        title: p.title,
        status: p.status ?? status,
        detail: p.detail ?? p.title,
        code: p.code,
        request_id: p.request_id,
      });
    }
  }
  return new ApiError({
    type: 'about:blank',
    title: 'Request failed',
    status,
    detail: `Server responded with status ${status}`,
    code: 'HTTP_ERROR',
  });
}
