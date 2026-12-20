/**
 * AQVIK on the web (S61): job cards for service and workshop profiles, kept
 * in the same "jobs.json" ({ nextSeq, items }) the app keeps. A port of the
 * app's features/jobs/job.ts: what a job is, the entries for its advance and
 * its balance, the order to show them in, and the file changes. Pure; tested
 * in jobs.test.ts.
 */
export const JOB_TAG_PREFIX = "job:";
export type JobStatus = "received" | "ready" | "delivered" | "cancelled";
export type PayMode = "cash" | "upi" | "udhaar";

export interface Job {
  id: string; number: string; date: string; customerId: string; customerName: string; phone: string;
  title: string; details: string; dueDate: string; estimate: string; advancePaise: number; status: JobStatus;
  finalPaise?: number; eventIds: string[]; readyAt?: string; deliveredAt?: string; createdAt: string; updatedAt: string;
}

export interface JobDraft {
  date: string; customerId: string; customerName: string; phone: string;
  title: string; details: string; dueDate: string; estimate: string; advance: string; accountId: string;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function toPaise(rupees: string): number | null {
  const text = String(rupees ?? "").replace(/,/g, "").trim();
  if (text === "") return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  return Math.round(Number(text) * 100);
}

export const jobNumber = (seq: number) => `J-${String(Math.max(1, seq)).padStart(4, "0")}`;

export type JobProblem = "title" | "customer" | "estimate" | "advance" | "due" | "account";

export function jobProblem(d: JobDraft): JobProblem | null {
  if (!d.title.trim()) return "title";
  if (!d.customerId && !d.customerName.trim()) return "customer";
  const estimate = toPaise(d.estimate);
  if (estimate === null) return "estimate";
  const advance = toPaise(d.advance);
  if (advance === null || (estimate > 0 && advance > estimate)) return "advance";
  if (d.dueDate && (!DATE_RE.test(d.dueDate) || d.dueDate < d.date)) return "due";
  if (advance > 0 && !d.accountId) return "account";
  return null;
}

export interface JobEvent { type: "income" | "lend"; amount: number; accountId?: string; borrowLendId?: string; note: string; tags: string[] }

/** The profile's book tags, the customer and the job: the same tags the app writes. */
const tagsOf = (book: readonly string[], job: Pick<Job, "id" | "customerId">) =>
  [...book, ...(job.customerId ? [`cust:${job.customerId}`] : []), `${JOB_TAG_PREFIX}${job.id}`];

export function planAdvance(job: Pick<Job, "id" | "number" | "title" | "customerId" | "advancePaise">, accountId: string, book: readonly string[]): JobEvent | null {
  if (job.advancePaise <= 0) return null;
  return { type: "income", amount: job.advancePaise, accountId, note: `Advance ${job.number} ${job.title.trim()}`, tags: tagsOf(book, job) };
}

export const balanceOf = (finalPaise: number, advancePaise: number) => Math.max(0, finalPaise - advancePaise);

export type DeliverProblem = "final" | "account" | "customer";

export function deliverProblem(job: Job, finalText: string, mode: PayMode, accountId: string): DeliverProblem | null {
  const final = toPaise(finalText);
  if (final === null || final < job.advancePaise) return "final";
  const balance = balanceOf(final, job.advancePaise);
  if (balance > 0 && mode === "udhaar" && !job.customerId) return "customer";
  if (balance > 0 && mode !== "udhaar" && !accountId) return "account";
  return null;
}

export function planDelivery(job: Job, finalPaise: number, mode: PayMode, accountId: string, book: readonly string[]): JobEvent | null {
  const balance = balanceOf(finalPaise, job.advancePaise);
  if (balance <= 0) return null;
  const note = `${job.number} ${job.title.trim()}${job.customerName ? ` - ${job.customerName}` : ""}`;
  if (mode === "udhaar") return { type: "lend", amount: balance, borrowLendId: job.customerId, note, tags: tagsOf(book, job) };
  return { type: "income", amount: balance, accountId, note, tags: tagsOf(book, job) };
}

export function orderJobs(jobs: readonly Job[], today: string): Job[] {
  const rank: Record<JobStatus, number> = { received: 0, ready: 1, delivered: 2, cancelled: 3 };
  return [...jobs].sort((a, b) => {
    if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
    if (a.status === "delivered" || a.status === "cancelled") return (b.deliveredAt ?? b.updatedAt).localeCompare(a.deliveredAt ?? a.updatedAt);
    const late = (j: Job) => (j.dueDate && j.dueDate < today ? 0 : 1);
    return late(a) - late(b) || (a.dueDate || "9999").localeCompare(b.dueDate || "9999") || a.date.localeCompare(b.date);
  });
}

export const isLate = (job: Job, today: string) => (job.status === "received" || job.status === "ready") && job.dueDate !== "" && job.dueDate < today;

export function jobCounts(jobs: readonly Job[], today: string) {
  return {
    open: jobs.filter((j) => j.status === "received").length,
    ready: jobs.filter((j) => j.status === "ready").length,
    late: jobs.filter((j) => isLate(j, today)).length,
  };
}

export function parseJobs(raw: unknown): Job[] {
  if (!Array.isArray(raw)) return [];
  const statuses: JobStatus[] = ["received", "ready", "delivered", "cancelled"];
  return (raw as Array<Partial<Job>>).filter((j) => j && typeof j.id === "string" && typeof j.title === "string" && typeof j.date === "string").map((j) => ({
    id: j.id as string, number: j.number ?? "", date: j.date as string, customerId: j.customerId ?? "", customerName: j.customerName ?? "",
    phone: j.phone ?? "", title: j.title as string, details: j.details ?? "", dueDate: j.dueDate && DATE_RE.test(j.dueDate) ? j.dueDate : "",
    estimate: j.estimate ?? "", advancePaise: Math.max(0, Math.round(Number(j.advancePaise) || 0)),
    status: statuses.includes(j.status as JobStatus) ? (j.status as JobStatus) : "received",
    ...(j.finalPaise !== undefined ? { finalPaise: Math.max(0, Math.round(Number(j.finalPaise) || 0)) } : {}),
    eventIds: Array.isArray(j.eventIds) ? j.eventIds.filter((e): e is string => typeof e === "string") : [],
    ...(j.readyAt ? { readyAt: j.readyAt } : {}), ...(j.deliveredAt ? { deliveredAt: j.deliveredAt } : {}),
    createdAt: j.createdAt ?? "", updatedAt: j.updatedAt ?? "",
  }));
}

export interface JobsFile { nextSeq: number; items: Job[] }

export function readJobsFile(body: unknown): JobsFile {
  const b = (body && typeof body === "object" && !Array.isArray(body) ? body : {}) as { nextSeq?: unknown; items?: unknown };
  const seq = Number(b.nextSeq);
  return { nextSeq: Number.isFinite(seq) && seq > 0 ? Math.floor(seq) : 1, items: parseJobs(b.items) };
}

/** A new job in the file (the caller has checked jobProblem). */
export function withNewJob(body: unknown, d: JobDraft, id: string, now: string): { next: JobsFile; result: Job } {
  const file = readJobsFile(body);
  const job: Job = {
    id, number: jobNumber(file.nextSeq), date: d.date, customerId: d.customerId, customerName: d.customerName.trim(), phone: d.phone.trim(),
    title: d.title.trim(), details: d.details.trim(), dueDate: d.dueDate, estimate: d.estimate.replace(/,/g, "").trim(),
    advancePaise: toPaise(d.advance) ?? 0, status: "received", eventIds: [], createdAt: now, updatedAt: now,
  };
  return { next: { nextSeq: file.nextSeq + 1, items: [...file.items, job] }, result: job };
}

/** One job changed; null when it is not in the file. */
export function withJobChange(body: unknown, id: string, change: (j: Job) => Job, now: string): JobsFile | null {
  const file = readJobsFile(body);
  if (!file.items.some((j) => j.id === id)) return null;
  return { ...file, items: file.items.map((j) => (j.id === id ? { ...change(j), updatedAt: now } : j)) };
}
