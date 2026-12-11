import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type { MyBooking } from '../api/types';
import { aBooking } from '../test/fixtures';
import { ASHA, renderApp } from '../test/renderApp';
import { API, server } from '../test/server';

function serveBookings(bookings: MyBooking[]) {
  server.use(http.get(`${API}/api/bookings/me`, () => HttpResponse.json({ bookings })));
}

const rowFor = (eventName: string) => screen.getByRole('row', { name: new RegExp(eventName) });

const glassRoom = { id: 'e-glass', code: 'GLASS-1', name: 'The Glass Room', venue: 'Prithvi Theatre', category: 'THEATRE' as const, startsAt: '2026-02-20T14:30:00.000Z' };

describe('My Bookings', () => {
  it('lists each booking as a ledger row: event, date, tickets, amount paid and status', async () => {
    serveBookings([aBooking({ event: glassRoom, tickets: 2, totalPaise: 160000 })]);
    renderApp('/bookings', { user: ASHA });

    const row = await screen.findByRole('row', { name: /The Glass Room/ });
    expect(row).toHaveTextContent('FRI 20 FEB · 20:00');
    expect(row).toHaveTextContent('2');
    expect(row).toHaveTextContent('₹1,600');
    expect(row).toHaveTextContent('Confirmed');
  });

  it('shows Cancel only on bookings that can still be cancelled', async () => {
    serveBookings([
      aBooking({ event: { ...glassRoom, name: 'Can Cancel' }, canCancel: true }),
      aBooking({ event: { ...glassRoom, id: 'e2', name: 'Already Cancelled' }, status: 'CANCELLED', canCancel: false, cancelledAt: '2026-01-25T06:00:00.000Z' }),
      aBooking({ event: { ...glassRoom, id: 'e3', name: 'Already Started', startsAt: '2026-01-10T14:30:00.000Z' }, canCancel: false }),
    ]);
    renderApp('/bookings', { user: ASHA });

    await screen.findByRole('row', { name: /Can Cancel/ });
    expect(within(rowFor('Can Cancel')).getByRole('button', { name: /^Cancel/ })).toBeInTheDocument();
    expect(within(rowFor('Already Cancelled')).queryByRole('button')).not.toBeInTheDocument();
    expect(within(rowFor('Already Cancelled')).getByText('Cancelled')).toBeInTheDocument();
    expect(within(rowFor('Already Started')).queryByRole('button')).not.toBeInTheDocument();
    expect(within(rowFor('Already Started')).getByText('Past')).toBeInTheDocument();
  });

  it('asks before cancelling, and "Keep booking" changes nothing', async () => {
    let cancelCalls = 0;
    serveBookings([aBooking({ id: 'b-1', event: glassRoom, tickets: 2 })]);
    server.use(http.post(`${API}/api/bookings/b-1/cancel`, () => {
      cancelCalls += 1;
      return HttpResponse.json({});
    }));
    renderApp('/bookings', { user: ASHA });

    await userEvent.click(await screen.findByRole('button', { name: 'Cancel booking for The Glass Room' }));
    const confirm = screen.getByRole('group', { name: 'Cancel 2 tickets for The Glass Room?' });
    expect(within(confirm).getByRole('button', { name: 'Keep booking' })).toHaveFocus();
    await userEvent.click(within(confirm).getByRole('button', { name: 'Keep booking' }));

    expect(screen.queryByRole('group', { name: /^Cancel 2 tickets/ })).not.toBeInTheDocument();
    expect(cancelCalls).toBe(0);
  });

  it('cancels on confirmation and shows the booking as cancelled', async () => {
    let cancelled = false;
    const booking = aBooking({ id: 'b-1', event: glassRoom, tickets: 2 });
    server.use(
      http.get(`${API}/api/bookings/me`, () =>
        HttpResponse.json({
          bookings: [cancelled ? { ...booking, status: 'CANCELLED', canCancel: false, cancelledAt: '2026-02-01T05:00:00.000Z' } : booking],
        }),
      ),
      http.post(`${API}/api/bookings/b-1/cancel`, () => {
        cancelled = true;
        return HttpResponse.json({ booking: { ...booking, status: 'CANCELLED' } });
      }),
    );
    renderApp('/bookings', { user: ASHA });

    await userEvent.click(await screen.findByRole('button', { name: 'Cancel booking for The Glass Room' }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, cancel' }));

    await waitFor(() => expect(within(rowFor('The Glass Room')).getByText('Cancelled')).toBeInTheDocument());
    expect(within(rowFor('The Glass Room')).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('status', { name: '' })).toHaveTextContent('Booking for The Glass Room cancelled. 2 seats returned.');
  });

  it("shows the API's reason when the cancel is refused, e.g. the event started meanwhile", async () => {
    serveBookings([aBooking({ id: 'b-1', event: glassRoom })]);
    server.use(
      http.post(`${API}/api/bookings/b-1/cancel`, () =>
        HttpResponse.json(
          { error: { code: 'EVENT_STARTED', message: 'This event has already started, so the booking can no longer be cancelled.', details: {} } },
          { status: 409 },
        ),
      ),
    );
    renderApp('/bookings', { user: ASHA });

    await userEvent.click(await screen.findByRole('button', { name: 'Cancel booking for The Glass Room' }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, cancel' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('This event has already started');
  });

  it('with no bookings, points to the events page', async () => {
    serveBookings([]);
    renderApp('/bookings', { user: ASHA });

    expect(await screen.findByRole('heading', { name: /no bookings yet/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse events' })).toHaveAttribute('href', '/events');
  });

  it('shows an error with Try again when bookings cannot be loaded', async () => {
    server.use(http.get(`${API}/api/bookings/me`, () => HttpResponse.error()));
    renderApp('/bookings', { user: ASHA });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/could not load your bookings/i);
    expect(within(alert).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
