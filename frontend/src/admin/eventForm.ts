import type { EventInput, EventItem } from '../api/types';
import { paiseFromRupees } from '../lib/format';
import type { Category } from '../ui/categories';

/** The event form as typed: every field is text until it is sent. */
export interface EventFormValues {
  code: string;
  name: string;
  venue: string;
  category: Category;
  /** As a datetime-local input holds it: YYYY-MM-DDTHH:mm in the admin's time zone. */
  startsAt: string;
  /** Rupees, as typed: "1,499.50". */
  price: string;
  seats: string;
}

export const EMPTY_EVENT_FORM: EventFormValues = {
  code: '',
  name: '',
  venue: '',
  category: 'CONCERT',
  startsAt: '',
  price: '',
  seats: '',
};

const pad = (n: number) => String(n).padStart(2, '0');

/** An ISO instant as a datetime-local value in the viewer's zone. */
export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formValuesFor(event: EventItem): EventFormValues {
  return {
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: toLocalInput(event.startsAt),
    price: String(event.pricePaise / 100),
    seats: String(event.seatsAvailable),
  };
}

/**
 * The request body, or the field errors that stop it being sent. Only what
 * the browser can know is checked here (the price must be an amount); every
 * other rule is the API's, and its messages are shown on the same fields.
 * The start time goes as an exact instant, so the admin's time zone is kept.
 */
export function toEventInput(values: EventFormValues): { input: EventInput } | { errors: Record<string, string> } {
  const pricePaise = paiseFromRupees(values.price);
  if (pricePaise === null) return { errors: { pricePaise: 'Enter an amount in rupees, e.g. 1499.' } };
  const start = values.startsAt ? new Date(values.startsAt) : null;
  return {
    input: {
      code: values.code,
      name: values.name,
      venue: values.venue,
      category: values.category,
      // An empty or invalid time is sent as-is for the API to report on the field.
      startsAt: start && !Number.isNaN(start.getTime()) ? start.toISOString() : values.startsAt,
      pricePaise,
      // Blank must not become 0 (Number('') is 0): NaN is sent as null, which the API reports as missing.
      seatsAvailable: values.seats.trim() === '' ? Number.NaN : Number(values.seats),
    },
  };
}
