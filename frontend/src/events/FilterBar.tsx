import { useEffect, useId, useState } from 'react';
import { Button } from '../ui/Button';
import { CATEGORIES, CATEGORY_LABEL } from '../ui/categories';
import { Chip } from '../ui/Chip';
import { cx } from '../ui/cx';
import { Input } from '../ui/Input';
import type { EventFilters, FilterKey } from './filters';

/** Typing settles for this long before the URL (and so the search) updates. */
const TYPING_PAUSE_MS = 300;

/**
 * A text filter that shows each keystroke at once but writes to the URL
 * only once typing pauses, so "ragas" is one search, not five. When the URL
 * changes from outside (Clear filters, back button) the field follows it.
 */
function useTypedFilter(urlValue: string, write: (value: string) => void) {
  const [draft, setDraft] = useState(urlValue);
  useEffect(() => setDraft(urlValue), [urlValue]);
  useEffect(() => {
    if (draft === urlValue) return;
    const timer = setTimeout(() => write(draft), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [draft, urlValue, write]);
  return [draft, setDraft] as const;
}

export interface FilterBarProps {
  filters: EventFilters;
  /** Field errors from the API or from parsing, keyed by filter. */
  errors: Partial<Record<FilterKey, string>>;
  setFilter: (key: FilterKey, value: string) => void;
  clearAll: () => void;
  active: boolean;
}

/**
 * Search and filters for the events page. It sticks under the masthead on
 * wider screens so filters stay in reach while scrolling the list; on a
 * phone it scrolls away, since sticking would cover half the screen. On a
 * phone the date and price fields also fold behind "More filters", so the
 * first events are visible without scrolling; they unfold by themselves
 * when one of them is set or has an error.
 */
export function FilterBar({ filters, errors, setFilter, clearAll, active }: FilterBarProps) {
  const [name, setName] = useTypedFilter(filters.name, (v) => setFilter('name', v));
  const [venue, setVenue] = useTypedFilter(filters.venue, (v) => setFilter('venue', v));
  const [min, setMin] = useTypedFilter(filters.min, (v) => setFilter('min', v));
  const [max, setMax] = useTypedFilter(filters.max, (v) => setFilter('max', v));
  const moreId = useId();
  const extraKeys = ['from', 'to', 'min', 'max'] as const;
  const extraInUse = extraKeys.filter((k) => filters[k] || errors[k]).length;
  const [moreOpen, setMoreOpen] = useState(extraInUse > 0);
  const showMore = moreOpen || extraKeys.some((k) => errors[k]);

  return (
    <div className="z-20 -mx-4 border-b border-ink bg-paper px-4 py-4 sm:-mx-6 sm:px-6 md:sticky md:top-0">
      <form role="search" aria-label="Filter events" onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12">
          <Input className="lg:col-span-3" label="Event name" type="search" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
          <Input className="lg:col-span-3" label="Venue" type="search" value={venue} onChange={(e) => setVenue(e.target.value)} error={errors.venue} />
          <div id={moreId} className={cx(showMore ? 'grid' : 'hidden', 'gap-4 sm:contents')}>
            <Input className="lg:col-span-2" label="From" type="date" value={filters.from} onChange={(e) => setFilter('from', e.target.value)} error={errors.from} figures />
            <Input className="lg:col-span-2" label="To" type="date" value={filters.to} onChange={(e) => setFilter('to', e.target.value)} error={errors.to} figures />
            <div className="grid grid-cols-2 gap-4 sm:col-span-2 lg:col-span-2 lg:grid-cols-2">
              <Input label="Min price" prefix="₹" inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value)} error={errors.min} figures />
              <Input label="Max price" prefix="₹" inputMode="decimal" value={max} onChange={(e) => setMax(e.target.value)} error={errors.max} figures />
            </div>
          </div>
        </div>
        <Button
          variant="quiet"
          size="sm"
          aria-expanded={showMore}
          aria-controls={moreId}
          onClick={() => setMoreOpen((open) => !open)}
          className="-ml-3 self-start sm:hidden"
        >
          {showMore ? 'Fewer filters' : `More filters${extraInUse ? ` (${extraInUse})` : ''}`}
        </Button>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div role="group" aria-label="Category" className="flex flex-wrap gap-2">
            {CATEGORIES.map((category) => (
              <Chip
                key={category}
                category={category}
                pressed={filters.category === category}
                onClick={() => setFilter('category', filters.category === category ? '' : category)}
              >
                {CATEGORY_LABEL[category]}
              </Chip>
            ))}
          </div>
          {active && (
            <Button variant="quiet" size="sm" onClick={clearAll} className="ml-auto">
              Clear filters
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
