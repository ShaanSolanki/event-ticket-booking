import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import type { EventItem } from '../api/types';
import { SeatMeter } from '../events/SeatMeter';
import { formatEventDate, formatMoney } from '../lib/format';
import { Button } from '../ui/Button';
import { cx } from '../ui/cx';
import { Input } from '../ui/Input';

const CELL = 'flex flex-col gap-0.5 md:table-cell md:px-3 md:py-4 md:align-top';

export interface AdminEventRowProps {
  event: EventItem;
  /** Resolves to field errors (empty when it worked). */
  onAddSeats: (event: EventItem, seats: number) => Promise<Record<string, string>>;
  onDelete: (event: EventItem) => void;
  deleting: boolean;
}

type Panel = 'none' | 'add-seats' | 'confirm-delete';

/** One event in the admin list, with Edit, Add seats (inline) and Delete (asks first). */
export function AdminEventRow({ event, onAddSeats, onDelete, deleting }: AdminEventRowProps) {
  const [panel, setPanel] = useState<Panel>('none');
  const [seats, setSeats] = useState('');
  const [error, setError] = useState<string>();
  const [adding, setAdding] = useState(false);
  const seatsRef = useRef<HTMLInputElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (panel === 'add-seats') seatsRef.current?.focus();
    if (panel === 'confirm-delete') keepRef.current?.focus();
  }, [panel]);

  async function submitSeats(e: FormEvent) {
    e.preventDefault();
    setAdding(true);
    const errors = await onAddSeats(event, seats.trim() === '' ? Number.NaN : Number(seats));
    setAdding(false);
    if (errors.seats ?? errors.body) {
      setError(errors.seats ?? errors.body);
      return;
    }
    setPanel('none');
    setSeats('');
    setError(undefined);
  }

  return (
    <tr className="grid grid-cols-2 gap-x-4 gap-y-3 border-b border-rule py-4 md:table-row md:py-0">
      <td className={cx(CELL, 'col-span-2')}>
        <span className="block font-display text-20 font-bold uppercase leading-tight tracking-wide">{event.name}</span>
        <span className="block text-14 text-ink-2">
          {event.venue} · <span className="figures whitespace-nowrap">{event.code}</span>
        </span>
      </td>
      <td className={CELL}>
        <time dateTime={event.startsAt} className="figures whitespace-nowrap text-14">
          {formatEventDate(event.startsAt)}
        </time>
      </td>
      <td className={cx(CELL, 'md:text-right')}>
        <span className="figures text-14">{formatMoney(event.pricePaise)}</span>
      </td>
      <td className={cx(CELL, 'col-span-2 md:w-60')}>
        <SeatMeter seatsAvailable={event.seatsAvailable} capacity={event.capacity} />
      </td>
      <td className={cx(CELL, 'col-span-2 md:text-right')}>
        {panel === 'add-seats' ? (
          <form onSubmit={submitSeats} noValidate className="flex flex-wrap items-end gap-2 md:justify-end">
            <Input
              ref={seatsRef}
              label="Seats to add"
              type="number"
              inputMode="numeric"
              min={1}
              value={seats}
              onChange={(e) => setSeats(e.target.value)}
              error={error}
              className="w-36 text-left"
              figures
            />
            <Button type="submit" size="sm" busy={adding} className="h-11">
              Add
            </Button>
            <Button size="sm" variant="quiet" className="h-11" onClick={() => setPanel('none')}>
              Close
            </Button>
          </form>
        ) : panel === 'confirm-delete' ? (
          <div role="group" aria-label={`Delete ${event.name}?`} className="flex flex-wrap items-center gap-2 md:justify-end">
            <span aria-hidden="true" className="text-14 font-medium">
              Delete for good?
            </span>
            <Button ref={keepRef} size="sm" variant="secondary" onClick={() => setPanel('none')} disabled={deleting}>
              Keep event
            </Button>
            <Button size="sm" variant="danger" busy={deleting} onClick={() => onDelete(event)}>
              Yes, delete
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2 md:justify-end">
            <Link
              to={`/admin/events/${event.id}/edit`}
              aria-label={`Edit ${event.name}`}
              className="inline-flex h-9 items-center rounded-ticket border border-ink px-3 text-14 font-semibold hover:bg-ink hover:text-paper"
            >
              Edit
            </Link>
            <Button size="sm" variant="secondary" aria-label={`Add seats to ${event.name}`} onClick={() => setPanel('add-seats')}>
              Add seats
            </Button>
            <Button size="sm" variant="quiet" aria-label={`Delete ${event.name}`} onClick={() => setPanel('confirm-delete')}>
              Delete
            </Button>
          </div>
        )}
      </td>
    </tr>
  );
}
