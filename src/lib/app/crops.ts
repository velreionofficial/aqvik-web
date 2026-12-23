/**
 * AQVIK on the web (S86): a farmer's crops, from the app's "crops.json",
 * with each crop's money from the entries tagged crop:<id>. A read-only
 * port of the app's features/crops/crops.ts, same rules: an income is a
 * sale in hand, a "lend" with no account is a sale still to come, an
 * expense is a cost paid and a "borrow" with no account is seed or khaad
 * taken on udhaar - owed, so already a cost. Loans and payments of old
 * dues are left out. Costs and sales are written in the app. Pure;
 * tested in crops.test.ts.
 */
export interface Crop { id: string; name: string; season: string; year: number; area: string; areaUnit: string; status: "growing" | "done"; createdAt: string }
export interface CropEntry { type: string; amount: number; accountId?: string | null; tags?: string[] | string | null }
export interface CropMoney { soldPaise: number; receivedPaise: number; toComePaise: number; costPaise: number; paidPaise: number; onUdhaarPaise: number; profitPaise: number }

const str = (v: unknown) => (typeof v === "string" ? v : "");
const SEASON: Record<string, string> = { kharif: "Kharif", rabi: "Rabi", zaid: "Zaid", year: "All year" };

export function parseCrops(raw: unknown): Crop[] {
  const list = (raw as { crops?: unknown } | null)?.crops;
  const out: Crop[] = [];
  for (const c of (Array.isArray(list) ? list : []) as Array<Record<string, unknown> | null>) {
    if (!c || !str(c.id) || !str(c.name).trim() || out.some((x) => x.id === c.id)) continue;
    out.push({
      id: str(c.id), name: str(c.name).trim(), season: str(c.season) in SEASON ? str(c.season) : "year",
      year: typeof c.year === "number" && Number.isInteger(c.year) ? c.year : 0, area: str(c.area), areaUnit: str(c.areaUnit) || "bigha",
      status: c.status === "done" ? "done" : "growing", createdAt: str(c.createdAt),
    });
  }
  return out.sort((a, b) => (a.status === b.status ? b.createdAt.localeCompare(a.createdAt) : a.status === "growing" ? -1 : 1));
}

export const cropLine = (c: Crop) => [`${SEASON[c.season] ?? ""} ${c.year || ""}`.trim(), c.area ? `${c.area} ${c.areaUnit}` : "", c.status === "done" ? "finished" : ""].filter(Boolean).join(" · ");

const tagList = (tags: CropEntry["tags"]): string[] =>
  Array.isArray(tags) ? tags.map(String) : typeof tags === "string" ? tags.split(",").map((t) => t.trim()).filter(Boolean) : [];

export function cropMoney(cropId: string, entries: readonly CropEntry[]): CropMoney {
  const m: CropMoney = { soldPaise: 0, receivedPaise: 0, toComePaise: 0, costPaise: 0, paidPaise: 0, onUdhaarPaise: 0, profitPaise: 0 };
  for (const e of entries) {
    if (!tagList(e.tags).includes(`crop:${cropId}`)) continue;
    const amount = Number(e.amount) || 0;
    if (e.type === "income") m.receivedPaise += amount;
    else if (e.type === "lend" && !e.accountId) m.toComePaise += amount;
    else if (e.type === "expense") m.paidPaise += amount;
    else if (e.type === "borrow" && !e.accountId) m.onUdhaarPaise += amount;
  }
  m.soldPaise = m.receivedPaise + m.toComePaise;
  m.costPaise = m.paidPaise + m.onUdhaarPaise;
  m.profitPaise = m.soldPaise - m.costPaise;
  return m;
}

/** Profit for one unit of land, in paise; null when the land was not given. */
export function perArea(paise: number, area: string): number | null {
  const a = Number(area.replace(/,/g, ""));
  return Number.isFinite(a) && a > 0 ? Math.round(paise / a) : null;
}
