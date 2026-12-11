import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router';
import { api, ApiError } from '../api/client';
import type { EventItem } from '../api/types';
import { BookingSheet } from '../events/BookingSheet';
import { EventCard } from '../events/EventCard';
import { FilterBar } from '../events/FilterBar';
import { FILTER_FOR_API_FIELD, type FilterKey, filtersFromUrl, hasFilters, toApiQuery } from '../events/filters';
import { useNow } from '../lib/clock';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { Loading, Skeleton } from '../ui/Skeleton';

function TicketSkeleton() {
  return (
    <div className="flex flex-col gap-4 rounded-ticket border border-rule bg-card p-5 sm:flex-row">
      <div className="flex flex-1 flex-col gap-3">
        <Skeleton className="h-7 w-24" />
        <Skeleton className="h-7 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="mt-4 h-5 w-40" />
      </div>
      <div className="flex flex-col gap-3 sm:w-40">
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-1 w-full" />
        <Skeleton className="mt-auto h-11 w-full" />
      </div>
    </div>
  );
}

/** Upcoming events with search and filters that live in the URL, and booking in a side sheet. */
export function EventsPage() {
  const now = useNow();
  const [params, setParams] = useSearchParams();
  const filters = filtersFromUrl(params);
  const { query, errors: parseErrors } = toApiQuery(filters);
  const [booking, setBooking] = useState<EventItem | null>(null);

  const setFilter = useCallback(
    (key: FilterKey, value: string) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (value) next.set(key, value);
          else next.delete(key);
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );
  const clearAll = useCallback(() => setParams(new URLSearchParams(), { replace: true }), [setParams]);

  const events = useQuery({
    queryKey: ['events', query],
    queryFn: () => api<{ events: EventItem[] }>('/api/events/search', { params: query }).then((r) => r.events),
    // Keep showing the last results while a new filter loads, instead of flashing skeletons.
    placeholderData: keepPreviousData,
  });

  const apiFieldErrors: Partial<Record<FilterKey, string>> = {};
  const invalidFilters = events.error instanceof ApiError && events.error.code === 'VALIDATION_FAILED';
  if (invalidFilters) {
    for (const [field, message] of Object.entries((events.error as ApiError).fields)) {
      const key = FILTER_FOR_API_FIELD[field];
      if (key) apiFieldErrors[key] = message;
    }
  }
  const active = hasFilters(filters);

  function results() {
    if (events.isPending) {
      return (
        <Loading label="Loading events" className="grid gap-6 lg:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <TicketSkeleton key={i} />
          ))}
        </Loading>
      );
    }
    if (invalidFilters) {
      return (
        <EmptyState title="Check the filters">
          One of the filters above cannot be used as it is. Fix the highlighted field to see events.
        </EmptyState>
      );
    }
    if (events.isError) {
      return (
        <EmptyState
          tone="error"
          title="Could not load events"
          action={<Button onClick={() => void events.refetch()}>Try again</Button>}
        >
          {events.error.message}
        </EmptyState>
      );
    }
    const list = events.data;
    if (list.length === 0) {
      return active ? (
        <EmptyState title="No events match" action={<Button variant="secondary" onClick={clearAll}>Clear filters</Button>}>
          Nothing upcoming fits these filters. Try a wider date range, a different category or fewer words.
        </EmptyState>
      ) : (
        <EmptyState title="Nothing on sale yet">New events appear here as soon as they are announced.</EmptyState>
      );
    }
    return (
      <>
        <p className="figures mb-4 text-14 text-ink-2" aria-live="polite">
          {list.length} upcoming {list.length === 1 ? 'event' : 'events'}
        </p>
        <div className="grid gap-6 lg:grid-cols-2">
          {list.map((event) => (
            <EventCard key={event.id} event={event} now={now()} onBook={setBooking} />
          ))}
        </div>
      </>
    );
  }

  return (
    <>
      <header className="mb-6">
        <h1 className="font-display text-44 font-extrabold uppercase leading-none sm:text-64">Upcoming events</h1>
      </header>
      <FilterBar
        filters={filters}
        errors={{ ...parseErrors, ...apiFieldErrors }}
        setFilter={setFilter}
        clearAll={clearAll}
        active={active}
      />
      <section aria-label="Events" aria-busy={events.isFetching} className="pt-6">
        {results()}
      </section>
      {booking && <BookingSheet key={booking.id} event={booking} onClose={() => setBooking(null)} />}
    </>
  );
}
