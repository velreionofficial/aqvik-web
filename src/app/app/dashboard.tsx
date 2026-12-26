"use client";

/**
 * AQVIK on the web (S42-S44): the signed-in person's profiles, money and
 * business, read from the same account as the app, plus adding entries and
 * customers and editing business details. Every call goes through this
 * site's own /api/app/proxy (tokens never reach the page).
 */
import { useCallback, useEffect, useMemo, useState } from "react";

import { billHtml, billTotalPaise, type Business } from "@/lib/app/billPrint";
import { buildBill, buildTrip, lineFromTrip, linePaise, pushBody, tripProblem, tripsToBill, type BillLineInput, type PlannedEntry, type TripInput, type TripRecord } from "@/lib/app/business";
import {
  accountInProfile, docFolder, formatRupees, inProfile, isBusiness, isLegacy, merge3, parseProfiles, netInProfile, partyInProfile, partyUse,
  profileName, rupeesToPaise, tagsFor, type Profile,
} from "@/lib/app/profiles";
import { biggestSpends, dayOf, lastMonths, monthName, monthOf, monthTrend } from "@/lib/app/report";
import { billsOf, businessOf, photoIndexOf, rows as safeRows, text, textMap } from "@/lib/app/safe";
import { tabsFor, calculatorsFor, withGodowns, type Tab } from "@/lib/app/tabs";
import { spokenOverview } from "@/lib/app/spoken";
import { ListenButton } from "./listen";
import { balanceOf, deliverProblem, isLate, jobCounts, jobProblem, orderJobs, planAdvance, planDelivery, readJobsFile, withJobChange, withNewJob, type Job, type JobDraft, type JobEvent, type PayMode } from "@/lib/app/jobs";
import { monthPay, parseMarks, withMarkIn, type Mark } from "@/lib/app/attendance";
import { purchaseMonth, readPurchases } from "@/lib/app/purchases";
import { godownView, hasGodowns, qtyText } from "@/lib/app/godowns";
import { depositBy, parseSettings, PF_ESI_FILE, sheet } from "@/lib/app/pfEsi";
import { gstr3b, inputTax, outputTax, type HeadPayment, type Heads } from "@/lib/app/gstr3b";
import { hasRegister, monthFiles, registerDocs, shortUpTo } from "@/lib/app/salesRegister";
import { checkGstin } from "@/lib/gst/gstin";
import { stateLabel } from "@/lib/gst/states";
import { monthFileName, monthRows, parseEntries, parseMembers, quantity } from "@/lib/app/dairy";
import { feeRows, feesSummary, kindOfPack, parseFees, WORDS as FEE_WORDS } from "@/lib/app/fees";
import { cropLine, cropMoney, parseCrops, perArea } from "@/lib/app/crops";
import { parsePosition, position, stockValue, type Position } from "@/lib/app/position";
import { bookingMoney, datesText as bookingDates, orderBookings, parseBookings, statusText as bookingStatus } from "@/lib/app/bookings";
import { orderPattis, parsePattis, pattiTotals } from "@/lib/app/pattis";
import { daysText, parseHazri, parseSites, siteMoney, withHazriIn, workerLines, type HazriMark } from "@/lib/app/sites";
import {
  billedPaise, clientTotals, expectedReceipt, orderWork, paidProblem, planPaidIncome, readWorkFile, taxYearLabel, TDS_RATES, toPaise,
  withNewWork, withWorkPaid, workProblem, workSummary, type WorkDraft, type WorkItem,
} from "@/lib/app/work";

type Doc = { profileId: string; name: string; rev: number; updatedAt: string; body: unknown };
type Account = { id: string; name: string; type?: string; currentBalance: number; isActive?: boolean };
type Entry = { id: string; type: string; amount: number; accountId?: string; note?: string; occurredAt: string; tags?: string[] | string | null };
type Party = { id: string; name: string; phone?: string; partyType?: string; netPaise?: number; books?: Record<string, number> };

class SignedOut extends Error {}

async function api<T>(path: string, init?: { method?: "GET" | "POST" | "PUT"; body?: unknown; query?: Record<string, string> }): Promise<{ status: number; data: T }> {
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


export function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [parties, setParties] = useState<Party[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [tab, setTab] = useState<Tab>("Overview");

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
        api<Entry[]>("financial-events", { query: { limit: "500" } }),
        api<Party[]>("merchant-khata/parties"),
      ]);
      setDocs(Array.isArray(d.data) ? d.data : []);
      setAccounts(Array.isArray(a.data) ? a.data : []);
      setEntries(Array.isArray(e.data) ? e.data : []);
      setParties(Array.isArray(p.data) ? p.data : []);
    } catch (err) {
      if (err instanceof SignedOut) { window.location.href = "/app/login"; return; }
      setError("Could not load your data. Check your connection and refresh.");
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
  const vehicles = safeRows(listOf("vehicles.json"), ["number", "type", "purchaseDate"]);
  const staff = safeRows(listOf("staff.json"), ["name", "role", "salary"]);
  const trips = safeRows(listOf("trips.json", "trips"), ["number", "date", "vehicleId", "customerId", "customerName", "from", "to", "place", "material", "quantity", "unit", "rate", "freight", "status", "rst"]);
  const bills = billsOf(listOf("supply-bills.json", "bills"));
  // Photos: which entry has which photo files (the app's photos.json in this profile's folder).
  const photoIndex = photoIndexOf(doc(folder, "photos.json")?.body);

  const myAccounts = accounts.filter((a) => a.isActive !== false && (!multi || accountInProfile(a.id, accountMap, active, ids)));
  const myEntries = entries.filter((e) => !multi || inProfile(e.tags ?? null, active));
  // S105: with more than one profile, each shows its own people and only what is open with them there.
  const partiesHere = !multi ? parties : parties.filter((p) => partyInProfile(p.id, partyMap, active, ids, partyUse(p, entries, active))).map((p) => ({ ...p, netPaise: netInProfile(p, active) }));
  const myParties = partiesHere.filter((p) => p.partyType !== "supplier");
  // The month the user is living in, and each entry's own local month: an entry made at 1 a.m. on the 1st is this month's.
  const thisMonth = localToday().slice(0, 7);
  const monthIn = myEntries.filter((e) => e.type === "income" && monthOf(e.occurredAt) === thisMonth).reduce((s, e) => s + e.amount, 0);
  const monthOut = myEntries.filter((e) => e.type === "expense" && monthOf(e.occurredAt) === thisMonth).reduce((s, e) => s + e.amount, 0);
  const balance = myAccounts.reduce((s, a) => s + (Number(a.currentBalance) || 0), 0);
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

  if (loading) return <p className="text-muted">Loading your AQVIK...</p>;
  if (error) return <p className="text-red-400">{error}</p>;

  return (
    <div className="grid gap-6 [&>*]:min-w-0">
      <div className="flex items-center justify-between gap-3">
        {/* Phones: one dropdown. Wider screens: a button per profile. */}
        <select aria-label="Profile" value={active.id} onChange={(e) => setActiveId(e.target.value)}
          className="min-w-0 flex-1 rounded-full border border-hairline bg-surface px-4 py-2 text-sm text-foreground sm:hidden">
          {profiles.map((p) => <option key={p.id} value={p.id}>{profileName(p)}</option>)}
        </select>
        <div className="hidden flex-wrap items-center gap-2 sm:flex">
          {profiles.map((p) => (
            <button key={p.id} onClick={() => setActiveId(p.id)}
              className={`rounded-full border px-4 py-1.5 text-sm ${p.id === active.id ? "border-primary bg-primary text-black" : "border-hairline text-foreground hover:bg-surface"}`}>
              {profileName(p)}
            </button>
          ))}
        </div>
        <div className="flex shrink-0 gap-2">
          <button onClick={() => void load()} aria-label="Refresh" className="rounded-full border border-hairline px-3 py-1.5 text-sm hover:bg-surface sm:px-4">
            <span className="sm:hidden">↻</span><span className="hidden sm:inline">Refresh</span>
          </button>
          {/* S72: books a client shared with this account (a CA's view). */}
          <a href="/app/ca" className="rounded-full border border-hairline px-3 py-1.5 text-sm hover:bg-surface sm:px-4">
            <span className="sm:hidden">CA</span><span className="hidden sm:inline">Shared with me</span>
          </a>
          <button onClick={() => void logout()} className="rounded-full border border-hairline px-3 py-1.5 text-sm hover:bg-surface sm:px-4">Sign out</button>
        </div>
      </div>

      {/* One line of tabs that scrolls sideways on a phone, instead of wrapping onto two. */}
      <nav className="-mx-1 flex gap-1 overflow-x-auto whitespace-nowrap border-b border-hairline px-1 [scrollbar-width:none]">
        {tabs.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`shrink-0 px-3 py-2 text-sm ${shown === t ? "border-b-2 border-primary text-foreground" : "text-muted"}`}>{t}</button>
        ))}
      </nav>

      {shown === "Overview" ? (
        <div className="grid gap-6">
          {/* S83: the three figures below, said aloud for anyone who would rather hear than read them. */}
          <ListenButton what={() => spokenOverview({ balancePaise: balance, monthInPaise: monthIn, monthOutPaise: monthOut })} />
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Balance" value={formatRupees(balance)} />
            <Stat label="In this month" value={formatRupees(monthIn)} />
            <Stat label="Out this month" value={formatRupees(monthOut)} />
          </div>
          <Card title="Accounts">
            {myAccounts.length === 0 ? <p className="text-sm text-muted">No accounts in this profile.</p> : (
              <table className="w-full text-sm"><tbody>
                {myAccounts.map((a) => <tr key={a.id} className="border-t border-hairline"><td className="py-2">{a.name}</td><td className="py-2 text-right">{formatRupees(Number(a.currentBalance) || 0)}</td></tr>)}
              </tbody></table>
            )}
          </Card>
          <AddEntry key={active.id} profile={active} accounts={myAccounts} onDone={load} />
        </div>
      ) : null}

      {shown === "Entries" ? (
        <Card title={`Entries (${myEntries.length})`}>
          <table className="w-full text-sm">
            <thead className="text-left text-muted"><tr><th className="py-2">Date</th><th>Type</th><th>Note</th><th className="text-right">Amount</th><th /></tr></thead>
            <tbody>
              {myEntries.slice(0, 300).map((e) => (
                <tr key={e.id} className="border-t border-hairline">
                  <td className="py-2">{dayOf(e.occurredAt)}</td><td>{e.type}</td><td className="max-w-[24ch] truncate">{e.note ?? ""}</td>
                  <td className={`text-right ${e.type === "income" ? "text-emerald-400" : e.type === "expense" ? "text-red-400" : ""}`}>{formatRupees(e.amount)}</td>
                  <td className="pl-3 text-right">{(photoIndex[e.id] ?? []).map((p, i) => (
                    <button key={p.file} className="text-primary" onClick={() => void openPhoto(p.file)}>Photo {i + 1}</button>
                  ))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : null}

      {shown === "Customers" ? (
        <div className="grid gap-6">
          <Card title={`Customers (${myParties.length})`}>
            <table className="w-full text-sm"><tbody>
              {myParties.map((p) => (
                <tr key={p.id} className="border-t border-hairline"><td className="py-2">{p.name}</td><td>{p.phone ?? ""}</td>
                  <td className="text-right">{p.netPaise ? formatRupees(p.netPaise) : "-"}</td></tr>
              ))}
            </tbody></table>
          </Card>
          <AddCustomer known={parties.map((p) => p.id)} profile={active} partyMap={partyMap} mapRev={doc("_user", "party-profiles.json")?.rev ?? 0} onDone={load} />
        </div>
      ) : null}

      {shown === "Trips" ? (
        <div className="grid gap-6">
        <AddTrip profile={active} vehicles={vehicles} customers={myParties} accounts={myAccounts}
          drivers={staff.filter((p) => p.role !== "khalasi")}
          file={tripsDoc?.body} rev={tripsDoc?.rev ?? 0} folder={folder} onDone={load} />
        <Card title="Trips">
          <SimpleTable rows={trips.slice().reverse()} cols={[["number", "Trip"], ["date", "Date"], ["vehicleId", "Truck"], ["customerName", "Customer"], ["from", "From"], ["to", "To"], ["material", "Material"], ["freight", "Freight"], ["status", "Status"]]} />
        </Card>
        </div>
      ) : null}

      {shown === "Vehicles" ? (
        <Card title="Vehicles">
          <SimpleTable rows={vehicles} cols={[["number", "Number"], ["type", "Type"], ["purchaseDate", "Bought"]]} />
        </Card>
      ) : null}

      {shown === "Bills" ? (
        <div className="grid gap-6">
        <AddBill profile={active} customers={myParties} file={billsDoc?.body} rev={billsDoc?.rev ?? 0} folder={folder} onDone={load}
          trips={trips} vehicles={vehicles} />
        <Card title="Supply bills">
          <table className="w-full text-sm">
            <thead className="text-left text-muted"><tr><th className="py-2">Bill</th><th>Date</th><th>Customer</th><th className="text-right">Total</th><th /></tr></thead>
            <tbody>
              {bills.slice().reverse().map((b) => (
                <tr key={b.id} className="border-t border-hairline">
                  <td className="py-2">{b.number}{b.status === "cancelled" ? " (cancelled)" : ""}</td><td>{b.date}</td><td>{b.customerName}</td>
                  <td className="text-right">{formatRupees(billTotalPaise(b))}</td>
                  <td className="text-right"><button className="text-primary" onClick={() => {
                    const w = window.open("", "_blank");
                    if (w) { w.document.open(); w.document.write(billHtml(b, business)); w.document.close(); }
                  }}>Print / PDF</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        </div>
      ) : null}

      {shown === "Client work" ? (
        <ClientWork profile={active} folder={folder} file={workDoc?.body} rev={workDoc?.rev ?? 0} clients={myParties} accounts={myAccounts} onDone={load} />
      ) : null}

      {shown === "Job cards" ? (
        <JobCards profile={active} folder={folder} file={doc(folder, "jobs.json")?.body} rev={doc(folder, "jobs.json")?.rev ?? 0} customers={myParties} accounts={myAccounts} onDone={load} />
      ) : null}

      {shown === "Purchases" ? <Purchases file={doc(folder, "purchases.json")?.body} /> : null}

      {shown === "Godowns" ? <Godowns file={doc(folder, "godowns.json")?.body} products={doc(folder, "products.json")?.body} /> : null}

      {shown === "Sites" ? (
        <Sites folder={folder} sitesFile={doc(folder, "sites.json")?.body} hazriFile={doc(folder, "site-hazri.json")?.body}
          hazriRev={doc(folder, "site-hazri.json")?.rev ?? 0} entries={myEntries} onDone={load} />
      ) : null}

      {shown === "Milk" ? (
        <Milk members={doc(folder, "dairy-members.json")?.body} month={localToday().slice(0, 7)} monthDoc={(m: string) => doc(folder, monthFileName(m))?.body} />
      ) : null}

      {shown === "Bookings" ? <Bookings file={doc(folder, "bookings.json")?.body} entries={myEntries} /> : null}

      {shown === "Pattis" ? <Pattis file={doc(folder, "pattis.json")?.body} today={localToday()} /> : null}

      {shown === "Crops" ? <Crops file={doc(folder, "crops.json")?.body} entries={myEntries} /> : null}

      {shown === "Fees" ? (
        <Fees packId={active.packId} file={doc(folder, "fees.json")?.body} month={localToday().slice(0, 7)}
          pending={Object.fromEntries(myParties.map((p) => [p.id, p.netPaise ?? 0]))} />
      ) : null}

      {shown === "Attendance" ? (
        <div className="grid gap-6 [&>*]:min-w-0">
          <Attendance folder={folder} file={doc(folder, "attendance.json")?.body} rev={doc(folder, "attendance.json")?.rev ?? 0}
            staff={staff} onDone={load} />
          <PfEsiCard staff={staff} marksFile={doc(folder, "attendance.json")?.body}
            settingsFile={doc(folder, PF_ESI_FILE)?.body} businessName={business.tradeName || business.legalName || profileName(active)} />
        </div>
      ) : null}

      {shown === "Report" && isBusiness(active) ? (
        <Standing p={position({
          accounts: myAccounts.map((a) => ({ type: a.type ?? "bank", balancePaise: Math.round(Number(a.currentBalance) || 0) })),
          // Staff are khata parties too, but an advance to a driver is not a customer's udhaar: the app leaves them out, so this does.
          customerBalances: myParties.filter((p) => !staff.some((s) => s.id === p.id)).map((p) => p.netPaise ?? 0),
          supplierDues: partiesHere.filter((p) => p.partyType === "supplier").map((p) => -(p.netPaise ?? 0)),
          stockPaise: stockValue(doc(folder, "products.json")?.body),
          file: parsePosition(doc(folder, "position.json")?.body),
        })} />
      ) : null}

      {shown === "Report" ? <Report profile={active} entries={myEntries} /> : null}

      {shown === "Report" && isBusiness(active) ? (
        <Gstr3bCard key={folder} folder={folder} files={folderDocs} purchasesFile={doc(folder, "purchases.json")?.body}
          gstin={business.gstin ?? ""} businessName={business.tradeName || business.legalName || profileName(active)} />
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

    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border border-hairline p-5"><p className="text-sm text-muted">{label}</p><p className="mt-1 text-2xl font-semibold">{value}</p></div>;
}

// S97: whatever is inside a card scrolls sideways INSIDE the card when it is wider than the screen (a table with a
// long customer name on a phone); before, it pushed the whole page sideways. The title wraps instead of running off.
function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="min-w-0 rounded-2xl border border-hairline p-5"><h2 className="mb-3 text-lg font-medium [overflow-wrap:anywhere]">{title}</h2><div className="overflow-x-auto">{children}</div></section>;
}

function SimpleTable({ rows, cols }: { rows: Array<Record<string, unknown>>; cols: Array<[string, string]> }) {
  if (rows.length === 0) return <p className="text-sm text-muted">Nothing here yet. Items made in the app appear after the phone syncs.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-muted"><tr>{cols.map(([, h]) => <th key={h} className="py-2 pr-3">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={text(r.id) || String(i)} className="border-t border-hairline">{cols.map(([k]) => <td key={k} className="py-2 pr-3">{text(r[k])}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

// S97: "min-w-0 max-w-full" - a dropdown is as wide as its longest choice, so one long account or customer name made
// the dropdown, the form around it and then the whole page wider than a phone. A field now never outgrows its place.
const input = "min-w-0 max-w-full rounded-xl border border-hairline bg-surface px-3 py-2 text-foreground outline-none focus:border-primary";

function AddEntry({ profile, accounts, onDone }: { profile: Profile; accounts: Account[]; onDone: () => void }) {
  const [type, setType] = useState<"income" | "expense">("expense");
  // S106: an owner can write home money from the business; it carries no business tag, as in the app.
  const [home, setHome] = useState(false);
  const [amount, setAmount] = useState("");
  const [accountId, setAccountId] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(() => localToday());
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function save() {
    const paise = rupeesToPaise(amount);
    if (!paise) { setMsg("Enter an amount."); return; }
    if (!accountId) { setMsg("Choose an account."); return; }
    setBusy(true); setMsg(null);
    try {
      const res = await api("financial-events", { method: "POST", body: {
        type, amount: paise, accountId, note: note.trim() || undefined,
        occurredAt: new Date(`${date}T12:00:00`).toISOString(), tags: home ? undefined : tagsFor(profile),
      } });
      if (res.status < 300) { setHome(false); setAmount(""); setNote(""); setMsg("Saved. It reaches the phone on its next sync."); onDone(); }
      else setMsg("Could not save.");
    } catch (err) { if (err instanceof SignedOut) window.location.href = "/app/login"; else setMsg("No connection."); }
    finally { setBusy(false); }
  }
  return (
    <Card title={`Add an entry to ${home ? "Personal" : profileName(profile)}`}>
      {isBusiness(profile) ? (
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Whose money is this?">
          {([[false, profileName(profile)], [true, "Personal"]] as const).map(([value, label]) => (
            <button key={label} type="button" aria-pressed={home === value} onClick={() => setHome(value)} className={`rounded-xl border px-4 py-2 text-sm ${home === value ? "border-primary bg-primary text-black" : "border-hairline text-muted"}`}>{label}</button>
          ))}
          {home ? <p className="w-full text-xs text-muted">Goes into Personal. It will not change the business&apos;s profit.</p> : null}
        </div>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <select value={type} onChange={(e) => setType(e.target.value as "income" | "expense")} className={input}><option value="expense">Money out (expense)</option><option value="income">Money in (income)</option></select>
        <input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount (₹)" inputMode="decimal" className={input} />
        <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className={input}>
          <option value="">Account...</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={input} />
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" maxLength={200} className={`${input} sm:col-span-2`} />
      </div>
      {msg ? <p className="mt-2 text-sm text-muted">{msg}</p> : null}
      <button disabled={busy} onClick={() => void save()} className="mt-3 rounded-xl bg-primary px-4 py-2 font-medium text-black disabled:opacity-60">Save entry</button>
    </Card>
  );
}

function AddCustomer({ profile, partyMap, mapRev, known, onDone }: { known: readonly string[]; profile: Profile; partyMap: Record<string, string>; mapRev: number; onDone: () => void }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  async function save() {
    if (name.trim().length < 2) { setMsg("Enter a name."); return; }
    try {
      const res = await api<Party>("merchant-khata/parties", { method: "POST", body: { name: name.trim().slice(0, 80), partyType: "customer", phone: phone.trim() || undefined } });
      if (res.status >= 300) { setMsg("Could not add."); return; }
      // A new customer belongs to the profile it was added in, exactly as in the app; a name already known keeps its place.
      if ((isBusiness(profile) && !isLegacy(profile)) || (!known.includes(res.data.id) && !partyMap[res.data.id])) {
        await saveDoc("_user", "party-profiles.json", { ...partyMap, [res.data.id]: profile.id }, mapRev, partyMap);
      }
      setName(""); setPhone(""); setMsg("Added."); onDone();
    } catch (err) { if (err instanceof SignedOut) window.location.href = "/app/login"; else setMsg("No connection."); }
  }
  return (
    <Card title="Add a customer">
      <div className="grid gap-3 sm:grid-cols-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" maxLength={80} className={input} />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (optional)" inputMode="tel" maxLength={15} className={input} />
      </div>
      {msg ? <p className="mt-2 text-sm text-muted">{msg}</p> : null}
      <button onClick={() => void save()} className="mt-3 rounded-xl bg-primary px-4 py-2 font-medium text-black">Add customer</button>
    </Card>
  );
}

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

function AddTrip({ profile, vehicles, customers, accounts, drivers, file, rev, folder, onDone }: {
  profile: Profile; vehicles: Array<{ id: string; number?: string }>; customers: Party[]; accounts: Account[]; drivers: Array<{ id: string; name: string }>; file: unknown; rev: number; folder: string; onDone: () => void;
}) {
  const blank: TripInput = { date: localToday(), vehicleId: "", customerId: "", customerName: "", from: "", to: "", material: "", quantity: "", unit: "ton", rate: "", freight: "", freightMode: "credit", accountId: "", rst: "", challan: "", driverId: "", advance: "" };
  const [t, setT] = useState<TripInput>(blank);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<TripInput>) => setT({ ...t, ...patch });
  const problems: Record<string, string> = { route: "Enter from and to.", freight: "Enter the freight.", creditNeedsCustomer: "Freight on credit needs a customer.", account: "Choose the account the money came into or went from.", advance: "Enter the advance as a number.", advanceNeedsDriver: "An advance needs the driver." };
  async function save() {
    const p = tripProblem(t);
    if (p) { setMsg(problems[p] ?? "Check the trip."); return; }
    setBusy(true); setMsg(null);
    try {
      const saved = await saveFresh(folder, "trips.json", file, rev, (f) => {
        const built = buildTrip(t, fileSeq(f), profile);
        return { next: { ...((f as object) ?? {}), nextSeq: fileSeq(f) + 1, trips: [...fileList(f, "trips"), built.trip] }, result: built };
      });
      if (!saved) { setMsg("Could not save the trip."); return; }
      const { trip, entries } = saved;
      const ok = await pushEntries(entries);
      setT(blank);
      setMsg(ok ? `Trip ${String(trip.number)} saved. It reaches the phone on its next sync.` : `Trip ${String(trip.number)} saved, but its freight entry was refused. Add it in the app.`);
      onDone();
    } catch (err) { if (err instanceof SignedOut) window.location.href = "/app/login"; else setMsg("No connection."); }
    finally { setBusy(false); }
  }
  return (
    <Card title="Add a trip">
      <div className="grid gap-3 sm:grid-cols-3">
        <input type="date" value={t.date} onChange={(e) => set({ date: e.target.value })} className={input} />
        <select value={t.vehicleId} onChange={(e) => set({ vehicleId: e.target.value })} className={input}>
          <option value="">Truck...</option>{vehicles.map((v) => <option key={v.id} value={v.id}>{v.number ?? v.id}</option>)}
        </select>
        <select value={t.customerId} onChange={(e) => { const c = customers.find((x) => x.id === e.target.value); set({ customerId: e.target.value, customerName: c?.name ?? "" }); }} className={input}>
          <option value="">Customer...</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <input value={t.from} onChange={(e) => set({ from: e.target.value })} placeholder="From" maxLength={60} className={input} />
        <input value={t.to} onChange={(e) => set({ to: e.target.value })} placeholder="To" maxLength={60} className={input} />
        <input value={t.material} onChange={(e) => set({ material: e.target.value })} placeholder="Material" maxLength={40} className={input} />
        <input value={t.quantity} onChange={(e) => set({ quantity: e.target.value })} placeholder="Quantity" inputMode="decimal" className={input} />
        <input value={t.rate} onChange={(e) => set({ rate: e.target.value })} placeholder="Rate (₹)" inputMode="decimal" className={input} />
        <input value={t.freight} onChange={(e) => set({ freight: e.target.value })} placeholder="Freight (₹)" inputMode="decimal" className={input} />
        <select value={t.freightMode} onChange={(e) => set({ freightMode: e.target.value as TripInput["freightMode"] })} className={input}>
          <option value="credit">Freight on credit (customer owes)</option><option value="received">Freight received now</option><option value="later">Decide later</option>
        </select>
        <select value={t.driverId} onChange={(e) => set({ driverId: e.target.value })} className={input}>
          <option value="">Driver (optional)...</option>{drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <input value={t.advance} onChange={(e) => set({ advance: e.target.value })} placeholder="Advance to driver (₹, optional)" inputMode="decimal" className={input} />
        {t.freightMode === "received" || (rupeesToPaise(t.advance) ?? 0) > 0 ? (
          <select value={t.accountId} onChange={(e) => set({ accountId: e.target.value })} className={input}>
            <option value="">Account (freight in / advance out)...</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        ) : null}
        <input value={t.rst} onChange={(e) => set({ rst: e.target.value })} placeholder="RST no (optional)" maxLength={20} className={input} />
      </div>
      {msg ? <p className="mt-2 text-sm text-muted">{msg}</p> : null}
      <button disabled={busy} onClick={() => void save()} className="mt-3 rounded-xl bg-primary px-4 py-2 font-medium text-black disabled:opacity-60">Save trip</button>
    </Card>
  );
}

function AddBill({ profile, customers, file, rev, folder, onDone, trips, vehicles }: {
  profile: Profile; customers: Party[]; file: unknown; rev: number; folder: string; onDone: () => void; trips: TripRecord[]; vehicles: Array<{ id: string; number?: string }>;
}) {
  const today = localToday();
  const emptyLine: BillLineInput = { date: today, rst: "", vehicle: "", place: "", material: "", quantity: "", unit: "ton", rate: "" };
  const [customerId, setCustomerId] = useState("");
  const [date, setDate] = useState(today);
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<BillLineInput[]>([emptyLine]);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const total = lines.reduce((s, l) => s + (linePaise(l) ?? 0), 0);
  const setLine = (i: number, patch: Partial<BillLineInput>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  async function save() {
    const customer = customers.find((c) => c.id === customerId);
    if (!customer) { setMsg("Choose the customer."); return; }
    if (total <= 0) { setMsg("Add at least one line with quantity and rate."); return; }
    setBusy(true); setMsg(null);
    try {
      const saved = await saveFresh(folder, "supply-bills.json", file, rev, (f) => {
        const built = buildBill({ date, customerId, customerName: customer.name, notes, lines }, fileSeq(f), profile);
        return { next: { ...((f as object) ?? {}), nextSeq: fileSeq(f) + 1, bills: [...fileList(f, "bills"), built.bill] }, result: built };
      });
      if (!saved) { setMsg("Could not save the bill."); return; }
      const { bill, entry } = saved;
      const ok = await pushEntries([entry]);
      setLines([emptyLine]); setNotes("");
      setMsg(ok ? `Bill ${bill.number} saved and added to ${customer.name}'s khata.` : `Bill ${bill.number} saved, but the khata entry was refused. Add it in the app.`);
      onDone();
    } catch (err) { if (err instanceof SignedOut) window.location.href = "/app/login"; else setMsg("No connection."); }
    finally { setBusy(false); }
  }
  return (
    <Card title="Make a supply bill">
      <div className="grid gap-3 sm:grid-cols-3">
        <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className={input}>
          <option value="">Customer...</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={input} />
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes (optional)" maxLength={300} className={input} />
      </div>
      <div className="mt-4 grid gap-2">
        {lines.map((l, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-8">
            <input type="date" value={l.date} onChange={(e) => setLine(i, { date: e.target.value })} className={input} />
            <input value={l.rst} onChange={(e) => setLine(i, { rst: e.target.value })} placeholder="RST" maxLength={20} className={input} />
            <input value={l.vehicle} onChange={(e) => setLine(i, { vehicle: e.target.value })} placeholder="Truck no" maxLength={20} className={input} />
            <input value={l.place} onChange={(e) => setLine(i, { place: e.target.value })} placeholder="Place" maxLength={40} className={input} />
            <input value={l.material} onChange={(e) => setLine(i, { material: e.target.value })} placeholder="Material" maxLength={40} className={input} />
            <input value={l.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} placeholder="Qty (ton)" inputMode="decimal" className={input} />
            <input value={l.rate} onChange={(e) => setLine(i, { rate: e.target.value })} placeholder="Rate" inputMode="decimal" className={input} />
            <p className="self-center text-right text-sm">{linePaise(l) !== null ? formatRupees(linePaise(l) as number) : "-"}</p>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button onClick={() => setLines([...lines, { ...emptyLine, date: lines[lines.length - 1]?.date ?? today }])} className="rounded-xl border border-hairline px-4 py-2 text-sm">+ Line</button>
        {customerId ? (() => {
          const onBill = new Set(lines.map((l) => l.tripId).filter(Boolean));
          const ready = tripsToBill(trips, fileList(file, "bills") as Array<{ status?: string; lines?: Array<{ tripId?: string }> }>, customerId).filter((t) => !onBill.has(t.id));
          const numberOf = (id?: string) => vehicles.find((v) => v.id === id)?.number ?? "";
          return ready.length > 0 ? (
            <button onClick={() => setLines([...lines.filter((l) => linePaise(l) !== null || l.tripId), ...ready.map((t) => lineFromTrip(t, numberOf(t.vehicleId)))])}
              className="rounded-xl border border-primary px-4 py-2 text-sm text-primary">Bring in {ready.length} finished trip{ready.length === 1 ? "" : "s"}</button>
          ) : null;
        })() : null}
        <p className="text-sm">Total <b>{formatRupees(total)}</b></p>
      </div>
      {msg ? <p className="mt-2 text-sm text-muted">{msg}</p> : null}
      <button disabled={busy} onClick={() => void save()} className="mt-3 rounded-xl bg-primary px-4 py-2 font-medium text-black disabled:opacity-60">Save bill</button>
    </Card>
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
/** A signed amount with the minus before the rupee sign: -₹2,200.00, not ₹-2,200.00. */
const signedRupees = (paise: number) => (paise < 0 ? `-${formatRupees(-paise)}` : formatRupees(paise));

function Report({ profile, entries }: { profile: Profile; entries: Entry[] }) {
  const months = lastMonths(localToday(), 6);
  const [month, setMonth] = useState(months[months.length - 1] ?? "");
  const trend = monthTrend(entries, months);
  const point = trend.find((p) => p.month === month) ?? { month, inPaise: 0, outPaise: 0 };
  const lent = entries.filter((e) => monthOf(e.occurredAt) === month && (e.type === "lend" || e.type === "borrow_repayment")).reduce((s, e) => s + e.amount, 0);
  const big = biggestSpends(entries, month);
  const peak = Math.max(1, ...trend.map((p) => Math.max(p.inPaise, p.outPaise)));

  function print() {
    const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
    const rows = trend.map((p) => `<tr><td>${monthName(p.month)}</td><td style="text-align:right">${formatRupees(p.inPaise)}</td><td style="text-align:right">${formatRupees(p.outPaise)}</td><td style="text-align:right">${signedRupees(p.inPaise - p.outPaise)}</td></tr>`).join("");
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Profile report</title><style>body{font-family:Arial,sans-serif;margin:28px;color:#111}td,th{padding:6px;border-bottom:1px solid #eee;text-align:left}table{width:100%;border-collapse:collapse}</style></head><body>
<h1 style="margin:0">Profile report</h1><p style="color:#666">${esc(profileName(profile))} · ${monthName(month)}</p>
<p>Earned: <b>${formatRupees(point.inPaise)}</b> · Spent: <b>${formatRupees(point.outPaise)}</b> · Left: <b>${signedRupees(point.inPaise - point.outPaise)}</b></p>
<h3>Last six months</h3><table><tr><th></th><th style="text-align:right">Earned</th><th style="text-align:right">Spent</th><th style="text-align:right">Left</th></tr>${rows}</table>
<p style="margin-top:24px;font-size:10px;color:#6b7280">Made with <b style="color:#0b2a5b;letter-spacing:2px">AQVIK</b> · free money &amp; business app · aqvik.com</p>
</body></html>`;
    const w = window.open("", "_blank");
    if (w) { w.document.open(); w.document.write(html); w.document.close(); w.focus(); w.print(); }
  }

  return (
    <div className="grid gap-6 [&>*]:min-w-0">
      <div className="-mx-1 flex gap-2 overflow-x-auto whitespace-nowrap px-1">
        {months.slice().reverse().map((m) => (
          <button key={m} onClick={() => setMonth(m)} className={`shrink-0 rounded-full border px-3 py-1 text-sm ${m === month ? "border-primary bg-primary text-black" : "border-hairline"}`}>{monthName(m)}</button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Earned" value={formatRupees(point.inPaise)} />
        <Stat label="Spent" value={formatRupees(point.outPaise)} />
        <Stat label="Left" value={signedRupees(point.inPaise - point.outPaise)} />
      </div>
      {lent > 0 ? <p className="text-sm text-muted">Lent or repaid this month (not spending): {formatRupees(lent)}</p> : null}
      {big.length > 0 ? (
        <Card title="Biggest spends">
          <table className="w-full text-sm"><tbody>
            {big.map((e, i) => <tr key={e.id ?? i} className="border-t border-hairline"><td className="py-2">{dayOf(e.occurredAt)}</td><td className="max-w-[28ch] truncate">{e.note ?? ""}</td><td className="text-right">{formatRupees(e.amount)}</td></tr>)}
          </tbody></table>
        </Card>
      ) : null}
      <Card title="Last six months">
        <div className="grid gap-3">
          {trend.map((p) => (
            <div key={p.month} className="grid gap-1">
              <p className={`text-xs ${p.month === month ? "text-foreground" : "text-muted"}`}>{monthName(p.month)} · left {signedRupees(p.inPaise - p.outPaise)}</p>
              <div className="h-1.5 rounded bg-emerald-400" style={{ width: `${Math.round((p.inPaise / peak) * 100)}%` }} />
              <div className="h-1.5 rounded bg-red-400" style={{ width: `${Math.round((p.outPaise / peak) * 100)}%` }} />
            </div>
          ))}
          <p className="text-xs text-muted">Green: earned. Red: spent.</p>
        </div>
      </Card>
      <button onClick={print} className="justify-self-start rounded-xl bg-primary px-4 py-2 font-medium text-black">Print / PDF</button>
    </div>
  );
}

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
                    <td className="py-2">{j.number}</td><td>{j.customerName}</td><td className="max-w-[24ch] truncate">{j.title}</td>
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

/* ---- S79: a contractor's sites, from the app's "sites.json"; hazri can be marked here (the app's "site-hazri.json"). ---- */
function Sites({ folder, sitesFile, hazriFile, hazriRev, entries, onDone }: {
  folder: string; sitesFile: unknown; hazriFile: unknown; hazriRev: number; entries: Entry[]; onDone: () => void;
}) {
  const sites = parseSites(sitesFile);
  const hazri = parseHazri(hazriFile);
  const today = localToday();
  const [openId, setOpenId] = useState<string | null>(null);
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const open = sites.find((x) => x.id === openId) ?? null;
  const MARK: Record<HazriMark, string> = { P: "Full day", H: "Half day", A: "Absent" };

  async function mark(siteId: string, staffId: string, m: HazriMark) {
    setBusy(true); setMsg(null);
    try {
      const current = parseHazri(hazriFile)[siteId]?.[date]?.[staffId];
      const ok = await saveFresh(folder, "site-hazri.json", hazriFile, hazriRev, (f) => ({ next: withHazriIn(f, siteId, date, staffId, current === m ? null : m), result: true }));
      setMsg(ok ? null : "Could not save."); onDone();
    } catch (err) { if (err instanceof SignedOut) window.location.href = "/app/login"; else setMsg("No connection."); }
    finally { setBusy(false); }
  }

  if (sites.length === 0) {
    return <Card title="Sites"><p className="text-sm text-muted">No sites yet. Add a site in the AQVIK app; its expenses, running bills, payments and labour hazri show here.</p></Card>;
  }
  const ordered = [...sites].sort((a, b) => (a.status === b.status ? b.startDate.localeCompare(a.startDate) : a.status === "running" ? -1 : 1));
  return (
    <div className="grid gap-6 [&>*]:min-w-0">
      <Card title={`Sites (${sites.length})`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted"><tr><th className="py-2">Site</th><th>Client</th><th className="text-right">Billed + received</th><th className="text-right">Spent</th><th className="text-right">Wages owed</th><th className="text-right">Profit</th><th /></tr></thead>
            <tbody>
              {ordered.map((site) => {
                const m = siteMoney(site, entries, hazri);
                return (
                  <tr key={site.id} className="border-t border-hairline">
                    <td className="py-2">{site.name}{site.status === "done" ? " (finished)" : ""}</td><td>{site.clientName || "-"}</td>
                    <td className="text-right">{formatRupees(m.earnedPaise)}</td><td className="text-right">{formatRupees(m.spentPaise)}</td>
                    <td className="text-right">{formatRupees(m.labourDuePaise)}</td>
                    <td className={`text-right ${m.profitPaise < 0 ? "text-red-400" : ""}`}>{formatRupees(m.profitPaise)}</td>
                    <td className="text-right"><button className="text-primary" onClick={() => setOpenId(openId === site.id ? null : site.id)}>{openId === site.id ? "Close" : "Open"}</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      {open ? (() => {
        const m = siteMoney(open, entries, hazri);
        const lines = workerLines(open, hazri, entries);
        const day = hazri[open.id]?.[date] ?? {};
        return (
          <Card title={open.name}>
            <div className="mb-4 grid gap-3 sm:grid-cols-3">
              <Stat label="Received from client" value={formatRupees(m.receivedPaise)} />
              <Stat label="Running bills (credit)" value={formatRupees(m.billedPaise)} />
              <Stat label={m.contractLeftPaise === null ? "Spent" : "Still to bill on contract"} value={formatRupees(m.contractLeftPaise === null ? m.spentPaise : m.contractLeftPaise)} />
            </div>
            <label className="mb-3 grid max-w-xs gap-1 text-xs text-muted">Hazri for<input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value || today)} className={input} /></label>
            {lines.length === 0 ? <p className="text-sm text-muted">No labour on this site yet. Add workers to the site in the AQVIK app.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-muted"><tr><th className="py-2">Name</th><th>{date === today ? "Today" : date}</th><th className="text-right">Days</th><th className="text-right">Earned</th><th className="text-right">Paid</th><th className="text-right">Due</th></tr></thead>
                  <tbody>
                    {lines.map((l) => (
                      <tr key={l.worker.staffId} className="border-t border-hairline">
                        <td className="py-2">{l.worker.name}</td>
                        <td className="whitespace-nowrap">
                          {(["P", "H", "A"] as HazriMark[]).map((mk) => (
                            <button key={mk} disabled={busy} onClick={() => void mark(open.id, l.worker.staffId, mk)}
                              className={`mr-1 rounded-full border px-3 py-1 text-xs ${day[l.worker.staffId] === mk ? "border-primary bg-primary text-black" : "border-hairline"}`}>{MARK[mk]}</button>
                          ))}
                        </td>
                        <td className="text-right">{daysText(l.halves)}</td><td className="text-right">{formatRupees(l.earnedPaise)}</td>
                        <td className="text-right">{formatRupees(l.paidPaise)}</td><td className="text-right">{formatRupees(Math.max(0, l.duePaise))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {msg ? <p className="mt-2 text-sm text-red-400">{msg}</p> : null}
            <p className="mt-3 text-xs text-muted">Wages and running bills are written from the AQVIK app, so they land in the khata and the books together.</p>
          </Card>
        );
      })() : null}
    </div>
  );
}

/* ---- S75: the milk register (dairy profiles), read from the app's dairy files. Bills are made in the app. ---- */
function Milk({ members: membersFile, month: thisMonth, monthDoc }: { members: unknown; month: string; monthDoc: (month: string) => unknown }) {
  const [month, setMonth] = useState(thisMonth);
  const { members, bills } = parseMembers(membersFile);
  const rows = monthRows(members, bills, parseEntries(monthDoc(month)));
  const sold = rows.filter((r) => r.member.direction === "sell");
  const bought = rows.filter((r) => r.member.direction === "buy");
  const milk = (list: typeof rows) => quantity({ ml: sum(list, "ml"), grams: sum(list, "grams") });
  const sum = (list: typeof rows, key: "ml" | "grams" | "amountPaise" | "openPaise") => list.reduce((s, r) => s + r[key], 0);
  const table = (title: string, list: typeof rows) => (
    <Card title={title}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-muted"><tr><th className="py-2">Name</th><th className="text-right">Days</th><th className="text-right">Milk</th><th className="text-right">Amount</th><th className="text-right">Not billed</th><th>Last bill up to</th></tr></thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.member.partyId} className="border-t border-hairline">
                <td className="py-2">{r.member.name}{r.member.active ? "" : " (stopped)"}{r.split ? <span className="block text-xs text-muted">{`Cow ${r.split.cow} · Buffalo ${r.split.buffalo}`}</span> : null}</td><td className="text-right">{r.days}</td>
                <td className="text-right">{quantity(r)}</td><td className="text-right">{formatRupees(r.amountPaise)}</td>
                <td className="text-right">{formatRupees(r.openPaise)}</td><td>{r.lastBillTo || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
  return (
    <div className="grid gap-6 [&>*]:min-w-0">
      <label className="grid max-w-xs gap-1 text-xs text-muted">Month<input type="month" value={month} max={thisMonth} onChange={(e) => setMonth(e.target.value || thisMonth)} className={input} /></label>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Milk sold" value={milk(sold)} />
        <Stat label="Sales this month" value={formatRupees(sum(sold, "amountPaise"))} />
        <Stat label="Milk bought" value={`${milk(bought)} · ${formatRupees(sum(bought, "amountPaise"))}`} />
      </div>
      {rows.length === 0 ? <Card title="Milk"><p className="text-sm text-muted">No milk written for this month. The morning and evening round is kept in the AQVIK app; bills are made there and go to the khata.</p></Card> : null}
      {sold.length > 0 ? table("Customers", sold) : null}
      {bought.length > 0 ? table("Farmers", bought) : null}
    </div>
  );
}

/* ---- S95: a commission agent's sale pattis, as written in the app: what each farmer is to get, each buyer is to pay, and the agent's earning. ---- */
function Pattis({ file, today }: { file: unknown; today: string }) {
  const pattis = orderPattis(parsePattis(file));
  const day = pattiTotals(pattis, today);
  const month = pattiTotals(pattis, today.slice(0, 7));
  return (
    <div className="grid gap-6 [&>*]:min-w-0">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Earned this month" value={formatRupees(month.earningPaise)} />
        <Stat label={`Sold this month (${month.count} patti${month.count === 1 ? "" : "s"})`} value={formatRupees(month.grossPaise)} />
        <Stat label={`Today (${day.count})`} value={formatRupees(day.grossPaise)} />
      </div>
      <Card title={`Sale pattis (${pattis.length})`}>
        <p className="text-sm text-muted">What a farmer is still owed and what a buyer still owes is on the Customers tab, the same khata the app shows. Write and cancel pattis in the app.</p>
        {pattis.length === 0 ? (
          <p className="text-sm text-muted">No patti yet. Write a sale patti in the AQVIK app for each lot sold; it shows here.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted"><tr><th className="py-2">Patti</th><th>Farmer → buyer</th><th className="text-right">Lot</th><th className="text-right">Farmer gets</th><th className="text-right">Buyer pays</th><th className="text-right">Earning</th></tr></thead>
              <tbody>
                {pattis.slice(0, 200).map((p) => (
                  <tr key={p.id} className={`border-t border-hairline align-top ${p.status === "cancelled" ? "text-muted line-through" : ""}`}>
                    <td className="py-2">{p.number}<br /><span className="text-xs text-muted">{p.date.slice(8, 10)}/{p.date.slice(5, 7)}{p.status === "cancelled" ? " · cancelled" : ""}</span></td>
                    <td>{p.farmerName} → {p.buyerName}<br /><span className="text-xs text-muted">{p.items}</span></td>
                    <td className="text-right">{formatRupees(p.grossPaise)}</td><td className="text-right">{formatRupees(p.farmerNetPaise)}</td>
                    <td className="text-right">{formatRupees(p.buyerTotalPaise)}</td><td className="text-right">{formatRupees(p.buyerTotalPaise - p.farmerNetPaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

/* ---- S89: bookings with what each has received, from the entries tagged with it. Bookings and payments are written in the app. ---- */
function Bookings({ file, entries }: { file: unknown; entries: Entry[] }) {
  const { bookings } = parseBookings(file);
  const rows = orderBookings(bookings).map((b) => ({ b, m: bookingMoney(b, entries) }));
  const live = rows.filter((r) => r.b.status !== "cancelled");
  const due = live.reduce((s, r) => s + r.m.balancePaise, 0);
  return (
    <div className="grid gap-6 [&>*]:min-w-0">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Still to come" value={formatRupees(due)} />
        <Stat label="Open bookings" value={String(rows.filter((r) => r.b.status === "booked" || r.b.status === "running").length)} />
        <Stat label="Received on all bookings" value={formatRupees(live.reduce((s, r) => s + Math.max(0, r.m.receivedPaise), 0))} />
      </div>
      <Card title={`Bookings (${bookings.length})`}>
        {rows.length === 0 ? (
          <p className="text-sm text-muted">No booking yet. Write bookings in the AQVIK app with the date, the amount and the advance; the balance shows here.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted"><tr><th className="py-2">Booking</th><th>Dates</th><th>Status</th><th className="text-right">Total</th><th className="text-right">Received</th><th className="text-right">Balance</th></tr></thead>
              <tbody>
                {rows.map(({ b, m }) => (
                  <tr key={b.id} className="border-t border-hairline align-top">
                    <td className="py-2">{b.name}<br /><span className="text-xs text-muted">{b.number} · {b.title}</span></td>
                    <td>{bookingDates(b)}</td><td>{bookingStatus(b)}</td>
                    <td className="text-right">{formatRupees(m.totalPaise)}</td><td className="text-right">{formatRupees(m.receivedPaise)}</td>
                    <td className={`text-right ${m.balancePaise > 0 ? "text-amber-400" : "text-muted"}`}>{m.balancePaise > 0 ? formatRupees(m.balancePaise) : "paid"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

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

/* ---- S86: a farmer's crops, with each crop's money from its tagged entries. Costs and sales are written in the app. ---- */
function Crops({ file, entries }: { file: unknown; entries: Entry[] }) {
  const crops = parseCrops(file);
  const rows = crops.map((crop) => ({ crop, m: cropMoney(crop.id, entries) }));
  const total = rows.reduce((s, r) => ({ sold: s.sold + r.m.soldPaise, cost: s.cost + r.m.costPaise, profit: s.profit + r.m.profitPaise }), { sold: 0, cost: 0, profit: 0 });
  return (
    <div className="grid gap-6 [&>*]:min-w-0">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Sold (all crops)" value={formatRupees(total.sold)} />
        <Stat label="Cost (all crops)" value={formatRupees(total.cost)} />
        <Stat label={total.profit < 0 ? "Loss so far" : "Profit"} value={formatRupees(Math.abs(total.profit))} />
      </div>
      <Card title={`Crops (${crops.length})`}>
        {rows.length === 0 ? (
          <p className="text-sm text-muted">No crop yet. Add crops in the AQVIK app and write each cost and mandi sale on them; every crop&apos;s profit shows here.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted"><tr><th className="py-2">Crop</th><th className="text-right">Sold</th><th className="text-right">Cost</th><th className="text-right">Profit</th><th className="text-right">Per unit of land</th></tr></thead>
              <tbody>
                {rows.map(({ crop, m }) => {
                  const each = perArea(m.profitPaise, crop.area);
                  return (
                    <tr key={crop.id} className="border-t border-hairline align-top">
                      <td className="py-2">{crop.name}<br /><span className="text-xs text-muted">{cropLine(crop)}</span></td>
                      <td className="text-right">{formatRupees(m.soldPaise)}{m.toComePaise > 0 ? <><br /><span className="text-xs text-amber-400">{formatRupees(m.toComePaise)} to come</span></> : null}</td>
                      <td className="text-right">{formatRupees(m.costPaise)}{m.onUdhaarPaise > 0 ? <><br /><span className="text-xs text-amber-400">{formatRupees(m.onUdhaarPaise)} on udhaar</span></> : null}</td>
                      <td className={`text-right ${m.soldPaise === 0 ? "text-muted" : m.profitPaise < 0 ? "text-red-400" : "text-emerald-400"}`}>{m.soldPaise === 0 ? "not sold yet" : `${m.profitPaise < 0 ? "-" : ""}${formatRupees(Math.abs(m.profitPaise))}`}</td>
                      <td className="text-right">{m.soldPaise > 0 && each !== null ? `${each < 0 ? "-" : ""}${formatRupees(Math.abs(each))} / ${crop.areaUnit}` : "-"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

/* ---- S85: monthly fees and rent, read from the app's fees file. Charging the month and "money received" are done in the app. ---- */
function Fees({ packId, file, month, pending }: { packId: string; file: unknown; month: string; pending: Record<string, number> }) {
  const words = FEE_WORDS[kindOfPack(packId)];
  const { members, charges } = parseFees(file);
  const rows = feeRows(members, charges, pending, month);
  const s = feesSummary(members, charges, rows, month);
  const stateText = (state: string, paise: number) =>
    state === "due" ? <span className="text-amber-400">{formatRupees(paise)} to come</span> : state === "clear" ? "Paid up" : state === "stopped" ? "Stopped" : "This month not charged yet";
  return (
    <div className="grid gap-6 [&>*]:min-w-0">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Still to come" value={`${formatRupees(s.duePaise)} · ${s.dueCount} ${s.dueCount === 1 ? "person" : "people"}`} />
        <Stat label={`A full month (${s.members} active)`} value={formatRupees(s.monthlyPaise)} />
        <Stat label="Charged this month" value={s.toChargeCount > 0 ? `${formatRupees(s.chargedPaise)} · ${s.toChargeCount} not yet` : formatRupees(s.chargedPaise)} />
      </div>
      <Card title={`${words.people} (${members.length})`}>
        {rows.length === 0 ? (
          <p className="text-sm text-muted">No one is added yet. Add people and what they pay each month in the AQVIK app; the month is charged there with one button and shows here.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted"><tr><th className="py-2">Name</th><th>{words.label}</th><th className="text-right">{words.fee} / month</th><th className="text-right">Status</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.member.partyId} className="border-t border-hairline">
                    <td className="py-2">{r.member.name}</td><td>{r.member.label || "-"}</td>
                    <td className="text-right">{formatRupees(r.member.feePaise)}</td><td className="text-right">{stateText(r.state, r.pendingPaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <p className="text-sm text-muted">What a person owes here is their udhaar balance, the same figure as the Customers tab. Charge the month and mark money received in the app.</p>
    </div>
  );
}

function Purchases({ file }: { file: unknown }) {
  const rows = readPurchases(file);
  const month = localToday().slice(0, 7);
  const m = purchaseMonth(rows, month);
  return (
    <div className="grid gap-6 [&>*]:min-w-0">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Bought this month" value={formatRupees(m.totalPaise)} />
        <Stat label="GST you can claim" value={formatRupees(m.claimableGstPaise)} />
        <Stat label="Still owed to suppliers" value={formatRupees(m.udhaarPaise)} />
      </div>
      <Card title={`Purchases (${rows.length})`}>
        {rows.length === 0 ? <p className="text-sm text-muted">No purchases yet. Enter them in the AQVIK app: it also adds the items to your stock.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted"><tr><th className="py-2">No.</th><th>Date</th><th>Supplier</th><th>Their bill</th><th className="text-right">GST</th><th className="text-right">Total</th></tr></thead>
              <tbody>
                {rows.slice(0, 300).map((r) => (
                  <tr key={r.id} className="border-t border-hairline">
                    <td className="py-2">{r.number}</td><td>{r.date}</td><td>{r.supplierName}{r.mode === "udhaar" ? " (udhaar)" : ""}</td><td>{r.billNumber}</td>
                    <td className="text-right">{formatRupees(r.gstPaise)}</td><td className="text-right">{formatRupees(r.totalPaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-xs text-muted">GST can be claimed only on bills from suppliers with a GSTIN. To add a purchase, use the app, so the stock moves too.</p>
      </Card>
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
                      <td className="py-2">{s.name}</td>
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
