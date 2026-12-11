import type { Category } from '../../generated/prisma/enums.js';

/** Everything an admin supplies to create or fully update an event. */
export interface EventInput {
  code: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: Date;
  pricePaise: number;
  seatsAvailable: number;
}

/** Optional search filters. Every filter given must match (they combine with AND). */
export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: Category;
  /** Earliest start time, inclusive. */
  from?: Date;
  /** Latest start time, inclusive. */
  to?: Date;
  /** Lowest ticket price in paise, inclusive. */
  minPrice?: number;
  /** Highest ticket price in paise, inclusive. */
  maxPrice?: number;
}
