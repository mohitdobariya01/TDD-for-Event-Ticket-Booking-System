import { Pencil, Plus, PlusCircle, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../api/client';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { EventFormModal } from '../components/EventFormModal';
import type { EventItem, EventPayload } from '../types';
import { formatCurrency, formatEventDate, getCategoryBadgeClass } from '../utils/format';

interface AdminEventsPageProps {
  token: string;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export function AdminEventsPage({ token, onNotify }: AdminEventsPageProps) {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [addingSeatsEvent, setAddingSeatsEvent] = useState<EventItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAllEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.listEvents(token, true);
      setEvents(res.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadAllEvents();
  }, [loadAllEvents]);

  const handleCreate = async (payload: EventPayload) => {
    const res = await apiClient.createEvent(token, payload);
    setEvents((prev) =>
      [...prev, res.event].sort((a, b) => a.dateTime.localeCompare(b.dateTime))
    );
    onNotify(`Created event "${res.event.name}".`, 'success');
  };

  const handleUpdate = async (payload: EventPayload) => {
    if (!editingEvent) return;
    const res = await apiClient.updateEvent(token, editingEvent.id, payload);
    setEvents((prev) =>
      prev
        .map((evt) => (evt.id === editingEvent.id ? res.event : evt))
        .sort((a, b) => a.dateTime.localeCompare(b.dateTime))
    );
    onNotify(`Updated event "${res.event.name}".`, 'success');
  };

  const handleDelete = async (event: EventItem) => {
    try {
      await apiClient.deleteEvent(token, event.id);
      setEvents((prev) => prev.filter((evt) => evt.id !== event.id));
      onNotify(`Deleted event "${event.name}".`, 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to delete event',
        'error'
      );
    }
  };

  const handleAddSeats = async (eventId: number, seats: number) => {
    const res = await apiClient.addSeats(token, eventId, seats);
    setEvents((prev) => prev.map((evt) => (evt.id === eventId ? res.event : evt)));
    onNotify(
      `Added ${seats} seats to "${res.event.name}" (Total: ${res.event.seatsAvailable}).`,
      'success'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Admin Event Console
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create, edit, delete events, and replenish seat inventory.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add Event
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3.5">Code</th>
                <th className="px-5 py-3.5">Event</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">Date &amp; Time</th>
                <th className="px-5 py-3.5">Price</th>
                <th className="px-5 py-3.5">Seats</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                    Loading events...
                  </td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                    No events found. Click &quot;Add Event&quot; to create one.
                  </td>
                </tr>
              ) : (
                events.map((event) => (
                  <tr key={event.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4 font-mono text-xs font-semibold text-slate-700">
                      {event.eventCode}
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-900">{event.name}</p>
                      <p className="text-xs text-slate-500">{event.venue}</p>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${getCategoryBadgeClass(
                          event.category
                        )}`}
                      >
                        {event.category}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {formatEventDate(event.dateTime)}
                    </td>
                    <td className="px-5 py-4 font-semibold text-slate-900">
                      {formatCurrency(event.ticketPrice)}
                    </td>
                    <td className="px-5 py-4 font-semibold text-slate-900">
                      {event.seatsAvailable}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setAddingSeatsEvent(event)}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                          Add Seats
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingEvent(event)}
                          aria-label={`Edit ${event.name}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(event)}
                          aria-label={`Delete ${event.name}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showCreateModal && (
        <EventFormModal
          onClose={() => setShowCreateModal(false)}
          onSubmit={handleCreate}
        />
      )}

      {editingEvent && (
        <EventFormModal
          initialEvent={editingEvent}
          onClose={() => setEditingEvent(null)}
          onSubmit={handleUpdate}
        />
      )}

      {addingSeatsEvent && (
        <AddSeatsModal
          event={addingSeatsEvent}
          onClose={() => setAddingSeatsEvent(null)}
          onConfirm={handleAddSeats}
        />
      )}
    </div>
  );
}
