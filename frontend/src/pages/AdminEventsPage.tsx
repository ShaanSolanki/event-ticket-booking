import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { AdminEventRow } from '../admin/AdminEventRow';
import { useEventList } from '../admin/useEventList';
import { api, ApiError } from '../api/client';
import type { EventItem } from '../api/types';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { FormMessage } from '../ui/FormMessage';
import { Loading, Skeleton } from '../ui/Skeleton';

const NEW_EVENT_LINK =
  'inline-flex h-11 items-center rounded-ticket bg-ink px-5 font-semibold text-paper transition-colors duration-150 hover:bg-ink/90';

/** Admin: every upcoming event, with create, edit, add seats and delete. */
export function AdminEventsPage() {
  const queryClient = useQueryClient();
  const list = useEventList();
  const [announcement, setAnnouncement] = useState('');
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['events'] });

  const remove = useMutation({
    mutationFn: (event: EventItem) => api(`/api/events/${event.id}`, { method: 'DELETE' }),
    onSuccess: async (_data, event) => {
      setAnnouncement(`${event.name} deleted.`);
      await refresh();
    },
  });

  async function addSeats(event: EventItem, seats: number): Promise<Record<string, string>> {
    setAnnouncement('');
    try {
      await api(`/api/events/${event.id}/add-seats`, { method: 'POST', body: { seats } });
      setAnnouncement(`Added ${seats} ${seats === 1 ? 'seat' : 'seats'} to ${event.name}.`);
      await refresh();
      return {};
    } catch (error) {
      if (error instanceof ApiError) return Object.keys(error.fields).length > 0 ? error.fields : { seats: error.message };
      throw error;
    }
  }

  function content() {
    if (list.isPending) {
      return (
        <Loading label="Loading events" className="flex flex-col gap-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </Loading>
      );
    }
    if (list.isError) {
      return (
        <EmptyState tone="error" title="Could not load events" action={<Button onClick={() => void list.refetch()}>Try again</Button>}>
          {list.error.message}
        </EmptyState>
      );
    }
    if (list.data.length === 0) {
      return (
        <EmptyState title="No upcoming events" action={<Link to="/admin/events/new" className={NEW_EVENT_LINK}>New event</Link>}>
          Create the first one and it goes on sale straight away.
        </EmptyState>
      );
    }
    return (
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">Upcoming events, soonest first</caption>
        <thead className="sr-only md:not-sr-only">
          <tr className="border-b border-ink">
            {['Event', 'When', 'Price', 'Seats'].map((label) => (
              <th key={label} scope="col" className={`px-3 pb-2 text-12 font-semibold uppercase tracking-wider text-ink-2 ${label === 'Price' ? 'text-right' : ''}`}>
                {label}
              </th>
            ))}
            <th scope="col" className="px-3 pb-2">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="block md:table-row-group">
          {list.data.map((event) => (
            <AdminEventRow
              key={event.id}
              event={event}
              onAddSeats={addSeats}
              deleting={remove.isPending && remove.variables?.id === event.id}
              onDelete={(e) => {
                setAnnouncement('');
                remove.mutate(e);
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
        <div>
          <p className="text-12 font-semibold uppercase tracking-wider text-ink-2">Admin</p>
          <h1 className="font-display text-44 font-extrabold uppercase leading-none sm:text-64">Manage events</h1>
        </div>
        <Link to="/admin/events/new" className={NEW_EVENT_LINK}>
          New event
        </Link>
      </div>
      <p role="status" className="mb-4 text-14 font-medium text-go empty:hidden">
        {announcement}
      </p>
      <div className="mb-4">
        <FormMessage message={remove.error?.message ?? null} />
      </div>
      {content()}
    </>
  );
}
