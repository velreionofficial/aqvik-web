"use client";

import { useEffect } from "react";

import { saveProgress, type BookProgress } from "@/lib/books/progress";

/** Remembers, in this browser, that the reader opened this part or audio episode. Renders nothing. */
export function RememberProgress({ book, ...p }: { book: string } & Omit<BookProgress, "at">) {
  const { caseN, caseSlug, kind, href, label } = p;
  useEffect(() => {
    saveProgress(book, { caseN, caseSlug, kind, href, label });
  }, [book, caseN, caseSlug, kind, href, label]);
  return null;
}
