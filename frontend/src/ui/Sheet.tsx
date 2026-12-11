import { type ReactNode, type RefObject, useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusablesIn(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE));
}

export interface SheetProps {
  open: boolean;
  title: string;
  /** Short line under the title, e.g. the event's date and venue. */
  subtitle?: ReactNode;
  onClose: () => void;
  /** Sticky area at the bottom, for the primary action. */
  footer?: ReactNode;
  /** What to focus when the sheet opens; defaults to the first focusable element. */
  initialFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
}

/**
 * A panel that slides in from the right (PLAN.md: a side sheet, not a centred
 * modal). It behaves as a modal dialog: focus moves in and is trapped, Escape
 * or a backdrop click closes it, the page behind cannot scroll, and focus
 * returns to whatever opened it.
 */
export function Sheet({ open, title, subtitle, onClose, footer, initialFocusRef, children }: SheetProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  // Read the latest onClose without re-running the open/close effect.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    if (!panel) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    (initialFocusRef?.current ?? focusablesIn(panel)[0] ?? panel).focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !panel) return;
      const items = focusablesIn(panel);
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) {
        event.preventDefault();
        panel.focus();
      } else if (event.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      opener?.focus();
    };
  }, [open, initialFocusRef]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50">
      <div
        data-testid="sheet-backdrop"
        className="absolute inset-0 animate-fade-in bg-ink/40"
        onClick={() => onCloseRef.current()}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="absolute inset-y-0 right-0 flex w-full max-w-[440px] animate-sheet-in flex-col border-l border-ink bg-card outline-none"
      >
        <header className="flex items-start justify-between gap-4 border-b border-dashed border-rule px-6 pb-4 pt-6">
          <div>
            <h2 id={titleId} className="font-display text-28 font-bold uppercase tracking-wide">
              {title}
            </h2>
            {subtitle && <div className="mt-1 text-14 text-ink-2">{subtitle}</div>}
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={() => onCloseRef.current()}
            className="-mr-2 grid size-10 shrink-0 place-items-center rounded-ticket text-ink-2 hover:bg-paper hover:text-ink"
          >
            <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path d="M3 3l10 10M13 3L3 13" />
            </svg>
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-6 py-6">{children}</div>
        {footer && <footer className="border-t border-ink px-6 py-4">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}
