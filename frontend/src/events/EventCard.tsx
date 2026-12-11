import { useId } from 'react';
import type { EventItem } from '../api/types';
import { formatEventDate, formatMoney } from '../lib/format';
import { Button } from '../ui/Button';
import { CATEGORY_LABEL } from '../ui/categories';
import { Chip } from '../ui/Chip';
import { Stamp, TicketStub } from '../ui/TicketStub';
import { whyNotBookable } from './bookability';
import { SeatMeter } from './SeatMeter';

export interface EventCardProps {
  event: EventItem;
  /** The current time, passed in so "Started" is testable. */
  now: Date;
  onBook: (event: EventItem) => void;
}

/** One upcoming event as a ticket stub, with its Book button (or the reason it cannot be booked). */
export function EventCard({ event, now, onBook }: EventCardProps) {
  const headingId = useId();
  const reason = whyNotBookable(event, now);

  return (
    <TicketStub
      labelledBy={headingId}
      muted={Boolean(reason)}
      overlay={reason && <Stamp>{reason}</Stamp>}
      main={
        <div className="flex h-full flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <Chip category={event.category}>{CATEGORY_LABEL[event.category]}</Chip>
            <span className="figures whitespace-nowrap text-12 text-ink-2">{event.code}</span>
          </div>
          <h3 id={headingId} className="font-display text-28 font-bold uppercase leading-none tracking-wide">
            {event.name}
          </h3>
          <p className="text-14 text-ink-2">{event.venue}</p>
          <p className="figures mt-auto whitespace-nowrap text-16 font-medium">
            <time dateTime={event.startsAt}>{formatEventDate(event.startsAt)}</time>
          </p>
        </div>
      }
      stub={
        <>
          <div>
            <p className="text-12 font-semibold uppercase tracking-wider text-ink-2">Per ticket</p>
            <p className="figures text-28 font-semibold">{formatMoney(event.pricePaise)}</p>
          </div>
          <SeatMeter seatsAvailable={event.seatsAvailable} capacity={event.capacity} />
          <Button
            className="mt-auto w-full"
            disabledReason={reason}
            aria-label={reason ? undefined : `Book ${event.name}`}
            onClick={() => onBook(event)}
          >
            Book
          </Button>
        </>
      }
    />
  );
}
