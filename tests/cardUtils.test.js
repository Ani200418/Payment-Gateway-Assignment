import { describe, expect, it } from 'vitest';
import { detectCardType, formatCardNumber, luhnCheck, previewCardNumber } from '../src/utils/cardUtils';

describe('detectCardType', () => {
  it('detects Visa from a leading 4', () => {
    expect(detectCardType('4242')).toBe('visa');
    expect(detectCardType('4')).toBe('visa');
  });
  it('detects Mastercard in the 51-55 range', () => {
    for (const prefix of ['51', '52', '53', '54', '55']) expect(detectCardType(prefix)).toBe('mastercard');
    expect(detectCardType('50')).toBeNull();
    expect(detectCardType('56')).toBeNull();
  });
  it('detects Mastercard in the 2221-2720 range', () => {
    expect(detectCardType('2221')).toBe('mastercard');
    expect(detectCardType('2500')).toBe('mastercard');
    expect(detectCardType('2720')).toBe('mastercard');
    expect(detectCardType('2220')).toBeNull();
    expect(detectCardType('2721')).toBeNull();
  });
  it('detects American Express from 34 or 37', () => {
    expect(detectCardType('34')).toBe('amex');
    expect(detectCardType('37')).toBe('amex');
    expect(detectCardType('36')).toBeNull();
  });
  it('returns null for empty or unknown input', () => {
    expect(detectCardType('')).toBeNull();
    expect(detectCardType('9999')).toBeNull();
  });
});

describe('luhnCheck', () => {
  it('accepts well-known valid test numbers', () => {
    expect(luhnCheck('4242 4242 4242 4242')).toBe(true);
    expect(luhnCheck('5555555555554444')).toBe(true);
    expect(luhnCheck('378282246310005')).toBe(true);
  });
  it('rejects numbers with a wrong check digit', () => {
    expect(luhnCheck('4242 4242 4242 4241')).toBe(false);
    expect(luhnCheck('1234 5678 9012 3456')).toBe(false);
  });
});

describe('formatting', () => {
  it('inserts a space after every four digits and strips junk', () => {
    expect(formatCardNumber('4242424242424242')).toBe('4242 4242 4242 4242');
    expect(formatCardNumber('4242-abcd 4242')).toBe('4242 4242');
  });
  it('caps the length by network (Amex 15, others 16)', () => {
    expect(formatCardNumber('37828224631000599999').replace(/\s/g, '')).toHaveLength(15);
    expect(formatCardNumber('42424242424242429999').replace(/\s/g, '')).toHaveLength(16);
  });
  it('pads the preview number with bullets', () => {
    expect(previewCardNumber('4242')).toBe('4242 •••• •••• ••••');
  });
});
