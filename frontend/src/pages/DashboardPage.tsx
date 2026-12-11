import { CalendarRange, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../api/client';
import { BookingModal } from '../components/BookingModal';
import { EventCard } from '../components/EventCard';
import { SearchFilters } from '../components/SearchFilters';
import type { EventItem, EventSearchParams } from '../types';

interface DashboardPageProps {
  token: string;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export function DashboardPage({ token, onNotify }: DashboardPageProps) {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filters, setFilters] = useState<EventSearchParams>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const loadUpcomingEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.listEvents(token);
      setEvents(res.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadUpcomingEvents();
  }, [loadUpcomingEvents]);

  const handleSearch = async () => {
    const hasFilter = Object.values(filters).some(
      (val) => val !== undefined && val !== '' && val !== false
    );
    if (!hasFilter) {
      await loadUpcomingEvents();
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.searchEvents(token, filters);
      setEvents(res.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setFilters({});
    void loadUpcomingEvents();
  };

  const handleConfirmBooking = async (eventId: number, tickets: number) => {
    const result = await apiClient.bookTickets(token, eventId, tickets);
    setEvents((prev) =>
      prev.map((evt) => (evt.id === eventId ? result.event : evt))
    );
    onNotify(
      `Confirmed ${tickets} ${tickets === 1 ? 'ticket' : 'tickets'} for ${result.event.name}!`,
      'success'
    );
  };

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 p-6 text-white shadow-md sm:p-8">
        <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-xs">
              <Sparkles className="h-3.5 w-3.5" />
              Live Upcoming Events
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Find Your Next Experience
            </h1>
            <p className="mt-1 text-sm text-indigo-100">
              Browse upcoming concerts, conferences, sports, and theatre shows.
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-xl bg-white/15 px-4 py-3 backdrop-blur-xs">
            <CalendarRange className="h-6 w-6 text-indigo-100" />
            <div>
              <p className="text-2xl font-extrabold leading-none">{events.length}</p>
              <p className="mt-1 text-xs text-indigo-100">Upcoming Events</p>
            </div>
          </div>
        </div>
      </section>

      <SearchFilters
        filters={filters}
        onChange={setFilters}
        onSearch={() => void handleSearch()}
        onReset={handleReset}
        isLoading={loading}
      />

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center">
          <p className="text-base font-semibold text-slate-700">
            No upcoming events match your criteria
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Try clearing your filters or check back later for new listings.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              onBook={(evt) => setSelectedEvent(evt)}
            />
          ))}
        </div>
      )}

      {selectedEvent && (
        <BookingModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onConfirm={handleConfirmBooking}
        />
      )}
    </div>
  );
}
