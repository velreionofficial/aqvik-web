/** S122: the website's entries and trips in the shape the shared trip account (./core/tripBook.ts) reads. Pure. */
import { hireDue, tagsOf } from "./books.ts";
import { categoryLabel, categoryName } from "./categories.ts";
import type { TripEntry, TripFacts } from "./core/tripBook.ts";
import type { OEntry } from "./overview.ts";
import { rupeesToPaise } from "./profiles.ts";
import { dayOf } from "./report.ts";

/** An expense under "Other" is called what the person called it. */
export function whatOf(category: string | null, note: string, lang: "en" | "hn" | "hi"): { what: string; note: string } {
  const own = note.trim();
  if (!category || (category === "Other Expense" && own)) return { what: own, note: "" };
  return { what: categoryLabel(category, lang), note: own };
}
export const tripEntries = (entries: readonly OEntry[], account: (id: string) => string, lang: "en" | "hn" | "hi"): TripEntry[] => entries.map((e) => ({
  id: e.id, type: e.type, paise: Math.max(0, Math.round(Number(e.amount) || 0)), moved: Boolean(e.accountId), party: e.borrowLendId ?? "", tags: tagsOf(e.tags),
  at: e.occurredAt, day: dayOf(e.occurredAt), account: e.accountId ? account(e.accountId) : "", ...whatOf(categoryName(e.categoryId), e.note ?? "", lang),
}));
type Row = { id: string; number: string; date: string; endDate: string; status: string; vehicleId: string; customerId: string; customerName: string; driverId: string; khalasiId: string; from: string; to: string; material: string; quantity: string; unit: string; rate: string; freight: string; rst: string; challan: string; hired?: string };
export const tripFacts = (t: Row, raw: unknown, vehicle: (id: string) => string, person: (id: string) => string): TripFacts => ({
  id: t.id, number: t.number, date: t.date, endDate: t.endDate, open: t.status === "open", vehicle: t.vehicleId ? vehicle(t.vehicleId) : t.hired ?? "", customerId: t.customerId, customer: t.customerName, driver: person(t.driverId), khalasi: person(t.khalasiId),
  from: t.from, to: t.to, material: t.material, quantity: t.quantity, unit: t.unit, rate: t.rate, rst: t.rst, challan: t.challan, freightPaise: rupeesToPaise(t.freight) ?? 0, hireDuePaise: hireDue(raw),
});
