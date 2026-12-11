import { Calendar, MapPin, Ticket, Users } from 'lucide-react';
import type { EventItem } from '../types';
import {
  formatCurrency,
  formatEventDate,
  getCategoryBadgeClass,
  isEventPast,
} from '../utils/format';

interface EventCardProps {
  event: EventItem;
  onBook: (event: EventItem) => void;
}

export function EventCard({ event, onBook }: EventCardProps) {
  const soldOut = event.seatsAvailable === 0;
  const past = isEventPast(event.dateTime);
  const bookDisabled = soldOut || past;

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:border-indigo-200 hover:shadow-md">
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${getCategoryBadgeClass(
              event.category
            )}`}
          >
            {event.category}
          </span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-600">
            {event.eventCode}
          </span>
        </div>

        <h3 className="mb-3 text-lg font-bold leading-snug text-slate-900">
          {event.name}
        </h3>

        <div className="space-y-2 text-sm text-slate-600">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
            <span>{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-indigo-500" />
            <span>{formatEventDate(event.dateTime)}</span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-indigo-500" />
            <span
              className={
                soldOut
                  ? 'font-semibold text-rose-600'
                  : event.seatsAvailable <= 15
                    ? 'font-semibold text-amber-600'
                    : 'text-slate-600'
              }
            >
              {soldOut
                ? 'Sold Out'
                : `${event.seatsAvailable} ${event.seatsAvailable === 1 ? 'seat' : 'seats'} available`}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Ticket Price
          </p>
          <p className="text-xl font-extrabold text-slate-900">
            {formatCurrency(event.ticketPrice)}
          </p>
        </div>

        <button
          type="button"
          disabled={bookDisabled}
          onClick={() => onBook(event)}
          aria-label={
            past
              ? `Book ${event.name} (Already Started)`
              : soldOut
                ? `Book ${event.name} (Sold Out)`
                : `Book ${event.name}`
          }
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
            bookDisabled
              ? 'cursor-not-allowed bg-slate-200 text-slate-500'
              : 'cursor-pointer bg-indigo-600 text-white shadow-sm hover:bg-indigo-700'
          }`}
        >
          <Ticket className="h-4 w-4" />
          {past ? 'Started' : soldOut ? 'Sold Out' : 'Book'}
        </button>
      </div>
    </article>
  );
}
