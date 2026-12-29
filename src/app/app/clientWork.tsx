"use client";

/**
 * A freelancer's client work (S151): who still owes, every job with what has
 * come and what is left, and the year's figures for the tax return. The same
 * file, rules and entries as the app's "Client ka kaam".
 */
import { MessageCircle, Plus } from "lucide-react";
import { useRef, useState } from "react";

import { categoryId } from "@/lib/app/categories";
import { checkGstin } from "@/lib/gst/gstin";
import { newItem, recordId, removeItem, timeOf } from "@/lib/app/writes";
import { whatsappUrl } from "@/lib/app/overview";
import { dayWord, word } from "@/lib/app/words";
import {
  clientTotals, editProblem, expectedReceipt, isOverdue, leftOf, orderWork, paidProblem, planPaidIncome, planPayment, readWorkFile, taxYearLabel, TDS_RATES, toPaise, totalPaiseOf,
  withNewWork, withoutWork, withPaid, withPaymentGone, withWork, withWorkEdited, WORK_CATEGORY, WORK_GST_RATES, workProblem, workSummary,
  type RestAs, type WorkDraft, type WorkItem, type WorkPayment,
} from "@/lib/app/work";
import { button, primary } from "./details";
import { Heading, Panel } from "./home";
import { ActionForm, chipOf, Confirm, NEW, partyId, partyName, rs, Sheet, small, Tiles, useSay, useSheet, useWork, type Field, type Values } from "./work";

const FILE = "client-work.json";
type Open = "add" | { pay: WorkItem } | { edit: WorkItem } | { remove: WorkItem } | { undo: WorkItem; payment: WorkPayment };

export function ClientWorkPage({ title }: { title: string }) {
  const w = useWork(); const t = useSay(); const { sheet, show, close } = useSheet<Open>();
  const [view, setView] = useState<"all" | "open" | "done">("all"); const [tax, setTax] = useState(false);
  /** Payments whose entry is gone while the job was not yet told: pressing again finishes it. */
  const taken = useRef(new Set<string>());
  const items = readWorkFile(w.file(FILE)).items; const sum = workSummary(items, w.today); const business = (w.file("business.json") ?? {}) as { upiId?: string; gstin?: string };
  const canGst = checkGstin(business.gstin ?? "").ok; const failed = word(w.lang, "failed");
  const list = orderWork(items).filter((i) => view === "all" || (view === "open") === (i.status === "pending"));
  const clients = clientTotals(items).filter((c) => c.clientName !== "");
  const problem = (p: "title" | "amount" | "tds" | "due" | "less") => ({
    title: t("Write what the work was.", "Kaam kya tha, likho.", "काम क्या था, लिखें।"), amount: t("Enter the fee in rupees.", "Fees rupees mein likho.", "फीस रुपये में लिखें।"),
    tds: t("TDS must be between 0 and 30%.", "TDS 0 se 30% ke beech ho.", "TDS 0 से 30% के बीच हो।"), due: t("The due date must be on or after the billing date.", "Due date bill ki date ya uske baad ki ho.", "देय तारीख बिल की तारीख या उसके बाद की हो।"),
    less: t("The fee cannot be less than what has already come.", "Fees us se kam nahi ho sakti jitna aa chuka hai.", "फीस उससे कम नहीं हो सकती जितना आ चुका है।"),
  })[p];

  function jobForm(item: WorkItem | null) {
    const fields: Field[] = [
      { k: "client", label: t("Client", "Client", "क्लाइंट"), type: "party", kind: "customer", optional: true },
      { k: "title", label: t("What work", "Kya kaam", "क्या काम"), wide: true, hint: t("Logo design, website, March retainer...", "Logo design, website, March retainer...", "लोगो डिज़ाइन, वेबसाइट, मार्च रिटेनर...") },
      { k: "amount", label: t("Fee (₹)", "Fees (₹)", "फीस (₹)"), type: "money" }, { k: "date", label: t("Billed on", "Bill ki date", "बिल की तारीख"), type: "date" },
      { k: "tds", label: t("TDS the client cuts", "Client kitna TDS kaatega", "क्लाइंट कितना TDS काटेगा"), type: "select", options: TDS_RATES.map((r) => [String(r), r === 0 ? t("None", "Nahi", "नहीं") : `${r}%`] as const) },
      { k: "due", label: t("Payment due", "Payment kab tak", "भुगतान कब तक"), type: "date", optional: true },
      ...(canGst || (item?.gstRate ?? 0) > 0 ? [{ k: "gst", label: t("GST you add", "Tum kitna GST jodte ho", "आप कितना GST जोड़ते हैं"), type: "select" as const, options: WORK_GST_RATES.map((r) => [String(r), r === 0 ? t("No GST", "GST nahi", "GST नहीं") : `${r}%`] as const) }] : []),
    ];
    const draftOf = (v: Values): WorkDraft => ({ date: v.date ?? "", clientId: "", clientName: partyName(w, v.client ?? ""), title: v.title ?? "", amount: v.amount ?? "", tdsRate: Number(v.tds ?? 0), dueDate: v.due ?? "", gstRate: Number(v.gst ?? 0) });
    const start: Values = item ? { client: item.clientId || (item.clientName ? NEW + item.clientName : ""), title: item.title, amount: item.amount, date: item.date, tds: String(item.tdsRate), due: item.dueDate, gst: String(item.gstRate ?? 0) } : { date: w.today, tds: "0", gst: "0" };
    return <ActionForm fields={fields} start={start} onDone={close}
      below={(v) => { const d = draftOf(v); return totalPaiseOf(d) > 0 && (d.tdsRate > 0 || (d.gstRate ?? 0) > 0) ? t(`Client pays ${rs(totalPaiseOf(d))}. Should reach you: ${rs(expectedReceipt(d))}`, `Client dega ${rs(totalPaiseOf(d))}. Tumhare paas aana chahiye: ${rs(expectedReceipt(d))}`, `क्लाइंट देगा ${rs(totalPaiseOf(d))}। आपके पास आना चाहिए: ${rs(expectedReceipt(d))}`) : null; }}
      onSave={async (v) => {
        const d = draftOf(v); const wrong = item ? editProblem(item, d) : workProblem(d); if (wrong) return problem(wrong);
        const client = d.clientName ? await partyId(w, v.client ?? "", "customer") : ""; if (client === null) return t("Could not add this name.", "Ye naam nahi juda.", "यह नाम नहीं जुड़ा।");
        const ready = { ...d, clientId: client }; const now = new Date().toISOString(); const id = item?.id ?? recordId();
        return (await w.change(FILE, (f) => (item ? withWorkEdited(f, id, ready, now) : withNewWork(f, ready, id, now)))) ? null : failed;
      }} />;
  }

  function payForm(item: WorkItem) {
    const left = leftOf(item);
    const restWord = (r: RestAs) => ({ later: t("It comes later", "Baad mein aayega", "बाद में आएगा"), tds: t("Client cut it as TDS", "Client ne TDS kaata", "क्लाइंट ने TDS काटा"), letgo: t("I let it go", "Chhod diya", "छोड़ दिया") })[r];
    const short = (v: Values) => { const r = toPaise(v.got ?? "") ?? 0; return r > 0 ? left.netPaise - r : 0; };
    const id = crypto.randomUUID();
    return <ActionForm onDone={close} start={{ got: String(left.netPaise / 100), on: w.today, rest: "later" }} label={t("Save payment", "Payment save karo", "भुगतान सेव करें")}
      fields={[
        { k: "got", label: t("Amount that reached your account (₹)", "Account mein kitna aaya (₹)", "खाते में कितना आया (₹)"), type: "money", hint: `${t("Expected", "Aana chahiye", "आना चाहिए")}: ${rs(left.netPaise)}` },
        { k: "on", label: t("Date received", "Kab mila", "कब मिला"), type: "date", max: w.today },
        { k: "rest", label: t("Less came. What about the rest?", "Kam aaya. Baaki ka kya karna hai?", "कम आया। बाकी का क्या करना है?"), type: "select", wide: true, options: (["later", "tds", "letgo"] as const).map((r) => [r, restWord(r)] as const), show: (v) => short(v) > 0 },
        { k: "account", label: t("Received in", "Kis account mein", "किस खाते में"), type: "account" },
      ]}
      below={(v) => { if (short(v) <= 0) return null; const p = planPayment(item, toPaise(v.got ?? "") ?? 0, (v.rest ?? "later") as RestAs); return `${p.leftPaise > 0 ? `${t("Still to come after this", "Iske baad aana baaki", "इसके बाद आना बाकी")}: ${rs(p.leftPaise)}` : t("This job is then fully paid.", "Is kaam ka poora paisa mil jayega.", "इस काम का पूरा पैसा मिल जाएगा।")}${p.tdsPaise > 0 ? ` · TDS ${rs(p.tdsPaise)}` : ""}`; }}
      onSave={async (v) => {
        const rest = (short(v) > 0 ? v.rest ?? "later" : "later") as RestAs; const wrong = paidProblem(item, v.got ?? "", v.account ?? "", rest);
        if (wrong) return ({ received: t("Enter the amount that reached your account.", "Account mein jitna aaya, wo likho.", "खाते में जितना आया, वह लिखें।"), tooMuch: t("That is more than what is left on this job.", "Ye is kaam ke baaki se zyada hai.", "यह इस काम के बाकी से ज़्यादा है।"),
          tdsTooMuch: t("That is more than a client can cut as TDS (20% of the fee at most).", "Client itna TDS nahi kaat sakta (fees ka zyada se zyada 20%).", "क्लाइंट इतना TDS नहीं काट सकता (फीस का अधिकतम 20%)।"), account: word(w.lang, "pAccount") })[wrong];
        const receivedPaise = toPaise(v.got ?? "") ?? 0; const now = new Date().toISOString(); const on = v.on || w.today; const plan = planPaidIncome(item, receivedPaise, v.account ?? "");
        /* The money first; the same id each time the button is pressed, so it is never written twice. */
        const entry = newItem({ id, ...plan, categoryId: categoryId("income", WORK_CATEGORY), tags: ["book:shop", ...plan.tags] }, { profile: w.profile, id, at: timeOf(on, w.today, now), now });
        if (!(await w.push([entry]))) return failed;
        return (await w.change(FILE, (f) => withPaid(f, item.id, { id, on, receivedPaise, rest, eventId: id }, now))) ? null : t("The money is written, but the job was not. Press save again.", "Paisa likh gaya, par kaam par nahi. Phir se save dabao.", "पैसा लिख गया, पर काम पर नहीं। फिर से सेव दबाएँ।");
      }} />;
  }

  async function undo(item: WorkItem, p: WorkPayment): Promise<string | null> {
    const now = new Date().toISOString(); const e = w.entries.find((x) => x.id === p.eventId); const gone = taken.current.has(p.id);
    if (!e && !gone) return t("Its entry is not on this page. Take it back in the app.", "Iski entry is page par nahi hai. App mein wapas lo.", "इसकी एंट्री इस पेज पर नहीं है। ऐप में वापस लें।");
    if (e && !gone && !(await w.push([removeItem(e, now)]))) return failed;
    taken.current.add(p.id);
    return (await w.change(FILE, (f) => withPaymentGone(f, item.id, p.id, now))) ? null : failed;
  }

  function remind(item: WorkItem) {
    const phone = w.people.find((p) => p.id === item.clientId)?.phone; const amount = rs(leftOf(item).netPaise); const name = item.clientName; const me = w.businessName ? ` - ${w.businessName}` : "";
    const day = item.dueDate ? dayWord(w.lang, item.dueDate) : ""; const late = isOverdue(item, w.today);
    const when = day ? (late ? t(` (it was due on ${day})`, ` (${day} tak dena tha)`, ` (${day} तक देना था)`) : t(`, due by ${day}`, ` ${day} tak`, `, ${day} तक`)) : "";
    const text = t(`Hello${name ? ` ${name}` : ""}, a gentle reminder: ${amount} is pending for "${item.title}"${when}. Please share a payment date. Thank you!${me}`,
      `Namaste${name ? ` ${name} ji` : ""}, yaad dilana tha: "${item.title}" ka ${amount} baaki hai${when}. Payment kab tak ho jayega, bata dijiye. Dhanyavaad!${me}`,
      `नमस्ते${name ? ` ${name} जी` : ""}, याद दिलाना था: "${item.title}" का ${amount} बाकी है${when}। भुगतान कब तक हो जाएगा, बता दीजिए। धन्यवाद!${me}`)
      + (business.upiId?.trim() ? `\n${t("Pay by UPI", "UPI se bharo", "UPI से भुगतान करें")}: ${business.upiId.trim()}` : "");
    window.open(whatsappUrl(phone, text), "_blank", "noopener");
    void w.change(FILE, (f) => withWork(f, item.id, new Date().toISOString(), (i) => ({ ...i, remindedOn: w.today }))).then((ok) => { if (ok) w.reload(); });
  }

  const pending = sum.pendingCount;
  return (
    <div className="grid gap-4 lg:gap-5" data-testid="client-work">
      <Heading title={title} action={<button type="button" onClick={() => show("add")} className={primary} data-testid="work-add"><Plus aria-hidden="true" className="size-4" />{t("Add work", "Kaam jodo", "काम जोड़ें")}</button>} />
      <Tiles list={[[t("Still to come", "Abhi aana baaki", "अभी आना बाकी"), rs(sum.pendingPaise)], [t("Late", "Late", "देर से"), rs(sum.overduePaise)], [t("Came this month", "Is mahine aaya", "इस महीने आया"), rs(sum.monthPaise)], [t("Jobs to be paid", "Kitne kaam baaki", "कितने काम बाकी"), String(pending)]]} />
      {items.length > 3 ? <div className="flex flex-wrap gap-2">{(["all", "open", "done"] as const).map((k) => <button key={k} type="button" aria-pressed={view === k} className={chipOf(view === k)} onClick={() => setView(k)}>{k === "all" ? t("All", "Sab", "सब") : k === "open" ? t("To come", "Aana baaki", "आना बाकी") : t("Paid", "Mil gaya", "मिल गया")}</button>)}</div> : null}
      <Panel>{list.length === 0 ? <p className="py-3 text-sm text-muted">{t("Write one job you are waiting to be paid for. AQVIK keeps count of what is left.", "Jis kaam ka paisa aana baaki hai, wo likho. Kitna baaki hai, AQVIK ginta rahega.", "जिस काम का पैसा आना बाकी है, वह लिखें। कितना बाकी है, AQVIK गिनता रहेगा।")}</p> : <ul>{list.map((i) => {
        const late = isOverdue(i, w.today); const left = leftOf(i); const paid = i.status === "paid"; const pays = i.payments ?? [];
        return (
          <li key={i.id} className="grid gap-2 border-t border-hairline py-3.5 text-sm first:border-0" data-testid="work-row">
            <div className="flex items-start justify-between gap-3">
              <span className="min-w-0 [overflow-wrap:anywhere]"><span className="font-medium">{i.title}</span><span className="block text-xs text-muted">{[i.clientName, i.number, i.billNumber, paid && i.paidOn ? `${dayWord(w.lang, i.paidOn)} ${t("paid", "ko mila", "को मिला")}` : i.dueDate ? `${dayWord(w.lang, i.dueDate)} ${t("due", "tak", "तक")}` : dayWord(w.lang, i.date)].filter(Boolean).join(" · ")}</span></span>
              <span className="shrink-0 text-right"><span className={`block font-semibold tabular-nums ${paid ? "text-emerald-400" : late ? "text-red-400" : "text-warning"}`}>{rs(paid ? totalPaiseOf(i) : left.netPaise)}</span><span className="text-xs text-muted">{paid ? t("Paid", "Mil gaya", "मिल गया") : late ? t("Late", "Late", "देर") : pays.length > 0 ? t("Part paid", "Thoda mila", "थोड़ा मिला") : t("To come", "Aana baaki", "आना बाकी")}</span></span>
            </div>
            {pays.map((p) => <p key={p.id} className="flex items-center justify-between gap-3 text-xs text-emerald-400"><span>{dayWord(w.lang, p.on)} · {rs(p.receivedPaise)}{p.tdsPaise > 0 ? ` · TDS ${rs(p.tdsPaise)}` : ""}</span>{p.eventId ? <button type="button" className="min-h-9 px-2 text-primary" onClick={() => show({ undo: i, payment: p })}>{t("Take back", "Wapas lo", "वापस लें")}</button> : null}</p>)}
            {(i.letGoPaise ?? 0) > 0 ? <p className="text-xs text-muted">{t("Let go", "Chhoda", "छोड़ा")}: {rs(i.letGoPaise ?? 0)}</p> : null}
            {i.remindedOn && !paid ? <p className="text-xs text-muted">{dayWord(w.lang, i.remindedOn)}: {t("reminded", "yaad dilaya", "याद दिलाया")}</p> : null}
            <div className="flex flex-wrap gap-2">
              {!paid ? <><button type="button" className={`${primary} !min-h-10 !px-4 text-xs`} onClick={() => show({ pay: i })} data-testid="work-pay">{t("Money came", "Paisa mila", "पैसा मिला")}</button>
                <button type="button" className={small} onClick={() => remind(i)}><MessageCircle aria-hidden="true" className="size-4" />{t("Remind", "Yaad dilao", "याद दिलाएँ")}</button><button type="button" className={small} onClick={() => show({ edit: i })}>{t("Change", "Badlo", "बदलें")}</button></> : null}
              {pays.length === 0 ? <button type="button" className={`${small} text-muted`} onClick={() => show({ remove: i })}>{t("Remove", "Hatao", "हटाएँ")}</button> : null}
            </div>
          </li>
        );
      })}</ul>}</Panel>
      {clients.length > 1 ? <Panel><h2 className="pb-1 font-medium">{t("By client", "Client ke hisaab se", "क्लाइंट के हिसाब से")}</h2><ul>{clients.map((c) => <li key={`${c.clientId}|${c.clientName}`} className="flex justify-between gap-3 border-t border-hairline py-2.5 text-sm first:border-0"><span className="min-w-0 [overflow-wrap:anywhere]">{c.clientName} <span className="text-xs text-muted">· {c.jobs} {t(c.jobs === 1 ? "job" : "jobs", "kaam", "काम")}</span></span><span className={`shrink-0 tabular-nums ${c.pendingPaise > 0 ? "text-warning" : "text-muted"}`}>{rs(c.pendingPaise > 0 ? c.pendingPaise : c.billedPaise)}</span></li>)}</ul></Panel> : null}
      {sum.gst !== "ok" ? <p className="rounded-xl bg-warning/10 px-3 py-2.5 text-sm">{sum.gst === "over" ? t("Receipts are above 20 lakh this year. GST registration is needed (10 lakh in a few states). Talk to your CA.", "Is saal receipt 20 lakh se upar hai. GST number zaroori hai (kuch rajyon mein 10 lakh). CA se baat karo.", "इस साल प्राप्ति 20 लाख से ऊपर है। GST नंबर ज़रूरी है (कुछ राज्यों में 10 लाख)। अपने CA से बात करें।")
        : t("Receipts are close to 20 lakh this year. Above it a service business must register for GST (10 lakh in a few states). Foreign clients count too.", "Is saal receipt 20 lakh ke paas hai. Uske upar GST number lena zaroori hai (kuch rajyon mein 10 lakh). Videshi client ka paisa bhi ginta hai.", "इस साल प्राप्ति 20 लाख के पास है। उसके ऊपर GST नंबर लेना ज़रूरी है (कुछ राज्यों में 10 लाख)। विदेशी क्लाइंट का पैसा भी गिना जाता है।")}</p> : null}
      {sum.grossPaise > 0 ? <Panel><div className="flex items-center justify-between gap-3"><h2 className="font-medium">{t("For your tax return", "Tax return ke liye", "टैक्स रिटर्न के लिए")} <span className="text-xs text-muted">{taxYearLabel(sum.taxYear)}</span></h2><button type="button" className={button} aria-expanded={tax} onClick={() => setTax((x) => !x)}>{tax ? t("Hide", "Band karo", "बंद करें") : t("Show", "Dekho", "देखें")}</button></div>
        {tax ? <dl className="mt-3 grid gap-2 text-sm">{([[t("Reached your accounts", "Account mein aaya", "खाते में आया"), sum.receivedPaise], [t("TDS cut by clients", "Clients ne TDS kaata", "क्लाइंट ने TDS काटा"), sum.tdsPaise], [t("Total receipts (before TDS)", "Kul receipt (TDS se pehle)", "कुल प्राप्ति (TDS से पहले)"), sum.grossPaise], [t("Income at 50% (presumptive)", "50% pe income (presumptive)", "50% पर आय (प्रिज़म्प्टिव)"), sum.presumptivePaise]] as const).map(([l, v]) => <div key={l} className="flex justify-between gap-3"><dt className="text-muted">{l}</dt><dd className="font-medium tabular-nums">{rs(v)}</dd></div>)}
          <p className="text-xs text-muted">{t("Professionals can show 50% of receipts as income on the return. TDS cut comes back against your tax. Check with your CA if it suits you.", "Professionals return mein receipt ka 50% income dikha sakte hain. Kata hua TDS tax mein wapas milta hai. CA se pooch lo ki tumhare liye sahi hai ya nahi.", "प्रोफेशनल रिटर्न में प्राप्ति का 50% आय दिखा सकते हैं। कटा हुआ TDS टैक्स में वापस मिलता है। अपने CA से पूछ लें कि यह आपके लिए ठीक है या नहीं।")}</p>
          {sum.limit !== "ok" ? <p className="text-warning">{sum.limit === "over" ? t("Receipts are above 75 lakh: the 50% scheme no longer applies. Talk to your CA.", "Receipt 75 lakh se upar hai: 50% scheme ab nahi chalegi. CA se baat karo.", "प्राप्ति 75 लाख से ऊपर है: 50% योजना अब नहीं चलेगी। अपने CA से बात करें।") : t("Near or above 50 lakh, the 50% scheme needs at most 5% of receipts in cash (then up to 75 lakh).", "50 lakh ke paas ya upar, 50% scheme tabhi jab 5% se zyada cash na ho (tab 75 lakh tak).", "50 लाख के पास या ऊपर, 50% योजना तभी जब 5% से ज़्यादा नकद न हो (तब 75 लाख तक)।")}</p> : null}</dl> : null}</Panel> : null}

      {sheet === "add" ? <Sheet title={t("Add work", "Kaam jodo", "काम जोड़ें")} onClose={close}>{jobForm(null)}</Sheet> : null}
      {sheet && typeof sheet === "object" && "edit" in sheet ? <Sheet title={sheet.edit.title} onClose={close}>{jobForm(sheet.edit)}</Sheet> : null}
      {sheet && typeof sheet === "object" && "pay" in sheet ? <Sheet title={`${t("Money came", "Paisa mila", "पैसा मिला")}: ${sheet.pay.title}`} onClose={close}><PayOnce key={sheet.pay.id} form={payForm} item={sheet.pay} /></Sheet> : null}
      {sheet && typeof sheet === "object" && "remove" in sheet ? <Sheet title={sheet.remove.title} onClose={close}><Confirm text={t("Remove this job? No money entry is touched.", "Ye kaam hatana hai? Paise ki koi entry nahi hategi.", "यह काम हटाना है? पैसे की कोई एंट्री नहीं हटेगी।")} label={t("Remove", "Hatao", "हटाएँ")} onDone={close} onYes={async () => ((await w.change(FILE, (f) => withoutWork(f, sheet.remove.id))) ? null : failed)} /></Sheet> : null}
      {sheet && typeof sheet === "object" && "undo" in sheet ? <Sheet title={sheet.undo.title} onClose={close}><Confirm text={t(`Take back the payment of ${rs(sheet.payment.receivedPaise)}? Its money entry is deleted and the job is open again.`, `${rs(sheet.payment.receivedPaise)} ka payment wapas lena hai? Uski entry hat jayegi aur kaam phir se baaki ho jayega.`, `${rs(sheet.payment.receivedPaise)} का भुगतान वापस लेना है? उसकी एंट्री हट जाएगी और काम फिर से बाकी हो जाएगा।`)} label={t("Take back", "Wapas lo", "वापस लें")} onDone={close} onYes={() => undo(sheet.undo, sheet.payment)} /></Sheet> : null}
    </div>
  );
}

/** The form is made once for a job: its entry's id must not change while it is open. */
function PayOnce({ item, form }: { item: WorkItem; form: (i: WorkItem) => React.ReactNode }) {
  const [made] = useState(() => form(item));
  return <>{made}</>;
}
