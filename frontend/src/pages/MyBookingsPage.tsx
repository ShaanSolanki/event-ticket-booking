import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api/client';
import type { MyBooking } from '../api/types';
import { BookingRow } from '../bookings/BookingRow';
import { useNow } from '../lib/clock';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { FormMessage } from '../ui/FormMessage';
import { Loading, Skeleton } from '../ui/Skeleton';

const HEADERS = [
  { label: 'Event', className: '' },
  { label: 'When', className: '' },
  { label: 'Tickets', className: 'text-right' },
  { label: 'Paid', className: 'text-right' },
  { label: 'Status', className: '' },
  { label: 'Action', className: 'sr-only' },
];

/** The logged-in user's bookings as a ledger, newest first, with cancel where it is still allowed. */
export function MyBookingsPage() {
  const now = useNow();
  const queryClient = useQueryClient();
  const [announcement, setAnnouncement] = useState('');

  const bookings = useQuery({
    queryKey: ['bookings'],
    queryFn: () => api<{ bookings: MyBooking[] }>('/api/bookings/me').then((r) => r.bookings),
  });

  const cancel = useMutation({
    mutationFn: (booking: MyBooking) => api(`/api/bookings/${booking.id}/cancel`, { method: 'POST' }),
    onSuccess: async (_data, booking) => {
      setAnnouncement(
        `Booking for ${booking.event.name} cancelled. ${booking.tickets} ${booking.tickets === 1 ? 'seat' : 'seats'} returned.`,
      );
      // The seats are back on sale, so the events list is out of date too.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['bookings'] }),
        queryClient.invalidateQueries({ queryKey: ['events'] }),
      ]);
    },
  });

  function content() {
    if (bookings.isPending) {
      return (
        <Loading label="Loading your bookings" className="flex flex-col gap-4">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </Loading>
      );
    }
    if (bookings.isError) {
      return (
        <EmptyState
          tone="error"
          title="Could not load your bookings"
          action={<Button onClick={() => void bookings.refetch()}>Try again</Button>}
        >
          {bookings.error.message}
        </EmptyState>
      );
    }
    if (bookings.data.length === 0) {
      return (
        <EmptyState
          title="No bookings yet"
          action={
            <Link to="/events" className="inline-flex h-11 items-center rounded-ticket bg-ink px-5 font-semibold text-paper hover:bg-ink/90">
              Browse events
            </Link>
          }
        >
          Tickets you book show up here, with what you paid and the option to cancel before the event starts.
        </EmptyState>
      );
    }
    return (
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">Your bookings, newest first</caption>
        <thead className="sr-only md:not-sr-only">
          <tr className="border-b border-ink">
            {HEADERS.map((h) => (
              <th key={h.label} scope="col" className={`px-3 pb-2 text-12 font-semibold uppercase tracking-wider text-ink-2 ${h.className}`}>
                {h.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="block md:table-row-group">
          {bookings.data.map((booking) => (
            <BookingRow
              key={booking.id}
              booking={booking}
              now={now()}
              cancelling={cancel.isPending && cancel.variables?.id === booking.id}
              onCancel={(b) => {
                setAnnouncement('');
                cancel.mutate(b);
              }}
            />
          ))}
        </tbody>
      </table>
    );
  }

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-ink pb-6">
        <h1 className="font-display text-44 font-extrabold uppercase leading-none sm:text-64">My bookings</h1>
        {bookings.data && bookings.data.length > 0 && (
          <p className="figures text-14 text-ink-2">
            {bookings.data.length} {bookings.data.length === 1 ? 'booking' : 'bookings'}
          </p>
        )}
      </div>
      <p role="status" className="mb-4 text-14 font-medium text-go empty:hidden">
        {announcement}
      </p>
      <div className="mb-4">
        <FormMessage message={cancel.error?.message ?? null} />
      </div>
      {content()}
    </>
  );
}
