import { type ComponentPropsWithRef, useId } from 'react';
import { cx } from './cx';

export interface SelectProps extends ComponentPropsWithRef<'select'> {
  label: string;
  error?: string;
  options: ReadonlyArray<{ value: string; label: string }>;
}

/** A labelled native select (keeps the platform's accessible picker), styled like Input. */
export function Select({ label, error, options, id, className, ...rest }: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  return (
    <div className={cx('flex flex-col gap-1', className)}>
      <label htmlFor={selectId} className="text-12 font-semibold uppercase tracking-wider text-ink-2">
        {label}
      </label>
      <select
        id={selectId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${selectId}-note` : undefined}
        className={cx(
          'h-11 rounded-ticket border bg-card px-3 text-16 text-ink',
          error ? 'border-2 border-signal' : 'border-ink-2 focus:border-ink',
        )}
        {...rest}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {error && (
        <p id={`${selectId}-note`} className="text-14 font-medium text-signal">
          {error}
        </p>
      )}
    </div>
  );
}
