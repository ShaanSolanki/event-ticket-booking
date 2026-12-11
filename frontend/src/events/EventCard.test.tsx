import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { anEvent, NOW } from '../test/fixtures';
import { EventCard } from './EventCard';

describe('EventCard', () => {
  it('shows the event like a ticket: name, venue, date, price and seats left', () => {
    render(<EventCard event={anEvent({ name: 'Ragas at Dusk' })} now={NOW} onBook={() => {}} />);

    const card = screen.getByRole('article', { name: 'Ragas at Dusk' });
    expect(card).toHaveTextContent('Shanmukhananda Hall, Mumbai');
    expect(card).toHaveTextContent('SAT 14 FEB · 19:30');
    expect(card).toHaveTextContent('₹1,499');
    expect(screen.getByRole('meter', { name: 'Seats left' })).toHaveAttribute('aria-valuetext', '128 of 400 seats left');
  });

  it('lets an upcoming event with seats be booked', async () => {
    const onBook = vi.fn();
    const event = anEvent({ name: 'Ragas at Dusk' });
    render(<EventCard event={event} now={NOW} onBook={onBook} />);

    await userEvent.click(screen.getByRole('button', { name: 'Book Ragas at Dusk' }));

    expect(onBook).toHaveBeenCalledWith(event);
  });

  it('disables Book with the reason "Sold out" when no seats are left', () => {
    render(<EventCard event={anEvent({ name: 'Glass Room', seatsAvailable: 0 })} now={NOW} onBook={() => {}} />);

    expect(screen.getByRole('button', { name: 'Sold out' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: /^Book/ })).not.toBeInTheDocument();
  });

  it('disables Book with the reason "Started" once the start time has come, even with seats left', () => {
    render(
      <EventCard event={anEvent({ name: 'Derby Day', startsAt: NOW.toISOString() })} now={NOW} onBook={() => {}} />,
    );

    expect(screen.getByRole('button', { name: 'Started' })).toBeDisabled();
  });

  it('warns in words when fewer than 10% of seats are left', () => {
    render(<EventCard event={anEvent({ seatsAvailable: 7, capacity: 400 })} now={NOW} onBook={() => {}} />);

    expect(screen.getByText('Almost gone')).toBeInTheDocument();
  });

  it('does not warn when 10% or more are left', () => {
    render(<EventCard event={anEvent({ seatsAvailable: 40, capacity: 400 })} now={NOW} onBook={() => {}} />);

    expect(screen.queryByText('Almost gone')).not.toBeInTheDocument();
  });
});
