import { TX_STATUS } from '../utils/transactionUtils';
import { shortTransactionId } from '../utils/formatters';
import StatusBadge from './StatusBadge';

/** Compact side panel: current payment status, transaction id and attempt progress. */
export default function PaymentStatus({ status, transaction, attempt, maxAttempts }) {
  const idle = status === TX_STATUS.IDLE || !transaction;

  return (
    <div className="panel status-panel" aria-label="Payment status">
      <div className="status-panel__head">
        <h2>Payment status</h2>
        {idle ? <span className="badge badge--idle">Ready</span> : <StatusBadge status={status} />}
      </div>

      {idle ? (
        <p className="status-panel__empty">Fill in the form to start. Failed payments can be retried up to {maxAttempts} times.</p>
      ) : (
        <>
          <dl className="status-panel__list">
            <div>
              <dt>Transaction</dt>
              <dd className="mono" data-testid="current-transaction-id">
                {shortTransactionId(transaction.id)}
              </dd>
            </div>
            <div>
              <dt>Attempt</dt>
              <dd>
                {attempt} of {maxAttempts}
              </dd>
            </div>
          </dl>
          <div className="attempt-pips" role="img" aria-label={`Attempt ${attempt} of ${maxAttempts}`}>
            {Array.from({ length: maxAttempts }, (_, i) => (
              <span key={i} className={i < attempt ? 'is-used' : ''} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
