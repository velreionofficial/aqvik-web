/*
======================================
AQVIK PERSONAL OS - Mobile
Module : Fees (monthly collection)
File : features/fees/fees.ts
Purpose : S85. For anyone who collects the same money from the same
          people every month: a gym, a coaching class, a tuition
          teacher, a landlord, a PG or hostel, a cable or wifi
          operator. The work is always the same three things -
            1. who pays how much each month,
            2. charge everyone for the month, once,
            3. see who has not paid, and remind them.

          A MONTH'S FEE IS UDHAAR UNTIL IT IS PAID. Charging a member
          writes the same credit entry a shop writes for a sale on
          udhaar ("lend" with no account - no money has moved yet).
          So everything AQVIK already does for udhaar works for fees
          with nothing new to learn: the Udhaar page lists who owes,
          WhatsApp reminders go out, "paisa mila" clears it, and the
          business report counts the fee as a sale in its month.

          CHARGED ONCE, BY CONSTRUCTION. Every charge has an id made
          from the member and the month, and the list of charges is
          kept; a second press, a second phone or a crash half-way can
          never charge the same month twice.

          Pure: no React, no storage. Paise are integers; a month is
          "yyyy-mm".
======================================
*/

/** Only the words differ: a gym has members and fees, a landlord has tenants and rent. */
export type FeesKind = "gym" | "coaching" | "rental";

/** Which words a profile's fees pages use. Any other profile that opens the page reads as a gym. */
export function kindOfPack(packId: string | null | undefined): FeesKind {
    return packId === "coaching" ? "coaching" : packId === "rental" ? "rental" : "gym";
}

export interface FeeMember {
    /** Same as partyId. With `updatedAt` it lets two phones' copies of the file merge person by person. */
    id: string;
    partyId: string;
    name: string;
    phone?: string;
    /** What is charged each month, in paise. */
    feePaise: number;
    /** First month charged, "yyyy-mm". */
    since: string;
    /** Batch, plan, room or flat: how the owner tells them apart. */
    label?: string;
    active: boolean;
    updatedAt: string;
}

export interface FeeCharge { id: string; partyId: string; month: string; amountPaise: number; createdAt: string }

export interface FeesFile { members: FeeMember[]; charges: FeeCharge[] }

export const FEES_FILE = "fees.json";
export const FEES_TAG = "fees";
export const EMPTY_FEES: FeesFile = { members: [], charges: [] };

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
export const isMonth = (value: unknown): value is string => typeof value === "string" && MONTH_RE.test(value);
export const monthOf = (date: string): string => date.slice(0, 7);

export function parseFees(value: unknown): FeesFile {
    const v = (value && typeof value === "object" ? value : {}) as { members?: unknown; charges?: unknown };
    const members: FeeMember[] = [];
    for (const raw of Array.isArray(v.members) ? v.members : []) {
        const m = raw as Partial<FeeMember> | null;
        if (!m || typeof m.partyId !== "string" || !m.partyId || typeof m.name !== "string" || !m.name.trim()) { continue; }
        if (!Number.isInteger(m.feePaise) || (m.feePaise as number) <= 0 || !isMonth(m.since)) { continue; }
        if (members.some((x) => x.partyId === m.partyId)) { continue; }
        members.push({
            id: m.partyId, partyId: m.partyId, name: m.name.trim(), feePaise: m.feePaise as number, since: m.since, active: m.active !== false,
            updatedAt: typeof m.updatedAt === "string" ? m.updatedAt : "",
            ...(typeof m.phone === "string" && m.phone.trim() ? { phone: m.phone.trim() } : {}),
            ...(typeof m.label === "string" && m.label.trim() ? { label: m.label.trim() } : {}),
        });
    }
    const charges: FeeCharge[] = [];
    for (const raw of Array.isArray(v.charges) ? v.charges : []) {
        const c = raw as Partial<FeeCharge> | null;
        if (!c || typeof c.partyId !== "string" || !isMonth(c.month) || !Number.isInteger(c.amountPaise) || (c.amountPaise as number) <= 0) { continue; }
        if (charges.some((x) => x.partyId === c.partyId && x.month === c.month)) { continue; }
        charges.push({ id: chargeKey(c.partyId, c.month), partyId: c.partyId, month: c.month, amountPaise: c.amountPaise as number, createdAt: typeof c.createdAt === "string" ? c.createdAt : "" });
    }
    return { members, charges };
}

/* ---------------- a member ---------------- */

export interface MemberDraft { name: string; phone: string; fee: string; label: string; since: string }

export type MemberProblem = "name" | "fee" | "since";

export function feePaiseOf(text: string): number | null {
    const clean = text.replace(/[,\s₹]/g, "");
    if (!/^\d+(\.\d{1,2})?$/.test(clean)) { return null; }
    const paise = Math.round(Number(clean) * 100);
    return paise > 0 && paise <= 100000000 ? paise : null;
}

/** First problem in the order the form shows its fields; null when the member can be saved. */
export function memberProblem(d: MemberDraft): MemberProblem | null {
    if (!d.name.trim()) { return "name"; }
    if (feePaiseOf(d.fee) === null) { return "fee"; }
    if (!isMonth(d.since)) { return "since"; }
    return null;
}

export function memberFrom(d: MemberDraft, partyId: string, now: string, previous?: FeeMember): FeeMember {
    const phone = d.phone.trim();
    const label = d.label.trim();
    return {
        id: partyId, partyId, name: d.name.trim(), feePaise: feePaiseOf(d.fee) ?? 0, since: d.since, active: previous ? previous.active : true, updatedAt: now,
        ...(phone ? { phone } : {}), ...(label ? { label } : {}),
    };
}

export function withMember(file: FeesFile, member: FeeMember): FeesFile {
    const others = file.members.filter((m) => m.partyId !== member.partyId);
    return { ...file, members: [...others, member].sort((a, b) => a.name.localeCompare(b.name)) };
}

export function withActive(file: FeesFile, partyId: string, active: boolean, now: string): FeesFile {
    return { ...file, members: file.members.map((m) => (m.partyId === partyId ? { ...m, active, updatedAt: now } : m)) };
}

/* ---------------- charging a month ---------------- */

export const isCharged = (file: FeesFile, partyId: string, month: string): boolean =>
    file.charges.some((c) => c.partyId === partyId && c.month === month);

/** Everyone still to be charged for `month`: active, already a member by then, and not charged yet. */
export function toCharge(file: FeesFile, month: string): FeeMember[] {
    if (!isMonth(month)) { return []; }
    return file.members.filter((m) => m.active && m.since <= month && !isCharged(file, m.partyId, month));
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "December 2026". English on purpose: it is written into the entry's note, which the customer's statement prints. */
export function monthLabel(month: string): string {
    const [y, m] = month.split("-").map(Number) as [number, number];
    return `${MONTHS[m - 1] ?? ""} ${y}`;
}

/**
 * The day a month's charge is dated: today for the running month, the
 * month's last day for one being caught up later - so the sale lands in
 * the month it belongs to, in the report and on the customer's statement.
 */
export function chargeDay(month: string, today: string): string {
    if (monthOf(today) === month) { return today; }
    const [y, m] = month.split("-").map(Number) as [number, number];
    return `${month}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`;
}

export interface ChargeEvent { type: "lend"; amount: number; borrowLendId: string; note: string; tags: string[] }

/** The credit entry for one member's month: a sale on udhaar, in the business book, against that customer. */
export function chargeEvent(member: FeeMember, month: string, kind: FeesKind): ChargeEvent {
    const what = kind === "rental" ? "Rent" : "Fees";
    return {
        type: "lend", amount: member.feePaise, borrowLendId: member.partyId,
        note: `${what} ${monthLabel(month)}${member.label ? ` (${member.label})` : ""}`,
        tags: ["book:shop", `cust:${member.partyId}`, FEES_TAG],
    };
}

/** What a charge's id is made from: the same member and month always give the same id. */
export const chargeKey = (partyId: string, month: string): string => `fee:${partyId}:${month}`;

export function withCharge(file: FeesFile, member: FeeMember, month: string, now: string): FeesFile {
    if (isCharged(file, member.partyId, month)) { return file; }
    return { ...file, charges: [...file.charges, { id: chargeKey(member.partyId, month), partyId: member.partyId, month, amountPaise: member.feePaise, createdAt: now }] };
}

/* ---------------- who has paid ---------------- */

export type FeeState = "due" | "clear" | "notCharged" | "stopped";

export interface FeeRow { member: FeeMember; state: FeeState; pendingPaise: number; chargedThisMonth: boolean }

/**
 * Each member with what they still owe. `pending` is the customer's own
 * udhaar balance - the one truth about what is owed - so a part payment,
 * or two months unpaid, shows as it really is.
 */
export function feeRows(file: FeesFile, pending: Readonly<Record<string, number>>, month: string): FeeRow[] {
    const order: Record<FeeState, number> = { due: 0, notCharged: 1, clear: 2, stopped: 3 };
    return file.members.map((member): FeeRow => {
        const pendingPaise = Math.max(0, pending[member.partyId] ?? 0);
        const chargedThisMonth = isCharged(file, member.partyId, month);
        const state: FeeState = pendingPaise > 0 ? "due" : !member.active ? "stopped" : chargedThisMonth ? "clear" : "notCharged";
        return { member, state, pendingPaise, chargedThisMonth };
    }).sort((a, b) => order[a.state] - order[b.state] || b.pendingPaise - a.pendingPaise || a.member.name.localeCompare(b.member.name));
}

export interface FeesSummary {
    /** Active members. */
    members: number;
    /** What a full month brings in. */
    monthlyPaise: number;
    /** Charged for this month so far. */
    chargedPaise: number;
    /** Still to charge for this month. */
    toChargeCount: number;
    /** Owed right now, by how many. */
    duePaise: number;
    dueCount: number;
}

export function feesSummary(file: FeesFile, rows: readonly FeeRow[], month: string): FeesSummary {
    const active = file.members.filter((m) => m.active);
    const due = rows.filter((r) => r.state === "due");
    return {
        members: active.length,
        monthlyPaise: active.reduce((s, m) => s + m.feePaise, 0),
        chargedPaise: file.charges.filter((c) => c.month === month).reduce((s, c) => s + c.amountPaise, 0),
        toChargeCount: toCharge(file, month).length,
        duePaise: due.reduce((s, r) => s + r.pendingPaise, 0),
        dueCount: due.length,
    };
}
