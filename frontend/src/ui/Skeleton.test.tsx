import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Loading, Skeleton } from './Skeleton';

describe('Skeleton', () => {
  it('is decorative, so screen readers skip the grey shapes', () => {
    const { container } = render(<Skeleton className="h-4 w-24" />);

    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
  });

  it('inside Loading, the region is busy and announces what is loading', () => {
    render(
      <Loading label="Loading events">
        <Skeleton className="h-4 w-24" />
      </Loading>,
    );

    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-busy', 'true');
    expect(status).toHaveTextContent('Loading events');
  });
});
