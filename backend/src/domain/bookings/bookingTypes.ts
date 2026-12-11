import type { BookingStatus, Category } from '../../generated/prisma/enums.js';

/** A booking row as Prisma returns it. totalPaise is a BIGINT in the database. */
export interface BookingRow {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPricePaise: number;
  totalPaise: bigint;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
}

/** A booking as the API sends it. */
export type BookingDto = Omit<BookingRow, 'totalPaise'> & { totalPaise: number };

/**
 * JSON has no BIGINT, so totalPaise becomes a number. That is exact: the
 * largest possible total (max price x max seats, about 10^12) is far below
 * Number.MAX_SAFE_INTEGER (about 9 x 10^15).
 */
export function toBookingDto(row: BookingRow): BookingDto {
  return {
    id: row.id,
    userId: row.userId,
    eventId: row.eventId,
    tickets: row.tickets,
    unitPricePaise: row.unitPricePaise,
    totalPaise: Number(row.totalPaise),
    status: row.status,
    bookedAt: row.bookedAt,
    cancelledAt: row.cancelledAt,
  };
}

/** The event fields shown next to a booking in My Bookings. */
export interface BookedEventSummary {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: Date;
}

/** A booking in My Bookings: the booking, its event, and whether it can still be cancelled. */
export type MyBookingDto = BookingDto & { canCancel: boolean; event: BookedEventSummary };
