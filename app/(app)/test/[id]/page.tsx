"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { api, fmtTime, SUBJECT_SHORT } from "@/components/api";
import { useT } from "@/components/Locale";

type Item = {
  position: number; questionId: string; type: "SINGLE" | "MULTI" | "SCENARIO" | "CODE"; subject: string; topic: string; text: string; code: string | null;
  scenario: { title: string; passage: string } | null; multi: boolean; selectCount: number; options: string[]; chosenSlots: number[];
  language: string | null; starterCode: string | null; sampleTests: { input: string; expected: string }[]; codeAnswer: string | null; flagged: boolean;
  correctSlots?: number[]; explanation?: string; reference?: string | null; correct?: boolean | null; credit?: number | null; codePassed?: number | null; codeTotal?: number | null; timeSec?: number;
};
type Attempt = { id: string; type: string; label: string | null; endsAt: string | null; startedAt?: string; submittedAt?: string | null; leftSec?: number | null; usedSec?: number; submitted: boolean; resultsHidden?: boolean; score: number; percentile: number | null; flags: string[]; certificate: string | null; items: Item[] };
type Local = { slots: number[]; code: string; flagged: boolean; time: number; checked?: { correct: boolean; correctSlots: number[]; explanation: string; reference?: string | null } };

const L = "ABCDEF";
const deviceId = () => {
  try { let d = localStorage.getItem("nr-device"); if (!d) { d = crypto.randomUUID(); localStorage.setItem("nr-device", d); } return d; } catch { return "unknown"; }
};

export default function TestPage({ params }: { params: { id: string } }) {
  const { t } = useT();
  const { data: session } = useSession();
  const [a, setA] = useState<Attempt | null>(null);
  const [st, setSt] = useState<Local[]>([]);
  const [idx, setIdx] = useState(0);
  const [left, setLeft] = useState<number | null>(null);
  const [online, setOnline] = useState(true);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [runOut, setRunOut] = useState<string>("");
  const switches = useRef(0);
  const fsExits = useRef(0);
  const qStart = useRef(Date.now());
  const dirty = useRef(false);
  const KEY = `nr-attempt-${params.id}`;
  const practice = a?.type === "PRACTICE" || a?.type === "MISTAKES";
  const proctored = !!a && !practice;
  // Locked mode: full screen, and leaving the test window submits the test automatically.
  const locked = !!a && ["MOCK", "NATIONAL_MOCK", "DIAGNOSTIC", "LAB_TEST"].includes(a.type);
  const [started, setStarted] = useState(false);
  const ended = useRef(false);
  // The countdown runs on seconds left as reported by the server and a steady local clock, so a wrong date or time on the device does not matter.
  const deadline = useRef<number | null>(null);
  const syncLeft = (sec?: number | null) => { if (sec != null) deadline.current = performance.now() + sec * 1000; };
  const [timeUp, setTimeUp] = useState(false);
  // Leaving the test screen: the first time shows one warning, the second time submits the test.
  const [leaveWarn, setLeaveWarn] = useState<string | null>(null);
  const warned = useRef(false);
  const lastStrike = useRef(-1e9);
  const [autoMsg, setAutoMsg] = useState("");
  const [confirming, setConfirming] = useState(false); // in-page confirm, because browser pop-ups break full screen

  useEffect(() => {
    api<Attempt>(`/api/tests/${params.id}`).then((x) => {
      setA(x); syncLeft(x.leftSec);
      try { warned.current = localStorage.getItem(`nr-warn-${x.id}`) === "1"; } catch { /* ignore */ }
      let saved: Local[] | null = null;
      try { saved = JSON.parse(localStorage.getItem(KEY) || "null"); } catch { /* ignore */ }
      setSt(saved && saved.length === x.items.length ? saved : x.items.map((i) => ({ slots: i.chosenSlots, code: i.codeAnswer ?? i.starterCode ?? "", flagged: i.flagged, time: 0 })));
    }).catch((e) => setErr(e.message));
  }, [params.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep a local copy on every change so nothing is lost if the connection or the browser drops.
  useEffect(() => { if (st.length && a && !a.submitted) { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* ignore */ } dirty.current = true; } }, [st]); // eslint-disable-line react-hooks/exhaustive-deps

  const payload = useCallback(() => st.map((s, i) => ({ position: i, slots: s.slots, code: s.code || undefined, flagged: s.flagged, timeSec: s.time + (i === idx ? (Date.now() - qStart.current) / 1000 : 0) })), [st, idx]);

  const save = useCallback(async () => {
    if (!a || a.submitted || practice || !dirty.current || !navigator.onLine || (locked && !started) || timeUp) return;
    try { const r = await api<{ leftSec?: number | null }>(`/api/tests/${a.id}/save`, { method: "PATCH", body: { answers: payload(), tabSwitches: switches.current, fullscreenExits: fsExits.current } }); syncLeft(r?.leftSec); dirty.current = false; setSavedAt(new Date()); } catch { /* retried next tick */ }
  }, [a, practice, payload, locked, started, timeUp]);

  useEffect(() => { const id = setInterval(save, 15000); return () => clearInterval(id); }, [save]);
  useEffect(() => {
    const on = () => { setOnline(true); save(); }, off = () => setOnline(false);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, [save]);

  const submit = useCallback(async (reason?: string) => {
    if (!a || busy || (ended.current && !reason)) return;
    if (reason) ended.current = true;
    if (!navigator.onLine) { setErr("You are offline. Your answers are safe on this device. Submit again when the connection returns."); ended.current = false; return; }
    setBusy(true); setErr("");
    try {
      const res = await api<Attempt>(`/api/tests/${a.id}/submit`, { body: { answers: payload(), tabSwitches: switches.current, fullscreenExits: fsExits.current, reason } });
      ended.current = true;
      try { localStorage.removeItem(KEY); } catch { /* ignore */ }
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      setA(res); setTimeUp(false); window.scrollTo(0, 0);
    } catch (e) { setErr((e as Error).message); ended.current = false; } finally { setBusy(false); }
  }, [a, busy, payload]); // eslint-disable-line react-hooks/exhaustive-deps

  // Locked mode rules. The first time a student leaves the window or full screen they get one warning and can continue.
  // The second time the test ends and the answers given so far are submitted.
  // Closing or reloading the tab sends the answers in the background so they are still submitted.
  const submitRef = useRef(submit); submitRef.current = submit;
  const payloadRef = useRef(payload); payloadRef.current = payload;
  useEffect(() => {
    if (!locked || !started || a?.submitted) return;
    let blurTimer: ReturnType<typeof setTimeout> | null = null;
    const strike = (reason: string, what: string) => {
      if (ended.current || !a) return;
      // One action (for example switching tabs) fires several signals at once: tab hidden, focus lost, full screen closed. Count it once.
      if (performance.now() - lastStrike.current < 3000) return;
      lastStrike.current = performance.now();
      if (!warned.current) {
        warned.current = true;
        try { localStorage.setItem(`nr-warn-${a.id}`, "1"); } catch { /* ignore */ }
        setLeaveWarn(what);
        return;
      }
      setLeaveWarn(null);
      setAutoMsg(`${what} This was the second time, so your test was submitted automatically.`);
      submitRef.current(reason);
    };
    const vis = () => { if (document.hidden) strike("LEFT_TEST_WINDOW", "You left the test window."); };
    const fsc = () => { if (!document.fullscreenElement && document.fullscreenEnabled) strike("EXITED_FULLSCREEN", "You left full screen."); };
    const blur = () => { blurTimer = setTimeout(() => { if (!document.hasFocus()) strike("LEFT_TEST_WINDOW", "You switched to another window or app."); }, 1500); };
    const focus = () => { if (blurTimer) clearTimeout(blurTimer); };
    const leave = () => {
      if (ended.current || !a) return;
      ended.current = true;
      const body = JSON.stringify({ answers: payloadRef.current(), tabSwitches: switches.current, fullscreenExits: fsExits.current, reason: "CLOSED_TEST" });
      navigator.sendBeacon?.(`/api/tests/${a.id}/submit`, new Blob([body], { type: "text/plain;charset=UTF-8" }));
    };
    const warn = (e: BeforeUnloadEvent) => { if (!ended.current) { e.preventDefault(); e.returnValue = ""; } };
    document.addEventListener("visibilitychange", vis);
    document.addEventListener("fullscreenchange", fsc);
    window.addEventListener("blur", blur);
    window.addEventListener("focus", focus);
    window.addEventListener("beforeunload", warn);
    window.addEventListener("pagehide", leave);
    return () => {
      document.removeEventListener("visibilitychange", vis); document.removeEventListener("fullscreenchange", fsc);
      window.removeEventListener("blur", blur); window.removeEventListener("focus", focus);
      window.removeEventListener("beforeunload", warn); window.removeEventListener("pagehide", leave);
      if (blurTimer) clearTimeout(blurTimer);
    };
  }, [locked, started, a?.submitted, a?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Countdown. It starts when the student presses Start (locked tests) and follows the server's time.
  useEffect(() => {
    if (!a || a.submitted || a.leftSec == null || (locked && !started)) return;
    const id = setInterval(() => {
      if (deadline.current == null) return;
      const sec = Math.round((deadline.current - performance.now()) / 1000);
      setLeft(sec);
      if (sec <= 0) setTimeUp(true);
    }, 500);
    return () => clearInterval(id);
  }, [a?.id, a?.submitted, a?.leftSec, locked, started]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep in step with the server once a minute and whenever the device wakes up or reconnects.
  useEffect(() => {
    if (!a || a.submitted || a.leftSec == null || (locked && !started)) return;
    const sync = async () => {
      try {
        const r = await api<{ leftSec: number | null; submitted: boolean }>(`/api/tests/${a.id}/begin?sync=1`, { method: "POST" });
        if (r.submitted) { const x = await api<Attempt>(`/api/tests/${a.id}`); ended.current = true; try { localStorage.removeItem(KEY); } catch { /* ignore */ } setA(x); return; }
        syncLeft(r.leftSec);
      } catch { /* next time */ }
    };
    const id = setInterval(sync, 60000);
    const vis = () => { if (!document.hidden) sync(); };
    document.addEventListener("visibilitychange", vis); window.addEventListener("online", sync);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", vis); window.removeEventListener("online", sync); };
  }, [a?.id, a?.submitted, a?.leftSec == null, locked, started]); // eslint-disable-line react-hooks/exhaustive-deps

  // Time is up: submit, and keep trying every few seconds until the server confirms it.
  useEffect(() => {
    if (!timeUp || !a || a.submitted) return;
    const go = () => { ended.current = false; submitRef.current("TIME_UP"); };
    go();
    const id = setInterval(go, 5000);
    return () => clearInterval(id);
  }, [timeUp, a?.id, a?.submitted]); // eslint-disable-line react-hooks/exhaustive-deps

  // Proctoring for timed tests: tab switches, full-screen exits, no copy, paste or right-click.
  useEffect(() => {
    if (!proctored || a?.submitted) return;
    const vis = () => { if (document.hidden) switches.current++; };
    const fs = () => { if (!document.fullscreenElement) fsExits.current++; };
    const block = (e: Event) => { const el = e.target as HTMLElement; if (el?.closest?.(".code-editor")) return; e.preventDefault(); };
    document.addEventListener("visibilitychange", vis);
    document.addEventListener("fullscreenchange", fs);
    ["copy", "cut", "paste", "contextmenu"].forEach((ev) => document.addEventListener(ev, block));
    return () => { document.removeEventListener("visibilitychange", vis); document.removeEventListener("fullscreenchange", fs); ["copy", "cut", "paste", "contextmenu"].forEach((ev) => document.removeEventListener(ev, block)); };
  }, [proctored, a?.submitted]);

  if (err && !a) return <div className="notice bad">{err}</div>;
  if (!a || !st.length) return <div className="spin" />;
  if (a.submitted && a.resultsHidden) return (
    <div className="card" style={{ maxWidth: 560, margin: "40px auto", textAlign: "center" }}>
      <h1>Test submitted</h1>
      <p>{a.label} has been submitted. Your department will release the results. You will get a notification.</p>
      {a.type === "LAB_TEST" || a.type === "MOCK" ? <p className="small muted">The real NSCT has a second part. Part B is a 30-minute prompt-writing task that follows Part A in the same sitting.</p> : null}
      {a.type === "LAB_TEST" || a.type === "MOCK" ? <p><Link className="btn" href="/partb">Start Part B now (30 minutes)</Link></p> : null}
      <Link className="btn sec" href="/dashboard">Back to dashboard</Link>
    </div>
  );
  if (a.submitted) return <>{autoMsg && <div className="notice bad" style={{ marginBottom: 12 }}>{autoMsg} Your score counts the questions you answered.</div>}<Report a={a} /></>;
  if (locked && !started) return <TestInstructions a={a} onStart={async () => {
    try { if (document.fullscreenEnabled) await document.documentElement.requestFullscreen(); } catch { /* some phones do not support full screen */ }
    // The clock starts now, not when the instructions opened.
    try { const r = await api<{ endsAt: string | null; leftSec: number | null }>(`/api/tests/${a.id}/begin`, { method: "POST" }); syncLeft(r.leftSec); if (r.endsAt) setA({ ...a, endsAt: r.endsAt, leftSec: r.leftSec }); } catch { /* keep the original time */ }
    setStarted(true); qStart.current = Date.now();
  }} />;

  const it = a.items[idx];
  const s = st[idx];
  const go = (i: number) => {
    const now = Date.now();
    setSt((p) => p.map((x, k) => (k === idx ? { ...x, time: x.time + (now - qStart.current) / 1000 } : x)));
    qStart.current = now; setRunOut("");
    setIdx(Math.max(0, Math.min(a.items.length - 1, i)));
  };
  const patch = (v: Partial<Local>) => setSt((p) => p.map((x, k) => (k === idx ? { ...x, ...v } : x)));
  const choose = (slot: number) => {
    if (s.checked || timeUp || leaveWarn) return;
    if (it.multi) patch({ slots: s.slots.includes(slot) ? s.slots.filter((x) => x !== slot) : [...s.slots, slot] });
    else patch({ slots: [slot] });
  };
  const blankNos = st.map((x, i) => (a.items[i].type === "CODE" ? !(x.code.trim() && x.code !== (a.items[i].starterCode ?? "")) : !x.slots.length) ? i : -1).filter((i) => i >= 0);
  const flaggedNos = st.map((x, i) => (x.flagged ? i : -1)).filter((i) => i >= 0);
  const answered = st.filter((x, i) => (a.items[i].type === "CODE" ? x.code.trim() && x.code !== (a.items[i].starterCode ?? "") : x.slots.length)).length;
  const watermark = session?.user ? `${(session.user as { email?: string }).email ?? ""} ${(session.user as { id: string }).id.slice(-6)}` : "";

  return (
    <div style={{ position: "relative", userSelect: proctored ? "none" : undefined }}>
      {proctored && <div aria-hidden style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 4, opacity: 0.06, fontSize: 18, fontWeight: 700, transform: "rotate(-24deg)", display: "grid", placeItems: "center", whiteSpace: "pre", lineHeight: 6 }}>{Array(8).fill(watermark).join("\n")}</div>}
      <div className="exam-bar">
        <div><b>{a.label ?? a.type.replace("_", " ")}</b> · {answered}/{a.items.length} answered {savedAt && !practice && <span className="tiny" style={{ opacity: 0.8 }}>· {t("test.saved")} {savedAt.toLocaleTimeString()}</span>}</div>
        <div className="row">
          {proctored && !locked && !document.fullscreenElement && <button className="btn sm sec" onClick={() => document.documentElement.requestFullscreen().catch(() => {})}>Full screen</button>}
          {locked && <span className="tiny" style={{ opacity: 0.85 }}>🔒 Locked mode</span>}
          {left != null && <span className={`timer ${left < 300 ? "low" : ""}`} role="timer" aria-live="off">{fmtTime(left)}</span>}
          <button className="btn sm acc" disabled={busy} onClick={() => { if (locked) return setConfirming(true); const un = a.items.length - answered; if (practice || (!un && !flaggedNos.length)) { if (window.confirm(practice ? "Finish practice?" : "Submit now?")) submit(); } else setConfirming(true); }}>{practice ? "Finish" : t("test.submit")}</button>
        </div>
      </div>
      {confirming && (
        <div className="notice" style={{ marginBottom: 12, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <b>Submit now?</b> <span className="small">{a.items.length - answered ? `${a.items.length - answered} questions are left blank and will get no marks:` : "All questions are answered."}</span>
          {blankNos.slice(0, 40).map((n) => <button key={n} className="btn sm ghost" style={{ padding: "2px 8px" }} onClick={() => { setConfirming(false); go(n); }}>Q{n + 1}</button>)}
          {flaggedNos.length > 0 && <div style={{ flexBasis: "100%", display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <span className="small">🚩 You flagged {flaggedNos.length} question{flaggedNos.length > 1 ? "s" : ""} to review. Check {flaggedNos.length > 1 ? "them" : "it"} before you submit:</span>
            {flaggedNos.slice(0, 40).map((n) => <button key={n} className="btn sm ghost" style={{ padding: "2px 8px" }} onClick={() => { setConfirming(false); go(n); }}>Q{n + 1}{blankNos.includes(n) ? " (blank)" : ""}</button>)}
          </div>}
          <button className="btn sm acc" disabled={busy} onClick={() => { setConfirming(false); submit(); }}>Yes, submit</button>
          <button className="btn sm sec" onClick={() => setConfirming(false)}>Keep going</button>
        </div>
      )}
      {!online && <div className="notice" style={{ marginBottom: 12 }}>{t("test.offline")}</div>}
      {leaveWarn && !timeUp && <LeaveWarning what={leaveWarn} onBack={() => { setLeaveWarn(null); lastStrike.current = -1e9; if (document.fullscreenEnabled && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); }} />}
      {timeUp && <div className="notice bad" style={{ marginBottom: 12 }}><b>Time is up.</b> Your answers are being submitted. Please keep this page open until your result appears.</div>}
      {err && <div className="notice bad" style={{ marginBottom: 12 }}>{err}</div>}
      <div className="exam">
        <div className="card">
          <div className="qmeta">
            <span className="pill">Question {idx + 1} of {a.items.length}</span><span className="pill grey">{SUBJECT_SHORT[it.subject]}</span><span className="pill grey">{it.topic}</span>
            {it.multi && <span className="pill warn">{t("test.selectAll")} ({it.selectCount})</span>}
            {it.type === "CODE" && <span className="pill warn">Coding, {it.language}</span>}
            <BookmarkButton questionId={it.questionId} />
          </div>
          {it.scenario && <div className="expl" style={{ marginBottom: 10 }}><b>{it.scenario.title}</b><div className="small" style={{ whiteSpace: "pre-wrap" }}>{it.scenario.passage}</div></div>}
          <div className="qtext" id={`q-${idx}`}>{it.text}</div>
          {it.code && <pre className="code">{it.code}</pre>}

          {it.type === "CODE" ? (
            <div style={{ marginTop: 12 }}>
              <textarea className="code-editor" aria-label="Code editor" spellCheck={false} value={s.code} onChange={(e) => patch({ code: e.target.value })}
                onKeyDown={(e) => { if (e.key === "Tab") { e.preventDefault(); const el = e.currentTarget; const p = el.selectionStart; patch({ code: s.code.slice(0, p) + "    " + s.code.slice(el.selectionEnd) }); requestAnimationFrame(() => el.setSelectionRange(p + 4, p + 4)); } }}
                style={{ width: "100%", minHeight: 240, fontFamily: "var(--font-mono), monospace", fontSize: 14, background: "#0F1F18", color: "#DDF5E9", borderRadius: 10, padding: 14 }} />
              {it.sampleTests.length > 0 && <div className="small muted">Sample: input <code>{it.sampleTests[0].input}</code>, expected output <code>{it.sampleTests[0].expected}</code></div>}
              <div className="row" style={{ marginTop: 8 }}>
                <button className="btn sm sec" onClick={async () => {
                  setRunOut("Running...");
                  try { const r = await api<{ passed: number; total: number; results: { pass: boolean; got?: string; error?: string }[] }>(`/api/tests/${a.id}/run`, { body: { position: idx, code: s.code } }); setRunOut(`${r.passed} of ${r.total} sample tests passed.${r.results.find((x) => x.error)?.error ? "\n" + r.results.find((x) => x.error)!.error : ""}`); }
                  catch (e) { setRunOut((e as Error).message); }
                }}>Run sample tests</button>
                {practice && !s.checked && <button className="btn sm" onClick={async () => { const r = await api<{ correct: boolean; correctSlots: number[]; explanation: string }>(`/api/tests/${a.id}/check`, { body: { position: idx, code: s.code } }); patch({ checked: r }); }}>Check with all tests</button>}
              </div>
              {runOut && <pre className="ai-box" style={{ fontFamily: "var(--font-mono)" }}>{runOut}</pre>}
            </div>
          ) : (
            <div style={{ marginTop: 14 }} role={it.multi ? "group" : "radiogroup"} aria-labelledby={`q-${idx}`}>
              {it.options.map((o, slot) => {
                let cls = s.slots.includes(slot) ? "sel" : "";
                if (s.checked) cls = s.checked.correctSlots.includes(slot) ? "ok" : s.slots.includes(slot) ? "no" : "";
                return (
                  <button key={slot} className={`opt ${cls}`} disabled={!!s.checked} onClick={() => choose(slot)} role={it.multi ? "checkbox" : "radio"} aria-checked={s.slots.includes(slot)}>
                    <span className="l">{it.multi ? (s.slots.includes(slot) ? "✓" : L[slot]) : L[slot]}</span><span>{o}</span>
                  </button>
                );
              })}
            </div>
          )}

          {s.checked && <div className="expl"><b>{s.checked.correct ? "Correct." : "Not quite."}</b> {s.checked.explanation}{s.checked.reference && <div className="tiny muted" style={{ marginTop: 6 }}>Reference: {s.checked.reference}</div>}</div>}
          <div className="row between" style={{ marginTop: 16 }}>
            <div className="row">
              <button className="btn sec sm" disabled={idx === 0} onClick={() => go(idx - 1)}>{t("test.previous")}</button>
              {!practice && <button className="btn sec sm" onClick={() => patch({ flagged: !s.flagged })}>{s.flagged ? "Unflag" : t("test.flag")}</button>}
              {!practice && it.type !== "CODE" && <button className="btn ghost sm" onClick={() => patch({ slots: [] })}>Clear</button>}
            </div>
            {practice && !s.checked && it.type !== "CODE" ? (
              <button className="btn" disabled={!s.slots.length} onClick={async () => { const r = await api<{ correct: boolean; correctSlots: number[]; explanation: string }>(`/api/tests/${a.id}/check`, { body: { position: idx, slots: s.slots } }); patch({ checked: r }); }}>Check answer</button>
            ) : (
              <button className="btn" onClick={() => (idx === a.items.length - 1 ? (locked ? setConfirming(true) : submit()) : go(idx + 1))}>{idx === a.items.length - 1 ? t("test.submit") : t("test.next")}</button>
            )}
          </div>
        </div>
        <div className="card">
          <h3>Question palette</h3>
          <div className="pal">{st.map((x, i) => <button key={i} aria-label={`Question ${i + 1}`} onClick={() => go(i)} className={`${x.slots.length || (a.items[i].type === "CODE" && x.code.trim() && x.code !== (a.items[i].starterCode ?? "")) ? "a" : ""} ${x.flagged ? "f" : ""} ${i === idx ? "cur" : ""}`}>{i + 1}</button>)}</div>
          <div className="legend"><span><i style={{ background: "var(--brand)" }} />Answered</span><span><i style={{ background: "var(--accent)", borderRadius: "50%" }} />Flagged</span></div>
          {proctored && <p className="tiny muted" style={{ marginTop: 12 }}>This test is proctored: tab switches and leaving full screen are recorded. Copying is disabled.</p>}
        </div>
      </div>
    </div>
  );
}

function BookmarkButton({ questionId }: { questionId: string }) {
  const [saved, setSaved] = useState(false);
  return <button className="btn ghost sm" style={{ marginInlineStart: "auto" }} onClick={async () => { await api("/api/bookmarks", { method: saved ? "DELETE" : "POST", body: { questionId } }); setSaved(!saved); }}>{saved ? "Saved" : "Save question"}</button>;
}

function Recheck({ attemptId, position }: { attemptId: string; position: number }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  if (msg) return <div className="small" style={{ color: "var(--good)" }}>{msg}</div>;
  if (!open) return <button className="btn ghost sm" style={{ color: "var(--muted)" }} onClick={() => setOpen(true)}>Request a re-check</button>;
  return (
    <form className="row" onSubmit={async (e) => { e.preventDefault(); const reason = String(new FormData(e.currentTarget).get("r")); try { await api(`/api/tests/${attemptId}/recheck`, { body: { position, reason } }); setMsg("Re-check requested. You will be notified of the answer."); } catch (er) { setMsg((er as Error).message); } }}>
      <input name="r" type="text" required minLength={5} placeholder="Why do you think this is marked wrongly?" />
      <button className="btn sm" type="submit">Send</button>
    </form>
  );
}

function Report({ a }: { a: Attempt }) {
  const [f, setF] = useState<"all" | "wrong" | "blank" | "flag">("all");
  const [cert, setCert] = useState<{ code: string; url: string; qr: string } | null>(null);
  const [certErr, setCertErr] = useState("");
  const isPractice = a.type === "PRACTICE" || a.type === "MISTAKES";
  const items = a.items.filter((i) => i.correct != null || !isPractice);
  const correct = items.filter((i) => i.correct).length;
  const by: Record<string, [number, number]> = {};
  items.forEach((i) => { const b = (by[i.subject] ??= [0, 0]); b[1]++; b[0] += i.credit ?? 0; });
  // Time used is the real clock time from pressing Start to submitting, capped at the time allowed.
  const st0 = a.startedAt ? new Date(a.startedAt).getTime() : 0, sub0 = a.submittedAt ? new Date(a.submittedAt).getTime() : 0;
  const cap = a.endsAt && st0 ? new Date(a.endsAt).getTime() - st0 : Infinity;
  const usedSec = a.usedSec != null ? a.usedSec : st0 && sub0 ? Math.round(Math.max(0, Math.min(sub0 - st0, cap)) / 1000) : items.reduce((s, i) => s + (i.timeSec ?? 0), 0);
  const isBlank = (i: Item) => !i.chosenSlots.length && !i.codeAnswer;
  const canCert = ["DIAGNOSTIC", "MOCK", "NATIONAL_MOCK", "EMPLOYER_ASSESSMENT"].includes(a.type) && (!a.label || /^Mock [123]$/.test(a.label));
  return (
    <>
      <div className="top"><div><h1>Your result</h1><p className="sub">{a.label ?? a.type.replace("_", " ")}</p></div>
        <div className="row">
          {canCert && !cert && <button className="btn sec" onClick={async () => { try { setCert(await api(`/api/tests/${a.id}/certificate`, { method: "POST" })); } catch (e) { setCertErr((e as Error).message); } }}>Get certificate</button>}
          {a.type === "MOCK" && <Link className="btn acc" href="/partb">Now Part B (30 min)</Link>}
          {a.type === "MOCK" && <Link className="btn acc" href="/mock">What to study next</Link>}
          {a.type === "PRACTICE" && <Link className="btn acc" href="/prepare">Next level</Link>}
          <Link className="btn sec" href="/dashboard">Dashboard</Link>
          <Link className="btn ghost" href="/results">My progress</Link>
        </div>
      </div>
      {certErr && <div className="notice bad" style={{ marginBottom: 12 }}>{certErr}</div>}
      {a.flags.length > 0 && <div className="notice" style={{ marginBottom: 12 }}>This test is under integrity review ({a.flags.join(", ").toLowerCase().replace(/_/g, " ")}). Your score is kept but a certificate waits for review.</div>}
      {cert && (
        <div className="card" style={{ marginBottom: 16, display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}>
          <div dangerouslySetInnerHTML={{ __html: cert.qr }} />
          <div><h2 style={{ margin: 0 }}>Certificate {cert.code}</h2><p className="small">Anyone can verify it by scanning the QR code or opening <a href={cert.url}>{cert.url}</a>.</p></div>
        </div>
      )}
      <div className="grid g4" style={{ marginBottom: 16 }}>
        <div className="card stat"><div className="k">Score</div><div className="v">{a.score}%</div><div className="d">{correct} of {items.length} fully correct</div></div>
        <div className="card stat"><div className="k">Percentile</div><div className="v">{a.percentile ?? "n/a"}</div><div className="d">better than {a.percentile ?? "?"}% of students (30 days)</div></div>
        <div className="card stat"><div className="k">Time used</div><div className="v">{fmtTime(usedSec)}</div><div className="d">from Start to Submit</div></div>
        <div className="card stat"><div className="k">Left blank</div><div className="v">{items.filter(isBlank).length}</div><div className="d">{items.filter(isBlank).length ? `Q${items.filter(isBlank).map((i) => i.position + 1).slice(0, 12).join(", Q")}${items.filter(isBlank).length > 12 ? " ..." : ""}` : "None"}</div></div>
      </div>
      <div className="card" style={{ marginBottom: 16 }}>
        <h2>By subject</h2>
        <div className="bars">{Object.entries(by).map(([k, [c, t]]) => { const p = Math.round((100 * c) / t); return <div className="bar-row" key={k}><div><b>{SUBJECT_SHORT[k]}</b> <span className="muted tiny">{c.toFixed(1)}/{t}</span></div><div className="bar"><i className={p >= 70 ? "" : p >= 50 ? "w" : "b"} style={{ width: `${p}%` }} /></div><div className="small">{p}%</div></div>; })}</div>
      </div>
      <div className="card">
        <div className="tabs">{(["all", "wrong", "blank", "flag"] as const).map((x) => <button key={x} className={f === x ? "on" : ""} onClick={() => setF(x)}>{x === "all" ? "All" : x === "wrong" ? "Wrong" : x === "blank" ? `Left blank (${items.filter(isBlank).length})` : "Flagged"}</button>)}</div>
        <div className="qlist">
          {items.filter((i) => f === "all" || (f === "wrong" && !i.correct && !isBlank(i)) || (f === "blank" && isBlank(i)) || (f === "flag" && i.flagged)).map((i) => (
            <div className="q" key={i.position}>
              <div className="qmeta"><span className={`pill ${i.correct ? "" : isBlank(i) ? "warn" : "bad"}`}>{i.correct ? "Correct" : (i.credit ?? 0) > 0 ? `Partly correct (${Math.round((i.credit ?? 0) * 100)}%)` : isBlank(i) ? "Left blank (not answered)" : "Wrong"}</span><span className="pill grey">Q{i.position + 1} · {SUBJECT_SHORT[i.subject]}</span><BookmarkButton questionId={i.questionId} /></div>
              {i.scenario && <div className="small muted">{i.scenario.title}</div>}
              <b>{i.text}</b>
              {i.code && <pre className="code">{i.code}</pre>}
              {i.type === "CODE" ? (
                <div className="small">Tests passed: <b>{i.codePassed ?? 0} of {i.codeTotal ?? 0}</b>{i.codeAnswer && <pre className="code">{i.codeAnswer}</pre>}</div>
              ) : (
                <div className="small">
                  {i.chosenSlots.length > 0 && !i.correct && <>Your answer: <span style={{ color: "var(--bad)" }}>{i.chosenSlots.map((x) => i.options[x]).join(", ")}</span><br /></>}
                  Correct answer: <b style={{ color: "var(--good)" }}>{(i.correctSlots ?? []).map((x) => i.options[x]).join(", ")}</b>
                </div>
              )}
              <div className="expl">{i.explanation}{i.reference && <div className="tiny muted" style={{ marginTop: 6 }}>Reference: {i.reference}</div>}</div>
              {!i.correct && <div className="row">{!isPractice && <Recheck attemptId={a.id} position={i.position} />}</div>}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}


/** Full instructions shown in a popup before a locked test starts. The student must tick the box to begin. */
/** The one warning a student gets for leaving the test screen. It covers the question until they return. */
function LeaveWarning({ what, onBack }: { what: string; onBack: () => void }) {
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 120, background: "#0E1A36", display: "grid", placeItems: "center", padding: 16 }}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="lw-title" style={{ width: "100%", maxWidth: 560, background: "#fff", borderRadius: 20, boxShadow: "0 30px 80px rgba(0,0,0,.5)", overflow: "hidden" }}>
        <div style={{ padding: "20px 24px", color: "#fff", background: "linear-gradient(115deg,#8E2A22,#C2453A)" }}>
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: ".08em", color: "#FFD9D4" }}>WARNING 1 OF 1</div>
          <h2 id="lw-title" style={{ margin: "6px 0 0", color: "#fff", fontSize: 22 }}>⚠️ You left the test screen</h2>
        </div>
        <div style={{ padding: "18px 24px 22px" }}>
          <p style={{ marginTop: 0, lineHeight: 1.6 }}><b>{what}</b> Leaving full screen or switching to another tab, window or app is not allowed during this test.</p>
          <div style={{ background: "#FDECEA", border: "1px solid #F5C2BC", borderLeft: "5px solid #C2453A", borderRadius: 12, padding: "12px 14px", lineHeight: 1.6, color: "#5A2620" }}>
            <b>This is your only warning.</b> If it happens again, your test will be <b>submitted immediately</b> with the answers you have given so far, and you will not be able to continue.
          </div>
          <p className="small muted" style={{ margin: "12px 0 16px" }}>The timer is still running. Your answers so far are safe.</p>
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button className="btn" autoFocus onClick={onBack} style={{ padding: "12px 22px", fontSize: 15 }}>I understand. Return to the test</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function TestInstructions({ a, onStart }: { a: Attempt; onStart: () => void }) {
  const [agree, setAgree] = useState(false);
  const mins = a.leftSec != null ? Math.max(1, Math.round(a.leftSec / 60)) : null;
  const sections = new Set(a.items.map((i) => (i as unknown as { subject?: string }).subject).filter(Boolean)).size;
  const Rule = ({ icon, title, children }: { icon: string; title: string; children: React.ReactNode }) => (
    <div style={{ display: "flex", gap: 12, padding: "10px 0", borderBottom: "1px solid #EEF1F6" }}>
      <span style={{ width: 34, height: 34, flex: "none", borderRadius: 10, background: "#EEF3FF", display: "grid", placeItems: "center", fontSize: 17 }}>{icon}</span>
      <div><b style={{ fontSize: 14 }}>{title}</b><div className="small" style={{ color: "#4D5A76", marginTop: 2, lineHeight: 1.55 }}>{children}</div></div>
    </div>
  );
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 100, background: "rgba(14,26,54,.72)", backdropFilter: "blur(4px)", display: "grid", placeItems: "center", padding: 16, overflowY: "auto" }}>
      <div role="dialog" aria-modal="true" aria-labelledby="ti-title" style={{ width: "100%", maxWidth: 720, maxHeight: "94vh", overflowY: "auto", background: "#fff", borderRadius: 20, boxShadow: "0 30px 80px rgba(0,0,0,.4)" }}>
        <div style={{ padding: "22px 26px", color: "#fff", background: "linear-gradient(115deg,#0E1F4D,#1D55CC 55%,#14A07E)", borderRadius: "20px 20px 0 0" }}>
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: ".08em", color: "#BFD3FF" }}>BEFORE YOU BEGIN</div>
          <h2 id="ti-title" style={{ margin: "6px 0 4px", color: "#fff", fontSize: 24 }}>{a.label ?? "Mock test"}: instructions</h2>
          <div style={{ fontSize: 14, color: "#DCE6FB" }}>Please read everything carefully. This test runs in locked mode.</div>
        </div>
        <div style={{ padding: "18px 26px 6px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10, marginBottom: 14 }}>
            {[["📝", `${a.items.length}`, "questions"], ["⏱️", mins ? `${mins} min` : "No limit", "time"], ["📚", sections ? `${sections}` : "All", "sections"], ["✅", "None", "negative marking"]].map(([i, v, k]) => (
              <div key={k} style={{ background: "#F5F8FD", border: "1px solid #E6EBF3", borderRadius: 12, padding: "10px 8px", textAlign: "center" }}>
                <div style={{ fontSize: 18 }}>{i}</div><b style={{ fontSize: 17, color: "#1D55CC" }}>{v}</b><div className="tiny muted">{k}</div>
              </div>
            ))}
          </div>

          <div style={{ background: "#FDECEA", border: "1px solid #F5C2BC", borderLeft: "5px solid #C2453A", borderRadius: 12, padding: "12px 14px", marginBottom: 12 }}>
            <b style={{ color: "#B3372D" }}>⚠️ Important: you get one warning only, then the test ends</b>
            <ul className="small" style={{ margin: "6px 0 0", paddingLeft: 18, lineHeight: 1.7, color: "#5A2620" }}>
              <li>The test opens in <b>full screen</b>. Stay on the test screen until you finish.</li>
              <li>The <b>first time</b> you leave full screen (for example by pressing <b>Esc</b>) or switch to <b>another tab, window or app</b> (including WhatsApp, calls or notifications you tap), you get <b>one warning</b> and can continue.</li>
              <li>The <b>second time</b>, your test is <b>submitted automatically</b> with the answers given so far.</li>
              <li>Closing or reloading the page <b>submits your test at once</b>, without a warning.</li>
              <li>Only the questions you answered before that are marked. You <b>cannot resume</b> an auto-submitted test.</li>
            </ul>
          </div>

          <Rule icon="🧰" title="Before you start">Use a laptop or desktop if you can. Charge your device, keep a stable internet connection, close other programs and turn on <b>Do Not Disturb</b> so no pop-ups appear. Keep a pen and rough paper ready.</Rule>
          <Rule icon="⏱️" title="Time">The timer starts when you press <b>Start</b>, not while you read this. The timer at the top shows the time left. When it reaches zero, the test is submitted automatically. {mins ? <>You have about <b>{mins} minutes</b>.</> : null}</Rule>
          <Rule icon="🖱️" title="Answering">Click an option to choose it. Click another option to change your answer. Some questions may need more than one option, and the question will say so. Correct answers earn marks. There is <b>no negative marking</b>, so answer every question.</Rule>
          <Rule icon="🧭" title="Moving between questions">Use <b>Next</b> and <b>Previous</b>, or click any number in the <b>question palette</b> to jump to it. Use <b>Flag for review</b> to mark a question you want to check again.</Rule>
          <Rule icon="💾" title="Saving">Your answers are <b>saved automatically</b> as you go. If the internet drops briefly, keep working, and your answers are sent when you are back online.</Rule>
          <Rule icon="🚫" title="Not allowed">Copying, pasting and right-click are switched off. Do not use phones, books, notes, other people or AI tools. Every student gets a <b>different random paper</b>, so copying from others does not help.</Rule>
          <Rule icon="📤" title="Submitting and results">When you finish, click <b>Submit test</b> and confirm. Your score, section-wise result (correct, wrong and skipped) and guidance appear right away under <b>Mock results</b>, where you can also download a PDF or Excel copy.</Rule>
          <Rule icon="🔓" title="Next mocks">Mock 2 opens after you finish Mock 1, and Mock 3 after Mock 2. Each one is harder than the last.</Rule>

          <label style={{ display: "flex", gap: 10, alignItems: "flex-start", margin: "16px 0 8px", padding: 12, background: "#F5F8FD", borderRadius: 12, cursor: "pointer" }}>
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} style={{ width: 20, height: 20, marginTop: 1 }} />
            <span className="small"><b>I have read and understood these instructions.</b> I know I get only one warning if I leave full screen or switch tabs or apps, that the second time my test is submitted automatically, and that closing the page submits it at once.</span>
          </label>
        </div>
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", padding: "12px 26px 22px", flexWrap: "wrap" }}>
          <Link className="btn sec" href="/mock">Not now</Link>
          <button className="btn" disabled={!agree} onClick={onStart} style={{ padding: "12px 22px", fontSize: 15, opacity: agree ? 1 : 0.5 }}>Start test in full screen →</button>
        </div>
      </div>
    </div>
  );
}
