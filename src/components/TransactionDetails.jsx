import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { getCardTypeInfo } from '../utils/cardUtils';
import { formatCurrency, formatDateTime, formatTime } from '../utils/formatters';
import { MAX_ATTEMPTS } from '../utils/transactionUtils';
import StatusBadge from './StatusBadge';

/** Modal built on the native <dialog>: focus trap, Escape to close and focus restore come for free. */
export default function TransactionDetails({ transaction, onClose }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    if (transaction && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    } else if (!transaction && dialog.open) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
    return undefined;
  }, [transaction]);

  const network = getCardTypeInfo(transaction?.cardType)?.label ?? 'Card';

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      aria-labelledby="tx-details-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      {transaction && (
        <div className="modal__body">
          <header className="modal__head">
            <div>
              <h2 id="tx-details-title">Transaction details</h2>
              <StatusBadge status={transaction.status} />
            </div>
            <button type="button" className="icon-button" onClick={onClose} aria-label="Close details" autoFocus>
              <X size={20} aria-hidden="true" />
            </button>
          </header>

          <p className="modal__amount">{formatCurrency(transaction.amount, transaction.currency)}</p>

          <dl className="details">
            <div className="details__wide">
              <dt>Transaction ID</dt>
              <dd className="mono" data-testid="detail-id">{transaction.id}</dd>
            </div>
            <div>
              <dt>Date and time</dt>
              <dd>{formatDateTime(transaction.timestamp)}</dd>
            </div>
            <div>
              <dt>Attempts</dt>
              <dd>
                {transaction.attempts} of {MAX_ATTEMPTS}
              </dd>
            </div>
            <div>
              <dt>Cardholder</dt>
              <dd>{transaction.cardholderName}</dd>
            </div>
            <div>
              <dt>Card</dt>
              <dd>
                {network} ending {transaction.cardLast4}
              </dd>
            </div>
            {transaction.failureReason && (
              <div className="details__wide">
                <dt>Failure reason</dt>
                <dd>{transaction.failureReason}</dd>
              </div>
            )}
          </dl>

          {transaction.attemptLog?.length > 0 && (
            <>
              <h3 className="modal__subtitle">Attempt log</h3>
              <ol className="attempt-log">
                {transaction.attemptLog.map((entry) => (
                  <li key={entry.attempt}>
                    <span>Attempt {entry.attempt}</span>
                    <StatusBadge status={entry.status} />
                    <time dateTime={new Date(entry.at).toISOString()}>{formatTime(entry.at)}</time>
                  </li>
                ))}
              </ol>
            </>
          )}

          <p className="modal__note">Only the card network and last four digits are saved. The full number and CVV are never stored.</p>
        </div>
      )}
    </dialog>
  );
}
