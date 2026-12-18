/**
 * Card helpers: network detection, Luhn checksum and number formatting.
 * Pure functions only. No React, no side effects.
 */

export const CARD_TYPES = {
  visa: { id: 'visa', label: 'Visa', shortLabel: 'Visa', lengths: [16], cvvLength: 3 },
  mastercard: {
    id: 'mastercard',
    label: 'Mastercard',
    shortLabel: 'Mastercard',
    lengths: [16],
    cvvLength: 3,
  },
  amex: {
    id: 'amex',
    label: 'American Express',
    shortLabel: 'Amex',
    lengths: [15],
    cvvLength: 4,
  },
};

/** Longest number we accept while the network is still unknown. */
export const DEFAULT_MAX_DIGITS = 16;

export const digitsOnly = (value = '') => String(value).replace(/\D/g, '');

/**
 * Detect the card network from the leading digits.
 *  - Visa: starts with 4
 *  - Mastercard: 51-55 or 2221-2720
 *  - American Express: 34 or 37
 * Returns a CARD_TYPES id, or null when unknown / not enough digits yet.
 */
export function detectCardType(input) {
  const digits = digitsOnly(input);
  if (!digits) return null;

  if (digits[0] === '4') return 'visa';
  if (/^3[47]/.test(digits)) return 'amex';

  if (digits.length >= 2) {
    const twoDigit = Number(digits.slice(0, 2));
    if (twoDigit >= 51 && twoDigit <= 55) return 'mastercard';
  }
  if (digits.length >= 4) {
    const fourDigit = Number(digits.slice(0, 4));
    if (fourDigit >= 2221 && fourDigit <= 2720) return 'mastercard';
  }
  return null;
}

export const getCardTypeInfo = (typeId) => (typeId ? CARD_TYPES[typeId] ?? null : null);

export function getExpectedLength(typeId) {
  const info = getCardTypeInfo(typeId);
  return info ? info.lengths[0] : DEFAULT_MAX_DIGITS;
}

export function getCvvLength(typeId) {
  const info = getCardTypeInfo(typeId);
  return info ? info.cvvLength : 3;
}

/** Luhn checksum. Accepts a string with or without spaces. */
export function luhnCheck(input) {
  const digits = digitsOnly(input);
  if (digits.length < 2) return false;

  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let n = Number(digits[i]);
    if (double) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    double = !double;
  }
  return sum % 10 === 0;
}

/** "4242424242424242" -> "4242 4242 4242 4242" (a space after every 4 digits). */
export function groupDigits(digits) {
  return digits.replace(/(.{4})(?=.)/g, '$1 ');
}

/** Format raw input as the user types: strip junk, cap the length, add spaces. */
export function formatCardNumber(input) {
  const digits = digitsOnly(input);
  const max = getExpectedLength(detectCardType(digits));
  return groupDigits(digits.slice(0, max));
}

/**
 * Build the number shown on the card preview. Typed digits are followed by
 * bullets so the card always looks complete.
 */
export function previewCardNumber(input) {
  const digits = digitsOnly(input);
  const max = getExpectedLength(detectCardType(digits));
  const padded = digits.padEnd(max, '•');
  return groupDigits(padded);
}

export const lastFour = (input) => digitsOnly(input).slice(-4);
