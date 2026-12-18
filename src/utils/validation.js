import {
  detectCardType,
  digitsOnly,
  getCardTypeInfo,
  getCvvLength,
  getExpectedLength,
  luhnCheck,
} from './cardUtils';

/** Each validator returns an error message, or '' when the value is valid. */

export function validateName(value = '') {
  const name = value.trim();
  if (!name) return 'Enter the name as it appears on the card.';
  if (name.length > 40) return 'Name must be 40 characters or fewer.';
  if (!/^\p{L}[\p{L}\s.'’-]*$/u.test(name)) {
    return 'Use letters, spaces, hyphens or apostrophes only.';
  }
  const letters = name.replace(/[^\p{L}]/gu, '');
  if (letters.length < 2) return 'Enter a valid name (at least 2 letters).';
  return '';
}

export function validateCardNumber(value = '') {
  const digits = digitsOnly(value);
  if (!digits) return 'Enter your card number.';

  const type = detectCardType(digits);
  if (!type) return 'We accept Visa, Mastercard and American Express.';

  const expected = getExpectedLength(type);
  if (digits.length < expected) {
    return `${getCardTypeInfo(type).shortLabel} card numbers have ${expected} digits.`;
  }
  if (!luhnCheck(digits)) return 'This card number looks invalid. Check the digits.';
  return '';
}

export function validateExpiry(value = '', now = new Date()) {
  if (!value) return 'Enter the expiry date.';
  const match = /^(\d{2})\/(\d{2})$/.exec(value);
  if (!match) return 'Use the MM/YY format.';

  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) return 'Month must be between 01 and 12.';

  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  if (year < currentYear || (year === currentYear && month < currentMonth)) {
    return 'This card has expired.';
  }
  if (year > currentYear + 20) return 'Expiry year is too far in the future.';
  return '';
}

export function validateCvv(value = '', cardNumber = '') {
  if (!value) return 'Enter the security code.';
  if (!/^\d+$/.test(value)) return 'The security code can only contain digits.';
  const expected = getCvvLength(detectCardType(cardNumber));
  if (value.length !== expected) return `Security code must be ${expected} digits.`;
  return '';
}

export function validateAmount(value = '') {
  const amount = String(value).trim();
  if (!amount) return 'Enter an amount.';
  if (!/^\d+(\.\d{1,2})?$/.test(amount)) return 'Use a valid amount with up to 2 decimals.';
  if (!(Number(amount) > 0)) return 'Amount must be greater than zero.';
  return '';
}

export function validateCurrency(value = '') {
  return ['INR', 'USD'].includes(value) ? '' : 'Choose INR or USD.';
}

export function validateForm(values, now = new Date()) {
  return {
    name: validateName(values.name),
    cardNumber: validateCardNumber(values.cardNumber),
    expiry: validateExpiry(values.expiry, now),
    cvv: validateCvv(values.cvv, values.cardNumber),
    amount: validateAmount(values.amount),
    currency: validateCurrency(values.currency),
  };
}

export const isFormValid = (errors) => Object.values(errors).every((e) => !e);
