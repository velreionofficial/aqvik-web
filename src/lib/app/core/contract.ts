/*
======================================
AQVIK PERSONAL OS - Mobile
Module : Monthly contracts
File : features/contracts/contract.ts
Purpose : A vehicle placed with a customer for a fixed amount a month -
          the other way a transport business earns, beside per-trip and
          supply work. The same customer can have both: their trips and
          supply stay ordinary entries, and each monthly vehicle is a
          contract whose rent is added once a month.

          A month's rent is one entry - on credit (the customer's khata)
          or received - tagged with the contract and the month, so a
          month can never be billed twice and the contract shows what it
          earned against what the vehicle cost. Pure functions.
======================================
*/
import type { VehicleRow } from "./small.ts";

export const CONTRACT_TAG_PREFIX = "con:";
export const MONTH_TAG_PREFIX = "mon:";

export interface Contract {
    id: string;
    customerId: string; customerName: string;
    vehicleId: string;
    /** Rent per month in rupees, as typed. */
    monthlyRate: string;
    /** yyyy-mm-dd: the day the vehicle started with the customer. */
    startDate: string;
    /** yyyy-mm-dd when it ended, else "". */
    endDate: string;
    note: string;
}

function tagValue(tags: string[] | string | null | undefined, prefix: string): string | null {
    if (!tags) { return null; }
    const list = Array.isArray(tags) ? tags : tags.split(",");
    const tag = list.map((t) => t.trim()).find((t) => t.startsWith(prefix));
    return tag ? tag.slice(prefix.length) : null;
}
export const contractOf = (tags: string[] | string | null | undefined) => tagValue(tags, CONTRACT_TAG_PREFIX);
export const monthOf = (tags: string[] | string | null | undefined) => tagValue(tags, MONTH_TAG_PREFIX);

export function rupeesToPaise(rupees: string): number | null {
    const text = rupees.replace(/,/g, "").trim();
    if (!/^\d+(\.\d{1,2})?$/.test(text)) { return null; }
    return Math.round(Number(text) * 100);
}

export function contractProblem(input: Pick<Contract, "vehicleId" | "monthlyRate" | "startDate">, activeVehicleIds: readonly string[]): "vehicle" | "busy" | "rate" | "date" | null {
    if (!input.vehicleId) { return "vehicle"; }
    if (activeVehicleIds.includes(input.vehicleId)) { return "busy"; }
    const rate = rupeesToPaise(input.monthlyRate);
    if (rate === null || rate <= 0) { return "rate"; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate)) { return "date"; }
    return null;
}

export const isActive = (contract: Contract) => contract.endDate === "";

/** The running contract for a vehicle, optionally only if it is with this customer. */
export function activeContractFor(contracts: readonly Contract[], vehicleId: string | null, customerId?: string | null): Contract | null {
    if (!vehicleId) { return null; }
    return contracts.find((c) => isActive(c) && c.vehicleId === vehicleId && (customerId === undefined || c.customerId === customerId)) ?? null;
}

export function daysInMonth(month: string): number {
    const [y = 0, m = 1] = month.split("-").map(Number);
    return new Date(y, m, 0).getDate();
}

/** "2026-12" -> "Dec 2026" */
export function monthLabel(month: string): string {
    const [y, m] = month.split("-").map(Number);
    return `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][(m || 1) - 1]} ${y}`;
}

/**
 * S112: the day a month's rent is dated - today for the running month, else the month's last day (or the day the
 * arrangement ended in it) - so November's rent added in December is still November's earning in every report.
 */
export function rentDay(contract: Pick<Contract, "endDate">, month: string, today: string): string {
    if (month >= today.slice(0, 7)) { return today; }
    const last = `${month}-${String(daysInMonth(month)).padStart(2, "0")}`;
    return contract.endDate && contract.endDate < last && contract.endDate.slice(0, 7) === month ? contract.endDate : last;
}

/** S112: what a month's entry id is made from, the same on every phone and the website; `n` counts the times it was deleted and added again. */
export const rentKey = (contractId: string, month: string, n = 0): string => `rent:${contractId}:${month}${n > 0 ? `:${n}` : ""}`;

export type EditProblem = "rate" | "date" | "end";
/** Why a correction cannot be saved, or null. The vehicle and the customer stay: another pair is another arrangement. */
export function editProblem(input: Pick<Contract, "monthlyRate" | "startDate" | "endDate">): EditProblem | null {
    const rate = rupeesToPaise(input.monthlyRate);
    if (rate === null || rate <= 0) { return "rate"; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate)) { return "date"; }
    return input.endDate !== "" && input.endDate < input.startDate ? "end" : null;
}

/** Rent for part of a month: rate x days / days in that month, half-up. A full month or more is the full rate. */
export function proRate(ratePaise: number, days: number, month: string): number {
    const total = daysInMonth(month);
    if (!(days > 0)) { return 0; }
    if (days >= total) { return ratePaise; }
    return Math.floor((ratePaise * days * 2 + total) / (total * 2));
}

/** Days the vehicle was with the customer in `month`, from the contract's dates and today. */
export function daysWorked(contract: Pick<Contract, "startDate" | "endDate">, month: string, today: string): number {
    const first = `${month}-01`;
    const last = `${month}-${String(daysInMonth(month)).padStart(2, "0")}`;
    const from = contract.startDate > first ? contract.startDate : first;
    const until = [last, today, contract.endDate || last].sort()[0] ?? last;
    if (until < from) { return 0; }
    return Number(until.slice(8, 10)) - Number(from.slice(8, 10)) + 1;
}

/** Every month from the start to the end (or today), oldest first, capped at 24. */
export function contractMonths(contract: Pick<Contract, "startDate" | "endDate">, today: string): string[] {
    const end = (contract.endDate || today).slice(0, 7);
    const months: string[] = [];
    let [y = 0, m = 1] = contract.startDate.slice(0, 7).split("-").map(Number);
    while (months.length < 240) {
        const month = `${y}-${String(m).padStart(2, "0")}`;
        if (month > end) { break; }
        months.push(month);
        m += 1; if (m > 12) { m = 1; y += 1; }
    }
    return months.slice(-24);
}

/** Months whose rent has not been added yet. */
export function unbilledMonths(contract: Pick<Contract, "startDate" | "endDate">, billed: ReadonlySet<string>, today: string): string[] {
    return contractMonths(contract, today).filter((month) => !billed.has(month));
}

export interface ContractRow extends VehicleRow { borrowLendId?: string | null }

/** The months already billed: an entry is a month's rent when it carries the contract AND a month tag. */
export function billedMonths(rows: readonly ContractRow[], contractId: string): Set<string> {
    const months = new Set<string>();
    for (const row of rows) {
        const month = monthOf(row.tags);
        if (month && contractOf(row.tags) === contractId) { months.add(month); }
    }
    return months;
}

export type BillMode = "credit" | "received";
/** A month's rent: on credit it is the customer's khata credit sale; received, it is income. */
export function billPlan(mode: BillMode): { type: "lend" | "income"; needsAccount: boolean; linked: boolean } {
    return mode === "credit" ? { type: "lend", needsAccount: false, linked: true } : { type: "income", needsAccount: true, linked: false };
}

/* ---- rentDue.ts: a month is due once it is over, or the arrangement ended in it ---- */
export interface DueRent { contract: Contract; month: string; amountPaise: number; days: number }

/** Months of this contract that are due and not billed, oldest first. */
export function dueRentsOf(contract: Contract, billed: ReadonlySet<string>, today: string): DueRent[] {
    const rate = rupeesToPaise(contract.monthlyRate);
    if (rate === null || rate <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(contract.startDate)) { return []; }
    const current = today.slice(0, 7);
    const out: DueRent[] = [];
    for (const month of contractMonths(contract, today)) {
        if (billed.has(month)) { continue; }
        const endedInMonth = contract.endDate !== "" && contract.endDate.slice(0, 7) === month && contract.endDate <= today;
        if (month >= current && !endedInMonth) { continue; }
        const days = daysWorked(contract, month, today);
        if (days <= 0) { continue; }
        out.push({ contract, month, days, amountPaise: proRate(rate, days, month) });
    }
    return out;
}

/** The website's reading of the file (contractStore.parseContracts in the app). */
export function parseContracts(items: unknown): Contract[] {
    if (!Array.isArray(items)) { return []; }
    return (items as Array<Partial<Contract> | null>).filter((c): c is Partial<Contract> => Boolean(c) && typeof c?.id === "string" && c.id !== "").map((c) => ({
        id: String(c.id), customerId: String(c.customerId ?? ""), customerName: String(c.customerName ?? ""), vehicleId: String(c.vehicleId ?? ""),
        monthlyRate: String(c.monthlyRate ?? ""), startDate: String(c.startDate ?? ""), endDate: String(c.endDate ?? ""), note: String(c.note ?? ""),
    }));
}

/** What every entry of the arrangement carries, as in the app. */
export const contractTags = (c: Contract): string[] => ["book:shop", `veh:${c.vehicleId}`, `cust:${c.customerId}`, `${CONTRACT_TAG_PREFIX}${c.id}`];

export function rentEvent(c: Contract, month: string, amountPaise: number, mode: BillMode, accountId: string) {
    const plan = billPlan(mode);
    return {
        type: plan.type, amount: amountPaise, ...(plan.needsAccount ? { accountId } : {}), ...(plan.linked ? { borrowLendId: c.customerId } : {}),
        note: `Monthly rent ${monthLabel(month)} - ${c.vehicleId}`, tags: [...contractTags(c), `${MONTH_TAG_PREFIX}${month}`],
    };
}
