"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";

export type HubTool = { slug: string; name: string; cardLine: string; keywords: string };

/**
 * One search box over every tool, matching English, Hinglish and Hindi keywords from
 * tool-groups.ts. Suggestions appear while typing; with nothing typed it shows nothing.
 */
export function HubSearch({ tools, total }: { tools: readonly HubTool[]; total: number }) {
  const [query, setQuery] = React.useState("");
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = words.length
    ? tools.filter((t) => words.every((w) => `${t.name} ${t.cardLine} ${t.keywords}`.toLowerCase().includes(w))).slice(0, 6)
    : [];

  return (
    <div className="relative max-w-xl">
      <label htmlFor="hub-search" className="sr-only">Search {total} free tools</label>
      <Search aria-hidden="true" className="pointer-events-none absolute left-5 top-[1.6rem] size-5 -translate-y-1/2 text-muted-dim" />
      <input
        id="hub-search"
        type="search"
        autoComplete="off"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search: EMI, GST bill, किराया रसीद…"
        className="h-[3.25rem] w-full rounded-full border border-white/10 bg-white/[0.04] pl-13 pr-5 text-[1rem] text-foreground placeholder:text-muted-dim focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/40"
        style={{ paddingLeft: "3.25rem" }}
      />
      {words.length ? (
        <div className="glass absolute inset-x-0 top-[3.75rem] z-20 overflow-hidden rounded-2xl">
          {matches.length ? (
            <ul className="divide-y divide-hairline">
              {matches.map((t) => (
                <li key={t.slug}>
                  <Link href={`/tools/${t.slug}`} className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-white/[0.05] focus-visible:bg-white/[0.05] focus-visible:outline-none">
                    <span className="min-w-0">
                      <span className="block font-medium text-foreground">{t.name}</span>
                      <span className="block truncate text-sm text-muted">{t.cardLine}</span>
                    </span>
                    <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-primary-soft" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-4 text-sm text-muted">
              No tool matches &ldquo;{query.trim()}&rdquo;. <Link href="/tools" className="text-primary-soft hover:underline">See all {total} tools</Link>
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
