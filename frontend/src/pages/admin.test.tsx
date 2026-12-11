import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type { EventItem } from '../api/types';
import { anEvent } from '../test/fixtures';
import { ADMIN, ASHA, renderApp } from '../test/renderApp';
import { API, server } from '../test/server';

/** A tiny in-memory events API, so admin changes show up in the next list. */
function fakeEventsApi(initial: EventItem[]) {
  let events = [...initial];
  const sent: { method: string; path: string; body: unknown }[] = [];
  server.use(
    http.get(`${API}/api/events/search`, () => HttpResponse.json({ events })),
    http.post(`${API}/api/events`, async ({ request }) => {
      const body = (await request.json()) as EventItem;
      sent.push({ method: 'POST', path: '/api/events', body });
      const created = { ...body, id: 'new-id', capacity: body.seatsAvailable };
      events = [...events, created];
      return HttpResponse.json({ event: created }, { status: 201 });
    }),
    http.put(`${API}/api/events/:id`, async ({ request, params }) => {
      const body = (await request.json()) as EventItem;
      sent.push({ method: 'PUT', path: `/api/events/${params.id}`, body });
      events = events.map((e) => (e.id === params.id ? { ...e, ...body } : e));
      return HttpResponse.json({ event: events.find((e) => e.id === params.id) });
    }),
    http.post(`${API}/api/events/:id/add-seats`, async ({ request, params }) => {
      const body = (await request.json()) as { seats: number };
      sent.push({ method: 'POST', path: `/api/events/${params.id}/add-seats`, body });
      events = events.map((e) =>
        e.id === params.id ? { ...e, seatsAvailable: e.seatsAvailable + body.seats, capacity: e.capacity + body.seats } : e,
      );
      return HttpResponse.json({ event: events.find((e) => e.id === params.id) });
    }),
    http.delete(`${API}/api/events/:id`, ({ params }) => {
      sent.push({ method: 'DELETE', path: `/api/events/${params.id}`, body: null });
      events = events.filter((e) => e.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return sent;
}

function apiError(status: number, code: string, message: string, fields?: Record<string, string>) {
  return HttpResponse.json({ error: { code, message, details: fields ? { fields } : {} } }, { status });
}

const rowFor = (name: string) => screen.getByRole('row', { name: new RegExp(name) });

describe('admin access', () => {
  it('shows the Admin link only to admins', async () => {
    fakeEventsApi([]);
    renderApp('/events', { user: ASHA });
    await screen.findByRole('heading', { name: /upcoming events/i });
    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
  });

  it('sends a regular user who opens an admin page back to the events page', async () => {
    fakeEventsApi([]);
    renderApp('/admin/events', { user: ASHA });

    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/events$/);
  });
});

describe('creating an event', () => {
  it('sends the price in paise and the start as an exact instant, then returns to the list', async () => {
    const sent = fakeEventsApi([]);
    renderApp('/admin/events', { user: ADMIN });

    await userEvent.click(await screen.findByRole('link', { name: 'New event' }));
    await userEvent.type(screen.getByLabelText('Code'), 'jazz-0310');
    await userEvent.type(screen.getByLabelText('Name'), 'Jazz on the Lawn');
    await userEvent.type(screen.getByLabelText('Venue'), 'NCPA, Mumbai');
    await userEvent.selectOptions(screen.getByLabelText('Category'), 'CONCERT');
    await userEvent.type(screen.getByLabelText('Starts at'), '2026-03-10T19:30');
    await userEvent.type(screen.getByLabelText('Price per ticket'), '1,499.50');
    await userEvent.type(screen.getByLabelText('Seats'), '250');
    await userEvent.click(screen.getByRole('button', { name: 'Create event' }));

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/admin\/events$/));
    expect(sent).toEqual([
      {
        method: 'POST',
        path: '/api/events',
        body: {
          code: 'jazz-0310',
          name: 'Jazz on the Lawn',
          venue: 'NCPA, Mumbai',
          category: 'CONCERT',
          startsAt: '2026-03-10T14:00:00.000Z',
          pricePaise: 149950,
          seatsAvailable: 250,
        },
      },
    ]);
    expect(await screen.findByRole('row', { name: /Jazz on the Lawn/ })).toBeInTheDocument();
  });

  it("puts the API's errors on their fields, e.g. a code already in use", async () => {
    fakeEventsApi([]);
    server.use(
      http.post(`${API}/api/events`, () =>
        apiError(409, 'EVENT_CODE_TAKEN', 'Another event already uses the code JAZZ-0310.'),
      ),
    );
    renderApp('/admin/events/new', { user: ADMIN });

    await userEvent.type(await screen.findByLabelText('Code'), 'JAZZ-0310');
    await userEvent.type(screen.getByLabelText('Price per ticket'), '100');
    await userEvent.click(screen.getByRole('button', { name: 'Create event' }));

    await waitFor(() =>
      expect(screen.getByLabelText('Code')).toHaveAccessibleDescription('Another event already uses the code JAZZ-0310.'),
    );
  });

  it('refuses a price that is not an amount without calling the API', async () => {
    const sent = fakeEventsApi([]);
    renderApp('/admin/events/new', { user: ADMIN });

    await userEvent.type(await screen.findByLabelText('Price per ticket'), 'free');
    await userEvent.click(screen.getByRole('button', { name: 'Create event' }));

    expect(screen.getByLabelText('Price per ticket')).toHaveAccessibleDescription('Enter an amount in rupees, e.g. 1499.');
    expect(sent).toEqual([]);
  });
});

describe('editing an event', () => {
  it('starts from the current details and sends the full replacement', async () => {
    const event = anEvent({ id: 'derby', code: 'DERBY-1', name: 'Derby Day', venue: 'Salt Lake Stadium', category: 'SPORTS', startsAt: '2026-03-01T10:30:00.000Z', pricePaise: 65000, seatsAvailable: 30 });
    const sent = fakeEventsApi([event]);
    renderApp('/admin/events', { user: ADMIN });

    await userEvent.click(await screen.findByRole('link', { name: 'Edit Derby Day' }));
    expect(screen.getByLabelText('Name')).toHaveValue('Derby Day');
    expect(screen.getByLabelText('Starts at')).toHaveValue('2026-03-01T16:00');
    expect(screen.getByLabelText('Price per ticket')).toHaveValue('650');
    await userEvent.clear(screen.getByLabelText('Name'));
    await userEvent.type(screen.getByLabelText('Name'), 'Derby Day: Final');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/admin\/events$/));
    expect(sent[0]).toEqual({
      method: 'PUT',
      path: '/api/events/derby',
      body: {
        code: 'DERBY-1',
        name: 'Derby Day: Final',
        venue: 'Salt Lake Stadium',
        category: 'SPORTS',
        startsAt: '2026-03-01T10:30:00.000Z',
        pricePaise: 65000,
        seatsAvailable: 30,
      },
    });
  });
});

describe('adding seats', () => {
  it('adds the given number of seats and shows the new count', async () => {
    const sent = fakeEventsApi([anEvent({ id: 'ragas', name: 'Ragas at Dusk', seatsAvailable: 10, capacity: 100 })]);
    renderApp('/admin/events', { user: ADMIN });

    await userEvent.click(await screen.findByRole('button', { name: 'Add seats to Ragas at Dusk' }));
    await userEvent.type(screen.getByLabelText('Seats to add'), '50');
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));

    await waitFor(() =>
      expect(within(rowFor('Ragas at Dusk')).getByRole('meter')).toHaveAttribute('aria-valuetext', '60 of 150 seats left'),
    );
    expect(sent).toEqual([{ method: 'POST', path: '/api/events/ragas/add-seats', body: { seats: 50 } }]);
  });
});

describe('deleting an event', () => {
  it('asks first, then deletes and removes the row', async () => {
    const sent = fakeEventsApi([anEvent({ id: 'glass', name: 'The Glass Room' })]);
    renderApp('/admin/events', { user: ADMIN });

    await userEvent.click(await screen.findByRole('button', { name: 'Delete The Glass Room' }));
    expect(sent).toEqual([]);
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }));

    await waitFor(() => expect(screen.queryByRole('row', { name: /The Glass Room/ })).not.toBeInTheDocument());
    expect(sent).toEqual([{ method: 'DELETE', path: '/api/events/glass', body: null }]);
  });

  it('explains why an event with confirmed bookings cannot be deleted', async () => {
    fakeEventsApi([anEvent({ id: 'glass', name: 'The Glass Room' })]);
    server.use(
      http.delete(`${API}/api/events/glass`, () =>
        apiError(409, 'EVENT_HAS_BOOKINGS', 'This event has confirmed bookings, so it cannot be deleted. Those bookings must be cancelled first.'),
      ),
    );
    renderApp('/admin/events', { user: ADMIN });

    await userEvent.click(await screen.findByRole('button', { name: 'Delete The Glass Room' }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('This event has confirmed bookings');
    expect(rowFor('The Glass Room')).toBeInTheDocument();
  });
});
