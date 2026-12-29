"use client";

/** The first steps of a new business, and its own details (S119). Both are optional: nothing waits for them. */
import { useEffect, useState } from "react";
import { ChevronRight, CircleCheck, Circle } from "lucide-react";

import type { Business } from "@/lib/app/billPrint";
import { Panel } from "./home";
import { ActionForm, useSay, useWork, type Field } from "./work";

export const GSTIN_OK = /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/;
const IFSC_OK = /^[A-Z]{4}0[A-Z\d]{6}$/;

export type StepKey = "business" | "account" | "vehicle" | "people";
export function Setup({ profileId, steps }: { profileId: string; steps: ReadonlyArray<{ k: StepKey; done: boolean; go: () => void }> }) {
  const t = useSay(); const key = `aqvik.setup.${profileId}`; const [hidden, setHidden] = useState(true);
  useEffect(() => { try { setHidden(localStorage.getItem(key) === "1"); } catch { setHidden(false); } }, [key]);
  if (hidden || steps.every((s) => s.done)) return null;
  const words: Record<StepKey, [string, string]> = {
    business: [t("Business details", "Business ki detail", "कारोबार की जानकारी"), t("Name, address, GST. Printed on your bills.", "Naam, pata, GST. Bill par chhapega.", "नाम, पता, जीएसटी। बिल पर छपेगा।")],
    account: [t("Cash and bank", "Cash aur bank", "नकद और बैंक"), t("Where your money is, and how much", "Paisa kahan hai aur kitna", "पैसा कहाँ है और कितना")],
    vehicle: [t("Your vehicles", "Apni gaadiyan", "अपनी गाड़ियाँ"), t("Number, driver and papers", "Number, driver aur kaagaz", "नंबर, ड्राइवर और काग़ज़")],
    people: [t("Old dues", "Purana lena-dena", "पुराना लेना-देना"), t("Who already owes you, and whom you owe", "Kisse pehle ka lena hai, kisko dena hai", "किससे पहले का लेना है, किसको देना है")],
  };
  return (
    <Panel title={t("Get started", "Shuru karo", "शुरू करें")} action={<button type="button" onClick={() => { setHidden(true); try { localStorage.setItem(key, "1"); } catch { /* shown again next time */ } }} className="min-h-11 text-sm text-muted hover:text-foreground">{t("Skip", "Baad mein", "बाद में")}</button>}>
      <ul className="grid gap-2 sm:grid-cols-2">{steps.map((s) => <li key={s.k}><button type="button" onClick={s.go} className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-hairline px-3 py-2.5 text-left hover:border-hairline-strong">
        {s.done ? <CircleCheck aria-label={t("Done", "Ho gaya", "हो गया")} className="size-5 shrink-0 text-emerald-400" /> : <Circle aria-hidden="true" className="size-5 shrink-0 text-muted-dim" />}
        <span className="min-w-0 flex-1"><span className="block text-sm">{words[s.k][0]}</span><span className="block text-xs text-muted">{words[s.k][1]}</span></span><ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-dim" /></button></li>)}</ul>
    </Panel>
  );
}

type Key = "tradeName" | "legalName" | "phone" | "address" | "gstin" | "bankName" | "accountNumber" | "ifsc" | "upiId";
export function BusinessForm({ current, onSave }: { current: Business; onSave: (form: Business) => Promise<boolean> }) {
  const t = useSay(); const w = useWork(); const [saved, setSaved] = useState(false);
  const f = (k: Key, label: string, more: Partial<Field> = {}): Field => ({ k, label, optional: true, quiet: true, ...more });
  const own = t("Printed on bills, so customers know where to pay.", "Bill par chhapega, taki customer ko pata ho paisa kahan bhejna hai.", "बिल पर छपेगा, ताकि ग्राहक को पता हो पैसा कहाँ भेजना है।");
  return (
    <Panel className="max-w-2xl">
      <p className="mb-4 text-sm text-muted">{t("Everything here is optional and is printed on your bills.", "Yahan sab optional hai aur aapke bill par chhapta hai.", "यहाँ सब वैकल्पिक है और आपके बिल पर छपता है।")}</p>
      <ActionForm key={w.profile.id} start={Object.fromEntries((["tradeName", "legalName", "phone", "address", "gstin", "bankName", "accountNumber", "ifsc", "upiId"] as const).map((k) => [k, String(current[k] ?? "")]))}
        fields={[f("tradeName", t("Company or business name", "Company ya business ka naam", "कंपनी या कारोबार का नाम"), { wide: true }), f("legalName", t("Owner or legal name", "Malik ya legal naam", "मालिक या क़ानूनी नाम")), f("phone", t("Phone", "Phone", "फ़ोन"), { type: "phone" }),
          f("address", t("Address", "Pata", "पता"), { wide: true }), f("gstin", "GSTIN", { wide: true }), f("bankName", t("Bank", "Bank", "बैंक"), { hint: own }), f("accountNumber", t("Account number", "Account number", "खाता नंबर"), { type: "number" }), f("ifsc", "IFSC"), f("upiId", "UPI ID")]}
        onSave={async (v) => {
          setSaved(false); const up = (x?: string) => (x ?? "").replace(/\s/g, "").toUpperCase(); const gstin = up(v.gstin); const ifsc = up(v.ifsc);
          if (gstin && gstin !== up(current.gstin) && !GSTIN_OK.test(gstin)) return t("GSTIN has 15 letters and numbers. Check it, or leave it empty.", "GSTIN 15 ank-akshar ka hota hai. Jaancho, ya khali chhodo.", "GSTIN 15 अंक-अक्षर का होता है। जाँचें, या खाली छोड़ें।");
          if (ifsc && ifsc !== up(current.ifsc) && !IFSC_OK.test(ifsc)) return t("IFSC has 11 letters and numbers, like SBIN0001234.", "IFSC 11 ank-akshar ka hota hai, jaise SBIN0001234.", "IFSC 11 अंक-अक्षर का होता है, जैसे SBIN0001234।");
          const ok = await onSave({ ...Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x.trim()])), gstin, ifsc }); setSaved(ok);
          return ok ? null : t("Could not save. Try again.", "Save nahi hua. Phir se karo.", "सेव नहीं हुआ। फिर से करें।");
        }} />
      {saved ? <p role="status" className="mt-3 text-sm text-emerald-400">{t("Saved.", "Save ho gaya.", "सेव हो गया।")}</p> : null}
    </Panel>
  );
}
