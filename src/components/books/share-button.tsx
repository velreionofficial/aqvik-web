"use client";

import { useState } from "react";
import { Check, Link2, Share2 } from "lucide-react";

import { siteConfig } from "@/content/site";

/**
 * Share a story or audio page: the phone's own share sheet where there is one (WhatsApp, Instagram,
 * Telegram, anything installed), plus a direct WhatsApp link and copy-link for desktops.
 */
export function ShareButton({ path, text, label = "Share karo" }: { path: string; text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const url = new URL(path, siteConfig.url).toString();
  const message = `${text}\n${url}`;

  const share = async () => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: text, text, url });
        return;
      } catch {
        // cancelled or not allowed: fall through to copy
      }
    }
    await copy();
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Link copy karo:", url);
    }
  };

  const pill = "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={share} className={`${pill} glass text-foreground hover:bg-white/10`}>
        <Share2 aria-hidden="true" className="size-4" /> {label}
      </button>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(message)}`}
        target="_blank"
        rel="noopener noreferrer"
        className={`${pill} bg-[#25D366]/15 text-[#5EE08F] ring-1 ring-[#25D366]/30 hover:bg-[#25D366]/25`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 fill-current"><path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.4-.5c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.2-.3-.3-.6-.4zM12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2z" /></svg>
        WhatsApp
      </a>
      <button type="button" onClick={copy} aria-live="polite" className={`${pill} text-muted hover:bg-white/10 hover:text-foreground`}>
        {copied ? <Check aria-hidden="true" className="size-4 text-[#5EEAA4]" /> : <Link2 aria-hidden="true" className="size-4" />}
        {copied ? "Link copy ho gaya" : "Link copy"}
      </button>
    </div>
  );
}
