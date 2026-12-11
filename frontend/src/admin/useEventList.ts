import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import type { EventItem } from '../api/types';

/**
 * Every upcoming event, for the admin pages. Its key starts with 'events'
 * like the public list, so one invalidation refreshes both after a change.
 */
export function useEventList() {
  return useQuery({
    queryKey: ['events', 'all'],
    queryFn: () => api<{ events: EventItem[] }>('/api/events/search').then((r) => r.events),
  });
}
