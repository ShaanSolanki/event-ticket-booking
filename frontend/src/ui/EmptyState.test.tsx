import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';
import { EmptyState } from './EmptyState';

describe('EmptyState', () => {
  it('shows a heading, a line of explanation and the next step', async () => {
    const onClear = vi.fn();
    render(
      <EmptyState
        title="No events match"
        action={<Button onClick={onClear}>Clear filters</Button>}
      >
        Try a wider date range or fewer categories.
      </EmptyState>,
    );

    expect(screen.getByRole('heading', { name: 'No events match' })).toBeInTheDocument();
    expect(screen.getByText('Try a wider date range or fewer categories.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('in its error tone, is announced as an alert', () => {
    render(
      <EmptyState tone="error" title="Could not load events">
        Check your connection and try again.
      </EmptyState>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Could not load events');
  });
});
