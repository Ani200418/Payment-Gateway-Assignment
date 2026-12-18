# Paygate: Payment Gateway UI Simulation

A polished, frontend-only payment gateway built with **React + Vite** for a React.js internship assignment.
It validates card details in real time, shows a live card preview, runs payments through a **mock gateway**
with random success / failure / timeout outcomes, retries failed payments safely (same transaction ID, max 3
attempts) and keeps a transaction history in `localStorage`.

> **This is a simulation.** No real payments are processed, no payment SDK (Stripe, Razorpay, PayPal…) is used,
> and no network requests are made. Never enter a real card number.

| Desktop | Mobile (375px) |
|---|---|
| ![Payment form](docs/screenshots/desktop-form.png) | ![Mobile success](docs/screenshots/mobile-success.png) |
| ![Timeout screen](docs/screenshots/desktop-timeout.png) | ![Transaction details](docs/screenshots/desktop-details.png) |

## Features

- **Payment form** with real-time, per-field validation: cardholder name, card number, expiry (MM/YY), CVV, amount, INR/USD.
- **Card number**: auto-spacing every 4 digits, Visa / Mastercard (51–55, 2221–2720) / Amex (34, 37) detection with a badge, length check per network, **Luhn** checksum.
- **Expiry**: auto-formats to `MM/YY`, month 01–12, rejects expired cards (compared against the current month/year).
- **CVV**: digits only, 3 digits (Visa/Mastercard) or 4 (Amex), re-checked when the card network changes.
- **Amount**: digits and one decimal point only, max 2 decimals, must be greater than zero, no negatives.
- **Submit button** stays disabled until every field is valid, is disabled while processing, and relabels itself (`Processing payment…`).
- **Live `CardPreview`** (updates per keystroke, network-specific colours, chip, placeholders, never shows CVV).
- **Mock gateway** (`src/services/mockGateway.js`) with 60 / 25 / 15 outcomes and full `AbortController` support.
- **Payment lifecycle**: Idle → Processing → Success / Failed / Timeout, with a dedicated screen for each (timeout is not a generic failure).
- **6-second frontend timeout** that cancels the gateway's 8-second "slow" response.
- **Retry logic**: up to 3 attempts, "Attempt X of 3", retry without re-entering the form, final failure state after attempt 3.
- **Idempotency**: one transaction ID per payment (`crypto.randomUUID()`), reused for every retry; one history record that is updated, never duplicated.
- **Transaction history**: newest first, status badges, attempt counts, empty state, clickable rows opening a details dialog with a per-attempt log.
- **Persistence** via Zustand `persist` + `localStorage`, with a masked card (last four digits only).
- **Accessibility**: visible labels, `aria-invalid` / `aria-describedby`, visible focus rings, focus moved to the status heading on every state change, native `<dialog>` for details, `prefers-reduced-motion` respected.
- **Responsive**: verified at 375px and 1280px with no horizontal overflow.
- **Test shortcuts**: "Fill a test card" chips (Visa / Mastercard / Amex) to speed up manual testing.

## Tech stack

React 19 · Vite · JavaScript (JSX) · plain CSS (design tokens in `global.css`) · Zustand (+ `persist`) · Lucide React ·
`localStorage` · `AbortController` · `crypto.randomUUID()`. Dev only: Vitest, Testing Library, jsdom, oxlint.

## Folder structure

```
src/
├── components/
│   ├── CardInput.jsx            accessible labelled input used by every field
│   ├── CardNetworkBadge.jsx     Visa / Mastercard / Amex badge
│   ├── CardPreview.jsx          live card preview
│   ├── CurrencySelector.jsx     INR / USD segmented radio group
│   ├── PaymentForm.jsx          the form + submit button
│   ├── PaymentStatus.jsx        side panel: status, transaction ID, attempt pips
│   ├── StatusBadge.jsx          status pill (history, details, side panel)
│   ├── StatusScreen.jsx         processing / success / failed / timeout screens
│   ├── TransactionDetails.jsx   details dialog (native <dialog>)
│   └── TransactionHistory.jsx   history list + empty state
├── hooks/
│   ├── useFormValidation.js     form values, touched state, real-time errors
│   └── usePayment.js            store wrapper, aborts in-flight request on unmount
├── services/
│   └── mockGateway.js           simulated gateway (no React)
├── store/
│   └── paymentStore.js          Zustand store: lifecycle, retry, persistence
├── utils/
│   ├── cardUtils.js             network detection, Luhn, number formatting
│   ├── formatters.js            input formatting, currency, dates
│   ├── transactionUtils.js      record helpers, constants, ID generation
│   └── validation.js            field validators
├── styles/ (global.css, payment.css)
├── App.jsx
└── main.jsx
tests/                           Vitest suites (utils, gateway, store, full UI flows)
```

## Getting started

Requires Node.js 20.19+ or 22.12+ (Vite 8).

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # run the test suite
npm run lint
npm run build      # production build into dist/
npm run preview    # serve the production build locally
```

## How the mock gateway works

`processPayment(payload, signal, options?)` returns a Promise and never touches the network. It picks an outcome,
then uses `setTimeout` to simulate latency:

| Outcome | Probability | Behaviour |
|---|---:|---|
| Success | 60% | Resolves `{ status: 'success', gatewayRef }` after about 2 seconds |
| Failed | 25% | Resolves `{ status: 'failed', reason }` after about 2 seconds. Reason is one of: insufficient funds, card declined, bank authorization failed |
| Timeout | 15% | Would respond after **8 seconds** |

**Why 60/25/15?** A single `Math.random()` roll is mapped onto cumulative thresholds: `[0, 0.60)` success,
`[0.60, 0.85)` failure, `[0.85, 1)` timeout. Those widths are exactly 60%, 25% and 15%. The unit tests check
the boundaries and a 20,000-sample distribution.

**Cancellation.** If the `AbortSignal` fires, the pending timer is cleared and the Promise rejects with an
`AbortError`. The listener is added with `{ once: true }` and removed when the timer fires, so nothing leaks.

**Server-side idempotency.** The gateway also remembers transactions that already succeeded, so a repeated call
for the same transaction ID returns the same result and is never "charged" twice.

## Payment lifecycle, retry and idempotency

1. On submit, the store generates **one** ID with `crypto.randomUUID()` and creates **one** history record.
2. Each attempt increments `attempts` on that record and sets the status to `processing`.
3. The store creates an `AbortController` and starts a **6 second timer**. If it fires first, the request is
   aborted and the attempt is recorded as `timeout`. The gateway's 8-second answer never arrives, and no
   unhandled rejection occurs because every `await` is inside `try/catch/finally`, which also clears the timer.
4. On failure or timeout the user sees "Attempt X of 3" and a **Retry payment** button. Retrying calls the same
   internal `runAttempt()` with the **same transaction ID**, so the same record is updated (status, timestamp,
   failure reason, per-attempt log). A new record is never created.
5. After attempt 3, retry is disabled and a final "Maximum attempts reached" message is shown.
6. Double-submits are blocked by a module-level in-flight lock (set synchronously, so a fast double click cannot
   slip through before React re-renders) plus the disabled button.
7. The component unmount cleanup in `usePayment` aborts any in-flight request.

## Transaction persistence

Only the transaction **history** is persisted, using Zustand `persist` with `partialize`. Each record is passed
through a whitelist (`toStoredTransaction`) before it is saved. Live payment state is not persisted.

If the page is refreshed while a payment is processing, that record is closed out as `failed` on load
("The page was closed or refreshed before the payment finished") so history never shows a payment stuck on
"processing".

## Security assumptions and limitations

- **Never stored:** full card number, CVV and expiry. Only the card network and last four digits are saved.
- To allow "retry without re-entering the form", the card details are kept **in memory only** (not in
  `localStorage`) until the payment succeeds or the final attempt fails, and then they are discarded.
- This is a client-side simulation. In a real system card data would be collected by a PCI-compliant hosted
  field or SDK, never handled by your own React state, and the payment would be authorised by a server.
- `localStorage` is readable by any script on the page, so it is suitable only for non-sensitive history.
- The Amex number is grouped in 4s (`3782 8224 6310 005`) because the assignment asks for a space after every
  four digits. Real Amex cards use a 4-6-5 grouping.
- Visa numbers are accepted at 16 digits only. Older 13 and 19 digit Visa lengths are intentionally not supported.
- Fonts load from Google Fonts. If they are blocked, the UI falls back to system fonts.

## Testing

`npm test` runs 55 tests: card detection and Luhn, every validator, the 60/25/15 outcome mapping, gateway
timing and abort behaviour, the store lifecycle (success, failure, 6s timeout, retries, 3-attempt limit, double
submit, cancellation, persistence without sensitive data, refresh recovery) and full UI flows through the real
components.

## Deployment

The app is a static Vite build with no client-side routing, so no rewrite rules are needed.

**Vercel**

1. Push the repository to GitHub.
2. In Vercel choose **Add New → Project**, import the repo.
3. Framework preset: **Vite**. Build command `npm run build`, output directory `dist`. Click **Deploy**.

**Netlify**

1. Push the repository to GitHub.
2. In Netlify choose **Add new site → Import an existing project** and pick the repo.
3. Build command `npm run build`, publish directory `dist`. Click **Deploy site**.

CLI alternative: `npx vercel --prod` or `npx netlify deploy --build --prod`.
# Payment-Gateway-Assignment
