import { afterEach, describe, expect, it, vi } from 'vitest';
import { FAILURE_REASONS, OUTCOME, pickOutcome, processPayment, resetMockGateway } from '../src/services/mockGateway';

afterEach(() => {
  vi.useRealTimers();
  resetMockGateway();
});

const payload = { transactionId: 'abcd1234-0000-4000-8000-000000000000', amount: 10, currency: 'USD' };

describe('outcome distribution', () => {
  it('maps random values onto 60 / 25 / 15 buckets', () => {
    expect(pickOutcome(0)).toBe(OUTCOME.SUCCESS);
    expect(pickOutcome(0.599)).toBe(OUTCOME.SUCCESS);
    expect(pickOutcome(0.6)).toBe(OUTCOME.FAILED);
    expect(pickOutcome(0.849)).toBe(OUTCOME.FAILED);
    expect(pickOutcome(0.85)).toBe(OUTCOME.TIMEOUT);
    expect(pickOutcome(0.999)).toBe(OUTCOME.TIMEOUT);
  });

  it('is roughly 60/25/15 over many samples', () => {
    const counts = { success: 0, failed: 0, timeout: 0 };
    const n = 20000;
    for (let i = 0; i < n; i += 1) counts[pickOutcome(Math.random())] += 1;
    expect(counts.success / n).toBeGreaterThan(0.57);
    expect(counts.success / n).toBeLessThan(0.63);
    expect(counts.failed / n).toBeGreaterThan(0.22);
    expect(counts.failed / n).toBeLessThan(0.28);
    expect(counts.timeout / n).toBeGreaterThan(0.12);
    expect(counts.timeout / n).toBeLessThan(0.18);
  });
});

describe('processPayment', () => {
  it('resolves success after about 2 seconds', async () => {
    vi.useFakeTimers();
    const promise = processPayment(payload, undefined, { random: () => 0.1 });
    await vi.advanceTimersByTimeAsync(2300);
    await expect(promise).resolves.toMatchObject({ status: 'success' });
  });

  it('resolves a failure with a readable reason', async () => {
    vi.useFakeTimers();
    const promise = processPayment(payload, undefined, { random: () => 0.7 });
    await vi.advanceTimersByTimeAsync(2300);
    const result = await promise;
    expect(result.status).toBe('failed');
    expect(FAILURE_REASONS.map((r) => r.message)).toContain(result.reason);
  });

  it('only answers the timeout outcome after 8 seconds', async () => {
    vi.useFakeTimers();
    const promise = processPayment(payload, undefined, { random: () => 0.95 });
    let settled = false;
    promise.then(() => {
      settled = true;
    });
    await vi.advanceTimersByTimeAsync(7900);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    expect(settled).toBe(true);
  });

  it('rejects with an AbortError and clears its timer when aborted', async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const promise = processPayment(payload, controller.signal, { random: () => 0.95 });
    const assertion = expect(promise).rejects.toMatchObject({ name: 'AbortError' });
    controller.abort();
    await assertion;
    expect(vi.getTimerCount()).toBe(0);
  });

  it('rejects immediately when the signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(processPayment(payload, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('never charges the same transaction twice (idempotent on success)', async () => {
    vi.useFakeTimers();
    const first = processPayment(payload, undefined, { random: () => 0.1 });
    await vi.advanceTimersByTimeAsync(2300);
    const r1 = await first;
    // Even if the dice would say "fail", a settled transaction returns the same success.
    const second = processPayment(payload, undefined, { random: () => 0.7 });
    await vi.advanceTimersByTimeAsync(2300);
    const r2 = await second;
    expect(r2.status).toBe('success');
    expect(r2.gatewayRef).toBe(r1.gatewayRef);
    expect(r2.duplicate).toBe(true);
  });
});
