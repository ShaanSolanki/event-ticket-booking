import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { TicketStepper } from './TicketStepper';

function Harness({ start = 1, max }: { start?: number; max: number }) {
  const [value, setValue] = useState(start);
  return (
    <>
      <TicketStepper value={value} max={max} onChange={setValue} />
      <output data-testid="value">{value}</output>
    </>
  );
}

const field = () => screen.getByRole('spinbutton', { name: 'Tickets' });
const fewer = () => screen.getByRole('button', { name: 'One ticket fewer' });
const more = () => screen.getByRole('button', { name: 'One ticket more' });

describe('TicketStepper', () => {
  it('cannot go below 1: the minus button is disabled at 1', async () => {
    render(<Harness max={5} />);

    expect(fewer()).toBeDisabled();
    await userEvent.click(fewer());
    expect(screen.getByTestId('value')).toHaveTextContent('1');
  });

  it('counts up one at a time and stops at the seats left', async () => {
    render(<Harness start={3} max={4} />);

    await userEvent.click(more());
    expect(screen.getByTestId('value')).toHaveTextContent('4');
    expect(more()).toBeDisabled();
    await userEvent.click(more());
    expect(screen.getByTestId('value')).toHaveTextContent('4');

    await userEvent.click(fewer());
    expect(screen.getByTestId('value')).toHaveTextContent('3');
  });

  it('pulls a typed number above the seats left back down to the seats left', async () => {
    render(<Harness max={5} />);

    await userEvent.clear(field());
    await userEvent.type(field(), '40');
    await userEvent.tab();

    expect(screen.getByTestId('value')).toHaveTextContent('5');
    expect(field()).toHaveValue(5);
  });

  it('turns a typed 0, a blank or a fraction into a whole number of at least 1', async () => {
    render(<Harness start={3} max={5} />);

    await userEvent.clear(field());
    await userEvent.type(field(), '0');
    await userEvent.tab();
    expect(screen.getByTestId('value')).toHaveTextContent('1');

    await userEvent.clear(field());
    await userEvent.tab();
    expect(screen.getByTestId('value')).toHaveTextContent('1');

    await userEvent.clear(field());
    await userEvent.type(field(), '2.7');
    await userEvent.tab();
    expect(screen.getByTestId('value')).toHaveTextContent('2');
  });

  it('counts a typed number that is already in range at once, so the total follows the keyboard', async () => {
    render(<Harness max={50} />);

    await userEvent.clear(field());
    await userEvent.type(field(), '12');

    expect(field()).toHaveFocus();
    expect(screen.getByTestId('value')).toHaveTextContent('12');
  });

  it('tells assistive tech the allowed range', () => {
    render(<Harness max={5} />);

    expect(field()).toHaveAttribute('min', '1');
    expect(field()).toHaveAttribute('max', '5');
    expect(field()).toHaveAccessibleDescription('Up to 5 tickets.');
  });
});
