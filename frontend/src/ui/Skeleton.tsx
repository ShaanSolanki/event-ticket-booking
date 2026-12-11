import type { ReactNode } from 'react';
import { cx } from './cx';

/** A grey placeholder in the shape of content that is still loading. Decorative only. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cx(
        'rounded-ticket bg-[linear-gradient(90deg,var(--color-rule)_0%,var(--color-card)_50%,var(--color-rule)_100%)] bg-[length:200%_100%] animate-shimmer',
        className,
      )}
    />
  );
}

/**
 * Wraps skeletons so assistive tech hears one "Loading events" instead of
 * nothing. PLAN.md asks for skeletons that match the real layout, not spinners.
 */
export function Loading({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
