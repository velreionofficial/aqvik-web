"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, CalendarDays, Calculator, Menu, Smartphone, X, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Container } from "@/components/layout/container";
import { Logo } from "@/components/brand/logo";
import { joinBetaHref, moreNav, sectionTabs } from "@/content/site";
import { cn } from "@/lib/utils";

const TAB_ICONS: Record<string, LucideIcon> = { "/": Smartphone, "/tools": Calculator, "/ipo": CalendarDays, "/books": BookOpen };

/** A tab is active on its own page and every page under it; "App" only on the homepage. */
const isActive = (href: string, pathname: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

function Tabs({ pathname, compact = false }: { pathname: string; compact?: boolean }) {
  return (
    <ul className={cn("items-center gap-1", compact ? "grid grid-cols-4 py-2" : "flex")}>
      {sectionTabs.map((tab) => {
        const active = isActive(tab.href, pathname);
        const Icon = TAB_ICONS[tab.href];
        return (
          <li key={tab.href} className={compact ? "min-w-0" : "shrink-0"}>
            <Link
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex items-center whitespace-nowrap rounded-full py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                compact ? "w-full justify-center gap-1.5 px-1.5 text-[0.8125rem]" : "gap-2 px-3.5",
                active ? "bg-white/10 font-medium text-foreground" : "text-muted hover:bg-white/5 hover:text-foreground",
              )}
            >
              {Icon ? <Icon aria-hidden="true" className={cn("size-4 shrink-0", compact && "hidden min-[430px]:block", active ? "text-primary" : "text-muted-dim")} /> : null}
              {tab.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function SiteHeader() {
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => setOpen(false), [pathname]);

  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <header className="glass-bar sticky top-0 z-50">
      <Container>
        <div className="flex h-16 items-center justify-between gap-6">
          <Link href="/" className="shrink-0 rounded-md transition-opacity hover:opacity-80" aria-label="AQVIK — home">
            <Logo priority />
          </Link>

          <nav aria-label="Sections" className="hidden lg:block">
            <Tabs pathname={pathname} />
          </nav>

          <div className="flex items-center gap-2">
            <nav aria-label="More" className="mr-2 hidden items-center gap-5 lg:flex">
              {moreNav.map((item) => (
                <Link key={item.href} href={item.href} className="whitespace-nowrap rounded-sm text-sm text-muted transition-colors hover:text-foreground">
                  {item.label}
                </Link>
              ))}
            </nav>
            <Button asChild size="sm">
              <Link href={joinBetaHref}>Join the beta</Link>
            </Button>
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              aria-expanded={open}
              aria-controls="mobile-navigation"
              aria-label={open ? "Close menu" : "Open menu"}
              className="-mr-2 inline-flex size-10 items-center justify-center rounded-full text-muted transition-colors hover:text-foreground lg:hidden"
            >
              {open ? <X aria-hidden="true" className="size-5" /> : <Menu aria-hidden="true" className="size-5" />}
            </button>
          </div>
        </div>
      </Container>

      {/* Phones and tablets: the section tabs stay visible in a strip under the bar. */}
      <nav aria-label="Sections" className="border-t border-hairline lg:hidden">
        <Container>
          <Tabs pathname={pathname} compact />
        </Container>
      </nav>

      <div id="mobile-navigation" hidden={!open} className="border-t border-hairline lg:hidden">
        <Container>
          <nav aria-label="More mobile" className="flex flex-col py-3">
            {moreNav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded-md py-3 text-[0.9375rem] text-muted transition-colors hover:text-foreground"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </Container>
      </div>
    </header>
  );
}
