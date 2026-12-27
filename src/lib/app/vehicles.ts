/**
 * AQVIK on the web (S110): a vehicle as the app keeps it in "vehicles.json"
 * (features/vehicles/vehicle.ts): the registration number without spaces is
 * its id and the tag on its entries, veh:<id>. Pure; tested in books.test.ts.
 */
import { records, text } from "./safe.ts";

export const VEHICLE_TYPES = ["truck", "tipper", "trailer", "tanker", "bus", "tempo", "tractor", "auto", "car", "machine", "other"] as const;
export const PAPERS = ["insuranceUntil", "taxUntil", "permitUntil", "pollutionUntil", "fitnessUntil"] as const;
export type Paper = (typeof PAPERS)[number];
export const VEHICLE_FIELDS = ["number", "type", "customType", "purchaseDate", ...PAPERS, "emiAmount", "emiDay", "emiUntil", "driverName"] as const;
export type VehicleField = (typeof VEHICLE_FIELDS)[number];
export type VehicleDraft = Record<VehicleField, string>;
export type Vehicle = VehicleDraft & { id: string; wheels: string };

export const normaliseNumber = (v: string): string => v.toUpperCase().replace(/[^A-Z0-9]/g, "");
export const emptyVehicle = (): VehicleDraft => ({ ...(Object.fromEntries(VEHICLE_FIELDS.map((f) => [f, ""])) as VehicleDraft), type: "truck" });

export function parseVehicles(raw: unknown): Vehicle[] {
  const out: Vehicle[] = [];
  for (const r of records(raw)) {
    const id = text(r.id);
    if (!id || out.some((v) => v.id === id)) continue;
    out.push({ ...(Object.fromEntries(VEHICLE_FIELDS.map((f) => [f, text(r[f])])) as VehicleDraft), id, number: text(r.number) || id, wheels: text(r.wheels) });
  }
  return out;
}

export type VehicleProblem = "number" | "duplicate" | "emi";
export function vehicleProblem(d: VehicleDraft, ids: readonly string[], editing: string | null): VehicleProblem | null {
  const id = normaliseNumber(d.number);
  if (id.length < 4 || id.length > 12 || !/[0-9]/.test(id)) return "number";
  if (editing === null && ids.includes(id)) return "duplicate";
  if (d.emiAmount.trim() && !(Number(d.emiAmount.replace(/,/g, "")) > 0)) return "emi";
  if (d.emiDay.trim()) { const n = Number(d.emiDay); if (!Number.isInteger(n) || n < 1 || n > 31) return "emi"; }
  return null;
}

/** The file with this vehicle added, or the edited one changed; whatever else the phone keeps on it stays. */
export function withVehicle(file: unknown, d: VehicleDraft, editing: string | null): { next: unknown; result: string } {
  const list = Array.isArray(file) ? file : [];
  const clean = Object.fromEntries(VEHICLE_FIELDS.map((f) => [f, d[f].trim()])) as VehicleDraft;
  if (editing !== null) {
    return { result: editing, next: list.map((v) => ((v as { id?: unknown } | null)?.id === editing ? { ...(v as object), ...clean, number: text((v as { number?: unknown }).number) || clean.number } : v)) };
  }
  const id = normaliseNumber(d.number);
  if (list.some((v) => (v as { id?: unknown } | null)?.id === id)) return { result: id, next: list };
  return { result: id, next: [...list, { id, ...clean, number: d.number.trim().toUpperCase(), wheels: null }] };
}

/** One paper renewed: its new date, and nothing else of the vehicle touched. */
export const withRenewed = (file: unknown, id: string, paper: Paper, until: string): unknown => (Array.isArray(file) ? file.map((v) => ((v as { id?: unknown } | null)?.id === id ? { ...(v as object), [paper]: until } : v)) : file);

/** Whole days until a paper lapses, soonest first; negative when it already has. */
export function papersDue(v: Vehicle, today: string): Array<{ key: Paper; date: string; daysLeft: number }> {
  const at = (d: string) => { const [y, m, n] = d.split("-").map(Number) as [number, number, number]; return Date.UTC(y, m - 1, n); };
  return PAPERS.filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(v[k])).map((key) => ({ key, date: v[key], daysLeft: Math.round((at(v[key]) - at(today)) / 864e5) })).sort((a, b) => a.daysLeft - b.daysLeft);
}
/** Worth a warning from thirty days before. */
export const WARN_DAYS = 30;
