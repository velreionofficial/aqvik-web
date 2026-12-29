/**
 * AQVIK on the web - the same profile rules as the app (S42).
 * Kept identical to the app's features/profiles (profileScope, accountProfiles,
 * docMerge) so an entry, an account or a customer lands in the same profile on
 * both. Pure; tested in profiles.test.ts.
 */

export type PackId = "kirana" | "thela" | "transport" | "general" | "salaried" | "student" | "freelance" | "service" | "maker" | "dairy" | "contractor" | "medical" | "mobile" | "garment" | "dhaba" | "wholesale" | "hardware" | "gym" | "coaching" | "rental" | "farmer" | "homemaker" | "pensioner" | "driver" | "hotel" | "events" | "jeweller" | "aadhat";
export interface Profile { id: string; packId: PackId; name?: string; hidden?: boolean }

const BUSINESS: readonly PackId[] = ["kirana", "thela", "transport", "general", "freelance", "service", "maker", "dairy", "contractor", "medical", "mobile", "garment", "dhaba", "wholesale", "hardware", "gym", "coaching", "rental", "farmer", "driver", "hotel", "events", "jeweller", "aadhat"];
const LEGACY = ["personal", "business"];
/** The kinds offered to a new choice, as in the app (S147): the finished ones. A profile a person already has keeps working. */
export const OFFERED: readonly PackId[] = ["salaried", "kirana", "transport", "dairy", "freelance"];
export const SHOP_TAG = "book:shop";
export const PROFILE_TAG_PREFIX = "prof:";

export const isBusiness = (p: Profile) => BUSINESS.includes(p.packId);
export const isLegacy = (p: Profile) => LEGACY.includes(p.id);

const TYPE_NAMES: Record<PackId, string> = {
  kirana: "Shop", thela: "Cart / stall", transport: "Truck transport", general: "Business", salaried: "Personal", student: "Student", freelance: "Freelance", service: "Service", maker: "Workshop", dairy: "Dairy", contractor: "Contractor", medical: "Medical store", mobile: "Mobile shop", garment: "Cloth shop", dhaba: "Dhaba / hotel", wholesale: "Wholesale", hardware: "Hardware", gym: "Gym / classes", coaching: "Coaching / school", rental: "Rent / PG", farmer: "Farming", homemaker: "Home", pensioner: "Pension", driver: "Auto / taxi / delivery", hotel: "Hotel / lodge", events: "Tent / catering / events", jeweller: "Jeweller", aadhat: "Commission agent",
};
export const profileName = (p: Profile) => p.name?.trim() || TYPE_NAMES[p.packId] || "Profile";

/** The folder a profile's files live under on the server ("legacy" = the first profiles' own). */
export const docFolder = (p: Profile) => (isLegacy(p) ? "legacy" : p.id);

/** Profiles from the synced list; null when the app has not sent one. */
export function parseProfiles(body: unknown): Profile[] | null {
  const list = (body as { profiles?: unknown } | null)?.profiles;
  if (!Array.isArray(list)) return null;
  const out: Profile[] = [];
  for (const raw of list as Array<Record<string, unknown>>) {
    if (typeof raw?.id !== "string" || !/^[a-z0-9-]{1,32}$/.test(raw.id)) continue;
    if (typeof raw.packId !== "string" || !(raw.packId in TYPE_NAMES)) continue;
    if (raw.hidden === true) continue;
    out.push({ id: raw.id, packId: raw.packId as PackId, name: typeof raw.name === "string" ? raw.name : undefined });
  }
  return out.length > 0 ? out : null;
}

const tagList = (tags: unknown): string[] =>
  Array.isArray(tags) ? tags.map(String) : typeof tags === "string" ? tags.split(",").map((t) => t.trim()).filter(Boolean) : [];

/** True when an entry with these tags belongs to the profile (the app's profileScope rule). */
export function inProfile(tags: unknown, p: Profile): boolean {
  const t = tagList(tags);
  const shop = t.includes(SHOP_TAG);
  const prof = t.find((x) => x.startsWith(PROFILE_TAG_PREFIX))?.slice(PROFILE_TAG_PREFIX.length) ?? null;
  if (!isBusiness(p)) return !shop;
  if (isLegacy(p)) return shop && prof === null;
  return prof === p.id;
}

/** The tags a new entry made in this profile carries. */
export function tagsFor(p: Profile): string[] | undefined {
  if (!isBusiness(p)) return undefined;
  return isLegacy(p) ? [SHOP_TAG] : [SHOP_TAG, `${PROFILE_TAG_PREFIX}${p.id}`];
}

export function accountInProfile(accountId: string, map: Record<string, string>, p: Profile, ids: readonly string[]): boolean {
  const owner = map[accountId];
  return !owner || owner === p.id || !ids.includes(owner);
}

/** S105: where the server's per-book figures keep this profile's: "home", "shop", or a further business's id. */
export const bookKey = (p: Profile): string => (!isBusiness(p) ? "home" : isLegacy(p) ? "shop" : p.id);

/**
 * S105: a party's own figure in this profile. The server's total is over every profile, so what was lent at
 * home showed in the business too. An older server sends no books: its total stands.
 */
export const netInProfile = (party: { netPaise?: number; books?: Record<string, number> }, p: Profile): number =>
  party.books ? party.books[bookKey(p)] ?? 0 : party.netPaise ?? 0;

/** Written for in this profile, and written for anywhere: khata entries by the server's books, other entries by their customer tag. */
export function partyUse(party: { id: string; books?: Record<string, number> }, entries: ReadonlyArray<{ tags?: unknown }>, p: Profile): { here: boolean; any: boolean } {
  const tagged = entries.filter((e) => tagList(e.tags).includes(`cust:${party.id}`));
  return {
    here: (party.books !== undefined && bookKey(p) in party.books) || tagged.some((e) => inProfile(e.tags, p)),
    any: Object.keys(party.books ?? {}).length > 0 || tagged.length > 0,
  };
}

export function partyInProfile(partyId: string, map: Record<string, string>, p: Profile, ids: readonly string[], use?: { here: boolean; any: boolean }): boolean {
  if (use?.here) return true;
  const owner = map[partyId];
  if (owner && ids.includes(owner)) return owner === p.id;
  return isLegacy(p) && !use?.any;
}

type Rec = Record<string, unknown>;
const isRecordList = (v: unknown): v is Rec[] =>
  Array.isArray(v) && v.length > 0 && v.every((x) => !!x && typeof x === "object" && !Array.isArray(x) && typeof (x as Rec).id === "string");
const stamp = (r: Rec) => String(r.updatedAt ?? r.createdAt ?? "");

/** Same merge as the app: lists of records by id (newer wins, tie keeps `mine`), objects key by key. */
export function mergeDocs(mine: unknown, theirs: unknown): unknown {
  if (theirs === null || theirs === undefined) return mine;
  if (mine === null || mine === undefined) return theirs;
  if (Array.isArray(mine) && Array.isArray(theirs)) {
    if (mine.length === 0) return theirs;
    if (theirs.length === 0) return mine;
    if (!isRecordList(mine) || !isRecordList(theirs)) return mine;
    const byId = new Map<string, Rec>();
    const order: string[] = [];
    for (const r of mine) { byId.set(r.id as string, r); order.push(r.id as string); }
    for (const r of theirs) {
      const id = r.id as string;
      const m = byId.get(id);
      if (!m) { byId.set(id, r); order.push(id); continue; }
      if (stamp(r) > stamp(m)) byId.set(id, r);
    }
    return order.map((id) => byId.get(id));
  }
  if (!Array.isArray(mine) && !Array.isArray(theirs) && typeof mine === "object" && typeof theirs === "object") {
    // { nextSeq, trips: [...] }: lists merge record by record, counters take the larger value.
    const out: Rec = { ...(theirs as Rec), ...(mine as Rec) };
    for (const key of Object.keys(mine as Rec)) {
      const a = (mine as Rec)[key];
      const b = (theirs as Rec)[key];
      if (Array.isArray(a) && Array.isArray(b)) out[key] = mergeDocs(a, b);
      else if (/^next[A-Za-z]*Seq$/.test(key) && typeof a === "number" && typeof b === "number") out[key] = Math.max(a, b);
    }
    return out;
  }
  return mine;
}

const isPlain = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v);
/** The same content, whatever order its keys were written in (the phone and this page write them differently). */
const canon = (v: unknown): string | undefined => JSON.stringify(v, (_key, value: unknown) => {
  if (!isPlain(value)) return value;
  const sorted: Rec = {};
  for (const key of Object.keys(value).sort()) sorted[key] = value[key];
  return sorted;
});
const same = (a: unknown, b: unknown): boolean => a === b || canon(a) === canon(b);
const isCounter = (key: string) => /^next([A-Z][A-Za-z]*)?$/.test(key);

/**
 * The app's merge3 (features/profiles/docMerge.ts), kept identical: merges this
 * side's copy with the other side's, knowing the copy both started from. A field
 * or record only one side changed takes that side's change; a deletion stays
 * deleted unless the other side changed that record; maps merge entry by entry;
 * only a record both sides changed is decided by its time of change, then by
 * `mine`. Without `base` it is mergeDocs.
 */
export function merge3(base: unknown, mine: unknown, theirs: unknown): unknown {
  if (theirs === null || theirs === undefined) return mine;
  if (mine === null || mine === undefined) return theirs;
  if (base === null || base === undefined) return mergeDocs(mine, theirs);
  return three(base, mine, theirs);
}

function three(base: unknown, mine: unknown, theirs: unknown): unknown {
  if (same(mine, theirs)) return mine;
  if (same(mine, base)) return theirs;
  if (same(theirs, base)) return mine;
  if (Array.isArray(mine) && Array.isArray(theirs)) {
    const records = (v: unknown[]): v is Rec[] => v.length === 0 || isRecordList(v);
    if (!records(mine) || !records(theirs)) return mine;
    const was = new Map<string, Rec>((Array.isArray(base) && isRecordList(base) ? base : []).map((r) => [r.id as string, r]));
    const other = new Map<string, Rec>(theirs.map((r) => [r.id as string, r]));
    const out: Rec[] = [];
    const here = new Set<string>();
    for (const m of mine) {
      const id = m.id as string;
      here.add(id);
      const t = other.get(id);
      const before = was.get(id);
      if (t) {
        out.push(same(m, t) ? m : before && same(m, before) ? t : before && same(t, before) ? m : stamp(t) > stamp(m) ? t : m);
        continue;
      }
      if (before && same(m, before)) continue;
      out.push(m);
    }
    for (const t of theirs) {
      const id = t.id as string;
      if (here.has(id)) continue;
      const before = was.get(id);
      if (before && same(t, before)) continue;
      out.push(t);
    }
    return out;
  }
  if (isPlain(mine) && isPlain(theirs)) {
    const was: Rec = isPlain(base) ? base : {};
    const out: Rec = {};
    for (const key of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
      const inMine = key in mine; const inTheirs = key in theirs;
      if (inMine && inTheirs) {
        const a = mine[key]; const b = theirs[key];
        out[key] = isCounter(key) && typeof a === "number" && typeof b === "number" ? Math.max(a, b) : three(was[key], a, b);
        continue;
      }
      const value = inMine ? mine[key] : theirs[key];
      if (key in was && same(value, was[key])) continue;
      out[key] = value;
    }
    return out;
  }
  return mine;
}

/** Rupees typed by a person to integer paise; null when it is not a positive amount. */
export function rupeesToPaise(text: string): number | null {
  const clean = text.replace(/[,\s₹]/g, "");
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(clean)) return null;
  const [whole, frac = ""] = clean.split(".");
  const paise = Number(whole) * 100 + Number((frac + "00").slice(0, 2));
  return paise > 0 ? paise : null;
}

/** S138: paise are said only when there are some, as the app says them: ₹5,000, ₹87,096.77. */
export const formatRupees = (paise: number) =>
  `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: Math.round(paise) % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
/** On a paper that is handed over, always two places, so the column lines up. */
export const paperRupees = (paise: number) =>
  `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
