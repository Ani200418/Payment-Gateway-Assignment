import { describe, expect, it } from 'vitest';
import {
  validateAmount,
  validateCardNumber,
  validateCvv,
  validateExpiry,
  validateForm,
  validateName,
  isFormValid,
} from '../src/utils/validation';
import { formatExpiryInput, sanitizeAmountInput, sanitizeCvv } from '../src/utils/formatters';

const NOW = new Date(2026, 5, 15); // June 2026

describe('validateName', () => {
  it('rejects empty and whitespace-only values', () => {
    expect(validateName('')).not.toBe('');
    expect(validateName('    ')).not.toBe('');
  });
  it('rejects digits and symbols, accepts real names', () => {
    expect(validateName('R2D2')).not.toBe('');
    expect(validateName('Alex Morgan')).toBe('');
    expect(validateName("Mary-Anne O'Neil")).toBe('');
  });
});

describe('validateCardNumber', () => {
  it('requires a supported network, correct length and a valid checksum', () => {
    expect(validateCardNumber('')).not.toBe('');
    expect(validateCardNumber('9999 9999 9999 9999')).toMatch(/Visa, Mastercard/);
    expect(validateCardNumber('4242 4242')).toMatch(/16 digits/);
    expect(validateCardNumber('4242 4242 4242 4241')).toMatch(/invalid/);
    expect(validateCardNumber('4242 4242 4242 4242')).toBe('');
    expect(validateCardNumber('3782 8224 6310 005')).toBe('');
  });
});

describe('validateExpiry', () => {
  it('enforces MM/YY and a month from 01 to 12', () => {
    expect(validateExpiry('1', NOW)).not.toBe('');
    expect(validateExpiry('13/30', NOW)).toMatch(/01 and 12/);
    expect(validateExpiry('00/30', NOW)).toMatch(/01 and 12/);
  });
  it('rejects expired cards but accepts the current month', () => {
    expect(validateExpiry('05/26', NOW)).toMatch(/expired/);
    expect(validateExpiry('12/25', NOW)).toMatch(/expired/);
    expect(validateExpiry('06/26', NOW)).toBe('');
    expect(validateExpiry('01/28', NOW)).toBe('');
  });
});

describe('validateCvv', () => {
  it('needs 3 digits for Visa/Mastercard and 4 for Amex', () => {
    expect(validateCvv('123', '4242 4242 4242 4242')).toBe('');
    expect(validateCvv('1234', '4242 4242 4242 4242')).toMatch(/3 digits/);
    expect(validateCvv('123', '3782 8224 6310 005')).toMatch(/4 digits/);
    expect(validateCvv('1234', '3782 8224 6310 005')).toBe('');
  });
  it('sanitizes non-numeric input and caps the length by network', () => {
    expect(sanitizeCvv('1a2b3c4', '4242')).toBe('123');
    expect(sanitizeCvv('12345', '3782')).toBe('1234');
  });
});

describe('validateAmount', () => {
  it('requires a positive number with at most two decimals', () => {
    expect(validateAmount('')).not.toBe('');
    expect(validateAmount('0')).toMatch(/greater than zero/);
    expect(validateAmount('0.00')).toMatch(/greater than zero/);
    expect(validateAmount('10.999')).not.toBe('');
    expect(validateAmount('10.5')).toBe('');
    expect(validateAmount('1250')).toBe('');
  });
  it('prevents invalid characters and negatives while typing', () => {
    expect(sanitizeAmountInput('-5')).toBe('5');
    expect(sanitizeAmountInput('1e5')).toBe('15');
    expect(sanitizeAmountInput('12.345')).toBe('12.34');
    expect(sanitizeAmountInput('1.2.3')).toBe('1.23');
    expect(sanitizeAmountInput('.5')).toBe('0.5');
  });
});

describe('expiry formatting', () => {
  it('formats as MM/YY and pads a leading month digit above 1', () => {
    expect(formatExpiryInput('1226')).toBe('12/26');
    expect(formatExpiryInput('4')).toBe('04');
    expect(formatExpiryInput('12')).toBe('12');
    expect(formatExpiryInput('12a')).toBe('12');
  });
});

describe('validateForm', () => {
  it('is valid only when every field passes', () => {
    const good = { name: 'Alex Morgan', cardNumber: '4242 4242 4242 4242', expiry: '12/30', cvv: '123', amount: '10', currency: 'USD' };
    expect(isFormValid(validateForm(good, NOW))).toBe(true);
    expect(isFormValid(validateForm({ ...good, cvv: '' }, NOW))).toBe(false);
  });
});
