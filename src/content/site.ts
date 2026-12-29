export type NavItem = {
  label: string;
  href: string;
};

export const siteConfig = {
  name: "AQVIK",
  tagline: "One record for your money, and the money between friends",
  /** Homepage <title>: the homepage is the app; tools, IPO and stories have their own pages. */
  homeTitle: "AQVIK — Personal finance app for India: spending, shared money and bills",
  description:
    "AQVIK is a personal finance app for India. Track spending, lend and borrow with friends on one shared record you both confirm, split group expenses, get reminded before bills are due, and ask an AI assistant about your own money. Free during beta.",
  /** Footer line, from the homepage brief. */
  footerLine: "AQVIK — Understand your money. Shape your tomorrow.",
  /** Open Graph and Twitter card title. */
  socialTitle: "AQVIK — Know where you stand. Plan where you're going.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://aqvik.com",
  locale: "en_IN",
  status: "Closed beta",
  emails: {
    support: "support@aqvik.com",
  },
  /**
   * Distribution. The app is in Google Play closed testing: only addresses on
   * the tester list can see the listing or install the build.
   */
  android: {
    packageId: "com.aqvik.personalos",
    /** Play Store listing. Visible only to enrolled testers while in closed testing. */
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.aqvik.personalos",
  },
  /**
   * Public contact number for beta enrolment. Digits only, country code first —
   * this is the format wa.me expects.
   */
  whatsapp: {
    number: "916351082185",
    display: "+91 63510 82185",
  },
  /** Official social accounts (checked 13 Dec 2026). */
  social: {
    instagram: { handle: "@aqvik_finance", url: "https://www.instagram.com/aqvik_finance/" },
    youtube: { handle: "@aqvik_world", url: "https://www.youtube.com/@aqvik_world" },
  },
  /** Other AQVIK products, shown in the footer and on the homepage. */
  products: {
    play: {
      name: "AQVIK Play",
      url: "https://aqvikplay.com",
      host: "aqvikplay.com",
      line: "Desi games, dost ke saath. Ludo, Vyapari, The Runner and Chakravyuh, free in the browser with no download and no ads.",
    },
  },
  legal: {
    jurisdiction: "India",
    updated: "2026-09-23",
  },
} as const;

/**
 * The section tabs in the header, always visible (also on phones, as a strip under the bar).
 * Each opens its own page; the homepage is the app. Updated 9 Dec 2026.
 */
export const sectionTabs: readonly NavItem[] = [
  { label: "App", href: "/" },
  { label: "Free tools", href: "/tools" },
  { label: "IPO", href: "/ipo" },
  { label: "Stories", href: "/books" },
] as const;

/** Smaller links: in the desktop bar after the tabs, and in the phone menu. */
export const moreNav: readonly NavItem[] = [
  { label: "FAQ", href: "/#faq" },
  { label: "Contact", href: "/contact" },
  { label: "Sign in", href: "/app/login" },
] as const;

/** Every "Join the beta" button points here (homepage section 8). */
export const joinBetaHref = "/#beta";

export const footerNav: readonly NavItem[] = [
  { label: "Tools", href: "/tools" },
  { label: "IPO calendar", href: "/ipo" },
  { label: "Free books", href: "/books" },
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms & Conditions", href: "/terms" },
  { label: "Delete Account", href: "/delete-account" },
  { label: "I am a driver, I have a code", href: "/driver" },
  { label: "Contact", href: "/contact" },
] as const;
