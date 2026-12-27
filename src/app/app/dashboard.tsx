"use client";

/**
 * AQVIK on the web (S42-S44): the signed-in person's profiles, money and
 * business, read from the same account as the app, plus adding entries and
 * customers and editing business details. Every call goes through this
 * site's own /api/app/proxy (tokens never reach the page).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { billHtml, billTotalPaise, type Bill, type Business } from "@/lib/app/billPrint";
import { buildBill, buildTrip, lineFromTrip, linePaise, pushBody, tripProblem, tripsToBill, type BillLineInput, type PlannedEntry, type TripInput, type TripRecord } from "@/lib/app/business";
import {
  accountInProfile, docFolder, formatRupees, inProfile, isBusiness, isLegacy, merge3, parseProfiles, netInProfile, partyInProfile, partyUse,
  profileName, rupeesToPaise, tagsFor, type Profile, type PackId } from "@/lib/app/profiles";
import { dayOf, lastMonths, monthName } from "@/lib/app/report";
import { billsOf, businessOf, photoIndexOf, records, rows as safeRows, text, textMap, type SafeBill } from "@/lib/app/safe";
import { ALL_TABS, tabsFor, calculatorsFor, withGodowns, type Tab } from "@/lib/app/tabs";
import type { EntryEvent } from "@/lib/app/overview";
import { bookHtml } from "@/lib/app/books";
import { parseBookings as allBookings } from "@/lib/app/core/booking";
import { parseCrops as allCrops } from "@/lib/app/core/crops";
import { newItem, removeItem, timeOf, withBusiness, type PushItem } from "@/lib/app/writes";
import { parseVehicles, withVehicle, type VehicleDraft } from "@/lib/app/vehicles";
import { dayWord, langFrom, tabWord, typeWord, word, type Lang, type WordKey } from "@/lib/app/words";
import { EntryDialog, field, type EntrySource, type EntryStart } from "./entry";
import { AccountPage, LabelPage, TripList, TripPage, VehiclePage, VehiclesPage } from "./details";
import { EntriesPage, Heading, HomePage, LookContext, Open, Panel, PeoplePage, type DetailKind, type Look } from "./home";
import { accountRows, ReportsPage } from "./reports";
import { PersonPage } from "./person";
import { AddBusiness, BillActions, EditBill, EditPerson, TransferButton, TripActions } from "./changes";
import { AccountsPage, EditButton, StaffActions, StaffPanel, type AccountApi } from "./money";
import { CropActions, CropsPage, FeesPage, MilkPage } from "./registers";
import { BookingActions, BookingsPage, parseSites as allSites, PattisPage, SiteActions, SitesPage } from "./registers2";
import { Opening, Shell } from "./shell";
import { PurchasesPage, StockPage } from "./stock";
import { Sheet, WorkContext, type PartyKind, type StaffRow, type Work } from "./work";
import { balanceOf, deliverProblem, isLate, jobCounts, jobProblem, orderJobs, planAdvance, planDelivery, readJobsFile, withJobChange, withNewJob, type Job, type JobDraft, type JobEvent, type PayMode } from "@/lib/app/jobs";
import { monthPay, parseMarks, withMarkIn, type Mark } from "@/lib/app/attendance";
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
type Account = { id: string; name: string; type?: string; currentBalance: number; isActive?: boolean };
type Entry = { id: string; type: string; amount: number; accountId?: string; categoryId?: string | null; borrowLendId?: string | null; counterAccountId?: string | null; lineItems?: Array<Record<string, unknown>> | null; note?: string; occurredAt: string; tags?: string[] | string | null };
type Party = { id: string; name: string; phone?: string; partyType?: string; netPaise?: number; books?: Record<string, number> };

/** The newest entries a page reads. The API gives as many as it is asked for; the page says so when there are more. */
const ENTRY_LIMIT = 1000;
const LANG_KEY = "aqvik.lang";

class SignedOut extends Error {}

async function api<T>(path: string, init?: { method?: "GET" | "POST" | "PUT" | "PATCH"; body?: unknown; query?: Record<string, string> }): Promise<{ status: number; data: T }> {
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
      const [a, e, p] = await Promise.all([
        api<Account[]>("accounts"),
        api<Entry[]>("financial-events", { query: { limit: String(ENTRY_LIMIT) } }),
        api<Party[]>("merchant-khata/parties"),
      ]);
      // A refused call is said, never shown as an empty business.
      if ([d, a, e, p].some((r) => r.status >= 300)) { setError("load"); return; }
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
  // Someone taken off the staff list is kept in the file, so their khata never turns up among the customers.
  const everStaff = records(listOf("staff.json")).filter((x) => typeof x.id === "string");
  const staff = safeRows(everStaff.filter((x) => x.removed !== true), ["name", "phone", "role", "vehicleId", "salary"]);
  const trips = safeRows(listOf("trips.json", "trips"), ["number", "date", "vehicleId", "customerId", "customerName", "from", "to", "place", "material", "quantity", "unit", "rate", "freight", "status", "rst", "challan", "driverId"]);
  const bills = billsOf(listOf("supply-bills.json", "bills"));
  // Photos: which entry has which photo files (the app's photos.json in this profile's folder).
  const photoIndex = photoIndexOf(doc(folder, "photos.json")?.body);

  const myAccounts = accounts.filter((a) => a.isActive !== false && (!multi || accountInProfile(a.id, accountMap, active, ids)));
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

  const openTab = (t: Tab, customer = "") => go({ tab: t, billFor: customer });
  const open = (k: DetailKind, id: string) => go({ tab: shown, kind: k, id });
  const openPerson = (id: string) => open("person", id);
  // Back to where the person came from; opened straight from a link, back to the page it belongs to.
  const goBack = () => { if (depth.current > 0) window.history.back(); else go({ tab: shown }); };
  const truck = (id: string) => vehicles.find((v) => v.id === id)?.number ?? id;
  const nameOf = (id: string) => partiesHere.find((p) => p.id === id)?.name ?? "";
  const look: Look = {
    open, vehicle: truck, person: nameOf, trip: (id) => trips.find((t) => t.id === id)?.number ?? "", account: (id) => accounts.find((a) => a.id === id)?.name ?? "",
    photos: photoIndex, onPhoto: (f) => void openPhoto(f), edit: (e) => <EditButton e={e} />,
    // Removed the way the phone removes one: marked gone, the server puts the balance right, and the phone drops it on its next sync.
    remove: async (e) => {
      const ok = await push([removeItem(e, new Date().toISOString())]);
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
  const work: Work = {
    lang, profile: active, today, accounts: myAccounts, people: partiesHere, staff: staff as StaffRow[], staffIds, entries: myEntries, partial, businessName: ownName,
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
      const res = await api<{ id?: string }>(id ? `accounts/${id}` : "accounts", { method: id ? "PATCH" : "POST", body: id ? { name: d.name } : { name: d.name, type: d.type, openingBalance: d.openingPaise } });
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
  async function addBusiness(packId: PackId, name: string): Promise<string | null> {
    try {
      const file = doc("_user", "profiles.json"); let made = "";
      const start = file?.body ?? { profiles, activeId: active.id };
      const ok = await saveFresh("_user", "profiles.json", start, file?.rev ?? 0, (f) => { const x = withBusiness(f, packId, name); made = x.result; return { next: x.next, result: true }; });
      if (!ok) return word(lang, "failed");
      await load(); go({ business: made });
      return null;
    } catch (err) { if (err instanceof SignedOut) { window.location.href = "/app/login"; return null; } throw err; }
  }
  /** The buttons of one supply bill. */
  const billActions = (b: SafeBill) => (b.status === "cancelled" ? null : <BillActions bill={b} onEdit={() => go({ tab: "Bills", kind: "bill", id: b.id })} />);
  const saveVehicle = (d: VehicleDraft, editing: string | null) => changeFile("vehicles.json", (f) => withVehicle(f, d, editing).next);
  const saveTripStatus = (id: string, status: "open" | "closed") => changeFile("trips.json", (f) => ({ ...((f as object) ?? {}), trips: fileList(f, "trips").map((t) => ((t as { id?: unknown } | null)?.id === id ? { ...(t as object), status } : t)) }));

  /** The record named in the address, or null: then the page itself is shown. */
  function detail() {
    if (!kind || !openId) return null;
    if (kind === "bill") { const b = bills.find((x) => x.id === openId && x.status !== "cancelled"); return b ? <EditBill key={openId} bill={b} raw={fileList(billsDoc?.body, "bills").find((x) => (x as { id?: unknown } | null)?.id === b.id)} vehicles={vehicles} onBack={goBack} /> : null; }
    const key = `${active.id}-${kind}-${openId}`;
    const w = (k: WordKey) => word(lang, k);
    const one = <T extends { id: string }>(list: readonly T[]) => list.find((x) => x.id === openId);
    if (kind === "person") {
      const person = one(partiesHere); const member = (staff as StaffRow[]).find((x) => x.id === openId);
      return person ? (
        <PersonPage key={key} lang={lang} person={person} entries={myEntries} trips={trips.filter((t) => t.customerId === person.id || t.driverId === person.id)} bills={bills.filter((b) => b.customerId === person.id)}
          business={business} businessName={ownName} partial={partial} onBack={goBack} onEntry={setWriting}
          onBill={tabs.includes("Bills") && person.partyType !== "supplier" && !staffIds.has(person.id) ? () => openTab("Bills", person.id) : null} onPrint={openPrint} billPage={(b) => billHtml(b, business)}
          edit={staffIds.has(person.id) ? null : <EditPerson person={person} onSave={saveParty} />} billActions={billActions} staff={member ? <StaffActions staff={member} /> : null} />
      ) : null;
    }
    if (kind === "vehicle") { const v = one(vehicles); return v ? <VehiclePage key={key} lang={lang} vehicle={v} entries={myEntries} trips={trips} today={today} onBack={goBack} onEntry={setWriting} onSave={saveVehicle} /> : null; }
    if (kind === "trip") {
      const t = one(trips);
      return t ? <TripPage key={key} lang={lang} trip={t} raw={fileList(tripsDoc?.body, "trips").find((x) => (x as { id?: unknown } | null)?.id === t.id)} entries={myEntries} vehicle={t.vehicleId ? truck(t.vehicleId) : ""} driver={nameOf(t.driverId) || staff.find((x) => x.id === t.driverId)?.name || ""} onBack={goBack} onEntry={setWriting} onStatus={(status) => saveTripStatus(t.id, status)} actions={<TripActions trip={t} raw={fileList(tripsDoc?.body, "trips").find((x) => (x as { id?: unknown } | null)?.id === t.id)} billed={bills.some((b) => b.status !== "cancelled" && b.lines.some((l) => (l as { tripId?: string }).tripId === t.id))} onGone={() => go({ tab: "Trips" })} />} /> : null;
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
  const source: EntrySource = { lang, profile: active, accounts: myAccounts, parties: partiesHere.filter((p) => !staffIds.has(p.id)), today, send: sendEntry, addPerson, onDone: () => void load() };
  const title = tabWord(lang, shown, { business: isBusiness(active), packId: active.packId });

  return (
    <WorkContext.Provider value={work}><LookContext.Provider value={look}>
    <Shell lang={lang} setLang={setLang} profiles={profiles} active={active} onProfile={(id) => go({ business: id })} tabs={tabs} shown={shown} onTab={(t) => openTab(t)}
      onNew={() => setWriting({ kind: "income" })} onRefresh={() => void load()} refreshing={loading} onSignOut={() => void logout()} onAddBusiness={() => setAddingBusiness(true)}>
      {addingBusiness ? <Sheet title={word(lang, "addBusiness")} onClose={() => setAddingBusiness(false)}><AddBusiness taken={profiles.map((p) => p.packId)} onSave={addBusiness} onDone={() => setAddingBusiness(false)} /></Sheet> : null}
      {writing ? <EntryDialog key={`${active.id}-${writing.kind}-${writing.partyId ?? ""}-${writing.about ?? ""}`} source={source} start={writing} onClose={() => setWriting(null)} /> : null}
      <div className="grid gap-5 [&>*]:min-w-0">
      {error ? <p role="alert" className="rounded-xl border border-red-400/40 px-4 py-3 text-sm text-red-300">{word(lang, "loadFail")}</p> : null}

      {record ? record : <>
      {shown === "Overview" ? (
        <HomePage key={active.id} lang={lang} profile={active} today={today} entries={myEntries} parties={partiesHere} staffIds={staffIds} accounts={myAccounts}
          file={(name) => doc(folder, name)?.body} partial={partial} businessName={ownName} source={source} tabs={tabs} onTab={(t) => openTab(t)} onEntry={setWriting} onPerson={openPerson} onAccount={(id) => open("account", id)} />
      ) : shown === "Entries" ? (
        <EntriesPage key={active.id} lang={lang} title={title} entries={myEntries} parties={parties} partial={partial} onNew={() => setWriting({ kind: "income" })} />
      ) : shown === "Customers" ? (
        <PeoplePage key={active.id} lang={lang} title={title} profile={active} parties={partiesHere.filter((p) => !staffIds.has(p.id))} businessName={ownName} onEntry={setWriting} onPerson={openPerson} addPerson={addPerson} onDone={() => void load()} />
      ) : shown === "Vehicles" ? (
        <VehiclesPage key={active.id} lang={lang} title={title} vehicles={vehicles} entries={myEntries} trips={trips} today={today} onOpen={(id) => open("vehicle", id)} onSave={saveVehicle} />
      ) : shown === "Accounts" ? <AccountsPage key={active.id} title={title} api={accountApi} />
        : shown === "Milk" ? <MilkPage key={active.id} title={title} /> : shown === "Fees" ? <FeesPage key={active.id} title={title} /> : shown === "Crops" ? <CropsPage key={active.id} title={title} />
        : shown === "Bookings" ? <BookingsPage key={active.id} title={title} /> : shown === "Pattis" ? <PattisPage key={active.id} title={title} /> : shown === "Sites" ? <SitesPage key={active.id} title={title} />
        : shown === "Purchases" ? <PurchasesPage key={active.id} title={title} /> : shown === "Stock" ? <StockPage key={active.id} title={title} /> : shown === "Report" ? null : <Heading title={title} />}

      {shown === "Trips" ? (
        <div className="grid gap-6">
        <AddTrip key={active.id} lang={lang} profile={active} vehicles={vehicles} customers={myParties.filter((p) => !staffIds.has(p.id))} accounts={myAccounts}
          drivers={staff.filter((p) => p.role !== "khalasi")}
          file={tripsDoc?.body} rev={tripsDoc?.rev ?? 0} folder={folder} onDone={load} />
        <Panel title={`${word(lang, "trips")} (${trips.length})`}>
          {trips.length === 0 ? <p className="py-3 text-sm text-muted">{word(lang, "noTrips")}</p> : <TripList lang={lang} trips={trips.slice().sort((x, y) => y.date.localeCompare(x.date) || y.number.localeCompare(x.number)).slice(0, 300)} />}
        </Panel>
        </div>
      ) : null}

      {shown === "Bills" ? (
        <div className="grid gap-6">
        <AddBill key={`${active.id}-${billFor}`} lang={lang} start={billFor} profile={active} customers={myParties.filter((p) => !staffIds.has(p.id))} file={billsDoc?.body} rev={billsDoc?.rev ?? 0} folder={folder} onDone={load}
          trips={trips} vehicles={vehicles} addPerson={addPerson} onPrint={(b) => openPrint(billHtml(b, business))} />
        <Panel title={`${word(lang, "supplyBills")} (${bills.length})`}>
          {bills.length === 0 ? <p className="py-3 text-sm text-muted">{word(lang, "noBills")}</p> : <ul>
            {bills.slice().reverse().map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-3 border-t border-hairline py-2.5 text-sm first:border-0">
                <button type="button" disabled={!partiesHere.some((p) => p.id === b.customerId)} onClick={() => openPerson(b.customerId ?? "")} className="min-h-11 min-w-0 flex-1 basis-40 text-left enabled:hover:underline"><span className="block truncate">{b.customerName}</span><span className="block text-xs text-muted">{[b.number, dayWord(lang, b.date ?? ""), b.status === "cancelled" ? word(lang, "cancelled") : ""].filter(Boolean).join(" · ")}</span></button>
                <span className={`shrink-0 tabular-nums ${b.status === "cancelled" ? "text-muted line-through" : ""}`}>{formatRupees(billTotalPaise(b))}</span>
                <button type="button" onClick={() => openPrint(billHtml(b, business))} className="min-h-10 shrink-0 rounded-lg border border-hairline-strong px-3 text-xs hover:bg-white/5">{word(lang, "print")}</button>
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
          <Attendance folder={folder} file={doc(folder, "attendance.json")?.body} rev={doc(folder, "attendance.json")?.rev ?? 0}
            staff={staff} onDone={load} />
          <PfEsiCard staff={staff} marksFile={doc(folder, "attendance.json")?.body}
            settingsFile={doc(folder, PF_ESI_FILE)?.body} businessName={business.tradeName || business.legalName || profileName(active)} />
        </div>
      ) : null}

      {shown === "Report" ? (
        <ReportsPage key={active.id} lang={lang} title={title} business={isBusiness(active)} businessName={ownName} address={business.address} entries={myEntries} accounts={myAccounts} parties={partiesHere.filter((p) => !staffIds.has(p.id))}
          today={today} partial={partial} person={nameOf} onPrint={openPrint}
          standing={<Standing p={position({
          accounts: myAccounts.map((a) => ({ type: a.type ?? "bank", balancePaise: Math.round(Number(a.currentBalance) || 0) })),
          // Staff are khata parties too, but an advance to a driver is not a customer's udhaar: the app leaves them out, so this does.
          customerBalances: myParties.filter((p) => !staff.some((s) => s.id === p.id)).map((p) => p.netPaise ?? 0),
          supplierDues: partiesHere.filter((p) => p.partyType === "supplier").map((p) => -(p.netPaise ?? 0)),
          stockPaise: stockValue(doc(folder, "products.json")?.body),
          file: parsePosition(doc(folder, "position.json")?.body),
        })} />}
          gst={<Gstr3bCard key={folder} folder={folder} files={folderDocs} purchasesFile={doc(folder, "purchases.json")?.body}
          gstin={business.gstin ?? ""} businessName={business.tradeName || business.legalName || profileName(active)} />} />
      ) : null}

      {shown === "Calculators" ? (
        <Card title="Calculators">
          <p className="mb-3 text-sm text-muted">Free calculators on aqvik.com for {profileName(active)}. They open in a new tab and keep nothing.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {calculatorsFor(active.packId).map((c) => (
              <a key={c.slug} href={`/tools/${c.slug}`} target="_blank" rel="noopener" className="rounded-xl border border-hairline px-4 py-3 text-sm hover:bg-surface">{c.label} →</a>
            ))}
          </div>
        </Card>
      ) : null}

      {shown === "Business" ? (
        <BusinessForm folder={folder} current={business} rev={doc(folder, "business.json")?.rev ?? 0} onDone={load} />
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

const BUSINESS_FIELDS: Array<[keyof Business, string]> = [["legalName", "Legal name"], ["tradeName", "Trade name"], ["address", "Address"], ["gstin", "GSTIN"], ["phone", "Phone"]];

function BusinessForm({ folder, current, rev, onDone }: { folder: string; current: Business; rev: number; onDone: () => void }) {
  const [form, setForm] = useState<Business>(current);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { setForm(current); }, [current]);
  async function save() {
    try {
      // Only the edited fields change: every other field (invoice numbers, bank) stays as the phone has it.
      const saved = await saveDoc(folder, "business.json", { ...(current as Record<string, unknown>), ...form }, rev, current);
      setMsg(saved ? "Saved. The phone picks it up on its next sync." : "Could not save.");
      if (saved) onDone();
    } catch (err) { if (err instanceof SignedOut) window.location.href = "/app/login"; else setMsg("No connection."); }
  }
  return (
    <Card title="Business details (printed on bills)">
      <div className="grid gap-3 sm:grid-cols-2">
        {BUSINESS_FIELDS.map(([k, label]) => (
          <label key={k} className="grid gap-1 text-sm"><span className="text-muted">{label}</span>
            <input value={String(form[k] ?? "")} maxLength={k === "address" ? 200 : 80}
              onChange={(e) => setForm({ ...form, [k]: e.target.value })} className={input} /></label>
        ))}
      </div>
      {msg ? <p className="mt-2 text-sm text-muted">{msg}</p> : null}
      <button onClick={() => void save()} className="mt-3 rounded-xl bg-primary px-4 py-2 font-medium text-black">Save details</button>
    </Card>
  );
}

async function openPhoto(file: string) {
  const w = window.open("", "_blank");
  try {
    const res = await api<{ mime?: string; base64?: string }>(`profile-photos/${encodeURIComponent(file)}`);
    if (!w) return;
    if (res.status !== 200 || !res.data?.base64 || !/^image\/(jpeg|png|webp)$/.test(res.data.mime ?? "")) {
      w.document.write("<p style='font-family:sans-serif'>This photo is not online yet. It goes up when the phone next syncs (photos up to 6 MB).</p>");
      return;
    }
    const img = w.document.createElement("img");
    img.src = `data:${res.data.mime};base64,${res.data.base64}`;
    img.style.maxWidth = "100%";
    w.document.body.appendChild(img);
  } catch (err) { if (err instanceof SignedOut) window.location.href = "/app/login"; }
}

/** Sends money entries the way the phone does; true when none was refused. */
async function pushEntries(entries: PlannedEntry[]): Promise<boolean> {
  if (entries.length === 0) return true;
  const res = await api<{ results?: Array<{ status?: string }> }>("sync/push", { method: "POST", body: pushBody(entries, () => crypto.randomUUID()) });
  return res.status < 300 && !(res.data?.results ?? []).some((r) => r.status === "rejected");
}

const fileSeq = (file: unknown) => {
  const n = Number((file as { nextSeq?: unknown } | null)?.nextSeq);
  return Number.isFinite(n) && n > 0 ? n : 1;
};
const fileList = (file: unknown, key: string): unknown[] => {
  const v = (file as Record<string, unknown> | null)?.[key];
  return Array.isArray(v) ? v : [];
};

function AddTrip({ lang, profile, vehicles, customers, accounts, drivers, file, rev, folder, onDone }: {
  lang: Lang; profile: Profile; vehicles: Array<{ id: string; number?: string }>; customers: Party[]; accounts: Account[]; drivers: Array<{ id: string; name: string }>; file: unknown; rev: number; folder: string; onDone: () => void;
}) {
  const blank: TripInput = { date: localToday(), vehicleId: "", customerId: "", customerName: "", from: "", to: "", material: "", quantity: "", unit: "ton", rate: "", freight: "", freightMode: "credit", accountId: "", rst: "", challan: "", driverId: "", advance: "" };
  const [t, setT] = useState<TripInput>(blank);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<TripInput>) => setT({ ...t, ...patch });
  const [ok, setOk] = useState(false);
  const w = (k: WordKey) => word(lang, k);
  const problems = { route: "pRoute", freight: "pFreight", creditNeedsCustomer: "chooseCustomer", account: "pAccount", advance: "pAdvance", advanceNeedsDriver: "pDriver" } as const;
  // Quantity x rate is the freight, until another is typed.
  const work = (patch: Partial<TripInput>) => { const n = { ...t, ...patch }; const p = linePaise({ quantity: n.quantity, rate: n.rate } as BillLineInput); set(p ? { ...patch, freight: String(p / 100) } : patch); };
  async function save() {
    const p = tripProblem(t);
    if (p) { setOk(false); setMsg(w(problems[p])); return; }
    setBusy(true); setMsg(null);
    try {
      const saved = await saveFresh(folder, "trips.json", file, rev, (f) => {
        const built = buildTrip(t, fileSeq(f), profile);
        return { next: { ...((f as object) ?? {}), nextSeq: fileSeq(f) + 1, trips: [...fileList(f, "trips"), built.trip] }, result: built };
      });
      if (!saved) { setOk(false); setMsg(w("failed")); return; }
      const { trip, entries } = saved;
      const sent = await pushEntries(entries).catch(() => false);
      setT(blank);
      setOk(sent);
      setMsg(`${String(trip.number)}: ${w(sent ? "saved" : "tripHalf")}`);
      onDone();
    } catch (err) { if (err instanceof SignedOut) window.location.href = "/app/login"; else setMsg("No connection."); }
    finally { setBusy(false); }
  }
  const label = "grid min-w-0 gap-1.5 text-sm text-muted";
  return (
    <Panel title={w("newTrip")}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <label className={label}>{w("date")}<input type="date" value={t.date} onChange={(e) => { if (e.target.value) set({ date: e.target.value }); }} className={field} /></label>
        <label className={label}>{w("vehicle")}<select value={t.vehicleId} onChange={(e) => set({ vehicleId: e.target.value })} className={field}><option value="">{w("none")}</option>{vehicles.map((v) => <option key={v.id} value={v.id}>{v.number ?? v.id}</option>)}</select></label>
        <label className={label}>{w("tFrom")}<input value={t.from} onChange={(e) => set({ from: e.target.value })} maxLength={60} className={field} /></label>
        <label className={label}>{w("tTo")}<input value={t.to} onChange={(e) => set({ to: e.target.value })} maxLength={60} className={field} /></label>
        <label className={`${label} col-span-2`}>{w("customer")}<select value={t.customerId} onChange={(e) => { const c = customers.find((x) => x.id === e.target.value); set({ customerId: e.target.value, customerName: c?.name ?? "" }); }} className={field}><option value="">{w("chooseCustomer")}</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className={label}>{w("material")}<input value={t.material} onChange={(e) => set({ material: e.target.value })} maxLength={40} className={field} /></label>
        <label className={label}>{w("rst")}<input value={t.rst} onChange={(e) => set({ rst: e.target.value })} maxLength={20} className={field} /></label>
        <label className={label}>{w("qty")}<input value={t.quantity} onChange={(e) => work({ quantity: e.target.value })} inputMode="decimal" className={field} /></label>
        <label className={label}>{w("unit")}<select value={t.unit} onChange={(e) => set({ unit: e.target.value })} className={field}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select></label>
        <label className={label}>{w("rate")}<input value={t.rate} onChange={(e) => work({ rate: e.target.value })} inputMode="decimal" className={field} /></label>
        <label className={label}>{w("freightRs")}<input value={t.freight} onChange={(e) => set({ freight: e.target.value })} inputMode="decimal" className={field} /></label>
        <label className={label}>{w("freightHow")}<select value={t.freightMode} onChange={(e) => set({ freightMode: e.target.value as TripInput["freightMode"] })} className={field}><option value="credit">{w("fCredit")}</option><option value="received">{w("fNow")}</option><option value="later">{w("fLater")}</option></select></label>
        <label className={label}>{w("driver")}<select value={t.driverId} onChange={(e) => set(e.target.value ? { driverId: e.target.value } : { driverId: "", advance: "" })} className={field}><option value="">{w("none")}</option>{drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
        {t.driverId ? <label className={label}>{w("advance")}<input value={t.advance} onChange={(e) => set({ advance: e.target.value })} inputMode="decimal" className={field} /></label> : null}
        {t.freightMode === "received" || (rupeesToPaise(t.advance) ?? 0) > 0 ? <label className={label}>{w("account")}<select value={t.accountId} onChange={(e) => set({ accountId: e.target.value })} className={field}><option value="">{w("chooseAccount")}</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label> : null}
      </div>
      {msg ? <p role={ok ? "status" : "alert"} className={`mt-3 text-sm ${ok ? "text-emerald-400" : "text-red-400"}`}>{msg}</p> : null}
      <button type="button" disabled={busy} onClick={() => void save()} className="mt-4 min-h-12 w-full rounded-xl bg-primary px-6 font-medium text-black hover:bg-primary-soft disabled:opacity-60 sm:w-auto">{busy ? w("saving") : w("saveTrip")}</button>
    </Panel>
  );
}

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
  const [busy, setBusy] = useState(false);
  const total = lines.reduce((s, l) => s + (linePaise(l) ?? 0), 0);
  const setLine = (i: number, patch: Partial<BillLineInput>) => { setMsg(null); setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l))); };
  const onBill = new Set(lines.map((l) => l.tripId).filter(Boolean));
  const ready = customerId ? tripsToBill(trips, fileList(file, "bills") as Array<{ status?: string; lines?: Array<{ tripId?: string }> }>, customerId).filter((t) => !onBill.has(t.id)) : [];
  const numberOf = (id?: string) => vehicles.find((v) => v.id === id)?.number ?? "";

  async function save() {
    const known = customers.find((c) => c.id === customerId);
    const isNew = customerId === "new" && name.trim().length >= 2;
    if (!known && !isNew) { setMsg({ ok: false, text: w("chooseCustomer") }); return; }
    if (total <= 0) { setMsg({ ok: false, text: w("pLine") }); return; }
    setBusy(true); setMsg(null); setMade(null);
    try {
      let id = known?.id ?? "";
      const customerName = known?.name ?? name.trim();
      if (!id) {
        const added = await addPerson(customerName, phone.trim());
        if (!added) { setMsg({ ok: false, text: w("failed") }); return; }
        id = added;
      }
      const saved = await saveFresh(folder, "supply-bills.json", file, rev, (f) => {
        const built = buildBill({ date, customerId: id, customerName, notes, lines }, fileSeq(f), profile);
        return { next: { ...((f as object) ?? {}), nextSeq: fileSeq(f) + 1, bills: [...fileList(f, "bills"), built.bill] }, result: built };
      });
      if (!saved) { setMsg({ ok: false, text: w("failed") }); return; }
      const ok = await pushEntries([saved.entry]).catch(() => false);
      setLines([emptyLine]); setNotes(""); setName(""); setPhone(""); setCustomerId("");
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
          <select value={customerId} onChange={(e) => { setCustomerId(e.target.value); setMsg(null); }} className={field}>
            <option value="">{w("chooseCustomer")}</option><option value="new">{w("newCustomer")}</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></label>
        <label className={label}>{w("billDate")}<input type="date" value={date} required onChange={(e) => { if (e.target.value) setDate(e.target.value); }} className={field} /></label>
        {customerId === "new" ? <>
          <label className={label}>{w("person")}<input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className={field} /></label>
          <label className={label}>{w("phone")}<input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" maxLength={15} className={field} /></label>
        </> : null}
      </div>
      {ready.length > 0 ? (
        <button type="button" onClick={() => setLines([...lines.filter((l) => linePaise(l) !== null || l.tripId), ...ready.map((t) => lineFromTrip(t, numberOf(t.vehicleId)))])}
          className="mt-3 min-h-11 rounded-xl border border-primary px-4 text-sm text-primary">{w("bringTrips")} ({ready.length})</button>
      ) : null}
      <div className="mt-4 grid gap-3">
        {lines.map((l, i) => (
          <fieldset key={i} className="min-w-0 rounded-xl border border-hairline-strong p-3">
            <div className="mb-2 flex min-h-8 items-center justify-between gap-3 text-sm"><span className="text-muted">{w("load")} {i + 1}</span>
              <span className="flex items-center gap-3"><b className="font-medium tabular-nums">{formatRupees(linePaise(l) ?? 0)}</b>{lines.length > 1 ? <button type="button" onClick={() => setLines(lines.filter((_, j) => j !== i))} className="min-h-9 text-xs text-muted hover:text-foreground">{w("removeLoad")}</button> : null}</span></div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <label className={label}>{w("date")}<input type="date" value={l.date} onChange={(e) => setLine(i, { date: e.target.value })} className={field} /></label>
              <label className={label}>{w("truckNo")}<input value={l.vehicle} list="aqvik-trucks" onChange={(e) => setLine(i, { vehicle: e.target.value })} maxLength={20} className={field} /></label>
              <label className={label}>{w("rst")}<input value={l.rst} onChange={(e) => setLine(i, { rst: e.target.value })} maxLength={20} className={field} /></label>
              <label className={label}>{w("place")}<input value={l.place} onChange={(e) => setLine(i, { place: e.target.value })} maxLength={40} className={field} /></label>
              <label className={label}>{w("material")}<input value={l.material} onChange={(e) => setLine(i, { material: e.target.value })} maxLength={40} className={field} /></label>
              <label className={label}>{w("qty")}<input value={l.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} inputMode="decimal" className={field} /></label>
              <label className={label}>{w("unit")}<select value={l.unit} onChange={(e) => setLine(i, { unit: e.target.value })} className={field}>{[...new Set([...UNITS, l.unit])].map((u) => <option key={u}>{u}</option>)}</select></label>
              <label className={label}>{w("rate")}<input value={l.rate} onChange={(e) => setLine(i, { rate: e.target.value })} inputMode="decimal" className={field} /></label>
            </div>
          </fieldset>
        ))}
        <datalist id="aqvik-trucks">{vehicles.map((v) => (v.number ? <option key={v.id} value={v.number} /> : null))}</datalist>
      </div>
      <button type="button" onClick={() => { const last = lines[lines.length - 1] ?? emptyLine; setLines([...lines, { ...emptyLine, date: last.date, place: last.place, material: last.material, unit: last.unit, rate: last.rate }]); }} className="mt-3 min-h-11 rounded-xl border border-hairline-strong px-4 text-sm hover:bg-white/5">{w("addLoad")}</button>
      <input value={notes} onChange={(e) => setNotes(e.target.value)} aria-label={w("note")} placeholder={w("note")} maxLength={300} className={`${field} mt-3`} />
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
  const today = localToday();
  const months = lastMonths(today, 12);
  const [month, setMonth] = useState(today.slice(0, 7));
  const settings = parseSettings(settingsFile);
  const marks = parseMarks(marksFile);
  const covered = staff.filter((s) => settings.staff[s.id]?.pf || settings.staff[s.id]?.esi);
  if (staff.length === 0) return null;
  if (covered.length === 0) {
    return (
      <Card title="PF and ESI">
        <p className="text-sm text-muted">No worker is under PF or ESI. If your business is covered, open Staff → PF and ESI sheet in the AQVIK app and switch each covered worker on: the month&apos;s sheet then shows here too.</p>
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

function Attendance({ folder, file, rev, staff, onDone }: {
  folder: string; file: unknown; rev: number; staff: Array<{ id: string; name: string; role?: string; salary?: string }>; onDone: () => void;
}) {
  const today = localToday();
  const [date, setDate] = useState(today);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const marks = parseMarks(file);
  const month = date.slice(0, 7);
  const MARK: Record<Mark, string> = { P: "Present", A: "Absent", H: "Half day" };

  async function mark(id: string, m: Mark) {
    setBusy(true); setMsg(null);
    try {
      const ok = await saveFresh(folder, "attendance.json", file, rev, (f) => ({ next: withMarkIn(f, id, date, m), result: true }));
      setMsg(ok ? null : "Could not save."); onDone();
    } catch (err) { if (err instanceof SignedOut) window.location.href = "/app/login"; else setMsg("No connection."); }
    finally { setBusy(false); }
  }

  return (
    <Card title="Attendance">
      {staff.length === 0 ? <p className="text-sm text-muted">No staff yet. Add a driver or worker in the AQVIK app.</p> : (
        <>
          <label className="mb-3 grid max-w-xs gap-1 text-xs text-muted">Day<input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value || today)} className={input} /></label>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted"><tr><th className="py-2">Name</th><th>{date === today ? "Today" : date}</th><th className="text-right">Pay this month</th></tr></thead>
              <tbody>
                {staff.map((s) => {
                  const current = marks[s.id]?.[date];
                  const pay = monthPay(s.salary ?? "", marks[s.id], month, today);
                  return (
                    <tr key={s.id} className="border-t border-hairline">
                      <td className="py-2"><Open kind="person" id={s.id}>{s.name}</Open></td>
                      <td className="whitespace-nowrap">
                        {(["P", "H", "A"] as Mark[]).map((m) => (
                          <button key={m} disabled={busy} onClick={() => void mark(s.id, m)} title={MARK[m]}
                            className={`mr-1 rounded-full border px-3 py-1 text-xs ${current === m ? "border-primary bg-primary text-black" : "border-hairline"}`}>{MARK[m]}</button>
                        ))}
                      </td>
                      <td className="text-right">{pay.salaryPaise > 0 ? <>{formatRupees(pay.payablePaise)}<span className="block text-xs text-muted">{pay.paidDays} of {pay.days} days</span></> : <span className="text-muted">No salary set</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-muted">Unmarked days count as worked. Pay the salary from the app, where any advance is cut at the same time.</p>
        </>
      )}
      {msg ? <p className="mt-2 text-sm text-muted">{msg}</p> : null}
    </Card>
  );
}
