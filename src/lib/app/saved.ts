/* S160: money put away in an FD, RD or savings (an account of its own in the app). It is the person's, but nothing is paid from it. */
export const SAVED_TYPE = "investment_account";
export const atHand = <T extends { type?: string | null }>(accounts: readonly T[]): T[] => accounts.filter((a) => a.type !== SAVED_TYPE);
export const savedIn = <T extends { type?: string | null }>(accounts: readonly T[]): T[] => accounts.filter((a) => a.type === SAVED_TYPE);
/** The ones to choose from for an entry; all of them when there is no other. */
export const toPayWith = <T extends { type?: string | null }>(accounts: readonly T[]): T[] => { const own = atHand(accounts); return own.length > 0 ? own : [...accounts]; };
