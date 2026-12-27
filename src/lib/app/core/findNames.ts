/*
======================================
AQVIK PERSONAL OS - Mobile
Module : Customers
File : features/customers/findNames.ts
Purpose : S101: finding a customer or a supplier in a long list, by the
          start of any word of the name or by the phone number. Pure.
Version : 1.0
======================================
*/
/** Shown before anything is typed when a name is being picked; a longer list also gets a search box. */
export const NAMES_SHOWN = 8;

export function findNames<T extends { name: string; phone?: string | null }>(list: readonly T[], typed: string): T[] {
    const words = typed.trim().toLowerCase().split(/\s+/).filter((w) => w !== "");
    if (words.length === 0) { return [...list]; }
    const digits = typed.replace(/\D/g, "");
    return list.filter((item) => {
        const parts = item.name.toLowerCase().split(/\s+/);
        return words.every((w) => parts.some((p) => p.startsWith(w)))
            || (digits.length >= 3 && digits.length === typed.replace(/[\s+-]/g, "").length && (item.phone ?? "").replace(/\D/g, "").includes(digits));
    });
}

/** The names to draw as buttons, the chosen one always among them. */
export function shownNames<T extends { id: string; name: string; phone?: string | null }>(list: readonly T[], typed: string, selectedId: string | null): { shown: T[]; search: boolean } {
    const top = new Set(findNames(list, typed).slice(0, NAMES_SHOWN).map((c) => c.id));
    return { shown: list.filter((c) => c.id === selectedId || top.has(c.id)), search: list.length > NAMES_SHOWN };
}
