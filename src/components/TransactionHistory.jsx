import { ChevronRight, ReceiptText } from 'lucide-react';
import { getCardTypeInfo } from '../utils/cardUtils';
import { formatCurrency, formatDateTimeCompact, shortTransactionId } from '../utils/formatters';
import { MAX_ATTEMPTS } from '../utils/transactionUtils';
import StatusBadge from './StatusBadge';

export default function TransactionHistory({ transactions, onSelect }) {
  // The store keeps newest first, but sort defensively so the order never depends on insertion.
  const sorted = [...transactions].sort((a, b) => b.createdAt - a.createdAt);

  return (
    <section className="panel history" aria-labelledby="history-title">
      <div className="history__head">
        <h2 id="history-title">Transaction history</h2>
        <span className="history__count">{sorted.length === 1 ? '1 transaction' : `${sorted.length} transactions`}</span>
      </div>

      {sorted.length === 0 ? (
        <div className="empty-state" data-testid="empty-state">
          <span className="empty-state__icon" aria-hidden="true">
            <ReceiptText size={28} />
          </span>
          <h3>No transactions yet</h3>
          <p>Payments you make here show up with their status, newest first. They stay after a refresh.</p>
        </div>
      ) : (
        <ul className="history__list">
          {sorted.map((tx) => {
            const network = getCardTypeInfo(tx.cardType)?.shortLabel ?? 'Card';
            return (
              <li key={tx.id}>
                <button
                  type="button"
                  className={`tx tx--${tx.status}`}
                  onClick={() => onSelect(tx.id)}
                  aria-label={`View details for ${shortTransactionId(tx.id)}, ${formatCurrency(tx.amount, tx.currency)}`}
                  data-testid="history-row"
                >
                  <span className="tx__id">
                    <span className="mono">{shortTransactionId(tx.id)}</span>
                    <small>
                      {network} ending {tx.cardLast4}
                    </small>
                  </span>
                  <span className="tx__amount">{formatCurrency(tx.amount, tx.currency)}</span>
                  <span className="tx__status">
                    <StatusBadge status={tx.status} />
                  </span>
                  <span className="tx__when">
                    <span>{formatDateTimeCompact(tx.timestamp)}</span>
                    <small>
                      {tx.attempts} of {MAX_ATTEMPTS} {tx.attempts === 1 ? 'attempt' : 'attempts'}
                    </small>
                  </span>
                  <ChevronRight size={18} className="tx__chevron" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
