import { useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../api/client';
import type { EventItem } from '../api/types';
import { EMPTY_EVENT_FORM, type EventFormValues, formValuesFor, toEventInput } from '../admin/eventForm';
import { useEventList } from '../admin/useEventList';
import { useSubmit } from '../lib/useSubmit';
import { Button } from '../ui/Button';
import { CATEGORIES, CATEGORY_LABEL } from '../ui/categories';
import { EmptyState } from '../ui/EmptyState';
import { FormMessage } from '../ui/FormMessage';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Loading, Skeleton } from '../ui/Skeleton';

const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }));

function EventForm({ initial, eventId }: { initial: EventFormValues; eventId?: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [values, setValues] = useState(initial);
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const { busy, fields, message, run } = useSubmit();
  const errors = { ...fields, ...localErrors };
  const editing = Boolean(eventId);

  const set = (key: keyof EventFormValues) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const result = toEventInput(values);
    if ('errors' in result) {
      setLocalErrors(result.errors);
      return;
    }
    setLocalErrors({});
    const ok = await run(
      () =>
        editing
          ? api<{ event: EventItem }>(`/api/events/${eventId}`, { method: 'PUT', body: result.input })
          : api<{ event: EventItem }>('/api/events', { method: 'POST', body: result.input }),
      { EVENT_CODE_TAKEN: 'code' },
    );
    if (ok) {
      await queryClient.invalidateQueries({ queryKey: ['events'] });
      navigate('/admin/events');
    }
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid max-w-3xl gap-6 sm:grid-cols-2">
      <Input label="Code" value={values.code} onChange={set('code')} error={errors.code} hint="3 to 30 letters, digits or dashes. Stored in capitals." figures />
      <Select label="Category" value={values.category} onChange={set('category')} error={errors.category} options={CATEGORY_OPTIONS} />
      <Input className="sm:col-span-2" label="Name" value={values.name} onChange={set('name')} error={errors.name} />
      <Input className="sm:col-span-2" label="Venue" value={values.venue} onChange={set('venue')} error={errors.venue} />
      <Input
        label="Starts at"
        type="datetime-local"
        value={values.startsAt}
        onChange={set('startsAt')}
        error={errors.startsAt}
        hint="Your local time. Must be in the future."
        figures
      />
      <Input
        label="Price per ticket"
        prefix="₹"
        inputMode="decimal"
        value={values.price}
        onChange={set('price')}
        error={errors.pricePaise}
        hint="In rupees, e.g. 1499 or 1499.50."
        figures
      />
      <Input
        label="Seats"
        type="number"
        inputMode="numeric"
        min={0}
        value={values.seats}
        onChange={set('seats')}
        error={errors.seatsAvailable}
        hint={editing ? 'Seats still for sale. To add seats, use Add seats on the list.' : 'Seats for sale.'}
        figures
      />
      <div className="flex flex-col gap-4 sm:col-span-2">
        <FormMessage message={message} />
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" busy={busy}>
            {editing ? 'Save changes' : 'Create event'}
          </Button>
          <Link to="/admin/events" className="text-14 font-semibold underline decoration-rule decoration-2 underline-offset-4 hover:decoration-ink">
            Back to the list
          </Link>
        </div>
      </div>
    </form>
  );
}

/** Create an event, or edit one (at /admin/events/:id/edit). */
export function EventFormPage() {
  const { id } = useParams();
  const list = useEventList();
  const event = id ? list.data?.find((e) => e.id === id) : undefined;

  function body() {
    if (!id) return <EventForm initial={EMPTY_EVENT_FORM} />;
    if (list.isPending) {
      return (
        <Loading label="Loading the event" className="grid max-w-3xl gap-6 sm:grid-cols-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </Loading>
      );
    }
    if (list.isError) {
      return (
        <EmptyState tone="error" title="Could not load the event" action={<Button onClick={() => void list.refetch()}>Try again</Button>}>
          {list.error.message}
        </EmptyState>
      );
    }
    if (!event) {
      return (
        <EmptyState title="Event not found" action={<Link to="/admin/events" className="font-semibold underline underline-offset-4">Back to the list</Link>}>
          It may have been deleted, or it has already started (only upcoming events can be edited).
        </EmptyState>
      );
    }
    return <EventForm key={event.id} initial={formValuesFor(event)} eventId={event.id} />;
  }

  return (
    <>
      <div className="mb-8 border-b border-ink pb-6">
        <p className="text-12 font-semibold uppercase tracking-wider text-ink-2">Admin</p>
        <h1 className="font-display text-44 font-extrabold uppercase leading-none">
          {id ? `Edit ${event?.name ?? 'event'}` : 'New event'}
        </h1>
      </div>
      {body()}
    </>
  );
}
