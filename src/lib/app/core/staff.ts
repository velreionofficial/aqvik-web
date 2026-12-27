/*
======================================
AQVIK PERSONAL OS - Mobile
Module : Staff (drivers, khalasi)
File : features/staff/staff.ts
Purpose : The oldest argument in transport: "I gave you 8,000 for the
          trip - where did it go?". A staff member's khata keeps the
          advance and its account apart from their wages.

          It is built on the khata the app already has, with no new kind
          of event:
            advance given      = money lent to the person (leaves an account)
            bills accounted    = their outstanding reduced, NO money moves
            cash returned      = they repay (enters an account)
            salary / bhatta    = an ordinary expense, tagged with the person
          So "advance not yet accounted for" is simply what that person
          still owes - one truth, also visible in Merchant Ledger.

          Pure functions only.
======================================
*/
export const STAFF_ROLES = ["driver", "khalasi", "other"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export interface Staff {
    /** The khata party id; also the tag suffix. */
    id: string;
    name: string;
    phone: string;
    role: StaffRole;
    /** The vehicle they usually run, if any. */
    vehicleId: string;
    /** Monthly salary in rupees as typed; optional, shown for reference. */
    salary: string;
}

export const STAFF_TAG_PREFIX = "staff:";
/** Marks a wage payment so it can be told apart from other tagged spends. */
export const PAY_TAG_PREFIX = "pay:";

export type StaffAction = "advance" | "bills" | "returned" | "salary" | "bhatta";

/** The event to write for each action. `needsAccount` false means no money moves. */
export function staffPlan(action: StaffAction): { type: "lend" | "lend_repayment" | "expense"; needsAccount: boolean; linked: boolean; payTag: string | null } {
    switch (action) {
        case "advance": return { type: "lend", needsAccount: true, linked: true, payTag: null };
        case "bills": return { type: "lend_repayment", needsAccount: false, linked: true, payTag: null };
        case "returned": return { type: "lend_repayment", needsAccount: true, linked: true, payTag: null };
        case "salary": return { type: "expense", needsAccount: true, linked: false, payTag: "salary" };
        case "bhatta": return { type: "expense", needsAccount: true, linked: false, payTag: "bhatta" };
    }
}

export interface StaffRow { type: string; amount: number; accountId: string | null; tags: string | null; borrowLendId: string | null }

export interface StaffSummary {
    /** Advance handed over. */
    advancePaise: number;
    /** Of that: accounted for with bills, and returned as cash. */
    billsPaise: number; returnedPaise: number;
    /** Advance still to be accounted for (negative = the owner owes them). */
    pendingPaise: number;
    /** Wages paid: salary and daily allowance. */
    salaryPaise: number; bhattaPaise: number;
    /** Other business spends marked with this person (diesel, toll... they paid or were given for). */
    spentPaise: number;
    /** Money that came in through this person (freight they collected). */
    collectedPaise: number;
}

/** The wage tag an entry gets from its category when it is marked with a driver or khalasi. */
export function staffPayTagFor(categoryName: string | null | undefined): "salary" | "bhatta" | null {
    const name = (categoryName ?? "").trim().toLowerCase();
    if (name === "vehicle / driver pay" || name === "shop expenses / staff salary") { return "salary"; }
    if (name === "vehicle / driver daily allowance") { return "bhatta"; }
    return null;
}

/** One person's khata from their entries (their khata events, plus expenses tagged with them). */
export function staffSummary(rows: readonly StaffRow[], staffId: string): StaffSummary {
    const s: StaffSummary = { advancePaise: 0, billsPaise: 0, returnedPaise: 0, pendingPaise: 0, salaryPaise: 0, bhattaPaise: 0, spentPaise: 0, collectedPaise: 0 };
    for (const row of rows) {
        const amount = Number(row.amount) || 0;
        if (row.borrowLendId === staffId) {
            if (row.type === "lend") { s.advancePaise += amount; }
            else if (row.type === "lend_repayment") { if (row.accountId) { s.returnedPaise += amount; } else { s.billsPaise += amount; } }
            continue;
        }
        const tags = (row.tags ?? "").split(",");
        if (!tags.includes(`${STAFF_TAG_PREFIX}${staffId}`)) { continue; }
        if (row.type === "expense") {
            if (tags.includes(`${PAY_TAG_PREFIX}bhatta`)) { s.bhattaPaise += amount; }
            else if (tags.includes(`${PAY_TAG_PREFIX}salary`)) { s.salaryPaise += amount; }
            else { s.spentPaise += amount; }
        } else if (row.type === "income") {
            s.collectedPaise += amount;
        }
    }
    s.pendingPaise = s.advancePaise - s.billsPaise - s.returnedPaise;
    return s;
}

/** Bills or returned cash cannot exceed the advance still pending. */
export function staffActionProblem(action: StaffAction, amountPaise: number, pendingPaise: number): "amount" | "tooMuch" | null {
    if (!(amountPaise > 0)) { return "amount"; }
    if ((action === "bills" || action === "returned") && amountPaise > pendingPaise) { return "tooMuch"; }
    return null;
}

export type StaffEntryKind = "advance" | "bills" | "returned" | "salary" | "bhatta" | "spent" | "collected" | "other";

export function staffEntryKind(row: StaffRow, staffId: string): StaffEntryKind {
    if (row.borrowLendId === staffId) {
        if (row.type === "lend") { return "advance"; }
        if (row.type === "lend_repayment") { return row.accountId ? "returned" : "bills"; }
        return "other";
    }
    const tags = (row.tags ?? "").split(",");
    if (row.type === "expense") {
        if (tags.includes(`${PAY_TAG_PREFIX}bhatta`)) { return "bhatta"; }
        if (tags.includes(`${PAY_TAG_PREFIX}salary`) || tags.includes(`${PAY_TAG_PREFIX}wage`)) { return "salary"; }
        return "spent";
    }
    if (row.type === "income") { return "collected"; }
    return "other";
}
