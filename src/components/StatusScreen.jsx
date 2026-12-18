import { useEffect, useRef } from 'react';
import { CircleCheck, CircleX, Clock, LoaderCircle, RotateCcw, Plus } from 'lucide-react';
import { TX_STATUS } from '../utils/transactionUtils';
import { formatCurrency, shortTransactionId } from '../utils/formatters';

/**
 * Full-state screen shown over the form: processing, success, failed or timeout.
 * Focus moves to the heading on every transition so keyboard and screen-reader users stay oriented.
 */
export default function StatusScreen({
  status,
  transaction,
  attempt,
  maxAttempts,
  result,
  canRetry,
  onRetry,
  onNewPayment,
}) {
  const headingRef = useRef(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, [status, attempt]);

  if (!transaction) return null;
  const amount = formatCurrency(transaction.amount, transaction.currency);
  const attemptText = `Attempt ${attempt} of ${maxAttempts}`;
  const reference = shortTransactionId(transaction.id);

  const views = {
    [TX_STATUS.PROCESSING]: {
      Icon: LoaderCircle,
      title: 'Processing your payment',
      body: 'Processing your payment. Please do not close this window.',
    },
    [TX_STATUS.SUCCESS]: {
      Icon: CircleCheck,
      title: 'Payment successful',
      body: `${amount} was paid with the card ending ${transaction.cardLast4}.`,
    },
    [TX_STATUS.FAILED]: {
      Icon: CircleX,
      title: canRetry ? 'Payment failed' : 'Payment could not be completed',
      body: result?.reason,
    },
    [TX_STATUS.TIMEOUT]: {
      Icon: Clock,
      title: 'The gateway timed out',
      body: result?.reason,
    },
  };
  const view = views[status];
  if (!view) return null;
  const { Icon } = view;
  const failedOrTimeout = status === TX_STATUS.FAILED || status === TX_STATUS.TIMEOUT;

  return (
    <div className="status-overlay">
      <section className={`status-screen status-screen--${status}`} aria-live="polite" data-testid="status-screen">
        <div className="status-screen__icon" aria-hidden="true">
          <Icon size={34} className={status === TX_STATUS.PROCESSING ? 'spin' : undefined} />
        </div>

        <h2 ref={headingRef} tabIndex={-1} className="status-screen__title">
          {view.title}
        </h2>
        <p className="status-screen__body">{view.body}</p>

        <dl className="status-screen__facts">
          <div>
            <dt>Transaction</dt>
            <dd className="mono">{reference}</dd>
          </div>
          <div>
            <dt>Amount</dt>
            <dd>{amount}</dd>
          </div>
          <div>
            <dt>Progress</dt>
            <dd>{attemptText}</dd>
          </div>
        </dl>

        {failedOrTimeout && canRetry && (
          <>
            <p className="status-screen__hint">
              {maxAttempts - attempt === 1 ? '1 attempt left.' : `${maxAttempts - attempt} attempts left.`} Your details are
              kept, so you can retry without filling in the form again.
            </p>
            <div className="status-screen__actions">
              <button type="button" className="btn btn--primary" onClick={onRetry}>
                <RotateCcw size={17} aria-hidden="true" />
                Retry payment
              </button>
              <button type="button" className="btn btn--ghost" onClick={onNewPayment}>
                Cancel and edit details
              </button>
            </div>
          </>
        )}

        {failedOrTimeout && !canRetry && (
          <>
            <p className="status-screen__final" role="alert">
              Maximum attempts reached ({maxAttempts} of {maxAttempts}). Retrying is disabled for this transaction.
            </p>
            <div className="status-screen__actions">
              <button type="button" className="btn btn--primary" onClick={onNewPayment}>
                <Plus size={17} aria-hidden="true" />
                Start a new payment
              </button>
            </div>
          </>
        )}

        {status === TX_STATUS.SUCCESS && (
          <div className="status-screen__actions">
            <button type="button" className="btn btn--primary" onClick={onNewPayment}>
              <Plus size={17} aria-hidden="true" />
              Make another payment
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
