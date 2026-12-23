"use client";

/**
 * AQVIK on the web (S97): the safety net under /app.
 *
 * If anything on a signed-in page throws while it is being drawn, Next.js used
 * to replace the whole page with its own blank "Application error" screen:
 * no tabs, no way back, and no word about what to do. This is shown instead.
 * Nothing is lost when it appears - every figure lives in the account, not on
 * this page - and "Try again" draws the page afresh.
 */
import { useEffect } from "react";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error("AQVIK page error:", error); }, [error]);
  return (
    <div className="mx-auto max-w-xl px-6 py-16">
      <h1 className="text-2xl font-semibold">This page could not be shown</h1>
      <p className="mt-3 text-muted">
        Your data is safe - it is kept in your AQVIK account, not on this page. Try again; if the page still does not open,
        open the AQVIK app on your phone, let it sync, and come back.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button onClick={() => reset()} className="rounded-full bg-primary px-5 py-2 text-sm font-medium text-black">Try again</button>
        <a href="/app" className="rounded-full border border-hairline px-5 py-2 text-sm hover:bg-surface">Open AQVIK again</a>
      </div>
      {error?.digest ? <p className="mt-6 text-xs text-muted">Reference: {error.digest}</p> : null}
    </div>
  );
}
