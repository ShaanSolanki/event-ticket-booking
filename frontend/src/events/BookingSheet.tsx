import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { api, ApiError } from '../api/client';
import type { Booking, EventItem } from '../api/types';
import { useNow } from '../lib/clock';
import { formatEventDate, formatMoney } from '../lib/format';
import { Button } from '../ui/Button';
import { FormMessage } from '../ui/FormMessage';
import { Sheet } from '../ui/Sheet';
import { type NotBookableReason, whyNotBookable } from './bookability';
import { clampTickets, TicketStepper } from './TicketStepper';

const ticketWord = (n: number) => (n === 1 ? 'ticket' : 'tickets');

/**
 * The booking side sheet: choose how many tickets, see the total, book.
 * Mount it with key={event.id} so each event starts fresh at 1 ticket.
 *
 * The API decides (seats can go between opening the sheet and pressing
 * Book). When it answers NOT_ENOUGH_SEATS the sheet takes the real number
 * of seats left from the error, lowers the limit and says so.
 */
export function BookingSheet({ event, onClose }: { event: EventItem; onClose: () => void }) {
  const now = useNow();
  const queryClient = useQueryClient();
  const [tickets, setTickets] = useState(1);
  const [seatsLeft, setSeatsLeft] = useState(event.seatsAvailable);
  const [lateReason, setLateReason] = useState<NotBookableReason>();
  const doneHeading = useRef<HTMLHeadingElement>(null);
  // Open on the ticket count, not on Close, so a reflex Enter does not dismiss the sheet.
  const ticketsField = useRef<HTMLInputElement>(null);

  const booking = useMutation({
    mutationFn: (count: number) =>
      api<{ booking: Booking }>(`/api/events/${event.id}/book`, { method: 'POST', body: { tickets: count } }),
    onSuccess: () => {
      // Seat counts and My Bookings are now out of date.
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      void queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
    onError: (error) => {
      if (!(error instanceof ApiError)) return;
      if (error.code === 'NOT_ENOUGH_SEATS' && typeof error.details.seatsAvailable === 'number') {
        const left = error.details.seatsAvailable;
        setSeatsLeft(left);
        setTickets((n) => clampTickets(n, left));
        if (left === 0) setLateReason('Sold out');
      }
      if (error.code === 'EVENT_STARTED') setLateReason('Started');
    },
  });

  const booked = booking.data?.booking;
  useEffect(() => {
    if (booked) doneHeading.current?.focus();
  }, [booked]);

  const reason = lateReason ?? whyNotBookable({ ...event, seatsAvailable: seatsLeft }, now());
  const total = event.pricePaise * tickets;

  return (
    <Sheet
      open
      title={event.name}
      subtitle={
        <span className="figures">
          {formatEventDate(event.startsAt)} · {event.venue}
        </span>
      }
      onClose={onClose}
      initialFocusRef={ticketsField}
      footer={
        booked ? (
          <Button className="w-full" onClick={onClose}>
            Done
          </Button>
        ) : (
          <div className="flex items-end justify-between gap-4">
            <p data-testid="total" aria-live="polite" className="figures text-28 font-semibold leading-none">
              <span className="mb-1 block font-sans text-12 font-semibold uppercase tracking-wider text-ink-2">Total</span>
              {formatMoney(total)}
            </p>
            <Button busy={booking.isPending} disabledReason={reason} onClick={() => booking.mutate(tickets)}>
              {booking.isPending ? 'Booking…' : `Book ${tickets} ${ticketWord(tickets)}`}
            </Button>
          </div>
        )
      }
    >
      {booked ? (
        <div className="flex flex-col items-start gap-4">
          <span className="rounded-ticket border-2 border-go px-2 py-0.5 text-12 font-bold uppercase tracking-widest text-go">
            Confirmed
          </span>
          <h3 ref={doneHeading} tabIndex={-1} className="font-display text-44 font-extrabold uppercase leading-none outline-none">
            Booked
          </h3>
          <p className="figures text-20">
            {booked.tickets} {ticketWord(booked.tickets)} · {formatMoney(booked.totalPaise)} paid
          </p>
          <p className="text-14 text-ink-2">Your seats are held. You can cancel from My Bookings until the event starts.</p>
          <Link
            to="/bookings"
            className="inline-flex h-11 items-center rounded-ticket border border-ink px-5 font-semibold hover:bg-ink hover:text-paper"
          >
            View my bookings
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="flex items-baseline justify-between border-b border-dashed border-rule pb-4">
            <span className="text-12 font-semibold uppercase tracking-wider text-ink-2">Per ticket</span>
            <span className="figures text-20 font-semibold">{formatMoney(event.pricePaise)}</span>
          </div>
          {seatsLeft > 0 && <TicketStepper value={tickets} max={seatsLeft} onChange={setTickets} inputRef={ticketsField} />}
          <p className="figures text-14 text-ink-2">
            {formatMoney(event.pricePaise)} × {tickets} · {seatsLeft.toLocaleString('en-IN')} {seatsLeft === 1 ? 'seat' : 'seats'} left
          </p>
          <FormMessage message={booking.error?.message ?? null} />
        </div>
      )}
    </Sheet>
  );
}
