import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetMockGateway } from '../src/services/mockGateway';
import { STORAGE_KEY, __resetPaymentStoreForTests, usePaymentStore } from '../src/store/paymentStore';

const values = {
  name: 'Alex Morgan',
  cardNumber: '4242 4242 4242 4242',
  expiry: '12/30',
  cvv: '123',
  amount: '1250.00',
  currency: 'INR',
};

// Math.random drives the gateway: <0.6 success, <0.85 failed, else timeout.
const roll = (value) => vi.spyOn(Math, 'random').mockReturnValue(value);
const SUCCESS = 0.1;
const FAIL = 0.7;
const TIMEOUT = 0.95;

const state = () => usePaymentStore.getState();

async function runFor(ms, promise) {
  await vi.advanceTimersByTimeAsync(ms);
  return promise;
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  resetMockGateway();
  __resetPaymentStoreForTests();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('payment lifecycle', () => {
  it('moves idle -> processing -> success and records one transaction', async () => {
    roll(SUCCESS);
    expect(state().status).toBe('idle');
    const promise = state().submitPayment(values);
    expect(state().status).toBe('processing');
    expect(state().currentAttempt).toBe(1);

    await runFor(2300, promise);
    expect(state().status).toBe('success');
    expect(state().transactions).toHaveLength(1);
    expect(state().transactions[0]).toMatchObject({ status: 'success', attempts: 1, amount: 1250, currency: 'INR' });
    expect(state().activePayload).toBeNull(); // card details dropped from memory once done
  });

  it('shows a failure with a readable reason', async () => {
    roll(FAIL);
    await runFor(2300, state().submitPayment(values));
    expect(state().status).toBe('failed');
    expect(state().result.reason).toMatch(/\w+/);
    expect(state().transactions[0].failureReason).toBe(state().result.reason);
  });

  it('cancels the request at 6 seconds and reports a timeout (gateway would answer at 8s)', async () => {
    roll(TIMEOUT);
    const promise = state().submitPayment(values);
    await vi.advanceTimersByTimeAsync(5900);
    expect(state().status).toBe('processing');
    await runFor(200, promise);
    expect(state().status).toBe('timeout');
    expect(state().result.code).toBe('TIMEOUT');
    expect(state().transactions[0].status).toBe('timeout');
    expect(vi.getTimerCount()).toBe(0); // gateway timer + frontend timer both cleaned up
  });
});

describe('retry and idempotency', () => {
  it('reuses the same transaction id and history entry on every retry', async () => {
    roll(FAIL);
    await runFor(2300, state().submitPayment(values));
    const id = state().currentTransactionId;
    expect(state().transactions).toHaveLength(1);

    await runFor(2300, state().retryPayment());
    expect(state().currentTransactionId).toBe(id);
    expect(state().currentAttempt).toBe(2);
    expect(state().transactions).toHaveLength(1);

    roll(SUCCESS);
    await runFor(2300, state().retryPayment());
    expect(state().status).toBe('success');
    expect(state().currentTransactionId).toBe(id);
    expect(state().transactions).toHaveLength(1);
    expect(state().transactions[0]).toMatchObject({ id, attempts: 3, status: 'success', failureReason: null });
    expect(state().transactions[0].attemptLog.map((e) => e.status)).toEqual(['failed', 'failed', 'success']);
  });

  it('allows at most 3 attempts, then disables retry', async () => {
    roll(FAIL);
    await runFor(2300, state().submitPayment(values));
    await runFor(2300, state().retryPayment());
    await runFor(2300, state().retryPayment());
    expect(state().currentAttempt).toBe(3);
    expect(state().status).toBe('failed');

    const result = await state().retryPayment();
    expect(result.started).toBe(false);
    expect(state().currentAttempt).toBe(3);
    expect(state().transactions[0].attempts).toBe(3);
    expect(state().activePayload).toBeNull();
  });

  it('supports retrying after a timeout', async () => {
    roll(TIMEOUT);
    await runFor(6100, state().submitPayment(values));
    expect(state().status).toBe('timeout');
    roll(SUCCESS);
    await runFor(2300, state().retryPayment());
    expect(state().status).toBe('success');
    expect(state().transactions).toHaveLength(1);
    expect(state().transactions[0].attempts).toBe(2);
  });

  it('ignores a second submit while one is processing (no duplicate requests)', async () => {
    roll(SUCCESS);
    const first = state().submitPayment(values);
    const second = await state().submitPayment(values);
    expect(second.started).toBe(false);
    await runFor(2300, first);
    expect(state().transactions).toHaveLength(1);
  });

  it('ignores retry while a request is in flight', async () => {
    roll(FAIL);
    await runFor(2300, state().submitPayment(values));
    const a = state().retryPayment();
    const b = await state().retryPayment();
    expect(b.started).toBe(false);
    await runFor(2300, a);
    expect(state().currentAttempt).toBe(2);
  });

  it('gives a new transaction a new id after reset', async () => {
    roll(SUCCESS);
    await runFor(2300, state().submitPayment(values));
    const first = state().currentTransactionId;
    state().resetPayment();
    await runFor(2300, state().submitPayment(values));
    expect(state().currentTransactionId).not.toBe(first);
    expect(state().transactions).toHaveLength(2);
  });
});

describe('cancellation', () => {
  it('aborts an in-flight request cleanly (e.g. on unmount) without leaving timers', async () => {
    roll(SUCCESS);
    const promise = state().submitPayment(values);
    state().abortActivePayment();
    await runFor(0, promise);
    expect(state().status).toBe('failed');
    expect(state().result.code).toBe('CANCELLED');
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('persistence and security', () => {
  it('persists history but never the full card number or CVV', async () => {
    roll(SUCCESS);
    await runFor(2300, state().submitPayment(values));
    const raw = localStorage.getItem(STORAGE_KEY);
    expect(raw).toBeTruthy();
    expect(raw).not.toContain('4242424242424242');
    expect(raw).not.toContain('4242 4242 4242 4242');
    expect(raw).not.toContain('"cvv"');
    expect(raw).not.toContain('"cardNumber"');
    expect(raw).not.toContain('12/30'); // expiry is not stored either
    expect(JSON.parse(raw).state.transactions[0].cardLast4).toBe('4242');
    expect(JSON.parse(raw).state).not.toHaveProperty('activePayload');
  });

  it('restores history after a refresh and closes out interrupted payments', async () => {
    roll(SUCCESS);
    await runFor(2300, state().submitPayment(values));
    // Simulate a refresh: wipe memory state, then rehydrate from what localStorage still holds.
    const snapshot = localStorage.getItem(STORAGE_KEY);
    usePaymentStore.setState({ transactions: [], status: 'idle', currentTransactionId: null });
    localStorage.setItem(STORAGE_KEY, snapshot); // setState re-persisted [], so restore the pre-refresh data
    await usePaymentStore.persist.rehydrate();
    expect(state().transactions).toHaveLength(1);
    expect(state().transactions[0].status).toBe('success');

    // A refresh in the middle of a payment leaves a "processing" record in storage.
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    stored.state.transactions[0].status = 'processing';
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    await usePaymentStore.persist.rehydrate();
    expect(state().transactions[0].status).toBe('failed');
    expect(state().transactions[0].failureReason).toMatch(/refreshed/);
  });
});
