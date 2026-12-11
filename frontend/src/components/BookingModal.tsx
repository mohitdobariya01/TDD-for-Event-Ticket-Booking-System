import { Minus, Plus, Ticket, X } from 'lucide-react';
import React, { useState } from 'react';
import type { EventItem } from '../types';
import { formatCurrency, formatEventDate } from '../utils/format';

interface BookingModalProps {
  event: EventItem;
  onClose: () => void;
  onConfirm: (eventId: number, tickets: number) => Promise<void>;
}

export function BookingModal({ event, onClose, onConfirm }: BookingModalProps) {
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalPrice = tickets * event.ticketPrice;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onConfirm(event.id, tickets);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <span className="inline-block rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-700">
              {event.eventCode}
            </span>
            <h2 id="booking-modal-title" className="mt-1 text-xl font-bold text-slate-900">
              Book Tickets
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
          <p className="font-semibold text-slate-900">{event.name}</p>
          <p className="mt-1 text-slate-600">{event.venue}</p>
          <p className="mt-0.5 text-slate-500">{formatEventDate(event.dateTime)}</p>
          <p className="mt-2 text-xs font-medium text-indigo-700">
            {event.seatsAvailable} seats remaining · {formatCurrency(event.ticketPrice)} / ticket
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="ticket-quantity"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Number of Tickets
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Decrease tickets"
                onClick={() => setTickets((prev) => Math.max(1, prev - 1))}
                disabled={tickets <= 1 || submitting}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              >
                <Minus className="h-4 w-4" />
              </button>

              <input
                id="ticket-quantity"
                type="number"
                min={1}
                max={event.seatsAvailable}
                value={tickets}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  if (!Number.isNaN(val)) {
                    setTickets(Math.max(1, Math.min(event.seatsAvailable, val)));
                  }
                }}
                className="h-10 w-24 rounded-lg border border-slate-300 text-center text-base font-bold text-slate-900 focus:border-indigo-500 focus:outline-none"
              />

              <button
                type="button"
                aria-label="Increase tickets"
                onClick={() =>
                  setTickets((prev) => Math.min(event.seatsAvailable, prev + 1))
                }
                disabled={tickets >= event.seatsAvailable || submitting}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-indigo-50 px-4 py-3">
            <span className="text-sm font-medium text-indigo-900">Total Amount</span>
            <span className="text-xl font-extrabold text-indigo-700">
              {formatCurrency(totalPrice)}
            </span>
          </div>

          {error && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              <Ticket className="h-4 w-4" />
              {submitting ? 'Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
