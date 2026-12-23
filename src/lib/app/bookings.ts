/**
 * AQVIK on the web (S89): bookings - hotel rooms by the night, tent and
 * catering by the date - from the app's "bookings.json", with what each has
 * received from the entries tagged bkg:<id>. A read-only port of the app's
 * features/bookings/booking.ts and the same rules: received is income
 * tagged with the booking less any refund (an expense tagged with it); what
 * was moved to the customer's udhaar is the credit sales ("lend") tagged
 * with it; the balance is the total (with GST when charged) less both; a
 * cancelled booking asks for nothing more. Bookings and payments are
 * written in the app. Pure; tested in bookings.test.ts.
 */
export type BookingStatus = "booked" | "running" | "done" | "cancelled";
export interface Booking { id: string; number: string; kind: "room" | "event"; name: string; phone: string; title: string; from: string; to: string; amountPaise: number; gstRate: number; status: BookingStatus }
export interface BookingEntry { type: string; amount: number; tags?: string[] | string | null }
export interface BookingMoney { totalPaise: number; receivedPaise: number; balancePaise: number }

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const str = (v: unknown) => (typeof v === "string" ? v : "");
const paise = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : 0);

export function parseBookings(raw: unknown): { bookings: Booking[]; rooms: number } {
  const v = (raw && typeof raw === "object" ? raw : {}) as { bookings?: unknown; rooms?: unknown };
  const out: Booking[] = [];
  for (const b of (Array.isArray(v.bookings) ? v.bookings : []) as Array<Record<string, unknown> | null>) {
    if (!b || !str(b.id) || !str(b.name).trim() || !DAY.test(str(b.from)) || !DAY.test(str(b.to)) || str(b.to) < str(b.from) || out.some((x) => x.id === b.id)) continue;
    const status = str(b.status);
    out.push({
      id: str(b.id), number: str(b.number), kind: b.kind === "room" ? "room" : "event", name: str(b.name).trim(), phone: str(b.phone), title: str(b.title).trim(),
      from: str(b.from), to: str(b.to), amountPaise: paise(b.amountPaise), gstRate: b.gstRate === 5 || b.gstRate === 18 ? b.gstRate : 0,
      status: status === "running" || status === "done" || status === "cancelled" ? status : "booked",
    });
  }
  return { bookings: out, rooms: Array.isArray(v.rooms) ? v.rooms.length : 0 };
}

const tagList = (tags: BookingEntry["tags"]): string[] =>
  Array.isArray(tags) ? tags.map(String) : typeof tags === "string" ? tags.split(",").map((t) => t.trim()).filter(Boolean) : [];

export function bookingMoney(b: Booking, entries: readonly BookingEntry[]): BookingMoney {
  let received = 0;
  let udhaar = 0;
  for (const e of entries) {
    if (!tagList(e.tags).includes(`bkg:${b.id}`)) continue;
    if (e.type === "income") received += Number(e.amount) || 0;
    else if (e.type === "expense") received -= Number(e.amount) || 0;
    else if (e.type === "lend") udhaar += Number(e.amount) || 0;
  }
  if (b.status === "cancelled") return { totalPaise: Math.max(0, received) + udhaar, receivedPaise: received, balancePaise: 0 };
  const total = b.amountPaise + Math.round((b.amountPaise * b.gstRate) / 100);
  return { totalPaise: total, receivedPaise: received, balancePaise: Math.max(0, total - received - udhaar) };
}

const short = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;
export const datesText = (b: Booking) => (b.from === b.to ? short(b.from) : `${short(b.from)} → ${short(b.to)}`);

const STATUS: Record<Booking["kind"], Record<BookingStatus, string>> = {
  room: { booked: "Booked", running: "Checked in", done: "Checked out", cancelled: "Cancelled" },
  event: { booked: "Booked", running: "Work going on", done: "Work done", cancelled: "Cancelled" },
};
export const statusText = (b: Booking) => STATUS[b.kind][b.status];

/** Open bookings first by date, then the rest, newest first. */
export function orderBookings(list: readonly Booking[]): Booking[] {
  const open = (b: Booking) => b.status === "booked" || b.status === "running";
  return [...list].sort((a, b) => (open(a) === open(b) ? (open(a) ? a.from.localeCompare(b.from) : b.from.localeCompare(a.from)) : open(a) ? -1 : 1));
}
