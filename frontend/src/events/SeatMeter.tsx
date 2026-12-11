import { cx } from '../ui/cx';

/** Under this share of seats left, the meter turns signal and says so in words. */
const ALMOST_GONE_SHARE = 0.1;

/**
 * A thin bar plus "128 / 400 left" in tabular figures (PLAN.md section 6).
 * It is an ARIA meter, so screen readers hear "128 of 400 seats left".
 */
export function SeatMeter({ seatsAvailable, capacity }: { seatsAvailable: number; capacity: number }) {
  const share = capacity > 0 ? seatsAvailable / capacity : 0;
  const almostGone = seatsAvailable > 0 && share < ALMOST_GONE_SHARE;
  const soldOut = seatsAvailable <= 0;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <span className={cx('figures whitespace-nowrap text-14', soldOut ? 'text-ink-2' : almostGone ? 'font-semibold text-signal' : 'text-ink')}>
          {seatsAvailable.toLocaleString('en-IN')} / {capacity.toLocaleString('en-IN')} left
        </span>
        {almostGone && <span className="text-12 font-semibold uppercase tracking-wider text-signal">Almost gone</span>}
      </div>
      <div
        role="meter"
        aria-label="Seats left"
        aria-valuemin={0}
        aria-valuemax={capacity}
        aria-valuenow={seatsAvailable}
        aria-valuetext={`${seatsAvailable} of ${capacity} seats left`}
        className="h-1 w-full overflow-hidden bg-rule"
      >
        <div
          className={cx('h-full transition-[width] duration-200', almostGone ? 'bg-signal' : 'bg-go')}
          style={{ width: `${Math.min(100, share * 100)}%` }}
        />
      </div>
    </div>
  );
}
