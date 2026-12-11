import type { ButtonHTMLAttributes } from 'react';
import { cx } from './cx';

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger';
type Size = 'md' | 'sm';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  /**
   * Why the button cannot be used right now ("Sold out", "Started"). When set,
   * the button is disabled and shows this text instead of its label, so a
   * disabled button always explains itself.
   */
  disabledReason?: string;
  /** A request is in flight: disabled and aria-busy, so it cannot be sent twice. */
  busy?: boolean;
}

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-ink text-paper hover:bg-ink/90',
  secondary: 'border border-ink text-ink hover:bg-ink hover:text-paper',
  quiet: 'text-ink underline decoration-rule decoration-2 underline-offset-4 hover:decoration-ink',
  // Destructive actions use the one loud colour.
  danger: 'bg-signal text-paper hover:bg-signal/90',
};

const SIZES: Record<Size, string> = {
  md: 'h-11 px-5 text-16',
  sm: 'h-9 px-3 text-14',
};

/** The app's only button. Variants follow PLAN.md: ink for primary, signal only for destructive actions. */
export function Button({
  variant = 'primary',
  size = 'md',
  disabledReason,
  busy = false,
  disabled,
  type = 'button',
  className,
  children,
  ...rest
}: ButtonProps) {
  const unavailable = Boolean(disabledReason);
  return (
    <button
      type={type}
      disabled={disabled || unavailable || busy}
      aria-busy={busy || undefined}
      className={cx(
        'inline-flex select-none items-center justify-center gap-2 rounded-ticket font-sans font-semibold tracking-tight',
        'transition-colors duration-150 ease-out-quick',
        SIZES[size],
        unavailable
          ? 'cursor-not-allowed border border-dashed border-ink-2 bg-transparent text-ink-2 uppercase'
          : VARIANTS[variant],
        !unavailable && (disabled || busy) && 'cursor-not-allowed opacity-60',
        className,
      )}
      {...rest}
    >
      {unavailable ? disabledReason : children}
    </button>
  );
}
