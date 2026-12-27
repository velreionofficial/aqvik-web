/*
======================================

AQVIK PERSONAL OS - Mobile

Module : Sites (thekedar)

File : features/sites/site.ts

Purpose : S76: a contractor's money, site by site, as pure functions.
          A SITE is one job: a house, a road, a shop fit-out, for one
          client, sometimes with an agreed contract amount. Everything
          that happens on it carries its tag (site:<id>): material
          bought, machine hire, a running bill to the client, money the
          client paid, a labourer's wage. Its result is the same rule
          as a trip's: billed and received in, spent out.

          LABOUR is the hazri: who came on which day (full or half),
          at their daily wage on this site. What they earned minus the
          wages paid on this site is what is still owed to them - and
          it is a cost of the site even before it is paid.

          Integers only; days are counted in halves (P = 2, H = 1).

Version : 1.0 (S76)

======================================
*/

import { parseScaled } from "./money.ts";
import { customerTag } from "./small.ts";
import { foldRowsBy, type VehicleRow, type VehicleTotals } from "./small.ts";
import { PAY_TAG_PREFIX, STAFF_TAG_PREFIX } from "./staff.ts";

export const SITE_TAG_PREFIX = "site:";
export const siteTag = (id: string) => `${SITE_TAG_PREFIX}${id}`;
/** A wage paid for site hazri carries pay:wage, apart from salary and bhatta. */
export const WAGE_PAY = "wage";

export interface SiteWorker {
    /** The khata party of the labourer (a Staff record). */
    staffId: string;
    name: string;
    /** Daily wage on this site. */
    wagePaise: number;
}

export interface Site {
    id: string;
    name: string;
    /** The client's khata party, if any. */
    clientId: string;
    clientName: string;
    /** Agreed contract value in rupees as typed; optional. */
    contract: string;
    /** yyyy-mm-dd */
    startDate: string;
    status: "running" | "done";
    workers: SiteWorker[];
}

export type HazriMark = "P" | "H" | "A";
/** siteId -> date -> staffId -> mark */
export type Hazri = Record<string, Record<string, Record<string, HazriMark>>>;

export interface SiteDraft { name: string; clientId: string; clientName: string; contract: string; startDate: string }

export type SiteProblem = "name" | "contract";

export function siteProblem(d: SiteDraft): SiteProblem | null {
    if (!d.name.trim()) { return "name"; }
    if (d.contract.trim() !== "" && parseScaled(d.contract.replace(/,/g, ""), 2) === null) { return "contract"; }
    return null;
}

/** The tags every entry of a site carries: business book, the client, the site. */
export function siteTags(site: Pick<Site, "id" | "clientId">): string[] {
    return ["book:shop", ...(site.clientId ? [customerTag(site.clientId)] : []), siteTag(site.id)];
}

export function siteOf(tags: string | string[] | null | undefined): string | null {
    if (!tags) { return null; }
    const list = Array.isArray(tags) ? tags : tags.split(",");
    const tag = list.map((t) => t.trim()).find((t) => t.startsWith(SITE_TAG_PREFIX));
    return tag ? tag.slice(SITE_TAG_PREFIX.length) : null;
}

/** Hazri cleaned of anything that is not a real mark. */
export function parseHazri(raw: unknown): Hazri {
    const out: Hazri = {};
    if (!raw || typeof raw !== "object") { return out; }
    for (const [siteId, days] of Object.entries(raw as Record<string, unknown>)) {
        if (!days || typeof days !== "object") { continue; }
        const cleanDays: Record<string, Record<string, HazriMark>> = {};
        for (const [date, marks] of Object.entries(days as Record<string, unknown>)) {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !marks || typeof marks !== "object") { continue; }
            const clean: Record<string, HazriMark> = {};
            for (const [staffId, mark] of Object.entries(marks as Record<string, unknown>)) {
                if (mark === "P" || mark === "H" || mark === "A") { clean[staffId] = mark; }
            }
            cleanDays[date] = clean;
        }
        out[siteId] = cleanDays;
    }
    return out;
}

export function withHazri(hazri: Hazri, siteId: string, date: string, staffId: string, mark: HazriMark | null): Hazri {
    const site = { ...(hazri[siteId] ?? {}) };
    const day = { ...(site[date] ?? {}) };
    if (mark === null) { delete day[staffId]; } else { day[staffId] = mark; }
    site[date] = day;
    return { ...hazri, [siteId]: site };
}

/** Days worked on a site, in halves: a full day is 2, a half day 1. */
export function halfDays(hazri: Hazri, siteId: string, staffId: string): number {
    const days = hazri[siteId] ?? {};
    let halves = 0;
    for (const marks of Object.values(days)) {
        const mark = marks[staffId];
        if (mark === "P") { halves += 2; } else if (mark === "H") { halves += 1; }
    }
    return halves;
}

/** "12" or "12½". */
export function daysText(halves: number): string {
    return `${Math.floor(halves / 2)}${halves % 2 === 1 ? "½" : ""}`;
}

export interface TaggedRow extends VehicleRow { borrowLendId?: string | null }

/** Wages paid to one labourer on this site: expenses tagged with them and pay:wage. */
export function wagesPaid(rows: readonly TaggedRow[], staffId: string): number {
    return rows
        .filter((r) => r.type === "expense" && r.tags && r.tags.split(",").map((t) => t.trim()).includes(`${STAFF_TAG_PREFIX}${staffId}`)
            && r.tags.split(",").map((t) => t.trim()).includes(`${PAY_TAG_PREFIX}${WAGE_PAY}`))
        .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
}

export interface WorkerLine { worker: SiteWorker; halves: number; earnedPaise: number; paidPaise: number; duePaise: number }

export function workerLines(site: Site, hazri: Hazri, rows: readonly TaggedRow[]): WorkerLine[] {
    return site.workers.map((worker) => {
        const halves = halfDays(hazri, site.id, worker.staffId);
        const earnedPaise = Math.round((halves * worker.wagePaise) / 2);
        const paidPaise = wagesPaid(rows, worker.staffId);
        return { worker, halves, earnedPaise, paidPaise, duePaise: earnedPaise - paidPaise };
    });
}

export interface SiteMoney {
    /** Running bills raised on the client (credit) plus money received in hand. */
    earnedPaise: number;
    receivedPaise: number;
    billedPaise: number;
    /** Everything paid out on the site, wages included. */
    spentPaise: number;
    /** Wages earned and not yet paid: owed, so already a cost. */
    labourDuePaise: number;
    profitPaise: number;
    /** Contract value still to be billed, when a contract was agreed. */
    contractLeftPaise: number | null;
}

export function siteMoney(site: Site, rows: readonly TaggedRow[], hazri: Hazri): SiteMoney {
    const totals: VehicleTotals = foldRowsBy(rows, (row) => siteOf(row.tags))[site.id] ?? { inPaise: 0, outPaise: 0, creditPaise: 0 };
    const labourDuePaise = workerLines(site, hazri, rows).reduce((sum, l) => sum + Math.max(0, l.duePaise), 0);
    const earned = totals.inPaise + totals.creditPaise;
    const contract = site.contract.trim() ? parseScaled(site.contract.replace(/,/g, ""), 2) : null;
    return {
        earnedPaise: earned, receivedPaise: totals.inPaise, billedPaise: totals.creditPaise, spentPaise: totals.outPaise,
        labourDuePaise, profitPaise: earned - totals.outPaise - labourDuePaise,
        contractLeftPaise: contract === null ? null : Math.max(0, contract - earned),
    };
}

/** The credit sale a running bill writes on the client's khata (no money moves). */
export function runningBillEvent(site: Site, amountPaise: number, note: string): { type: "lend"; amount: number; borrowLendId: string; note: string; tags: string[] } {
    return { type: "lend", amount: amountPaise, borrowLendId: site.clientId, note: note.trim() || `Running bill: ${site.name}`, tags: siteTags(site) };
}

/** A wage paid to a labourer for this site. */
export function wageEvent(site: Site, worker: SiteWorker, amountPaise: number, accountId: string): {
    type: "expense"; amount: number; accountId: string; note: string; tags: string[];
} {
    return {
        type: "expense", amount: amountPaise, accountId, note: `Wage ${worker.name} - ${site.name}`,
        tags: [...siteTags({ id: site.id, clientId: "" }), `${STAFF_TAG_PREFIX}${worker.staffId}`, `${PAY_TAG_PREFIX}${WAGE_PAY}`],
    };
}

export function rupeesToPaise(text: string): number | null {
    const t = text.replace(/,/g, "").trim();
    if (t === "") { return null; }
    const p = parseScaled(t, 2);
    return p === null || p <= 0 ? null : p;
}
