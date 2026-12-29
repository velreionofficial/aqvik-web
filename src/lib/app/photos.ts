/**
 * AQVIK on the web (S118): photos of papers - a challan, a receipt, a diesel
 * slip, a truck's insurance - kept where the phone keeps them: an index file
 * ("photos.json") from an owner ("txn:<entry>", "trip:<id>", "veh:<id>") to
 * its photos, and the pictures under the names the phone would give them, so
 * each side shows what the other added. Pure; tested in photos.test.ts.
 */
import { records, text } from "./safe.ts";

export type PhotoOwner = "txn" | "trip" | "veh" | "cust" | "staff";
/** `label` says which paper it is ("insuranceUntil"); the phone keeps it as it is. */
export interface Photo { id: string; file: string; addedAt: string; label?: string; name?: string }
/** S140: the phone also keeps PDFs with the photos. */
export const isPdf = (file: string): boolean => /\.pdf$/i.test(file);
export const MAX_PHOTOS = 12;
export const ownerOf = (kind: PhotoOwner, id: string) => `${kind}:${id}`;
export const NAME_OK = /^[a-z0-9][a-z0-9._-]{0,95}$/i;
export const photoFile = (owner: string, id: string) => `${owner.replace(/[^A-Za-z0-9._-]/g, "_")}-${id}.jpg`;

const indexOf = (raw: unknown): Record<string, unknown> => (raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {});
export function photosOf(raw: unknown, owner: string): Photo[] {
  return records(indexOf(raw)[owner]).filter((p) => NAME_OK.test(text(p.file))).map((p) => ({ id: text(p.id) || text(p.file), file: text(p.file), addedAt: text(p.addedAt), ...(text(p.label) ? { label: text(p.label) } : {}), ...(text(p.name) ? { name: text(p.name) } : {}) }));
}
export const withPhoto = (raw: unknown, owner: string, photo: Photo): Record<string, unknown> => { const list = records(indexOf(raw)[owner]); return list.length >= MAX_PHOTOS || list.some((p) => p.file === photo.file) ? indexOf(raw) : { ...indexOf(raw), [owner]: [...list, photo] }; };
export function withoutPhoto(raw: unknown, owner: string, file: string): Record<string, unknown> {
  const { [owner]: mine, ...rest } = indexOf(raw); const left = records(mine).filter((p) => p.file !== file);
  return left.length > 0 ? { ...rest, [owner]: left } : rest;
}
/** An entry put right has a new id: its photos go with it. */
export function movePhotos(raw: unknown, moved: ReadonlyArray<readonly [from: string, to: string]>): Record<string, unknown> {
  const next = { ...indexOf(raw) };
  for (const [from, to] of moved) { const list = records(next[ownerOf("txn", from)]); if (list.length === 0) continue; delete next[ownerOf("txn", from)]; next[ownerOf("txn", to)] = [...records(next[ownerOf("txn", to)]), ...list]; }
  return next;
}
export const hasPhotos = (raw: unknown, ids: readonly string[]): boolean => ids.some((id) => records(indexOf(raw)[ownerOf("txn", id)]).length > 0);
