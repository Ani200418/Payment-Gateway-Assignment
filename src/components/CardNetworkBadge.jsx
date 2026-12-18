import { getCardTypeInfo } from '../utils/cardUtils';

/** Small text/shape badge for the detected card network. Drawn in CSS, no brand artwork. */
export default function CardNetworkBadge({ type, className = '' }) {
  const info = getCardTypeInfo(type);
  if (!info) return null;

  return (
    <span className={`network-badge network-badge--${type} ${className}`} data-testid="network-badge">
      {type === 'mastercard' && (
        <span className="network-badge__rings" aria-hidden="true">
          <span />
          <span />
        </span>
      )}
      {info.shortLabel}
    </span>
  );
}
