import type { ReactNode } from 'react';
import { TicketStub } from '../ui/TicketStub';
import { Wordmark } from './Wordmark';

/**
 * Login and register: the form on the left, and on wide screens an
 * oversized ticket on the right that sets the tone. Left-aligned like the
 * rest of the app, not a lone centred card.
 */
export function AuthLayout({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-ink">
        <div className="mx-auto max-w-[1200px] px-4 py-3 sm:px-6">
          <Wordmark />
        </div>
      </header>
      <main className="mx-auto grid max-w-[1200px] gap-12 px-4 pb-24 pt-12 sm:px-6 lg:grid-cols-12">
        <section className="lg:col-span-5">
          <h1 className="font-display text-64 font-extrabold uppercase leading-none">{title}</h1>
          <p className="mt-4 text-16 text-ink-2">{intro}</p>
          <div className="mt-8">{children}</div>
        </section>
        <div aria-hidden="true" className="hidden lg:col-span-6 lg:col-start-7 lg:block lg:pt-6">
          <TicketStub
            className="rotate-[-2deg]"
            main={
              <div className="flex flex-col gap-4 py-4">
                <span className="figures text-12 text-ink-2">No. 000001 · GENERAL ADMISSION</span>
                <span className="font-display text-64 font-extrabold uppercase leading-none">Admit one</span>
                <span className="text-16 text-ink-2">Concerts, conferences, matches and plays. Book a seat in two taps.</span>
              </div>
            }
            stub={
              <div className="flex h-full flex-col justify-between gap-6 py-4">
                <span className="text-12 font-semibold uppercase tracking-wider text-ink-2">Seat</span>
                <span className="figures text-44 font-semibold">A·14</span>
                <span className="figures text-12 text-ink-2">KEEP THIS STUB</span>
              </div>
            }
          />
        </div>
      </main>
    </div>
  );
}
