import { type ReactNode, useState } from 'react';
import { Button } from '../ui/Button';
import { CATEGORIES, CATEGORY_LABEL, CATEGORY_TINT, type Category } from '../ui/categories';
import { Chip } from '../ui/Chip';
import { EmptyState } from '../ui/EmptyState';
import { Input } from '../ui/Input';
import { Sheet } from '../ui/Sheet';
import { Loading, Skeleton } from '../ui/Skeleton';
import { Stamp, TicketStub } from '../ui/TicketStub';

/**
 * A living reference for the design system (PLAN.md section 6), at
 * /styleguide. It uses the real components, so what is reviewed here is what
 * the screens get.
 */

const COLOURS: Array<{ token: string; hex: string; use: string; className: string }> = [
  { token: 'paper', hex: '#F4F0E6', use: 'Page background', className: 'bg-paper' },
  { token: 'card', hex: '#FBF9F3', use: 'Ticket surface', className: 'bg-card' },
  { token: 'ink', hex: '#16171B', use: 'Text, primary buttons', className: 'bg-ink' },
  { token: 'ink-2', hex: '#5A5852', use: 'Secondary text, field borders', className: 'bg-ink-2' },
  { token: 'rule', hex: '#D9D3C4', use: 'Hairlines, perforations (decorative only)', className: 'bg-rule' },
  { token: 'signal', hex: '#C2410C', use: 'One per screen; focus ring; errors', className: 'bg-signal' },
  { token: 'go', hex: '#2F6B4F', use: 'Confirmed, seats available', className: 'bg-go' },
];

const TYPE_SCALE: Array<{ size: string; className: string; sample: string; font: string }> = [
  { size: '64', className: 'font-display text-64 font-extrabold uppercase', sample: 'Tonight', font: 'Big Shoulders Display' },
  { size: '44', className: 'font-display text-44 font-bold uppercase', sample: 'Upcoming events', font: 'Big Shoulders Display' },
  { size: '28', className: 'font-display text-28 font-bold uppercase tracking-wide', sample: 'Ragas at Dusk', font: 'Big Shoulders Display' },
  { size: '20', className: 'text-20 font-semibold', sample: 'Shanmukhananda Hall, Mumbai', font: 'Public Sans' },
  { size: '16', className: 'text-16', sample: 'Tickets are held for you the moment you book.', font: 'Public Sans' },
  { size: '14', className: 'text-14 text-ink-2', sample: 'Cancel any time before the doors open.', font: 'Public Sans' },
  { size: '12', className: 'text-12 font-semibold uppercase tracking-wider text-ink-2', sample: 'Seats left', font: 'Public Sans' },
];

function Section({ id, title, note, children }: { id: string; title: string; note?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-6 border-t border-ink py-10 lg:grid-cols-12">
      <header className="lg:col-span-3">
        <h2 id={id} className="font-display text-28 font-bold uppercase tracking-wide">
          {title}
        </h2>
        {note && <p className="mt-2 max-w-xs text-14 text-ink-2">{note}</p>}
      </header>
      <div className="lg:col-span-9">{children}</div>
    </section>
  );
}

function SampleTicket({
  category,
  name,
  venue,
  when,
  price,
  seats,
  soldOut = false,
}: {
  category: Category;
  name: string;
  venue: string;
  when: string;
  price: string;
  seats: number;
  soldOut?: boolean;
}) {
  return (
    <TicketStub
      muted={soldOut}
      overlay={soldOut && <Stamp>Sold out</Stamp>}
      main={
        <div className="flex h-full flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <Chip category={category}>{CATEGORY_LABEL[category]}</Chip>
            <span className="figures whitespace-nowrap text-12 text-ink-2">EVT-{category.slice(0, 3)}-0214</span>
          </div>
          <h3 className="font-display text-28 font-bold uppercase leading-none tracking-wide">{name}</h3>
          <p className="text-14 text-ink-2">{venue}</p>
          <p className="figures mt-auto whitespace-nowrap text-16 font-medium">{when}</p>
        </div>
      }
      stub={
        <>
          <div>
            <p className="text-12 font-semibold uppercase tracking-wider text-ink-2">Per ticket</p>
            <p className="figures text-28 font-semibold">{price}</p>
          </div>
          {!soldOut && (
            <p className={seats <= 10 ? 'figures text-14 font-semibold text-signal' : 'figures text-14 text-go'}>
              {seats} seats left
            </p>
          )}
          <Button className="mt-auto w-full" disabledReason={soldOut ? 'Sold out' : undefined}>
            Book
          </Button>
        </>
      }
    />
  );
}

export function StyleguidePage() {
  const [filters, setFilters] = useState<Set<Category>>(new Set(['CONCERT']));
  const [sheetOpen, setSheetOpen] = useState(false);
  const [tickets, setTickets] = useState(2);

  function toggle(category: Category) {
    setFilters((current) => {
      const next = new Set(current);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  }

  return (
    <main className="mx-auto max-w-[1200px] px-6 pb-24 pt-10">
      <header className="pb-10">
        <p className="text-12 font-semibold uppercase tracking-wider text-ink-2">Design system · PLAN.md §6</p>
        <h1 className="font-display text-64 font-extrabold uppercase leading-none">Box office styleguide</h1>
        <p className="mt-4 max-w-prose text-16 text-ink-2">
          Printed tickets, a paper counter and one loud colour. Every component below is the real one the screens use.
        </p>
      </header>

      <Section id="colour" title="Colour" note="Signal is rationed: one use per screen, plus the focus ring and errors.">
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {COLOURS.map((c) => (
            <li key={c.token} className="flex flex-col gap-2">
              <span className={`h-16 rounded-ticket border border-ink ${c.className}`} />
              <span className="text-14 font-semibold">{c.token}</span>
              <span className="figures text-12 text-ink-2">{c.hex}</span>
              <span className="text-12 text-ink-2">{c.use}</span>
            </li>
          ))}
        </ul>
        <h3 className="mt-8 text-12 font-semibold uppercase tracking-wider text-ink-2">Category tints · always with ink text</h3>
        <ul className="mt-3 flex flex-wrap gap-3">
          {CATEGORIES.map((c) => (
            <li key={c} className={`rounded-ticket px-3 py-2 text-14 font-semibold ${CATEGORY_TINT[c]}`}>
              {CATEGORY_LABEL[c]}
            </li>
          ))}
        </ul>
      </Section>

      <Section id="type" title="Type" note="Big Shoulders Display for headings, Public Sans for reading, JetBrains Mono for every number.">
        <ul className="flex flex-col gap-4">
          {TYPE_SCALE.map((t) => (
            <li key={t.size} className="grid grid-cols-[3rem_1fr] items-baseline gap-4 border-b border-rule pb-4">
              <span className="figures text-12 text-ink-2">{t.size}</span>
              <span className={t.className}>{t.sample}</span>
            </li>
          ))}
          <li className="grid grid-cols-[3rem_1fr] items-baseline gap-4">
            <span className="figures text-12 text-ink-2">mono</span>
            <span className="figures text-20">₹1,499 · SAT 14 FEB · 19:30 · 128 left</span>
          </li>
        </ul>
      </Section>

      <Section id="tickets" title="Event card" note="A ticket stub: main part, perforation with notches, tear-off stub with the price and the action.">
        <div className="grid gap-6 md:grid-cols-2">
          <SampleTicket category="CONCERT" name="Ragas at Dusk" venue="Shanmukhananda Hall, Mumbai" when="SAT 14 FEB · 19:30" price="₹1,499" seats={128} />
          <SampleTicket category="SPORTS" name="Derby Day" venue="Salt Lake Stadium, Kolkata" when="SUN 01 MAR · 16:00" price="₹650" seats={7} />
          <SampleTicket category="THEATRE" name="The Glass Room" venue="Prithvi Theatre, Mumbai" when="FRI 20 FEB · 20:00" price="₹800" seats={0} soldOut />
          <SampleTicket category="CONFERENCE" name="Infra Summit" venue="KTPO, Bengaluru" when="TUE 10 MAR · 09:30" price="₹4,200" seats={312} />
        </div>
      </Section>

      <Section id="buttons" title="Buttons" note="A disabled button always says why. Signal is reserved for destructive actions.">
        <div className="flex flex-wrap items-center gap-4">
          <Button>Book 2 tickets</Button>
          <Button variant="secondary">Edit event</Button>
          <Button variant="quiet">Clear filters</Button>
          <Button variant="danger">Cancel booking</Button>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <Button disabledReason="Sold out">Book</Button>
          <Button disabledReason="Started">Book</Button>
          <Button busy>Booking…</Button>
          <Button size="sm">Small</Button>
          <Button size="sm" variant="secondary">
            Small secondary
          </Button>
        </div>
      </Section>

      <Section id="fields" title="Fields" note="Label above, help below; the API's field message replaces the help on error.">
        <div className="grid max-w-2xl gap-6 sm:grid-cols-2">
          <Input label="Email" type="email" placeholder="you@example.com" hint="We never share it." />
          <Input label="Password" type="password" defaultValue="short" error="Password must be at least 8 characters." />
          <Input label="Price" prefix="₹" figures inputMode="numeric" defaultValue="1,499" hint="Per ticket, in rupees." />
          <Input label="Venue" disabled defaultValue="Prithvi Theatre, Mumbai" />
        </div>
      </Section>

      <Section id="chips" title="Chips" note="Filter chips toggle with aria-pressed and gain a tick, so state is not shown by colour alone.">
        <div className="flex flex-wrap gap-3">
          {CATEGORIES.map((c) => (
            <Chip key={c} pressed={filters.has(c)} onClick={() => toggle(c)}>
              {CATEGORY_LABEL[c]}
            </Chip>
          ))}
        </div>
      </Section>

      <Section id="sheet" title="Side sheet" note="Booking opens from the right; the page stays in view behind it.">
        <Button variant="secondary" onClick={() => setSheetOpen(true)}>
          Open the booking sheet
        </Button>
        <Sheet
          open={sheetOpen}
          title="Ragas at Dusk"
          subtitle={<span className="figures">SAT 14 FEB · 19:30 · Shanmukhananda Hall</span>}
          onClose={() => setSheetOpen(false)}
          footer={
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-12 font-semibold uppercase tracking-wider text-ink-2">Total</p>
                <p className="figures text-28 font-semibold">₹{(1499 * tickets).toLocaleString('en-IN')}</p>
              </div>
              <Button onClick={() => setSheetOpen(false)}>Book {tickets} {tickets === 1 ? 'ticket' : 'tickets'}</Button>
            </div>
          }
        >
          <p className="text-12 font-semibold uppercase tracking-wider text-ink-2">Tickets</p>
          <div className="mt-2 flex items-center gap-3">
            <Button variant="secondary" size="sm" aria-label="One fewer" onClick={() => setTickets((n) => Math.max(1, n - 1))}>
              −
            </Button>
            <span className="figures w-10 text-center text-28 font-semibold">{tickets}</span>
            <Button variant="secondary" size="sm" aria-label="One more" onClick={() => setTickets((n) => Math.min(128, n + 1))}>
              +
            </Button>
          </div>
          <p className="figures mt-4 text-14 text-ink-2">₹1,499 × {tickets} · 128 seats left</p>
          <p className="mt-6 text-14 text-ink-2">(The real stepper and its limits are built and tested in step 9.)</p>
        </Sheet>
      </Section>

      <Section id="states" title="Loading, empty, error" note="Skeletons in the shape of the content, never spinners.">
        <div className="grid gap-6 md:grid-cols-2">
          <Loading label="Loading events" className="flex flex-col gap-3 rounded-ticket border border-rule bg-card p-5">
            <Skeleton className="h-7 w-24" />
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-5 w-40" />
          </Loading>
          <EmptyState title="No events match" action={<Button variant="secondary">Clear filters</Button>}>
            Nothing upcoming fits these filters. Try a wider date range or fewer categories.
          </EmptyState>
          <EmptyState tone="error" title="Could not load events" action={<Button>Try again</Button>}>
            The box office did not answer. Check your connection and try again.
          </EmptyState>
        </div>
      </Section>
    </main>
  );
}
