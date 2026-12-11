const rupees = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const rupeesAndPaise = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Paise (the API's unit) as rupees: ₹1,499 or ₹1,499.50. Grouping is Indian (₹1,23,456). */
export function formatMoney(paise: number): string {
  const formatter = paise % 100 === 0 ? rupees : rupeesAndPaise;
  return `₹${formatter.format(paise / 100)}`;
}

const ticketDate = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** An event time as printed on a ticket, in the viewer's time zone: SAT 14 FEB · 19:30. */
export function formatEventDate(iso: string): string {
  const parts = Object.fromEntries(ticketDate.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return `${parts.weekday} ${parts.day} ${parts.month} · ${parts.hour}:${parts.minute}`.toUpperCase();
}

/**
 * A rupee amount typed by a person ("1,499" or "1499.50") as whole paise, or
 * null if it is not a non-negative amount with at most two decimals. Paise
 * are computed from the digits, not by multiplying a float, so 1499.5 is
 * exactly 149950.
 */
export function paiseFromRupees(input: string): number | null {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(input.trim().replaceAll(',', ''));
  if (!match) return null;
  const whole = Number(match[1]);
  const fraction = Number((match[2] ?? '').padEnd(2, '0'));
  return whole * 100 + fraction;
}
