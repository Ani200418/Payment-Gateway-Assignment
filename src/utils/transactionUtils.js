import { detectCardType, lastFour } from './cardUtils';

export const MAX_ATTEMPTS = 3;
export const GATEWAY_TIMEOUT_MS = 6000;

export const TX_STATUS = {
  IDLE: 'idle',
  PROCESSING: 'processing',
  SUCCESS: 'success',
  FAILED: 'failed',
  TIMEOUT: 'timeout',
};

/** Unique transaction ID. Generated once per transaction, never per attempt. */
export function generateTransactionId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback for insecure contexts (e.g. http on a LAN address) where randomUUID is unavailable.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export const canRetry = (attempts) => attempts < MAX_ATTEMPTS;

/**
 * Build the history record for a new transaction.
 * Only the card network and last four digits are kept. The full number and CVV are never stored.
 */
export function createTransactionRecord({ id, values, now = Date.now() }) {
  return {
    id,
    amount: Number(values.amount),
    currency: values.currency,
    status: TX_STATUS.PROCESSING,
    cardholderName: values.name.trim(),
    cardType: detectCardType(values.cardNumber),
    cardLast4: lastFour(values.cardNumber),
    attempts: 0,
    failureReason: null,
    createdAt: now,
    timestamp: now,
    attemptLog: [],
  };
}

/** Mark the start of a new attempt on the SAME record (same id, no new history entry). */
export function startAttempt(tx, now = Date.now()) {
  return {
    ...tx,
    attempts: tx.attempts + 1,
    status: TX_STATUS.PROCESSING,
    failureReason: null,
    timestamp: now,
  };
}

/** Record the outcome of the current attempt on the same record. */
export function finishAttempt(tx, { status, reason = null }, now = Date.now()) {
  return {
    ...tx,
    status,
    failureReason: status === TX_STATUS.SUCCESS ? null : reason,
    timestamp: now,
    attemptLog: [
      ...(tx.attemptLog ?? []),
      { attempt: tx.attempts, status, reason: reason ?? null, at: now },
    ],
  };
}

/**
 * A page refresh while a payment was in flight leaves a record stuck on "processing".
 * On load we close it out as failed so history never shows a payment that is processing forever.
 */
export function recoverInterrupted(tx, now = Date.now()) {
  if (tx.status !== TX_STATUS.PROCESSING) return tx;
  return finishAttempt(
    tx,
    {
      status: TX_STATUS.FAILED,
      reason: 'The page was closed or refreshed before the payment finished.',
    },
    now,
  );
}

/** Whitelist the fields we persist, so nothing sensitive can sneak into localStorage. */
export function toStoredTransaction(tx) {
  return {
    id: tx.id,
    amount: tx.amount,
    currency: tx.currency,
    status: tx.status,
    cardholderName: tx.cardholderName,
    cardType: tx.cardType,
    cardLast4: tx.cardLast4,
    attempts: tx.attempts,
    failureReason: tx.failureReason,
    createdAt: tx.createdAt,
    timestamp: tx.timestamp,
    attemptLog: (tx.attemptLog ?? []).map(({ attempt, status, reason, at }) => ({
      attempt,
      status,
      reason,
      at,
    })),
  };
}
