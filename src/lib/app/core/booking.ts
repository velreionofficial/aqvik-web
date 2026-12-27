/*
======================================
AQVIK PERSONAL OS - Mobile
Module : Bookings (hotel rooms, tent house, catering, events)
File : features/bookings/booking.ts
Purpose : S89. A BOOKING is work promised for a date: a room from the
          12th to the 14th, a tent and khana for a shaadi on the 20th.
          It has an agreed amount, money that comes in parts (advance,
          then the rest), and a balance - the one figure the owner
          needs on the day.

          Money is never kept here. Every payment is an ordinary entry
          tagged bkg:<id>; what is received is the sum of those, so the
          booking and the khata cannot disagree. A balance left after
          the work is done can be moved to the customer's udhaar: that
          too is an entry (a credit sale tagged with the booking), read
          back from the khata, so an udhaar entry that is later deleted
          or corrected there changes the balance here as well.

          For rooms, a room cannot be given twice for the same night:
          the day a guest leaves is free for the next one.

          Pure: integers (paise), days as "yyyy-mm-dd".
======================================
*/

export const BOOKING_TAG_PREFIX = "bkg:";
export const bookingTag = (id: string) => `${BOOKING_TAG_PREFIX}${id}`;
export const bookingTags = (id: string): string[] => ["book:shop", bookingTag(id)];
export const BOOKINGS_FILE = "bookings.json";
export const BOOKING_CATEGORY = "Business / Sales";

export type BookingKind = "room" | "event";
export type BookingStatus = "booked" | "running" | "done" | "cancelled";
export const GST_RATES = [0, 5, 18] as const;
export type GstRate = (typeof GST_RATES)[number];

export interface Room { id: string; name: string; ratePaise: number; updatedAt: string }

export interface Booking {
    id: string;
    /** "B-0012": counts up per profile. */
    number: string;
    kind: BookingKind;
    name: string;
    phone: string;
    /** The khata party, once there is one (needed only to move a balance to udhaar). */
    partyId: string;
    /** Room: the room's name. Event: what was booked ("Shaadi - tent aur khana"). */
    title: string;
    /** First day. */
    from: string;
    /** Room: the day the guest leaves. Event: the last day (same as `from` for one day). */
    to: string;
    /** Room: one night's rent. Event: 0. */
    ratePaise: number;
    /** Agreed amount before GST. */
    amountPaise: number;
    gstRate: GstRate;
    status: BookingStatus;
    note: string;
    /** The GST invoice made for it, once there is one. */
    invoiceNumber?: string;
    createdAt: string;
    updatedAt: string;
}

export interface BookingsFile { rooms: Room[]; bookings: Booking[]; next: number }
export const EMPTY_BOOKINGS: BookingsFile = { rooms: [], bookings: [], next: 1 };

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const isDay = (v: unknown): v is string => typeof v === "string" && DAY.test(v);
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const paise = (v: unknown): number => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : 0);

export function parseBookings(raw: unknown): BookingsFile {
    const v = (raw && typeof raw === "object" ? raw : {}) as { rooms?: unknown; bookings?: unknown; next?: unknown };
    const rooms: Room[] = [];
    for (const item of Array.isArray(v.rooms) ? v.rooms : []) {
        const r = item as Partial<Room> | null;
        if (!r || !str(r.id) || !str(r.name).trim() || rooms.some((x) => x.id === r.id)) { continue; }
        rooms.push({ id: str(r.id), name: str(r.name).trim(), ratePaise: paise(r.ratePaise), updatedAt: str(r.updatedAt) });
    }
    const bookings: Booking[] = [];
    for (const item of Array.isArray(v.bookings) ? v.bookings : []) {
        const b = item as Partial<Booking> | null;
        if (!b || !str(b.id) || !str(b.name).trim() || !isDay(b.from) || !isDay(b.to) || b.to < b.from || bookings.some((x) => x.id === b.id)) { continue; }
        bookings.push({
            id: str(b.id), number: str(b.number), kind: b.kind === "room" ? "room" : "event", name: str(b.name).trim(), phone: str(b.phone), partyId: str(b.partyId),
            title: str(b.title).trim(), from: b.from, to: b.to, ratePaise: paise(b.ratePaise), amountPaise: paise(b.amountPaise),
            gstRate: (GST_RATES as readonly number[]).includes(b.gstRate as number) ? (b.gstRate as GstRate) : 0,
            status: b.status === "running" || b.status === "done" || b.status === "cancelled" ? b.status : "booked",
            note: str(b.note), ...(str(b.invoiceNumber).trim() ? { invoiceNumber: str(b.invoiceNumber).trim() } : {}), createdAt: str(b.createdAt), updatedAt: str(b.updatedAt),
        });
    }
    const highest = bookings.reduce((n, b) => Math.max(n, Number(b.number.replace(/\D/g, "")) || 0), 0);
    const next = Number.isInteger(v.next) && (v.next as number) > highest ? (v.next as number) : highest + 1;
    return { rooms, bookings, next };
}

export const bookingNumber = (n: number): string => `B-${String(n).padStart(4, "0")}`;

/** Which words a profile's booking pages use. Only a hotel or lodge books rooms. */
export const kindOfPack = (packId: string | null | undefined): BookingKind => (packId === "hotel" ? "room" : "event");

const utc = (day: string): number => { const [y, m, d] = day.split("-").map(Number) as [number, number, number]; return Date.UTC(y, m - 1, d); };

/** Nights stayed: the day of leaving is not a night. At least one. */
export function nightsOf(from: string, to: string): number {
    return Math.max(1, Math.round((utc(to) - utc(from)) / 86400000));
}

/** Days an event runs, both ends counted. */
export function daysOf(from: string, to: string): number {
    return Math.max(1, Math.round((utc(to) - utc(from)) / 86400000) + 1);
}

/**
 * The GST rate to offer when the owner turns GST on. A room up to
 * Rs 7,500 a night is 5%, above that 18% (since 22 Sep 2025); catering,
 * tent and other event work is offered at 18%. The owner can change it:
 * an unregistered lodge charges none, and a caterer may be on 5%.
 */
export function suggestGst(kind: BookingKind, ratePaise: number): GstRate {
    return kind === "room" && ratePaise <= 750000 ? 5 : 18;
}

export interface BookingTotals { basePaise: number; gstPaise: number; totalPaise: number }

export function totalsOf(b: Pick<Booking, "amountPaise" | "gstRate">): BookingTotals {
    const gstPaise = Math.round((b.amountPaise * b.gstRate) / 100);
    return { basePaise: b.amountPaise, gstPaise, totalPaise: b.amountPaise + gstPaise };
}

/* ---------------- the form ---------------- */

export interface BookingDraft {
    kind: BookingKind; name: string; phone: string; title: string; from: string; to: string;
    /** Rupees as typed: a night's rent (room). */
    rate: string;
    /** Rupees as typed: the agreed amount (event). */
    amount: string;
    gstRate: GstRate; note: string;
}
export type BookingProblem = "name" | "title" | "dates" | "rate" | "amount" | "roomTaken";

const rupees = (text: string): number | null => {
    const t = text.replace(/[,\s₹]/g, "");
    if (!/^\d+(\.\d{1,2})?$/.test(t)) { return null; }
    const [whole, part = ""] = t.split(".");
    const value = Number(whole) * 100 + Number(part.padEnd(2, "0"));
    return value > 0 ? value : null;
};
export const rupeesToPaise = rupees;

/** Two stays in one room clash when they share a night. The leaving day is free. */
export function staysClash(aFrom: string, aTo: string, bFrom: string, bTo: string): boolean {
    return aFrom < bTo && bFrom < aTo;
}

const holdsRoom = (b: Booking) => b.kind === "room" && (b.status === "booked" || b.status === "running");
const nextDay = (day: string): string => new Date(utc(day) + 86400000).toISOString().slice(0, 10);
/**
 * The day a booking's hold on its room ends. A guest who has checked in
 * and stayed past his leaving day still has the room tonight - the same
 * rule the day's board uses - so the room is not offered to someone else
 * until he is checked out or his stay is extended.
 */
const holdEnd = (b: Booking, today?: string): string => (today && b.status === "running" && b.to <= today ? nextDay(today) : b.to);
const takes = (b: Booking, room: string, from: string, to: string, today?: string) =>
    holdsRoom(b) && b.title.toLowerCase() === room && staysClash(from, to, b.from, holdEnd(b, today));

/** Whether another live booking has this booking's room for one of its nights: asked before a cancelled or finished stay is opened again. */
export function roomTakenFor(b: Booking, all: readonly Booking[], today?: string): boolean {
    if (b.kind !== "room") { return false; }
    const room = b.title.toLowerCase();
    return all.some((x) => x.id !== b.id && takes(x, room, b.from, b.to, today));
}

export function bookingProblem(d: BookingDraft, existing: readonly Booking[], editingId?: string, today?: string): BookingProblem | null {
    if (!d.name.trim()) { return "name"; }
    if (!d.title.trim()) { return "title"; }
    if (!isDay(d.from) || !isDay(d.to)) { return "dates"; }
    if (d.kind === "room") {
        if (d.to <= d.from) { return "dates"; }
        if (rupees(d.rate) === null) { return "rate"; }
        const room = d.title.trim().toLowerCase();
        if (existing.some((b) => b.id !== editingId && takes(b, room, d.from, d.to, today))) { return "roomTaken"; }
        return null;
    }
    if (d.to < d.from) { return "dates"; }
    return rupees(d.amount) === null ? "amount" : null;
}

/** What the draft comes to before GST: nights x rent for a room, the agreed amount for an event. Null while the form is incomplete. */
export function draftAmount(d: BookingDraft): number | null {
    if (d.kind === "room") {
        const rate = rupees(d.rate);
        return rate === null || !isDay(d.from) || !isDay(d.to) || d.to <= d.from ? null : rate * nightsOf(d.from, d.to);
    }
    return rupees(d.amount);
}

export function bookingFrom(d: BookingDraft, id: string, number: string, now: string, previous?: Booking): Booking {
    return {
        id, number: previous?.number || number, kind: d.kind, name: d.name.trim(), phone: d.phone.trim(), partyId: previous?.partyId ?? "",
        title: d.title.trim(), from: d.from, to: d.to, ratePaise: d.kind === "room" ? rupees(d.rate) ?? 0 : 0, amountPaise: draftAmount(d) ?? 0,
        gstRate: d.gstRate, status: previous?.status ?? "booked", note: d.note.trim(), ...(previous?.invoiceNumber ? { invoiceNumber: previous.invoiceNumber } : {}),
        createdAt: previous?.createdAt || now, updatedAt: now,
    };
}

export function withBooking(file: BookingsFile, booking: Booking): BookingsFile {
    const isNew = !file.bookings.some((b) => b.id === booking.id);
    return { ...file, bookings: isNew ? [...file.bookings, booking] : file.bookings.map((b) => (b.id === booking.id ? booking : b)), next: isNew ? file.next + 1 : file.next };
}

export function withRoom(file: BookingsFile, room: Room): BookingsFile {
    return { ...file, rooms: [...file.rooms.filter((r) => r.id !== room.id), room] };
}

/* ---------------- money ---------------- */

export interface BookingRow { type: string; amount: number; accountId: string | null; tags: string | null }
export interface BookingMoney { totalPaise: number; receivedPaise: number; udhaarPaise: number; balancePaise: number; overpaidPaise: number }

export function bookingOf(tags: string | string[] | null | undefined): string | null {
    if (!tags) { return null; }
    const list = Array.isArray(tags) ? tags : tags.split(",");
    const tag = list.map((t) => t.trim()).find((t) => t.startsWith(BOOKING_TAG_PREFIX));
    return tag ? tag.slice(BOOKING_TAG_PREFIX.length) : null;
}

/**
 * What a booking has received: income tagged with it, less any refund (an
 * expense tagged with it). What was put on the customer's udhaar is the
 * credit sales ("lend") tagged with it. The balance is the total less
 * both. A cancelled booking asks for nothing more and is never "overpaid":
 * its total is simply what it took.
 */
export function bookingMoney(b: Booking, rows: readonly BookingRow[]): BookingMoney {
    let received = 0; let udhaar = 0;
    for (const row of rows) {
        if (bookingOf(row.tags) !== b.id) { continue; }
        const amount = Number(row.amount) || 0;
        if (row.type === "income") { received += amount; } else if (row.type === "expense") { received -= amount; } else if (row.type === "lend") { udhaar += amount; }
    }
    if (b.status === "cancelled") {
        return { totalPaise: Math.max(0, received) + udhaar, receivedPaise: received, udhaarPaise: udhaar, balancePaise: 0, overpaidPaise: 0 };
    }
    const totalPaise = totalsOf(b).totalPaise;
    const left = totalPaise - received - udhaar;
    return { totalPaise, receivedPaise: received, udhaarPaise: udhaar, balancePaise: Math.max(0, left), overpaidPaise: Math.max(0, -left) };
}

export interface BalanceEvent { type: "lend"; amount: number; borrowLendId: string; note: string; tags: string[] }

/** The unpaid balance of finished work, written as the customer's udhaar: a sale on credit, no money moved. */
export function balanceEvent(b: Booking, balancePaise: number, partyId: string): BalanceEvent {
    return { type: "lend", amount: balancePaise, borrowLendId: partyId, note: `Booking ${b.number} balance - ${b.title}`, tags: ["book:shop", `cust:${partyId}`, bookingTag(b.id)] };
}

export const paymentNote = (b: Booking): string => `Booking ${b.number} - ${b.name}`;

/* ---------------- the day ---------------- */

export interface DayBoard {
    /** Starting today and not yet started. */
    arriving: Booking[];
    /** Going on today (an event on its last day is still here). */
    running: Booking[];
    /** Rooms only: a guest who is checked in and due to leave today, or was due earlier. */
    ending: Booking[];
    upcoming: Booking[];
    /** Rooms free tonight, when rooms are listed. */
    roomsFree: number | null;
}

const open = (b: Booking) => b.status === "booked" || b.status === "running";
/** A room is held for the nights from..to (the leaving day is free); an event covers both its ends. */
const covers = (b: Booking, day: string) => (b.kind === "room" ? b.from <= day && day < b.to : b.from <= day && day <= b.to);
const gone = (b: Booking, day: string) => (b.kind === "room" ? b.to <= day : b.to < day);

export function dayBoard(file: BookingsFile, today: string): DayBoard {
    const live = file.bookings.filter(open);
    /* A guest who has checked in holds the room until he is checked out, whatever the dates say. */
    const occupied = new Set(live.filter((b) => b.kind === "room" && (b.status === "running" || covers(b, today))).map((b) => b.title.toLowerCase()));
    const byStart = (a: Booking, b: Booking) => a.from.localeCompare(b.from) || a.number.localeCompare(b.number);
    return {
        arriving: live.filter((b) => b.status === "booked" && b.from === today).sort(byStart),
        running: live.filter((b) => b.status === "running" || (b.from < today && covers(b, today))).sort(byStart),
        ending: live.filter((b) => b.kind === "room" && b.status === "running" && b.to <= today).sort(byStart),
        upcoming: live.filter((b) => b.status === "booked" && b.from > today).sort(byStart),
        roomsFree: file.rooms.length > 0 ? file.rooms.filter((r) => !occupied.has(r.name.toLowerCase())).length : null,
    };
}

/** Rooms free for a stay, for the form's chips. */
export function freeRooms(file: BookingsFile, from: string, to: string, editingId?: string, today?: string): Room[] {
    if (!isDay(from) || !isDay(to) || to <= from) { return [...file.rooms]; }
    return file.rooms.filter((r) => !file.bookings.some((b) => b.id !== editingId && takes(b, r.name.toLowerCase(), from, to, today)));
}

/** Past bookings, newest first: done, cancelled, or booked for dates that went by without starting. */
export function pastBookings(file: BookingsFile, today: string): Booking[] {
    return file.bookings.filter((b) => b.status === "done" || b.status === "cancelled" || (b.status === "booked" && gone(b, today)))
        .sort((a, b) => b.from.localeCompare(a.from) || b.number.localeCompare(a.number));
}

/* ---------------- a GST invoice ---------------- */

/** SAC for room accommodation by a hotel, inn, guest house or club. An event's code is left for the owner: catering, a tent and a hall are different services. */
export const ROOM_SAC = "996311";
