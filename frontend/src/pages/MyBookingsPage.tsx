import { Calendar, CheckCircle2, MapPin, Ticket, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../api/client';
import type { BookingItem } from '../types';
import {
  formatCurrency,
  formatEventDate,
  isEventPast,
} from '../utils/format';

interface MyBookingsPageProps {
  token: string;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export function MyBookingsPage({ token, onNotify }: MyBookingsPageProps) {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getMyBookings(token);
      setBookings(res.bookings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load bookings');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const handleCancel = async (booking: BookingItem) => {
    setCancellingId(booking.id);
    try {
      const result = await apiClient.cancelBooking(token, booking.id);
      setBookings((prev) =>
        prev.map((item) =>
          item.id === booking.id ? { ...item, status: result.booking.status } : item
        )
      );
      onNotify(`Booking for ${booking.event.name} has been cancelled.`, 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to cancel booking',
        'error'
      );
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            View your reserved tickets and cancel upcoming bookings before event start.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-xs">
          Total Bookings: {bookings.length}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center">
          <Ticket className="mx-auto mb-3 h-8 w-8 text-slate-400" />
          <p className="text-base font-semibold text-slate-700">No bookings yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Head to Upcoming Events to reserve tickets for your first show.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const eventStarted = isEventPast(booking.event.dateTime);
            const canCancel = booking.status === 'confirmed' && !eventStarted;

            return (
              <article
                key={booking.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-600">
                      {booking.event.eventCode}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        booking.status === 'confirmed'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {booking.status === 'confirmed' ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" />
                      )}
                      {booking.status}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold text-slate-900">
                    {booking.event.name}
                  </h2>

                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-indigo-500" />
                      {booking.event.venue}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-indigo-500" />
                      {formatEventDate(booking.event.dateTime)}
                    </span>
                  </div>

                  <p className="text-xs text-slate-400">
                    Booked on {formatEventDate(booking.bookedAt)}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-6 border-t border-slate-100 pt-3 sm:border-t-0 sm:pt-0">
                  <div className="text-left sm:text-right">
                    <p className="text-xs font-medium text-slate-500">
                      {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
                    </p>
                    <p className="text-xl font-extrabold text-slate-900">
                      {formatCurrency(booking.totalPrice)}
                    </p>
                  </div>

                  {canCancel && (
                    <button
                      type="button"
                      disabled={cancellingId === booking.id}
                      onClick={() => void handleCancel(booking)}
                      className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                    >
                      {cancellingId === booking.id ? 'Cancelling...' : 'Cancel'}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
