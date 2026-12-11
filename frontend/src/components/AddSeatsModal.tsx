import { PlusCircle, X } from 'lucide-react';
import React, { useState } from 'react';
import type { EventItem } from '../types';

interface AddSeatsModalProps {
  event: EventItem;
  onClose: () => void;
  onConfirm: (eventId: number, seats: number) => Promise<void>;
}

export function AddSeatsModal({ event, onClose, onConfirm }: AddSeatsModalProps) {
  const [seats, setSeats] = useState('50');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onConfirm(event.id, Number(seats));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add seats');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-seats-title"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="add-seats-title" className="text-lg font-bold text-slate-900">
            Add Seats to Event
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add seats dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mb-4 text-sm text-slate-600">
          <span className="font-semibold text-slate-900">{event.name}</span> currently has{' '}
          <span className="font-semibold text-indigo-600">{event.seatsAvailable}</span>{' '}
          seats available.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="seats-to-add"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Seats to Add
            </label>
            <input
              id="seats-to-add"
              type="number"
              min="1"
              step="1"
              required
              value={seats}
              onChange={(e) => setSeats(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              <PlusCircle className="h-4 w-4" />
              {submitting ? 'Updating...' : 'Add Seats'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
