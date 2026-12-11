import type { ReactNode } from 'react';
import { type Category, CATEGORY_TINT } from './categories';
import { cx } from './cx';

interface CommonProps {
  /** Tints the chip with its category colour. */
  category?: Category;
  className?: string;
  children: ReactNode;
}

interface ToggleChipProps extends CommonProps {
  pressed: boolean;
  onClick: () => void;
}

interface LabelChipProps extends CommonProps {
  pressed?: undefined;
  onClick?: undefined;
}

export type ChipProps = ToggleChipProps | LabelChipProps;

const BASE =
  'inline-flex h-7 items-center gap-1.5 rounded-ticket px-2.5 text-12 font-semibold uppercase tracking-wider';

/**
 * A small uppercase tag. Given onClick it is a filter toggle (a button with
 * aria-pressed); otherwise it is a plain label, e.g. an event's category.
 */
export function Chip({ category, pressed, onClick, className, children }: ChipProps) {
  if (!onClick) {
    return (
      <span className={cx(BASE, category ? CATEGORY_TINT[category] : 'bg-paper', 'text-ink', className)}>
        {children}
      </span>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cx(
        BASE,
        'h-9 border transition-colors duration-150',
        pressed
          ? 'border-ink bg-ink text-paper'
          : cx('border-ink-2 text-ink hover:border-ink', category ? CATEGORY_TINT[category] : 'bg-card'),
        className,
      )}
    >
      {pressed && (
        <svg viewBox="0 0 12 12" aria-hidden="true" className="size-3" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M2.5 6.5l2.5 2.5 4.5-6" />
        </svg>
      )}
      {children}
    </button>
  );
}
