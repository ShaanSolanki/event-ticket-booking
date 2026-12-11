import { forwardRef, type InputHTMLAttributes, type ReactNode, useId } from 'react';
import { cx } from './cx';

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label: string;
  /** Help shown under the field until there is an error. */
  hint?: ReactNode;
  /** The field's error, usually the API's details.fields message for this field. */
  error?: string;
  /** Fixed text inside the field before the value, e.g. "₹". */
  prefix?: string;
  /** Use tabular mono figures, for prices, seat counts and codes. */
  figures?: boolean;
}

/**
 * A labelled text field. The label sits above (never a placeholder pretending
 * to be one), and the hint or error is the input's accessible description,
 * so screen readers announce the error when the field gets focus.
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, prefix, figures = false, id, className, ...rest },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const noteId = `${inputId}-note`;
  const note = error ?? hint;

  return (
    <div className={cx('flex flex-col gap-1', className)}>
      <label htmlFor={inputId} className="text-12 font-semibold uppercase tracking-wider text-ink-2">
        {label}
      </label>
      <div
        className={cx(
          'flex h-11 items-center rounded-ticket border bg-card transition-colors duration-150',
          'focus-within:border-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-signal',
          error ? 'border-signal border-2' : 'border-ink-2',
        )}
      >
        {prefix && (
          <span aria-hidden="true" className="pl-3 figures text-16 text-ink-2">
            {prefix}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? noteId : undefined}
          className={cx(
            'h-full w-full min-w-0 bg-transparent px-3 text-16 text-ink outline-none placeholder:text-ink-2/70',
            figures && 'figures',
          )}
          {...rest}
        />
      </div>
      {note && (
        <p id={noteId} className={cx('text-14', error ? 'font-medium text-signal' : 'text-ink-2')}>
          {note}
        </p>
      )}
    </div>
  );
});
