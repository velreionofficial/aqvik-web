"use client";

/**
 * An entry made by talking (S149): the app's "Baat karke likho" on the
 * website. AQVIK asks one thing aloud, hears the answer through the
 * browser's microphone, says back what it heard, and only then asks the
 * next. At the end everything is read out once, and nothing is written
 * before "yes" or Save. Every question can also be typed or pressed, so the
 * page works with the voice off, the microphone refused, or in a browser
 * that cannot listen.
 *
 * The questions and what an answer means are the app's (core/talk), and an
 * entry is written by the same plans as the forms, so it is the same entry
 * on every page and on the phone.
 */
import { Mic, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { withMarkIn } from "@/lib/app/attendance";
import { tripProblem } from "@/lib/app/business";
import { categoriesFor, categoryGroups, categoryLabel, type Flow as Kind } from "@/lib/app/categories";
import { amountFor, entryWith, fatText, isLocked, litresText, secondOf, type DairyBill, type DairyEntry, type DairyMember } from "@/lib/app/core/dairy";
import { dayBefore, dayIn } from "@/lib/app/core/dayIn";
import { NO_FLEET, understandFleet } from "@/lib/app/core/fleetSpeak";
import { parseHomeSentence } from "@/lib/app/core/homeSpeak";
import { speakOptionsFor, type Party } from "@/lib/app/core/speak";
import { spokenDay, spokenPlate, spokenTalkAll, spokenTalkAny, spokenTalkAnyMiss, spokenTalkAsk, spokenTalkHeard, spokenTalkMany, spokenTalkMiss, spokenTalkSaved, spokenTalkValue } from "@/lib/app/core/spokenTalk";
import { alsoSaid, flowOf, isAnswered, khataActionOf, nextStep, probeOf, readAnswer, stepsIn, stepsOf, tripLineOf, usualDriver, whichStep, without, yesNo, type Answers, type Flow, type Miss, type Read, type StepId, type TalkCtx, type TalkPlan } from "@/lib/app/core/talk";
import { formatRupees, isBusiness, type PackId } from "@/lib/app/profiles";
import { leftOf, planPaidIncome, readWorkFile, withNewWork, withPaid, WORK_CATEGORY, type WorkItem } from "@/lib/app/work";
import { accountFor, fleetPlans, plainPlan, staffPlans, tripInputOf, type LineTrip } from "@/lib/app/speakPlans";
import type { Spoken } from "@/lib/app/spoken";
import { TALK_WORDS } from "@/lib/app/talkWords";
import { newItem, recordId, timeOf, type Planned } from "@/lib/app/writes";
import { dayWord, word, type Lang } from "@/lib/app/words";
import { button, primary } from "./details";
import { field } from "./entry";
import { canHear, canSay, hearOnce, hush as quiet, sayAloud, stopHearing } from "./hear";
import { createTrip, tripsOf } from "./tripWrite";
import { chipOf, say, useSay, useWork } from "./work";

type Phase = "ask" | "confirm" | "all" | "done";
type No = Extract<Read, { ok: false }>;
const TONGUE = "aqvik.talk.tongue"; const VOICE = "aqvik.talk.voice";
const kept = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const keep = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
const tongueFor = (lang: Lang): "hi-IN" | "en-IN" => { const k = kept(TONGUE); return k === "hi-IN" || k === "en-IN" ? k : lang === "en" ? "en-IN" : "hi-IN"; };
/** What a home spends on and gets, the usual ones first (the app's asking.ts). */
const HOME_OUT = ["Groceries", "Food & Dining / Tea & snacks", "Food & Dining / Eating out", "Transport / Fuel", "Transport / Auto & taxi", "Home / Rent", "Utilities / Electricity", "Utilities / Mobile recharge", "Health / Medicine", "Education / Tuition & fees", "Other Expense"];
const HOME_IN = ["Salary", "Business", "Family", "Freelance", "Rental income", "Pension", "Refunds / Cashback", "Other Income"];
const PAY_NOTE = { salary: "Salary", bhatta: "Daily allowance", advance: "Advance", bills: "Bills for advance", returned: "Advance returned" };
const fresh = () => ({ trip: recordId(), milk: recordId(), at: new Date().toISOString(), entries: Array.from({ length: 6 }, () => crypto.randomUUID()) });
const row = "flex flex-wrap gap-2";

/** Why nothing was heard, when the person can do something about it. */
const whyDeaf = (lang: Lang, why: "denied" | "failed"): string => { const t = say(lang); return why === "denied"
  ? t("The microphone is not allowed. Press the lock beside the address, allow the microphone, and press the mic again. You can also type.", "Microphone band hai. Upar address ke paas taala dabakar microphone allow karo, phir mic dabao. Likh bhi sakte ho.", "माइक्रोफ़ोन बंद है। ऊपर पते के पास ताला दबाकर माइक्रोफ़ोन की इजाज़त दें, फिर माइक दबाएँ। लिख भी सकते हैं।")
  : t("This browser could not listen. Check the internet, or open this page in Chrome. You can also type.", "Browser sun nahi paya. Internet dekho, ya ye page Chrome mein kholo. Likh bhi sakte ho.", "ब्राउज़र सुन नहीं पाया। इंटरनेट देखें, या यह पेज क्रोम में खोलें। लिख भी सकते हैं।"); };

/** A mic beside a text box: what is said is added to what is there. No button where the browser cannot listen. */
export function HearInto({ lang, text, onText }: { lang: Lang; text: string; onText: (t: string) => void }) {
  const [on, setOn] = useState(false); const [msg, setMsg] = useState(""); const [can, setCan] = useState(false); const w = TALK_WORDS[lang];
  useEffect(() => { setCan(canHear()); return () => stopHearing(); }, []);
  if (!can) return null;
  async function press() {
    if (on) { stopHearing(); return; }
    setOn(true); setMsg(""); quiet(); const before = text.trim();
    const heard = await hearOnce({ locale: tongueFor(lang), onPartial: (x) => onText([before, x].filter(Boolean).join(" ")) });
    setOn(false); if (heard.text) onText([before, heard.text].filter(Boolean).join(" ")); else if (heard.why === "denied" || heard.why === "failed") setMsg(whyDeaf(lang, heard.why));
  }
  return <><button type="button" onClick={() => void press()} aria-pressed={on} className={`${on ? primary : button} min-h-12`} data-testid="hear-into"><Mic aria-hidden="true" className={`size-4 ${on ? "animate-pulse" : ""}`} />{on ? w.listening : w.tapMic}</button>{msg ? <p role="alert" className="w-full text-sm text-warning">{msg}</p> : null}</>;
}

export function Talk({ start: opened }: { start: Flow | null }) {
  const w = useWork(); const t = useSay(); const S = TALK_WORDS[w.lang];
  const packId: PackId = w.profile.packId ?? "salaried"; const business = isBusiness(w.profile);
  const [chosen, setChosen] = useState<Flow | null>(opened); const flowRef = useRef<Flow>(opened ?? "money"); const flow: Flow = chosen ?? "money"; const routing = chosen === null;
  const [answers, setAnswers] = useState<Answers>({}); const [phase, setPhase] = useState<Phase>("ask");
  /** The question being asked again from the last page; it goes back there once answered. */
  const [fixing, setFixing] = useState<StepId | null>(null);
  const [pending, setPending] = useState<Partial<Answers> | null>(null); const [miss, setMiss] = useState<No | null>(null);
  const [text, setText] = useState(""); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(""); const [saved, setSaved] = useState("");
  const [voice, setVoice] = useState(false); const [mic, setMic] = useState(false); const [listening, setListening] = useState(false); const [tongue, setTongue] = useState<"hi-IN" | "en-IN">("hi-IN");
  const voiceRef = useRef(false); const micRef = useRef(false); const tongueRef = useRef(tongue); const turn = useRef(0); const ids = useRef(fresh()); const writing = useRef(false);
  /** Customers added in this conversation, until the page has read them again. */
  const [added, setAdded] = useState<Party[]>([]);

  /* ---- what is on the books ---- */
  const trips = useMemo(() => tripsOf(w), [w]);
  const customers = useMemo<Party[]>(() => { const list = w.people.filter((p) => !w.staffIds.has(p.id) && (!business || p.partyType !== "supplier")).map((p) => ({ id: p.id, name: p.name })); return [...list, ...added.filter((a) => !list.some((p) => p.id === a.id))]; }, [w, business, added]);
  /* S151: a freelancer's jobs. */
  const work = useMemo<WorkItem[]>(() => (packId === "freelance" ? readWorkFile(w.file("client-work.json")).items : []), [w, packId]);
  const jobs = useMemo(() => work.filter((i) => i.status === "pending"), [work]);
  const dairy = useMemo(() => {
    const f = (packId === "dairy" ? w.file("dairy-members.json") : null) as { members?: unknown; bills?: unknown } | null;
    return { members: (Array.isArray(f?.members) ? (f.members as DairyMember[]) : []).filter((m) => m && typeof m.partyId === "string" && typeof m.name === "string" && m.active), bills: Array.isArray(f?.bills) ? (f.bills as DairyBill[]) : [] };
  }, [w, packId]);
  const memberOf = useCallback((id: string | undefined) => dairy.members.find((m) => m.partyId === id), [dairy.members]);
  const plan = useMemo<TalkPlan>(() => { const m = memberOf(answers.member?.id); return { fixedWho: false, askTruck: packId === "transport" && w.vehicles.length > 0, personal: !business, byFat: m?.pricing === "fat", twoMilks: Boolean(m?.second && !m.second.off) }; }, [packId, w.vehicles.length, business, memberOf, answers.member]);
  const milkOf = (a: Partial<Answers>) => { const m = memberOf(a.member?.id ?? answers.member?.id); return m && (a.second ?? answers.second) ? secondOf(m) ?? m : m; };
  const known = useMemo(() => {
    const of = (kind: Kind) => { const all = categoryGroups(packId, kind).flatMap((g) => g.items); const other = kind === "expense" ? "Other Expense" : "Other Income"; return all.some((c) => c.name === other) ? all : [...all, { id: kind === "expense" ? "expense-other-expense" : "income-other-income", name: other }]; };
    return { in: of("income"), out: of("expense") };
  // A category added in the conversation is read again with the page.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packId, w]);
  const offered = useMemo(() => { const of = (side: "in" | "out", home: readonly string[], kind: Kind) => (business ? categoriesFor(packId, kind).slice(0, 11) : home.filter((n) => known[side].some((c) => c.name === n))); return { in: of("in", HOME_IN, "income"), out: of("out", HOME_OUT, "expense") }; }, [business, packId, known]);
  const options = useMemo(() => speakOptionsFor(packId), [packId]);
  const ctx = useMemo<TalkCtx>(() => {
    const of = (side: "in" | "out") => [...offered[side], ...known[side].map((c) => c.name).filter((n) => !offered[side].includes(n))].map((name) => ({ name, said: [...new Set([name.split(" / ").pop() ?? name, ...(["en", "hn", "hi"] as const).map((l) => categoryLabel(name, l))])] }));
    const d = new Date();
    return {
      today: w.today, now: `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`,
      vehicles: business ? w.vehicles.map((v) => ({ id: v.id, number: v.number })) : [], customers,
      staff: business ? w.staff.map((s) => ({ id: s.id, name: s.name, role: s.role === "driver" || s.role === "khalasi" ? s.role : "other", vehicleId: s.vehicleId })) : [],
      categories: { in: of("in"), out: of("out") }, personal: !business,
      members: packId === "dairy" ? dairy.members.map((m) => ({ id: m.partyId, name: m.name, byFat: m.pricing === "fat", kg: m.unit === "kg", usualMorning: m.morningMl, usualEvening: m.eveningMl, usualFatX10: m.usualFatX10,
        ...(m.second && !m.second.off ? { two: { first: m.milk ?? "cow", usualMorning: m.second.morningMl, usualEvening: m.second.eveningMl, usualFatX10: m.second.usualFatX10 } } : {}) })) : undefined,
      openTrips: trips.filter((x) => x.open).map((x) => ({ id: x.id, number: x.number, vehicleId: x.vehicleId, from: x.from, to: x.to, date: x.date })),
      jobs: packId === "freelance" ? jobs.map((j) => ({ id: j.id, title: j.title, client: j.clientName, leftPaise: leftOf(j).netPaise })) : undefined,
      /* An everyday word ("chai", "diesel", "bijli") is the category the one-line reader would have put it under. */
      guess: (side, said) => {
        const sentence = probeOf(side, said);
        const line = (business ? understandFleet(sentence, w.today, NO_FLEET, { customers: [], suppliers: [] }, options, dayIn)[0] : parseHomeSentence(sentence, [])) as { category?: string; expenseCategory?: string } | undefined;
        const name = line?.category ?? line?.expenseCategory;
        return !name || name === "Other Expense" || name === "Other Income" || (business && name === (options.defaultExpense ?? "Shop expenses")) ? undefined : name;
      },
    };
  }, [w, business, customers, offered, known, packId, dairy.members, trips, options, jobs]);

  const step: StepId | null = !routing && (phase === "ask" || phase === "confirm") ? fixing ?? nextStep(flowRef.current, answers, plan) : null;
  const numberOf = (id: string) => w.vehicles.find((v) => v.id === id)?.number ?? id; const staffName = (id: string) => w.staff.find((s) => s.id === id)?.name ?? "";

  /* ---- speaking and listening ---- */
  const submitRef = useRef<(said: string) => void>(() => undefined); const lang = w.lang;
  const listen = useCallback(async (mine: number) => {
    if (!micRef.current || mine !== turn.current) return;
    setListening(true);
    const heard = await hearOnce({ locale: tongueRef.current, onPartial: (x) => { if (mine === turn.current) setText(x); } });
    if (mine !== turn.current) return;
    setListening(false);
    if (heard.text) { submitRef.current(heard.text); return; }
    if (heard.why === "denied" || heard.why === "failed") setMsg(whyDeaf(lang, heard.why));
  }, [lang]);
  /** Says it, then hears the answer. One that was cut short does nothing when its turn ends. */
  const speak = useCallback(async (what: Spoken, thenListen = true) => {
    const mine = ++turn.current; stopHearing(); setListening(false); setMsg("");
    if (voiceRef.current) { await sayAloud(what, lang === "en" ? "en" : "hi"); await new Promise((r) => setTimeout(r, 250)); }
    if (thenListen && mine === turn.current) void listen(mine);
  }, [lang, listen]);
  /** Something was pressed: AQVIK stops talking and listening. */
  const hush = useCallback(() => { turn.current += 1; setListening(false); stopHearing(); quiet(); }, []);
  const pressMic = () => { const was = listening; hush(); setMsg(""); if (!was) void listen(turn.current); };

  /* ---- what an answer looks like, and how it is said ---- */
  const agoOf = (day: string) => (day === ctx.today ? 0 : day === dayBefore(ctx.today, 1) ? 1 : 2);
  const leaf = (name: string) => categoryLabel(name, w.lang);
  function shown(s: StepId, a: Partial<Answers>): string {
    switch (s) {
      case "day": return a.day ? `${[S.askToday, S.askYesterday, dayWord(w.lang, a.day)][agoOf(a.day)]}${a.time ? `, ${a.day === ctx.today && a.time === ctx.now ? S.now : a.time}` : ""}` : "";
      case "side": return a.side ? S.side[a.side] : "";
      case "category": return a.category ? (a.category.fresh ? S.newCategory(a.category.name) : leaf(a.category.name)) : "";
      case "truck": { const open = a.truckId ? trips.filter((x) => x.open && x.vehicleId === a.truckId) : []; return a.truckId ? `${numberOf(a.truckId)}${open.length === 1 ? ` · ${S.onTrip(open[0]?.number ?? "")}` : ""}` : S.noTruck; }
      case "vehicle": return a.vehicleId ? numberOf(a.vehicleId) : "";
      case "from": return a.to && !answers.to ? `${a.from ?? ""} → ${a.to}` : a.from ?? "";
      case "to": return a.to ?? "";
      case "customer": return a.customer ? a.customer.name : S.noCustomer;
      case "who": return a.who?.name ?? "";
      case "load": return a.load ? [a.load.quantity, a.load.quantity ? a.load.unit : "", a.load.material].filter(Boolean).join(" ") : S.noLoad;
      case "freight": return (a.freightPaise ?? 0) > 0 ? formatRupees(a.freightPaise ?? 0) : S.later;
      case "amount": return formatRupees(a.amountPaise ?? 0);
      case "mode": return a.mode ? `${S.mode[a.mode]}${a.mode === "received" ? ` · ${a.way === "upi" ? S.qsUpi : S.gallaCash}` : ""}` : "";
      case "driver": return a.driverId ? staffName(a.driverId) : S.noDriver;
      case "what": return a.what ? S.what[a.what] : "";
      case "client": return a.client?.name || S.noClient;
      case "title": return a.title ?? "";
      case "due": return a.due ? dayWord(w.lang, a.due) : S.noDue;
      case "job": { const j = work.find((x) => x.id === a.jobId); return j ? [j.clientName, j.title, S.jobLeft(formatRupees(leftOf(j).netPaise))].filter(Boolean).join(" · ") : ""; }
      case "worker": return a.worker?.name ?? "";
      case "kind": { const first = memberOf(a.member?.id ?? answers.member?.id)?.milk ?? "cow"; return a.second === undefined ? "" : S.kind[a.second ? (first === "cow" ? "buffalo" : "cow") : first]; }
      case "which": { const x = trips.find((y) => y.id === a.tripId); return x ? `${x.number} · ${numberOf(x.vehicleId)} · ${x.from} → ${x.to}` : ""; }
      case "mark": return a.mark ? S.mark[a.mark] : "";
      case "pay": return a.pay ? S.pay[a.pay] : "";
      case "member": return a.member?.name ?? "";
      case "litres": { const m = milkOf(a); return a.ml ? `${litresText(a.ml)} ${m?.unit === "kg" ? "kg" : "L"}${m && m.pricing !== "fat" ? ` · ${S.milkWorth(formatRupees(amountFor(m, a.ml, 0)))}` : ""}` : ""; }
      case "fat": return a.fatX10 ? fatText(a.fatX10) : "";
      case "shift": return a.shift ? S.shift[a.shift] : "";
      default: return a.way === "upi" ? S.qsUpi : S.gallaCash;
    }
  }
  function spokenOf(s: StepId, a: Partial<Answers>, both = false): Spoken {
    const m = memberOf(a.member?.id ?? answers.member?.id); const first = m?.milk ?? "cow";
    return spokenTalkValue(s, {
      ...(a.day ? { day: spokenDay(a.day, agoOf(a.day)) } : {}), ...(a.time ? { time: a.time } : {}), side: a.side, category: a.category,
      plate: s === "truck" ? (a.truckId ? spokenPlate(numberOf(a.truckId)) : "") : a.vehicleId ? spokenPlate(numberOf(a.vehicleId)) : "", from: a.from, ...(both || s === "to" ? { to: a.to } : {}),
      name: s === "driver" ? (a.driverId ? staffName(a.driverId) : null) : s === "who" ? a.who?.name ?? "" : s === "worker" ? a.worker?.name ?? "" : s === "member" ? a.member?.name ?? "" : a.customer?.name ?? null,
      ...(s === "client" ? { name: a.client?.name ?? "" } : {}), ...(s === "title" ? { title: a.title } : {}), ...(s === "due" ? { due: a.due ? spokenDay(a.due, 2) : null } : {}),
      ...((): { name?: string; title?: string; left?: number } => { const j = s === "job" ? work.find((x) => x.id === a.jobId) : undefined; return j ? { name: j.clientName, title: j.title, left: leftOf(j).netPaise } : {}; })(),
      pay: a.pay, shift: a.shift, mark: a.mark, trip: trips.find((x) => x.id === a.tripId)?.number ?? "", cow: (a.second ? (first === "cow" ? "buffalo" : "cow") : first) === "cow",
      quantity: a.ml ? litresText(a.ml) : "", kg: m?.unit === "kg", fat: a.fatX10 ? fatText(a.fatX10) : "", load: a.load ?? null, paise: s === "freight" ? a.freightPaise : a.amountPaise, mode: a.mode, what: a.what, way: a.way,
    });
  }
  function askOf(s: StepId, a: Answers, first = false): Spoken {
    const m = milkOf(a); const usual = m ? (a.shift === "evening" ? m.eveningMl : m.morningMl || m.eveningMl) : 0; const f = flowRef.current;
    return spokenTalkAsk(s, { first, credit: Boolean(a.customer), driver: usualDriver(a, ctx)?.name, who: a.who?.name, trip: f === "trip", ...(a.side ? { side: a.side, names: offered[a.side] } : {}), personal: !business, worker: a.worker?.name,
      ...(f === "attend" || f === "close" ? { flow: f } : {}), ...(m ? { ...(usual > 0 ? { usual: litresText(usual) } : {}), kg: m.unit === "kg", ...(m.usualFatX10 > 0 ? { usualFat: fatText(m.usualFatX10) } : {}) } : {}) });
  }
  const allOf = (a: Answers): Spoken => spokenTalkAll(stepsOf(flowRef.current, a, plan).filter((s) => isAnswered(s, a)).map((s) => spokenOf(s, a)));

  /* ---- the conversation: the app's own (TalkScreen), step for step ---- */
  function ask(s: StepId, a: Answers, first = false) { setPhase("ask"); setPending(null); setMiss(null); setText(""); void speak(askOf(s, a, first)); }
  function readAll(a: Answers) { setFixing(null); setPhase("all"); setPending(null); setMiss(null); setText(""); void speak(allOf(a)); }
  /** The plan for answers just given: a milk member's own questions depend on who it is. */
  const planOf = (a: Answers): TalkPlan => { const m = memberOf(a.member?.id); return { ...plan, byFat: m?.pricing === "fat", twoMilks: Boolean(m?.second && !m.second.off) }; };
  /** An answer that is settled: by "yes", or by a press, which needs no asking back. */
  function accept(patch: Partial<Answers>, base: Answers = answers) {
    const a = { ...base, ...patch }; setAnswers(a); const next = nextStep(flowRef.current, a, planOf(a));
    if (next === null) { readAll(a); return; }
    setFixing(null); ask(next, a);
  }
  const manyShown = (patch: Partial<Answers>, a: Answers) => stepsIn(flowRef.current, patch, a, plan).map((x) => shown(x, patch)).filter(Boolean).join(" · ");
  const manySpoken = (patch: Partial<Answers>, a: Answers) => spokenTalkMany(stepsIn(flowRef.current, patch, a, plan).map((x) => spokenOf(x, patch, x === "from" && patch.to !== undefined)));
  function heardBack(patch: Partial<Answers>, a: Answers = answers) { setPending(patch); setMiss(null); setPhase("confirm"); setText(""); void speak(spokenTalkHeard(manySpoken(patch, a))); }
  function missed(s: StepId, r: No) { setPending(null); setMiss(r); setPhase("ask"); setText(""); void speak(spokenTalkMiss(s, r.why)); }
  function route(to: Flow, said: Partial<Answers> = {}, pressed = false) {
    hush(); flowRef.current = to; setChosen(to); const base: Answers = pressed ? said : {}; setAnswers(base); setFixing(null);
    const first = nextStep(to, base, plan) ?? stepsOf(to, base, plan)[0]; if (!first) return;
    if (!pressed && Object.keys(said).length > 0) heardBack(said, base); else ask(first, base);
  }
  function submit(said: string) {
    if (busy || !said.trim()) return;
    if (routing) {
      const found = flowOf(said, ctx, packId === "transport" && w.vehicles.length > 0);
      if (found?.flow === "milkbill" || found?.flow === "newmember") { setText(""); hush(); setMsg(t("That is done on the Milk page.", "Ye Doodh wale page par hota hai.", "यह दूध वाले पेज पर होता है।")); return; }
      if (found) route(found.flow, found.said); else { setMiss({ ok: false, why: "unknown" }); setText(""); void speak(spokenTalkAnyMiss()); }
      return;
    }
    if (phase === "all") {
      setText(""); if (yesNo(said) === "yes") { void save(); return; }
      const wrong = whichStep(said, stepsOf(flowRef.current, answers, plan).filter((x) => isAnswered(x, answers)));
      if (wrong) change(wrong.step, wrong.rest); else setMsg(S.miss);
      return;
    }
    if (!step) return;
    if (phase === "confirm" && pending) { const yes = yesNo(said); if (yes === "yes") { accept(pending); return; } if (yes === "no") { ask(step, answers); return; } }
    const r = readAnswer(step, said, answers, ctx); if (!r.ok) { missed(step, r); return; }
    heardBack({ ...(fixing ? {} : alsoSaid(flowRef.current, step, said, { ...answers, ...r.patch }, ctx, plan)), ...r.patch });
  }
  function change(s: StepId, said = "") {
    hush(); const a = without(s, answers); setAnswers(a); setFixing(s);
    const r = said.trim() ? readAnswer(s, said, a, ctx) : null; if (r?.ok) heardBack(r.patch, a); else ask(s, a);
  }
  submitRef.current = submit;

  async function addName(name: string, s: "customer" | "who") {
    if (busy) return; hush(); setBusy(true); setMsg("");
    try { const id = await w.addParty(name, "", business ? "customer" : "person"); if (!id) { setMsg(word(w.lang, "failed")); return; } const p = { id, name }; setAdded((x) => [...x, p]); accept(s === "who" ? { who: p } : { customer: p }); }
    catch { setMsg(word(w.lang, "offline")); } finally { setBusy(false); }
  }

  /* ---- writing it ---- */
  async function write(a: Answers): Promise<{ no: string } | { number?: string }> {
    const f = flowRef.current; const day = a.day ?? w.today; const id = ids.current; const failed = { no: word(w.lang, "failed") }; const noAccount = { no: word(w.lang, "pAccount") };
    const at = a.time && !(day === w.today && a.time === ctx.now) ? new Date(`${day}T${a.time}:00`).toISOString() : timeOf(day, w.today, id.at);
    const send = (plans: readonly Planned[]) => w.push(plans.map((p, i) => newItem(p, { profile: w.profile, id: id.entries[i] ?? crypto.randomUUID(), at, now: id.at })));
    const way = a.way ?? "cash"; const account = accountFor(w.accounts, way) || (business ? "" : w.accounts.find((x) => !x.driverId && x.type === "bank")?.id ?? "");
    const running = (vehicleId: string): LineTrip | null => { const open = trips.filter((x) => x.open && x.vehicleId === vehicleId); const one = vehicleId && open.length === 1 ? open[0] : undefined; const sum = one ? w.tripBook().sheets.find((s) => s.trip.id === one.id) : undefined; return one ? { ...one, duePaise: sum?.duePaise ?? 0, leftPaise: sum?.unwrittenPaise ?? 0 } : null; };
    if (f === "trip") {
      const line = tripLineOf(a); if (!line) return { no: word(w.lang, "pRoute") };
      const input = tripInputOf(line, account); const p = tripProblem(input);
      if (p) return { no: word(w.lang, ({ dates: "pDates", route: "pRoute", freight: "pFreight", creditNeedsCustomer: "chooseCustomer", got: "pGot", account: "pAccount", advance: "pAdvance", advanceNeedsDriver: "pDriver", hireVehicle: "truckNo", hireAmount: "pAmount", hireNow: "pAmount" } as const)[p]) };
      const made = await createTrip(w, input, id.trip, line.amountPaise, send); return typeof made === "string" ? { no: made } : { number: made.number };
    }
    if (f === "close") {
      const trip = trips.find((x) => x.id === a.tripId); if (!trip) return failed; if (day < trip.date) return { no: S.closeBefore };
      const ok = await w.change("trips.json", (raw) => { const file = (raw && typeof raw === "object" ? raw : {}) as { trips?: unknown }; return { ...file, trips: (Array.isArray(file.trips) ? file.trips : []).map((x: { id?: unknown } | null) => (x?.id === trip.id ? { ...x, status: "closed", endDate: day } : x)) }; });
      return ok ? { number: trip.number } : failed;
    }
    if (f === "attend") { const { worker, mark } = a; return worker && mark && (await w.change("attendance.json", (x) => withMarkIn(x, worker.id, day, mark))) ? {} : failed; }
    if (f === "milk") {
      const member = memberOf(a.member?.id); const { shift, ml } = a; if (!member || !shift || !ml) return failed; if (isLocked(dairy.bills, member.partyId, day)) return { no: S.milkLocked };
      const second = a.second === true && Boolean(member.second); const milk = second ? secondOf(member) ?? member : member; let wrote = false;
      /* The same day and shift again is that entry corrected, never another; read on the server's newest copy. */
      const ok = await w.change(`dairy-${day.slice(0, 7)}.json`, (raw) => {
        const list = Array.isArray(raw) ? (raw as DairyEntry[]) : []; const same = (e: DairyEntry) => e?.partyId === member.partyId && e.date === day && e.shift === shift && Boolean(e.second) === second;
        const entry = entryWith(milk, list.find(same) ?? null, day, shift, ml, a.fatX10 ?? milk.usualFatX10, () => id.milk, second); wrote = entry !== null; return entry ? [...list.filter((e) => !same(e)), entry] : list;
      });
      return ok && wrote ? {} : failed;
    }
    const amount = a.amountPaise ?? 0; if (amount <= 0) return failed;
    if (f === "work") {
      if (!a.title) return failed; const named = a.client?.name ?? ""; const last = [...work].reverse().find((i) => named && i.clientName.toLowerCase() === named.toLowerCase());
      const clientId = a.client?.id || !named ? a.client?.id ?? "" : (await w.addParty(named, "", "customer").catch(() => null)) ?? "";
      const draft = { date: w.today, clientId, clientName: named, title: a.title, amount: String(amount / 100), tdsRate: last?.tdsRate ?? 0, dueDate: a.due ?? "", gstRate: last?.gstRate ?? 0 };
      return (await w.change("client-work.json", (x) => withNewWork(x, draft, id.trip, id.at))) ? {} : failed;
    }
    if (f === "workpay") {
      const j = work.find((x) => x.id === a.jobId); if (!j) return failed; if (!account) return noAccount; if (amount > leftOf(j).grossPaise) return { no: t("That is more than what is left on this job.", "Ye is kaam ke baaki se zyada hai.", "यह इस काम के बाकी से ज़्यादा है।") };
      const eventId = id.entries[0] ?? crypto.randomUUID(); const p = planPaidIncome(j, amount, account); const categoryId = known.in.find((x) => x.name === WORK_CATEGORY)?.id;
      if (!(await send([{ ...p, id: eventId, ...(categoryId ? { categoryId } : {}), tags: ["book:shop", ...p.tags] }]))) return failed; let left = 0;
      const ok = await w.change("client-work.json", (x) => { const next = withPaid(x, j.id, { id: eventId, on: day, receivedPaise: amount, rest: "later", eventId }, id.at); const now = next.items.find((i) => i.id === j.id); left = now ? leftOf(now).netPaise : 0; return next; });
      return ok ? { number: left > 0 ? formatRupees(left) : "" } : failed;
    }
    if (f === "staff") {
      const person = w.staff.find((s) => s.id === a.worker?.id); if (!person || !a.pay) return failed; if (!account) return noAccount;
      const trip = a.pay === "advance" || a.pay === "bhatta" ? running(person.vehicleId) : null;
      const plans = staffPlans({ kind: "staff", action: a.pay, party: { id: person.id, name: person.name }, vehicleId: person.vehicleId, trip: null, amountPaise: amount, way, note: "", text: "" } as Parameters<typeof staffPlans>[0], person, trip, account, w.accounts.find((x) => x.driverId === person.id)?.id ?? "", PAY_NOTE);
      return (await send(plans)) ? {} : failed;
    }
    if (f === "khata") {
      const k = khataActionOf(a, null); if (!k) return failed;
      if (business) { if (k.kind !== "udhaarGiven" && k.kind !== "udhaarBack") return failed; const p = plainPlan({ ...k, kind: k.kind }, account, options); return p ? ((await send([p])) ? {} : failed) : noAccount; }
      if (!account) return noAccount; const type = { udhaarGiven: "lend", udhaarBack: "lend_repayment", borrowed: "borrow", paidBack: "borrow_repayment" }[k.kind];
      return (await send([{ type, amount, accountId: account, borrowLendId: k.party.id, note: "", tags: [] }])) ? {} : failed;
    }
    const { side, category: c } = a; if (!side || !c) return failed; if (!account) return noAccount; const kind: Kind = side === "out" ? "expense" : "income";
    const categoryId = c.fresh ? await w.addCategory(c.name, packId, kind) : known[side].find((x) => x.name === c.name)?.id; if (!categoryId) return failed;
    if (side === "out" && a.truckId) {
      const plans = fleetPlans({ kind: "cost", category: c.name, paidBy: "owner", driverId: "", vehicleId: a.truckId, trip: null, amountPaise: amount, way, note: "", text: "" } as Parameters<typeof fleetPlans>[0], running(a.truckId), account, "");
      return (await send(plans.map((p) => ({ ...p, categoryId })))) ? {} : failed;
    }
    /* A shop's counter sale is its cash or UPI sale by how it was paid; everything else is the name that was said. */
    const cash = options.saleCategories?.cash ?? "Shop / Counter sales"; const upi = options.saleCategories?.upi ?? "Shop / UPI sales";
    const saleId = business && side === "in" && (c.name === cash || c.name === upi) ? known.in.find((x) => x.name === (way === "upi" ? upi : cash))?.id : undefined;
    return (await send([{ type: kind, amount, accountId: account, categoryId: saleId ?? categoryId, note: "", tags: ["book:shop"] }])) ? {} : failed;
  }
  async function save() {
    if (writing.current) return; writing.current = true; hush(); setBusy(true); setMsg("");
    try {
      const r = await write(answers); if ("no" in r) { setMsg(r.no); return; }
      const f = flowRef.current; const n = r.number ?? "";
      setSaved(f === "trip" ? S.savedTrip(n) : f === "close" ? S.tripDone(n) : f === "attend" ? S.doneAttend : f === "work" ? S.doneWork : f === "workpay" ? S.doneWorkPay(n) : S.saved); setPhase("done"); void speak(spokenTalkSaved(f, n), false); w.reload();
    } catch { setMsg(word(w.lang, "offline")); } finally { writing.current = false; setBusy(false); }
  }
  function begin(first: boolean) {
    ids.current = fresh(); setSaved(""); setMsg(""); setAnswers({}); setFixing(null); setPending(null); setMiss(null); setText(""); setPhase("ask"); setChosen(opened); flowRef.current = opened ?? "money";
    if (opened === null) { void speak(spokenTalkAny(packId === "transport", packId === "dairy", packId === "freelance")); return; }
    const s = nextStep(opened, {}, plan); if (s && !(opened === "trip" && w.vehicles.length === 0)) ask(s, {}, first);
  }

  /* It starts when the page is there, and falls silent when it is closed. The browser asks for the microphone at the first listening, never before. */
  const beginRef = useRef(begin); beginRef.current = begin;
  useEffect(() => {
    micRef.current = canHear(); setMic(micRef.current); voiceRef.current = canSay() && kept(VOICE) !== "off"; setVoice(voiceRef.current); tongueRef.current = tongueFor(lang); setTongue(tongueRef.current);
    const soon = setTimeout(() => beginRef.current(true), 50);
    return () => { clearTimeout(soon); turn.current += 1; stopHearing(); quiet(); };
  // Once, when it is opened: another language does not start the conversation over.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---- the choices of a question, for a press instead of a word ---- */
  function choices(s: StepId) {
    const pick = (label: string, patch: Partial<Answers>, key: string) => <button key={key} type="button" disabled={busy} className={chipOf(false)} onClick={() => { hush(); accept(patch); }}>{label}</button>;
    const only = <T extends { id: string }>(list: readonly T[]) => (miss?.ids && miss.ids.length > 0 ? list.filter((x) => miss.ids?.includes(x.id)) : list).slice(0, 14);
    switch (s) {
      case "day": return <div className={row}>{[0, 1, 2].map((n) => { const d = dayBefore(ctx.today, n); return pick(n === 0 ? S.askToday : n === 1 ? S.askYesterday : dayWord(w.lang, d), { day: d }, d); })}
        <input type="date" max={ctx.today} aria-label={S.q.day} className={`${field} !w-auto`} onChange={(e) => { if (/^20\d\d-\d\d-\d\d$/.test(e.target.value) && e.target.value <= ctx.today) { hush(); accept({ day: e.target.value }); } }} /></div>;
      case "vehicle": return <div className={row}>{only(ctx.vehicles).map((v) => pick(v.number, { vehicleId: v.id }, v.id))}</div>;
      case "truck": return <div className={row}>{only(ctx.vehicles).map((v) => pick(v.number, { truckId: v.id }, v.id))}{pick(S.noTruck, { truckId: "" }, "none")}</div>;
      case "customer": case "who": return <div className="grid gap-3"><div className={row}>{(miss?.people ?? customers.slice(0, 10)).map((p) => pick(p.name, s === "who" ? { who: p } : { customer: p }, p.id))}{s === "customer" ? pick(S.none, { customer: null }, "none") : null}</div>
        {miss?.why === "unknown" && miss.name ? <button type="button" disabled={busy} onClick={() => void addName(miss.name ?? "", s)} className={`${button} w-fit !whitespace-normal`}>{S.addName(miss.name)}</button> : null}</div>;
      case "load": return <div className={row}>{pick(S.none, { load: null }, "none")}</div>;
      case "freight": return <div className={row}>{pick(S.later, { freightPaise: 0 }, "later")}</div>;
      case "mode": return <div className={row}>{answers.customer ? pick(S.mode.credit, { mode: "credit" }, "credit") : null}{pick(`${S.mode.received} · ${S.gallaCash}`, { mode: "received", way: "cash" }, "cash")}{pick(`${S.mode.received} · ${S.qsUpi}`, { mode: "received", way: "upi" }, "upi")}{pick(S.mode.later, { mode: "later" }, "later")}</div>;
      case "driver": return <div className={row}>{only(ctx.staff.filter((p) => p.role === "driver")).map((p) => pick(p.name, { driverId: p.id }, p.id))}{pick(S.none, { driverId: "" }, "none")}</div>;
      case "side": return <div className={row}>{pick(S.side.in, { side: "in" }, "in")}{pick(S.side.out, { side: "out" }, "out")}</div>;
      case "category": { const side = answers.side ?? "out"; return <div className="grid gap-3">
        {miss?.why === "unknown" && miss.name ? <button type="button" className={`${button} w-fit !whitespace-normal`} onClick={() => { hush(); accept({ category: { name: miss.name ?? "", fresh: true } }); }}>{S.addCategory(miss.name)}</button> : null}
        <div className={row}>{(miss?.names && miss.names.length > 0 ? miss.names : offered[side]).map((n) => pick(leaf(n), { category: { name: n } }, n))}</div>
        <select aria-label={S.allCategories} value="" className={field} onChange={(e) => { if (e.target.value) { hush(); accept({ category: { name: e.target.value } }); } }}><option value="">{S.allCategories}</option>{known[side].map((c) => <option key={c.id} value={c.name}>{leaf(c.name)}</option>)}</select></div>; }
      case "what": return <div className={row}>{pick(S.what.lent, { what: "lent" }, "lent")}{pick(S.what.back, { what: "back" }, "back")}{plan.personal ? <>{pick(S.what.borrowed, { what: "borrowed" }, "borrowed")}{pick(S.what.repaid, { what: "repaid" }, "repaid")}</> : null}</div>;
      case "worker": return <div className={row}>{only(ctx.staff).map((p) => pick(p.name, { worker: { id: p.id, name: p.name } }, p.id))}</div>;
      case "pay": return <div className={row}>{(["advance", "salary", "bhatta", "returned"] as const).map((k) => pick(S.pay[k], { pay: k }, k))}</div>;
      case "member": return <div className={row}>{only(ctx.members ?? []).map((m) => pick(m.name, { member: { id: m.id, name: m.name } }, m.id))}</div>;
      case "kind": { const first = memberOf(answers.member?.id)?.milk ?? "cow"; return <div className={row}>{pick(S.kind[first], { second: false }, "first")}{pick(S.kind[first === "cow" ? "buffalo" : "cow"], { second: true }, "second")}</div>; }
      case "which": return <div className={row}>{only(ctx.openTrips ?? []).map((x) => pick(`${x.number} · ${numberOf(x.vehicleId)} · ${x.from} → ${x.to}`, { tripId: x.id }, x.id))}</div>;
      case "client": return <div className={row}>{(miss?.people && miss.people.length > 0 ? miss.people : customers.slice(0, 10)).map((p) => pick(p.name, { client: { id: p.id, name: p.name } }, p.id))}{pick(S.noClient, { client: { id: "", name: "" } }, "none")}</div>;
      case "due": return <div className={row}>{[7, 15, 30].map((n) => pick(S.inDays(n), { due: dayBefore(w.today, -n) }, `d${n}`))}{pick(S.noDue, { due: "" }, "none")}</div>;
      case "job": return <div className={row}>{only(jobs).map((j) => pick([j.clientName, j.title].filter(Boolean).join(" · "), { jobId: j.id }, j.id))}</div>;
      case "amount": { const j = flowRef.current === "workpay" ? work.find((x) => x.id === answers.jobId) : undefined; const left = j ? leftOf(j).netPaise : 0; return left > 0 ? <div className={row}>{pick(formatRupees(left), { amountPaise: left }, "all-left")}</div> : null; }
      case "mark": return <div className={row}>{(["P", "A", "H"] as const).map((k) => pick(S.mark[k], { mark: k }, k))}</div>;
      case "litres": { const m = milkOf(answers); const usual = m ? (answers.shift === "evening" ? m.eveningMl : m.morningMl || m.eveningMl) : 0; return usual > 0 ? <div className={row}>{pick(S.usual(`${litresText(usual)} ${m?.unit === "kg" ? "kg" : "L"}`), { ml: usual }, "usual")}</div> : null; }
      case "fat": { const m = milkOf(answers); return m && m.usualFatX10 > 0 ? <div className={row}>{pick(S.usual(fatText(m.usualFatX10)), { fatX10: m.usualFatX10 }, "usual")}</div> : null; }
      case "shift": return <div className={row}>{pick(S.shift.morning, { shift: "morning" }, "morning")}{pick(S.shift.evening, { shift: "evening" }, "evening")}</div>;
      case "way": return <div className={row}>{pick(S.gallaCash, { way: "cash" }, "cash")}{pick(S.qsUpi, { way: "upi" }, "upi")}</div>;
      default: return null;
    }
  }
  const missText = (why: Miss, s: StepId) => (why === "many" ? S.missMany : why === "needsCustomer" ? S.missCredit : (s === "customer" || s === "who") && why === "unknown" ? S.missName : s === "category" && why === "unknown" ? S.missCategory : s === "job" && why === "unknown" ? S.missJob : S.miss);
  const done = stepsOf(flowRef.current, answers, plan).filter((s) => isAnswered(s, answers) && s !== fixing);
  const missing = routing ? "" : flow === "trip" && w.vehicles.length === 0 ? S.noVehicle : flow === "close" && !trips.some((x) => x.open) && phase !== "done" ? S.noOpenTrip : flow === "workpay" && jobs.length === 0 && phase !== "done" ? S.noJobs : (flow === "staff" || flow === "attend") && w.staff.length === 0 ? S.noStaff : flow === "milk" && dairy.members.length === 0 ? S.noMembers : "";
  const again = () => void speak(routing ? spokenTalkAny(packId === "transport", packId === "dairy", packId === "freelance") : phase === "all" ? allOf(answers) : phase === "confirm" && pending ? spokenTalkHeard(manySpoken(pending, answers)) : step ? askOf(step, answers) : { hi: "", en: "" });

  /* The mic, the words, and "next": the same under every question. */
  const answerBox = (
    <div className="grid gap-3">
      {mic ? <button type="button" onClick={pressMic} disabled={busy} aria-pressed={listening} data-testid="talk-mic" className={`flex min-h-16 w-full items-center justify-center gap-3 rounded-2xl border px-4 text-base font-medium disabled:opacity-60 ${listening ? "border-primary bg-primary text-black" : "border-primary/60 bg-primary/10"}`}><Mic aria-hidden="true" className={`size-6 ${listening ? "animate-pulse" : ""}`} />{listening ? S.listening : S.tapMic}</button>
        : <p className="text-sm text-muted">{t("This browser cannot listen. Open the page in Chrome to speak, or type and press below.", "Ye browser sun nahi sakta. Bolne ke liye page Chrome mein kholo, ya neeche likho aur dabao.", "यह ब्राउज़र सुन नहीं सकता। बोलने के लिए पेज क्रोम में खोलें, या नीचे लिखें और दबाएँ।")}</p>}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const said = text; hush(); submit(said); }}>
        <input value={text} onChange={(e) => { if (listening) hush(); setText(e.target.value); }} aria-label={t("Your answer", "Aapka jawab", "आपका जवाब")} placeholder={t("or type the answer", "ya jawab likho", "या जवाब लिखें")} autoComplete="off" maxLength={300} className={field} data-testid="talk-answer" />
        <button type="submit" disabled={!text.trim() || busy} className={button}>{S.askNext}</button>
      </form>
    </div>
  );
  return (
    <div className="grid gap-4" data-testid="talk">
      <div className="flex flex-wrap gap-2">
        {canSay() ? <button type="button" aria-pressed={voice} className={chipOf(voice)} onClick={() => { const on = !voice; voiceRef.current = on; setVoice(on); keep(VOICE, on ? "on" : "off"); if (!on) quiet(); }}><span className="flex items-center gap-2">{voice ? <Volume2 aria-hidden="true" className="size-4" /> : <VolumeX aria-hidden="true" className="size-4" />}{voice ? S.voiceOn : S.voiceOff}</span></button> : null}
        {mic ? (["hi-IN", "en-IN"] as const).map((l) => <button key={l} type="button" aria-pressed={tongue === l} className={chipOf(tongue === l)} onClick={() => { tongueRef.current = l; setTongue(l); keep(TONGUE, l); }}>{l === "hi-IN" ? S.tongueHi : S.tongueEn}</button>) : null}
      </div>
      {missing ? <p className="rounded-xl bg-warning/10 px-3 py-2.5 text-sm">{missing}</p> : phase === "done" ? (
        <div className="grid gap-3 rounded-2xl border border-hairline bg-surface p-4"><p role="status" className="text-lg font-medium text-emerald-400">✓ {saved}</p><button type="button" className={`${button} w-fit`} onClick={() => { hush(); begin(false); }}>{S.again}</button></div>
      ) : <>
        <div className="flex items-start justify-between gap-3 rounded-2xl border border-hairline-strong bg-surface p-4">
          <div className="grid min-w-0 gap-1 [overflow-wrap:anywhere]" aria-live="polite">
            <p className="text-lg font-medium" data-testid="talk-asked">{routing ? S.anyQ : phase === "all" ? S.all : phase === "confirm" && pending ? S.heard(manyShown(pending, answers)) : step === "what" && plan.personal ? S.qWhatMine : step ? S.q[step] : ""}</p>
            {phase === "ask" && step === "driver" && usualDriver(answers, ctx) ? <p className="text-sm text-muted">{usualDriver(answers, ctx)?.name}?</p> : null}
            {routing ? <p className={`text-sm ${miss ? "text-warning" : "text-muted"}`}>{miss ? S.anyMiss : packId === "freelance" ? S.oneLineWorkHint : S.anyHint}</p> : phase === "all" ? <p className="text-sm text-muted">{S.allHint}</p> : phase === "ask" && miss && step ? <p className="text-sm text-warning">{missText(miss.why, step)}</p> : null}
          </div>
          {voice ? <button type="button" onClick={again} aria-label={t("Say it again", "Phir se bolo", "फिर से बोलें")} className="grid size-11 shrink-0 place-items-center rounded-full border border-hairline-strong"><Volume2 aria-hidden="true" className="size-4 text-primary" /></button> : null}
        </div>
        {phase === "all" ? <ol className="rounded-2xl border border-hairline px-4">{done.map((s, i) => <li key={s} className="flex items-center gap-3 border-t border-hairline py-2.5 text-sm first:border-0"><span className="text-primary">{i + 1}</span><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{shown(s, answers)}<span className="block text-xs text-muted">{S.label[s]}</span></span><button type="button" disabled={busy} className={chipOf(false)} onClick={() => change(s)}>{S.askChange}</button></li>)}</ol> : null}
        {phase === "all" ? <button type="button" disabled={busy} onClick={() => void save()} className={`${primary} min-h-14 w-full text-base`} data-testid="talk-save">{busy ? "..." : S.save}</button> : null}
        {phase === "confirm" && pending && step ? <div className="grid grid-cols-2 gap-3"><button type="button" className={`${primary} min-h-12`} onClick={() => { hush(); accept(pending); }}>{S.yes}</button><button type="button" className={`${button} min-h-12`} onClick={() => { hush(); ask(step, answers); }}>{S.no}</button></div> : null}
        {msg ? <p role="alert" className="text-sm text-warning">{msg}</p> : null}
        {answerBox}
        {routing ? <div className={row}>{([["work", S.anyWork, () => route("work"), packId === "freelance"], ["workpay", S.anyWorkPay, () => route("workpay"), jobs.length > 0], ["money-out", S.side.out, () => route("money", { side: "out" }, true), true], ["money-in", S.side.in, () => route("money", { side: "in" }, true), true], ["khata", S.anyKhata, () => route("khata"), true], ["trip", S.anyTrip, () => route("trip"), packId === "transport" && w.vehicles.length > 0],
          ["staff", S.anyStaff, () => route("staff"), business && w.staff.length > 0], ["milk", S.anyMilk, () => route("milk"), dairy.members.length > 0], ["close", S.anyClose, () => route("close"), packId === "transport" && trips.some((x) => x.open)], ["attend", S.anyAttend, () => route("attend"), business && w.staff.length > 0]] as Array<[string, string, () => void, boolean]>)
          .filter((x) => x[3]).map(([k, label, go]) => <button key={k} type="button" className={chipOf(false)} onClick={go}>{label}</button>)}</div> : phase === "ask" && step ? choices(step) : null}
        {phase !== "all" && done.length > 0 ? <ul className="rounded-2xl border border-hairline px-4">{done.map((s) => <li key={s} className="flex items-center gap-3 border-t border-hairline py-2 text-sm first:border-0"><span className="min-w-0 flex-1 [overflow-wrap:anywhere]"><span className="text-xs text-muted">{S.label[s]}: </span>{shown(s, answers)}</span><button type="button" className="min-h-10 px-2 text-xs text-primary" onClick={() => change(s)}>{S.askChange}</button></li>)}</ul> : null}
      </>}
    </div>
  );
}
