import type {
  AuthResponse,
  BookingItem,
  EventItem,
  EventPayload,
  EventSearchParams,
} from '../types';

const API_BASE = import.meta.env.VITE_API_URL ?? '/api';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      data.error || `Request failed with status ${response.status}`,
      response.status
    );
  }

  return data as T;
}

export const apiClient = {
  register(payload: { name: string; email: string; password: string }): Promise<AuthResponse> {
    return request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }): Promise<AuthResponse> {
    return request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listEvents(token: string, includePast = false): Promise<{ events: EventItem[] }> {
    const query = includePast ? '?includePast=true' : '';
    return request<{ events: EventItem[] }>(`/events${query}`, {}, token);
  },

  searchEvents(
    token: string,
    params: EventSearchParams
  ): Promise<{ events: EventItem[] }> {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== '' && value !== false) {
        searchParams.set(key, String(value));
      }
    });
    const qs = searchParams.toString();
    return request<{ events: EventItem[] }>(
      `/events/search${qs ? `?${qs}` : ''}`,
      {},
      token
    );
  },

  createEvent(token: string, payload: EventPayload): Promise<{ event: EventItem }> {
    return request<{ event: EventItem }>(
      '/events',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    );
  },

  updateEvent(
    token: string,
    eventId: number,
    payload: Partial<EventPayload>
  ): Promise<{ event: EventItem }> {
    return request<{ event: EventItem }>(
      `/events/${eventId}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token
    );
  },

  deleteEvent(token: string, eventId: number): Promise<{ message: string }> {
    return request<{ message: string }>(
      `/events/${eventId}`,
      {
        method: 'DELETE',
      },
      token
    );
  },

  addSeats(
    token: string,
    eventId: number,
    seats: number
  ): Promise<{ event: EventItem }> {
    return request<{ event: EventItem }>(
      `/events/${eventId}/add-seats`,
      {
        method: 'POST',
        body: JSON.stringify({ seats }),
      },
      token
    );
  },

  bookTickets(
    token: string,
    eventId: number,
    tickets: number
  ): Promise<{ booking: BookingItem; event: EventItem }> {
    return request<{ booking: BookingItem; event: EventItem }>(
      `/events/${eventId}/book`,
      {
        method: 'POST',
        body: JSON.stringify({ tickets }),
      },
      token
    );
  },

  getMyBookings(token: string): Promise<{ bookings: BookingItem[] }> {
    return request<{ bookings: BookingItem[] }>('/bookings/me', {}, token);
  },

  cancelBooking(
    token: string,
    bookingId: number
  ): Promise<{ booking: BookingItem; event: EventItem }> {
    return request<{ booking: BookingItem; event: EventItem }>(
      `/bookings/${bookingId}/cancel`,
      {
        method: 'POST',
      },
      token
    );
  },
};
