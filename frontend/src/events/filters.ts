import { paiseFromRupees } from '../lib/format';
import { CATEGORIES, type Category } from '../ui/categories';

/**
 * The event filters as they live in the URL (?name=&venue=&category=&from=&to=&min=&max=),
 * so a search survives a reload and can be shared. Dates are whole days
 * (YYYY-MM-DD) and prices are rupees, as a person types them.
 */
export interface EventFilters {
  name: string;
  venue: string;
  category?: Category;
  from: string;
  to: string;
  min: string;
  max: string;
}

export type FilterKey = keyof EventFilters;

export function filtersFromUrl(params: URLSearchParams): EventFilters {
  const category = params.get('category');
  return {
    name: params.get('name') ?? '',
    venue: params.get('venue') ?? '',
    category: CATEGORIES.includes(category as Category) ? (category as Category) : undefined,
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
    min: params.get('min') ?? '',
    max: params.get('max') ?? '',
  };
}

export function hasFilters(filters: EventFilters): boolean {
  return Object.values(filters).some(Boolean);
}

/** A YYYY-MM-DD day in the viewer's time zone, as the instant it starts or ends. */
function dayBoundary(day: string, end: boolean): string | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return undefined;
  const [, y, m, d] = match.map(Number) as [number, number, number, number];
  const date = end ? new Date(y, m - 1, d, 23, 59, 59, 999) : new Date(y, m - 1, d);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

/** API query names, mapped back to the filter they came from, for the API's field errors. */
export const FILTER_FOR_API_FIELD: Record<string, FilterKey> = {
  name: 'name',
  venue: 'venue',
  category: 'category',
  from: 'from',
  to: 'to',
  minPrice: 'min',
  maxPrice: 'max',
};

/**
 * The search endpoint's query: prices in paise and each date as its whole
 * local day ("to 28 Feb" includes the evening of the 28th). A price that is
 * not an amount is left out and reported as a field error instead of sent.
 */
export function toApiQuery(filters: EventFilters) {
  const errors: Partial<Record<FilterKey, string>> = {};
  function price(key: 'min' | 'max'): string | undefined {
    if (!filters[key]) return undefined;
    const paise = paiseFromRupees(filters[key]);
    if (paise === null) {
      errors[key] = 'Enter an amount in rupees, e.g. 1499.';
      return undefined;
    }
    return String(paise);
  }
  const query = {
    name: filters.name.trim() || undefined,
    venue: filters.venue.trim() || undefined,
    category: filters.category,
    from: filters.from ? dayBoundary(filters.from, false) : undefined,
    to: filters.to ? dayBoundary(filters.to, true) : undefined,
    minPrice: price('min'),
    maxPrice: price('max'),
  };
  return { query, errors };
}
