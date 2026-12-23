/**
 * AQVIK on the web (S96): the PF and ESI sheet, read-only. The arithmetic
 * below this header is the app's own (features/staff/pfEsi.ts), copied
 * line for line so the two can never give different figures: who is
 * covered and the wage ceiling come from the app's "pf-esi.json", the
 * month's wages from the attendance the Attendance tab already shows.
 * Choosing who is covered stays in the app. Pure; tested in pfEsi.test.ts.
 */
/** a x b / d, rounded half-up, for non-negative integers (BigInt, no overflow). */
function mulDivRound(a: number, b: number, d: number): number {
  const n = BigInt(a) * BigInt(b);
  const den = BigInt(d);
  return Number((2n * n + den) / (2n * den));
}

export const PF = {
    employeeBp: 1200, epsBp: 833, edliBp: 50, adminBp: 50, adminMinPaise: 500_00,
    /** Rs 25,000 a month from 17 September 2026. */
    ceilingPaise: 25000_00,
} as const;

// S97: Rs 25,000 for a worker with a disability (S.O. 6339(E), 20 November 2026), marked by the owner in the app.
export const ESI = { employeeBp: 75, employerBp: 325, ceilingPaise: 21000_00, higherCeilingPaise: 25000_00, dailyExemptPaise: 176_00 } as const;

export const PF_ESI_FILE = "pf-esi.json";

export interface StaffChoice { pf: boolean; esi: boolean; esiHigher?: boolean }
export interface PfEsiSettings {
    /** PF wages (basic + DA) as a percent of the salary. The wage code asks for at least 50. */
    basicPercent: number;
    /** The PF wage ceiling in paise. */
    ceilingPaise: number;
    /** By staff id. Missing = neither. */
    staff: Record<string, StaffChoice>;
}
export const DEFAULT_SETTINGS: PfEsiSettings = { basicPercent: 50, ceilingPaise: PF.ceilingPaise, staff: {} };

export function parseSettings(raw: unknown): PfEsiSettings {
    const v = (raw && typeof raw === "object" ? raw : {}) as Partial<PfEsiSettings>;
    const staff: Record<string, StaffChoice> = {};
    for (const [id, c] of Object.entries(v.staff && typeof v.staff === "object" ? v.staff : {})) {
        if (id && c && typeof c === "object") {
            staff[id] = { pf: (c as StaffChoice).pf === true, esi: (c as StaffChoice).esi === true, ...((c as StaffChoice).esiHigher === true ? { esiHigher: true } : {}) };
        }
    }
    const basic = Number(v.basicPercent);
    const ceiling = Number(v.ceilingPaise);
    return {
        basicPercent: Number.isInteger(basic) && basic >= 1 && basic <= 100 ? basic : DEFAULT_SETTINGS.basicPercent,
        ceilingPaise: Number.isInteger(ceiling) && ceiling > 0 ? ceiling : DEFAULT_SETTINGS.ceilingPaise,
        staff,
    };
}

export function withChoice(s: PfEsiSettings, staffId: string, patch: Partial<StaffChoice>): PfEsiSettings {
    return { ...s, staff: { ...s.staff, [staffId]: { ...(s.staff[staffId] ?? { pf: false, esi: false }), ...patch } } };
}

const rupee = (paise: number): number => Math.round(paise / 100) * 100;
const rupeeUp = (paise: number): number => Math.ceil(paise / 100) * 100;

export interface StaffWages {
    id: string; name: string;
    /** The full month's salary: decides whether ESI covers the worker. */
    salaryPaise: number;
    /** What was earned this month after absences. */
    earnedPaise: number;
    /** Days paid for this month. */
    paidDays: number;
}

export interface SheetRow {
    id: string; name: string; earnedPaise: number;
    pf: boolean; esi: boolean;
    /** Why ESI is not charged although switched on: the salary is above the ceiling. */
    esiAbove: boolean;
    /** The limit that applies to this worker: Rs 25,000 when marked for the higher limit, else Rs 21,000. */
    esiCeilingPaise: number;
    pfWagesPaise: number;
    pfEmployeePaise: number;
    epsPaise: number;
    /** The employer's PF share: his 12% less the pension part. */
    pfEmployerPaise: number;
    edliPaise: number;
    esiEmployeePaise: number;
    esiEmployerPaise: number;
    /** What the worker takes home: earned less his PF and ESI. */
    netPaise: number;
}

export function sheetRow(w: StaffWages, s: PfEsiSettings): SheetRow {
    const choice = s.staff[w.id] ?? { pf: false, esi: false };
    const pf = choice.pf && w.earnedPaise > 0;
    const pfWagesPaise = pf ? Math.min(s.ceilingPaise, mulDivRound(w.earnedPaise, s.basicPercent, 100)) : 0;
    const pfEmployeePaise = rupee(mulDivRound(pfWagesPaise, PF.employeeBp, 10000));
    const epsPaise = rupee(mulDivRound(pfWagesPaise, PF.epsBp, 10000));
    const esiCeilingPaise = choice.esiHigher === true ? ESI.higherCeilingPaise : ESI.ceilingPaise;
    const esiCovered = choice.esi && w.salaryPaise <= esiCeilingPaise;
    const esi = esiCovered && w.earnedPaise > 0;
    const lowWage = w.paidDays > 0 && w.earnedPaise / w.paidDays <= ESI.dailyExemptPaise;
    const esiEmployeePaise = esi && !lowWage ? rupeeUp(mulDivRound(w.earnedPaise, ESI.employeeBp, 10000)) : 0;
    const esiEmployerPaise = esi ? rupeeUp(mulDivRound(w.earnedPaise, ESI.employerBp, 10000)) : 0;
    return {
        id: w.id, name: w.name, earnedPaise: w.earnedPaise, pf: choice.pf, esi: choice.esi, esiAbove: choice.esi && !esiCovered, esiCeilingPaise,
        pfWagesPaise, pfEmployeePaise, epsPaise, pfEmployerPaise: pfEmployeePaise - epsPaise, edliPaise: rupee(mulDivRound(pfWagesPaise, PF.edliBp, 10000)),
        esiEmployeePaise, esiEmployerPaise, netPaise: w.earnedPaise - pfEmployeePaise - esiEmployeePaise,
    };
}

export interface Sheet {
    rows: SheetRow[];
    earnedPaise: number;
    netPaise: number;
    /** Cut from the workers. */
    pfEmployeePaise: number; esiEmployeePaise: number;
    /** Added by the owner. */
    pfEmployerPaise: number; epsPaise: number; edliPaise: number; adminPaise: number; esiEmployerPaise: number;
    /** To deposit with EPFO: both shares, pension, EDLI and admin. */
    pfDepositPaise: number;
    /** To deposit with ESIC: both shares. */
    esiDepositPaise: number;
    /** What the staff cost the owner this month: pay plus everything he adds. */
    costPaise: number;
}

export function sheet(wages: readonly StaffWages[], s: PfEsiSettings): Sheet {
    const rows = wages.map((w) => sheetRow(w, s));
    const sum = (pick: (r: SheetRow) => number) => rows.reduce((t, r) => t + pick(r), 0);
    const pfWages = sum((r) => r.pfWagesPaise);
    const adminPaise = pfWages > 0 ? Math.max(PF.adminMinPaise, rupee(mulDivRound(pfWages, PF.adminBp, 10000))) : 0;
    const pfEmployeePaise = sum((r) => r.pfEmployeePaise);
    const pfEmployerPaise = sum((r) => r.pfEmployerPaise);
    const epsPaise = sum((r) => r.epsPaise);
    const edliPaise = sum((r) => r.edliPaise);
    const esiEmployeePaise = sum((r) => r.esiEmployeePaise);
    const esiEmployerPaise = sum((r) => r.esiEmployerPaise);
    const earnedPaise = sum((r) => r.earnedPaise);
    return {
        rows, earnedPaise, netPaise: sum((r) => r.netPaise), pfEmployeePaise, esiEmployeePaise, pfEmployerPaise, epsPaise, edliPaise, adminPaise, esiEmployerPaise,
        pfDepositPaise: pfEmployeePaise + pfEmployerPaise + epsPaise + edliPaise + adminPaise,
        esiDepositPaise: esiEmployeePaise + esiEmployerPaise,
        costPaise: earnedPaise + pfEmployerPaise + epsPaise + edliPaise + adminPaise + esiEmployerPaise,
    };
}

/** The 15th of the month after: the last day to deposit both. */
export function depositBy(month: string): string {
    const y = Number(month.slice(0, 4));
    const m = Number(month.slice(5, 7));
    return `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}-15`;
}
