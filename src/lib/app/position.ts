/**
 * AQVIK on the web (S88): where the business stands - what it has, what it
 * owes, and the owner's own money - by the app's rule exactly
 * (features/business/position.ts): accounts above zero are held, an account
 * below zero is owed; a customer's balance above zero is to come, below
 * zero is an advance; a supplier's dues are owed; stock counts at cost; and
 * the owner's own lists ("position.json": things the business owns, loans)
 * are added. Read-only here: the lists are edited in the app. Pure; tested
 * in position.test.ts.
 */
import { SAVED_TYPE } from "./saved.ts";

export interface AccountLine { type: string; balancePaise: number }
export interface OwnLine { id: string; name: string; amountPaise: number }
export interface PositionLine { label: string; paise: number }
export interface Position { have: PositionLine[]; owe: PositionLine[]; havePaise: number; owePaise: number; ownPaise: number }

const lines = (raw: unknown): OwnLine[] => {
  const out: OwnLine[] = [];
  for (const l of (Array.isArray(raw) ? raw : []) as Array<Record<string, unknown> | null>) {
    if (!l || typeof l.id !== "string" || !l.id || typeof l.name !== "string" || !l.name.trim()) continue;
    if (!Number.isInteger(l.amountPaise) || (l.amountPaise as number) <= 0 || out.some((x) => x.id === l.id)) continue;
    out.push({ id: l.id, name: l.name.trim(), amountPaise: l.amountPaise as number });
  }
  return out;
};

export function parsePosition(raw: unknown): { owned: OwnLine[]; loans: OwnLine[] } {
  const v = (raw && typeof raw === "object" ? raw : {}) as { owned?: unknown; loans?: unknown };
  return { owned: lines(v.owned), loans: lines(v.loans) };
}

/** Stock at cost from the app's products file: quantity x purchase price, for items that track both. */
export function stockValue(raw: unknown): number {
  let total = 0;
  for (const p of (Array.isArray(raw) ? raw : []) as Array<{ stock?: unknown; cost?: unknown } | null>) {
    const stock = typeof p?.stock === "string" ? Number(p.stock.replace(/,/g, "")) : NaN;
    const cost = typeof p?.cost === "string" ? Number(p.cost.replace(/,/g, "")) : NaN;
    if (Number.isFinite(stock) && Number.isFinite(cost) && stock > 0 && cost >= 0) total += Math.round(stock * cost * 100);
  }
  return total;
}

const sum = (list: readonly number[]) => list.reduce((s, n) => s + n, 0);
const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

export function position(input: {
  accounts: readonly AccountLine[]; customerBalances: readonly number[]; supplierDues: readonly number[]; /** Pay of the months gone by, not given yet, for each person. */ salaryDues?: readonly number[]; stockPaise: number; file: { owned: OwnLine[]; loans: OwnLine[] };
}): Position {
  const held = input.accounts.filter((a) => a.balancePaise > 0);
  const below = input.accounts.filter((a) => a.balancePaise < 0);
  const owing = input.customerBalances.filter((b) => b > 0);
  const ahead = input.customerBalances.filter((b) => b < 0);
  const dues = input.supplierDues.filter((d) => d > 0);
  const have: PositionLine[] = [
    { label: "Cash in hand", paise: sum(held.filter((a) => a.type === "cash").map((a) => a.balancePaise)) },
    { label: "Bank and UPI", paise: sum(held.filter((a) => a.type !== "cash" && a.type !== SAVED_TYPE).map((a) => a.balancePaise)) },
    { label: "In FD / RD and savings", paise: sum(held.filter((a) => a.type === SAVED_TYPE).map((a) => a.balancePaise)) },
    { label: `Customers owe me (${people(owing.length)})`, paise: sum(owing) },
    { label: "Stock, at cost", paise: Math.max(0, input.stockPaise) },
    ...input.file.owned.map((l) => ({ label: l.name, paise: l.amountPaise })),
  ].filter((l) => l.paise > 0);
  const owe: PositionLine[] = [
    { label: `Suppliers I owe (${dues.length})`, paise: sum(dues) },
    { label: `Salary to pay (${people((input.salaryDues ?? []).filter((d) => d > 0).length)})`, paise: sum((input.salaryDues ?? []).filter((d) => d > 0)) },
    { label: "Paid ahead by customers", paise: -sum(ahead) },
    { label: "Account below zero", paise: -sum(below.map((a) => a.balancePaise)) },
    ...input.file.loans.map((l) => ({ label: l.name, paise: l.amountPaise })),
  ].filter((l) => l.paise > 0);
  const havePaise = sum(have.map((l) => l.paise));
  const owePaise = sum(owe.map((l) => l.paise));
  return { have, owe, havePaise, owePaise, ownPaise: havePaise - owePaise };
}
