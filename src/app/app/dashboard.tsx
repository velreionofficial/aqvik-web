"use client";

/**
 * AQVIK on the web (S42-S44): the signed-in person's profiles, money and
 * business, read from the same account as the app, plus adding entries and
 * customers and editing business details. Every call goes through this
 * site's own /api/app/proxy (tokens never reach the page).
 */
import { useCallback, useEffect, useMemo, useState } from "react";

import { billHtml, billTotalPaise, type Bill, type Business } from "@/lib/app/billPrint";
import { buildBill, buildTrip, linePaise, pushBody, tripProblem, type BillLineInput, type PlannedEntry, type TripInput } from "@/lib/app/business";
import {
  accountInProfile, docFolder, formatRupees, inProfile, isBusiness, isLegacy, mergeDocs, parseProfiles, partyInProfile,
  profileName, rupeesToPaise, tagsFor, type Profile,
} from "@/lib/app/profiles";

type Doc = { profileId: string; name: string; rev: number; updatedAt: string; body: unknown };
type Account = { id: string; name: string; currentBalance: number; isActive?: boolean };
type Entry = { id: string; type: string; amount: number; accountId?: string; note?: string; occurredAt: string; tags?: string[] | string | null };
type Party = { id: string; name: string; phone?: string; partyType?: string; netPaise?: number };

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
async function saveDoc(folder: string, name: string, body: unknown, baseRev: number): Promise<Doc | null> {
  const path = `profile-docs/${folder}/${name}`;
  let res = await api<Doc>(path, { method: "PUT", body: { body, baseRev, savedBy: "web" } });
  if (res.status === 409) {
    const current = await api<Doc>(path);
    const merged = current.status === 200 ? mergeDocs(body, current.data.body) : body;
    res = await api<Doc>(path, { method: "PUT", body: { body: merged, baseRev: current.status === 200 ? current.data.rev : 0, savedBy: "web" } });
  }
  return res.status < 300 ? res.data : null;
}

const TABS = ["Overview", "Entries", "Customers", "Trips", "Bills", "Vehicles", "Business"] as const;
type Tab = (typeof TABS)[number];
const monthKey = (iso: string) => iso.slice(0, 7);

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
      const d = await api<Doc[]>("profile-docs");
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
  const accountMap = (doc("_user", "account-profiles.json")?.body ?? {}) as Record<string, string>;
  const partyMap = (doc("_user", "party-profiles.json")?.body ?? {}) as Record<string, string>;
  const folder = docFolder(active);
  const list = <T,>(name: string, key?: string): T[] => {
    const b = doc(folder, name)?.body;
    const v = key && b && typeof b === "object" && !Array.isArray(b) ? (b as Record<string, unknown>)[key] : b;
    return Array.isArray(v) ? (v as T[]) : [];
  };
  const tripsDoc = doc(folder, "trips.json");
  const billsDoc = doc(folder, "supply-bills.json");
  const vehicles = list<{ id: string; number?: string }>("vehicles.json");
  // Photos: which entry has which photo files (the app's photos.json in this profile's folder).
  const photoIndex = (doc(folder, "photos.json")?.body ?? {}) as Record<string, Array<{ file?: string }>>;

  const myAccounts = accounts.filter((a) => a.isActive !== false && (!multi || accountInProfile(a.id, accountMap, active, ids)));
  const myEntries = entries.filter((e) => !multi || inProfile(e.tags ?? null, active));
  const myParties = parties.filter((p) => p.partyType !== "supplier" && (!multi || partyInProfile(p.id, partyMap, active, ids)));
  const thisMonth = monthKey(new Date().toISOString());
  const monthIn = myEntries.filter((e) => e.type === "income" && monthKey(e.occurredAt) === thisMonth).reduce((s, e) => s + e.amount, 0);
  const monthOut = myEntries.filter((e) => e.type === "expense" && monthKey(e.occurredAt) === thisMonth).reduce((s, e) => s + e.amount, 0);
  const balance = myAccounts.reduce((s, a) => s + (Number(a.currentBalance) || 0), 0);
  const business = (doc(folder, "business.json")?.body ?? {}) as Business;

  async function logout() {
    await fetch("/api/app/logout", { method: "POST" });
    window.location.href = "/app/login";
  }

  if (loading) return <p className="text-muted">Loading your AQVIK...</p>;
  if (error) return <p className="text-red-400">{error}</p>;

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {profiles.map((p) => (
            <button key={p.id} onClick={() => setActiveId(p.id)}
              className={`rounded-full border px-4 py-1.5 text-sm ${p.id === active.id ? "border-primary bg-primary text-black" : "border-hairline text-foreground hover:bg-surface"}`}>
              {profileName(p)}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <button onClick={() => void load()} className="rounded-full border border-hairline px-4 py-1.5 text-sm hover:bg-surface">Refresh</button>
          <button onClick={() => void logout()} className="rounded-full border border-hairline px-4 py-1.5 text-sm hover:bg-surface">Sign out</button>
        </div>
      </div>

      <nav className="flex flex-wrap gap-1 border-b border-hairline">
        {TABS.filter((t) => isBusiness(active) || ["Overview", "Entries", "Customers"].includes(t)).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-3 py-2 text-sm ${tab === t ? "border-b-2 border-primary text-foreground" : "text-muted"}`}>{t}</button>
        ))}
      </nav>

      {tab === "Overview" ? (
        <div className="grid gap-6">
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
          <AddEntry profile={active} accounts={myAccounts} onDone={load} />
        </div>
      ) : null}

      {tab === "Entries" ? (
        <Card title={`Entries (${myEntries.length})`}>
          <table className="w-full text-sm">
            <thead className="text-left text-muted"><tr><th className="py-2">Date</th><th>Type</th><th>Note</th><th className="text-right">Amount</th><th /></tr></thead>
            <tbody>
              {myEntries.slice(0, 300).map((e) => (
                <tr key={e.id} className="border-t border-hairline">
                  <td className="py-2">{e.occurredAt.slice(0, 10)}</td><td>{e.type}</td><td className="max-w-[24ch] truncate">{e.note ?? ""}</td>
                  <td className={`text-right ${e.type === "income" ? "text-emerald-400" : e.type === "expense" ? "text-red-400" : ""}`}>{formatRupees(e.amount)}</td>
                  <td className="pl-3 text-right">{(photoIndex[e.id] ?? []).filter((p) => typeof p.file === "string").map((p, i) => (
                    <button key={p.file} className="text-primary" onClick={() => void openPhoto(p.file as string)}>Photo {i + 1}</button>
                  ))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : null}

      {tab === "Customers" ? (
        <div className="grid gap-6">
          <Card title={`Customers (${myParties.length})`}>
            <table className="w-full text-sm"><tbody>
              {myParties.map((p) => (
                <tr key={p.id} className="border-t border-hairline"><td className="py-2">{p.name}</td><td>{p.phone ?? ""}</td>
                  <td className="text-right">{p.netPaise ? formatRupees(p.netPaise) : "-"}</td></tr>
              ))}
            </tbody></table>
          </Card>
          <AddCustomer profile={active} partyMap={partyMap} mapRev={doc("_user", "party-profiles.json")?.rev ?? 0} onDone={load} />
        </div>
      ) : null}

      {tab === "Trips" ? (
        <div className="grid gap-6">
        <AddTrip profile={active} vehicles={vehicles} customers={myParties} accounts={myAccounts}
          file={tripsDoc?.body} rev={tripsDoc?.rev ?? 0} folder={folder} onDone={load} />
        <Card title="Trips">
          <SimpleTable rows={list<Record<string, unknown>>("trips.json", "trips").slice().reverse()} cols={[["number", "Trip"], ["date", "Date"], ["vehicleId", "Truck"], ["customerName", "Customer"], ["from", "From"], ["to", "To"], ["material", "Material"], ["freight", "Freight"], ["status", "Status"]]} />
        </Card>
        </div>
      ) : null}

      {tab === "Vehicles" ? (
        <Card title="Vehicles">
          <SimpleTable rows={list<Record<string, unknown>>("vehicles.json")} cols={[["number", "Number"], ["type", "Type"], ["purchaseDate", "Bought"]]} />
        </Card>
      ) : null}

      {tab === "Bills" ? (
        <div className="grid gap-6">
        <AddBill profile={active} customers={myParties} file={billsDoc?.body} rev={billsDoc?.rev ?? 0} folder={folder} onDone={load} />
        <Card title="Supply bills">
          <table className="w-full text-sm">
            <thead className="text-left text-muted"><tr><th className="py-2">Bill</th><th>Date</th><th>Customer</th><th className="text-right">Total</th><th /></tr></thead>
            <tbody>
              {list<Bill & { id: string }>("supply-bills.json", "bills").slice().reverse().map((b) => (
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

      {tab === "Business" ? (
        <BusinessForm folder={folder} current={business} rev={doc(folder, "business.json")?.rev ?? 0} onDone={load} />
      ) : null}

    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border border-hairline p-5"><p className="text-sm text-muted">{label}</p><p className="mt-1 text-2xl font-semibold">{value}</p></div>;
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="rounded-2xl border border-hairline p-5"><h2 className="mb-3 text-lg font-medium">{title}</h2>{children}</section>;
}

function SimpleTable({ rows, cols }: { rows: Array<Record<string, unknown>>; cols: Array<[string, string]> }) {
  if (rows.length === 0) return <p className="text-sm text-muted">Nothing here yet. Items made in the app appear after the phone syncs.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-muted"><tr>{cols.map(([, h]) => <th key={h} className="py-2 pr-3">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={String(r.id ?? i)} className="border-t border-hairline">{cols.map(([k]) => <td key={k} className="py-2 pr-3">{String(r[k] ?? "")}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

const input = "rounded-xl border border-hairline bg-surface px-3 py-2 text-foreground outline-none focus:border-primary";

function AddEntry({ profile, accounts, onDone }: { profile: Profile; accounts: Account[]; onDone: () => void }) {
  const [type, setType] = useState<"income" | "expense">("expense");
  const [amount, setAmount] = useState("");
  const [accountId, setAccountId] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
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
        occurredAt: new Date(`${date}T12:00:00`).toISOString(), tags: tagsFor(profile),
      } });
      if (res.status < 300) { setAmount(""); setNote(""); setMsg("Saved. It reaches the phone on its next sync."); onDone(); }
      else setMsg("Could not save.");
    } catch (err) { if (err instanceof SignedOut) window.location.href = "/app/login"; else setMsg("No connection."); }
    finally { setBusy(false); }
  }
  return (
    <Card title={`Add an entry to ${profileName(profile)}`}>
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

function AddCustomer({ profile, partyMap, mapRev, onDone }: { profile: Profile; partyMap: Record<string, string>; mapRev: number; onDone: () => void }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  async function save() {
    if (name.trim().length < 2) { setMsg("Enter a name."); return; }
    try {
      const res = await api<Party>("merchant-khata/parties", { method: "POST", body: { name: name.trim().slice(0, 80), partyType: "customer", phone: phone.trim() || undefined } });
      if (res.status >= 300) { setMsg("Could not add."); return; }
      // A customer made in a second business belongs to it, exactly as in the app.
      if (isBusiness(profile) && !isLegacy(profile)) {
        await saveDoc("_user", "party-profiles.json", { ...partyMap, [res.data.id]: profile.id }, mapRev);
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
      const saved = await saveDoc(folder, "business.json", { ...(current as Record<string, unknown>), ...form }, rev);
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
      w.document.write("<p style='font-family:sans-serif'>This photo is not online yet. It goes up when the phone next syncs (photos up to 2 MB).</p>");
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

function AddTrip({ profile, vehicles, customers, accounts, file, rev, folder, onDone }: {
  profile: Profile; vehicles: Array<{ id: string; number?: string }>; customers: Party[]; accounts: Account[]; file: unknown; rev: number; folder: string; onDone: () => void;
}) {
  const blank: TripInput = { date: new Date().toISOString().slice(0, 10), vehicleId: "", customerId: "", customerName: "", from: "", to: "", material: "", quantity: "", unit: "ton", rate: "", freight: "", freightMode: "credit", accountId: "", rst: "", challan: "" };
  const [t, setT] = useState<TripInput>(blank);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<TripInput>) => setT({ ...t, ...patch });
  const problems: Record<string, string> = { route: "Enter from and to.", freight: "Enter the freight.", creditNeedsCustomer: "Freight on credit needs a customer.", account: "Choose the account the freight came into." };
  async function save() {
    const p = tripProblem(t);
    if (p) { setMsg(problems[p] ?? "Check the trip."); return; }
    setBusy(true); setMsg(null);
    try {
      const { trip, entries } = buildTrip(t, fileSeq(file), profile);
      const next = { ...((file as object) ?? {}), nextSeq: fileSeq(file) + 1, trips: [...fileList(file, "trips"), trip] };
      if (!(await saveDoc(folder, "trips.json", next, rev))) { setMsg("Could not save the trip."); return; }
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
        {t.freightMode === "received" ? (
          <select value={t.accountId} onChange={(e) => set({ accountId: e.target.value })} className={input}>
            <option value="">Into account...</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        ) : null}
        <input value={t.rst} onChange={(e) => set({ rst: e.target.value })} placeholder="RST no (optional)" maxLength={20} className={input} />
      </div>
      {msg ? <p className="mt-2 text-sm text-muted">{msg}</p> : null}
      <button disabled={busy} onClick={() => void save()} className="mt-3 rounded-xl bg-primary px-4 py-2 font-medium text-black disabled:opacity-60">Save trip</button>
    </Card>
  );
}

function AddBill({ profile, customers, file, rev, folder, onDone }: { profile: Profile; customers: Party[]; file: unknown; rev: number; folder: string; onDone: () => void }) {
  const today = new Date().toISOString().slice(0, 10);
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
      const { bill, entry } = buildBill({ date, customerId, customerName: customer.name, notes, lines }, fileSeq(file), profile);
      const next = { ...((file as object) ?? {}), nextSeq: fileSeq(file) + 1, bills: [...fileList(file, "bills"), bill] };
      if (!(await saveDoc(folder, "supply-bills.json", next, rev))) { setMsg("Could not save the bill."); return; }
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
        <p className="text-sm">Total <b>{formatRupees(total)}</b></p>
      </div>
      {msg ? <p className="mt-2 text-sm text-muted">{msg}</p> : null}
      <button disabled={busy} onClick={() => void save()} className="mt-3 rounded-xl bg-primary px-4 py-2 font-medium text-black disabled:opacity-60">Save bill</button>
    </Card>
  );
}
