import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

const futureIso = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

const pastIso = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

function jsonResponse(body: unknown, status = 200) {
  return Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })
  );
}

describe('EventHub Frontend SPA', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders auth form and signs in a standard user without showing Admin Console', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input);
      if (url.endsWith('/auth/login')) {
        return jsonResponse({
          token: 'jwt-user-token',
          user: {
            id: 2,
            name: 'Demo Attendee',
            email: 'demo@eventhub.com',
            role: 'user',
            createdAt: futureIso(0),
          },
        });
      }
      if (url.endsWith('/events')) {
        return jsonResponse({
          events: [
            {
              id: 1,
              eventCode: 'CONC-1',
              name: 'Synthwave Live',
              venue: 'Aurora Hall',
              category: 'concert',
              dateTime: futureIso(5),
              ticketPrice: 50,
              seatsAvailable: 20,
              createdAt: futureIso(0),
              updatedAt: futureIso(0),
            },
          ],
        });
      }
      return jsonResponse({});
    });

    render(<App />);

    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email address/i), 'demo@eventhub.com');
    await user.type(screen.getByLabelText(/password/i), 'User@123');
    const signInButtons = screen.getAllByRole('button', { name: /^sign in$/i });
    await user.click(signInButtons[signInButtons.length - 1]);

    await waitFor(() => {
      expect(screen.getByText('Synthwave Live')).toBeInTheDocument();
    });

    expect(screen.queryByRole('button', { name: /admin console/i })).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalled();
  });

  it('disables Book button for sold-out or past events and allows booking available events', async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      'eventhub_auth',
      JSON.stringify({
        token: 'jwt-user-token',
        user: {
          id: 2,
          name: 'Demo Attendee',
          email: 'demo@eventhub.com',
          role: 'user',
          createdAt: futureIso(0),
        },
      })
    );

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = String(input);
      if (url.endsWith('/events') && (!init?.method || init.method === 'GET')) {
        return jsonResponse({
          events: [
            {
              id: 1,
              eventCode: 'OPEN-1',
              name: 'Open Tech Summit',
              venue: 'Convention Center',
              category: 'conference',
              dateTime: futureIso(7),
              ticketPrice: 40,
              seatsAvailable: 10,
              createdAt: futureIso(0),
              updatedAt: futureIso(0),
            },
            {
              id: 2,
              eventCode: 'FULL-1',
              name: 'Sold Out Show',
              venue: 'Opera House',
              category: 'theatre',
              dateTime: futureIso(9),
              ticketPrice: 60,
              seatsAvailable: 0,
              createdAt: futureIso(0),
              updatedAt: futureIso(0),
            },
            {
              id: 3,
              eventCode: 'PAST-1',
              name: 'Started Match',
              venue: 'City Stadium',
              category: 'sports',
              dateTime: pastIso(1),
              ticketPrice: 30,
              seatsAvailable: 15,
              createdAt: futureIso(0),
              updatedAt: futureIso(0),
            },
          ],
        });
      }
      if (url.endsWith('/events/1/book')) {
        return jsonResponse(
          {
            booking: {
              id: 10,
              userId: 2,
              eventId: 1,
              tickets: 2,
              totalPrice: 80,
              bookedAt: futureIso(0),
              status: 'confirmed',
            },
            event: {
              id: 1,
              eventCode: 'OPEN-1',
              name: 'Open Tech Summit',
              venue: 'Convention Center',
              category: 'conference',
              dateTime: futureIso(7),
              ticketPrice: 40,
              seatsAvailable: 8,
              createdAt: futureIso(0),
              updatedAt: futureIso(0),
            },
          },
          201
        );
      }
      return jsonResponse({});
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Open Tech Summit')).toBeInTheDocument();
    });

    expect(
      screen.getByRole('button', { name: 'Book Sold Out Show (Sold Out)' })
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Book Started Match (Already Started)' })
    ).toBeDisabled();

    const openBookBtn = screen.getByRole('button', { name: 'Book Open Tech Summit' });
    expect(openBookBtn).toBeEnabled();
    await user.click(openBookBtn);

    await user.click(screen.getByRole('button', { name: /increase tickets/i }));
    expect(screen.getByText('$80.00')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(screen.getByText('8 seats available')).toBeInTheDocument();
    });
  });

  it('displays My Bookings with Cancel button only for confirmed upcoming bookings', async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      'eventhub_auth',
      JSON.stringify({
        token: 'jwt-user-token',
        user: {
          id: 2,
          name: 'Demo Attendee',
          email: 'demo@eventhub.com',
          role: 'user',
          createdAt: futureIso(0),
        },
      })
    );

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input);
      if (url.endsWith('/events')) {
        return jsonResponse({ events: [] });
      }
      if (url.endsWith('/bookings/me')) {
        return jsonResponse({
          bookings: [
            {
              id: 101,
              userId: 2,
              eventId: 1,
              tickets: 2,
              totalPrice: 100,
              bookedAt: futureIso(0),
              status: 'confirmed',
              event: {
                id: 1,
                eventCode: 'FUT-1',
                name: 'Upcoming Concert',
                venue: 'Main Arena',
                category: 'concert',
                dateTime: futureIso(4),
                ticketPrice: 50,
              },
            },
            {
              id: 102,
              userId: 2,
              eventId: 2,
              tickets: 1,
              totalPrice: 40,
              bookedAt: pastIso(2),
              status: 'cancelled',
              event: {
                id: 2,
                eventCode: 'CAN-1',
                name: 'Cancelled Play',
                venue: 'City Theatre',
                category: 'theatre',
                dateTime: futureIso(8),
                ticketPrice: 40,
              },
            },
          ],
        });
      }
      if (url.endsWith('/bookings/101/cancel')) {
        return jsonResponse({
          booking: {
            id: 101,
            userId: 2,
            eventId: 1,
            tickets: 2,
            totalPrice: 100,
            bookedAt: futureIso(0),
            status: 'cancelled',
          },
        });
      }
      return jsonResponse({});
    });

    render(<App />);

    await user.click(screen.getByRole('button', { name: /my bookings/i }));

    await waitFor(() => {
      expect(screen.getByText('Upcoming Concert')).toBeInTheDocument();
    });

    const cancelButtons = screen.getAllByRole('button', { name: /^cancel$/i });
    expect(cancelButtons).toHaveLength(1);

    await user.click(cancelButtons[0]);

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /^cancel$/i })).not.toBeInTheDocument();
    });
  });

  it('shows Admin Console for admin users and allows adding seats', async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      'eventhub_auth',
      JSON.stringify({
        token: 'jwt-admin-token',
        user: {
          id: 1,
          name: 'System Admin',
          email: 'admin@eventhub.com',
          role: 'admin',
          createdAt: futureIso(0),
        },
      })
    );

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input);
      if (url.includes('/events')) {
        if (url.endsWith('/add-seats')) {
          return jsonResponse({
            event: {
              id: 1,
              eventCode: 'ADM-1',
              name: 'Admin Summit',
              venue: 'Main Hall',
              category: 'conference',
              dateTime: futureIso(10),
              ticketPrice: 99,
              seatsAvailable: 150,
              createdAt: futureIso(0),
              updatedAt: futureIso(0),
            },
          });
        }
        return jsonResponse({
          events: [
            {
              id: 1,
              eventCode: 'ADM-1',
              name: 'Admin Summit',
              venue: 'Main Hall',
              category: 'conference',
              dateTime: futureIso(10),
              ticketPrice: 99,
              seatsAvailable: 100,
              createdAt: futureIso(0),
              updatedAt: futureIso(0),
            },
          ],
        });
      }
      return jsonResponse({});
    });

    render(<App />);

    const adminTab = screen.getByRole('button', { name: /admin console/i });
    await user.click(adminTab);

    await waitFor(() => {
      expect(screen.getByText('Admin Event Console')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /add seats/i }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /^add seats$/i }));

    await waitFor(() => {
      expect(screen.getByText('150')).toBeInTheDocument();
    });
  });

  it('submits search and filter criteria to /api/events/search', async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      'eventhub_auth',
      JSON.stringify({
        token: 'jwt-user-token',
        user: {
          id: 2,
          name: 'Demo Attendee',
          email: 'demo@eventhub.com',
          role: 'user',
          createdAt: futureIso(0),
        },
      })
    );

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input);
      if (url.includes('/events/search')) {
        return jsonResponse({
          events: [
            {
              id: 5,
              eventCode: 'CONC-99',
              name: 'Midnight Jazz',
              venue: 'Blue Note',
              category: 'concert',
              dateTime: futureIso(6),
              ticketPrice: 70,
              seatsAvailable: 25,
              createdAt: futureIso(0),
              updatedAt: futureIso(0),
            },
          ],
        });
      }
      return jsonResponse({ events: [] });
    });

    render(<App />);

    await user.type(screen.getByLabelText(/event name/i), 'Jazz');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() => {
      expect(screen.getByText('Midnight Jazz')).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/events/search?name=Jazz&category=concert'),
      expect.any(Object)
    );
  });
});
