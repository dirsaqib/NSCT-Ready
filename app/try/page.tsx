"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

type Q = { id: string; subject: string; course: string; text: string; code: string | null; options: string[] };
type Item = { id: string; course: string; correctIndex: number; yours: number | null; right: boolean; explanation: string };
type Result = { score: number; total: number; items: Item[] };
const SECONDS = 600;

const verdict = (p: number) => p >= 75 ? ["Excellent start", "You are already close to test ready. Mock 1, 2 and 3 will show the few courses that still need work."] : p >= 60 ? ["Good start", "You are on the right track. A few courses need more practice, and the full report will name them."] : p >= 40 ? ["Needs practice", "Some core courses are weak. The study plan and topic practice will help you improve step by step."] : ["Start early", "The test is on 23 and 24 January 2027. A daily plan can still bring a big change. Begin with the weak courses."];

/** Shows `inline code` marks from the question bank as code. */
const Md = ({ t }: { t: string }) => <>{t.split("`").map((x, k) => (k % 2 ? <code key={k} className="gt-ic">{x}</code> : x))}</>;

/** Public guest trial. No login, nothing is saved. */
export default function Try() {
  const [qs, setQs] = useState<Q[] | null>(null);
  const [err, setErr] = useState("");
  const [step, setStep] = useState<"intro" | "run" | "done">("intro");
  const [i, setI] = useState(0);
  const [ans, setAns] = useState<Record<string, number | null>>({});
  const [left, setLeft] = useState(SECONDS);
  const [res, setRes] = useState<Result | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const sent = useRef(false);

  const load = async () => {
    setErr(""); setQs(null);
    try { const r = await fetch("/api/guest/trial", { cache: "no-store" }); const j = await r.json(); if (!r.ok || !j.questions?.length) throw new Error(); setQs(j.questions); } catch { setErr("The trial could not load. Please try again."); }
  };
  useEffect(() => { load(); }, []);

  const finish = async (a: Record<string, number | null>) => {
    if (sent.current || !qs) return; sent.current = true;
    const body: Record<string, number | null> = {}; qs.forEach((q) => (body[q.id] = a[q.id] ?? null));
    try { const r = await fetch("/api/guest/trial", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers: body }) }); const j = await r.json(); if (!r.ok) throw new Error(); setRes(j); setStep("done"); window.scrollTo({ top: 0 }); }
    catch { sent.current = false; setErr("Could not check your answers. Please press Finish again."); }
  };
  useEffect(() => {
    if (step !== "run") return;
    const t = setInterval(() => setLeft((s) => { if (s <= 1) { clearInterval(t); finish(ans); return 0; } return s - 1; }), 1000);
    return () => clearInterval(t);
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  const q = qs?.[i];
  const answered = useMemo(() => Object.values(ans).filter((v) => v != null).length, [ans]);
  const pct = res ? Math.round((100 * res.score) / res.total) : 0;
  const mm = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  const [vt, vd] = verdict(pct);
  const byCourse = res?.items ?? [];

  return (
    <div className="gt">
      <style>{CSS}</style>
      <header className="gt-top"><Link href="/" className="gt-brand"><img src="/tayari-icon.png" alt="" width="34" height="34" /><b>Tayari<em>Hub</em></b></Link><Link href="/signup" className="gt-reg">Register free</Link></header>

      {step === "intro" && (
        <main className="gt-hero">
          <span className="gt-tag">NO LOGIN NEEDED</span>
          <h1>Try a mini NSCT test<br /><em>in 10 minutes</em></h1>
          <p>10 questions, one from each Computing Core course. See how the real test feels and where you stand today. Nothing is saved and it is completely free.</p>
          <div className="gt-facts"><div><b>10</b><span>questions</span></div><div><b>10 min</b><span>timer</span></div><div><b>0</b><span>login or cost</span></div></div>
          {err && <div className="gt-err">{err} <button onClick={load}>Retry</button></div>}
          <button className="gt-go" disabled={!qs} onClick={() => { setStep("run"); setI(0); setLeft(SECONDS); }}>{qs ? "Start the trial" : err ? "Not ready" : "Preparing questions..."} <span>→</span></button>
          <small>Part of the NSCT 2027 practice platform. NSCT 2027 is on 23 and 24 January 2027.</small>
        </main>
      )}

      {step === "run" && q && qs && (
        <main className="gt-run">
          <div className="gt-bar"><span>Question {i + 1} of {qs.length}</span><span className={left < 60 ? "gt-time low" : "gt-time"}>⏱ {mm}</span></div>
          <div className="gt-prog"><i style={{ width: `${((i + 1) / qs.length) * 100}%` }} /></div>
          <div className="gt-card">
            <span className="gt-course">{q.course}</span>
            <h2><Md t={q.text} /></h2>
            {q.code && <pre>{q.code}</pre>}
            <div className="gt-opts">
              {q.options.map((o, k) => (
                <button key={k} className={ans[q.id] === k ? "gt-opt on" : "gt-opt"} onClick={() => setAns({ ...ans, [q.id]: ans[q.id] === k ? null : k })}><span>{String.fromCharCode(65 + k)}</span><Md t={o} /></button>
              ))}
            </div>
          </div>
          <div className="gt-dots">{qs.map((x, k) => <button key={x.id} aria-label={`Question ${k + 1}`} className={(k === i ? "cur " : "") + (ans[x.id] != null ? "ok" : "")} onClick={() => setI(k)}>{k + 1}</button>)}</div>
          {err && <div className="gt-err">{err}</div>}
          <div className="gt-nav">
            <button className="gt-sec" disabled={i === 0} onClick={() => setI(i - 1)}>Back</button>
            {i < qs.length - 1 ? <button className="gt-go sm" onClick={() => setI(i + 1)}>Next →</button>
              : <button className="gt-go sm" onClick={() => { if (answered < qs.length && !window.confirm(`You answered ${answered} of ${qs.length}. Finish anyway?`)) return; finish(ans); }}>Finish</button>}
          </div>
        </main>
      )}

      {step === "done" && res && (
        <main className="gt-res">
          <div className="gt-score">
            <svg viewBox="0 0 120 120" width="150" height="150"><circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="10" /><circle cx="60" cy="60" r="52" fill="none" stroke="#FFC845" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(pct / 100) * 326.7} 326.7`} transform="rotate(-90 60 60)" /><text x="60" y="58" textAnchor="middle" fill="#fff" fontSize="30" fontWeight="800">{res.score}/{res.total}</text><text x="60" y="78" textAnchor="middle" fill="rgba(255,255,255,.75)" fontSize="12">{pct}%</text></svg>
            <div><h1>{vt}</h1><p>{vd}</p></div>
          </div>
          <div className="gt-cta">
            <div><b>Want your full report?</b><span>Register free to take Mock 1, 2 and 3, see your weak courses and topics, get a study plan and see your position among all students.</span></div>
            <Link href="/signup" className="gt-go">Register free →</Link>
          </div>
          <h3>Your answers by course</h3>
          <div className="gt-list">
            {byCourse.map((it) => (
              <div key={it.id} className={"gt-row " + (it.right ? "r" : it.yours == null ? "s" : "w")}>
                <button onClick={() => setOpen(open === it.id ? null : it.id)}>
                  <span className="mk">{it.right ? "✓" : it.yours == null ? "–" : "✗"}</span><b>{it.course}</b><em>{it.right ? "Correct" : it.yours == null ? "Skipped" : "Wrong"}</em><i>{open === it.id ? "−" : "+"}</i>
                </button>
                {open === it.id && (() => { const qq = qs?.find((x) => x.id === it.id); return <div className="gt-ex"><p className="qt"><Md t={qq?.text ?? ""} /></p>{qq && <p>Correct answer: <b>{String.fromCharCode(65 + it.correctIndex)}. <Md t={qq.options[it.correctIndex]} /></b></p>}{!it.right && it.yours != null && qq && <p>Your answer: {String.fromCharCode(65 + it.yours)}. <Md t={qq.options[it.yours]} /></p>}<p className="ex"><Md t={it.explanation} /></p></div>; })()}
              </div>
            ))}
          </div>
          <div className="gt-again"><button className="gt-sec" onClick={() => { sent.current = false; setAns({}); setRes(null); setOpen(null); setStep("intro"); load(); }}>Try another set</button><Link href="/tools" className="gt-sec">Open practice tools</Link></div>
          <small className="gt-note">This is a practice trial and not an official NSCT result. Nothing from this trial is saved.</small>
        </main>
      )}
    </div>
  );
}

const CSS = `
.gt{min-height:100vh;background:radial-gradient(1200px 600px at 80% -10%,#14806a 0,transparent 60%),linear-gradient(180deg,#073b2e,#0b5a45 55%,#0f6e55);color:#fff;font-family:inherit}
.gt a{color:inherit;text-decoration:none}.gt-top{display:flex;justify-content:space-between;align-items:center;padding:16px 22px;max-width:980px;margin:0 auto}
.gt-brand{display:flex;gap:10px;align-items:center;font-size:20px}.gt-brand em{font-style:normal;color:#FFC845}
.gt-reg{border:1px solid rgba(255,255,255,.4);padding:8px 16px;border-radius:999px;font-weight:600;font-size:14px}
.gt-hero{max-width:720px;margin:0 auto;padding:36px 22px 60px;text-align:center}
.gt-tag{display:inline-block;background:rgba(255,200,69,.15);color:#FFC845;border:1px solid rgba(255,200,69,.4);padding:5px 12px;border-radius:999px;font-size:12px;font-weight:700;letter-spacing:.08em}
.gt-hero h1{font-size:clamp(32px,6vw,52px);line-height:1.1;margin:18px 0 14px;font-weight:800}.gt-hero h1 em{font-style:normal;color:#FFC845}
.gt-hero p{font-size:17px;opacity:.88;line-height:1.55;max-width:560px;margin:0 auto 22px}
.gt-facts{display:flex;gap:12px;justify-content:center;margin:0 0 26px;flex-wrap:wrap}.gt-facts div{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);border-radius:14px;padding:12px 20px;min-width:110px}
.gt-facts b{display:block;font-size:24px}.gt-facts span{font-size:12px;opacity:.75}
.gt-go{display:inline-flex;gap:8px;align-items:center;background:linear-gradient(180deg,#FFC845,#F5A623);color:#1E1A05;border:0;padding:14px 26px;border-radius:12px;font-weight:800;font-size:16px;cursor:pointer;box-shadow:0 8px 22px rgba(0,0,0,.25)}
.gt-go:disabled{opacity:.6;cursor:wait}.gt-go.sm{padding:11px 20px;font-size:15px}.gt-hero small{display:block;margin-top:18px;opacity:.65;font-size:12.5px}
.gt-sec{background:rgba(255,255,255,.1);color:#fff;border:1px solid rgba(255,255,255,.25);padding:11px 18px;border-radius:10px;font-weight:600;cursor:pointer;font-size:14.5px}.gt-sec:disabled{opacity:.4;cursor:default}
.gt-err{background:#fde8e6;color:#8a1f16;border-radius:10px;padding:10px 14px;margin:10px 0;font-size:14px}.gt-err button{margin-left:8px;font-weight:700;cursor:pointer}
.gt-run,.gt-res{max-width:760px;margin:0 auto;padding:6px 18px 60px}
.gt-bar{display:flex;justify-content:space-between;font-size:14px;opacity:.9;margin-bottom:8px}.gt-time{font-weight:800;background:rgba(255,255,255,.12);padding:3px 12px;border-radius:999px}.gt-time.low{background:#c2453a}
.gt-prog{height:6px;background:rgba(255,255,255,.18);border-radius:9px;overflow:hidden;margin-bottom:16px}.gt-prog i{display:block;height:100%;background:#FFC845;transition:width .25s}
.gt-card{background:#fff;color:#13201A;border-radius:18px;padding:22px;box-shadow:0 18px 40px rgba(0,0,0,.28)}
.gt-course{display:inline-block;background:#E6F4EE;color:#0B6E4F;font-weight:700;font-size:12px;padding:4px 10px;border-radius:999px}
.gt-card h2{font-size:19px;line-height:1.45;margin:12px 0;font-weight:700}.gt-card pre{background:#0f1f1a;color:#d7f5e8;padding:14px;border-radius:10px;overflow:auto;font-size:13.5px;line-height:1.5;margin:0 0 12px}
.gt-ic{font-family:ui-monospace,Menlo,Consolas,monospace;background:rgba(11,110,79,.1);padding:1px 6px;border-radius:5px;font-size:.92em}.gt-opts{display:grid;gap:10px}.gt-opt{display:flex;gap:12px;align-items:center;text-align:left;background:#F4F7F5;border:2px solid #E1E8E4;border-radius:12px;padding:12px 14px;font-size:15.5px;cursor:pointer;color:#13201A;transition:.15s}
.gt-opt span{flex:none;width:28px;height:28px;border-radius:50%;background:#fff;border:2px solid #C9D5CF;display:grid;place-items:center;font-weight:700;font-size:13px}
.gt-opt:hover{border-color:#0B6E4F}.gt-opt.on{background:#E6F4EE;border-color:#0B6E4F}.gt-opt.on span{background:#0B6E4F;color:#fff;border-color:#0B6E4F}
.gt-dots{display:flex;gap:7px;flex-wrap:wrap;justify-content:center;margin:16px 0}.gt-dots button{width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,255,255,.35);background:transparent;color:#fff;font-weight:600;cursor:pointer}
.gt-dots .ok{background:rgba(255,200,69,.25);border-color:#FFC845}.gt-dots .cur{background:#FFC845;color:#1E1A05;border-color:#FFC845}
.gt-nav{display:flex;justify-content:space-between}
.gt-score{display:flex;gap:22px;align-items:center;justify-content:center;flex-wrap:wrap;padding:20px 0}.gt-score h1{font-size:34px;margin:0 0 6px}.gt-score p{margin:0;max-width:430px;opacity:.88;line-height:1.5}
.gt-cta{display:flex;justify-content:space-between;gap:16px;align-items:center;flex-wrap:wrap;background:rgba(255,255,255,.1);border:1px solid rgba(255,200,69,.45);border-radius:16px;padding:18px 20px;margin:8px 0 22px}
.gt-cta b{display:block;font-size:18px;margin-bottom:4px}.gt-cta span{font-size:14px;opacity:.85;line-height:1.45;display:block;max-width:440px}
.gt-res h3{margin:0 0 10px;font-size:17px}.gt-list{display:grid;gap:8px}
.gt-row{background:#fff;color:#13201A;border-radius:12px;overflow:hidden;border-left:6px solid #9aa8a1}.gt-row.r{border-left-color:#0B7A5E}.gt-row.w{border-left-color:#C2453A}
.gt-row>button{width:100%;display:flex;gap:10px;align-items:center;background:none;border:0;padding:12px 14px;cursor:pointer;text-align:left;font-size:15px;color:inherit}.gt-row b{flex:1}.gt-row em{font-style:normal;font-size:13px;color:#5E6B64}.gt-row i{font-style:normal;font-weight:800;width:18px;text-align:center}
.gt-row .mk{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;color:#fff;background:#9aa8a1;font-weight:800;font-size:13px}.gt-row.r .mk{background:#0B7A5E}.gt-row.w .mk{background:#C2453A}
.gt-ex{padding:0 16px 14px;font-size:14.5px;line-height:1.55}.gt-ex .qt{font-weight:600}.gt-ex .ex{background:#F4F7F5;border-radius:10px;padding:10px 12px}
.gt-again{display:flex;gap:10px;justify-content:center;margin:24px 0 8px;flex-wrap:wrap}.gt-note{display:block;text-align:center;opacity:.65;font-size:12.5px}
@media(max-width:560px){.gt-card{padding:16px}.gt-card h2{font-size:17px}}
`;
