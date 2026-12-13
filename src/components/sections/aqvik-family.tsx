import Image from "next/image";
import { ArrowUpRight } from "lucide-react";

import { Section } from "@/components/layout/section";
import { InstagramIcon, YoutubeIcon } from "@/components/brand/social-icons";
import { siteConfig } from "@/content/site";

/** Other AQVIK products and the social channels, near the end of the homepage. */
export function AqvikFamily() {
  const { play } = siteConfig.products;
  const { instagram, youtube } = siteConfig.social;

  return (
    <Section id="more-from-aqvik" title="More from AQVIK" description="A free games site from the same team, and the channels where we post scam stories and money tips.">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <a
          href={play.url}
          target="_blank"
          rel="noopener"
          className="group glass grid overflow-hidden rounded-2xl sm:grid-cols-[minmax(0,1fr)_14rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <div className="flex flex-col justify-between gap-6 p-6 sm:p-8">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#F2C14E]">An AQVIK product</p>
              <h3 className="mt-3 text-2xl font-semibold tracking-[-0.01em] text-foreground">{play.name}</h3>
              <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted">{play.line}</p>
            </div>
            <span className="inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full bg-[#F2C14E] px-4 py-2 text-sm font-semibold text-black transition-transform group-hover:translate-x-0.5">
              Play at {play.host} <ArrowUpRight aria-hidden="true" className="size-4" />
            </span>
          </div>
          <div className="relative hidden aspect-[4/5] sm:block">
            <Image src="/images/aqvik-play-poster.webp" alt="AQVIK Play: Ludo, Vyapari, The Runner and Chakravyuh" fill sizes="224px" className="object-cover" />
          </div>
        </a>

        <div className="grid gap-4">
          <a
            href={youtube.url}
            target="_blank"
            rel="noopener"
            className="glass flex items-center gap-4 rounded-2xl p-6 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[#FF0033]/15 text-[#FF4D6A]"><YoutubeIcon className="size-6" /></span>
            <span className="min-w-0">
              <span className="block font-semibold text-foreground">YouTube · {youtube.handle}</span>
              <span className="block text-sm text-muted">Full Digital Thug Life episodes and Shorts</span>
            </span>
            <ArrowUpRight aria-hidden="true" className="ml-auto size-4 shrink-0 text-muted" />
          </a>
          <a
            href={instagram.url}
            target="_blank"
            rel="noopener"
            className="glass flex items-center gap-4 rounded-2xl p-6 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[#E1306C]/15 text-[#F06292]"><InstagramIcon className="size-6" /></span>
            <span className="min-w-0">
              <span className="block font-semibold text-foreground">Instagram · {instagram.handle}</span>
              <span className="block text-sm text-muted">A daily reel on scams, tools and money</span>
            </span>
            <ArrowUpRight aria-hidden="true" className="ml-auto size-4 shrink-0 text-muted" />
          </a>
        </div>
      </div>
    </Section>
  );
}
