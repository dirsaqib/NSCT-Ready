"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Page, Card, Stat, useApi, Loading, Pill, Table, fmtDateTime } from "@/components/ui";
import { api, fmtTime } from "@/components/api";

type Home = {
  aiMarking: boolean; minutes: number; openId: string | null;
  scenarios: { key: string; title: string; summary: string; attempts: number; best: number | null }[];
  attempts: { id: string; title: string; words: number; submittedAt: string; total: number | null; band: string | null; marker: string | null }[];
};
type Crit = { id: string; name: string; ga: string | null; weight: number; indicators: { id: string; text: string }[] };
type Res = {
  total: number; band: string;
  criteria: { id: string; name: string; ga: string | null; weight: number; level: number; marks: number; feedback: string; technicalError: string | null; indicators: { id: string; text: string; present: boolean; evidence: string }[] }[];
  ga: { key: string; attained: boolean }[];
  flags: { offTopic: boolean; examinerDirected: boolean; copiedSharePct: number };
};
type Att = {
  id: string; scenario: { key: string; title: string; summary: string; intro: string[]; blocks: { h: string; items: string[] }[] };
  task: string[]; words: { min: number; max: number }; text: string; wordCount: number; leftSec: number; submitted: boolean;
  total: number | null; band: string | null; marker: string | null; result: Res | null; tips: string[]; needSelfCheck: boolean; criteria: Crit[]; aiMarking: boolean;
};

const tone = (p: number) => (p >= 65 ? "#0B7A5E" : p >= 50 ? "#8A5A0B" : "#B3372D");
const count = (t: string) => (t.trim().match(/\S+/g) ?? []).length;

/** NSCT 2027 Part B practice: one scenario, 30 minutes, one prompt, marked out of 100 on five criteria. */
export default function PartB() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => { const q = new URLSearchParams(location.search).get("id"); if (q) setId(q); }, []);
  return id ? <Attempt id={id} back={() => { setId(null); history.replaceState(null, "", "/partb"); }} /> : <HomeView open={(x) => { setId(x); history.replaceState(null, "", `/partb?id=${x}`); }} />;
}

function HomeView({ open }: { open: (id: string) => void }) {
  const { data, error } = useApi<Home>("/api/partb");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  if (!data) return <Page title="Part B practice"><Loading error={error} /></Page>;
  const start = async (key: string) => {
    setBusy(key); setErr("");
    try { const r = await api<{ id: string }>("/api/partb", { method: "POST", body: { scenario: key } }); open(r.id); }
    catch (e) { setErr((e as Error).message); setBusy(""); }
  };
  return (
    <Page title="Part B practice" sub="The prompt-writing task of NSCT 2027. One realistic scenario, 30 minutes, one prompt of about 300 to 600 words.">
      <Card title="How Part B works" style={{ marginBottom: 16 }}>
        <div className="grid g2">
          <ul className="small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
            <li>You read one messy, real-world scenario and write <b>one prompt</b> for an AI assistant.</li>
            <li><b>Only your prompt is marked</b>, not any AI answer. The examiners judge how well you frame the problem and direct the work.</li>
            <li>You type in plain text. In the real test there is no internet and no AI tool.</li>
            <li>Length is not rewarded. A short prompt that covers the right points beats a long one that does not.</li>
          </ul>
          <ul className="small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
            <li>100 marks on five criteria: knowledge and abstraction 20, problem identification 25, design and evaluation 25, tools and limitations 20, prompt craft 10.</li>
            <li>Bands: 80 to 100 Distinguished, 65 to 79 Proficient, 50 to 64 Competent, below 50 Not yet competent.</li>
            <li>{data.aiMarking ? "Here your prompt is marked against the same criteria by an AI examiner, with the evidence quoted from your own words." : "Here you check your prompt against the same criteria with a guided checklist."} This is practice feedback, not an official score.</li>
          </ul>
        </div>
      </Card>
      {err && <div className="notice warn" style={{ marginBottom: 12 }}>{err}</div>}
      {data.openId && <div className="notice" style={{ marginBottom: 12 }}>You have a Part B attempt still running. <button className="btn sm" onClick={() => open(data.openId!)}>Continue writing</button></div>}
      <div className="big3" style={{ marginBottom: 16 }}>
        {data.scenarios.map((s) => (
          <div key={s.key} className="card">
            <h3 style={{ marginTop: 0 }}>{s.title}</h3>
            <p className="small muted">{s.summary}</p>
            <div className="row between" style={{ marginTop: 10 }}>
              <span className="small">{s.best == null ? "Not attempted" : <>Best <b style={{ color: tone(s.best) }}>{s.best}/100</b> · {s.attempts} {s.attempts === 1 ? "attempt" : "attempts"}</>}</span>
              <button className="btn" disabled={!!busy || !!data.openId} onClick={() => start(s.key)}>{busy === s.key ? "Starting..." : s.best == null ? `Start (${data.minutes} min)` : "Try again"}</button>
            </div>
          </div>
        ))}
      </div>
      <Card title="Your Part B attempts">
        <Table rows={data.attempts} empty="No attempts yet. Pick a scenario above to start." onRow={(r) => open(r.id)} cols={[
          ["Scenario", (r) => <b>{r.title}</b>],
          ["Date", (r) => <span className="tiny">{fmtDateTime(r.submittedAt)}</span>],
          ["Words", (r) => r.words],
          ["Marks", (r) => r.total == null ? <Pill tone="warn">Check pending</Pill> : <b style={{ color: tone(r.total) }}>{r.total}/100</b>],
          ["Band", (r) => r.band ?? ""],
          ["Marked by", (r) => r.marker === "AI" ? "AI examiner" : r.marker === "SELF" ? "Your own check" : r.marker === "AUTO" ? "Too short to mark" : ""],
        ]} />
      </Card>
    </Page>
  );
}

function ScenarioText({ a }: { a: Att }) {
  return (
    <div>
      {a.scenario.intro.map((p, i) => <p key={i} style={{ marginTop: 0 }}>{p}</p>)}
      {a.scenario.blocks.map((b) => (
        <div key={b.h}><div style={{ fontWeight: 800, margin: "10px 0 4px" }}>{b.h}</div><ul style={{ margin: 0, paddingLeft: 18 }}>{b.items.map((x) => <li key={x} style={{ marginBottom: 3 }}>{x}</li>)}</ul></div>
      ))}
      <div style={{ fontWeight: 800, margin: "14px 0 4px" }}>Your task</div>
      <ul style={{ margin: 0, paddingLeft: 18 }}>{a.task.map((x) => <li key={x} style={{ marginBottom: 3 }}>{x}</li>)}</ul>
    </div>
  );
}

function Attempt({ id, back }: { id: string; back: () => void }) {
  const [a, setA] = useState<Att | null>(null);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [left, setLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [ticks, setTicks] = useState<Record<string, string[]>>({});
  const deadline = useRef(0);
  const textRef = useRef("");
  const saved = useRef("");
  const sent = useRef(false);

  const sync = (sec: number) => { deadline.current = performance.now() + sec * 1000; setLeft(Math.max(0, sec)); };
  useEffect(() => {
    api<Att>(`/api/partb/${id}`).then((d) => { setA(d); setText(d.text); textRef.current = d.text; saved.current = d.text; sync(d.leftSec); }).catch((e) => setError((e as Error).message));
  }, [id]);

  const submit = useCallback(async (body: { text?: string; selfCheck?: Record<string, string[]> }) => {
    setBusy(true); setNote("");
    try { const d = await api<Att>(`/api/partb/${id}`, { method: "POST", body }); setA(d); window.scrollTo(0, 0); }
    catch (e) { setNote((e as Error).message); sent.current = false; }
    setBusy(false);
  }, [id]);

  // Countdown on the server's clock, autosave every 20 seconds, and submit by itself when the time ends.
  const writing = !!a && !a.submitted;
  useEffect(() => {
    if (!writing) return;
    const tick = setInterval(() => {
      const sec = Math.round((deadline.current - performance.now()) / 1000);
      setLeft(Math.max(0, sec));
      if (sec <= 0 && !sent.current) { sent.current = true; submit({ text: textRef.current }); }
    }, 1000);
    const save = setInterval(() => {
      if (textRef.current === saved.current || sent.current) return;
      const t = textRef.current;
      api<{ saved: boolean; leftSec: number }>(`/api/partb/${id}`, { method: "PUT", body: { text: t } }).then((r) => { if (r.saved) { saved.current = t; sync(r.leftSec); } }).catch(() => null);
    }, 20000);
    return () => { clearInterval(tick); clearInterval(save); };
  }, [writing, id, submit]);

  if (!a) return <Page title="Part B practice"><Loading error={error} /></Page>;
  const words = count(text);

  if (!a.submitted) return (
    <Page title={a.scenario.title} sub="Write one prompt for the AI assistant. Only your prompt is marked."
      actions={<div className="row"><span style={{ fontWeight: 800, fontSize: 18, color: left <= 300 ? "#B3372D" : "inherit" }}>⏱ {fmtTime(left)}</span><button className="btn" disabled={busy} onClick={() => { if (words < a.words.min && !confirm(`Your prompt has ${words} words. The expected length is about ${a.words.min} to ${a.words.max} words. Submit now?`)) return; sent.current = true; submit({ text }); }}>{busy ? "Marking..." : "Submit prompt"}</button></div>}>
      {note && <div className="notice warn" style={{ marginBottom: 12 }}>{note}</div>}
      {busy && <div className="notice" style={{ marginBottom: 12 }}>Your prompt is being marked against the five criteria. This can take up to a minute. Please keep this page open.</div>}
      <div className="grid g2" style={{ alignItems: "start" }}>
        <Card title="Scenario"><div className="small" style={{ maxHeight: "68vh", overflowY: "auto", lineHeight: 1.6, paddingRight: 6 }}><ScenarioText a={a} /></div></Card>
        <Card title="Your prompt" right={<span className="small" style={{ fontWeight: 700, color: words >= a.words.min && words <= a.words.max ? "#0B7A5E" : "#6B7A90" }}>{words} words</span>}>
          <textarea value={text} disabled={busy} spellCheck={false} placeholder={"I am a ... graduate. Act as ..."}
            onChange={(e) => { setText(e.target.value); textRef.current = e.target.value; }}
            onPaste={(e) => { e.preventDefault(); setNote("Pasting is switched off, as in the real test. Please type your prompt."); }}
            onDrop={(e) => e.preventDefault()}
            style={{ width: "100%", minHeight: "56vh", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 14, lineHeight: 1.55, padding: 12, borderRadius: 10, border: "1px solid #D5DDEA", resize: "vertical" }} />
          <div className="tiny muted" style={{ marginTop: 6 }}>Plain text, about {a.words.min} to {a.words.max} words. Your work is saved every 20 seconds and is submitted by itself when the time ends.</div>
        </Card>
      </div>
    </Page>
  );

  if (a.needSelfCheck || !a.result) return (
    <Page title="Check your prompt against the rubric" sub="Tick only the points that your own words clearly ask for or state. Be honest: a point copied from the scenario without turning it into a request does not count."
      actions={<button className="btn sec" onClick={back}>← Part B home</button>}>
      {note && <div className="notice warn" style={{ marginBottom: 12 }}>{note}</div>}
      <div className="grid g2" style={{ alignItems: "start" }}>
        <Card title="Your prompt"><pre className="small" style={{ whiteSpace: "pre-wrap", margin: 0, maxHeight: "70vh", overflowY: "auto", fontFamily: "inherit", lineHeight: 1.6 }}>{a.text || "(empty)"}</pre></Card>
        <div>
          {a.criteria.map((c) => (
            <Card key={c.id} title={`${c.id}. ${c.name} (${c.weight} marks)`} style={{ marginBottom: 12 }}>
              {c.indicators.map((i) => {
                const on = (ticks[c.id] ?? []).includes(i.id);
                return <label key={i.id} className="small" style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "5px 0", cursor: "pointer" }}>
                  <input type="checkbox" checked={on} onChange={() => setTicks((t) => ({ ...t, [c.id]: on ? (t[c.id] ?? []).filter((k) => k !== i.id) : [...(t[c.id] ?? []), i.id] }))} style={{ marginTop: 3 }} />
                  <span>{i.text}</span>
                </label>;
              })}
            </Card>
          ))}
          <button className="btn" disabled={busy} onClick={() => submit({ selfCheck: Object.fromEntries(a.criteria.map((c) => [c.id, ticks[c.id] ?? []])) })}>{busy ? "Working..." : "See my result"}</button>
        </div>
      </div>
    </Page>
  );

  const r = a.result;
  return (
    <Page title="Part B result" sub={`${a.scenario.title} · ${a.wordCount} words`}
      actions={<button className="btn sec" onClick={back}>← Part B home</button>}>
      <div className="grid g4" style={{ marginBottom: 16 }}>
        <Stat k="Marks" v={<span style={{ color: tone(r.total) }}>{r.total}/100</span>} />
        <Stat k="Band" v={<span style={{ fontSize: 20, color: tone(r.total) }}>{r.band}</span>} />
        <Stat k="Words" v={a.wordCount} d={`Expected about ${a.words.min} to ${a.words.max}`} />
        <Stat k="Marked by" v={<span style={{ fontSize: 18 }}>{a.marker === "AI" ? "AI examiner" : a.marker === "SELF" ? "Your own check" : "Automatic"}</span>} d="Practice feedback, not an official score" />
      </div>
      {r.flags.offTopic && <div className="notice warn" style={{ marginBottom: 12 }}>This prompt was too short or not about the scenario, so it could not be marked. Write a full prompt of about {a.words.min} to {a.words.max} words.</div>}
      {r.flags.copiedSharePct > 50 && <div className="notice warn" style={{ marginBottom: 12 }}>About {r.flags.copiedSharePct}% of your text is copied from the scenario. Refer to the scenario instead of copying it. Copied text earns no marks.</div>}
      {r.flags.examinerDirected && <div className="notice warn" style={{ marginBottom: 12 }}>Part of your text speaks to the examiner or the marking system. In the real test such a script is flagged for human review.</div>}
      <Card title="Graduate attributes" style={{ marginBottom: 16 }}>
        <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
          {r.ga.map((g) => <span key={g.key} style={{ padding: "6px 12px", borderRadius: 99, fontWeight: 700, fontSize: 13, background: g.attained ? "#E3F6EF" : "#FDECEA", color: g.attained ? "#0B7A5E" : "#B3372D" }}>{g.key} {g.attained ? "attained" : "not yet attained"}</span>)}
        </div>
        <p className="tiny muted" style={{ marginBottom: 0 }}>An attribute counts as attained when its criterion is at level 2 or above. A student can pass overall and still miss one attribute.</p>
      </Card>
      {r.criteria.map((c) => (
        <Card key={c.id} title={`${c.id}. ${c.name}${c.ga ? ` (${c.ga})` : ""}`} right={<b style={{ color: tone((100 * c.level) / 4) }}>Level {c.level} of 4 · {c.marks}/{c.weight}</b>} style={{ marginBottom: 12 }}>
          <div style={{ height: 8, background: "#EDF1F7", borderRadius: 99, marginBottom: 10 }}><div style={{ width: `${(100 * c.level) / 4}%`, height: "100%", borderRadius: 99, background: tone((100 * c.level) / 4) }} /></div>
          {c.indicators.map((i) => (
            <div key={i.id} className="small" style={{ display: "flex", gap: 8, padding: "4px 0", borderTop: "1px solid #EDF1F7" }}>
              <span style={{ fontWeight: 800, color: i.present ? "#0B7A5E" : "#B3372D", flex: "0 0 18px" }}>{i.present ? "✓" : "✗"}</span>
              <span><span style={{ color: i.present ? "inherit" : "#6B7A90" }}>{i.text}</span>{i.present && i.evidence && <span className="tiny muted" style={{ display: "block" }}>Your words: “{i.evidence}”</span>}</span>
            </div>
          ))}
          {c.technicalError && <div className="notice warn" style={{ marginTop: 8 }}>Technical error: {c.technicalError} A clear error limits this criterion to level 3.</div>}
          <div className="small" style={{ marginTop: 8 }}><b>Next step:</b> {c.feedback}</div>
        </Card>
      ))}
      <div className="grid g2" style={{ alignItems: "start" }}>
        <Card title="A strong prompt usually"><ol className="small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>{a.tips.map((t) => <li key={t}>{t}</li>)}</ol></Card>
        <Card title="Your prompt"><pre className="small" style={{ whiteSpace: "pre-wrap", margin: 0, maxHeight: 360, overflowY: "auto", fontFamily: "inherit", lineHeight: 1.6 }}>{a.text}</pre></Card>
      </div>
    </Page>
  );
}
