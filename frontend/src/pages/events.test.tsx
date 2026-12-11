import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type { EventItem } from '../api/types';
import { anEvent } from '../test/fixtures';
import { ASHA, renderApp } from '../test/renderApp';
import { API, server } from '../test/server';

/** Serves the search endpoint from `events`, and records each request's query string. */
function serveEvents(events: EventItem[]) {
  const queries: URLSearchParams[] = [];
  server.use(
    http.get(`${API}/api/events/search`, ({ request }) => {
      queries.push(new URL(request.url).searchParams);
      return HttpResponse.json({ events });
    }),
  );
  return queries;
}

const location = () => screen.getByTestId('location');

describe('events page', () => {
  it('shows a loading skeleton, then each upcoming event as a ticket', async () => {
    serveEvents([anEvent({ name: 'Ragas at Dusk' }), anEvent({ name: 'Derby Day', category: 'SPORTS' })]);
    renderApp('/events', { user: ASHA });

    expect(screen.getByRole('status', { name: 'Loading events' })).toBeInTheDocument();
    expect(await screen.findByRole('article', { name: 'Ragas at Dusk' })).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Derby Day' })).toBeInTheDocument();
    expect(screen.getByText('2 upcoming events')).toBeInTheDocument();
  });

  it('reads its filters from the URL and sends them to the API, with prices in paise and dates as whole days', async () => {
    const queries = serveEvents([]);
    renderApp('/events?category=SPORTS&venue=stadium&from=2026-02-01&to=2026-02-28&min=500&max=1500', { user: ASHA });

    await screen.findByRole('heading', { name: /no events match/i });
    const sent = queries.at(-1)!;
    expect(sent.get('category')).toBe('SPORTS');
    expect(sent.get('venue')).toBe('stadium');
    expect(sent.get('minPrice')).toBe('50000');
    expect(sent.get('maxPrice')).toBe('150000');
    // Whole days in the viewer's zone (India in tests): from 00:00 on the 1st to the end of the 28th.
    expect(sent.get('from')).toBe('2026-01-31T18:30:00.000Z');
    expect(sent.get('to')).toBe('2026-02-28T18:29:59.999Z');
    expect(screen.getByRole('button', { name: 'Sports' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('Venue')).toHaveValue('stadium');
  });

  it('writes filters into the URL as they change, so a search can be shared or bookmarked', async () => {
    const queries = serveEvents([]);
    renderApp('/events', { user: ASHA });

    await userEvent.click(await screen.findByRole('button', { name: 'Concert' }));
    await userEvent.type(screen.getByLabelText('Event name'), 'ragas');

    await waitFor(() => expect(location()).toHaveTextContent('/events?category=CONCERT&name=ragas'));
    await waitFor(() => expect(queries.at(-1)?.get('name')).toBe('ragas'));
    expect(queries.at(-1)?.get('category')).toBe('CONCERT');

    // Pressing the chosen category again removes that filter.
    await userEvent.click(screen.getByRole('button', { name: 'Concert' }));
    await waitFor(() => expect(location()).toHaveTextContent('/events?name=ragas'));
  });

  it('folds date and price filters behind "More filters" on phones, unfolding when one is in use', async () => {
    serveEvents([]);
    const { unmount } = renderApp('/events', { user: ASHA });

    const toggle = await screen.findByRole('button', { name: 'More filters' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Fewer filters' })).toHaveAttribute('aria-expanded', 'true');
    unmount();

    renderApp('/events?min=500', { user: ASHA });
    expect(await screen.findByRole('button', { name: 'Fewer filters' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('when nothing matches, says so and offers to clear the filters', async () => {
    serveEvents([]);
    renderApp('/events?name=nothing-like-this', { user: ASHA });

    const empty = await screen.findByRole('heading', { name: /no events match/i });
    await userEvent.click(within(empty.closest('section')!).getByRole('button', { name: 'Clear filters' }));

    await waitFor(() => expect(location()).toHaveTextContent(/^\/events$/));
  });

  it('with no events at all, says nothing is on sale rather than blaming the filters', async () => {
    serveEvents([]);
    renderApp('/events', { user: ASHA });

    expect(await screen.findByRole('heading', { name: /nothing on sale yet/i })).toBeInTheDocument();
  });

  it('shows an error with Try again when the events cannot be loaded, and recovers', async () => {
    serveEvents([anEvent({ name: 'Ragas at Dusk' })]);
    // Added last, so MSW tries it first; it answers once, then the list above takes over.
    server.use(http.get(`${API}/api/events/search`, () => HttpResponse.error(), { once: true }));
    renderApp('/events', { user: ASHA });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/could not load events/i);
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('article', { name: 'Ragas at Dusk' })).toBeInTheDocument();
  });

  it("puts the API's message for a bad range on the field it belongs to", async () => {
    server.use(
      http.get(`${API}/api/events/search`, () =>
        HttpResponse.json(
          {
            error: {
              code: 'VALIDATION_FAILED',
              message: 'Some fields are invalid.',
              details: { fields: { maxPrice: 'Maximum price must be at least the minimum price.' } },
            },
          },
          { status: 400 },
        ),
      ),
    );
    renderApp('/events?min=900&max=100', { user: ASHA });

    await waitFor(() =>
      expect(screen.getByLabelText('Max price')).toHaveAccessibleDescription(
        'Maximum price must be at least the minimum price.',
      ),
    );
  });
});
