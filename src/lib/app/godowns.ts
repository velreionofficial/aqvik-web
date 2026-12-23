/**
 * AQVIK on the web (S96): where the stock lies, from the app's
 * "godowns.json" and "products.json". A read-only port of the app's
 * features/godowns/godown.ts: an item has ONE stock figure; a godown holds
 * part of it, and the shop holds whatever the godowns do not. A holding of
 * nothing is a record the app keeps on purpose and is not shown. Moving
 * goods stays in the app. Pure; tested in godowns.test.ts.
 */
export const SHOP = "shop";

export interface GodownPlace { id: string; name: string; items: number; valuePaise: number }
export interface GodownItem { id: string; name: string; unit: string; stockX1000: number; shopX1000: number; held: Array<{ godownId: string; name: string; qtyX1000: number }>; short: boolean }
export interface GodownMove { id: string; date: string; productName: string; from: string; to: string; qtyX1000: number; note: string }
export interface GodownView { places: GodownPlace[]; items: GodownItem[]; moves: GodownMove[]; short: number }

const str = (v: unknown): string => (typeof v === "string" ? v : "");

/** "12.5" to 12500 (thousandths), exactly; null when it is not a quantity. As the app's parseScaled. */
export function parseScaled(text: string, decimals: number): number | null {
  const match = /^(\d+)(?:\.(\d*))?$/.exec(text.replace(/,/g, "").trim());
  if (!match) return null;
  const fraction = match[2] ?? "";
  if (fraction.length > decimals) return null;
  const scaled = Number((match[1] ?? "0") + fraction.padEnd(decimals, "0"));
  return Number.isSafeInteger(scaled) ? scaled : null;
}

/** 12500 to "12.5". */
export function qtyText(x1000: number): string {
  const sign = x1000 < 0 ? "-" : "";
  const v = Math.abs(x1000);
  const fraction = String(v % 1000).padStart(3, "0").replace(/0+$/, "");
  return `${sign}${Math.floor(v / 1000)}${fraction ? `.${fraction}` : ""}`;
}

const mulDivRound = (a: number, b: number, d: number): number => Number((2n * BigInt(a) * BigInt(b) + BigInt(d)) / (2n * BigInt(d)));

export function godownView(godownsRaw: unknown, productsRaw: unknown, shopWord = "Shop"): GodownView {
  const v = (godownsRaw && typeof godownsRaw === "object" ? godownsRaw : {}) as Record<string, unknown>;
  const godowns: Array<{ id: string; name: string }> = [];
  for (const g of (Array.isArray(v.godowns) ? v.godowns : []) as Array<Record<string, unknown> | null>) {
    if (!g || !str(g.id) || g.id === SHOP || !str(g.name).trim() || godowns.some((x) => x.id === g.id)) continue;
    godowns.push({ id: str(g.id), name: str(g.name).trim() });
  }
  const held = new Map<string, number>();
  for (const h of (Array.isArray(v.holdings) ? v.holdings : []) as Array<Record<string, unknown> | null>) {
    if (!h || !str(h.productId) || !godowns.some((g) => g.id === h.godownId) || !Number.isInteger(h.qtyX1000) || (h.qtyX1000 as number) < 0) continue;
    const key = `${str(h.productId)}:${str(h.godownId)}`;
    if (!held.has(key)) held.set(key, h.qtyX1000 as number);
  }
  const placeName = (id: string) => (id === SHOP ? shopWord : godowns.find((g) => g.id === id)?.name ?? "");

  const items: GodownItem[] = [];
  const value = new Map<string, number>();
  const count = new Map<string, number>();
  const add = (placeId: string, qty: number, cost: number | null) => {
    if (qty <= 0) return;
    count.set(placeId, (count.get(placeId) ?? 0) + 1);
    if (cost !== null) value.set(placeId, (value.get(placeId) ?? 0) + mulDivRound(qty, cost, 1000));
  };
  for (const p of (Array.isArray(productsRaw) ? productsRaw : []) as Array<Record<string, unknown> | null>) {
    if (!p || !str(p.id) || typeof p.stock !== "string" || p.stock.trim() === "") continue;
    const stock = parseScaled(p.stock, 3);
    if (stock === null) continue;
    const cost = typeof p.cost === "string" && p.cost.trim() !== "" ? parseScaled(p.cost, 2) : null;
    const parts = godowns.map((g) => ({ godownId: g.id, name: g.name, qtyX1000: held.get(`${p.id as string}:${g.id}`) ?? 0 })).filter((h) => h.qtyX1000 > 0);
    const shopX1000 = stock - parts.reduce((s, h) => s + h.qtyX1000, 0);
    items.push({ id: str(p.id), name: str(p.name), unit: str(p.unit), stockX1000: stock, shopX1000, held: parts, short: shopX1000 < 0 });
    add(SHOP, shopX1000, cost);
    for (const h of parts) add(h.godownId, h.qtyX1000, cost);
  }
  items.sort((a, b) => (a.short === b.short ? a.name.localeCompare(b.name) : a.short ? -1 : 1));

  const moves: Array<GodownMove & { createdAt: string }> = [];
  for (const m of (Array.isArray(v.moves) ? v.moves : []) as Array<Record<string, unknown> | null>) {
    if (!m || !str(m.id) || !str(m.productId) || !Number.isInteger(m.qtyX1000) || (m.qtyX1000 as number) <= 0 || moves.some((x) => x.id === m.id)) continue;
    moves.push({ id: str(m.id), date: str(m.date), productName: str(m.productName), from: placeName(str(m.from)), to: placeName(str(m.to)), qtyX1000: m.qtyX1000 as number, note: str(m.note), createdAt: str(m.createdAt) });
  }
  moves.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const places: GodownPlace[] = [{ id: SHOP, name: shopWord }, ...godowns].map((g) => ({ id: g.id, name: g.name, items: count.get(g.id) ?? 0, valuePaise: value.get(g.id) ?? 0 }));
  const shown: GodownMove[] = moves.slice(0, 30).map((m) => ({ id: m.id, date: m.date, productName: m.productName, from: m.from, to: m.to, qtyX1000: m.qtyX1000, note: m.note }));
  return { places, items, moves: shown, short: items.filter((i) => i.short).length };
}

/** Whether the owner has made any godown: the tab is shown only then. */
export const hasGodowns = (godownsRaw: unknown): boolean => godownView(godownsRaw, []).places.length > 1;
