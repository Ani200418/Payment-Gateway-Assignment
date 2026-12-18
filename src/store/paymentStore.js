import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { isAbortError, OUTCOME, processPayment } from '../services/mockGateway';
import { detectCardType, digitsOnly } from '../utils/cardUtils';
import {
  GATEWAY_TIMEOUT_MS,
  MAX_ATTEMPTS,
  TX_STATUS,
  createTransactionRecord,
  finishAttempt,
  generateTransactionId,
  recoverInterrupted,
  startAttempt,
  toStoredTransaction,
} from '../utils/transactionUtils';

export const STORAGE_KEY = 'paygate:transactions:v1';

const MESSAGES = {
  timeout:
    "The gateway didn't respond within 6 seconds, so we stopped waiting. Retrying uses the same transaction ID, so you won't be charged twice.",
  service: 'Something went wrong on our side while contacting the gateway. Please try again.',
  cancelled: 'The payment was cancelled before it completed.',
};

// Module-level guards (not React state) so a double click can never slip through before a re-render.
let inFlight = false;
let activeRun = null; // { controller, timer, timedOut, cancelled }

const initialLiveState = {
  status: TX_STATUS.IDLE,
  currentTransactionId: null,
  currentAttempt: 0,
  result: null, // { reason, code } for failed/timeout, { gatewayRef } for success
  activePayload: null, // kept in memory only, never persisted. Lets "Retry" work without re-entering the form.
  selectedTransactionId: null,
};

export const usePaymentStore = create()(
  persist(
    (set, get) => {
      const updateTransaction = (id, updater) =>
        set((state) => ({
          transactions: state.transactions.map((tx) => (tx.id === id ? updater(tx) : tx)),
        }));

      /** Runs ONE attempt for the current transaction. Retries call this again with the same id. */
      async function runAttempt() {
        const { currentTransactionId: id, activePayload: payload } = get();
        const tx = get().transactions.find((t) => t.id === id);
        if (!tx || !payload) return;

        inFlight = true;
        const attempt = tx.attempts + 1;

        updateTransaction(id, (t) => startAttempt(t));
        set({ status: TX_STATUS.PROCESSING, currentAttempt: attempt, result: null });

        const controller = new AbortController();
        const run = { controller, timer: null, timedOut: false, cancelled: false };
        run.timer = setTimeout(() => {
          run.timedOut = true;
          controller.abort();
        }, GATEWAY_TIMEOUT_MS);
        activeRun = run;

        let outcome;
        try {
          const response = await processPayment(
            { ...payload, transactionId: id, attempt },
            controller.signal,
          );

          if (response.status === OUTCOME.SUCCESS) {
            outcome = { status: TX_STATUS.SUCCESS, result: { gatewayRef: response.gatewayRef } };
          } else if (response.status === OUTCOME.FAILED) {
            outcome = {
              status: TX_STATUS.FAILED,
              reason: response.reason,
              result: { reason: response.reason, code: response.code },
            };
          } else {
            outcome = {
              status: TX_STATUS.TIMEOUT,
              reason: MESSAGES.timeout,
              result: { reason: MESSAGES.timeout, code: 'TIMEOUT' },
            };
          }
        } catch (error) {
          if (isAbortError(error) && run.timedOut) {
            outcome = {
              status: TX_STATUS.TIMEOUT,
              reason: MESSAGES.timeout,
              result: { reason: MESSAGES.timeout, code: 'TIMEOUT' },
            };
          } else if (isAbortError(error)) {
            outcome = {
              status: TX_STATUS.FAILED,
              reason: MESSAGES.cancelled,
              result: { reason: MESSAGES.cancelled, code: 'CANCELLED' },
            };
          } else {
            outcome = {
              status: TX_STATUS.FAILED,
              reason: MESSAGES.service,
              result: { reason: MESSAGES.service, code: 'SERVICE_ERROR' },
            };
          }
        } finally {
          clearTimeout(run.timer);
          if (activeRun === run) activeRun = null;
          inFlight = false;
        }

        updateTransaction(id, (t) =>
          finishAttempt(t, { status: outcome.status, reason: outcome.reason }),
        );

        const finished =
          outcome.status === TX_STATUS.SUCCESS || attempt >= MAX_ATTEMPTS;
        set({
          status: outcome.status,
          result: outcome.result,
          // Drop the in-memory card details as soon as no further attempt is possible.
          activePayload: finished ? null : get().activePayload,
        });
      }

      return {
        ...initialLiveState,
        transactions: [],

        /** Start a brand-new transaction. The id is generated here, exactly once. */
        async submitPayment(values) {
          if (inFlight || get().status === TX_STATUS.PROCESSING) {
            return { started: false, reason: 'duplicate' };
          }
          inFlight = true; // claim the lock synchronously, before any await

          const id = generateTransactionId();
          const record = createTransactionRecord({ id, values });
          set((state) => ({
            transactions: [record, ...state.transactions],
            currentTransactionId: id,
            currentAttempt: 0,
            result: null,
            activePayload: {
              cardholderName: record.cardholderName,
              cardNumber: digitsOnly(values.cardNumber),
              cardType: detectCardType(values.cardNumber),
              expiry: values.expiry,
              cvv: values.cvv,
              amount: record.amount,
              currency: record.currency,
            },
          }));

          inFlight = false;
          await runAttempt();
          return { started: true, transactionId: id };
        },

        /** Retry the current transaction. Same id, same record, next attempt. */
        async retryPayment() {
          const { status, currentTransactionId, currentAttempt, activePayload } = get();
          const retryable = status === TX_STATUS.FAILED || status === TX_STATUS.TIMEOUT;
          if (inFlight || !retryable || !currentTransactionId || !activePayload) {
            return { started: false, reason: 'not-retryable' };
          }
          if (currentAttempt >= MAX_ATTEMPTS) {
            return { started: false, reason: 'max-attempts' };
          }
          await runAttempt();
          return { started: true, transactionId: currentTransactionId };
        },

        /** Cancel the in-flight request (used on unmount). Clears the timer and aborts the signal. */
        abortActivePayment() {
          if (!activeRun) return;
          activeRun.cancelled = true;
          clearTimeout(activeRun.timer);
          activeRun.controller.abort();
        },

        /** Leave the result screen and get ready for a new payment. */
        resetPayment() {
          if (get().status === TX_STATUS.PROCESSING) return;
          set({ ...initialLiveState, selectedTransactionId: get().selectedTransactionId });
        },

        selectTransaction: (id) => set({ selectedTransactionId: id }),
        closeTransaction: () => set({ selectedTransactionId: null }),
        clearHistory: () => set({ transactions: [] }),
      };
    },
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Only the sanitized history is persisted. Live payment state and card details stay in memory.
      partialize: (state) => ({ transactions: state.transactions.map(toStoredTransaction) }),
      merge: (persisted, current) => ({
        ...current,
        transactions: Array.isArray(persisted?.transactions)
          ? persisted.transactions.map((tx) => recoverInterrupted(tx))
          : current.transactions,
      }),
    },
  ),
);

/** Test helper: reset module-level guards and store state. */
export function __resetPaymentStoreForTests() {
  inFlight = false;
  activeRun = null;
  usePaymentStore.setState({ ...initialLiveState, transactions: [] });
}
