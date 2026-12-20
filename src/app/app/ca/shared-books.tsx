"use client";

/**
 * AQVIK on the web (S72): for a CA or accountant. Invites a business sent to
 * this account's verified email or mobile, accepting one, and reading those
 * books - month totals, spending by category, every entry, and a CSV to work
 * from. Read-only: nothing here can change the client's books.
 */
import { useCallback, useEffect, useMemo, useState } from "react";

import { byCategory, entriesCsv, istDate, monthsOf, monthTotals, typeLabel, type SharedBooks } from "@/lib/app/caBooks";
import { formatRupees } from "@/lib/app/profiles";
import { monthName } from "@/lib/app/report";

type Invite = { id: string; status: string; profileName: string; ownerName: string; lastSeenAt: string | null };

async function call<T>(path: string, method: "GET" | "POST" = "GET"): Promise<{ status: number; data: T }> {
  const res = await fetch(`/api/app/proxy/${path}`, { method, headers: { "content-type": "application/json" } });
  if (res.status === 401) { window.location.href = "/app/login"; }
  return { status: res.status, data: (await res.json().catch(() => null)) as T };
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-2xl border border-hairline bg-surface p-5">
      <h2 className="mb-3 font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-hairline bg-surface p-4">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1 text-xl font-semibold">{value}</div>
    </div>
  );
}

export function SharedBooksView() {
  const [invites, setInvites] = useState<Invite[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [books, setBooks] = useState<SharedBooks | null>(null);
  const [month, setMonth] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await call<Invite[]>("team-access/incoming");
    setInvites(res.status === 200 && Array.isArray(res.data) ? res.data : []);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function accept(id: string) {
    const res = await call("team-access/" + id + "/accept", "POST");
    setMsg(res.status < 300 ? "Accepted. You can open these books now." : "Could not accept this invite.");
    await load();
  }

  async function openBooks(id: string) {
    setOpen(id); setBooks(null); setMsg(null);
    const res = await call<SharedBooks>("team-access/" + id + "/books");
    if (res.status !== 200 || !res.data) { setMsg("These books are no longer shared with you."); setOpen(null); await load(); return; }
    setBooks(res.data);
    setMonth(monthsOf(res.data.entries)[0] ?? "");
  }

  const months = useMemo(() => (books ? monthsOf(books.entries) : []), [books]);
  const names = useMemo(() => new Map((books?.categories ?? []).map((c) => [c.id, c.name])), [books]);
  const accounts = useMemo(() => new Map((books?.accounts ?? []).map((a) => [a.id, a.name])), [books]);

  function download(all: boolean) {
    if (!books) return;
    const blob = new Blob([entriesCsv(books, all ? "" : month)], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${(books.profileName || books.ownerName || "books").replace(/[^A-Za-z0-9-]+/g, "-")}-${all ? "all" : month}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  if (invites === null) return <p className="text-muted">Loading...</p>;

  if (books) {
    const totals = monthTotals(books.entries, month);
    const shown = books.entries.filter((e) => istDate(e.occurredAt).slice(0, 7) === month);
    return (
      <div className="grid gap-6 [&>*]:min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs text-muted">Read-only · shared by {books.ownerName}</div>
            <h1 className="text-2xl font-semibold">{books.profileName || "Business"}</h1>
          </div>
          <button onClick={() => { setBooks(null); setOpen(null); }} className="rounded-full border border-hairline px-4 py-1.5 text-sm">All clients</button>
        </div>
        {months.length === 0 ? <p className="text-muted">No entries in the last two years.</p> : (
          <>
            <div className="-mx-1 flex gap-1 overflow-x-auto whitespace-nowrap px-1">
              {months.map((m) => (
                <button key={m} onClick={() => setMonth(m)} className={`shrink-0 rounded-full border px-3 py-1 text-sm ${m === month ? "border-primary bg-primary text-black" : "border-hairline"}`}>{monthName(m)}</button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-4">
              <Stat label="Income" value={formatRupees(totals.incomePaise)} />
              <Stat label="Expenses" value={formatRupees(totals.expensePaise)} />
              <Stat label="Net" value={formatRupees(totals.netPaise)} />
              <Stat label="Credit given / back" value={`${formatRupees(totals.creditGivenPaise)} / ${formatRupees(totals.creditBackPaise)}`} />
            </div>
            <Card title="Spending by category">
              <table className="w-full text-sm"><tbody>
                {byCategory(books.entries, month, names).map((c) => <tr key={c.name} className="border-t border-hairline"><td className="py-2">{c.name}</td><td className="text-right">{formatRupees(c.paise)}</td></tr>)}
              </tbody></table>
            </Card>
            <Card title={`Entries (${shown.length})`}>
              <div className="mb-3 flex flex-wrap gap-2">
                <button onClick={() => download(false)} className="rounded-xl bg-primary px-4 py-2 text-sm font-medium text-black">Download {monthName(month)} (CSV)</button>
                <button onClick={() => download(true)} className="rounded-xl border border-hairline px-4 py-2 text-sm">Download all (CSV)</button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-muted"><tr><th className="py-2">Date</th><th>Type</th><th>Account</th><th>Category</th><th>Note</th><th className="text-right">Amount</th></tr></thead>
                  <tbody>
                    {shown.map((e) => (
                      <tr key={e.id} className="border-t border-hairline">
                        <td className="py-2">{istDate(e.occurredAt)}</td><td>{typeLabel(e.type)}</td><td>{(e.accountId && accounts.get(e.accountId)) || ""}</td>
                        <td>{(e.categoryId && names.get(e.categoryId)) || ""}</td><td className="max-w-[28ch] truncate">{e.note ?? ""}</td>
                        <td className={`text-right ${e.type === "income" ? "text-emerald-400" : e.type === "expense" ? "text-red-400" : ""}`}>{formatRupees(e.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}
        <p className="text-xs text-muted">You can read these books but not change them. The owner can stop sharing at any time from the AQVIK app.</p>
      </div>
    );
  }

  const pending = invites.filter((i) => i.status === "invited");
  const active = invites.filter((i) => i.status === "active");
  return (
    <div className="grid gap-6 [&>*]:min-w-0">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Books shared with you</h1>
        <a href="/app" className="rounded-full border border-hairline px-4 py-1.5 text-sm">My AQVIK</a>
      </div>
      {msg ? <p className="text-sm text-muted">{msg}</p> : null}
      {pending.length > 0 ? (
        <Card title="Invitations">
          {pending.map((i) => (
            <div key={i.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline py-3 first:border-t-0">
              <div><div className="font-medium">{i.ownerName || "A business"}</div><div className="text-sm text-muted">{i.profileName || "Business"} · read-only</div></div>
              <button onClick={() => void accept(i.id)} className="rounded-xl bg-primary px-4 py-2 text-sm font-medium text-black">Accept</button>
            </div>
          ))}
        </Card>
      ) : null}
      <Card title="Clients">
        {active.length === 0 ? <p className="text-sm text-muted">No books shared with you yet. Ask your client to add your email or mobile in the AQVIK app under Business details, then CA access. Your email or mobile must be verified on this account.</p> : active.map((i) => (
          <div key={i.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline py-3 first:border-t-0">
            <div><div className="font-medium">{i.ownerName || "A business"}</div><div className="text-sm text-muted">{i.profileName || "Business"}</div></div>
            <button disabled={open === i.id} onClick={() => void openBooks(i.id)} className="rounded-xl border border-hairline px-4 py-2 text-sm">{open === i.id ? "Opening..." : "Open books"}</button>
          </div>
        ))}
      </Card>
    </div>
  );
}
