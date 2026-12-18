import { detectCardType, digitsOnly, getCvvLength } from './cardUtils';

export const CURRENCIES = {
  INR: { code: 'INR', symbol: '₹', locale: 'en-IN', label: 'Indian rupee' },
  USD: { code: 'USD', symbol: '$', locale: 'en-US', label: 'US dollar' },
};

/** Keep digits only and cap to the CVV length for the detected network. */
export function sanitizeCvv(raw, cardNumber = '') {
  const max = getCvvLength(detectCardType(cardNumber));
  return digitsOnly(raw).slice(0, max);
}

/**
 * Format expiry input as MM/YY.
 * "4" becomes "04" (no month starts with 4), and the slash only appears once
 * a third digit is typed, so backspacing never gets stuck on the slash.
 */
export function formatExpiryInput(raw) {
  let digits = digitsOnly(raw).slice(0, 4);
  if (digits.length === 1 && Number(digits) > 1) digits = `0${digits}`;
  if (digits.length > 2) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return digits;
}

/**
 * Allow only digits and a single decimal point, max 2 decimals.
 * Minus signs, letters and exponents are removed, so negatives can't be typed.
 */
export function sanitizeAmountInput(raw) {
  let value = String(raw).replace(/[^\d.]/g, '');
  const firstDot = value.indexOf('.');
  if (firstDot !== -1) {
    value =
      value.slice(0, firstDot + 1) + value.slice(firstDot + 1).replace(/\./g, '');
    const [whole, fraction = ''] = value.split('.');
    value = `${whole.slice(0, 8)}.${fraction.slice(0, 2)}`;
  } else {
    value = value.slice(0, 8);
  }
  if (value.startsWith('.')) value = `0${value}`;
  return value;
}

export function formatCurrency(amount, currency = 'INR') {
  const config = CURRENCIES[currency] ?? CURRENCIES.INR;
  const number = Number(amount);
  if (!Number.isFinite(number)) return `${config.symbol}0.00`;
  return new Intl.NumberFormat(config.locale, {
    style: 'currency',
    currency: config.code,
  }).format(number);
}

export function formatDateTime(timestamp) {
  if (!timestamp) return '';
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(timestamp));
}

/** Shorter date for list rows: the year only appears when it isn't the current one. */
export function formatDateTimeCompact(timestamp) {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatTime(timestamp) {
  if (!timestamp) return '';
  return new Intl.DateTimeFormat(undefined, { timeStyle: 'medium' }).format(
    new Date(timestamp),
  );
}

/** Short, readable form of a UUID for list views. */
export const shortTransactionId = (id = '') => `TXN-${id.slice(0, 8).toUpperCase()}`;
