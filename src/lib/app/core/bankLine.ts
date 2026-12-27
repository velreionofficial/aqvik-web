/*
 * S119: which bank an account is in, kept in the account's own one line
 * (institutionName), written so that anyone reading it understands it:
 * "State Bank of India · Current · A/c 4417". Only the last four digits are
 * kept: enough to tell two accounts apart, and nothing to steal. The app
 * has this same file (features/accounts/bankLine.ts). Pure; imports nothing.
 */
export const ACCOUNT_KINDS = ["Savings", "Current", "OD / CC"] as const;
export type AccountKind = (typeof ACCOUNT_KINDS)[number] | "";
export interface BankLine { bank: string; kind: AccountKind; last4: string }

export const last4Of = (typed: string): string => typed.replace(/\D/g, "").slice(-4);
export function bankText(b: { bank: string; kind: string; last4: string }): string {
    const four = last4Of(b.last4);
    return [b.bank.replace(/\s*·\s*/g, " ").replace(/\s+/g, " ").trim().slice(0, 50), b.kind, four ? `A/c ${four}` : ""].filter(Boolean).join(" · ");
}
export function bankLine(raw: unknown): BankLine {
    const out: BankLine = { bank: "", kind: "", last4: "" };
    for (const part of (typeof raw === "string" ? raw : "").split("·").map((p) => p.trim()).filter(Boolean)) {
        const kind = ACCOUNT_KINDS.find((k) => k === part); const four = /^A\/c (\d{1,4})$/.exec(part);
        if (kind) { out.kind = kind; } else if (four) { out.last4 = four[1] ?? ""; } else { out.bank = out.bank ? `${out.bank} ${part}` : part; }
    }
    return out;
}
