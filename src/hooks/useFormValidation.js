import { useCallback, useMemo, useState } from 'react';
import { detectCardType, formatCardNumber, getCvvLength, getExpectedLength, digitsOnly } from '../utils/cardUtils';
import { formatExpiryInput, sanitizeAmountInput, sanitizeCvv } from '../utils/formatters';
import { isFormValid, validateForm } from '../utils/validation';

export const INITIAL_VALUES = {
  name: '',
  cardNumber: '',
  expiry: '',
  cvv: '',
  amount: '',
  currency: 'INR',
};

const FIELDS = Object.keys(INITIAL_VALUES);

/**
 * Form state + real-time validation.
 * A field's error appears once it was left (blur), or as soon as the typed value
 * is "complete" (full card number, 5-char expiry, full CVV), or while editing name/amount.
 */
export function useFormValidation() {
  const [values, setValues] = useState(INITIAL_VALUES);
  const [touched, setTouched] = useState({});

  const cardType = detectCardType(values.cardNumber);
  const errors = useMemo(() => validateForm(values), [values]);
  const isValid = isFormValid(errors);

  const markTouched = useCallback((field) => {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  }, []);

  const handleChange = useCallback(
    (field, raw) => {
      let next = raw;
      switch (field) {
        case 'cardNumber':
          next = formatCardNumber(raw);
          break;
        case 'expiry':
          next = formatExpiryInput(raw);
          break;
        case 'cvv':
          next = sanitizeCvv(raw, values.cardNumber);
          break;
        case 'amount':
          next = sanitizeAmountInput(raw);
          break;
        default:
      }

      setValues((prev) => {
        const updated = { ...prev, [field]: next };
        // A new network can change the allowed CVV length, so keep the CVV consistent.
        if (field === 'cardNumber') {
          updated.cvv = prev.cvv.slice(0, getCvvLength(detectCardType(next)));
        }
        return updated;
      });

      const complete =
        (field === 'cardNumber' && digitsOnly(next).length === getExpectedLength(detectCardType(next))) ||
        (field === 'expiry' && next.length === 5) ||
        (field === 'cvv' && next.length === getCvvLength(detectCardType(values.cardNumber))) ||
        ((field === 'name' || field === 'amount') && next.length > 0);
      if (complete) markTouched(field);
    },
    [markTouched, values.cardNumber],
  );

  const handleBlur = useCallback((field) => markTouched(field), [markTouched]);

  const touchAll = useCallback(
    () => setTouched(Object.fromEntries(FIELDS.map((f) => [f, true]))),
    [],
  );

  const reset = useCallback(() => {
    setValues(INITIAL_VALUES);
    setTouched({});
  }, []);

  /** Fill several fields at once (used by the "test card" shortcuts). */
  const fillValues = useCallback((partial) => {
    setValues((prev) => ({ ...prev, ...partial }));
    setTouched({});
  }, []);

  const visibleErrors = useMemo(
    () => Object.fromEntries(FIELDS.map((f) => [f, touched[f] ? errors[f] : ''])),
    [errors, touched],
  );

  return {
    values,
    errors,
    visibleErrors,
    isValid,
    cardType,
    handleChange,
    handleBlur,
    touchAll,
    reset,
    fillValues,
  };
}
