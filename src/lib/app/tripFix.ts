/**
 * AQVIK on the web (S113): a corrected trip's money. Its freight entry takes
 * the new freight, and when the truck or the customer changed, every entry
 * of the trip moves with it, so the truck's page, the customer's khata and
 * the trip never tell different stories. Pure; tested in tripFix.test.ts.
 */
import { tagsOf } from "./books.ts";
import { editItems, type PushItem, type WEntry } from "./writes.ts";

export interface TripFix { tripId: string; /** The entry that is the freight, or "" when there is none to follow. */ freightEntryId: string; freightPaise: number; vehicleId: string; customerId: string; was: { vehicleId: string; customerId: string } }

export function tripFixes(entries: readonly WEntry[], f: TripFix, o: { now: string; today: string; dayOf: (iso: string) => string; newId: () => string }): { items: PushItem[]; moved: Array<[from: string, to: string]> } {
  const items: PushItem[] = []; const moved: Array<[string, string]> = [];
  const truck = f.vehicleId !== f.was.vehicleId; const customer = f.customerId !== f.was.customerId;
  for (const e of entries) {
    const freight = e.id === f.freightEntryId && Math.round(Number(e.amount)) !== f.freightPaise;
    if (!freight && !truck && !customer) continue;
    const kept = tagsOf(e.tags).filter((t) => !(truck && t.startsWith("veh:")) && !(customer && t.startsWith("cust:")));
    const tags = [...kept, ...(truck && f.vehicleId ? [`veh:${f.vehicleId}`] : []), ...(customer && f.customerId ? [`cust:${f.customerId}`] : [])];
    // Only what the customer owes moves to the new customer; an advance stays the driver's.
    const owes = customer && e.borrowLendId === f.was.customerId && f.was.customerId !== "" && f.customerId !== "";
    const id = o.newId(); const day = o.dayOf(e.occurredAt);
    items.push(...editItems(e, {
      amount: freight ? f.freightPaise : Math.round(Number(e.amount)), ...(e.accountId ? { accountId: e.accountId } : {}), ...(e.counterAccountId ? { counterAccountId: e.counterAccountId } : {}),
      ...(e.borrowLendId ? { borrowLendId: owes ? f.customerId : e.borrowLendId } : {}), ...(e.categoryId ? { categoryId: e.categoryId } : {}), note: e.note ?? "", day, tags,
    }, { id, now: o.now, today: o.today, oldDay: day }));
    moved.push([e.id, id]);
  }
  return { items, moved };
}

/** What was bought, how much and at what rate, kept at the front of the note so the phone shows it too. */
export const qtyNote = (qty: string, unit: string, rate: string, note: string): string => { const q = qty.replace(/,/g, "").trim(); const r = rate.replace(/,/g, "").trim(); return Number(q) > 0 && Number(r) > 0 ? [`${q} ${unit} × ₹${r}`, note.trim()].filter(Boolean).join(" · ") : note.trim(); };
export function readQty(note: string | null | undefined): { qty: string; rate: string; rest: string } | null {
  const m = /^(\d+(?:\.\d+)?) (\S+) × ₹(\d+(?:\.\d+)?)(?: · (.*))?$/.exec(note ?? "");
  return m ? { qty: `${m[1]} ${m[2]}`, rate: `₹${m[3]}`, rest: m[4] ?? "" } : null;
}
