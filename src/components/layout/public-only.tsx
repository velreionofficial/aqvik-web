"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

/**
 * The public site's header, footer and WhatsApp button (S109). A signed-in
 * person's pages have a frame of their own, so "Join the beta" is not shown
 * to someone already using AQVIK, nor to a driver on his page. The sign-in page keeps the public frame.
 */
export function PublicOnly({ children }: { children: ReactNode }) {
  const path = usePathname() ?? "/";
  const signedIn = path === "/driver" || ((path === "/app" || path.startsWith("/app/")) && !/^\/app\/(login|signup|reset)/.test(path));
  return signedIn ? null : <>{children}</>;
}
