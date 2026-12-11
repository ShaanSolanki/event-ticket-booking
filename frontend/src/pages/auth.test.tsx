import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { ASHA, renderApp } from '../test/renderApp';
import { API, server } from '../test/server';

function emptyEventList() {
  server.use(http.get(`${API}/api/events/search`, () => HttpResponse.json({ events: [] })));
}

describe('logging in', () => {
  it('sends a visitor who is not logged in to the login page, then back where they were going', async () => {
    emptyEventList();
    server.use(
      http.post(`${API}/api/auth/login`, () => HttpResponse.json({ token: 'tok', user: ASHA })),
      http.get(`${API}/api/bookings/me`, () => HttpResponse.json({ bookings: [] })),
    );
    renderApp('/bookings');

    expect(await screen.findByRole('heading', { name: /log in/i })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'correct-horse');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('heading', { name: /my bookings/i })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/bookings');
    expect(within(screen.getByRole('banner')).getByText('Asha Rao')).toBeInTheDocument();
  });

  it("shows the API's message when the email or password is wrong", async () => {
    server.use(
      http.post(`${API}/api/auth/login`, () =>
        HttpResponse.json(
          { error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.', details: {} } },
          { status: 401 },
        ),
      ),
    );
    renderApp('/login');

    await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong-password');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.');
    expect(screen.getByTestId('location')).toHaveTextContent('/login');
  });
});

describe('registering', () => {
  it('shows each field error from the API next to its field', async () => {
    server.use(
      http.post(`${API}/api/auth/register`, () =>
        HttpResponse.json(
          {
            error: {
              code: 'VALIDATION_FAILED',
              message: 'Some fields are invalid.',
              details: { fields: { password: 'Password must be at least 8 characters.' } },
            },
          },
          { status: 400 },
        ),
      ),
    );
    renderApp('/register');

    await userEvent.type(screen.getByLabelText('Name'), 'Asha Rao');
    await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'short');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByLabelText('Password')).toHaveAccessibleDescription(
      'Password must be at least 8 characters.',
    );
  });

  it('logs the new user straight in and opens the events page', async () => {
    emptyEventList();
    server.use(http.post(`${API}/api/auth/register`, () => HttpResponse.json({ token: 'tok', user: ASHA }, { status: 201 })));
    renderApp('/register');

    await userEvent.type(screen.getByLabelText('Name'), 'Asha Rao');
    await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'correct-horse');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
  });
});

describe('logging out', () => {
  it('ends the session and returns to the login page', async () => {
    emptyEventList();
    renderApp('/events', { user: ASHA });

    await userEvent.click(await screen.findByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('heading', { name: /log in/i })).toBeInTheDocument();
    expect(localStorage.length).toBe(0);
  });
});
