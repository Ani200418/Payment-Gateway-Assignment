import { TriangleAlert } from 'lucide-react';

/**
 * Accessible labelled input used by every field in the payment form.
 * - Visible <label> bound with htmlFor
 * - aria-invalid + aria-describedby pointing at the error / hint text
 */
export default function CardInput({
  id,
  label,
  error = '',
  hint = '',
  prefix = null,
  trailing = null,
  mono = false,
  inputRef,
  ...inputProps
}) {
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ');

  return (
    <div className="field">
      <label htmlFor={id} className="field__label">
        {label}
      </label>
      <div className={`field__control${error ? ' is-invalid' : ''}${inputProps.disabled ? ' is-disabled' : ''}`}>
        {prefix && (
          <span className="field__prefix" aria-hidden="true">
            {prefix}
          </span>
        )}
        <input
          id={id}
          ref={inputRef}
          className={mono ? 'is-mono' : undefined}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={describedBy || undefined}
          {...inputProps}
        />
        {trailing}
      </div>
      {error && (
        <p id={errorId} className="field__error">
          <TriangleAlert size={14} aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
      {hint && (
        <p id={hintId} className="field__hint">
          {hint}
        </p>
      )}
    </div>
  );
}
