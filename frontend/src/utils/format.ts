export function formatEventDate(isoString: string): string {
  const date = new Date(isoString);
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

export function isEventPast(isoString: string): boolean {
  return Date.parse(isoString) <= Date.now();
}

export function toDateTimeLocalValue(isoString: string): string {
  const date = new Date(isoString);
  const offsetMs = date.getTimezoneOffset() * 60 * 1000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

const CATEGORY_BADGES: Record<string, string> = {
  concert: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200',
  conference: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  sports: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  theatre: 'bg-amber-50 text-amber-700 border-amber-200',
};

export function getCategoryBadgeClass(category: string): string {
  return (
    CATEGORY_BADGES[category.toLowerCase()] ??
    'bg-slate-100 text-slate-700 border-slate-200'
  );
}
