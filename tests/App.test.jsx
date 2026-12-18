import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { resetMockGateway } from '../src/services/mockGateway';
import { STORAGE_KEY, __resetPaymentStoreForTests, usePaymentStore } from '../src/store/paymentStore';

const SUCCESS = 0.1;
const FAIL = 0.7;
const TIMEOUT = 0.95;
const roll = (value) => vi.spyOn(Math, 'random').mockReturnValue(value);
const advance = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

let user;
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  resetMockGateway();
  __resetPaymentStoreForTests();
  user = userEvent.setup({ delay: null });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const payButton = () => screen.getByRole('button', { name: /^pay/i });

async function fillVisa() {
  await user.click(screen.getByRole('button', { name: 'Visa' }));
}

describe('card input and preview', () => {
  it('formats the number, detects the network and mirrors it in the preview', async () => {
    render(<App />);
    const input = screen.getByLabelText('Card number');
    await user.type(input, '4242424242424242');
    expect(input).toHaveValue('4242 4242 4242 4242');
    expect(screen.getAllByTestId('network-badge')[0]).toHaveTextContent('Visa');
    expect(screen.getByTestId('preview-number')).toHaveTextContent('4242 4242 4242 4242');
  });

  it('detects Mastercard (51-55 and 2221-2720) and Amex', async () => {
    render(<App />);
    const input = screen.getByLabelText('Card number');
    await user.type(input, '5');
    await user.type(input, '5');
    expect(screen.getAllByTestId('network-badge')[0]).toHaveTextContent('Mastercard');
    await user.clear(input);
    await user.type(input, '2221');
    expect(screen.getAllByTestId('network-badge')[0]).toHaveTextContent('Mastercard');
    await user.clear(input);
    await user.type(input, '37');
    expect(screen.getAllByTestId('network-badge')[0]).toHaveTextContent('Amex');
    expect(screen.getByLabelText('CVV')).toHaveAttribute('placeholder', '••••');
  });

  it('updates name and expiry live and never shows the CVV on the card', async () => {
    render(<App />);
    await user.type(screen.getByLabelText('Cardholder name'), 'Ada Lovelace');
    await user.type(screen.getByLabelText('Expiry date'), '1230');
    await user.type(screen.getByLabelText('CVV'), '987');
    expect(screen.getByTestId('preview-name')).toHaveTextContent('ADA LOVELACE');
    expect(screen.getByTestId('preview-expiry')).toHaveTextContent('12/30');
    expect(document.querySelector('.card-preview')).not.toHaveTextContent('987');
  });

  it('shows validation errors in real time with aria wiring', async () => {
    render(<App />);
    const expiry = screen.getByLabelText('Expiry date');
    await user.type(expiry, '1320');
    expect(expiry).toHaveAttribute('aria-invalid', 'true');
    const describedBy = expiry.getAttribute('aria-describedby');
    expect(document.getElementById(describedBy.split(' ')[0])).toHaveTextContent(/01 and 12/);

    await user.clear(expiry);
    await user.type(expiry, '0120');
    expect(expiry).toHaveAttribute('aria-invalid', 'true');
    expect(document.getElementById(expiry.getAttribute('aria-describedby').split(' ')[0])).toHaveTextContent(/expired/);
  });

  it('flags a bad Luhn number as soon as it is complete', async () => {
    render(<App />);
    const input = screen.getByLabelText('Card number');
    await user.type(input, '4242424242424241');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(/looks invalid/)).toBeInTheDocument();
  });

  it('keeps Pay disabled until every field is valid and switches currency symbol', async () => {
    render(<App />);
    expect(payButton()).toBeDisabled();
    await fillVisa();
    expect(payButton()).toBeEnabled();
    expect(payButton()).toHaveTextContent('₹1,250.00');
    await user.click(screen.getByRole('radio', { name: /USD/ }));
    expect(payButton()).toHaveTextContent('$1,250.00');
    await user.clear(screen.getByLabelText('Amount'));
    expect(payButton()).toBeDisabled();
  });

  it('blocks negative numbers and letters in the amount field', async () => {
    render(<App />);
    const amount = screen.getByLabelText('Amount');
    await user.type(amount, '-12a.345');
    expect(amount).toHaveValue('12.34');
  });
});

describe('payment flows through the UI', () => {
  it('success: processing message, then success screen and one history row', async () => {
    roll(SUCCESS);
    render(<App />);
    await fillVisa();
    await user.click(payButton());
    expect(screen.getByText('Processing your payment. Please do not close this window.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /processing payment/i })).toBeDisabled();
    await advance(2300);
    expect(screen.getByRole('heading', { name: 'Payment successful' })).toHaveFocus();
    expect(screen.getAllByTestId('history-row')).toHaveLength(1);
  });

  it('failure -> retry reuses the same transaction id and history entry', async () => {
    roll(FAIL);
    render(<App />);
    await fillVisa();
    await user.click(payButton());
    await advance(2300);

    const screenEl = screen.getByTestId('status-screen');
    expect(within(screenEl).getByRole('heading', { name: 'Payment failed' })).toHaveFocus();
    expect(within(screenEl).getByText('Attempt 1 of 3')).toBeInTheDocument();
    const idBefore = usePaymentStore.getState().currentTransactionId;

    roll(FAIL);
    await user.click(screen.getByRole('button', { name: /retry payment/i }));
    await advance(2300);
    expect(within(screen.getByTestId('status-screen')).getByText('Attempt 2 of 3')).toBeInTheDocument();
    expect(usePaymentStore.getState().currentTransactionId).toBe(idBefore);
    expect(screen.getAllByTestId('history-row')).toHaveLength(1);

    roll(SUCCESS);
    await user.click(screen.getByRole('button', { name: /retry payment/i }));
    await advance(2300);
    expect(screen.getByRole('heading', { name: 'Payment successful' })).toBeInTheDocument();
    expect(screen.getAllByTestId('history-row')).toHaveLength(1);
    expect(usePaymentStore.getState().transactions[0]).toMatchObject({ id: idBefore, attempts: 3 });
  });

  it('timeout: dedicated timeout screen after 6 seconds', async () => {
    roll(TIMEOUT);
    render(<App />);
    await fillVisa();
    await user.click(payButton());
    await advance(5900);
    expect(screen.getByText('Processing your payment. Please do not close this window.')).toBeInTheDocument();
    await advance(200);
    expect(screen.getByRole('heading', { name: 'The gateway timed out' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry payment/i })).toBeInTheDocument();
    expect(screen.getAllByText('Timed out').length).toBeGreaterThan(0);
  });

  it('after 3 failed attempts retry is gone and a final message is shown', async () => {
    roll(FAIL);
    render(<App />);
    await fillVisa();
    await user.click(payButton());
    await advance(2300);
    for (let i = 0; i < 2; i += 1) {
      await user.click(screen.getByRole('button', { name: /retry payment/i }));
      await advance(2300);
    }
    expect(screen.queryByRole('button', { name: /retry payment/i })).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/Maximum attempts reached/);
    expect(screen.getByText('Attempt 3 of 3')).toBeInTheDocument();
    expect(screen.getAllByTestId('history-row')).toHaveLength(1);
  });

  it('starting a new payment resets the form and creates a second history entry', async () => {
    roll(SUCCESS);
    render(<App />);
    await fillVisa();
    await user.click(payButton());
    await advance(2300);
    await user.click(screen.getByRole('button', { name: /make another payment/i }));
    expect(screen.getByLabelText('Card number')).toHaveValue('');
    expect(screen.getByLabelText('Cardholder name')).toHaveFocus();
    await fillVisa();
    await user.click(payButton());
    await advance(2300);
    expect(screen.getAllByTestId('history-row')).toHaveLength(2);
  });
});

describe('transaction history', () => {
  it('shows an empty state first', () => {
    render(<App />);
    expect(screen.getByTestId('empty-state')).toBeInTheDocument();
  });

  it('opens details, lists newest first and survives a refresh without sensitive data', async () => {
    roll(SUCCESS);
    render(<App />);
    await fillVisa();
    await user.click(payButton());
    await advance(2300);
    await user.click(screen.getByRole('button', { name: /make another payment/i }));
    await user.click(screen.getByRole('button', { name: 'Visa' }));
    await user.clear(screen.getByLabelText('Amount'));
    await user.type(screen.getByLabelText('Amount'), '99');
    await user.click(payButton());
    await advance(2300);

    const rows = screen.getAllByTestId('history-row');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('₹99.00'); // newest first

    await user.click(rows[0]);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByTestId('detail-id')).toHaveTextContent(usePaymentStore.getState().transactions[0].id);
    expect(dialog).toHaveTextContent('ending 4242');
    expect(dialog).not.toHaveTextContent('4242 4242 4242 4242');

    const raw = localStorage.getItem(STORAGE_KEY);
    expect(raw).not.toMatch(/4242\s?4242\s?4242\s?4242/);
    expect(raw).not.toContain('"cvv"');
    expect(raw).not.toContain('"cardNumber"');

    // Simulate a refresh.
    const snapshot = localStorage.getItem(STORAGE_KEY);
    usePaymentStore.setState({ transactions: [] });
    localStorage.setItem(STORAGE_KEY, snapshot);
    await act(async () => { await usePaymentStore.persist.rehydrate(); });
    expect(screen.getAllByTestId('history-row')).toHaveLength(2);
  });
});
