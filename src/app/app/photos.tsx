"use client";

/** Photos of papers (S118): choosing or taking one, its small picture beside the thing it belongs to, and the whole picture when pressed. */
import { useEffect, useRef, useState } from "react";
import { Camera, FileText, Trash2, X } from "lucide-react";

import { isPdf, MAX_PHOTOS, photosOf, type Photo } from "@/lib/app/photos";
import { small, useSay, useWork } from "./work";

const LONGEST = 1600; const MOST = 2_900_000;
/** A picture made small enough to send on a slow line, still sharp enough to read a slip. Null when the browser cannot read it. */
export async function shrink(file: File): Promise<string | null> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    for (const [side, quality] of [[LONGEST, 0.75], [1200, 0.65], [900, 0.55]] as const) {
      const k = Math.min(1, side / Math.max(bitmap.width, bitmap.height)); const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * k)); canvas.height = Math.max(1, Math.round(bitmap.height * k));
      const c = canvas.getContext("2d"); if (!c) return null;
      c.fillStyle = "#fff"; c.fillRect(0, 0, canvas.width, canvas.height); c.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", quality).split(",")[1] ?? "";
      if (data && data.length <= MOST) return data;
    }
    return null;
  } catch { return null; }
}

/** One button for the camera or the gallery; a phone offers both by itself. */
export function PhotoButton({ onFiles, disabled, label, icon = false }: { onFiles: (f: File[]) => void; disabled?: boolean; label: string; icon?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  return <><input ref={ref} type="file" accept="image/*" multiple hidden onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; if (f.length > 0) onFiles(f); }} />
    <button type="button" disabled={disabled} aria-label={label} onClick={() => ref.current?.click()} className={icon ? "grid size-11 shrink-0 place-items-center rounded-xl border border-hairline-strong text-muted hover:text-foreground disabled:opacity-60" : small}><Camera aria-hidden="true" className={icon ? "size-4" : "size-3.5"} />{icon ? null : label}</button></>;
}

/** Photos chosen on a form that is not saved yet. */
export function PhotoPick({ files, onFiles, label, icon = false }: { files: readonly File[]; onFiles: (f: File[]) => void; label: string; icon?: boolean }) {
  const [urls, setUrls] = useState<string[]>([]);
  useEffect(() => { const u = files.map((f) => URL.createObjectURL(f)); setUrls(u); return () => u.forEach((x) => URL.revokeObjectURL(x)); }, [files]);
  return <span className="flex flex-wrap items-center gap-2"><PhotoButton icon={icon} label={label} disabled={files.length >= MAX_PHOTOS} onFiles={(f) => onFiles([...files, ...f].slice(0, MAX_PHOTOS))} />
    {urls.map((u, i) => <button key={u} type="button" onClick={() => onFiles(files.filter((_, j) => j !== i))} aria-label={`× ${i + 1}`} className="relative size-11 overflow-hidden rounded-lg border border-hairline-strong"><img src={u} alt="" className="size-full object-cover" /><X aria-hidden="true" className="absolute right-0 top-0 size-4 rounded-bl bg-black/70" /></button>)}</span>;
}

function Thumb({ photo, onOpen }: { photo: Photo; onOpen: () => void }) {
  const w = useWork(); const t = useSay(); const [url, setUrl] = useState<string | null | undefined>(undefined); const read = w.photos.read;
  useEffect(() => { let on = true; void read(photo.file).then((u) => { if (on) setUrl(u); }).catch(() => { if (on) setUrl(null); }); return () => { on = false; }; }, [photo.file, read]);
  return <button type="button" onClick={onOpen} disabled={!url} aria-label={t("Open photo", "Photo kholo", "फ़ोटो खोलें")} className="grid size-16 place-items-center overflow-hidden rounded-xl border border-hairline-strong bg-white/[0.04] text-center text-[10px] leading-tight text-muted">{url && isPdf(photo.file) ? <span className="grid justify-items-center gap-1"><FileText aria-hidden="true" className="size-6" />PDF</span> : url ? <img src={url} alt="" className="size-full object-cover" /> : url === null ? t("Not online yet", "Abhi online nahi", "अभी ऑनलाइन नहीं") : "…"}</button>;
}

/** The photos of one thing, with a button to add more. */
export function Photos({ owner, label, title }: { owner: string; /** Only the photos of this paper, and new ones are marked so. */ label?: string; title?: string }) {
  const w = useWork(); const t = useSay(); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<string | null>(null); const [open, setOpen] = useState<Photo | null>(null); const [ask, setAsk] = useState(false); const [url, setUrl] = useState<string | null>(null);
  const all = photosOf(w.file("photos.json"), owner); const list = label === undefined ? all : all.filter((p) => (p.label ?? "") === label); const ref = useRef<HTMLDialogElement>(null); const read = w.photos.read;
  useEffect(() => { const d = ref.current; if (open && d && !d.open) d.showModal(); if (open) void read(open.file).then(setUrl); }, [open, read]);
  const close = () => { setOpen(null); setAsk(false); setUrl(null); };
  async function add(files: File[]) {
    setBusy(true); setMsg(null);
    try { const bad = await w.photos.add(owner, files, label); if (bad) setMsg(bad); w.reload(); } catch { setMsg(t("No connection. Try again.", "Internet nahi hai. Phir se karo.", "इंटरनेट नहीं है। फिर से करें।")); } finally { setBusy(false); }
  }
  async function remove() { if (!open) return; setBusy(true); try { if (await w.photos.remove(owner, open.file)) { w.reload(); close(); } else setMsg(t("Could not remove it.", "Nahi hata.", "नहीं हटा।")); } catch { setMsg(t("No connection. Try again.", "Internet nahi hai. Phir se karo.", "इंटरनेट नहीं है। फिर से करें।")); } finally { setBusy(false); } }
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">{title ? <span className="mr-1 text-sm text-muted">{title}</span> : null}{list.map((p) => <Thumb key={p.file} photo={p} onOpen={() => setOpen(p)} />)}
        <PhotoButton disabled={busy || all.length >= MAX_PHOTOS} onFiles={(f) => void add(f)} label={busy ? t("Sending...", "Bhej rahe hain...", "भेज रहे हैं...") : t("Add photo", "Photo lagao", "फ़ोटो लगाएँ")} /></div>
      {msg ? <p role="alert" className="mt-2 text-xs text-red-400">{msg}</p> : null}
      {open ? <dialog ref={ref} onClose={close} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }} aria-label={t("Photo", "Photo", "फ़ोटो")} className="m-auto max-h-[95dvh] w-fit max-w-[95vw] overflow-auto rounded-2xl border border-hairline-strong bg-surface p-3 text-foreground backdrop:bg-black/80">
        {url && isPdf(open.file) ? <p className="grid justify-items-center gap-2 p-8 text-sm"><FileText aria-hidden="true" className="size-10" />{open.name ?? "PDF"}<span className="text-xs text-muted">{t("Download it to read it.", "Padhne ke liye download karo.", "पढ़ने के लिए डाउनलोड करें।")}</span></p> : url ? <img src={url} alt={t("Photo of the paper", "Kaagaz ki photo", "काग़ज़ की फ़ोटो")} className="max-h-[80dvh] max-w-full rounded-lg object-contain" /> : <p className="p-8 text-sm text-muted">…</p>}
        <div className="mt-3 flex flex-wrap justify-end gap-2">{url ? <a href={url} download={open.name ?? open.file} className={small}>{t("Download", "Download", "डाउनलोड")}</a> : null}
          {ask ? <button type="button" disabled={busy} onClick={() => void remove()} className={`${small} !border-red-400/50 text-red-300`}>{t("Yes, delete", "Haan, hatao", "हाँ, हटाएँ")}</button> : <button type="button" onClick={() => setAsk(true)} className={`${small} text-muted`}><Trash2 aria-hidden="true" className="size-3.5" />{t("Delete", "Hatao", "हटाएँ")}</button>}
          <button type="button" onClick={() => ref.current?.close()} className={small}>{t("Close", "Band karo", "बंद करें")}</button></div></dialog> : null}
    </div>
  );
}
