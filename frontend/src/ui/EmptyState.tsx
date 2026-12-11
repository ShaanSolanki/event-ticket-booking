import type { ReactNode } from 'react';
import { cx } from './cx';

export interface EmptyStateProps {
  title: string;
  /** One or two plain sentences: what happened and what the user can do. */
  children?: ReactNode;
  /** The next step, usually a Button. */
  action?: ReactNode;
  /** "error" when something failed: announced as an alert and marked in signal. */
  tone?: 'empty' | 'error';
  className?: string;
}

/**
 * What a list shows when it has nothing, or could not load. Left-aligned like
 * the rest of the layout, framed by a dashed rule like an unused ticket stub.
 */
export function EmptyState({ title, children, action, tone = 'empty', className }: EmptyStateProps) {
  const isError = tone === 'error';
  return (
    <section
      role={isError ? 'alert' : undefined}
      className={cx(
        'flex flex-col items-start gap-3 rounded-ticket border-2 border-dashed px-6 py-8',
        isError ? 'border-signal' : 'border-rule',
        className,
      )}
    >
      <h2 className="font-display text-28 font-bold uppercase tracking-wide">
        {isError && <span aria-hidden="true" className="mr-2 text-signal">!</span>}
        {title}
      </h2>
      {children && <p className="max-w-prose text-16 text-ink-2">{children}</p>}
      {action && <div className="mt-2">{action}</div>}
    </section>
  );
}
