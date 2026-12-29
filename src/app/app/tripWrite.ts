/** A new trip written the way the trip form writes it: the record with its number, then its money (S129). Used by both ways of speaking an entry. */
import { buildTrip, type TripInput } from "@/lib/app/business";
import type { LineTrip } from "@/lib/app/speakPlans";
import type { Planned } from "@/lib/app/writes";
import { word } from "@/lib/app/words";
import { say, type Work } from "./work";

export type TripRow = { id: string; number: string; vehicleId: string; customerId: string; driverId: string; from: string; to: string; date: string; open: boolean };
const text = (v: unknown) => (typeof v === "string" ? v : "");
/** The trips on the books, as the readers of speech need them. */
export function tripsOf(w: Work): TripRow[] {
  const file = w.file("trips.json") as { trips?: unknown } | null;
  return (Array.isArray(file?.trips) ? file.trips : []).filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === "object")
    .map((x) => ({ id: text(x.id), number: text(x.number), vehicleId: text(x.vehicleId), customerId: text(x.customerId), driverId: text(x.driverId), from: text(x.from), to: text(x.to), date: text(x.date), open: x.status !== "closed" })).filter((x) => x.id !== "");
}

/** The trip made, or the sentence that says what went wrong. `id` stays the same when it is pressed again, so it is one trip. */
export async function createTrip(w: Work, input: TripInput, id: string, paise: number, send: (plans: readonly Planned[]) => Promise<boolean>): Promise<LineTrip | string> {
  const t = say(w.lang); let built: ReturnType<typeof buildTrip> | null = null;
  const ok = await w.change("trips.json", (raw) => {
    const file = (raw && typeof raw === "object" ? raw : {}) as { nextSeq?: unknown; trips?: unknown }; const list = Array.isArray(file.trips) ? (file.trips as Array<{ id?: string; number?: string } | null>) : [];
    const at = list.findIndex((x) => x?.id === id); const next = Math.max(1, Math.floor(Number(file.nextSeq) || 1));
    const seq = at >= 0 ? Number(/(\d+)$/.exec(list[at]?.number ?? "")?.[1]) || next : next;
    built = buildTrip(input, seq, w.profile, id);
    return { ...file, nextSeq: at >= 0 ? next : next + 1, trips: at >= 0 ? list.map((x, i) => (i === at ? built?.trip : x)) : [...list, built.trip] };
  });
  const made = built as ReturnType<typeof buildTrip> | null;
  if (!ok || !made) return word(w.lang, "failed");
  if (made.entries.length > 0 && !(await send(made.entries))) return t("The trip is saved, but its money was not. Press Save again.", "Trip save hui, par paisa nahi juda. Phir se Save dabao.", "ट्रिप सेव हुई, पर पैसा नहीं जुड़ा। फिर से सेव दबाएँ।");
  return { id, number: String(made.trip.number), vehicleId: input.vehicleId, customerId: input.customerId, driverId: input.driverId, duePaise: input.freightMode === "credit" ? paise : 0, leftPaise: input.freightMode === "later" ? paise : 0 };
}
