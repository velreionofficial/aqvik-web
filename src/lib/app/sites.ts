/**
 * AQVIK on the web (S79): a contractor's sites, from the app's "sites.json"
 * and "site-hazri.json", with each site's money from the entries tagged
 * site:<id>. A port of the app's features/sites/site.ts, same rules:
 * running bills (credit) and money received count as earned; everything paid
 * out is spent; wages earned on the hazri and not yet paid are owed and so a
 * cost already. Hazri can be marked here; bills and wages are paid in the app.
 * Pure; tested in sites.test.ts.
 */
export type HazriMark = "P" | "H" | "A";
export type Hazri = Record<string, Record<string, Record<string, HazriMark>>>;
export interface SiteWorker { staffId: string; name: string; wagePaise: number }
export interface Site { id: string; name: string; clientId: string; clientName: string; contract: string; startDate: string; status: "running" | "done"; workers: SiteWorker[] }
export interface SiteEntry { type: string; amount: number; accountId?: string | null; tags?: string[] | string | null }

const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

export function parseSites(raw: unknown): Site[] {
  const list = (raw as { sites?: unknown } | null)?.sites;
  return (Array.isArray(list) ? list : [])
    .filter((s): s is Record<string, unknown> => Boolean(s) && typeof (s as { id?: unknown }).id === "string")
    .map((s) => ({
      id: str(s.id), name: str(s.name), clientId: str(s.clientId), clientName: str(s.clientName), contract: str(s.contract),
      startDate: str(s.startDate), status: s.status === "done" ? "done" as const : "running" as const,
      workers: (Array.isArray(s.workers) ? s.workers : [])
        .filter((w): w is Record<string, unknown> => Boolean(w) && typeof (w as { staffId?: unknown }).staffId === "string")
        .map((w) => ({ staffId: str(w.staffId), name: str(w.name), wagePaise: num(w.wagePaise) })),
    }));
}

export function parseHazri(raw: unknown): Hazri {
  const out: Hazri = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [siteId, days] of Object.entries(raw as Record<string, unknown>)) {
    if (!days || typeof days !== "object") continue;
    const cleanDays: Record<string, Record<string, HazriMark>> = {};
    for (const [date, marks] of Object.entries(days as Record<string, unknown>)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !marks || typeof marks !== "object") continue;
      const clean: Record<string, HazriMark> = {};
      for (const [staffId, mark] of Object.entries(marks as Record<string, unknown>)) if (mark === "P" || mark === "H" || mark === "A") clean[staffId] = mark;
      cleanDays[date] = clean;
    }
    out[siteId] = cleanDays;
  }
  return out;
}

/** The hazri file with one mark set (or taken off with null); anything else is kept. */
export function withHazriIn(body: unknown, siteId: string, date: string, staffId: string, mark: HazriMark | null): Hazri {
  const hazri = parseHazri(body);
  const site = { ...(hazri[siteId] ?? {}) };
  const day = { ...(site[date] ?? {}) };
  if (mark === null) delete day[staffId]; else day[staffId] = mark;
  site[date] = day;
  return { ...hazri, [siteId]: site };
}

const tagList = (tags: SiteEntry["tags"]): string[] =>
  Array.isArray(tags) ? tags.map(String) : typeof tags === "string" ? tags.split(",").map((t) => t.trim()).filter(Boolean) : [];

export const onSite = (e: SiteEntry, siteId: string) => tagList(e.tags).includes(`site:${siteId}`);

export function halfDays(hazri: Hazri, siteId: string, staffId: string): number {
  let halves = 0;
  for (const marks of Object.values(hazri[siteId] ?? {})) {
    if (marks[staffId] === "P") halves += 2; else if (marks[staffId] === "H") halves += 1;
  }
  return halves;
}

export const daysText = (halves: number) => `${Math.floor(halves / 2)}${halves % 2 === 1 ? "½" : ""}`;

export interface WorkerLine { worker: SiteWorker; halves: number; earnedPaise: number; paidPaise: number; duePaise: number }

export function workerLines(site: Site, hazri: Hazri, entries: readonly SiteEntry[]): WorkerLine[] {
  return site.workers.map((worker) => {
    const halves = halfDays(hazri, site.id, worker.staffId);
    const earnedPaise = Math.round((halves * worker.wagePaise) / 2);
    const paidPaise = entries
      .filter((e) => e.type === "expense" && onSite(e, site.id) && tagList(e.tags).includes(`staff:${worker.staffId}`) && tagList(e.tags).includes("pay:wage"))
      .reduce((s, e) => s + (Number(e.amount) || 0), 0);
    return { worker, halves, earnedPaise, paidPaise, duePaise: earnedPaise - paidPaise };
  });
}

const CREDIT_CAPABLE = new Set(["lend", "borrow", "lend_repayment", "borrow_repayment"]);
const INFLOW = new Set(["income", "borrow", "lend_repayment"]);
const OUTFLOW = new Set(["expense", "lend", "borrow_repayment", "investment"]);

function rupeesToPaise(text: string): number | null {
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text.replace(/,/g, "").trim());
  return m ? Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) : null;
}

export interface SiteMoney { receivedPaise: number; billedPaise: number; earnedPaise: number; spentPaise: number; labourDuePaise: number; profitPaise: number; contractLeftPaise: number | null }

export function siteMoney(site: Site, entries: readonly SiteEntry[], hazri: Hazri): SiteMoney {
  let inP = 0; let outP = 0; let credit = 0;
  for (const e of entries) {
    if (!onSite(e, site.id)) continue;
    const amount = Number(e.amount) || 0;
    const cashMoved = !CREDIT_CAPABLE.has(e.type) || Boolean(e.accountId);
    if (!cashMoved) { if (e.type === "lend") credit += amount; continue; }
    if (INFLOW.has(e.type)) inP += amount; else if (OUTFLOW.has(e.type)) outP += amount;
  }
  const labourDuePaise = workerLines(site, hazri, entries).reduce((s, l) => s + Math.max(0, l.duePaise), 0);
  const earned = inP + credit;
  const contract = site.contract.trim() ? rupeesToPaise(site.contract) : null;
  return {
    receivedPaise: inP, billedPaise: credit, earnedPaise: earned, spentPaise: outP, labourDuePaise,
    profitPaise: earned - outP - labourDuePaise, contractLeftPaise: contract === null ? null : Math.max(0, contract - earned),
  };
}
