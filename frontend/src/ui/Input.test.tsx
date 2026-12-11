import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Input } from './Input';

describe('Input', () => {
  it('is labelled by its label, so clicking the label focuses it', async () => {
    render(<Input label="Email" type="email" />);

    await userEvent.click(screen.getByText('Email'));

    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveFocus();
  });

  it('describes itself with its hint', () => {
    render(<Input label="Price" hint="In rupees, e.g. 1499" />);

    expect(screen.getByRole('textbox', { name: 'Price' })).toHaveAccessibleDescription('In rupees, e.g. 1499');
  });

  it('with an error, is marked invalid and announces the error instead of the hint', () => {
    render(<Input label="Password" hint="At least 8 characters" error="Password must be at least 8 characters." />);

    const input = screen.getByRole('textbox', { name: 'Password' });
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription('Password must be at least 8 characters.');
    expect(screen.queryByText('At least 8 characters')).not.toBeInTheDocument();
  });
});
