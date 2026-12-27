/**
 * AQVIK on the web (S114): one entry, everybody's account. An entry carries
 * the truck (veh:) and the driver or worker (staff:, and pay: when it is
 * their wage), so writing it once puts it on the truck's page, in the
 * person's pay and in the books. Pure; tested in staffTags.test.ts.
 */
import { staffPayTagFor } from "./core/staff.ts";
import { readTerms, salaryDue, type PayTerms, type SalaryDue } from "./core/salary.ts";
import type { Marks } from "./attendance.ts";
import { tagsOf, tagValue } from "./books.ts";
import type { OEntry } from "./overview.ts";
import { dayOf } from "./report.ts";

export interface Member { id: string; name: string; role: string; vehicleId: string }
/** The wage tag for a kind of spending, or null when it is not a wage. */
export const wageOf = (category: string | null | undefined): "salary" | "bhatta" | null => staffPayTagFor(category);
export const isEmi = (category: string | null | undefined): boolean => /\bEMI$/.test(category ?? "");

/** Whose wage it is when only the truck is known: its driver, if it has just one. */
export function onlyDriver(staff: readonly Member[], vehicleId: string): string {
  const mine = vehicleId ? staff.filter((s) => s.vehicleId === vehicleId && s.role !== "khalasi") : [];
  return mine.length === 1 ? mine[0]?.id ?? "" : "";
}
export const staffTags = (staffId: string, category: string | null | undefined): string[] => {
  const pay = wageOf(category);
  return staffId ? [`staff:${staffId}`, ...(pay ? [`pay:${pay}`] : [])] : [];
};

/** An entry's tags after its truck, its person or its kind was put right. */
export function retag(tags: OEntry["tags"], to: { vehicleId: string; staffId: string; category: string | null; wasCategory: string | null }): string[] {
  let list = tagsOf(tags);
  if ((tagValue(tags, "veh:") ?? "") !== to.vehicleId) {
    // The monthly arrangement belongs to the truck it was on, and so does the customer that came with it.
    const monthly = tagValue(tags, "con:") !== null;
    list = [...list.filter((t) => !t.startsWith("veh:") && !(monthly && /^(con|mon|cust):/.test(t))), ...(to.vehicleId ? [`veh:${to.vehicleId}`] : [])];
  }
  const same = (tagValue(tags, "staff:") ?? "") === to.staffId;
  if (same && to.category === to.wasCategory) return list;
  return [...list.filter((t) => !/^(staff|pay):/.test(t)), ...staffTags(to.staffId, to.category)];
}

/** Every entry about one person: their advance, and what is marked with their name. */
export const staffRows = <T extends OEntry>(entries: readonly T[], id: string): T[] => entries.filter((e) => e.borrowLendId === id || tagsOf(e.tags).includes(`staff:${id}`));

export function dueOf(member: { id: string } & PayTerms, marks: Marks, entries: readonly OEntry[], today: string): SalaryDue {
  const paid = entries.filter((e) => { const t = tagsOf(e.tags); return e.type === "expense" && t.includes(`staff:${member.id}`) && t.includes("pay:salary"); }).map((e) => ({ day: dayOf(e.occurredAt), amount: Number(e.amount) || 0 }));
  return salaryDue(member, marks[member.id], paid, today);
}
export { readTerms };
