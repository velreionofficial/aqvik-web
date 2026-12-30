"use client";

/**
 * How every page of the website writes (S111): one place that knows the open
 * business and sends its changes, one sheet that opens over the page, and one
 * form that asks for what a record needs - in the page's own language.
 */
import { toPayWith } from "@/lib/app/saved";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";

import type { Planned, PushItem, WEntry } from "@/lib/app/writes";
import type { AccountInput } from "@/lib/app/core/account";
import type { DueLeft, Paid, TripSheet } from "@/lib/app/core/tripBook";
import type { OParty } from "@/lib/app/overview";
import { formatRupees, type Profile } from "@/lib/app/profiles";
import { word, type Lang } from "@/lib/app/words";
import { button, primary } from "./details";
import { AccountOptions } from "./pieces";
import { field, type EntrySource, type EntryStart } from "./entry";

export type PartyKind = "customer" | "supplier" | "person";
export interface StaffRow { id: string; name: string; phone: string; role: string; vehicleId: string; salary: string; cashId: string; since: string; past: Array<{ until: string; salary: string }> }
export interface Work {
  lang: Lang; profile: Profile; today: string; /** Every account; a driver's pocket carries whose it is. */ accounts: ReadonlyArray<{ id: string; name: string; type?: string; institutionName?: string; currentBalance: number; driverId?: string }>; people: readonly OParty[]; staff: readonly StaffRow[]; staffIds: ReadonlySet<string>; vehicles: ReadonlyArray<{ id: string; number: string }>;
  entries: readonly WEntry[]; /** S152: these, and home money too: all that can move the shop's till, and the kind of every account it touched. */ tillEntries: readonly WEntry[]; tillTypes: ReadonlyMap<string, string>; partial: boolean; businessName: string;
  file: (name: string) => unknown;
  /** Changes one of the business's files on the server's newest copy; false when refused. */
  change: (name: string, next: (file: unknown) => unknown) => Promise<boolean>;
  push: (items: PushItem[]) => Promise<boolean>;
  /** Writes one new entry in the open business. */
  add: (p: Planned, day?: string) => Promise<boolean>;
  /** Writes an entry that must exist once. `id(n)` is its id the nth time round: an id already used by an entry since deleted cannot be used again. */
  addOnce: (p: Planned, day: string, id: (n: number) => Promise<string>, isThere: (e: WEntry) => boolean) => Promise<boolean>;
  addCategory: EntrySource["addCategory"];
  /** Any other call the website may make (S146: a driver's own entries). Signed out, it goes to the sign-in page. */
  call: <T>(path: string, init?: { method?: "GET" | "POST" | "PUT" | "DELETE"; body?: unknown }) => Promise<{ status: number; data: T }>;
  /** The id of a driver's pocket, opened the first time it is needed; null when refused. */
  pocket: (staffId: string) => Promise<string | null>;
  /** One customer's entries, bills and trips, ready for their hisaab. */
  book: (customerId: string) => AccountInput;
  addParty: (name: string, phone: string, kind: PartyKind) => Promise<string | null>;
  /** Photos of papers. `add` gives the sentence that says what went wrong, or null. */
  photos: { read: (file: string) => Promise<string | null>; add: (owner: string, files: readonly File[], label?: string) => Promise<string | null>; remove: (owner: string, file: string) => Promise<boolean> };
  /** Opens the entry form, filled in. */
  write: (s: EntryStart) => void;
  /** S122: every trip's account, worked out once for the page, and which payment paid which trip. */
  tripBook: () => { sheets: readonly TripSheet[]; paid: readonly Paid[]; /** S124: everything on udhaar with what is left of it. */ dues: readonly DueLeft[] };
  business: { name: string; address: string; phone: string };
  reload: () => void; open: (kind: "person" | "crop" | "booking" | "site" | "job" | "account", id: string) => void; print: (html: string) => void;
}
export const WorkContext = createContext<Work | null>(null);
export function useWork(): Work { const w = useContext(WorkContext); if (!w) throw new Error("no work context"); return w; }
/** A sentence in the page's language, written where it is used. */
export type Say = (en: string, hn: string, hi: string) => string;
export const say = (l: Lang): Say => (en, hn, hi) => (l === "en" ? en : l === "hn" ? hn : hi);
export function useSay(): Say { return say(useWork().lang); }

export function Sheet({ title, onClose, wide = false, children }: { title: string; onClose: () => void; wide?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { lang } = useWork();
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }} aria-label={title}
      className={`m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-2xl border border-hairline-strong bg-surface p-0 text-foreground backdrop:bg-black/65 sm:m-auto sm:rounded-2xl ${wide ? "sm:max-w-2xl" : "sm:max-w-md"}`}>
      <div className="p-5">
        <div className="mb-4 flex items-center justify-between gap-3"><h2 className="min-w-0 text-lg font-medium [overflow-wrap:anywhere]">{title}</h2>
          <button type="button" onClick={() => ref.current?.close()} aria-label={word(lang, "close")} className="-mr-2 grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-white/5"><X aria-hidden="true" className="size-5" /></button></div>
        {children}
      </div>
    </dialog>
  );
}

export type Values = Record<string, string>;
export interface Field {
  k: string; label: string; type?: "text" | "money" | "number" | "date" | "month" | "phone" | "select" | "party" | "account" | "check";
  options?: ReadonlyArray<readonly [value: string, label: string]>; kind?: PartyKind; /** Drivers whose pocket may not be open yet, offered as "drv:<id>". */ drivers?: ReadonlyArray<{ id: string; name: string }>; min?: string; optional?: boolean; /** The form already says that everything in it may be left out. */ quiet?: boolean; /** account: FDs, RDs and savings too, for moving money. */ saved?: boolean; wide?: boolean; hint?: string; show?: (v: Values) => boolean; max?: string;
}
/** What a party field holds for someone not on the list yet: their name, to be added when the form is saved. */
export const NEW = "new:";
export const isNew = (v: string | undefined) => (v ?? "").startsWith(NEW);
export const partyName = (w: Work, v: string): string => (isNew(v) ? v.slice(NEW.length).trim() : w.people.find((p) => p.id === v)?.name ?? "");
/** The chosen person's id, adding them first when they are new. Null when the server refused the name. */
export async function partyId(w: Work, v: string, kind: PartyKind, phone = ""): Promise<string | null> {
  if (!v) return "";
  return isNew(v) ? w.addParty(v.slice(NEW.length).trim(), phone, kind) : v;
}

function PartyField({ f, value, onChange }: { f: Field; value: string; onChange: (v: string) => void }) {
  const w = useWork(); const t = useSay();
  const list = useMemo(() => w.people.filter((p) => !w.staffIds.has(p.id) && (f.kind === "supplier" ? p.partyType === "supplier" : p.partyType !== "supplier")), [w, f.kind]);
  return (
    <span className="grid gap-2">
      <select value={isNew(value) ? NEW : value} onChange={(e) => onChange(e.target.value)} className={field}>
        <option value="">{f.optional ? t("None", "Koi nahi", "कोई नहीं") : t("Choose", "Chuno", "चुनें")}</option><option value={NEW}>{t("+ New name", "+ Naya naam", "+ नया नाम")}</option>
        {list.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      {isNew(value) ? <input value={value.slice(NEW.length)} onChange={(e) => onChange(NEW + e.target.value)} aria-label={t("New name", "Naya naam", "नया नाम")} placeholder={t("New name", "Naya naam", "नया नाम")} maxLength={80} className={field} /> : null}
    </span>
  );
}

/** Fields, then one button. `onSave` returns null when it is done, or the sentence that says what is wrong. */
export function ActionForm({ fields, start = {}, label, onSave, onDone, below, danger }: { fields: Field[]; start?: Values; label?: string; onSave: (v: Values) => Promise<string | null>; onDone?: () => void; below?: (v: Values) => ReactNode; danger?: boolean }) {
  const w = useWork(); const t = useSay();
  const own = toPayWith(w.accounts.filter((a) => !a.driverId)); const only = own.length === 1 ? own[0]?.id ?? "" : "";
  const [v, setV] = useState<Values>(() => ({ ...Object.fromEntries(fields.map((f) => [f.k, f.type === "account" ? only : f.type === "select" && !f.optional ? f.options?.[0]?.[0] ?? "" : ""])), ...start }));
  const [msg, setMsg] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const shown = fields.filter((f) => !f.show || f.show(v));
  const set = (k: string, x: string) => { setMsg(null); setV((old) => ({ ...old, [k]: x })); };
  async function save() {
    const missing = shown.find((f) => !f.optional && f.type !== "check" && !(f.type === "party" ? (v[f.k] ?? "").replace(NEW, "") : v[f.k] ?? "").trim());
    if (missing) { setMsg(t(`Fill in: ${missing.label}`, `Ye bharo: ${missing.label}`, `यह भरें: ${missing.label}`)); return; }
    setBusy(true); setMsg(null);
    try {
      const wrong = await onSave(v);
      if (wrong) { setMsg(wrong); return; }
      w.reload(); onDone?.();
    } catch { setMsg(word(w.lang, "offline")); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!busy) void save(); }}>
      <div className="grid grid-cols-2 gap-3">
        {shown.map((f) => {
          const common = { value: v[f.k] ?? "", onChange: (e: { target: { value: string } }) => set(f.k, e.target.value) };
          if (f.type === "check") return <label key={f.k} className="col-span-2 flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={v[f.k] === "1"} onChange={(e) => set(f.k, e.target.checked ? "1" : "")} className="size-5 accent-[#22d3ee]" />{f.label}</label>;
          return (
            <label key={f.k} className={`grid min-w-0 content-start gap-1.5 text-sm text-muted ${f.wide || f.type === "party" ? "col-span-2" : ""}`}>{f.label}{f.optional && !f.quiet ? ` (${t("optional", "zaroori nahi", "ज़रूरी नहीं")})` : ""}
              {f.type === "select" ? <select {...common} className={field}>{f.optional ? <option value="">-</option> : null}{(f.options ?? []).map(([x, l]) => <option key={x} value={x}>{l}</option>)}</select>
                : f.type === "account" ? <select {...common} className={field}><option value="">{word(w.lang, "chooseAccount")}</option><AccountOptions lang={w.lang} accounts={w.accounts} drivers={f.drivers} withSaved={f.saved} chosen={v[f.k]} /></select>
                  : f.type === "party" ? <PartyField f={f} value={v[f.k] ?? ""} onChange={(x) => set(f.k, x)} />
                    : <input {...common} type={f.type === "date" ? "date" : f.type === "month" ? "month" : "text"} min={f.min} max={f.max} inputMode={f.type === "money" || f.type === "number" ? "decimal" : f.type === "phone" ? "tel" : undefined} maxLength={f.type === "phone" ? 15 : 120} autoComplete="off" className={field} />}
              {f.hint ? <span className="text-xs">{f.hint}</span> : null}
            </label>
          );
        })}
      </div>
      {below ? <div className="mt-3 text-sm text-muted">{below(v)}</div> : null}
      {msg ? <p role="alert" className="mt-3 text-sm text-red-400">{msg}</p> : null}
      <button type="submit" disabled={busy} className={`mt-4 w-full ${danger ? `${button} !border-red-400/50 text-red-300` : primary}`}>{busy ? word(w.lang, "saving") : label ?? word(w.lang, "saveIt")}</button>
    </form>
  );
}

/** A yes before something is taken away. */
export function Confirm({ text, label, onYes, onDone }: { text: string; label: string; onYes: () => Promise<string | null>; onDone: () => void }) {
  return <><p className="mb-1 text-sm text-muted">{text}</p><ActionForm fields={[]} label={label} onSave={onYes} onDone={onDone} danger /></>;
}

/** Which sheet is open on a page, and what it is about. */
export function useSheet<T>() { const [sheet, setSheet] = useState<T | null>(null); return { sheet, show: setSheet, close: () => setSheet(null) }; }
export const small = "inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-hairline-strong px-3 text-xs hover:bg-white/5 disabled:opacity-60";
export const chipOf = (on: boolean) => `min-h-10 whitespace-nowrap rounded-xl border px-3 text-sm ${on ? "border-primary bg-primary/10 text-foreground" : "border-hairline-strong text-muted hover:text-foreground"}`;
export const Tiles = ({ list }: { list: Array<[string, string]> }) => <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">{list.map(([l, x]) => <div key={l} className="min-w-0 rounded-2xl border border-hairline bg-surface p-4"><p className="text-sm text-muted">{l}</p><p className="mt-1.5 [overflow-wrap:anywhere] text-base font-semibold tracking-tight min-[380px]:text-lg tabular-nums sm:text-2xl">{x}</p></div>)}</div>;
export const rs = (paise: number) => `${paise < 0 ? "−" : ""}${formatRupees(Math.abs(paise))}`;
/** True when every entry of something that began on `day` is on the page: only then can all of them be taken away together. */
export const hasAllSince = (w: Work, day: string): boolean => !w.partial || w.entries.some((e) => e.occurredAt.slice(0, 10) < day);
