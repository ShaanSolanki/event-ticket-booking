import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Chip } from './Chip';

describe('Chip', () => {
  it('as a filter toggle, reports whether it is on with aria-pressed', () => {
    render(
      <>
        <Chip pressed onClick={() => {}}>
          Concert
        </Chip>
        <Chip pressed={false} onClick={() => {}}>
          Sports
        </Chip>
      </>,
    );

    expect(screen.getByRole('button', { name: 'Concert' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Sports' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('as a filter toggle, calls onClick when pressed', async () => {
    const onClick = vi.fn();
    render(
      <Chip pressed={false} onClick={onClick}>
        Theatre
      </Chip>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Theatre' }));

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('without onClick, is a plain label and not a button', () => {
    render(<Chip category="CONCERT">Concert</Chip>);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText('Concert')).toBeInTheDocument();
  });
});
