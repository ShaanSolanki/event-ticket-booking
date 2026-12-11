import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { anEvent } from '../test/fixtures';
import { ASHA, renderApp } from '../test/renderApp';
import { API, server } from '../test/server';

describe('booking from the events page', () => {
  it('opens a side sheet with a stepper and a live total, books, and confirms', async () => {
    const event = anEvent({ id: 'ragas', name: 'Ragas at Dusk', pricePaise: 149900, seatsAvailable: 10, capacity: 100 });
    let seatsLeft = 10;
    let sentBody: unknown;
    server.use(
      http.get(`${API}/api/events/search`, () => HttpResponse.json({ events: [{ ...event, seatsAvailable: seatsLeft }] })),
      http.post(`${API}/api/events/ragas/book`, async ({ request }) => {
        sentBody = await request.json();
        seatsLeft -= 3;
        return HttpResponse.json(
          { booking: { id: 'b1', eventId: 'ragas', tickets: 3, unitPricePaise: 149900, totalPaise: 449700, status: 'CONFIRMED' } },
          { status: 201 },
        );
      }),
    );
    renderApp('/events', { user: ASHA });

    await userEvent.click(await screen.findByRole('button', { name: 'Book Ragas at Dusk' }));
    const sheet = screen.getByRole('dialog', { name: 'Ragas at Dusk' });
    expect(within(sheet).getByText('Per ticket').parentElement).toHaveTextContent('₹1,499');

    await userEvent.click(within(sheet).getByRole('button', { name: 'One ticket more' }));
    await userEvent.click(within(sheet).getByRole('button', { name: 'One ticket more' }));
    expect(within(sheet).getByTestId('total')).toHaveTextContent('₹4,497');

    await userEvent.click(within(sheet).getByRole('button', { name: 'Book 3 tickets' }));

    expect(await within(sheet).findByRole('heading', { name: 'Booked' })).toBeInTheDocument();
    expect(sentBody).toEqual({ tickets: 3 });
    expect(within(sheet).getByText(/3 tickets · ₹4,497 paid/)).toBeInTheDocument();
    expect(within(sheet).getByRole('link', { name: 'View my bookings' })).toHaveAttribute('href', '/bookings');

    // The list behind refreshes, so the seat count is current when the sheet closes.
    await userEvent.click(within(sheet).getByRole('button', { name: 'Done' }));
    await waitFor(() =>
      expect(screen.getByRole('meter', { name: 'Seats left' })).toHaveAttribute('aria-valuetext', '7 of 100 seats left'),
    );
  });

  it('opens with focus on the ticket count, not on Close', async () => {
    server.use(http.get(`${API}/api/events/search`, () => HttpResponse.json({ events: [anEvent({ name: 'Open Mic' })] })));
    renderApp('/events', { user: ASHA });

    await userEvent.click(await screen.findByRole('button', { name: 'Book Open Mic' }));

    expect(screen.getByRole('spinbutton', { name: 'Tickets' })).toHaveFocus();
  });

  it('when someone else took the seats first, says how many are left and lowers the limit', async () => {
    const event = anEvent({ id: 'derby', name: 'Derby Day', seatsAvailable: 5 });
    server.use(
      http.get(`${API}/api/events/search`, () => HttpResponse.json({ events: [event] })),
      http.post(`${API}/api/events/derby/book`, () =>
        HttpResponse.json(
          {
            error: {
              code: 'NOT_ENOUGH_SEATS',
              message: 'Only 2 seats are left for this event.',
              details: { seatsAvailable: 2 },
            },
          },
          { status: 409 },
        ),
      ),
    );
    renderApp('/events', { user: ASHA });

    await userEvent.click(await screen.findByRole('button', { name: 'Book Derby Day' }));
    const sheet = screen.getByRole('dialog', { name: 'Derby Day' });
    const field = within(sheet).getByRole('spinbutton', { name: 'Tickets' });
    await userEvent.clear(field);
    await userEvent.type(field, '4');
    await userEvent.tab();
    await userEvent.click(within(sheet).getByRole('button', { name: 'Book 4 tickets' }));

    expect(await within(sheet).findByRole('alert')).toHaveTextContent('Only 2 seats are left for this event.');
    expect(field).toHaveValue(2);
    expect(field).toHaveAttribute('max', '2');
  });
});
