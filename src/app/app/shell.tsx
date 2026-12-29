"use client";

/**
 * The frame of the signed-in website (S109): a side menu with the open
 * business's own pages, a bar with the business, the language and "New
 * entry", and on a phone a bar at the bottom like the app's.
 */
import { useEffect, useState, type ReactNode } from "react";
import {
  BadgeIndianRupee, BookOpenCheck, Boxes, BriefcaseBusiness, Building2, CalendarCheck, CalendarDays, Calculator, ChartColumn, ClipboardList, Handshake, House, Landmark, LogOut,
  Menu, Milk, NotebookPen, PawPrint, Plus, ReceiptText, RefreshCw, Route, ShoppingCart, Sprout, Store, Truck, Users, Warehouse, Wrench, X, type LucideIcon,
} from "lucide-react";

import { Logo } from "@/components/brand/logo";
import { isBusiness, profileName, type Profile } from "@/lib/app/profiles";
import type { Tab } from "@/lib/app/tabs";
import { LANGS, tabWord, word, type Lang, type WordKey } from "@/lib/app/words";

const ICON: Record<Tab, LucideIcon> = {
  Overview: House, Counter: Store, "Client work": BriefcaseBusiness, "Job cards": Wrench, Milk, Herd: PawPrint, Fees: BadgeIndianRupee, Crops: Sprout, Bookings: CalendarDays, Pattis: Handshake, Sites: Building2, Entries: NotebookPen, Customers: Users,
  Accounts: Landmark, Stock: Boxes, Trips: Route, Bills: ReceiptText, Vehicles: Truck, Purchases: ShoppingCart, Godowns: Warehouse, Attendance: CalendarCheck, Report: ChartColumn, Calculators: Calculator, Business: ClipboardList,
};
const BOOKS: readonly Tab[] = ["Accounts", "Purchases", "Stock", "Godowns", "Vehicles", "Attendance", "Report"];
const LAST: readonly Tab[] = ["Calculators", "Business"];

export interface ShellProps {
  lang: Lang; setLang: (l: Lang) => void; profiles: readonly Profile[]; active: Profile; onProfile: (id: string) => void;
  tabs: readonly Tab[]; shown: Tab; onTab: (t: Tab) => void; onNew: () => void; onRefresh: () => void; refreshing: boolean; onSignOut: () => void; onAddBusiness: () => void; children: ReactNode;
}

export function Shell(p: ShellProps) {
  const [open, setOpen] = useState(false);
  const w = (k: WordKey) => word(p.lang, k);
  const name = (t: Tab) => tabWord(p.lang, t, { business: isBusiness(p.active), packId: p.active.packId });
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [open]);
  const go = (t: Tab) => { p.onTab(t); setOpen(false); window.scrollTo({ top: 0 }); };

  const groups: Array<[WordKey | null, Tab[]]> = [
    [null, p.tabs.filter((t) => t === "Overview")],
    ["gWork", p.tabs.filter((t) => t !== "Overview" && !BOOKS.includes(t) && !LAST.includes(t))],
    ["gBooks", p.tabs.filter((t) => BOOKS.includes(t))],
    ["gMore", p.tabs.filter((t) => LAST.includes(t))],
  ];
  const row = "flex min-h-10 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm";
  const menu = (
    <nav aria-label={w("menu")} className="grid gap-5">
      {groups.filter(([, list]) => list.length > 0).map(([title, list]) => (
        <div key={title ?? "home"} className="grid gap-0.5">
          {title ? <p className="px-3 pb-1 text-xs text-muted-dim">{w(title)}</p> : null}
          {list.map((t) => {
            const Icon = ICON[t]; const on = p.shown === t;
            return (
              <button key={t} type="button" onClick={() => go(t)} aria-current={on ? "page" : undefined}
                className={`${row} ${on ? "bg-primary/10 font-medium text-foreground" : "text-muted hover:bg-white/5 hover:text-foreground"}`}>
                <Icon aria-hidden="true" className={`size-[18px] shrink-0 ${on ? "text-primary" : "text-muted-dim"}`} />{name(t)}
              </button>
            );
          })}
          {title === "gMore" ? <button type="button" onClick={() => { setOpen(false); p.onAddBusiness(); }} className={`${row} text-muted hover:bg-white/5 hover:text-foreground`}><Plus aria-hidden="true" className="size-[18px] shrink-0 text-muted-dim" />{w("addBusiness")}</button> : null}
          {title === "gMore" ? <a href="/app/ca" className={`${row} text-muted hover:bg-white/5 hover:text-foreground`}><BookOpenCheck aria-hidden="true" className="size-[18px] shrink-0 text-muted-dim" />{w("shared")}</a> : null}
        </div>
      ))}
    </nav>
  );
  const languages = (
    <div className="flex rounded-xl border border-hairline p-0.5" role="group" aria-label={w("language")}>
      {LANGS.map(([l, label]) => (
        <button key={l} type="button" aria-pressed={p.lang === l} onClick={() => p.setLang(l)} className={`min-h-9 flex-1 rounded-[10px] px-2 text-xs ${p.lang === l ? "bg-white/10 text-foreground" : "text-muted hover:text-foreground"}`}>{label}</button>
      ))}
    </div>
  );
  const foot = (
    <div className="grid gap-2 border-t border-hairline pt-4">
      {languages}
      <button type="button" onClick={p.onSignOut} className={`${row} text-muted hover:bg-white/5 hover:text-foreground`}><LogOut aria-hidden="true" className="size-[18px] text-muted-dim" />{w("signOut")}</button>
    </div>
  );
  const bottom: Tab[] = ["Overview", "Entries"];
  const bottomButton = "flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] leading-none";

  return (
    <div className="min-h-dvh lg:pl-60">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col gap-6 border-r border-hairline bg-surface px-3 py-5 lg:flex">
        <div className="px-3"><Logo size={28} priority /></div>
        <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]">{menu}</div>
        {foot}
      </aside>

      <header className="sticky top-0 z-30 border-b border-hairline bg-background">
        <div className="flex h-16 items-center gap-3 px-4 lg:px-8">
          <span className="lg:hidden"><Logo size={28} showWordmark={false} priority /></span>
          {p.profiles.length > 1 ? (
            <select aria-label={w("profile")} value={p.active.id} onChange={(e) => p.onProfile(e.target.value)}
              className="h-11 min-w-0 max-w-[16rem] flex-1 truncate rounded-xl border border-hairline-strong bg-surface px-3 text-base font-medium text-foreground outline-none focus-visible:border-primary sm:flex-none">
              {p.profiles.map((x) => <option key={x.id} value={x.id}>{profileName(x)}</option>)}
            </select>
          ) : <p className="min-w-0 flex-1 truncate text-base font-medium sm:flex-none">{profileName(p.active)}</p>}
          <span className="ml-auto" />
          <button type="button" onClick={p.onRefresh} disabled={p.refreshing} aria-label={w("refresh")} title={w("refresh")} className="grid size-11 place-items-center rounded-xl text-muted hover:bg-white/5 hover:text-foreground">
            <RefreshCw aria-hidden="true" className={`size-[18px] ${p.refreshing ? "animate-spin motion-reduce:animate-none" : ""}`} />
          </button>
          <button type="button" onClick={p.onNew} className="hidden h-11 items-center gap-2 whitespace-nowrap rounded-xl bg-primary px-4 text-sm font-medium text-black hover:bg-primary-soft lg:inline-flex"><Plus aria-hidden="true" className="size-[18px]" />{w("newEntry")}</button>
        </div>
      </header>

      <div className="mx-auto max-w-[1280px] px-4 pb-28 pt-5 lg:px-8 lg:pb-12 lg:pt-7">{p.children}</div>

      <nav aria-label={w("menu")} className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-hairline bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        {bottom.map((t) => { const Icon = ICON[t]; return <button key={t} type="button" onClick={() => go(t)} aria-current={p.shown === t ? "page" : undefined} className={`${bottomButton} ${p.shown === t ? "text-primary" : "text-muted"}`}><Icon aria-hidden="true" className="size-5" />{name(t)}</button>; })}
        <button type="button" onClick={p.onNew} aria-label={w("newEntry")} className="grid min-h-14 place-items-center"><span className="grid size-11 place-items-center rounded-full bg-primary text-black"><Plus aria-hidden="true" className="size-6" /></span></button>
        <button type="button" onClick={() => go("Customers")} aria-current={p.shown === "Customers" ? "page" : undefined} className={`${bottomButton} ${p.shown === "Customers" ? "text-primary" : "text-muted"}`}><Users aria-hidden="true" className="size-5" />{name("Customers")}</button>
        <button type="button" onClick={() => setOpen(true)} aria-expanded={open} className={`${bottomButton} text-muted`}><Menu aria-hidden="true" className="size-5" />{w("more")}</button>
      </nav>

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={w("menu")}>
          <button type="button" aria-label={w("close")} onClick={() => setOpen(false)} className="absolute inset-0 bg-black/60" />
          <div className="absolute inset-y-0 right-0 flex w-[17.5rem] max-w-[86vw] flex-col gap-4 overflow-y-auto border-l border-hairline bg-surface px-3 py-4">
            <button type="button" onClick={() => setOpen(false)} aria-label={w("close")} className="ml-auto grid size-11 place-items-center rounded-xl text-muted"><X aria-hidden="true" className="size-5" /></button>
            {menu}{foot}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** What is shown while the first load runs: the page's own shape, so nothing jumps. */
export function Opening({ label }: { label: string }) {
  const box = "animate-pulse rounded-2xl bg-white/[0.04] motion-reduce:animate-none";
  return (
    <div role="status" className="grid min-h-dvh gap-5 px-4 py-6 lg:pl-[17rem] lg:pr-8">
      <p className="text-sm text-muted">{label}</p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className={`${box} h-28`} />)}</div>
      <div className="grid flex-1 gap-5 lg:grid-cols-3"><div className={`${box} h-80 lg:col-span-2`} /><div className={`${box} h-80`} /></div>
    </div>
  );
}

