import { useEffect, useRef } from 'react';
import { Lock, LoaderCircle } from 'lucide-react';
import { CARD_TYPES } from '../utils/cardUtils';
import { CURRENCIES, formatCurrency } from '../utils/formatters';
import CardInput from './CardInput';
import CardNetworkBadge from './CardNetworkBadge';
import CurrencySelector from './CurrencySelector';

function nextYearExpiry() {
  const now = new Date();
  const year = String((now.getFullYear() + 2) % 100).padStart(2, '0');
  return `${String(now.getMonth() + 1).padStart(2, '0')}/${year}`;
}

const TEST_CARDS = [
  { type: 'visa', cardNumber: '4242 4242 4242 4242', cvv: '123' },
  { type: 'mastercard', cardNumber: '5555 5555 5555 4444', cvv: '123' },
  { type: 'amex', cardNumber: '3782 8224 6310 005', cvv: '1234' },
];

export default function PaymentForm({ form, isProcessing, onSubmit, focusToken, locked = false }) {
  const { values, visibleErrors, isValid, cardType, handleChange, handleBlur, touchAll, fillValues } = form;
  const nameRef = useRef(null);

  // After "New payment", send focus back to the first field.
  useEffect(() => {
    if (focusToken > 0) nameRef.current?.focus();
  }, [focusToken]);

  const submit = (event) => {
    event.preventDefault();
    if (isProcessing) return;
    if (!isValid) {
      touchAll();
      return;
    }
    onSubmit(values);
  };

  const applyTestCard = (card) =>
    fillValues({
      name: 'Alex Morgan',
      cardNumber: card.cardNumber,
      expiry: nextYearExpiry(),
      cvv: card.cvv,
      amount: values.amount || '1250.00',
    });

  const symbol = CURRENCIES[values.currency].symbol;
  const buttonLabel = isProcessing
    ? 'Processing payment…'
    : isValid
      ? `Pay ${formatCurrency(values.amount, values.currency)}`
      : 'Pay now';

  return (
    <form className="payment-form" onSubmit={submit} noValidate aria-label="Payment details" inert={locked}>
      <fieldset disabled={isProcessing} className="payment-form__fields">
        <div className="test-cards">
          <span id="test-cards-label">Fill a test card</span>
          <div role="group" aria-labelledby="test-cards-label" className="test-cards__buttons">
            {TEST_CARDS.map((card) => (
              <button key={card.type} type="button" className="chip-button" onClick={() => applyTestCard(card)}>
                {CARD_TYPES[card.type].shortLabel}
              </button>
            ))}
          </div>
        </div>

        <CardInput
          id="cardholder-name"
          label="Cardholder name"
          inputRef={nameRef}
          value={values.name}
          onChange={(e) => handleChange('name', e.target.value)}
          onBlur={() => handleBlur('name')}
          error={visibleErrors.name}
          autoComplete="cc-name"
          placeholder="Name on card"
          maxLength={60}
        />

        <CardInput
          id="card-number"
          label="Card number"
          value={values.cardNumber}
          onChange={(e) => handleChange('cardNumber', e.target.value)}
          onBlur={() => handleBlur('cardNumber')}
          error={visibleErrors.cardNumber}
          inputMode="numeric"
          autoComplete="cc-number"
          placeholder="4242 4242 4242 4242"
          mono
          trailing={cardType ? <CardNetworkBadge type={cardType} className="field__badge" /> : null}
        />

        <div className="field-row">
          <CardInput
            id="card-expiry"
            label="Expiry date"
            value={values.expiry}
            onChange={(e) => handleChange('expiry', e.target.value)}
            onBlur={() => handleBlur('expiry')}
            error={visibleErrors.expiry}
            inputMode="numeric"
            autoComplete="cc-exp"
            placeholder="MM/YY"
            hint={!visibleErrors.expiry ? 'Month / year' : ''}
            mono
          />
          <CardInput
            id="card-cvv"
            label="CVV"
            value={values.cvv}
            onChange={(e) => handleChange('cvv', e.target.value)}
            onBlur={() => handleBlur('cvv')}
            error={visibleErrors.cvv}
            inputMode="numeric"
            autoComplete="cc-csc"
            type="password"
            placeholder={cardType === 'amex' ? '••••' : '•••'}
            hint={!visibleErrors.cvv ? (cardType === 'amex' ? '4 digits' : '3 digits') : ''}
            mono
          />
        </div>

        <div className="field-row field-row--amount">
          <CardInput
            id="payment-amount"
            label="Amount"
            value={values.amount}
            onChange={(e) => handleChange('amount', e.target.value)}
            onBlur={() => handleBlur('amount')}
            error={visibleErrors.amount}
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            prefix={symbol}
          />
          <CurrencySelector value={values.currency} onChange={(c) => handleChange('currency', c)} disabled={isProcessing} />
        </div>
      </fieldset>

      <button type="submit" className="btn btn--primary btn--block" disabled={!isValid || isProcessing}>
        {isProcessing ? <LoaderCircle size={18} className="spin" aria-hidden="true" /> : <Lock size={16} aria-hidden="true" />}
        {buttonLabel}
      </button>
      <p className="form-note">Sandbox only. No real card is charged and nothing leaves your browser.</p>
    </form>
  );
}
