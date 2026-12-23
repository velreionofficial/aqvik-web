/**
 * AQVIK on the web - the same profile rules as the app (S42).
 * Kept identical to the app's features/profiles (profileScope, accountProfiles,
 * docMerge) so an entry, an account or a customer lands in the same profile on
 * both. Pure; tested in profiles.test.ts.
 */

export type PackId = "kirana" | "transport" | "general" | "salaried" | "student" | "freelance" | "service" | "maker" | "dairy" | "contractor" | "medical" | "mobile" | "garment" | "dhaba" | "wholesale" | "hardware" | "gym" | "coaching" | "rental" | "farmer" | "homemaker" | "pensioner" | "driver" | "hotel" | "events" | "jeweller" | "aadhat";
export interface Profile { id: string; packId: PackId; name?: string; hidden?: boolean }

const BUSINESS: readonly PackId[] = ["kirana", "transport", "general", "freelance", "service", "maker", "dairy", "contractor", "medical", "mobile", "garment", "dhaba", "wholesale", "hardware", "gym", "coaching", "rental", "farmer", "driver", "hotel", "events", "jeweller", "aadhat"];
const LEGACY = ["personal", "business"];
export const SHOP_TAG = "book:shop";
export const PROFILE_TAG_PREFIX = "prof:";

export const isBusiness = (p: Profile) => BUSINESS.includes(p.packId);
export const isLegacy = (p: Profile) => LEGACY.includes(p.id);

const TYPE_NAMES: Record<PackId, string> = {
  kirana: "Shop", transport: "Transport", general: "Business", salaried: "Personal", student: "Student", freelance: "Freelance", service: "Service", maker: "Workshop", dairy: "Dairy", contractor: "Contractor", medical: "Medical store", mobile: "Mobile shop", garment: "Cloth shop", dhaba: "Dhaba / hotel", wholesale: "Wholesale", hardware: "Hardware", gym: "Gym / classes", coaching: "Coaching / school", rental: "Rent / PG", farmer: "Farming", homemaker: "Home", pensioner: "Pension", driver: "Auto / taxi / delivery", hotel: "Hotel / lodge", events: "Tent / catering / events", jeweller: "Jeweller", aadhat: "Commission agent",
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

export function partyInProfile(partyId: string, map: Record<string, string>, p: Profile, ids: readonly string[]): boolean {
  const owner = map[partyId];
  if (owner && ids.includes(owner)) return owner === p.id;
  return isLegacy(p);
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

/** Rupees typed by a person to integer paise; null when it is not a positive amount. */
export function rupeesToPaise(text: string): number | null {
  const clean = text.replace(/[,\s₹]/g, "");
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(clean)) return null;
  const [whole, frac = ""] = clean.split(".");
  const paise = Number(whole) * 100 + Number((frac + "00").slice(0, 2));
  return paise > 0 ? paise : null;
}

export const formatRupees = (paise: number) =>
  `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
