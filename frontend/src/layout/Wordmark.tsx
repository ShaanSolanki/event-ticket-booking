import { Link } from 'react-router';

/** The masthead name, set like the header of a printed ticket. */
export function Wordmark() {
  return (
    <Link to="/events" className="group inline-flex items-baseline gap-2 rounded-ticket">
      <span className="font-display text-28 font-extrabold uppercase leading-none tracking-wide">Box Office</span>
      <span className="figures hidden text-12 text-ink-2 sm:inline">ADMIT ONE</span>
    </Link>
  );
}
