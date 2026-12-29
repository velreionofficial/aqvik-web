"use client";

/**
 * AQVIK on the web (S42-S44): the signed-in person's profiles, money and
 * business, read from the same account as the app, plus adding entries and
 * customers and editing business details. Every call goes through this
 * site's own /api/app/proxy (tokens never reach the page).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { billHtml, tripHtml, billTotalPaise, type Bill, type Business } from "@/lib/app/billPrint";
import { amountOf, buildBill, buildTrip, tripDues, type BillLineInput, type PlannedEntry, type TripRecord } from "@/lib/app/business";
import {
  accountInProfile, docFolder, formatRupees, inProfile, isBusiness, isLegacy, merge3, parseProfiles, netInProfile, partyInProfile, partyUse,
  profileName, rupeesToPaise, tagsFor, type Profile, type PackId } from "@/lib/app/profiles";
import { dayOf, lastMonths, monthName } from "@/lib/app/report";
import { billsOf, businessOf, records, rows as safeRows, text, textMap, type SafeBill } from "@/lib/app/safe";
import { ALL_TABS, tabsFor, withGodowns, type Tab } from "@/lib/app/tabs";
import type { EntryEvent } from "@/lib/app/overview";
import { bookHtml, tagsOf } from "@/lib/app/books";
import { addOwnCategory, learnCategories, newCategory, type Flow } from "@/lib/app/categories";
import { parseBookings as allBookings } from "@/lib/app/core/booking";
import { activeContractFor as runningFor, billedMonths, contractTags, dueRentsOf, parseContracts } from "@/lib/app/core/contract";
import { parseCrops as allCrops } from "@/lib/app/core/crops";
import { newItem, removeItem, timeOf, withBusiness, withRecord, type PushItem, type WEntry } from "@/lib/app/writes";
import { parseVehicles, withVehicle, type VehicleDraft } from "@/lib/app/vehicles";
import { dayWord, langFrom, tabWord, typeWord, word, type Lang, type WordKey } from "@/lib/app/words";
import { EntryDialog, field, type EntrySource, type EntryStart } from "./entry";
import { TripsBoard } from "./tripReport";
import { settleDues, tripSheets, type DueLeft, type Paid, type TripSheet } from "@/lib/app/core/tripBook";
import { tripEntries, tripFacts } from "@/lib/app/tripInput";
import { AccountPage, LabelPage, TripPage, VehiclePage, VehiclesPage } from "./details";
import { EntriesPage, Heading, HomePage, LookContext, NewForm, Open, Panel, PeoplePage, type DetailKind, type Look } from "./home";
import { accountRows, ReportsPage } from "./reports";
import { PersonPage } from "./person";
import { AddBusiness, BillActions, EditBill, EditPerson, TransferButton, TripActions } from "./changes";
import { AccountsPage, EditButton, OldBalance, PersonForm, type AccountApi } from "./money";
import { BusinessForm, Setup } from "./setup";
import { CalculatorsPage } from "./calculators";
import { StaffActions, StaffFacts, StaffPanel } from "./staff";
import { SpeakEntry } from "./speak";
import { dueOf, readTerms } from "@/lib/app/staffTags";
import { recordId } from "@/lib/app/writes";
import { MAX_PHOTOS, ownerOf, photoFile, photosOf, withoutPhoto, withPhoto } from "@/lib/app/photos";
import { Photos, shrink } from "./photos";
import { billAccount } from "@/lib/app/core/account";
import { accountInput } from "@/lib/app/customerBook";
import { CustomerAccount } from "./account";
import { PocketPanel } from "./driver";
import { DriverNotices, DriverOwn } from "./driverOwn";
import { pocketName, pocketOf } from "@/lib/app/driverCash";
import { HerdPage, MilkAccount } from "./farm";
import { CropActions, CropsPage, FeesPage, MilkPage } from "./registers";
import { contractRows, MonthlyPanel } from "./monthly";
import { BookingActions, BookingsPage, parseSites as allSites, PattisPage, SiteActions, SitesPage } from "./registers2";
import { fromRows, OwnLines, toRows, type OwnRow } from "./pieces";
import { Opening, Shell } from "./shell";
import { TripForm } from "./trips";
import { GaveInline, gaveItems, LoadAmount, LoadHire, OwnersDue, TripPicker } from "./supply";
import { gaveId, hireAfter, hireTrip, tripsOnKhata, type Hire } from "@/lib/app/core/supplyHelp";
import { khataRows } from "@/lib/app/customerBook";
import { useSay } from "./work";
import { PurchasesPage, StockPage } from "./stock";
import { hasAllSince, Sheet, useWork, WorkContext, type PartyKind, type StaffRow, type Work } from "./work";
import { balanceOf, deliverProblem, isLate, jobCounts, jobProblem, orderJobs, planAdvance, planDelivery, readJobsFile, withJobChange, withNewJob, type Job, type JobDraft, type JobEvent, type PayMode } from "@/lib/app/jobs";
import { monthPay, parseMarks } from "@/lib/app/attendance";
import { readPurchases } from "@/lib/app/purchases";
import { godownView, hasGodowns, qtyText } from "@/lib/app/godowns";
import { depositBy, parseSettings, PF_ESI_FILE, sheet } from "@/lib/app/pfEsi";
import { gstr3b, inputTax, outputTax, type HeadPayment, type Heads } from "@/lib/app/gstr3b";
import { hasRegister, monthFiles, registerDocs, shortUpTo } from "@/lib/app/salesRegister";
import { checkGstin } from "@/lib/gst/gstin";
import { stateLabel } from "@/lib/gst/states";
import { cropLine, parseCrops } from "@/lib/app/crops";
import { parsePosition, position, stockValue, type Position } from "@/lib/app/position";
import { bookingMoney, datesText as bookingDates, parseBookings, statusText as bookingStatus } from "@/lib/app/bookings";
import {
  billedPaise, clientTotals, expectedReceipt, orderWork, paidProblem, planPaidIncome, readWorkFile, taxYearLabel, TDS_RATES, toPaise,
  withNewWork, withWorkPaid, workProblem, workSummary, type WorkDraft, type WorkItem,
} from "@/lib/app/work";

type Doc = { profileId: string; name: string; rev: number; updatedAt: string; body: unknown };
type Account = { id: string; name: string; type?: string; institutionName?: string; currentBalance: number; isActive?: boolean };
type Entry = { id: string; type: string; amount: number; accountId?: string; categoryId?: string | null; borrowLendId?: string | null; counterAccountId?: string | null; lineItems?: Array<Record<string, unknown>> | null; note?: string; occurredAt: string; tags?: string[] | string | null };
type Party = { id: string; name: string; phone?: string; partyType?: string; netPaise?: number; books?: Record<string, number> };

/** The newest entries a page reads. The API gives as many as it is asked for; the page says so when there are more. */
const ENTRY_LIMIT = 1000;
const LANG_KEY = "aqvik.lang";

class SignedOut extends Error {}

async function api<T>(path: string, init?: { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown; query?: Record<string, string> }): Promise<{ status: number; data: T }> {
  const qs = init?.query ? `?${new URLSearchParams(init.query).toString()}` : "";
  const res = await fetch(`/api/app/proxy/${path}${qs}`, {
    method: init?.method ?? "GET",
    headers: { "content-type": "application/json" },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (res.status === 401) throw new SignedOut();
  const data = (await res.json().catch(() => null)) as T;
  return { status: res.status, data };
}

/** One function for the life of the page, so a panel that asks once does not ask again at every change. */
const callApi: Work["call"] = async (path, init) => { try { return await api(path, init); } catch (err) { if (err instanceof SignedOut) window.location.href = "/app/login"; throw err; } };

/** Save a profile file, merging with the server's copy if the phone changed it meanwhile. */
/**
 * Save a file changed on this page. `base` is the copy the change was made from: if the phone
 * saved meanwhile, only what THIS page changed is laid over the phone's newer copy (merge3), so
 * a stale field carried along in `body` never writes over what the phone changed.
 */
async function saveDoc(folder: string, name: string, body: unknown, baseRev: number, base?: unknown): Promise<Doc | null> {
  const path = `profile-docs/${folder}/${name}`;
  let res = await api<Doc>(path, { method: "PUT", body: { body, baseRev, savedBy: "web" } });
  if (res.status === 409) {
    const current = await api<Doc>(path);
    const merged = current.status === 200 ? merge3(base, body, current.data.body) : body;
    res = await api<Doc>(path, { method: "PUT", body: { body: merged, baseRev: current.status === 200 ? current.data.rev : 0, savedBy: "web" } });
  }
  return res.status < 300 ? res.data : null;
}

/**
 * Save a numbered file (trips, bills) built from the copy it was based on. If
 * the phone saved meanwhile, the record is built again from the server's
 * newer copy - so it takes the next free number instead of a clashing one.
 */
async function saveFresh<R>(folder: string, name: string, file: unknown, rev: number, build: (file: unknown) => { next: unknown; result: R }): Promise<R | null> {
  const path = `profile-docs/${folder}/${name}`;
  let built = build(file);
  let res = await api<Doc>(path, { method: "PUT", body: { body: built.next, baseRev: rev, savedBy: "web" } });
  if (res.status === 409) {
    const current = await api<Doc>(path);
    built = build(current.status === 200 ? current.data.body : file);
    res = await api<Doc>(path, { method: "PUT", body: { body: built.next, baseRev: current.status === 200 ? current.data.rev : 0, savedBy: "web" } });
  }
  return res.status < 300 ? built.result : null;
}


type Nav = { business: string; tab: Tab; kind: DetailKind | "bill" | ""; id: string; billFor: string };
const HOME_NAV: Nav = { business: "", tab: "Overview", kind: "", id: "", billFor: "" };
const RECORDS: ReadonlyArray<DetailKind | "bill"> = ["bill", "person", "vehicle", "trip", "account", "crop", "booking", "site", "job"];
function readNav(search: string): Nav {
  const q = new URLSearchParams(search);
  const tab = ALL_TABS.find((t) => t === q.get("page")) ?? "Overview";
  const kind = RECORDS.find((k) => k === q.get("open")) ?? "";
  return { business: q.get("in") ?? "", tab, kind, id: kind ? q.get("id") ?? "" : "", billFor: q.get("for") ?? "" };
}
function writeNav(n: Nav): string {
  const q = new URLSearchParams();
  if (n.business) q.set("in", n.business);
  if (n.tab !== "Overview") q.set("page", n.tab);
  if (n.kind) { q.set("open", n.kind); q.set("id", n.id); }
  if (n.billFor) q.set("for", n.billFor);
  const text = q.toString();
  return text ? `/app?${text}` : "/app";
}

export function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [parties, setParties] = useState<Party[]>([]);
  // S110: which business, page and record are open lives in the address, so the phone's back button and a refresh both work.
  const [nav, setNav] = useState<Nav>(HOME_NAV);
  const depth = useRef(0);
  const sending = useRef<Record<string, string>>({});
  const pocketIds = useRef<Record<string, string>>({});
  const [addingBusiness, setAddingBusiness] = useState(false);
  useEffect(() => {
    const read = () => setNav(readNav(window.location.search));
    const back = () => { depth.current = Math.max(0, depth.current - 1); read(); };
    read();
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  const go = (next: Partial<Nav>) => {
    const to: Nav = { ...HOME_NAV, business: nav.business, ...next };
    if (writeNav(to) !== writeNav(nav)) { window.history.pushState(null, "", writeNav(to)); depth.current += 1; }
    setNav(to); window.scrollTo({ top: 0 });
  };
  const { business: activeId, tab, kind, id: openId, billFor } = nav;
  const [opened, setOpened] = useState(false);
  /** The page whose new form was asked for by name on Home. */
  const [making, setMaking] = useState<Tab | "">("");
  const [lang, setLangState] = useState<Lang>("en");
  const [writing, setWriting] = useState<EntryStart | null>(null);
  useEffect(() => { try { setLangState(langFrom(window.localStorage.getItem(LANG_KEY))); } catch { /* private mode: English */ } }, []);
  const setLang = (l: Lang) => { setLangState(l); try { window.localStorage.setItem(LANG_KEY, l); } catch { /* not kept this time */ } };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // One call first: if the session needs renewing it happens once, here. A refresh token
      // used twice is treated by the API as stolen and ends every session.
      // "lean": the month registers of bills come named but without their bodies (a busy shop's
      // are megabytes); the GST card reads a month when it is opened. An older API ignores this.
      const d = await api<Doc[]>("profile-docs", { query: { lean: "1" } });
      const [a, e, p, c] = await Promise.all([
        api<Account[]>("accounts"),
        api<Entry[]>("financial-events", { query: { limit: String(ENTRY_LIMIT) } }),
        api<Party[]>("merchant-khata/parties"),
        // Only names: without them an entry says "Other", so a refusal here does not stop the page.
        api<unknown>("categories").catch((err) => { if (err instanceof SignedOut) throw err; return null; }),
      ]);
      // A refused call is said, never shown as an empty business.
      if ([d, a, e, p].some((r) => r.status >= 300)) { setError("load"); return; }
      if (c && c.status < 300) learnCategories(c.data);
      setDocs(Array.isArray(d.data) ? d.data : []);
      setAccounts(Array.isArray(a.data) ? a.data : []);
      setEntries(Array.isArray(e.data) ? e.data : []);
      setParties(Array.isArray(p.data) ? p.data : []);
      setOpened(true);
    } catch (err) {
      if (err instanceof SignedOut) { window.location.href = "/app/login"; return; }
      setError("load");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const doc = useCallback((folder: string, name: string) => docs.find((x) => x.profileId === folder && x.name === name), [docs]);
  const profiles: Profile[] = useMemo(() => parseProfiles(doc("_user", "profiles.json")?.body) ?? [{ id: "personal", packId: "salaried" }], [doc]);
  const ids = profiles.map((p) => p.id);
  const fallback: Profile = { id: "personal", packId: "salaried" };
  const active: Profile = profiles.find((p) => p.id === activeId) ?? profiles.find(isBusiness) ?? profiles[0] ?? fallback;
  const multi = profiles.length > 1;
  // S97: every file below is read through lib/app/safe - one entry that is not a record no longer blanks the whole page.
  const accountMap = textMap(doc("_user", "account-profiles.json")?.body);
  const partyMap = textMap(doc("_user", "party-profiles.json")?.body);
  const folder = docFolder(active);
  /** A list in a file (the file itself, or one field of it), exactly as the file holds it. */
  const listOf = (name: string, key?: string): unknown => {
    const b = doc(folder, name)?.body;
    return key && b && typeof b === "object" && !Array.isArray(b) ? (b as Record<string, unknown>)[key] : b;
  };
  const tripsDoc = doc(folder, "trips.json");
  const billsDoc = doc(folder, "supply-bills.json");
  const vehicles = parseVehicles(listOf("vehicles.json"));
  const contracts = parseContracts(listOf("contracts.json"));
  // Someone taken off the staff list is kept in the file, so their khata never turns up among the customers.
  const everStaff = records(listOf("staff.json")).filter((x) => typeof x.id === "string");
  const terms = new Map(everStaff.map((x) => [text(x.id), readTerms(x)]));
  const staff: StaffRow[] = safeRows(everStaff.filter((x) => x.removed !== true), ["name", "phone", "role", "vehicleId", "salary", "cashId"]).map((x) => ({ ...x, ...(terms.get(x.id) ?? readTerms(null)) }));
  const extras = new Map(records(listOf("trips.json", "trips")).map((x) => [text(x.id), textMap(x.extra)]));
  const trips = safeRows(listOf("trips.json", "trips"), ["number", "date", "vehicleId", "customerId", "customerName", "from", "to", "place", "material", "quantity", "unit", "rate", "freight", "status", "rst", "challan", "driverId", "khalasiId", "endDate", "vehicle", "deal"]).map((x) => ({ ...x, hired: x.vehicleId ? "" : x.vehicle, extra: extras.get(x.id) ?? {} }));
  const bills = billsOf(listOf("supply-bills.json", "bills"));

  // S117: a driver's pocket is an account that knows whose it is, also after he has left the list.
  const pockets = new Map(everStaff.flatMap((x) => { const a = pocketOf({ name: text(x.name), cashId: text(x.cashId) }, accounts); return a ? [[a.id, text(x.id)] as const] : []; }));
  const myAccounts = accounts.filter((a) => a.isActive !== false && (!multi || accountInProfile(a.id, accountMap, active, ids))).map((a) => ({ ...a, driverId: pockets.get(a.id) }));
  const myEntries = entries.filter((e) => !multi || inProfile(e.tags ?? null, active));
  // S105: with more than one profile, each shows its own people and only what is open with them there.
  const partiesHere = !multi ? parties : parties.filter((p) => partyInProfile(p.id, partyMap, active, ids, partyUse(p, entries, active))).map((p) => ({ ...p, netPaise: netInProfile(p, active) }));
  const myParties = partiesHere.filter((p) => p.partyType !== "supplier");
  const business = businessOf(doc(folder, "business.json")?.body);
  const tabs = withGodowns(tabsFor(active.packId), hasGodowns(doc(folder, "godowns.json")?.body));
  const folderDocs = useMemo(() => docs.filter((x) => x.profileId === folder), [docs, folder]);
  // A tab the open profile does not have (switching from Transport to Personal on Trips) shows Overview.
  const shown: Tab = tabs.includes(tab) ? tab : "Overview";
  const workDoc = doc(folder, "client-work.json");

  async function logout() {
    await fetch("/api/app/logout", { method: "POST" });
    window.location.href = "/app/login";
  }

  const today = localToday();
  const staffIds = new Set(everStaff.map((p) => String(p.id)));
  const partial = entries.length >= ENTRY_LIMIT;
  const ownName = isBusiness(active) ? business.tradeName || business.legalName || profileName(active) : text(business.tradeName) || profileName(active);

  /**
   * A person added here belongs to the open profile, as in the app. A name the account already has is that
   * person: asking the server again would change what they are (a supplier would become a customer).
   */
  async function addPerson(name: string, phone: string, kindOf: PartyKind = "customer"): Promise<string | null> {
    try {
      const clean = name.replace(/\s+/g, " ").trim().slice(0, 80);
      const known = parties.find((p) => p.name.trim().toLowerCase() === clean.toLowerCase());
      const res = known ? null : await api<Party>("merchant-khata/parties", { method: "POST", body: { name: clean, partyType: kindOf, phone: phone || undefined } });
      if (res && (res.status >= 300 || !res.data?.id)) return null;
      const id = known?.id ?? res?.data.id ?? "";
      if (multi && ((isBusiness(active) && !isLegacy(active)) || (!known && !partyMap[id])) && partyMap[id] !== active.id && !(known && partiesHere.some((p) => p.id === id))) {
        await saveDoc("_user", "party-profiles.json", { ...partyMap, [id]: active.id }, doc("_user", "party-profiles.json")?.rev ?? 0, partyMap);
      }
      return id;
    } catch (err) { if (err instanceof SignedOut) { window.location.href = "/app/login"; return null; } throw err; }
  }
  async function sendEntry(event: EntryEvent): Promise<boolean> {
    try {
      const res = await api<{ results?: Array<{ status?: string }> }>("sync/push", { method: "POST", body: { deviceId: "aqvik-web", items: [{ isDeleted: false, event }] } });
      return res.status < 300 && !(res.data?.results ?? []).some((r) => r.status === "rejected");
    } catch (err) { if (err instanceof SignedOut) { window.location.href = "/app/login"; return false; } throw err; }
  }

  if (!opened) {
    return error ? (
      <div className="mx-auto grid min-h-dvh max-w-md place-content-center gap-4 px-6 text-center">
        <p role="alert">{word(lang, "loadFail")}</p>
        <button onClick={() => void load()} className="min-h-11 rounded-xl bg-primary px-5 font-medium text-black">{word(lang, "refresh")}</button>
        <button onClick={() => void logout()} className="min-h-11 text-sm text-muted">{word(lang, "signOut")}</button>
      </div>
    ) : <Opening label={word(lang, "loading")} />;
  }

  const openTab = (t: Tab, customer = "", make = false) => { setMaking(make ? t : ""); go({ tab: t, billFor: customer }); };
  const open = (k: DetailKind, id: string) => go({ tab: shown, kind: k, id });
  const openPerson = (id: string) => open("person", id);
  // Back to where the person came from; opened straight from a link, back to the page it belongs to.
  const goBack = () => { if (depth.current > 0) window.history.back(); else go({ tab: shown }); };
  const truck = (id: string) => vehicles.find((v) => v.id === id)?.number ?? id;
  const nameOf = (id: string) => partiesHere.find((p) => p.id === id)?.name ?? "";
  const look: Look = {
    open, vehicle: truck, person: nameOf, trip: (id) => trips.find((t) => t.id === id)?.number ?? "", account: (id) => accounts.find((a) => a.id === id)?.name ?? "",
    photoCount: (id) => photosOf(doc(folder, "photos.json")?.body, ownerOf("txn", id)).length, photos: (id) => <Photos owner={ownerOf("txn", id)} />, edit: (e) => <EditButton e={e} />,
    // Removed the way the phone removes one: marked gone, the server puts the balance right, and the phone drops it on its next sync.
    remove: async (e) => {
      // S125: diesel or a tyre from a customer is two entries of one thing: they go together. A truck owner's payment taken away is owed again.
      const pair = gaveId(tagsOf(e.tags)); const hired = hireTrip(tagsOf(e.tags)); const now = new Date().toISOString();
      const ok = await push((pair ? entries.filter((x) => gaveId(tagsOf(x.tags)) === pair) : [e]).map((x) => removeItem(x, now)));
      if (ok && hired) await writeFile("trips.json", (f) => withRecord(f, "trips", hired, (r) => ({ ...r, hire: hireAfter((r.hire ?? {}) as Hire, -Math.round(Number(e.amount) || 0)) })));
      if (ok) void load();
      return ok;
    },
  };
  /** Changes one of the profile's files; false when it was refused. */
  async function writeFile(name: string, change: (file: unknown) => unknown): Promise<boolean> {
    try {
      const file = doc(folder, name);
      const ok = await saveFresh(folder, name, file?.body, file?.rev ?? 0, (f) => ({ next: change(f), result: true }));
      return ok === true;
    } catch (err) { if (err instanceof SignedOut) { window.location.href = "/app/login"; return false; } throw err; }
  }
  async function changeFile(name: string, change: (file: unknown) => unknown): Promise<boolean> { const ok = await writeFile(name, change); if (ok) void load(); return ok; }
  /** Entries as the phone sends them: new ones, corrections and removals together. */
  async function push(items: PushItem[]): Promise<boolean> {
    if (items.length === 0) return true;
    try {
      const res = await api<{ results?: Array<{ status?: string }> }>("sync/push", { method: "POST", body: { deviceId: "aqvik-web", items } });
      return res.status < 300 && !(res.data?.results ?? []).some((x) => x.status === "rejected");
    } catch (err) { if (err instanceof SignedOut) { window.location.href = "/app/login"; return false; } throw err; }
  }
  /** For what must exist once: walks the ids until one is taken, or the entry is found to be there already. */
  const addOnce: Work["addOnce"] = async (p, day, idOf, isThere) => {
    const now = new Date().toISOString();
    try {
      for (let n = 0; n < 6; n += 1) {
        const id = await idOf(n);
        const res = await api<{ results?: Array<{ status?: string }> }>("sync/push", { method: "POST", body: { deviceId: "aqvik-web", items: [newItem(p, { profile: active, id, at: timeOf(day, today, now), now })] } });
        const status = res.data?.results?.[0]?.status;
        if (res.status >= 300 || status === "rejected") return false;
        if (status !== "replayed") return true;
        // Seen before: either it is there (the phone added it first), or it was deleted since and the next id is due.
        const fresh = await api<Entry[]>("financial-events", { query: { limit: String(ENTRY_LIMIT) } });
        if (fresh.status >= 300 || !Array.isArray(fresh.data)) return false;
        if (fresh.data.some((e) => e.id === id || isThere(e as WEntry))) return true;
      }
      return false;
    } catch (err) { if (err instanceof SignedOut) { window.location.href = "/app/login"; return false; } throw err; }
  };
  /** S113: a kind of spending in the person's own words, kept in the account so the phone has it too. */
  async function addCategory(typed: string, packId: PackId, kind: Flow): Promise<string | null> {
    const made = newCategory(typed, packId, kind, Math.random().toString(36).slice(2, 8));
    if (!made) return null;
    if (made.existing) return made.id;
    try {
      const res = await api<{ id?: string }>("categories", { method: "POST", body: { id: made.id, name: made.name, kind, icon: "tag", color: kind === "income" ? "#22C55E" : "#EF4444" } });
      if (res.status === 409) {
        // Made on the phone since this page was opened.
        const all = await api<Array<{ id: string; name: string; kind: string }>>("categories"); learnCategories(all.data);
        return (Array.isArray(all.data) ? all.data : []).find((x) => x.kind === kind && x.name.toLowerCase() === made.name.toLowerCase())?.id ?? null;
      }
      if (res.status >= 300) return null;
      addOwnCategory({ id: made.id, name: made.name, kind }); return made.id;
    } catch (err) { if (err instanceof SignedOut) { window.location.href = "/app/login"; return null; } throw err; }
  }
  /** S118: the picture goes up first and is written in the index only when it is there. */
  const photoApi: Work["photos"] = {
    read: readPhoto,
    add: async (owner, files, label) => {
      const say = (en: string, hn: string, hi: string) => (lang === "en" ? en : lang === "hn" ? hn : hi);
      let room = MAX_PHOTOS - photosOf(doc(folder, "photos.json")?.body, owner).length;
      for (const f of files) {
        if (room <= 0) return say(`At most ${MAX_PHOTOS} photos can be kept here.`, `Yahan zyada se zyada ${MAX_PHOTOS} photo rakh sakte ho.`, `यहाँ ज़्यादा से ज़्यादा ${MAX_PHOTOS} फ़ोटो रख सकते हैं।`);
        const base64 = await shrink(f);
        if (!base64) return say("This picture cannot be read here. Use a JPG or PNG photo.", "Ye photo yahan nahi khulti. JPG ya PNG photo lagao.", "यह फ़ोटो यहाँ नहीं खुलती। JPG या PNG फ़ोटो लगाएँ।");
        const id = recordId(); const file = photoFile(owner, id);
        const res = await api<{ message?: string }>(`profile-photos/${file}`, { method: "PUT", body: { base64 } });
        if (res.status >= 300) return res.status === 413 ? say("The space for photos is full. Delete old ones first.", "Photo ki jagah bhar gayi. Pehle purani hatao.", "फ़ोटो की जगह भर गई। पहले पुरानी हटाएँ।") : say("The photo could not be saved. Try again.", "Photo save nahi hui. Phir se karo.", "फ़ोटो सेव नहीं हुई। फिर से करें।");
        seen.set(file, `data:image/jpeg;base64,${base64}`);
        if (!(await writeFile("photos.json", (x) => withPhoto(x, owner, { id, file, addedAt: new Date().toISOString(), ...(label ? { label } : {}) })))) return say("The photo could not be saved. Try again.", "Photo save nahi hui. Phir se karo.", "फ़ोटो सेव नहीं हुई। फिर से करें।");
        room -= 1;
      }
      return null;
    },
    remove: async (owner, file) => {
      if (!(await writeFile("photos.json", (x) => withoutPhoto(x, owner, file)))) return false;
      seen.delete(file); await api(`profile-photos/${encodeURIComponent(file)}`, { method: "DELETE" }).catch(() => null);
      return true;
    },
  };
  /** S117: a driver's pocket. Opened once: the id is kept with him, and the account carries his name. */
  async function pocket(staffId: string): Promise<string | null> {
    const known = pocketIds.current[staffId] ?? myAccounts.find((a) => a.driverId === staffId)?.id;
    if (known) return known;
    const who = staff.find((x) => x.id === staffId);
    if (!who) return null;
    try {
      const res = await api<{ id?: string }>("accounts", { method: "POST", body: { name: pocketName(who.name), type: "cash", openingBalance: 0 } });
      const id = res.status < 300 ? res.data?.id : undefined;
      if (!id) return null;
      pocketIds.current[staffId] = id;
      if (multi) await saveDoc("_user", "account-profiles.json", { ...accountMap, [id]: active.id }, doc("_user", "account-profiles.json")?.rev ?? 0, accountMap);
      await writeFile("staff.json", (f) => (Array.isArray(f) ? f : []).map((x) => ((x as { id?: unknown } | null)?.id === staffId ? { ...(x as object), cashId: id } : x)));
      return id;
    } catch (err) { if (err instanceof SignedOut) { window.location.href = "/app/login"; return null; } throw err; }
  }
  /** S115: a customer's whole account, for their page, their statement and their bills. */
  const bookOf = (id: string) => accountInput({ customerId: id, duePaise: partiesHere.find((p) => p.id === id)?.netPaise ?? 0, entries: myEntries, bills, trips, account: (a) => accounts.find((x) => x.id === a)?.name ?? "", truck });
  const billPaper = (b: Bill & { id?: string; customerId?: string }) => billHtml(b, business, b.id && b.customerId ? billAccount(bookOf(b.customerId), b.id, today) : null, { phone: parties.find((p) => p.id === b.customerId)?.phone, vehicle: truck });
  const work: Work = {
    call: callApi,
    addOnce, addCategory, pocket, book: bookOf, photos: photoApi, tripBook, business: { name: ownName, address: business.address ?? "", phone: business.phone ?? "" },
    lang, profile: active, today, accounts: myAccounts, people: partiesHere, staff, staffIds, vehicles, entries: myEntries, partial, businessName: ownName,
    file: (name) => doc(folder, name)?.body, change: writeFile, push, addParty: addPerson, write: setWriting, reload: () => void load(), open, print: openPrint,
    add: async (p, day = today) => {
      // The same thing sent again after a lost answer carries the same id, so it is one entry and not two.
      const key = JSON.stringify([active.id, p, day]); const id = (sending.current[key] ??= crypto.randomUUID()); const now = new Date().toISOString();
      const ok = await push([newItem(p, { profile: active, id, at: timeOf(day, today, now), now })]);
      delete sending.current[key];
      return ok;
    },
  };
  const accountApi: AccountApi = { save: async (id, d) => {
    try {
      const res = await api<{ id?: string }>(id ? `accounts/${id}` : "accounts", { method: id ? "PATCH" : "POST", body: { name: d.name, ...(d.bank !== undefined ? { institutionName: d.bank } : {}), ...(id ? {} : { type: d.type, openingBalance: d.openingPaise }) } });
      if (res.status >= 300) return false;
      if (!id && multi && res.data?.id) await saveDoc("_user", "account-profiles.json", { ...accountMap, [res.data.id]: active.id }, doc("_user", "account-profiles.json")?.rev ?? 0, accountMap);
      return true;
    } catch (err) { if (err instanceof SignedOut) { window.location.href = "/app/login"; return false; } throw err; }
  } };
  async function saveParty(id: string, d: { name: string; phone: string; partyType: string }): Promise<string | null> {
    try {
      const res = await api<{ message?: string }>(`merchant-khata/parties/${id}`, { method: "PATCH", body: d });
      return res.status < 300 ? null : res.status === 409 ? word(lang, "pSame") : word(lang, "failed");
    } catch (err) { if (err instanceof SignedOut) { window.location.href = "/app/login"; return null; } throw err; }
  }
  async function addBusiness(packId: PackId, name: string, details: Business = {}): Promise<string | null> {
    try {
      const file = doc("_user", "profiles.json"); let made = "";
      const start = file?.body ?? { profiles, activeId: active.id };
      const ok = await saveFresh("_user", "profiles.json", start, file?.rev ?? 0, (f) => { const x = withBusiness(f, packId, name); made = x.result; return { next: x.next, result: true }; });
      if (!ok) return word(lang, "failed");
      const given = Object.fromEntries(Object.entries({ ...details, tradeName: name }).map(([k, v]) => [k, String(v ?? "").trim()]).filter(([, v]) => v));
      if (Object.keys(given).length > 0) {
        // A business taken away earlier and added again still has its bill numbers: only what was typed now is laid over them.
        const home = docFolder({ id: made, packId }); const was = doc(home, "business.json");
        await saveDoc(home, "business.json", { ...((was?.body ?? {}) as Record<string, unknown>), ...given }, was?.rev ?? 0, was?.body ?? {});
      }
      await load(); go({ business: made });
      return null;
    } catch (err) { if (err instanceof SignedOut) { window.location.href = "/app/login"; return null; } throw err; }
  }
  /** The buttons of one supply bill. */
  const billActions = (b: SafeBill) => (b.status === "cancelled" ? null : <BillActions bill={b} onEdit={() => go({ tab: "Bills", kind: "bill", id: b.id })} />);
  const saveVehicle = (d: VehicleDraft, editing: string | null) => changeFile("vehicles.json", (f) => withVehicle(f, d, editing).next);
  const person = (id: string) => nameOf(id) || staff.find((x) => x.id === id)?.name || "";
  let tripBookMade: { sheets: TripSheet[]; paid: Paid[]; dues: DueLeft[] } | null = null;
  function tripBook() {
    if (tripBookMade) return tripBookMade;
    const rows = tripEntries(myEntries, (id) => accounts.find((a) => a.id === id)?.name ?? "", lang); const raw = new Map(fileList(tripsDoc?.body, "trips").map((x) => [(x as { id?: string } | null)?.id ?? "", x]));
    tripBookMade = { sheets: tripSheets(trips.map((t) => tripFacts(t, raw.get(t.id), truck, person)), rows, today), ...settleDues(rows, Object.fromEntries(trips.map((t) => [t.number, t.id]))) };
    return tripBookMade;
  }
  const saveTripStatus = (id: string, status: "open" | "closed", endDate = "") => changeFile("trips.json", (f) => ({ ...((f as object) ?? {}), trips: fileList(f, "trips").map((t) => ((t as { id?: unknown } | null)?.id === id ? { ...(t as object), status, endDate: status === "closed" ? endDate : "" } : t)) }));

  /** S118: what the owner owes his own people: pay of the months gone by, and money of theirs spent on the road. */
  const allMarks = parseMarks(doc(folder, "attendance.json")?.body); const oldest = partial ? myEntries.reduce((d, e) => (e.occurredAt < d ? e.occurredAt : d), "9999").slice(0, 10) : "";
  const salaryDue = isBusiness(active) ? staff.filter((x) => x.since > oldest).map((x) => ({ x, paise: dueOf(x, allMarks, myEntries, today).duePaise })).filter((d) => d.paise > 0) : [];
  const owed = (isBusiness(active) ? staff : []).map((x) => ({ id: x.id, name: x.name, phone: x.phone, partyType: "staff", netPaise: -((salaryDue.find((d) => d.x.id === x.id)?.paise ?? 0) + Math.max(0, -Math.round(Number(myAccounts.find((a) => a.driverId === x.id)?.currentBalance) || 0))) })).filter((x) => x.netPaise < 0);
  /** Who runs a truck: the drivers and helpers whose truck it is. */
  const crewFor = (id: string) => staff.filter((x) => x.vehicleId === id).map((x) => ({ id: x.id, name: x.name }));

  /** On the milk round, by the khata their milk goes on. */
  const milkPerson = (id: string) => fileList(doc(folder, "dairy-members.json")?.body, "members").some((m) => { const x = m as { partyId?: unknown; khataId?: unknown } | null; return x?.khataId === id || x?.partyId === id; });
  /** The record named in the address, or null: then the page itself is shown. */
  function detail() {
    if (!kind || !openId) return null;
    if (kind === "bill") { const b = bills.find((x) => x.id === openId && x.status !== "cancelled"); return b ? <EditBill trips={trips} taken={new Set(bills.filter((x) => x.id !== b.id && x.status !== "cancelled").flatMap((x) => x.lines.map((l) => l.tripId ?? "")).filter(Boolean))} key={openId} bill={b} raw={fileList(billsDoc?.body, "bills").find((x) => (x as { id?: unknown } | null)?.id === b.id)} vehicles={vehicles} onBack={goBack} /> : null; }
    const key = `${active.id}-${kind}-${openId}`;
    const w = (k: WordKey) => word(lang, k);
    const one = <T extends { id: string }>(list: readonly T[]) => list.find((x) => x.id === openId);
    if (kind === "person") {
      const person = one(partiesHere); const member = staff.find((x) => x.id === openId);
      return person ? (
        <PersonPage key={key} lang={lang} person={person} entries={myEntries} trips={trips.filter((t) => t.customerId === person.id || t.driverId === person.id)} bills={bills.filter((b) => b.customerId === person.id)}
          business={business} businessName={ownName} partial={partial} onBack={goBack} onEntry={setWriting}
          onBill={tabs.includes("Bills") && person.partyType !== "supplier" && !staffIds.has(person.id) ? () => openTab("Bills", person.id) : null} onPrint={openPrint} billPage={billPaper}
          account={member || person.partyType === "supplier" || !isBusiness(active) ? (tabs.includes("Milk") && !member && milkPerson(person.id) ? <MilkAccount person={person} /> : null) : tabs.includes("Milk") && milkPerson(person.id) ? <MilkAccount person={person} /> : <CustomerAccount person={person} business={business} bills={bills} trips={trips} onBill={tabs.includes("Bills") ? () => openTab("Bills", person.id) : null} />} facts={member ? <StaffFacts staff={member} /> : null} edit={staffIds.has(person.id) ? null : <><OldBalance person={person} /><EditPerson person={person} onSave={saveParty} /></>} billActions={billActions} staff={member ? <>{tabs.includes("Vehicles") && (member.role !== "other" || myAccounts.some((a) => a.driverId === member.id)) ? <><DriverOwn driver={member} /><PocketPanel driver={member} /></> : null}<StaffActions staff={member} /></> : tabs.includes("Vehicles") && person.partyType !== "supplier" && !staffIds.has(person.id) && vehicles.length > 0 ? <MonthlyPanel customer={person} vehicles={vehicles} /> : null} isStaff={member !== undefined} />
      ) : null;
    }
    if (kind === "vehicle") { const v = one(vehicles); return v ? <VehiclePage key={key} lang={lang} vehicle={v} crew={crewFor(v.id)} entries={myEntries} trips={trips} today={today} onBack={goBack} onEntry={setWriting} onSave={saveVehicle} monthlyTags={(() => { const c = runningFor(contracts, v.id); return c ? contractTags(c) : []; })()}><MonthlyPanel vehicleId={v.id} vehicles={vehicles} /></VehiclePage> : null; }
    if (kind === "trip") {
      const t = one(trips);
      return t ? <TripPage key={key} lang={lang} trip={t} raw={fileList(tripsDoc?.body, "trips").find((x) => (x as { id?: unknown } | null)?.id === t.id)} entries={myEntries} vehicle={t.vehicleId ? truck(t.vehicleId) : ""} driver={person(t.driverId)} khalasi={person(t.khalasiId)} onEntry={setWriting} onBack={goBack} staffMember={staff.find((x) => x.id === t.driverId) ?? null} onStatus={(status, end) => saveTripStatus(t.id, status, end)} actions={<TripActions vehicles={vehicles} onPrint={() => openPrint(tripHtml({ ...t, customer: t.customerName, vehicle: t.vehicleId ? truck(t.vehicleId) : "", driver: nameOf(t.driverId) || staff.find((x) => x.id === t.driverId)?.name || "", freightPaise: rupeesToPaise(t.freight) ?? 0 }, business))} trip={t} raw={fileList(tripsDoc?.body, "trips").find((x) => (x as { id?: unknown } | null)?.id === t.id)} billed={bills.some((b) => b.status !== "cancelled" && b.lines.some((l) => (l as { tripId?: string }).tripId === t.id))} onGone={() => go({ tab: "Trips" })} />} /> : null;
    }
    if (kind === "account") {
      const a = one(myAccounts);
      const rs = (v: number) => `${v < 0 ? "-" : ""}${formatRupees(Math.abs(v))}`;
      return a ? <AccountPage key={key} lang={lang} account={a} entries={myEntries} onBack={goBack} actions={<TransferButton from={a.id} />} onPrint={() => {
        const b = accountRows(a, myEntries);
        openPrint(bookHtml({ title: a.name, business: ownName, address: business.address, period: dayWord(lang, today), head: [w("date"), w("detail"), w("in"), w("out"), w("balance")], right: [2, 3, 4], print: w("print"),
          rows: [{ cells: ["", w("opening"), "", "", rs(b.opening)] }, ...b.rows.map((x) => ({ cells: [dayWord(lang, dayOf(x.entry.occurredAt)), [typeWord(lang, x.entry.type), nameOf(x.entry.borrowLendId ?? ""), x.entry.note].filter(Boolean).join(" · "), x.change > 0 ? formatRupees(x.change) : "", x.change < 0 ? formatRupees(-x.change) : "", rs(x.after)] })), { cells: ["", w("balance"), "", "", rs(b.closing)], bold: true }] }));
      }} /> : null;
    }
    const label = (title: string, sub: string, tag: string, facts: Array<[WordKey, React.ReactNode]>, actions: React.ReactNode = null) => <LabelPage key={key} lang={lang} title={title} sub={sub} tag={tag} entries={myEntries} facts={facts} onBack={goBack}>{actions}</LabelPage>;
    if (kind === "crop") { const c = one(parseCrops(doc(folder, "crops.json")?.body)); const full = allCrops(doc(folder, "crops.json")?.body).find((x) => x.id === openId); return c ? label(c.name, cropLine(c), `crop:${c.id}`, [], full ? <CropActions crop={full} /> : null) : null; }
    if (kind === "booking") {
      const b = one(parseBookings(doc(folder, "bookings.json")?.body).bookings);
      if (!b) return null;
      const m = bookingMoney(b, myEntries); const full = allBookings(doc(folder, "bookings.json")?.body).bookings.find((x) => x.id === b.id);
      return label(b.name, [b.number, b.title, bookingDates(b), bookingStatus(b)].filter(Boolean).join(" · "), `bkg:${b.id}`, [["phone", b.phone], ["total", formatRupees(m.totalPaise)], ["dueAfter", formatRupees(Math.max(0, m.balancePaise))]], full ? <BookingActions booking={full} /> : null);
    }
    if (kind === "site") { const x = one(allSites(doc(folder, "sites.json")?.body)); return x ? label(x.name, x.clientName, `site:${x.id}`, [["customer", x.clientName ? <Open kind="person" id={x.clientId}>{x.clientName}</Open> : ""], ["date", x.startDate ? dayWord(lang, x.startDate) : ""]], <SiteActions site={x} />) : null; }
    const j = one(readJobsFile(doc(folder, "jobs.json")?.body).items);
    return j ? label(j.title, [j.number, j.customerName].filter(Boolean).join(" · "), `job:${j.id}`, [["customer", j.customerName ? <Open kind="person" id={j.customerId}>{j.customerName}</Open> : ""], ["phone", j.phone], ["date", dayWord(lang, j.date)], ["note", j.details]]) : null;
  }
  const record = detail();
  const source: EntrySource = { lang, profile: active, accounts: myAccounts, parties: partiesHere.filter((p) => !staffIds.has(p.id)), today,
    vehicles: isBusiness(active) && tabs.includes("Vehicles") ? vehicles : [], staff: isBusiness(active) ? staff : [], costTags: (id) => { const c = runningFor(contracts, id); return c ? contractTags(c) : [`veh:${id}`]; },
    pocket, attach: (id, files) => photoApi.add(ownerOf("txn", id), files), send: sendEntry, addPerson, addCategory, onDone: () => void load() };
  const title = tabWord(lang, shown, { business: isBusiness(active), packId: active.packId });

  return (
    <WorkContext.Provider value={work}><LookContext.Provider value={look}>
    <Shell lang={lang} setLang={setLang} profiles={profiles} active={active} onProfile={(id) => go({ business: id })} tabs={tabs} shown={shown} onTab={(t) => openTab(t)}
      onNew={() => setWriting({ kind: "income" })} onRefresh={() => void load()} refreshing={loading} onSignOut={() => void logout()} onAddBusiness={() => setAddingBusiness(true)}>
      {opened && !doc("_user", "profiles.json") ? <Panel title={lang === "en" ? "What work do you do?" : lang === "hn" ? "Aap kya kaam karte ho?" : "आप क्या काम करते हैं?"} className="mb-5"><p className="mb-3 text-sm text-muted">{lang === "en" ? "Choose it once and the right pages open. For home accounts only, just carry on." : lang === "hn" ? "Ek baar chuno, phir usi kaam ke page khulenge. Sirf ghar ka hisaab rakhna hai to aise hi chalao." : "एक बार चुनें, फिर उसी काम के पेज खुलेंगे। सिर्फ़ घर का हिसाब रखना है तो ऐसे ही चलाएँ।"}</p><AddBusiness taken={[]} onSave={addBusiness} onDone={() => undefined} /></Panel> : null}
      {addingBusiness ? <Sheet title={word(lang, "addBusiness")} onClose={() => setAddingBusiness(false)}><AddBusiness taken={profiles.map((p) => p.packId)} onSave={addBusiness} onDone={() => setAddingBusiness(false)} /></Sheet> : null}
      {writing ? <EntryDialog key={`${active.id}-${writing.kind}-${writing.partyId ?? ""}-${writing.about ?? ""}`} source={source} start={writing} onClose={() => setWriting(null)} /> : null}
      <div className="grid gap-5 [&>*]:min-w-0">
      {error ? <p role="alert" className="rounded-xl border border-red-400/40 px-4 py-3 text-sm text-red-300">{word(lang, "loadFail")}</p> : null}

      {record ? record : <>
      {shown === "Overview" ? (<>{tabs.includes("Trips") ? <DriverNotices /> : null}
        {isBusiness(active) ? <SpeakEntry key={`say-${active.id}`} /> : null}
        <HomePage key={active.id} owed={owed} lang={lang} profile={active} today={today} entries={myEntries} parties={partiesHere} staffIds={staffIds} accounts={myAccounts}
          file={(name) => doc(folder, name)?.body} partial={partial} businessName={ownName} source={source} tabs={tabs} onTab={(t) => openTab(t)} onMake={(t) => openTab(t, "", true)} onEntry={setWriting} onPerson={openPerson} onAccount={(id) => open("account", id)} setup={isBusiness(active) ? <Setup key={active.id} profileId={active.id} steps={[
            { k: "business", done: Boolean(business.legalName || business.tradeName || business.address || business.phone), go: () => openTab("Business") }, { k: "account", done: myAccounts.some((a) => !a.driverId), go: () => openTab("Accounts") },
            ...(tabs.includes("Vehicles") ? [{ k: "vehicle" as const, done: vehicles.length > 0, go: () => openTab("Vehicles") }] : []), { k: "people", done: partiesHere.some((p) => !staffIds.has(p.id)), go: () => openTab("Customers") }]} /> : null} />
      </>) : shown === "Entries" ? (
        <EntriesPage key={active.id} lang={lang} title={title} entries={myEntries} parties={parties} partial={partial} onNew={() => setWriting({ kind: "income" })} />
      ) : shown === "Customers" ? (
        <PeoplePage key={active.id} owed={owed} lang={lang} title={title} profile={active} parties={partiesHere.filter((p) => !staffIds.has(p.id))} businessName={ownName} onEntry={setWriting} onPerson={openPerson} form={<PersonForm key={parties.length} onDone={() => undefined} />} />
      ) : shown === "Vehicles" ? (
        <VehiclesPage key={active.id} crew={crewFor} lang={lang} title={title} vehicles={vehicles} entries={myEntries} trips={trips} today={today} onOpen={(id) => open("vehicle", id)} onSave={saveVehicle} monthly={(id) => ({ who: runningFor(contracts, id)?.customerName ?? "", left: contracts.filter((x) => x.vehicleId === id).reduce((n, x) => n + dueRentsOf(x, billedMonths(contractRows(myEntries), x.id), today).filter((d) => hasAllSince(work, `${d.month}-01`)).length, 0) })} />
      ) : shown === "Accounts" ? <AccountsPage key={active.id} title={title} api={accountApi} />
        : shown === "Milk" ? <MilkPage key={active.id} title={title} /> : shown === "Herd" ? <HerdPage key={active.id} title={title} /> : shown === "Fees" ? <FeesPage key={active.id} title={title} /> : shown === "Crops" ? <CropsPage key={active.id} title={title} />
        : shown === "Bookings" ? <BookingsPage key={active.id} title={title} /> : shown === "Pattis" ? <PattisPage key={active.id} title={title} /> : shown === "Sites" ? <SitesPage key={active.id} title={title} />
        : shown === "Purchases" ? <PurchasesPage key={active.id} title={title} /> : shown === "Stock" ? <StockPage key={active.id} title={title} /> : shown === "Report" ? null : <Heading title={title} />}

      {shown === "Trips" ? (
        <div className="grid gap-6">
        <SpeakEntry key={`say-${active.id}`} />
        <NewForm key={`new-${active.id}`} label={word(lang, "newTrip")} start={making === "Trips" || trips.length === 0}><Panel title={word(lang, "newTrip")}><TripForm key={active.id} trip={null} vehicles={vehicles} onDone={() => undefined} /></Panel></NewForm>
        <OwnersDue />
        <TripsBoard key={active.id} trips={trips} vehicles={vehicles} />
        </div>
      ) : null}

      {shown === "Bills" ? (
        <div className="grid gap-6">
        <NewForm key={`new-${active.id}-${billFor}`} label={word(lang, "makeBill")} start={making === "Bills" || billFor !== "" || bills.length === 0}>
        <AddBill key={`${active.id}-${billFor}`} lang={lang} start={billFor} profile={active} customers={myParties.filter((p) => !staffIds.has(p.id))} file={billsDoc?.body} rev={billsDoc?.rev ?? 0} folder={folder} onDone={load}
          trips={trips} vehicles={vehicles} addPerson={addPerson} onPrint={(b) => openPrint(billPaper(b))} />
        </NewForm>
        <Panel title={`${word(lang, "supplyBills")} (${bills.length})`}>
          {bills.length === 0 ? <p className="py-3 text-sm text-muted">{word(lang, "noBills")}</p> : <ul>
            {bills.slice().reverse().map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-3 border-t border-hairline py-2.5 text-sm first:border-0">
                <button type="button" disabled={!partiesHere.some((p) => p.id === b.customerId)} onClick={() => openPerson(b.customerId ?? "")} className="min-h-11 min-w-0 flex-1 basis-40 text-left enabled:hover:underline"><span className="block truncate">{b.customerName}</span><span className="block text-xs text-muted">{[b.number, dayWord(lang, b.date ?? ""), b.status === "cancelled" ? word(lang, "cancelled") : ""].filter(Boolean).join(" · ")}</span></button>
                <span className={`shrink-0 tabular-nums ${b.status === "cancelled" ? "text-muted line-through" : ""}`}>{formatRupees(billTotalPaise(b))}</span>
                <button type="button" onClick={() => openPrint(billPaper(b))} className="min-h-10 shrink-0 rounded-lg border border-hairline-strong px-3 text-xs hover:bg-white/5">{word(lang, "print")}</button>
                {billActions(b)}
              </li>
            ))}
          </ul>}
        </Panel>
        </div>
      ) : null}

      {shown === "Client work" ? (
        <ClientWork profile={active} folder={folder} file={workDoc?.body} rev={workDoc?.rev ?? 0} clients={myParties} accounts={myAccounts} onDone={load} />
      ) : null}

      {shown === "Job cards" ? (
        <JobCards profile={active} folder={folder} file={doc(folder, "jobs.json")?.body} rev={doc(folder, "jobs.json")?.rev ?? 0} customers={myParties} accounts={myAccounts} onDone={load} />
      ) : null}


      {shown === "Godowns" ? <Godowns file={doc(folder, "godowns.json")?.body} products={doc(folder, "products.json")?.body} /> : null}







      {shown === "Attendance" ? (
        <div className="grid gap-6 [&>*]:min-w-0">
          <StaffPanel />
          <PfEsiCard staff={staff} marksFile={doc(folder, "attendance.json")?.body}
            settingsFile={doc(folder, PF_ESI_FILE)?.body} businessName={business.tradeName || business.legalName || profileName(active)} />
        </div>
      ) : null}

      {shown === "Report" ? (
        <ReportsPage key={active.id} lang={lang} title={title} business={isBusiness(active)} businessName={ownName} address={business.address} entries={myEntries} accounts={myAccounts} parties={[...partiesHere.filter((p) => !staffIds.has(p.id)), ...owed.map((o) => ({ ...o, name: `${o.name} (${word(lang, "salaryWord")})` }))]}
          today={today} partial={partial} person={nameOf} onPrint={openPrint}
          standing={<Standing p={position({
          accounts: myAccounts.map((a) => ({ type: a.type ?? "bank", balancePaise: Math.round(Number(a.currentBalance) || 0) })),
          // Staff are khata parties too, but an advance to a driver is not a customer's udhaar: the app leaves them out, so this does.
          customerBalances: myParties.filter((p) => !staff.some((s) => s.id === p.id)).map((p) => p.netPaise ?? 0),
          supplierDues: partiesHere.filter((p) => p.partyType === "supplier").map((p) => -(p.netPaise ?? 0)),
          salaryDues: salaryDue.map((d) => d.paise),
          stockPaise: stockValue(doc(folder, "products.json")?.body),
          file: parsePosition(doc(folder, "position.json")?.body),
        })} />}
          gst={<Gstr3bCard key={folder} folder={folder} files={folderDocs} purchasesFile={doc(folder, "purchases.json")?.body}
          gstin={business.gstin ?? ""} businessName={business.tradeName || business.legalName || profileName(active)} />} />
      ) : null}

      {shown === "Calculators" ? <CalculatorsPage packId={active.packId} />
        : null}

      {shown === "Business" ? (
        <BusinessForm key={folder} current={business} onSave={async (form) => {
          // Only the edited fields change: every other field (invoice numbers) stays as the phone has it.
          try { return Boolean(await saveDoc(folder, "business.json", { ...(business as Record<string, unknown>), ...form }, doc(folder, "business.json")?.rev ?? 0, business)); }
          catch (err) { if (err instanceof SignedOut) { window.location.href = "/app/login"; return false; } throw err; }
        }} />
      ) : null}
      </>}
      </div>
    </Shell>
    </LookContext.Provider></WorkContext.Provider>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border border-hairline bg-surface p-5"><p className="text-sm text-muted">{label}</p><p className="mt-1 text-2xl font-semibold">{value}</p></div>;
}

// S97: whatever is inside a card scrolls sideways INSIDE the card when it is wider than the screen (a table with a
// long customer name on a phone); before, it pushed the whole page sideways. The title wraps instead of running off.
function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="min-w-0 rounded-2xl border border-hairline bg-surface p-5"><h2 className="mb-3 text-lg font-medium [overflow-wrap:anywhere]">{title}</h2><div className="overflow-x-auto">{children}</div></section>;
}

// S97: "min-w-0 max-w-full" - a dropdown is as wide as its longest choice, so one long account or customer name made
// the dropdown, the form around it and then the whole page wider than a phone. A field now never outgrows its place.
const input = "min-w-0 max-w-full rounded-xl border border-hairline-strong bg-background px-3 py-2 text-foreground outline-none focus:border-primary";

/** Pictures already read in this visit, so a list opened twice does not fetch them twice. */
const seen = new Map<string, string>();
async function readPhoto(file: string): Promise<string | null> {
  const known = seen.get(file); if (known) return known;
  const res = await api<{ mime?: string; base64?: string }>(`profile-photos/${encodeURIComponent(file)}`);
  if (res.status !== 200 || !res.data?.base64 || !/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(res.data.mime ?? "")) return null;
  const url = `data:${res.data.mime};base64,${res.data.base64}`; seen.set(file, url); return url;
}

const fileSeq = (file: unknown) => {
  const n = Number((file as { nextSeq?: unknown } | null)?.nextSeq);
  return Number.isFinite(n) && n > 0 ? n : 1;
};
const fileList = (file: unknown, key: string): unknown[] => {
  const v = (file as Record<string, unknown> | null)?.[key];
  return Array.isArray(v) ? v : [];
};

/** Opens a page to print or save as PDF. */
function openPrint(html: string) {
  const w = window.open("", "_blank");
  if (w) { w.document.open(); w.document.write(html); w.document.close(); }
}

const UNITS = ["ton", "kg", "quintal", "cft", "brass", "nos", "trip", "litre"];
/** S110: a card for each load with its names written out, in the page's language; a new customer can be added here. */
function AddBill({ lang, start, profile, customers, file, rev, folder, onDone, trips, vehicles, addPerson, onPrint }: {
  lang: Lang; start: string; profile: Profile; customers: Party[]; file: unknown; rev: number; folder: string; onDone: () => void; trips: TripRecord[]; vehicles: Array<{ id: string; number?: string }>;
  addPerson: EntrySource["addPerson"]; onPrint: (b: Bill) => void;
}) {
  const w = (k: WordKey) => word(lang, k);
  const today = localToday();
  const emptyLine: BillLineInput = { date: today, rst: "", vehicle: "", place: "", material: "", quantity: "", unit: "ton", rate: "" };
  const [customerId, setCustomerId] = useState(customers.some((c) => c.id === start) ? start : "");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [date, setDate] = useState(today);
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<BillLineInput[]>([emptyLine]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [made, setMade] = useState<Bill | null>(null);
  // The person's own lines while they are being typed, by load; a load taken away or brought in starts from what is on it.
  const [own, setOwn] = useState<Record<number, OwnRow[]>>({});
  const [busy, setBusy] = useState(false);
  const total = lines.reduce((s, l) => s + amountOf(l), 0);
  // S115: money taken with the bill, so the bill and the advance are one hisaab from the start.
  const wk = useWork(); const say = useSay(); const ownAccounts = wk.accounts.filter((a) => !a.driverId); const [gave, setGave] = useState<Record<string, string>>(() => ({ what: "money", account: ownAccounts.length === 1 ? ownAccounts[0]?.id ?? "" : "" })); const got = gave.amount ?? "";
  const gotPaise = got.trim() === "" ? 0 : rupeesToPaise(got) ?? -1;
  // S125: trips on this bill that are on his udhaar already are inside what he owes: they are shown once, with the bill.
  const onKhata = tripsOnKhata(khataRows(wk.entries), customerId);
  const before = (customers.find((c) => c.id === customerId)?.netPaise ?? 0) - lines.reduce((s, l) => s + (l.tripId ? onKhata.get(l.tripId) ?? 0 : 0), 0);
  const setLine = (i: number, patch: Partial<BillLineInput>) => { setMsg(null); setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l))); };
  const onBill = new Set([...lines.map((l) => l.tripId ?? ""), ...fileList(file, "bills").filter((b) => (b as { status?: string } | null)?.status === "issued").flatMap((b) => ((b as { lines?: Array<{ tripId?: string }> }).lines ?? []).map((l) => l?.tripId ?? ""))].filter(Boolean));

  async function save() {
    const known = customers.find((c) => c.id === customerId);
    const isNew = customerId === "new" && name.trim().length >= 2;
    if (!known && !isNew) { setMsg({ ok: false, text: w("chooseCustomer") }); return; }
    if (total <= 0) { setMsg({ ok: false, text: w("pLine") }); return; }
    if (gotPaise < 0) { setMsg({ ok: false, text: w("pAmount") }); return; }
    if (gotPaise > 0) { const wrong = gaveItems(gave, { w: wk, t: say, customerId: "-", name: "", day: date }); if (typeof wrong === "string") { setMsg({ ok: false, text: wrong }); return; } }
    if (lines.some((l) => l.hire && !l.tripId && !(rupeesToPaise(l.hire.amount) ?? 0))) { setMsg({ ok: false, text: say("Write the truck owner's hire, or remove it from that load.", "Gaadi maalik ka kiraya likho, ya us load se hata do.", "गाड़ी मालिक का किराया लिखें, या उस लोड से हटा दें।") }); return; }
    setBusy(true); setMsg(null); setMade(null);
    try {
      let id = known?.id ?? "";
      const customerName = known?.name ?? name.trim();
      if (!id) {
        const added = await addPerson(customerName, phone.trim());
        if (!added) { setMsg({ ok: false, text: w("failed") }); return; }
        id = added;
      }
      // S125: a load carried by somebody else's truck gets its own trip, so what its owner is owed is kept with it.
      let all = lines; let list: TripRecord[] = trips;
      if (lines.some((l) => l.hire && !l.tripId)) {
        all = lines.map((l) => (l.hire && !l.tripId && amountOf(l) > 0 ? { ...l, tripId: recordId() } : l));
        const fresh = all.filter((l, i) => l.tripId && !lines[i]?.tripId); let made: Array<Record<string, unknown>> = [];
        const kept = await wk.change("trips.json", (f) => {
          const next = fileSeq(f);
          made = fresh.map((l, i) => buildTrip({ date: l.date || date, endDate: l.date || date, vehicleId: "", customerId: id, customerName, from: "Supply", to: l.place.trim() || customerName, material: l.material, quantity: l.quantity, unit: l.unit, rate: l.rate, freight: String(amountOf(l) / 100), freightMode: "later", accountId: "", rst: l.rst, challan: l.challan ?? "", driverId: "", advance: "", extra: l.extra, hired: true, deal: "hire", hireVehicle: l.vehicle, hireOwner: l.hire?.owner, hireAmount: l.hire?.amount }, next + i, profile, l.tripId).trip);
          return { ...((f as object) ?? {}), nextSeq: next + fresh.length, trips: [...fileList(f, "trips"), ...made] };
        });
        if (!kept) { setMsg({ ok: false, text: w("failed") }); return; }
        setLines(all); list = [...trips, ...(made as unknown as TripRecord[])];
      }
      const dues = tripDues(all, onKhata, list, id);
      const saved = await saveFresh(folder, "supply-bills.json", file, rev, (f) => {
        const built = buildBill({ date, customerId: id, customerName, notes, lines: dues.lines }, fileSeq(f), profile);
        return { next: { ...((f as object) ?? {}), nextSeq: fileSeq(f) + 1, bills: [...fileList(f, "bills"), built.bill] }, result: built };
      });
      if (!saved) { setMsg({ ok: false, text: w("failed") }); return; }
      const now = new Date().toISOString(); const write = (p: PlannedEntry, day: string) => newItem(p, { profile, id: crypto.randomUUID(), at: timeOf(day, wk.today, now), now });
      const gift = gotPaise > 0 ? gaveItems(gave, { w: wk, t: say, customerId: id, name: customerName, day: wk.today, about: `Payment with ${saved.bill.number}` }) : [];
      const ok = await wk.push([...dues.plans.map((d) => write(d.plan, d.day)), ...(saved.entry ? [write(saved.entry, wk.today)] : []), ...(typeof gift === "string" ? [] : gift)]).catch(() => false);
      setGave((g) => ({ what: "money", account: g.account ?? "" }));
      setLines([emptyLine]); setOwn({}); setNotes(""); setName(""); setPhone(""); setCustomerId("");
      setMade(saved.bill);
      setMsg({ ok, text: `${saved.bill.number}: ${w(ok ? "billSaved" : "billHalf")}` });
      onDone();
    } catch (err) { if (err instanceof SignedOut) window.location.href = "/app/login"; else setMsg({ ok: false, text: w("offline") }); }
    finally { setBusy(false); }
  }
  const label = "grid min-w-0 gap-1.5 text-sm text-muted";
  return (
    <Panel title={w("makeBill")}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>{w("customer")}
          <select value={customerId} onChange={(e) => { setCustomerId(e.target.value); setMsg(null); if (lines.some((l) => l.tripId)) { setLines([emptyLine]); setOwn({}); } }} className={field}>
            <option value="">{w("chooseCustomer")}</option><option value="new">{w("newCustomer")}</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></label>
        <label className={label}>{w("billDate")}<input type="date" value={date} required onChange={(e) => { if (e.target.value) setDate(e.target.value); }} className={field} /></label>
        {customerId === "new" ? <>
          <label className={label}>{w("person")}<input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className={field} /></label>
          <label className={label}>{w("phone")}<input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" maxLength={15} className={field} /></label>
        </> : null}
      </div>
      {customerId && customerId !== "new" ? <TripPicker key={customerId} customerId={customerId} trips={trips} taken={onBill} vehicles={vehicles} onBring={(more) => { setOwn({}); setMsg(null); setLines([...lines.filter((l) => amountOf(l) > 0 || l.tripId), ...more].sort((a, b) => a.date.localeCompare(b.date))); }} /> : null}
      <p className="mt-3 text-sm text-muted">{w("noHint")}</p>
      <div className="mt-4 grid gap-3">
        {lines.map((l, i) => (
          <fieldset key={i} className="min-w-0 rounded-xl border border-hairline-strong p-3">
            <div className="mb-2 flex min-h-8 items-center justify-between gap-3 text-sm"><span className="text-muted">{w("load")} {i + 1}</span>
              <span className="flex items-center gap-3"><b className="font-medium tabular-nums">{formatRupees(amountOf(l))}</b>{lines.length > 1 ? <button type="button" onClick={() => { setLines(lines.filter((_, j) => j !== i)); setOwn({}); }} className="min-h-9 text-xs text-muted hover:text-foreground">{w("removeLoad")}</button> : null}</span></div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <label className={label}>{w("date")}<input type="date" value={l.date} onChange={(e) => setLine(i, { date: e.target.value })} className={field} /></label>
              <label className={label}>{w("truckNo")}<input value={l.vehicle} list="aqvik-trucks" onChange={(e) => setLine(i, { vehicle: e.target.value })} maxLength={20} className={field} /></label>
              <label className={label}>{w("rst")}<input value={l.rst} onChange={(e) => setLine(i, { rst: e.target.value })} maxLength={20} className={field} /></label>
              <label className={label}>{w("challanNo")}<input value={l.challan ?? ""} onChange={(e) => setLine(i, { challan: e.target.value })} maxLength={20} className={field} /></label>
              <label className={label}>{w("place")}<input value={l.place} onChange={(e) => setLine(i, { place: e.target.value })} maxLength={40} className={field} /></label>
              <label className={label}>{w("material")}<input value={l.material} onChange={(e) => setLine(i, { material: e.target.value })} maxLength={40} className={field} /></label>
              <label className={label}>{w("qty")}<input value={l.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} inputMode="decimal" className={field} /></label>
              <label className={label}>{w("unit")}<select value={l.unit} onChange={(e) => setLine(i, { unit: e.target.value })} className={field}>{[...new Set([...UNITS, l.unit])].map((u) => <option key={u}>{u}</option>)}</select></label>
              <label className={label}>{w("rate")}<input value={l.rate} onChange={(e) => setLine(i, { rate: e.target.value })} inputMode="decimal" className={field} /></label>
              <LoadAmount key={l.tripId ?? i} line={l} onChange={(keptPaise) => setLine(i, { keptPaise })} />
            </div>
            <div className="mt-3"><OwnLines lang={lang} rows={own[i] ?? toRows(l.extra)} onRows={(x) => { setOwn({ ...own, [i]: x }); setLine(i, { extra: fromRows(x) }); }} /></div>
            <LoadHire line={l} mine={vehicles} onChange={(hire) => setLine(i, { hire })} />
          </fieldset>
        ))}
        <datalist id="aqvik-trucks">{vehicles.map((v) => (v.number ? <option key={v.id} value={v.number} /> : null))}</datalist>
      </div>
      <button type="button" onClick={() => { const last = lines[lines.length - 1] ?? emptyLine; setLines([...lines, { ...emptyLine, date: last.date, place: last.place, material: last.material, unit: last.unit, rate: last.rate }]); }} className="mt-3 min-h-11 rounded-xl border border-hairline-strong px-4 text-sm hover:bg-white/5">{w("addLoad")}</button>
      <input value={notes} onChange={(e) => setNotes(e.target.value)} aria-label={w("note")} placeholder={w("note")} maxLength={300} className={`${field} mt-3`} />
      <GaveInline v={gave} onChange={(v) => { setGave(v); setMsg(null); }} />
      {customerId && total > 0 && (before !== 0 || gotPaise > 0) ? (
        <dl className="mt-4 grid max-w-md gap-1.5 text-sm [&>div]:flex [&>div]:justify-between [&>div]:gap-3 [&_dt]:text-muted [&_dd]:tabular-nums">
          {before !== 0 ? <div><dt>{w("before")}{before < 0 ? ` (${w("advanceWith")})` : ""}</dt><dd>{before < 0 ? "− " : ""}{formatRupees(Math.abs(before))}</dd></div> : null}
          <div><dt>{w("thisBill")}</dt><dd>+ {formatRupees(total)}</dd></div>
          {gotPaise > 0 ? <div><dt>{w("gotAll")}</dt><dd>− {formatRupees(gotPaise)}</dd></div> : null}
          <div className="border-t border-hairline pt-1.5 font-medium"><dt className="!text-foreground">{w(before + total - Math.max(0, gotPaise) < 0 ? "advanceWith" : "afterAll")}</dt><dd>{formatRupees(Math.abs(before + total - Math.max(0, gotPaise)))}</dd></div>
        </dl>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
        <p className="text-sm text-muted">{w("total")} <b className="ml-1 text-2xl font-semibold tabular-nums text-foreground">{formatRupees(total)}</b></p>
        <button type="button" disabled={busy} onClick={() => void save()} className="min-h-12 rounded-xl bg-primary px-6 font-medium text-black hover:bg-primary-soft disabled:opacity-60">{busy ? w("saving") : w("saveBill")}</button>
      </div>
      {msg ? <div className="mt-3 flex flex-wrap items-center gap-3"><p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-emerald-400" : "text-red-400"}`}>{msg.text}</p>
        {made ? <button type="button" onClick={() => onPrint(made)} className="min-h-10 rounded-lg border border-hairline-strong px-3 text-sm hover:bg-white/5">{w("print")}</button> : null}</div> : null}
    </Panel>
  );
}

const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/* ---- S51: a freelancer's client work, the same file and rules as the app ---- */
function ClientWork({ profile, folder, file, rev, clients, accounts, onDone }: {
  profile: Profile; folder: string; file: unknown; rev: number; clients: Party[]; accounts: Account[]; onDone: () => void;
}) {
  const today = localToday();
  const items = readWorkFile(file).items;
  const summary = workSummary(items, today);
  const byClient = clientTotals(items).filter((c) => c.clientName !== "");
  const [draft, setDraft] = useState<WorkDraft>({ date: today, clientId: "", clientName: "", title: "", amount: "", tdsRate: 0, dueDate: "" });
  const [paying, setPaying] = useState<WorkItem | null>(null);
  const [received, setReceived] = useState("");
  const [paidOn, setPaidOn] = useState(today);
  const [accountId, setAccountId] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const PROBLEM = { title: "Write what the work was.", amount: "Enter the fee in rupees.", tds: "TDS must be between 0 and 30%.", due: "The due date must be on or after the billing date." };
  const PAID = { received: "Enter the amount that reached your account.", tooMuch: "That is more than the fee billed.", account: "Choose the account the money came into." };

  async function add() {
    const problem = workProblem(draft);
    if (problem) { setMsg(PROBLEM[problem]); return; }
    setBusy(true); setMsg(null);
    try {
      const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      const now = new Date().toISOString();
      const saved = await saveFresh(folder, "client-work.json", file, rev, (f) => withNewWork(f, draft, id, now));
      if (saved) { setDraft({ ...draft, title: "", amount: "", dueDate: "" }); setMsg(`Saved as ${saved.number}. It reaches the phone on its next sync.`); onDone(); }
      else setMsg("Could not save.");
    } catch (err) { if (err instanceof SignedOut) window.location.href = "/app/login"; else setMsg("No connection."); }
    finally { setBusy(false); }
  }

  async function markPaid() {
    if (!paying) return;
    const problem = paidProblem(paying, received, accountId);
    if (problem) { setMsg(PAID[problem]); return; }
    const paise = toPaise(received) ?? 0;
    setBusy(true); setMsg(null);
    try {
      const plan = planPaidIncome(paying, paise, accountId);
      // The money first: the job only says "paid" once the entry is in.
      const res = await api("financial-events", { method: "POST", body: {
        type: "income", amount: paise, accountId, note: plan.note,
        occurredAt: new Date(`${paidOn}T12:00:00`).toISOString(), tags: [...(tagsFor(profile) ?? []), ...plan.tags],
      } });
      if (res.status >= 300) { setMsg("Could not save the payment."); return; }
      const now = new Date().toISOString();
      const saved = await saveFresh(folder, "client-work.json", file, rev, (f) => ({ next: withWorkPaid(f, paying.id, paise, paidOn, now) ?? f, result: true }));
      setMsg(saved ? "Payment saved." : "The money is saved, but the job could not be marked paid. Refresh and mark it again.");
      setPaying(null); onDone();
    } catch (err) { if (err instanceof SignedOut) window.location.href = "/app/login"; else setMsg("No connection."); }
    finally { setBusy(false); }
  }

  return (
    <div className="grid gap-6 [&>*]:min-w-0">
      <Card title={`Tax year ${taxYearLabel(summary.taxYear)}`}>
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Still to come" value={formatRupees(summary.pendingPaise)} />
          <Stat label="Reached your accounts" value={formatRupees(summary.receivedPaise)} />
          <Stat label="TDS cut by clients" value={formatRupees(summary.tdsPaise)} />
        </div>
        <p className="mt-3 text-sm">Total receipts (before TDS): <b>{formatRupees(summary.grossPaise)}</b> · Income at 50% (presumptive): <b>{formatRupees(summary.presumptivePaise)}</b></p>
        <p className="mt-1 text-xs text-muted">Professionals can show 50% of receipts as income on the return. Check with your CA if it suits you. TDS cut is claimed back against your tax.</p>
        {summary.limit !== "ok" ? <p className="mt-2 text-sm text-amber-400">{summary.limit === "over" ? "Receipts are above 75 lakh: the 50% scheme no longer applies. Talk to your CA." : "Receipts are near or above 50 lakh: the 50% scheme needs at most 5% of receipts in cash (then up to 75 lakh)."}</p> : null}
      </Card>

      {paying ? (
        <Card title={`Money received: ${paying.title}`}>
          <div className="grid gap-3 sm:grid-cols-3">
            <input value={received} onChange={(e) => setReceived(e.target.value)} inputMode="decimal" placeholder="Amount received (₹)" className={input} />
            <input type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} className={input} />
            <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className={input}>
              <option value="">Received in...</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <p className="mt-2 text-xs text-muted">Expected after TDS: {formatRupees(expectedReceipt(paying))}</p>
          <div className="mt-3 flex gap-2">
            <button disabled={busy} onClick={() => void markPaid()} className="rounded-xl bg-primary px-4 py-2 font-medium text-black disabled:opacity-60">Save payment</button>
            <button onClick={() => setPaying(null)} className="rounded-xl border border-hairline px-4 py-2">Cancel</button>
          </div>
        </Card>
      ) : null}

      <Card title="Add work">
        <div className="grid gap-3 sm:grid-cols-2">
          <select value={draft.clientId} onChange={(e) => { const c = clients.find((x) => x.id === e.target.value); setDraft({ ...draft, clientId: c?.id ?? "", clientName: c?.name ?? "" }); }} className={input}>
            <option value="">Client: type a name</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          {draft.clientId === "" ? <input value={draft.clientName} onChange={(e) => setDraft({ ...draft, clientName: e.target.value })} placeholder="Client name (optional)" maxLength={60} className={input} /> : <span />}
          <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="What work (logo, website...)" maxLength={80} className={input} />
          <input value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: e.target.value })} placeholder="Fee (₹)" inputMode="decimal" className={input} />
          <label className="grid gap-1 text-xs text-muted">Billed on<input type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} className={input} /></label>
          <label className="grid gap-1 text-xs text-muted">Payment due (optional)<input type="date" value={draft.dueDate} onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })} className={input} /></label>
          <select value={draft.tdsRate} onChange={(e) => setDraft({ ...draft, tdsRate: Number(e.target.value) })} className={input}>
            {TDS_RATES.map((r) => <option key={r} value={r}>{r === 0 ? "No TDS" : `Client cuts ${r}% TDS`}</option>)}
          </select>
        </div>
        <p className="mt-2 text-xs text-muted">Professional or technical fees: usually 10%. Contract work: 1% or 2%. No money is added until you mark it paid.</p>
        <button disabled={busy} onClick={() => void add()} className="mt-3 rounded-xl bg-primary px-4 py-2 font-medium text-black disabled:opacity-60">Save work</button>
        {msg ? <p className="mt-2 text-sm text-muted">{msg}</p> : null}
      </Card>

      {byClient.length > 1 ? (
        <Card title="By client">
          <table className="w-full text-sm"><tbody>
            {byClient.map((c) => <tr key={`${c.clientId}|${c.clientName}`} className="border-t border-hairline"><td className="py-2">{c.clientName}</td><td className="text-muted">{c.jobs === 1 ? "1 job" : `${c.jobs} jobs`}</td>
              <td className="text-right">{c.pendingPaise > 0 ? <span className="text-amber-400">{formatRupees(c.pendingPaise)} pending</span> : formatRupees(c.billedPaise)}</td></tr>)}
          </tbody></table>
        </Card>
      ) : null}

      <Card title={`Jobs (${items.length})`}>
        {items.length === 0 ? <p className="text-sm text-muted">No client work yet. Jobs added in the app appear after the phone syncs.</p> : (
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead className="text-left text-muted"><tr><th className="py-2 pr-3">Job</th><th className="pr-3">Client</th><th className="pr-3">Billed</th><th className="pr-3">Status</th><th /></tr></thead>
            <tbody>
              {orderWork(items).map((w) => {
                const overdue = w.status === "pending" && w.dueDate !== "" && w.dueDate < today;
                return (
                  <tr key={w.id} className="border-t border-hairline">
                    <td className="py-2 pr-3">{w.number} {w.title}</td><td className="pr-3">{w.clientName}</td><td className="pr-3">{formatRupees(billedPaise(w))}</td>
                    <td className={`pr-3 ${w.status === "paid" ? "text-emerald-400" : overdue ? "text-red-400" : "text-amber-400"}`}>
                      {w.status === "paid" ? `Paid ${w.paidOn ?? ""}${w.tdsPaise ? ` · TDS ${formatRupees(w.tdsPaise)}` : ""}` : overdue ? `Overdue (${w.dueDate})` : w.dueDate ? `Due ${w.dueDate}` : "Pending"}
                    </td>
                    <td className="text-right">{w.status === "pending" ? <button className="text-primary" onClick={() => { setPaying(w); setReceived(String(expectedReceipt(w) / 100)); setPaidOn(today); }}>Mark paid</button> : null}</td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        )}
      </Card>
    </div>
  );
}

/* ---- S51: the open profile's month and the last six, printable ---- */

/* ---- S61: job cards (service and workshop profiles), the same "jobs.json" the app keeps ---- */

function JobCards({ profile, folder, file, rev, customers, accounts, onDone }: {
  profile: Profile; folder: string; file: unknown; rev: number; customers: Party[]; accounts: Account[]; onDone: () => void;
}) {
  const today = localToday();
  const jobs = orderJobs(readJobsFile(file).items, today);
  const counts = jobCounts(jobs, today);
  const book = tagsFor(profile) ?? ["book:shop"];
  const blank: JobDraft = { date: today, customerId: "", customerName: "", phone: "", title: "", details: "", dueDate: "", estimate: "", advance: "", accountId: "" };
  const [draft, setDraft] = useState<JobDraft>(blank);
  const [delivering, setDelivering] = useState<Job | null>(null);
  const [finalText, setFinalText] = useState("");
  const [mode, setMode] = useState<PayMode>("cash");
  const [accountId, setAccountId] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const PROBLEM = { title: "Write what the job is.", customer: "Choose or type the customer.", estimate: "Enter the estimate in rupees.", advance: "The advance cannot be more than the estimate.", due: "The promised date must be on or after today's date.", account: "Choose the account the advance went into." };
  const DELIVER = { final: "Enter the final bill (not less than the advance).", account: "Choose the account the money came into.", customer: "Udhaar needs a saved customer." };
  const label: Record<string, string> = { received: "In work", ready: "Ready", delivered: "Delivered", cancelled: "Cancelled" };

  async function post(ev: JobEvent): Promise<string | null> {
    const res = await api<{ id?: string }>("financial-events", { method: "POST", body: { ...ev, occurredAt: new Date().toISOString() } });
    return res.status < 300 ? (res.data?.id ?? "") : null;
  }

  async function add() {
    const problem = jobProblem(draft);
    if (problem) { setMsg(PROBLEM[problem]); return; }
    setBusy(true); setMsg(null);
    try {
      const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      const now = new Date().toISOString();
      const saved = await saveFresh(folder, "jobs.json", file, rev, (f) => withNewJob(f, draft, id, now));
      if (!saved) { setMsg("Could not save."); return; }
      const adv = planAdvance(saved, draft.accountId, book);
      if (adv) {
        const eventId = await post(adv);
        if (eventId === null) { setMsg(`${saved.number} saved, but the advance could not be added. Add it as an entry.`); onDone(); return; }
        // Remember the advance's entry on the job, as the app does (the file changed just now, so this saves on the server's copy).
        if (eventId) await saveFresh(folder, "jobs.json", file, rev, (f) => ({ next: withJobChange(f, saved.id, (j) => ({ ...j, eventIds: [...j.eventIds, eventId] }), new Date().toISOString()) ?? f, result: true }));
      }
      setDraft(blank); setMsg(`Saved as ${saved.number}. It reaches the phone on its next sync.`); onDone();
    } catch (err) { if (err instanceof SignedOut) window.location.href = "/app/login"; else setMsg("No connection."); }
    finally { setBusy(false); }
  }

  async function setStatus(job: Job, status: "ready" | "cancelled") {
    setBusy(true); setMsg(null);
    try {
      const now = new Date().toISOString();
      const ok = await saveFresh(folder, "jobs.json", file, rev, (f) => ({ next: withJobChange(f, job.id, (j) => ({ ...j, status, ...(status === "ready" ? { readyAt: now } : {}) }), now) ?? f, result: true }));
      setMsg(ok ? (status === "ready" ? `${job.number} is ready.` : `${job.number} cancelled.`) : "Could not save."); onDone();
    } catch (err) { if (err instanceof SignedOut) window.location.href = "/app/login"; else setMsg("No connection."); }
    finally { setBusy(false); }
  }

  async function deliver() {
    if (!delivering) return;
    const problem = deliverProblem(delivering, finalText, mode, accountId);
    if (problem) { setMsg(DELIVER[problem]); return; }
    const finalPaise = toPaise(finalText) ?? 0;
    setBusy(true); setMsg(null);
    try {
      // The money first: the job only says "delivered" once the balance is in the books.
      const ev = planDelivery(delivering, finalPaise, mode, accountId, book);
      const eventId = ev ? await post(ev) : "";
      if (eventId === null) { setMsg("Could not save the payment."); return; }
      const now = new Date().toISOString();
      const ok = await saveFresh(folder, "jobs.json", file, rev, (f) => ({ next: withJobChange(f, delivering.id, (j) => ({ ...j, status: "delivered", finalPaise, deliveredAt: now, eventIds: eventId ? [...j.eventIds, eventId] : j.eventIds }), now) ?? f, result: true }));
      setMsg(ok ? `${delivering.number} delivered.` : "The money is saved, but the job could not be marked delivered. Refresh and mark it again.");
      setDelivering(null); onDone();
    } catch (err) { if (err instanceof SignedOut) window.location.href = "/app/login"; else setMsg("No connection."); }
    finally { setBusy(false); }
  }

  return (
    <div className="grid gap-6 [&>*]:min-w-0">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="In work" value={String(counts.open)} />
        <Stat label="Ready to hand over" value={String(counts.ready)} />
        <Stat label="Late" value={String(counts.late)} />
      </div>

      {delivering ? (
        <Card title={`Hand over ${delivering.number}: ${delivering.title}`}>
          <div className="grid gap-3 sm:grid-cols-3">
            <input value={finalText} onChange={(e) => setFinalText(e.target.value)} inputMode="decimal" placeholder="Final bill (₹)" className={input} />
            <select value={mode} onChange={(e) => setMode(e.target.value as PayMode)} className={input}>
              <option value="cash">Paid in cash</option><option value="upi">Paid by UPI</option><option value="udhaar">On udhaar</option>
            </select>
            {mode !== "udhaar" ? (
              <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className={input}>
                <option value="">Received in...</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            ) : <span />}
          </div>
          <p className="mt-2 text-xs text-muted">Advance taken: {formatRupees(delivering.advancePaise)}. Still to pay: {formatRupees(balanceOf(toPaise(finalText) ?? 0, delivering.advancePaise))}</p>
          <div className="mt-3 flex gap-2">
            <button disabled={busy} onClick={() => void deliver()} className="rounded-xl bg-primary px-4 py-2 font-medium text-black disabled:opacity-60">Hand over</button>
            <button onClick={() => setDelivering(null)} className="rounded-xl border border-hairline px-4 py-2">Cancel</button>
          </div>
        </Card>
      ) : null}

      <Card title={`Jobs (${jobs.length})`}>
        {jobs.length === 0 ? <p className="text-sm text-muted">No jobs yet. Add the first one below.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted"><tr><th className="py-2">Job</th><th>Customer</th><th>What</th><th>Due</th><th>Status</th><th /></tr></thead>
              <tbody>
                {jobs.slice(0, 200).map((j) => (
                  <tr key={j.id} className="border-t border-hairline">
                    <td className="py-2"><Open kind="job" id={j.id}>{j.number}</Open></td><td>{j.customerId ? <Open kind="person" id={j.customerId}>{j.customerName}</Open> : j.customerName}</td><td className="max-w-[24ch] truncate">{j.title}</td>
                    <td className={isLate(j, today) ? "text-red-400" : ""}>{j.dueDate}</td><td>{label[j.status]}</td>
                    <td className="whitespace-nowrap py-1 text-right">
                      {j.status === "received" ? <button disabled={busy} onClick={() => void setStatus(j, "ready")} className="text-primary">Mark ready</button> : null}
                      {j.status === "received" || j.status === "ready" ? <button disabled={busy} onClick={() => { setDelivering(j); setFinalText(j.estimate); }} className="ml-3 text-primary">Hand over</button> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Take in a job">
        <div className="grid gap-3 sm:grid-cols-2">
          <select value={draft.customerId} onChange={(e) => { const c = customers.find((x) => x.id === e.target.value); setDraft({ ...draft, customerId: c?.id ?? "", customerName: c?.name ?? "", phone: c?.phone ?? "" }); }} className={input}>
            <option value="">Customer: type a name</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          {draft.customerId === "" ? <input value={draft.customerName} onChange={(e) => setDraft({ ...draft, customerName: e.target.value })} placeholder="Customer name" maxLength={60} className={input} /> : <span />}
          <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="What job (2 shirts silai, phone screen...)" maxLength={80} className={input} />
          <input value={draft.details} onChange={(e) => setDraft({ ...draft, details: e.target.value })} placeholder="Details (size, problem, colour)" maxLength={200} className={input} />
          <input value={draft.estimate} onChange={(e) => setDraft({ ...draft, estimate: e.target.value })} placeholder="Estimate (₹)" inputMode="decimal" className={input} />
          <label className="grid gap-1 text-xs text-muted">Promised for (optional)<input type="date" value={draft.dueDate} onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })} className={input} /></label>
          <input value={draft.advance} onChange={(e) => setDraft({ ...draft, advance: e.target.value })} placeholder="Advance taken (₹, optional)" inputMode="decimal" className={input} />
          <select value={draft.accountId} onChange={(e) => setDraft({ ...draft, accountId: e.target.value })} className={input}>
            <option value="">Advance went into...</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
        <button disabled={busy} onClick={() => void add()} className="mt-3 rounded-xl bg-primary px-4 py-2 font-medium text-black disabled:opacity-60">Save job</button>
        {msg ? <p className="mt-2 text-sm text-muted">{msg}</p> : null}
      </Card>
    </div>
  );
}

/* ---- S61: purchases a shop entered in the app, read here ---- */

/* ---- S88: where the business stands, by the app's rule. The owner's own lists (vehicle, machine, loans) are added in the app. ---- */
function Standing({ p }: { p: Position }) {
  const side = (title: string, rows: Position["have"], total: number) => (
    <Card title={title}>
      {rows.length === 0 ? <p className="text-sm text-muted">Nothing here yet.</p> : (
        <table className="w-full text-sm"><tbody>
          {rows.map((r, i) => <tr key={`${r.label}-${i}`} className="border-t border-hairline"><td className="py-2">{r.label}</td><td className="text-right">{formatRupees(r.paise)}</td></tr>)}
          <tr className="border-t border-hairline font-semibold"><td className="py-2">Total</td><td className="text-right">{formatRupees(total)}</td></tr>
        </tbody></table>
      )}
    </Card>
  );
  return (
    <div className="mb-6 grid gap-6 [&>*]:min-w-0">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="I have" value={formatRupees(p.havePaise)} />
        <Stat label="I owe" value={formatRupees(p.owePaise)} />
        <Stat label="My own money in the business" value={`${p.ownPaise < 0 ? "-" : ""}${formatRupees(Math.abs(p.ownPaise))}`} />
      </div>
      <div className="grid gap-6 md:grid-cols-2 [&>*]:min-w-0">{side("I have", p.have, p.havePaise)}{side("I owe", p.owe, p.owePaise)}</div>
      <p className="text-xs text-muted">Made from what is written in AQVIK: accounts, udhaar, supplier dues and stock, plus the vehicle, machine or loans you add in the app. It is not an audited balance sheet.</p>
    </div>
  );
}

/* ---- S96: where the stock lies (shop and godowns), read from the app's files. Moving goods stays in the app. ---- */
function Godowns({ file, products }: { file: unknown; products: unknown }) {
  const v = godownView(file, products);
  const total = v.places.reduce((s, p) => s + p.valuePaise, 0);
  return (
    <div className="grid gap-6 [&>*]:min-w-0">
      <Card title="Where your stock is">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted"><tr><th className="py-2">Place</th><th className="text-right">Items</th><th className="text-right">Value at cost</th></tr></thead>
            <tbody>
              {v.places.map((p) => (
                <tr key={p.id} className="border-t border-hairline"><td className="py-2">{p.name}</td><td className="text-right">{p.items}</td><td className="text-right">{formatRupees(p.valuePaise)}</td></tr>
              ))}
              <tr className="border-t border-hairline font-medium"><td className="py-2">All places</td><td /><td className="text-right">{formatRupees(total)}</td></tr>
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted">An item without a cost price is counted but adds nothing to the value. The shop holds whatever the godowns do not.</p>
      </Card>
      {v.short > 0 ? (
        <p className="rounded-xl border border-amber-400/40 px-4 py-3 text-sm text-amber-300">
          {v.short} item{v.short === 1 ? "" : "s"}: the godowns hold more than the stock on record. Count {v.short === 1 ? "it" : "them"} and correct the stock or the godown in the app.
        </p>
      ) : null}
      <Card title={`Items (${v.items.length})`}>
        {v.items.length === 0 ? <p className="text-sm text-muted">No item has stock yet. Add stock in the AQVIK app, then move part of it to a godown.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted"><tr><th className="py-2">Item</th><th className="text-right">Stock</th><th className="text-right">In the shop</th><th>In godowns</th></tr></thead>
              <tbody>
                {v.items.slice(0, 400).map((i) => (
                  <tr key={i.id} className="border-t border-hairline align-top">
                    <td className="py-2">{i.name}</td>
                    <td className="whitespace-nowrap text-right">{qtyText(i.stockX1000)} {i.unit}</td>
                    <td className={`whitespace-nowrap text-right ${i.short ? "text-amber-300" : ""}`}>{qtyText(i.shopX1000)}</td>
                    <td className="pl-4">{i.held.length === 0 ? <span className="text-muted">-</span> : i.held.map((h) => `${h.name} ${qtyText(h.qtyX1000)}`).join(" · ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {v.items.length > 400 ? <p className="mt-2 text-xs text-muted">Showing the first 400 items. The app lists them all.</p> : null}
      </Card>
      {v.moves.length > 0 ? (
        <Card title="Latest moves">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted"><tr><th className="py-2">Date</th><th>Item</th><th className="text-right">Qty</th><th className="pl-4">From → to</th></tr></thead>
              <tbody>
                {v.moves.map((m) => (
                  <tr key={m.id} className="border-t border-hairline align-top">
                    <td className="whitespace-nowrap py-2">{m.date.slice(8, 10)}/{m.date.slice(5, 7)}</td><td>{m.productName}{m.note ? <span className="block text-xs text-muted">{m.note}</span> : null}</td>
                    <td className="text-right">{qtyText(m.qtyX1000)}</td><td className="pl-4">{m.from || "Removed godown"} → {m.to || "Removed godown"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}
    </div>
  );
}

/* ---- S96: the month's PF and ESI sheet, worked from the attendance exactly as the app works it. Who is covered is chosen in the app. ---- */
function PfEsiCard({ staff, marksFile, settingsFile, businessName }: {
  staff: Array<{ id: string; name: string; salary?: string }>; marksFile: unknown; settingsFile: unknown; businessName: string;
}) {
  const say = useSay();
  const today = localToday();
  const months = lastMonths(today, 12);
  const [month, setMonth] = useState(today.slice(0, 7));
  const settings = parseSettings(settingsFile);
  const marks = parseMarks(marksFile);
  const covered = staff.filter((s) => settings.staff[s.id]?.pf || settings.staff[s.id]?.esi);
  if (staff.length === 0) return null;
  if (covered.length === 0) {
    return (
      <Card title={say("PF and ESI", "PF aur ESI", "PF और ESI")}>
        <p className="text-sm text-muted">{say("No worker is under PF or ESI. If your business is covered, open Staff, then PF and ESI sheet in the AQVIK app and switch each covered worker on: the month's sheet then shows here too.", "Abhi kisi worker par PF ya ESI chalu nahi. Aapke business par lagta hai to AQVIK app mein Staff, phir PF / ESI sheet kholo aur us worker ko chalu karo. Mahine ki sheet yahan bhi dikhegi.", "अभी किसी कर्मचारी पर PF या ESI चालू नहीं। आपके व्यापार पर लगता है तो AQVIK ऐप में स्टाफ़, फिर PF / ESI शीट खोलें और उस कर्मचारी को चालू करें। महीने की शीट यहाँ भी दिखेगी।")}</p>
      </Card>
    );
  }
  // Every worker is on the sheet, covered or not, as in the app: what to hand over and what staff cost are for all of them.
  const sh = sheet(staff.map((s) => {
    const pay = monthPay(s.salary ?? "", marks[s.id], month, today);
    return { id: s.id, name: s.name, salaryPaise: pay.salaryPaise, earnedPaise: pay.payablePaise, paidDays: pay.paidDays };
  }), settings);
  const by = depositBy(month).split("-").reverse().join("/");
  const charges = sh.edliPaise + sh.adminPaise;

  function print() {
    const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
    const r = (p: number) => `<td style="text-align:right">${formatRupees(p)}</td>`;
    const rows = sh.rows.map((x) => `<tr><td>${esc(x.name)}</td>${r(x.earnedPaise)}${r(x.pfWagesPaise)}${r(x.pfEmployeePaise)}${r(x.pfEmployerPaise + x.epsPaise)}${r(x.esiEmployeePaise)}${r(x.esiEmployerPaise)}${r(x.netPaise)}</tr>`).join("");
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>PF and ESI sheet</title><style>body{font-family:Arial,sans-serif;margin:28px;color:#111}td,th{padding:6px;border-bottom:1px solid #eee;text-align:left;font-size:12px}table{width:100%;border-collapse:collapse}</style></head><body>
<h1 style="margin:0">PF and ESI sheet</h1><p style="color:#666">${esc(businessName)} · ${monthName(month)} · deposit by ${by}</p>
<table><tr><th>Name</th><th style="text-align:right">Earned</th><th style="text-align:right">PF wages</th><th style="text-align:right">PF cut</th><th style="text-align:right">PF your share</th><th style="text-align:right">ESI cut</th><th style="text-align:right">ESI your share</th><th style="text-align:right">Takes home</th></tr>${rows}</table>
<p>PF to deposit: <b>${formatRupees(sh.pfDepositPaise)}</b> (cut from staff ${formatRupees(sh.pfEmployeePaise)} + your share ${formatRupees(sh.pfEmployerPaise + sh.epsPaise)} + insurance and charges ${formatRupees(charges)})</p>
<p>ESI to deposit: <b>${formatRupees(sh.esiDepositPaise)}</b> (cut from staff ${formatRupees(sh.esiEmployeePaise)} + your share ${formatRupees(sh.esiEmployerPaise)})</p>
<p>To hand over to staff: <b>${formatRupees(sh.netPaise)}</b> · Staff cost you this month: <b>${formatRupees(sh.costPaise)}</b></p>
<p style="font-size:11px;color:#666">${esc(PF_NOTE)}</p>
<p style="margin-top:24px;font-size:10px;color:#6b7280">Made with <b style="color:#0b2a5b;letter-spacing:2px">AQVIK</b> · free money &amp; business app · aqvik.com</p>
</body></html>`;
    const w = window.open("", "_blank");
    if (w) { w.document.open(); w.document.write(html); w.document.close(); w.focus(); w.print(); }
  }

  return (
    <Card title="PF and ESI sheet">
      <label className="mb-3 grid max-w-xs gap-1 text-xs text-muted">Month
        <select value={month} onChange={(e) => setMonth(e.target.value)} className={input}>
          {months.slice().reverse().map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
        </select>
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label={`PF to deposit by ${by}`} value={formatRupees(sh.pfDepositPaise)} />
        <Stat label={`ESI to deposit by ${by}`} value={formatRupees(sh.esiDepositPaise)} />
        <Stat label="To hand over to staff" value={formatRupees(sh.netPaise)} />
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-muted"><tr><th className="py-2">Name</th><th className="text-right">Earned</th><th className="text-right">PF cut</th><th className="text-right">ESI cut</th><th className="text-right">Takes home</th></tr></thead>
          <tbody>
            {sh.rows.map((r) => (
              <tr key={r.id} className="border-t border-hairline align-top">
                <td className="py-2">{r.name}<span className="block text-xs text-muted">{[r.pf ? "PF" : "", r.esi ? "ESI" : ""].filter(Boolean).join(" + ") || "Not under PF or ESI"}
                  {r.earnedPaise === 0 ? " · no monthly salary set" : r.esiAbove ? ` · salary above ${formatRupees(r.esiCeilingPaise)}, so no ESI` : ""}</span></td>
                <td className="text-right">{formatRupees(r.earnedPaise)}</td><td className="text-right">{formatRupees(r.pfEmployeePaise)}</td>
                <td className="text-right">{formatRupees(r.esiEmployeePaise)}</td><td className="text-right">{formatRupees(r.netPaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-muted">PF: cut from staff {formatRupees(sh.pfEmployeePaise)} + your share {formatRupees(sh.pfEmployerPaise + sh.epsPaise)} + insurance and charges {formatRupees(charges)}.
        {" "}ESI: cut from staff {formatRupees(sh.esiEmployeePaise)} + your share {formatRupees(sh.esiEmployerPaise)}. Staff cost you this month: {formatRupees(sh.costPaise)}.</p>
      <p className="mt-2 text-xs text-muted">{PF_NOTE} PF is worked on {settings.basicPercent}% of the pay as basic, up to {formatRupees(settings.ceilingPaise)} a month; change either in the app.</p>
      <button onClick={print} className="mt-3 rounded-xl bg-primary px-4 py-2 font-medium text-black">Print / PDF</button>
    </Card>
  );
}
const PF_NOTE = "A working sheet from this month's attendance, not a return. PF usually applies from 20 workers and ESI from 10: confirm with your CA. Deposit on the EPFO and ESIC portals.";

/* ---- S96: GSTR-3B figures of a month, from the bills the app keeps for its reports and the purchases. Read only: the CA files the return. ---- */
const headRows = (h: Heads) => (
  <>
    <tr className="border-t border-hairline"><td className="py-1.5">IGST</td><td className="text-right">{formatRupees(h.igstPaise)}</td></tr>
    <tr className="border-t border-hairline"><td className="py-1.5">CGST</td><td className="text-right">{formatRupees(h.cgstPaise)}</td></tr>
    <tr className="border-t border-hairline"><td className="py-1.5">SGST / UTGST</td><td className="text-right">{formatRupees(h.sgstPaise)}</td></tr>
  </>
);
const G3_NOTE = "Made from the GST invoices, credit and debit notes and purchases written in AQVIK, to check against the portal. On the portal, tables 3.1 and 3.2 fill from GSTR-1 and cannot be typed over. Not included: reverse-charge purchases, imports, credit reversals, late fee and interest. Your CA files the return.";

function Gstr3bCard({ folder, files, purchasesFile, gstin, businessName }: { folder: string; files: Doc[]; purchasesFile: unknown; gstin: string; businessName: string }) {
  const today = localToday();
  const months = lastMonths(today, 12);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [opening, setOpening] = useState({ igst: "", cgst: "", sgst: "" });
  // A month's bills are read when the month is opened: the list of files comes without them (they can be large).
  const [bodies, setBodies] = useState<Record<string, unknown>>({});
  const [failed, setFailed] = useState(false);
  const own = checkGstin(gstin);
  const inMonth = useMemo(() => monthFiles(files, month), [files, month]);
  const keyOf = (f: Doc) => `${f.name}@${f.rev}`;

  useEffect(() => {
    const missing = inMonth.filter((f) => f.body == null && !(`${f.name}@${f.rev}` in bodies));
    if (missing.length === 0) return;
    let alive = true;
    void (async () => {
      try {
        const got: Record<string, unknown> = {};
        for (const f of missing) {
          const res = await api<Doc>(`profile-docs/${folder}/${f.name}`);
          if (res.status !== 200 || !res.data || res.data.body == null) throw new Error("read");
          got[`${f.name}@${f.rev}`] = res.data.body;
        }
        if (alive) { setFailed(false); setBodies((b) => ({ ...b, ...got })); }
      } catch (err) {
        if (err instanceof SignedOut) { window.location.href = "/app/login"; return; }
        if (alive) setFailed(true);
      }
    })();
    return () => { alive = false; };
  }, [inMonth, bodies, folder]);

  if (!own.ok) {
    return gstin.trim() === "" ? null : (
      <Card title="GSTR-3B figures"><p className="text-sm text-muted">The GSTIN on the Business tab is not a valid one, so the month&apos;s GST figures cannot be worked out. Correct it there.</p></Card>
    );
  }
  if (!hasRegister(files)) {
    return (
      <Card title="GSTR-3B figures">
        <p className="text-sm text-muted">No bills to read yet. Make a GST invoice in the AQVIK app, or open Reports in it once after updating: the app then keeps every bill where this page can read it, and the month&apos;s GST figures show here.</p>
      </Card>
    );
  }

  const read = inMonth.map((f) => ({ name: f.name, body: f.body ?? bodies[keyOf(f)] }));
  const ready = read.every((f) => f.body != null);
  const paise = (text: string) => rupeesToPaise(text) ?? 0;
  const credit: Heads = { igstPaise: paise(opening.igst), cgstPaise: paise(opening.cgst), sgstPaise: paise(opening.sgst) };
  const { sales, notes } = registerDocs(ready ? read : [], month);
  const g = gstr3b(sales, readPurchases(purchasesFile), month, own.stateCode, credit, notes);
  const short = shortUpTo(files.find((f) => f.name === "sales-index.json")?.body);
  const mayBeShort = short !== "" && month <= short;
  const SHORT_NOTE = "Some bills of this month may be missing here. They were made before AQVIK began keeping every bill for its reports. Check the total against your bill book before relying on it.";
  const paidByCredit = (h: HeadPayment) => h.byIgstCreditPaise + h.byCgstCreditPaise + h.bySgstCreditPaise;
  const PAY: Array<[string, HeadPayment]> = [["IGST", g.payment.igst], ["CGST", g.payment.cgst], ["SGST / UTGST", g.payment.sgst]];

  function print() {
    const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
    const r = (p: number) => `<td style="text-align:right">${formatRupees(p)}</td>`;
    const heads = (h: Heads) => `<tr><td>IGST</td>${r(h.igstPaise)}</tr><tr><td>CGST</td>${r(h.cgstPaise)}</tr><tr><td>SGST / UTGST</td>${r(h.sgstPaise)}</tr>`;
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>GSTR-3B figures</title><style>body{font-family:Arial,sans-serif;margin:28px;color:#111}td,th{padding:6px;border-bottom:1px solid #eee;text-align:left}table{width:100%;border-collapse:collapse;margin-bottom:14px}h3{margin:14px 0 4px}</style></head><body>
<h1 style="margin:0">GSTR-3B figures</h1><p style="color:#666">${esc(businessName)} · ${esc(own.ok ? own.gstin : "")} · ${monthName(month)}</p>
<h3>3.1(a) Taxable sales</h3><table><tr><td>Taxable value</td>${r(g.outwardTaxablePaise)}</tr>${heads(g.outward)}${g.nilPaise > 0 ? `<tr><td>3.1(c) Nil-rated and exempt sales</td>${r(g.nilPaise)}</tr>` : ""}${g.reverseChargeSalesPaise > 0 ? `<tr><td>Sales where the buyer pays the tax (reverse charge)</td>${r(g.reverseChargeSalesPaise)}</tr>` : ""}</table>
${g.interStateUnregistered.length > 0 ? `<h3>3.2 Other-State sales to unregistered buyers</h3><table><tr><th>Place of supply</th><th style="text-align:right">Taxable value</th><th style="text-align:right">IGST</th></tr>${g.interStateUnregistered.map((p) => `<tr><td>${esc(stateLabel(p.place))}</td>${r(p.taxablePaise)}${r(p.igstPaise)}</tr>`).join("")}</table>` : ""}
<h3>4(A)(5) Input tax credit on purchases</h3><table>${heads(g.itc)}</table>
<h3>6.1 Payment of tax</h3><table><tr><th></th><th style="text-align:right">Tax</th><th style="text-align:right">Paid by credit</th><th style="text-align:right">To pay in cash</th></tr>${PAY.map(([label, h]) => `<tr><td>${label}</td>${r(h.liabilityPaise)}${r(paidByCredit(h))}${r(h.cashPaise)}</tr>`).join("")}<tr><td><b>Total</b></td>${r(outputTax(g))}${r(outputTax(g) - g.payment.cashPaise)}<td style="text-align:right"><b>${formatRupees(g.payment.cashPaise)}</b></td></tr></table>
<p>Credit carried to next month: IGST ${formatRupees(g.payment.creditLeft.igstPaise)} · CGST ${formatRupees(g.payment.creditLeft.cgstPaise)} · SGST ${formatRupees(g.payment.creditLeft.sgstPaise)}</p>
<p style="font-size:11px;color:#666">${mayBeShort ? `${esc(SHORT_NOTE)} ` : ""}${esc(G3_NOTE)}</p>
<p style="margin-top:24px;font-size:10px;color:#6b7280">Made with <b style="color:#0b2a5b;letter-spacing:2px">AQVIK</b> · free money &amp; business app · aqvik.com</p>
</body></html>`;
    const w = window.open("", "_blank");
    if (w) { w.document.open(); w.document.write(html); w.document.close(); w.focus(); w.print(); }
  }

  return (
    <Card title="GSTR-3B figures">
      <label className="mb-3 grid max-w-xs gap-1 text-xs text-muted">Month
        <select value={month} onChange={(e) => { setFailed(false); setMonth(e.target.value); }} className={input}>
          {months.slice().reverse().map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
        </select>
      </label>
      {mayBeShort ? <p className="mb-3 rounded-xl border border-amber-400/40 px-4 py-3 text-sm text-amber-300">{SHORT_NOTE}</p> : null}
      {!ready ? (
        <p className="text-sm text-muted">{failed ? "Could not read this month's bills. Check your connection and choose the month again." : "Reading this month's bills..."}</p>
      ) : (
        <div className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="GST to pay in cash" value={formatRupees(g.payment.cashPaise)} />
            <Stat label={`Tax on sales (${g.invoices} GST invoice${g.invoices === 1 ? "" : "s"})`} value={formatRupees(outputTax(g))} />
            <Stat label="Credit on purchases" value={formatRupees(inputTax(g))} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">
            <div>
              <h3 className="mb-1 text-sm font-medium">3.1(a) Taxable sales</h3>
              <table className="w-full text-sm"><tbody>
                <tr className="border-t border-hairline font-medium"><td className="py-1.5">Taxable value</td><td className="text-right">{formatRupees(g.outwardTaxablePaise)}</td></tr>
                {headRows(g.outward)}
                {g.nilPaise > 0 ? <tr className="border-t border-hairline"><td className="py-1.5">3.1(c) Nil-rated and exempt sales</td><td className="text-right">{formatRupees(g.nilPaise)}</td></tr> : null}
                {g.reverseChargeSalesPaise > 0 ? <tr className="border-t border-hairline"><td className="py-1.5">Sales where the buyer pays the tax (reverse charge)</td><td className="text-right">{formatRupees(g.reverseChargeSalesPaise)}</td></tr> : null}
              </tbody></table>
              {g.creditNotes + g.debitNotes > 0 ? <p className="mt-1 text-xs text-muted">Counted here: {g.creditNotes} credit note{g.creditNotes === 1 ? "" : "s"} (taken off) and {g.debitNotes} debit note{g.debitNotes === 1 ? "" : "s"} (added), by the note&apos;s date.</p> : null}
            </div>
            <div>
              <h3 className="mb-1 text-sm font-medium">4(A)(5) Input tax credit on purchases</h3>
              <table className="w-full text-sm"><tbody>{headRows(g.itc)}</tbody></table>
              <p className="mt-1 text-xs text-muted">From {g.itcPurchases} purchase{g.itcPurchases === 1 ? "" : "s"} with the supplier&apos;s GSTIN.</p>
              {g.noCreditPurchases > 0 ? <p className="mt-1 text-xs text-amber-300">{g.noCreditPurchases} purchase{g.noCreditPurchases === 1 ? "" : "s"} with tax but without a valid supplier GSTIN: no credit on {g.noCreditPurchases === 1 ? "it" : "these"}. Open the purchase in the app and check the GSTIN.</p> : null}
            </div>
          </div>
          {g.interStateUnregistered.length > 0 ? (
            <div>
              <h3 className="mb-1 text-sm font-medium">3.2 Other-State sales to unregistered buyers</h3>
              <table className="w-full text-sm">
                <thead className="text-left text-muted"><tr><th className="py-1.5">Place of supply</th><th className="text-right">Taxable value</th><th className="text-right">IGST</th></tr></thead>
                <tbody>{g.interStateUnregistered.map((p) => <tr key={p.place} className="border-t border-hairline"><td className="py-1.5">{stateLabel(p.place)}</td><td className="text-right">{formatRupees(p.taxablePaise)}</td><td className="text-right">{formatRupees(p.igstPaise)}</td></tr>)}</tbody>
              </table>
            </div>
          ) : null}
          <div>
            <h3 className="mb-1 text-sm font-medium">Credit left from last month (optional)</h3>
            <div className="grid max-w-md grid-cols-3 gap-2">
              {(["igst", "cgst", "sgst"] as const).map((k) => (
                <label key={k} className="grid gap-1 text-xs text-muted">{k.toUpperCase()}
                  <input inputMode="decimal" value={opening[k]} onChange={(e) => setOpening((o) => ({ ...o, [k]: e.target.value }))} className={`${input} min-w-0`} placeholder="0" />
                </label>
              ))}
            </div>
            <p className="mt-1 text-xs text-muted">See your electronic credit ledger on the GST portal. AQVIK does not know it, and does not keep what you type here.</p>
          </div>
          <div>
            <h3 className="mb-1 text-sm font-medium">6.1 Payment of tax</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-muted"><tr><th className="py-1.5" /><th className="text-right">Tax</th><th className="text-right">Paid by credit</th><th className="text-right">To pay in cash</th></tr></thead>
                <tbody>
                  {PAY.map(([label, h]) => (
                    <tr key={label} className="border-t border-hairline"><td className="py-1.5">{label}</td><td className="text-right">{formatRupees(h.liabilityPaise)}</td><td className="text-right">{formatRupees(paidByCredit(h))}</td><td className="text-right">{formatRupees(h.cashPaise)}</td></tr>
                  ))}
                  <tr className="border-t border-hairline font-medium"><td className="py-1.5">Total</td><td className="text-right">{formatRupees(outputTax(g))}</td><td className="text-right">{formatRupees(outputTax(g) - g.payment.cashPaise)}</td><td className="text-right">{formatRupees(g.payment.cashPaise)}</td></tr>
                </tbody>
              </table>
            </div>
            <p className="mt-1 text-xs text-muted">Credit carried to next month: IGST {formatRupees(g.payment.creditLeft.igstPaise)} · CGST {formatRupees(g.payment.creditLeft.cgstPaise)} · SGST {formatRupees(g.payment.creditLeft.sgstPaise)}</p>
          </div>
          <button onClick={print} className="justify-self-start rounded-xl bg-primary px-4 py-2 font-medium text-black">Print / PDF</button>
        </div>
      )}
      <p className="mt-3 text-xs text-muted">{G3_NOTE}</p>
    </Card>
  );
}

/* ---- S61: staff attendance, marked here or in the app; the month's pay as it stands ---- */
