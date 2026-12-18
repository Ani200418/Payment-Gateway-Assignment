import { useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { usePaymentStore } from '../store/paymentStore';
import { MAX_ATTEMPTS, TX_STATUS, canRetry } from '../utils/transactionUtils';

/**
 * Thin hook between components and the payment store.
 * Aborts any in-flight request when the host component unmounts, so no
 * timers or stale state updates are left behind.
 */
export function usePayment() {
  const state = usePaymentStore(
    useShallow((s) => ({
      status: s.status,
      currentTransactionId: s.currentTransactionId,
      currentAttempt: s.currentAttempt,
      result: s.result,
      transactions: s.transactions,
      submitPayment: s.submitPayment,
      retryPayment: s.retryPayment,
      resetPayment: s.resetPayment,
      abortActivePayment: s.abortActivePayment,
    })),
  );

  const { abortActivePayment } = state;
  useEffect(() => () => abortActivePayment(), [abortActivePayment]);

  const currentTransaction =
    state.transactions.find((tx) => tx.id === state.currentTransactionId) ?? null;

  return {
    ...state,
    currentTransaction,
    maxAttempts: MAX_ATTEMPTS,
    isProcessing: state.status === TX_STATUS.PROCESSING,
    canRetry:
      (state.status === TX_STATUS.FAILED || state.status === TX_STATUS.TIMEOUT) &&
      canRetry(state.currentAttempt),
  };
}
