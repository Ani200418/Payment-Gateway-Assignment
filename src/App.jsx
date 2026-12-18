import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import CardPreview from './components/CardPreview';
import PaymentForm from './components/PaymentForm';
import PaymentStatus from './components/PaymentStatus';
import StatusScreen from './components/StatusScreen';
import TransactionDetails from './components/TransactionDetails';
import TransactionHistory from './components/TransactionHistory';
import { useFormValidation } from './hooks/useFormValidation';
import { usePayment } from './hooks/usePayment';
import { usePaymentStore } from './store/paymentStore';
import { TX_STATUS } from './utils/transactionUtils';

export default function App() {
  const form = useFormValidation();
  const payment = usePayment();
  const [focusToken, setFocusToken] = useState(0);

  const selectedId = usePaymentStore((s) => s.selectedTransactionId);
  const selectTransaction = usePaymentStore((s) => s.selectTransaction);
  const closeTransaction = usePaymentStore((s) => s.closeTransaction);
  const selectedTransaction = payment.transactions.find((tx) => tx.id === selectedId) ?? null;

  const showStatusScreen = payment.status !== TX_STATUS.IDLE && payment.currentTransaction;

  const startNewPayment = () => {
    payment.resetPayment();
    form.reset();
    setFocusToken((n) => n + 1);
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar__inner">
          <a className="brand" href="#top" aria-label="Paygate home">
            <span className="brand__mark" aria-hidden="true">
              <ShieldCheck size={20} />
            </span>
            Paygate
          </a>
          <span className="sandbox-pill">Sandbox mode</span>
        </div>
      </header>

      <main className="shell" id="top">
        <section className="checkout" aria-labelledby="checkout-title">
          <div className="panel checkout__form">
            <div className="checkout__intro">
              <h1 id="checkout-title">Make a payment</h1>
              <p>Enter card details to run a simulated payment. Failed or timed-out payments can be retried up to 3 times.</p>
            </div>

            <PaymentForm
              form={form}
              isProcessing={payment.isProcessing}
              onSubmit={payment.submitPayment}
              focusToken={focusToken}
              locked={Boolean(showStatusScreen)}
            />

            {showStatusScreen && (
              <StatusScreen
                status={payment.status}
                transaction={payment.currentTransaction}
                attempt={payment.currentAttempt}
                maxAttempts={payment.maxAttempts}
                result={payment.result}
                canRetry={payment.canRetry}
                onRetry={payment.retryPayment}
                onNewPayment={startNewPayment}
              />
            )}
          </div>

          <aside className="checkout__side" aria-label="Card preview and payment status">
            <CardPreview
              cardNumber={form.values.cardNumber}
              name={form.values.name}
              expiry={form.values.expiry}
              cardType={form.cardType}
            />
            <PaymentStatus
              status={payment.status}
              transaction={payment.currentTransaction}
              attempt={payment.currentAttempt}
              maxAttempts={payment.maxAttempts}
            />
          </aside>
        </section>

        <TransactionHistory transactions={payment.transactions} onSelect={selectTransaction} />
      </main>

      <footer className="footer">
        <p>
          Paygate is a frontend simulation built for a React assignment. It does not process real payments and never
          stores full card numbers or CVV codes.
        </p>
      </footer>

      <TransactionDetails transaction={selectedTransaction} onClose={closeTransaction} />
    </div>
  );
}
