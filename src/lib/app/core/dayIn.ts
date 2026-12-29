/* eslint-disable @typescript-eslint/ban-ts-comment -- a word-for-word copy of the app's file; see the note below */
// @ts-nocheck - copied word for word from the app, whose compiler does not ask for a check on every list read; the app's own tests and this site's cover it.
/**
 * S129: the day said in a sentence ("kal", "5 tareekh", "20 december"), from the
 * app's features/aasaan/asking.ts. Change both together. Pure.
 */
const pad = (n: number) => String(n).padStart(2, "0");
const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Whole days before `today`, by the calendar and not by hours. */
export function dayBefore(today: string, days: number): string {
    const [y, m, d] = today.split("-").map(Number);
    return isoOf(new Date(y, m - 1, d - days));
}

const WORDS: Readonly<Record<string, number>> = { aaj: 0, today: 0, "आज": 0, kal: 1, yesterday: 1, "कल": 1, parso: 2, parson: 2, "परसो": 2, "परसों": 2 };
const DATE_WORD = ["tareekh", "tarikh", "taareekh", "tarik", "tareek", "तारीख"];
const MONTHS: ReadonlyArray<readonly string[]> = [
    ["jan", "january", "janvari", "जनवरी"], ["feb", "february", "farvari", "फरवरी"], ["mar", "march", "मार्च"], ["apr", "april", "अप्रैल"],
    ["may", "mai", "मई"], ["jun", "june", "जून"], ["jul", "july", "julai", "जुलाई"], ["aug", "august", "agast", "अगस्त"],
    ["sep", "sept", "september", "sitambar", "सितंबर", "सितम्बर"], ["oct", "october", "aktubar", "अक्टूबर", "अक्तूबर"], ["nov", "november", "navambar", "नवंबर", "नवम्बर"], ["dec", "december", "disambar", "दिसंबर", "दिसम्बर"],
];
const LINK = ["ko", "ka", "ki", "ke", "को", "का", "की", "के"];

/** That day of that month if there is one, and it is not ahead of today. */
function past(year: number, month: number, day: number, today: string): string | null {
    const d = new Date(year, month - 1, day);
    if (d.getMonth() !== month - 1 || d.getDate() !== day) { return null; }
    const iso = isoOf(d);
    return iso <= today ? iso : null;
}

/**
 * The day said in a sentence, and the sentence without it: "5 tareekh ko
 * diesel 2000" must not be read as an amount of 5. An entry is of a day
 * gone by, so "kal" is yesterday and "28 tareekh" is the last 28th.
 */
export function dayIn(sentence: string, today: string): { day: string | null; rest: string } {
    const words = sentence.split(/\s+/).filter(Boolean);
    const [y, m] = today.split("-").map(Number);
    const cut = (at: number, used: number, day: string) => {
        const more = LINK.includes(words[at + used]) ? 1 : 0;
        return { day, rest: [...words.slice(0, at), ...words.slice(at + used + more)].join(" ") };
    };
    for (let i = 0; i < words.length; i += 1) {
        const n = /^\d{1,2}$/.test(words[i]) ? Number(words[i]) : 0;
        if (n >= 1 && n <= 31) {
            const month = MONTHS.findIndex((names) => names.includes(words[i + 1])) + 1;
            if (month > 0) {
                const day = past(y, month, n, today) ?? past(y - 1, month, n, today);
                if (day) { return cut(i, 2, day); }
            }
            if (DATE_WORD.includes(words[i + 1])) {
                const day = past(y, m, n, today) ?? past(m === 1 ? y - 1 : y, m === 1 ? 12 : m - 1, n, today);
                if (day) { return cut(i, 2, day); }
            }
        }
        if (Object.prototype.hasOwnProperty.call(WORDS, words[i])) { return cut(i, 1, dayBefore(today, WORDS[words[i]])); }
    }
    return { day: null, rest: sentence };
}
