/**
 * Mock payment gateway. No network calls, no real payment SDK.
 *
 * Outcome probabilities (per call):
 *   60%  success  -> resolves after ~2s
 *   25%  failed   -> resolves after ~2s with a readable reason
 *   15%  timeout  -> would respond after 8s (the UI aborts at 6s)
 *
 * Supports AbortController: aborting clears the pending timer and rejects
 * with an AbortError, so nothing is left running in the background.
 */

export const OUTCOME = { SUCCESS: 'success', FAILED: 'failed', TIMEOUT: 'timeout' };

export const OUTCOME_THRESHOLDS = { success: 0.6, failed: 0.85 }; // 0-0.60 / 0.60-0.85 / 0.85-1

export const GATEWAY_DELAYS = {
  baseMs: 1800, // success/failed land between 1.8s and 2.2s
  jitterMs: 400,
  timeoutMs: 8000, // the "slow" response that the frontend cancels at 6s
};

export const FAILURE_REASONS = [
  { code: 'INSUFFICIENT_FUNDS', message: 'Insufficient funds in the account.' },
  { code: 'CARD_DECLINED', message: 'Your card was declined by the issuing bank.' },
  { code: 'AUTH_FAILED', message: 'Bank authorization failed. Please try again.' },
];

export class GatewayAbortError extends Error {
  constructor(message = 'The payment request was cancelled.') {
    super(message);
    this.name = 'AbortError';
  }
}

export const isAbortError = (error) => error?.name === 'AbortError';

export function pickOutcome(random = Math.random()) {
  if (random < OUTCOME_THRESHOLDS.success) return OUTCOME.SUCCESS;
  if (random < OUTCOME_THRESHOLDS.failed) return OUTCOME.FAILED;
  return OUTCOME.TIMEOUT;
}

// Idempotency: a transaction that already succeeded is never charged a second time.
const settledPayments = new Map();

export function resetMockGateway() {
  settledPayments.clear();
}

/**
 * @param {{ transactionId: string, attempt?: number, amount: number, currency: string }} payload
 * @param {AbortSignal} [signal]
 * @param {{ random?: () => number, delays?: Partial<typeof GATEWAY_DELAYS> }} [options]
 * @returns {Promise<{ status: string, transactionId: string, gatewayRef?: string, reason?: string, code?: string, duplicate?: boolean }>}
 */
export function processPayment(payload, signal, options = {}) {
  const random = options.random ?? Math.random;
  const delays = { ...GATEWAY_DELAYS, ...options.delays };

  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new GatewayAbortError());
      return;
    }

    const { transactionId } = payload;
    const already = settledPayments.get(transactionId);
    const outcome = already ? OUTCOME.SUCCESS : pickOutcome(random());

    const delay =
      outcome === OUTCOME.TIMEOUT
        ? delays.timeoutMs
        : delays.baseMs + random() * delays.jitterMs;

    let timer = null;

    const onAbort = () => {
      clearTimeout(timer);
      reject(new GatewayAbortError());
    };

    timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);

      if (outcome === OUTCOME.SUCCESS) {
        const gatewayRef = already ?? `SIM-${transactionId.slice(0, 8).toUpperCase()}`;
        settledPayments.set(transactionId, gatewayRef);
        resolve({
          status: OUTCOME.SUCCESS,
          transactionId,
          gatewayRef,
          duplicate: Boolean(already),
        });
      } else if (outcome === OUTCOME.FAILED) {
        const reason = FAILURE_REASONS[Math.floor(random() * FAILURE_REASONS.length)];
        resolve({
          status: OUTCOME.FAILED,
          transactionId,
          code: reason.code,
          reason: reason.message,
        });
      } else {
        resolve({
          status: OUTCOME.TIMEOUT,
          transactionId,
          reason: 'The gateway took too long to respond.',
        });
      }
    }, delay);

    signal?.addEventListener('abort', onAbort, { once: true });
  });
}
