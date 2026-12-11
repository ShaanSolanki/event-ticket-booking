import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';

describe('Button', () => {
  it('runs onClick when pressed', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Book</Button>);

    await userEvent.click(screen.getByRole('button', { name: 'Book' }));

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('when given a disabledReason, is disabled and says why instead of its label', async () => {
    const onClick = vi.fn();
    render(
      <Button onClick={onClick} disabledReason="Sold out">
        Book
      </Button>,
    );

    const button = screen.getByRole('button', { name: 'Sold out' });
    expect(button).toBeDisabled();
    expect(screen.queryByText('Book')).not.toBeInTheDocument();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('while busy, is disabled and marked aria-busy so it cannot be pressed twice', async () => {
    const onClick = vi.fn();
    render(
      <Button onClick={onClick} busy>
        Book 2 tickets
      </Button>,
    );

    const button = screen.getByRole('button', { name: 'Book 2 tickets' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('defaults to type="button" so it never submits a form by accident', () => {
    render(<Button>Clear filters</Button>);

    expect(screen.getByRole('button', { name: 'Clear filters' })).toHaveAttribute('type', 'button');
  });
});
