import { createContext, type ReactNode, useContext } from 'react';

const ClockContext = createContext<() => Date>(() => new Date());

/**
 * Where the app reads the current time: real time in the browser, a fixed
 * moment in tests, so "Started" and "can cancel" are checkable.
 */
export function ClockProvider({ now, children }: { now: () => Date; children: ReactNode }) {
  return <ClockContext.Provider value={now}>{children}</ClockContext.Provider>;
}

export function useNow(): () => Date {
  return useContext(ClockContext);
}
