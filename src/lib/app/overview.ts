/**
 * AQVIK on the web (S109): the figures of the first page a person sees after
 * signing in - today, this month against last, who owes and who is owed, the
 * days as bars, where the money went, and what the business needs today. The
 * same rules as the app's Home. Pure; tested in overview.test.ts.
 */
import { parseMarks } from "./attendance.ts";
import { papersDue, parseVehicles, WARN_DAYS } from "./vehicles.ts";
import { records, text } from "./safe.ts";
import { dueOf, readTerms } from "./staffTags.ts";
import { bookingMoney, parseBookings } from "./bookings.ts";
import { monthRows, parseEntries, parseMembers } from "./dairy.ts";
import { feeRows, feesSummary, parseFees } from "./fees.ts";
import { jobCounts, readJobsFile } from "./jobs.ts";
import { categoryName } from "./categories.ts";
import { dayOf, lastMonths, monthOf, monthTrend } from "./report.ts";
import { parseHazri, parseSites, siteMoney } from "./sites.ts";
import { readWorkFile, workSummary } from "./work.ts";

export interface OEntry { id: string; type: string; amount: number; accountId?: string | null; categoryId?: string | null; borrowLendId?: string | null; note?: string; occurredAt: string; tags?: string[] | string | null }
export interface OParty { id: string; name: string; phone?: string; partyType?: string; netPaise?: number }
export interface Flow2 { inPaise: number; outPaise: number }

const paise = (e: OEntry) => Math.max(0, Math.round(Number(e.amount) || 0));

export function dayFlow(entries: readonly OEntry[], day: string): Flow2 {
  const out: Flow2 = { inPaise: 0, outPaise: 0 };
  for (const e of entries) {
    if (dayOf(e.occurredAt) !== day) continue;
    if (e.type === "income") out.inPaise += paise(e); else if (e.type === "expense") out.outPaise += paise(e);
  }
  return out;
}

export interface Bar extends Flow2 { key: string; label: string }
const shiftDay = (day: string, by: number): string => {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + by)).toISOString().slice(0, 10);
};

/** The last days, or the last months, as bars; one with nothing in it is still there. */
export function bars(entries: readonly OEntry[], today: string, span: "days" | "months", monthLabel: (month: string) => string): Bar[] {
  if (span === "months") return monthTrend(entries, lastMonths(today, 6)).map((p) => ({ key: p.month, label: monthLabel(p.month), inPaise: p.inPaise, outPaise: p.outPaise }));
  return Array.from({ length: 14 }, (_, i) => shiftDay(today, i - 13)).map((day) => ({ key: day, label: String(Number(day.slice(8))), ...dayFlow(entries, day) }));
}

export interface Dues { totalPaise: number; people: Array<OParty & { duePaise: number }> }
/** Who owes (`toGet`) or is owed, the most first. One person's advance never hides another's due. */
export function duesOf(parties: readonly OParty[], side: "toGet" | "toGive"): Dues {
  const people = parties.map((p) => ({ ...p, duePaise: side === "toGet" ? p.netPaise ?? 0 : -(p.netPaise ?? 0) })).filter((p) => p.duePaise > 0).sort((a, b) => b.duePaise - a.duePaise);
  return { totalPaise: people.reduce((s, p) => s + p.duePaise, 0), people };
}

export interface Spend { name: string | null; paise: number }
/** This month's spending by what it was for, largest first; past `limit` it is "Other", counted, never dropped. */
export function spending(entries: readonly OEntry[], month: string, limit = 5): Spend[] {
  const map = new Map<string | null, number>();
  for (const e of entries) {
    if (e.type !== "expense" || monthOf(e.occurredAt) !== month) continue;
    const name = categoryName(e.categoryId);
    map.set(name, (map.get(name) ?? 0) + paise(e));
  }
  const named = [...map].filter(([n]) => n !== null).map(([name, p]) => ({ name, paise: p })).sort((a, b) => b.paise - a.paise);
  const rest = (map.get(null) ?? 0) + named.slice(limit).reduce((s, x) => s + x.paise, 0);
  return [...named.slice(0, limit), ...(rest > 0 ? [{ name: null, paise: rest }] : [])];
}

/** Percent more or less than before; null when there was nothing to compare with. */
export const changePercent = (now: number, before: number): number | null => (before > 0 ? Math.round(((now - before) / before) * 100) : null);

/** A WhatsApp link asking for what is due. Ten digits are an Indian mobile. */
export function whatsappUrl(phone: string | undefined, message: string): string {
  const digits = (phone ?? "").replace(/\D/g, "").replace(/^0+/, "");
  const to = digits.length === 10 ? `91${digits}` : digits.length >= 11 ? digits : "";
  return `https://wa.me/${to}?text=${encodeURIComponent(message)}`;
}

/* ---- what the business needs today ---- */

export type NeedKey = "feesDue" | "feesCharge" | "jobsLate" | "jobsReady" | "jobsOpen" | "hazri" | "wages" | "sites" | "arriving" | "bookingDue" | "milkBill" | "milkToday" | "trips" | "workLate" | "work" | "low" | "salary" | "papersOver" | "papersSoon";
export interface Need { key: NeedKey; tone: "bad" | "warn" | "good" | "plain"; count: number; paise: number; tab: string }

/** `file(name)` is a file of the open profile, as synced. One that cannot be read leaves out its own line only. */
export function needsOf(packId: string, file: (name: string) => unknown, entries: readonly OEntry[], pending: Readonly<Record<string, number>>, today: string, /** When older entries are not on the page: the first day that is. Pay counted from before it is not guessed at. */ knownFrom = ""): Need[] {
  const out: Need[] = [];
  const add = (key: NeedKey, tone: Need["tone"], tab: string, count: number, amount = 0) => { if (count > 0 || amount > 0) out.push({ key, tone, tab, count, paise: amount }); };
  const safely = (work: () => void) => { try { work(); } catch { /* that register's lines are left out */ } };
  if (packId === "gym" || packId === "coaching" || packId === "rental") safely(() => {
    const { members, charges } = parseFees(file("fees.json"));
    const rows = feeRows(members, charges, pending, today.slice(0, 7));
    const s = feesSummary(members, charges, rows, today.slice(0, 7));
    add("feesDue", "bad", "Fees", s.dueCount, s.duePaise);
    add("feesCharge", "warn", "Fees", rows.filter((r) => r.state === "notCharged").length);
  });
  if (packId === "service" || packId === "maker" || packId === "mobile") safely(() => {
    const c = jobCounts(readJobsFile(file("jobs.json")).items, today);
    add("jobsLate", "bad", "Job cards", c.late); add("jobsReady", "good", "Job cards", c.ready); add("jobsOpen", "plain", "Job cards", c.open);
  });
  if (packId === "contractor") safely(() => {
    const hazri = parseHazri(file("site-hazri.json"));
    const sites = parseSites(file("sites.json")).filter((s) => s.status === "running");
    add("hazri", "warn", "Sites", sites.filter((s) => s.workers.length > 0 && Object.keys(hazri[s.id]?.[today] ?? {}).length === 0).length);
    const wages = sites.reduce((sum, s) => sum + siteMoney(s, entries, hazri).labourDuePaise, 0);
    add("wages", "bad", "Sites", wages > 0 ? 1 : 0, wages);
    add("sites", "plain", "Sites", sites.length);
  });
  if (packId === "hotel" || packId === "events") safely(() => {
    const { bookings } = parseBookings(file("bookings.json"));
    add("arriving", "warn", "Bookings", bookings.filter((b) => b.status === "booked" && b.from === today).length);
    const due = bookings.filter((b) => b.status === "done").map((b) => Math.max(0, bookingMoney(b, entries).balancePaise)).filter((p) => p > 0);
    add("bookingDue", "bad", "Bookings", due.length, due.reduce((a, b) => a + b, 0));
  });
  if (packId === "dairy") safely(() => {
    const { members, bills } = parseMembers(file("dairy-members.json"));
    const milk = parseEntries(file(`dairy-${today.slice(0, 7)}.json`));
    add("milkToday", "good", "Milk", new Set(milk.filter((e) => e.date === today).map((e) => e.partyId)).size);
    const open = monthRows(members, bills, milk).filter((r) => r.member.direction === "sell" && r.openPaise > 0);
    add("milkBill", "plain", "Milk", open.length, open.reduce((s, r) => s + r.openPaise, 0));
  });
  // S114: pay of the months that are over, still not given.
  safely(() => {
    const marks = parseMarks(file("attendance.json"));
    const due = records(file("staff.json")).filter((x) => x.removed !== true && typeof x.id === "string" && readTerms(x).since > knownFrom).map((x) => dueOf({ id: String(x.id), salary: text(x.salary), ...readTerms(x) }, marks, entries, today).duePaise).filter((p) => p > 0);
    add("salary", "bad", "Attendance", due.length, due.reduce((a, b) => a + b, 0));
  });
  if (packId === "transport") safely(() => {
    const papers = parseVehicles(file("vehicles.json")).flatMap((v) => papersDue(v, today));
    add("papersOver", "bad", "Vehicles", papers.filter((p) => p.daysLeft < 0).length); add("papersSoon", "warn", "Vehicles", papers.filter((p) => p.daysLeft >= 0 && p.daysLeft <= WARN_DAYS).length);
    const trips = (file("trips.json") as { trips?: unknown } | null)?.trips;
    add("trips", "plain", "Trips", Array.isArray(trips) ? trips.filter((t) => (t as { status?: unknown } | null)?.status === "open").length : 0);
  });
  if (packId === "freelance") safely(() => {
    const s = workSummary(readWorkFile(file("client-work.json")).items, today);
    add("workLate", "bad", "Client work", s.overdueCount); add("work", "warn", "Client work", s.pendingCount, s.pendingPaise);
  });
  safely(() => {
    const list = file("products.json");
    if (!Array.isArray(list)) return;
    const n = (v: unknown, none: number) => (typeof v === "string" && v.trim() !== "" ? Number(v) : none);
    add("low", "warn", "Purchases", (list as Array<Record<string, unknown> | null>).filter((p) => p && n(p.stock, NaN) <= n(p.minStock, 0)).length);
  });
  const rank = { bad: 0, warn: 1, good: 2, plain: 3 };
  return out.map((x, i) => ({ x, i })).sort((a, b) => rank[a.x.tone] - rank[b.x.tone] || a.i - b.i).map((o) => o.x);
}

/* ---- writing an entry ---- */

export type EntryKind = "income" | "expense" | "lent" | "back" | "owed" | "paid";
export interface EntryDraft { kind: EntryKind; amountPaise: number | null; accountId: string; partyId: string; category: string }
export type EntryProblem = "amount" | "account" | "person" | "tooMuch";
/** Udhaar given in a business is goods on credit: no money leaves an account. At home it is money handed over. */
export const needsAccount = (kind: EntryKind, business: boolean): boolean => !((kind === "lent" || kind === "owed") && business);
/** `pendingPaise` is what is due now, from them or to them: what is paid back can never be more than that, as in the app. */
export function entryProblem(d: EntryDraft, business: boolean, pendingPaise = 0): EntryProblem | null {
  if (!d.amountPaise || d.amountPaise <= 0) return "amount";
  if (d.kind !== "income" && d.kind !== "expense" && !d.partyId) return "person";
  // S115: a business customer may pay before the goods go: what is over their due is their advance.
  if ((d.kind === "paid" || (d.kind === "back" && !business)) && d.amountPaise > pendingPaise) return "tooMuch";
  if (needsAccount(d.kind, business) && !d.accountId) return "account";
  return null;
}

export interface EntryEvent { id: string; type: string; amount: number; accountId?: string; borrowLendId?: string; categoryId?: string; note: string; tags: string[]; occurredAt: string; createdAt: string; source: "manual"; createdBy: "user" }
/** The entry as the phone would send it (POST /sync/push). The same id sent twice is one entry. */
export function entryEvent(d: EntryDraft, o: { id: string; business: boolean; tags: readonly string[]; note: string; day: string; today: string; now: string }): EntryEvent {
  const person = d.kind !== "income" && d.kind !== "expense";
  const type = { income: "income", expense: "expense", lent: "lend", back: "lend_repayment", owed: "borrow", paid: "borrow_repayment" }[d.kind];
  return {
    id: o.id, type, amount: d.amountPaise ?? 0,
    ...(needsAccount(d.kind, o.business) ? { accountId: d.accountId } : {}),
    ...(person ? { borrowLendId: d.partyId } : d.category ? { categoryId: d.category } : {}),
    note: o.note.trim().slice(0, 500), tags: (d.kind === "lent" || d.kind === "back") && o.business ? [...o.tags, `cust:${d.partyId}`] : [...o.tags],
    occurredAt: o.day === o.today ? o.now : new Date(`${o.day}T12:00:00`).toISOString(), createdAt: o.now, source: "manual" as const, createdBy: "user" as const,
  };
}
