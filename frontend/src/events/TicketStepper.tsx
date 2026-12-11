import { type Ref, useEffect, useId, useState } from 'react';

/** Keeps a ticket count whole and between 1 and the seats left. */
export function clampTickets(value: number, max: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(Math.max(1, Math.floor(value)), Math.max(1, max));
}

export interface TicketStepperProps {
  value: number;
  /** Seats left: the most that can be booked. */
  max: number;
  onChange: (value: number) => void;
  /** Lets the booking sheet put focus straight on the field when it opens. */
  inputRef?: Ref<HTMLInputElement>;
}

const STEP_BUTTON =
  'grid size-11 place-items-center rounded-ticket border border-ink text-20 font-semibold transition-colors duration-150 ' +
  'hover:bg-ink hover:text-paper disabled:cursor-not-allowed disabled:border-rule disabled:text-ink-2 disabled:hover:bg-transparent';

/**
 * − [ n ] + for choosing how many tickets. The buttons stop at 1 and at the
 * seats left. Typing is allowed (quicker for 40 tickets). A typed value
 * that is already a whole number in range counts at once, so the total
 * follows the keyboard; anything else waits and is pulled into range when
 * the field loses focus, so typing "12" never gets cut short at "1".
 */
export function TicketStepper({ value, max, onChange, inputRef }: TicketStepperProps) {
  const id = useId();
  const [draft, setDraft] = useState(String(value));

  useEffect(() => setDraft(String(value)), [value]);

  function commit(next: number) {
    const clamped = clampTickets(next, max);
    setDraft(String(clamped));
    onChange(clamped);
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-12 font-semibold uppercase tracking-wider text-ink-2">
        Tickets
      </label>
      <div className="flex items-center gap-3">
        <button type="button" aria-label="One ticket fewer" className={STEP_BUTTON} disabled={value <= 1} onClick={() => commit(value - 1)}>
          <span aria-hidden="true">−</span>
        </button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={1}
          max={max}
          step={1}
          value={draft}
          aria-describedby={`${id}-range`}
          ref={inputRef}
          onChange={(e) => {
            setDraft(e.target.value);
            const typed = Number(e.target.value);
            if (e.target.value !== '' && Number.isInteger(typed) && typed >= 1 && typed <= max) onChange(typed);
          }}
          onBlur={() => commit(Number(draft === '' ? NaN : draft))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commit(Number(draft === '' ? NaN : draft));
            }
          }}
          className="figures h-11 w-20 rounded-ticket border border-ink-2 bg-card text-center text-28 font-semibold [appearance:textfield] focus:border-ink [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <button type="button" aria-label="One ticket more" className={STEP_BUTTON} disabled={value >= max} onClick={() => commit(value + 1)}>
          <span aria-hidden="true">+</span>
        </button>
      </div>
      <p id={`${id}-range`} className="text-14 text-ink-2">
        Up to {max.toLocaleString('en-IN')} {max === 1 ? 'ticket' : 'tickets'}.
      </p>
    </div>
  );
}
