import { useEffect, useRef, useState } from 'react';
import type { MyBooking } from '../api/types';
import { formatEventDate, formatMoney } from '../lib/format';
import { Button } from '../ui/Button';
import { CATEGORY_LABEL } from '../ui/categories';
import { cx } from '../ui/cx';

type Status = 'Confirmed' | 'Cancelled' | 'Past';

/** What the ledger calls a booking: cancelled, past (the event has started) or confirmed. */
export function bookingStatus(booking: MyBooking, now: Date): Status {
  if (booking.status === 'CANCELLED') return 'Cancelled';
  return new Date(booking.event.startsAt) <= now ? 'Past' : 'Confirmed';
}

const STATUS_STYLE: Record<Status, string> = {
  Confirmed: 'border-go text-go',
  Cancelled: 'border-ink-2 text-ink-2 line-through decoration-1',
  Past: 'border-rule text-ink-2',
};

/** Small-screen label for a cell; on wider screens the table header says it. */
function CellLabel({ children }: { children: string }) {
  return (
    <span aria-hidden="true" className="text-12 font-semibold uppercase tracking-wider text-ink-2 md:hidden">
      {children}
    </span>
  );
}

const CELL = 'flex flex-col gap-0.5 md:table-cell md:px-3 md:py-4 md:align-top';

export interface BookingRowProps {
  booking: MyBooking;
  now: Date;
  cancelling: boolean;
  onCancel: (booking: MyBooking) => void;
}

/**
 * One line of the ledger. Cancel shows only when the API says this booking
 * can still be cancelled (canCancel: confirmed and the event has not
 * started). Cancelling asks first, with focus on "Keep booking" so an
 * accidental Enter changes nothing.
 */
export function BookingRow({ booking, now, cancelling, onCancel }: BookingRowProps) {
  const [confirming, setConfirming] = useState(false);
  const keepRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const status = bookingStatus(booking, now);
  const { event } = booking;
  const tickets = `${booking.tickets} ${booking.tickets === 1 ? 'ticket' : 'tickets'}`;

  useEffect(() => {
    if (confirming) keepRef.current?.focus();
  }, [confirming]);

  function keep() {
    setConfirming(false);
    // Put focus back where the user was, not at the top of the page.
    requestAnimationFrame(() => cancelRef.current?.focus());
  }

  return (
    <tr className="grid grid-cols-2 gap-x-4 gap-y-3 border-b border-rule py-4 md:table-row md:py-0">
      <td className={cx(CELL, 'col-span-2')}>
        <span className="block font-display text-20 font-bold uppercase leading-tight tracking-wide">{event.name}</span>
        <span className="block text-14 text-ink-2">
          {event.venue} · {CATEGORY_LABEL[event.category]} · <span className="figures whitespace-nowrap">{event.code}</span>
        </span>
      </td>
      <td className={CELL}>
        <CellLabel>When</CellLabel>
        <time dateTime={event.startsAt} className="figures whitespace-nowrap text-14">
          {formatEventDate(event.startsAt)}
        </time>
      </td>
      <td className={cx(CELL, 'md:text-right')}>
        <CellLabel>Tickets</CellLabel>
        <span className="figures text-14">{booking.tickets}</span>
      </td>
      <td className={cx(CELL, 'md:text-right')}>
        <CellLabel>Paid</CellLabel>
        <span className="figures block text-14 font-semibold">{formatMoney(booking.totalPaise)}</span>
        <span className="figures block whitespace-nowrap text-12 text-ink-2">
          {formatMoney(booking.unitPricePaise)} × {booking.tickets}
        </span>
      </td>
      <td className={CELL}>
        <CellLabel>Status</CellLabel>
        <span
          className={cx(
            'inline-block w-fit rounded-ticket border px-2 py-0.5 text-12 font-bold uppercase tracking-widest',
            STATUS_STYLE[status],
          )}
        >
          {status}
        </span>
      </td>
      <td className={cx(CELL, 'col-span-2 md:text-right')}>
        {booking.canCancel &&
          (confirming ? (
            <div
              role="group"
              aria-label={`Cancel ${tickets} for ${event.name}?`}
              className="flex flex-wrap items-center gap-2 md:justify-end"
            >
              <span aria-hidden="true" className="text-14 font-medium">
                Cancel {tickets}?
              </span>
              <Button ref={keepRef} size="sm" variant="secondary" onClick={keep} disabled={cancelling}>
                Keep booking
              </Button>
              <Button size="sm" variant="danger" busy={cancelling} onClick={() => onCancel(booking)}>
                Yes, cancel
              </Button>
            </div>
          ) : (
            <Button
              ref={cancelRef}
              size="sm"
              variant="secondary"
              aria-label={`Cancel booking for ${event.name}`}
              onClick={() => setConfirming(true)}
            >
              Cancel
            </Button>
          ))}
      </td>
    </tr>
  );
}
