import { CURRENCIES } from '../utils/formatters';

/** Segmented INR / USD control built on native radio inputs (arrow keys work out of the box). */
export default function CurrencySelector({ value, onChange, disabled = false }) {
  return (
    <div className="field" role="radiogroup" aria-labelledby="currency-label">
      <span id="currency-label" className="field__label">
        Currency
      </span>
      <div className="currency__options">
        {Object.values(CURRENCIES).map((currency) => (
          <label key={currency.code} className="currency__option">
            <input
              type="radio"
              name="currency"
              value={currency.code}
              checked={value === currency.code}
              disabled={disabled}
              onChange={() => onChange(currency.code)}
              aria-label={`${currency.code} (${currency.label})`}
            />
            <span>
              <strong>{currency.symbol}</strong> {currency.code}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}
