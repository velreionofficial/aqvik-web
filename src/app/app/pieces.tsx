"use client";

/** Small parts of several forms (S113): what it was for, with a name of one's own; and a paper's own lines. */
import { toPayWith } from "@/lib/app/saved";
import { Plus, X } from "lucide-react";

import { categoryGroups, categoryLabel, type Flow } from "@/lib/app/categories";
import type { PackId } from "@/lib/app/profiles";
import { word, type Lang } from "@/lib/app/words";

const box = "h-11 w-full min-w-0 rounded-xl border border-hairline-strong bg-background px-3 text-base text-foreground outline-none placeholder:text-muted-dim focus-visible:border-primary sm:text-sm";
/** What the list holds while the person writes a name of their own. */
export const TYPED = "+new";

export function CategoryField({ lang, packId, kind, value, typed, onValue, onTyped, current }: { lang: Lang; packId: PackId; kind: Flow; value: string; typed: string; onValue: (v: string) => void; onTyped: (v: string) => void; /** What an entry being corrected already has, when the list does not. */ current?: { id: string; label: string } }) {
  const groups = categoryGroups(packId, kind); const ids = new Set(groups.flatMap((g) => g.items.map((x) => x.id)));
  return (
    <div className="grid gap-2">
      <label className="grid gap-1.5 text-sm text-muted">{word(lang, "forWhat")}
        <select value={value} onChange={(e) => onValue(e.target.value)} className={box}>
          <option value="">{word(lang, "other")}</option>
          <option value={TYPED}>{word(lang, "ownKind")}</option>
          {current && !ids.has(current.id) ? <option value={current.id}>{current.label}</option> : null}
          {groups.map((g) => {
            const items = g.items.map((x) => <option key={x.id} value={x.id}>{categoryLabel(x.name, lang)}</option>);
            return g.name === "" ? items : <optgroup key={g.name} label={g.name === "own" ? word(lang, "ownKinds") : categoryLabel(g.name, lang)}>{items}</optgroup>;
          })}
        </select>
      </label>
      {value === TYPED ? <input value={typed} autoFocus onChange={(e) => onTyped(e.target.value)} aria-label={word(lang, "ownKindName")} placeholder={word(lang, "ownKindName")} maxLength={30} className={box} /> : null}
    </div>
  );
}

/** The accounts to choose from: the owner's own, then the drivers' pockets. `drivers` may include one whose pocket is not open yet, as "drv:<id>". */
export function AccountOptions({ lang, accounts, drivers = [], withSaved = false, chosen = "" }: { lang: Lang; accounts: ReadonlyArray<{ id: string; name: string; type?: string; driverId?: string }>; /** S160: FDs, RDs and savings too: only for moving money. */ withSaved?: boolean; /** One already on an old entry stays in the list. */ chosen?: string; drivers?: ReadonlyArray<{ id: string; name: string }> }) {
  const own = accounts.filter((a) => !a.driverId); const usable = toPayWith(own); const mine = withSaved ? own : own.filter((a) => a.id === chosen || usable.includes(a)); const pockets = accounts.filter((a) => a.driverId); const more = drivers.filter((d) => !pockets.some((a) => a.driverId === d.id));
  const list = mine.map((a) => <option key={a.id} value={a.id}>{a.name}</option>);
  return pockets.length + more.length === 0 ? <>{list}</> : <><optgroup label={word(lang, "withMe")}>{list}</optgroup><optgroup label={word(lang, "withDriver")}>{pockets.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}{more.map((d) => <option key={d.id} value={`drv:${d.id}`}>{d.name} ({word(lang, "driver")})</option>)}</optgroup></>;
}

export type OwnRow = { k: string; v: string };
export const toRows = (extra: unknown): OwnRow[] => Object.entries(extra && typeof extra === "object" && !Array.isArray(extra) ? (extra as Record<string, unknown>) : {}).map(([k, v]) => ({ k, v: String(v ?? "") }));
export const fromRows = (rows: readonly OwnRow[]): Record<string, string> => Object.fromEntries(rows.filter((r) => r.k.trim() && r.v.trim()).map((r) => [r.k.trim(), r.v.trim()]));
export function OwnLines({ lang, rows, onRows }: { lang: Lang; rows: OwnRow[]; onRows: (r: OwnRow[]) => void }) {
  const set = (i: number, p: Partial<OwnRow>) => onRows(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
  return (
    <div className="grid gap-2">
      {rows.map((r, i) => (
        <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2">
          <input value={r.k} onChange={(e) => set(i, { k: e.target.value })} aria-label={word(lang, "lineName")} placeholder={word(lang, "lineName")} maxLength={30} className={box} />
          <input value={r.v} onChange={(e) => set(i, { v: e.target.value })} aria-label={r.k || word(lang, "lineValue")} placeholder={word(lang, "lineValue")} maxLength={60} className={box} />
          <button type="button" onClick={() => onRows(rows.filter((_, j) => j !== i))} aria-label={word(lang, "removeLoad")} className="grid size-11 place-items-center rounded-xl text-muted hover:bg-white/5"><X aria-hidden="true" className="size-4" /></button>
        </div>
      ))}
      <button type="button" onClick={() => onRows([...rows, { k: "", v: "" }])} className="flex min-h-11 w-fit items-center gap-1.5 rounded-xl border border-hairline-strong px-4 text-sm hover:bg-white/5"><Plus aria-hidden="true" className="size-4 text-muted" />{word(lang, "ownLine")}</button>
    </div>
  );
}
