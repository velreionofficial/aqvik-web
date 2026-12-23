/**
 * AQVIK on the web (S95): a commission agent's sale pattis, from the app's
 * "pattis.json". A read-only port of the app's features/aadhat/patti.ts and
 * the same figures: the farmer is to get the lot's price less what was cut,
 * the buyer is to pay it plus what was added, and the agent's earning is
 * the difference. A cancelled patti is listed but counts for nothing.
 * Pattis are written in the app, where the two khata entries are made.
 * Pure; tested in pattis.test.ts.
 */
export interface Patti {
  id: string; number: string; date: string; farmerName: string; buyerName: string; items: string;
  grossPaise: number; farmerNetPaise: number; buyerTotalPaise: number; status: "posted" | "cancelled";
}
export interface PattiTotals { count: number; grossPaise: number; farmerNetPaise: number; buyerTotalPaise: number; earningPaise: number }

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const str = (v: unknown) => (typeof v === "string" ? v : "");
const paise = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : 0);

export function parsePattis(raw: unknown): Patti[] {
  const list = (raw && typeof raw === "object" ? (raw as { pattis?: unknown }).pattis : null);
  const out: Patti[] = [];
  for (const p of (Array.isArray(list) ? list : []) as Array<Record<string, unknown> | null>) {
    if (!p || !str(p.id) || !DAY.test(str(p.date)) || !str(p.farmerId) || !str(p.buyerId) || out.some((x) => x.id === p.id)) continue;
    const lines = (Array.isArray(p.lines) ? p.lines : []) as Array<Record<string, unknown> | null>;
    out.push({
      id: str(p.id), number: str(p.number), date: str(p.date), farmerName: str(p.farmerName), buyerName: str(p.buyerName),
      items: lines.map((l) => str(l?.item).trim()).filter(Boolean).join(", "),
      grossPaise: paise(p.grossPaise), farmerNetPaise: paise(p.farmerNetPaise), buyerTotalPaise: paise(p.buyerTotalPaise),
      status: p.status === "cancelled" ? "cancelled" : "posted",
    });
  }
  return out;
}

/** Live pattis whose date starts with `prefix` ("2026-12" for the month, "2026-12-23" for the day). */
export function pattiTotals(pattis: readonly Patti[], prefix: string): PattiTotals {
  const live = pattis.filter((p) => p.status === "posted" && p.date.startsWith(prefix));
  const sum = (pick: (p: Patti) => number) => live.reduce((s, p) => s + pick(p), 0);
  return { count: live.length, grossPaise: sum((p) => p.grossPaise), farmerNetPaise: sum((p) => p.farmerNetPaise), buyerTotalPaise: sum((p) => p.buyerTotalPaise), earningPaise: sum((p) => p.buyerTotalPaise - p.farmerNetPaise) };
}

/** Newest first. */
export const orderPattis = (pattis: readonly Patti[]): Patti[] => [...pattis].sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number));
