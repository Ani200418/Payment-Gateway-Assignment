import { getCardTypeInfo, previewCardNumber } from '../utils/cardUtils';
import CardNetworkBadge from './CardNetworkBadge';

const VARIANTS = ['unknown', 'visa', 'mastercard', 'amex'];

/**
 * Live card preview. Updates on every keystroke and never shows the CVV.
 * Decorative: the form fields carry the same information for assistive tech.
 */
export default function CardPreview({ cardNumber, name, expiry, cardType }) {
  const active = cardType ?? 'unknown';
  const info = getCardTypeInfo(cardType);
  const hasNumber = cardNumber.length > 0;

  return (
    <div className="card-preview" aria-hidden="true" data-card-type={active}>
      {VARIANTS.map((variant) => (
        <span
          key={variant}
          className={`card-preview__bg card-preview__bg--${variant}${variant === active ? ' is-active' : ''}`}
        />
      ))}

      <div className="card-preview__top">
        <span className="card-preview__chip">
          <i />
          <i />
          <i />
        </span>
        <span className="card-preview__network">
          {info ? <CardNetworkBadge type={cardType} /> : <span className="card-preview__network-empty">Card</span>}
        </span>
      </div>

      <p className={`card-preview__number${hasNumber ? ' has-value' : ''}`} data-testid="preview-number">
        {hasNumber ? previewCardNumber(cardNumber) : '•••• •••• •••• ••••'}
      </p>

      <div className="card-preview__bottom">
        <div className="card-preview__meta card-preview__meta--name">
          <span>Cardholder</span>
          <strong data-testid="preview-name">{name.trim() ? name.toUpperCase() : 'CARDHOLDER NAME'}</strong>
        </div>
        <div className="card-preview__meta">
          <span>Expires</span>
          <strong data-testid="preview-expiry">{expiry || 'MM/YY'}</strong>
        </div>
      </div>
    </div>
  );
}
