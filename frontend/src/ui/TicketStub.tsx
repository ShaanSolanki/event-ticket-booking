import type { ReactNode } from 'react';
import { cx } from './cx';

/**
 * A half-circle bite out of the card edge at one end of the perforation: a
 * paper-coloured circle centred on the card's border, clipped to the half
 * inside the card plus 1px, so it also paints over the border line and the
 * edge reads as cut rather than drawn over.
 */
function Notch({ className }: { className: string }) {
  return <span aria-hidden="true" className={cx('absolute size-5 rounded-full border border-ink bg-paper', className)} />;
}

// Narrow screens: the perforation runs across, so the bites are on the left and right edges.
// Wide screens: it runs down, so they are on the top and bottom edges.
const NOTCH_START =
  'left-[-10.5px] top-[-9px] [clip-path:inset(0_0_0_calc(50%-1px))] ' +
  'sm:left-[-9px] sm:top-[-10.5px] sm:[clip-path:inset(calc(50%-1px)_0_0_0)]';
const NOTCH_END =
  'right-[-10.5px] top-[-9px] [clip-path:inset(0_calc(50%-1px)_0_0)] ' +
  'sm:right-auto sm:left-[-9px] sm:top-auto sm:bottom-[-10.5px] sm:[clip-path:inset(0_0_calc(50%-1px)_0)]';

export interface TicketStubProps {
  /** The main part: category, name, venue, date. */
  main: ReactNode;
  /** The tear-off part: price, seats, action. */
  stub: ReactNode;
  /**
   * Quietens the ticket, e.g. a sold-out one: text turns ink-2 (6.8:1 on card)
   * rather than fading with opacity, which dropped secondary text to 2.7:1.
   */
  muted?: boolean;
  /** Laid over the whole ticket, e.g. a "Sold out" stamp. */
  overlay?: ReactNode;
  className?: string;
  /** Id of the element that names this ticket, usually its heading. */
  labelledBy?: string;
}

/**
 * The frame of a printed ticket (PLAN.md section 6): a main part and a stub,
 * split by a dashed perforation with a half-circle notch at each end. The
 * stub sits on the right on wide screens and below on narrow ones.
 */
export function TicketStub({ main, stub, muted = false, overlay, className, labelledBy }: TicketStubProps) {
  return (
    <article
      aria-labelledby={labelledBy}
      className={cx(
        'relative flex flex-col rounded-ticket border border-ink bg-card shadow-lift sm:flex-row',
        className,
      )}
    >
      <div className={cx('min-w-0 flex-1 p-5', muted && 'text-ink-2')}>{main}</div>
      <div aria-hidden="true" className="relative shrink-0 border-t-2 border-dashed border-rule sm:border-l-2 sm:border-t-0">
        <Notch className={NOTCH_START} />
        <Notch className={NOTCH_END} />
      </div>
      <div className={cx('flex shrink-0 flex-col gap-3 p-5 sm:w-44', muted && 'text-ink-2')}>{stub}</div>
      {overlay}
    </article>
  );
}

/**
 * A rubber-stamp mark printed at an angle across a ticket, e.g. "Sold out".
 * Purely visual: the state it shows must also be in the text, e.g. on the
 * disabled Book button.
 */
export function Stamp({ children }: { children: ReactNode }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center">
      <span className="-rotate-12 rounded-ticket border-[3px] border-signal px-4 py-1 font-display text-44 font-extrabold uppercase tracking-widest text-signal opacity-90 mix-blend-multiply">
        {children}
      </span>
    </div>
  );
}
