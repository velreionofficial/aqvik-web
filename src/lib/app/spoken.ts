/**
 * What AQVIK says out loud on the website (S83). The same rules as the
 * app's lib/spoken.ts, and the same words:
 *
 * - Many people AQVIK is for would rather hear a figure than read it, so
 *   the Overview can be listened to.
 * - Two voices: Hindi (Devanagari) and English.
 * - Numbers are said the Indian way by construction: an amount is split
 *   into crore, lakh and thousand here, with the unit words written out,
 *   so no browser voice can read 150000 as "one hundred fifty thousand".
 *
 * Pure: no window, no speechSynthesis. Every sentence states a figure it
 * was given.
 */
export type Voice = "hi" | "en";
export type Spoken = { hi: string; en: string };

export const localeOf = (voice: Voice): string => (voice === "hi" ? "hi-IN" : "en-IN");

const UNITS: Record<Voice, { crore: string; lakh: string; thousand: string; rupee: string; rupees: string; paise: string; zero: string }> = {
  hi: { crore: "करोड़", lakh: "लाख", thousand: "हज़ार", rupee: "रुपया", rupees: "रुपये", paise: "पैसे", zero: "शून्य" },
  en: { crore: "crore", lakh: "lakh", thousand: "thousand", rupee: "rupee", rupees: "rupees", paise: "paise", zero: "zero" },
};

/** A whole number as it is said in India: "1 lakh 50 thousand 500". */
export function spokenNumber(value: number, voice: Voice): string {
  const n = Math.floor(Math.abs(Number.isFinite(value) ? value : 0));
  const u = UNITS[voice];
  if (n === 0) return u.zero;
  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;
  if (crore) parts.push(`${crore} ${u.crore}`);
  if (lakh) parts.push(`${lakh} ${u.lakh}`);
  if (thousand) parts.push(`${thousand} ${u.thousand}`);
  if (rest) parts.push(String(rest));
  return parts.join(" ");
}

/** Paise as spoken rupees. The sign is the sentence's to say. Paise are said only when there are some. */
export function spokenRupees(paise: number, voice: Voice): string {
  const total = Math.round(Math.abs(Number.isFinite(paise) ? paise : 0));
  const rupees = Math.floor(total / 100);
  const rem = total % 100;
  const u = UNITS[voice];
  const main = `${spokenNumber(rupees, voice)} ${rupees === 1 ? u.rupee : u.rupees}`;
  return rem ? `${main} ${rem} ${u.paise}` : main;
}

export type OverviewFacts = { balancePaise: number; monthInPaise: number; monthOutPaise: number };

/** The Overview's three figures as sentences, in the same order as the page. */
export function spokenOverview(f: OverviewFacts): Spoken {
  const make = (v: Voice): string => {
    const R = (p: number) => spokenRupees(p, v);
    const left = f.monthInPaise - f.monthOutPaise;
    const balance = v === "hi"
      ? (f.balancePaise < 0 ? `आपके खातों में ${R(f.balancePaise)} कम हैं।` : `आपके पास कुल ${R(f.balancePaise)} हैं।`)
      : (f.balancePaise < 0 ? `Your accounts are short by ${R(f.balancePaise)}.` : `You have ${R(f.balancePaise)} in all.`);
    if (f.monthInPaise === 0 && f.monthOutPaise === 0) {
      return `${balance} ${v === "hi" ? "इस महीने अभी कोई एंट्री नहीं है।" : "Nothing is written for this month yet."}`;
    }
    const month = left >= 0
      ? (v === "hi"
        ? `इस महीने ${R(f.monthInPaise)} आए, ${R(f.monthOutPaise)} गए, और ${R(left)} बचे।`
        : `This month ${R(f.monthInPaise)} came in, ${R(f.monthOutPaise)} went out, and ${R(left)} is left.`)
      : (v === "hi"
        ? `इस महीने ${R(f.monthInPaise)} आए और ${R(f.monthOutPaise)} गए। आमदनी से ${R(left)} ज़्यादा खर्च हुआ।`
        : `This month ${R(f.monthInPaise)} came in and ${R(f.monthOutPaise)} went out. That is ${R(left)} more than came in.`);
    return `${balance} ${month}`;
  };
  return { hi: make("hi"), en: make("en") };
}

/** Reads the saved choice of voice; anything else is Hindi, the voice most people here will want. */
export function voiceFrom(saved: unknown): Voice {
  return saved === "en" ? "en" : "hi";
}

/** True when the browser lists a voice for this locale; an empty list means "cannot tell yet", which counts as yes. */
export function hasVoiceFor(voices: ReadonlyArray<{ lang?: string }>, voice: Voice): boolean {
  if (voices.length === 0) return true;
  const want = voice === "hi" ? /^hi([-_]|$)/i : /^en([-_]|$)/i;
  return voices.some((v) => want.test(v.lang ?? ""));
}
