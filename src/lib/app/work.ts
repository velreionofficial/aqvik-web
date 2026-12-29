/**
 * AQVIK on the web - the file a freelancer's client work is kept in
 * ("client-work.json": { nextSeq, items }), changed on the server's newest
 * copy. The rules are the app's (core/work).
 */
import { edited, editProblem, parseWorkItems, withoutPayment, withPayment, workNumber, type RestAs, type WorkDraft, type WorkItem } from "./core/work.ts";

export * from "./core/work.ts";

export interface WorkFile { nextSeq: number; items: WorkItem[] }

export function readWorkFile(body: unknown): WorkFile {
  const b = (body && typeof body === "object" && !Array.isArray(body) ? body : {}) as { nextSeq?: unknown; items?: unknown };
  const seq = Number(b.nextSeq);
  return { nextSeq: Number.isFinite(seq) && seq > 0 ? Math.floor(seq) : 1, items: parseWorkItems(b.items) };
}

/** A new job added to the file (the caller has checked workProblem). */
export function withNewWork(body: unknown, draft: WorkDraft, id: string, now: string): WorkFile {
  const file = readWorkFile(body);
  if (file.items.some((i) => i.id === id)) return file;
  const item: WorkItem = {
    id, number: workNumber(file.nextSeq), date: draft.date, clientId: draft.clientId, clientName: draft.clientName.trim(),
    title: draft.title.trim(), amount: draft.amount.replace(/,/g, "").trim(), tdsRate: draft.tdsRate, dueDate: draft.dueDate,
    ...(draft.gstRate ? { gstRate: draft.gstRate } : {}), status: "pending", createdAt: now, updatedAt: now,
  };
  return { nextSeq: file.nextSeq + 1, items: [...file.items, item] };
}

/** One job changed; the file as it was when there is no such job or nothing to change on it. */
export function withWork(body: unknown, id: string, now: string, next: (i: WorkItem) => WorkItem | null): WorkFile {
  const file = readWorkFile(body);
  return { ...file, items: file.items.map((i) => { const n = i.id === id ? next(i) : null; return n ? { ...n, updatedAt: now } : i; }) };
}
/** A payment, once: the same one sent again changes nothing. */
export const withPaid = (body: unknown, id: string, p: { id: string; on: string; receivedPaise: number; rest: RestAs; eventId: string }, now: string): WorkFile =>
  withWork(body, id, now, (i) => (i.payments?.some((x) => x.id === p.id) ? null : withPayment(i, p)));
export const withPaymentGone = (body: unknown, id: string, paymentId: string, now: string): WorkFile => withWork(body, id, now, (i) => withoutPayment(i, paymentId));
export const withWorkEdited = (body: unknown, id: string, draft: WorkDraft, now: string): WorkFile => withWork(body, id, now, (i) => (i.status === "pending" && !editProblem(i, draft) ? edited(i, draft) : null));
/** Only a job no money has come on goes: the others have entries behind them. */
export function withoutWork(body: unknown, id: string): WorkFile {
  const file = readWorkFile(body);
  return { ...file, items: file.items.filter((i) => i.id !== id || (i.payments?.length ?? 0) > 0) };
}
