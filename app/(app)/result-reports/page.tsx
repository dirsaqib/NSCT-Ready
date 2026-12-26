"use client";
import { useMemo, useState } from "react";
import { downloadGroupChartPng } from "@/components/groupChartPng";
import { Page, Card, Stat, useApi, Loading, Table, Tabs, download } from "@/components/ui";
import { useEffect } from "react";
import { sectionOf, ALL_SUBJECTS, SUBJECTS } from "@/lib/syllabus";

type Bands = { Ready: number; "Almost ready": number; "Needs work": number; "Not started": number };
type Sec = { key: string; name: string; short: string; weight: number; pct: number | null; questions: number };
type Group = { name: string; registered: number; appeared: number; appearedPct: number; sharePct: number; avgBest: number | null; avgPercentile: number | null; readyPct: number; bands: Bands };
type Stu = { userId: string; fullName: string; rollNumber: string; program: string; semester: string; section: string | null; department: string; campus: string; university: string; mocksTaken: number; m1?: number | null; m2?: number | null; m3?: number | null; change?: number | null; sections?: Record<string, number>; best: number | null; percentile: number | null; band: keyof Bands; weak: string[] };
type Data = {
  viewerOnly?: boolean;
  overall: { registered: number; tookMock: number; tookPct: number; avgBest: number | null; avgPercentile: number | null; nationalTakers: number; nationalAvg: number | null; bands: Bands; sections: Sec[]; attempts: number };
  deptGroups: Group[]; programs: Group[]; campuses: Group[]; universities: Group[]; students: Stu[];
  filters: { programs?: { id: string; name: string }[]; departments: { id: string; name: string }[]; campuses: { id: string; name: string }[]; universities: { id: string; name: string }[] }; isAdmin: boolean; scoped: boolean;
};
type TabKey = "class" | "overview" | "subjects" | "attributes" | "students" | "dept" | "programs" | "campus" | "uni";

const BLUE = "#1D55CC", GREEN = "#13A47F", RED = "#D9534F", GREY = "#9AA5B8";
const TIER: [string, string, string][] = [["Weakest", RED, "lowest three subjects"], ["Average", BLUE, "middle subjects"], ["Strongest", GREEN, "highest three subjects"]];

/** A horizontal bar with its value printed at the end. Hover shows the full detail. */
function Bar({ v, max, color, label, title }: { v: number; max: number; color: string; label: string; title: string }) {
  return (
    <div title={title} style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
      <div style={{ flex: 1, height: 18, background: "#EEF1F6", borderRadius: 4, overflow: "hidden" }}>
        <div style={{ width: `${max ? Math.max(1.5, (100 * v) / max) : 0}%`, height: "100%", background: color, borderRadius: "0 4px 4px 0", transition: "width .6s ease" }} />
      </div>
      <b style={{ fontSize: 13, minWidth: 64, color: "var(--ink)" }}>{label}</b>
    </div>
  );
}

/** Participation and performance for any grouping, as two aligned bars on one row (two scales, never one dual axis). */
const BAND_COLORS: Record<keyof Bands, string> = { Ready: GREEN, "Almost ready": "#F2B84B", "Needs work": RED, "Not started": "#C9D1DE" };

/** Stacked bar of how all registered students split across the four readiness bands. */
function Mix({ b, name }: { b: Bands; name: string }) {
  const keys = Object.keys(BAND_COLORS) as (keyof Bands)[];
  const tot = keys.reduce((a, k) => a + b[k], 0) || 1;
  return (
    <div title={`${name}: ${keys.map((k) => `${k} ${b[k]}`).join(", ")}`} style={{ display: "flex", height: 18, borderRadius: 4, overflow: "hidden", background: "#EEF1F6" }}>
      {keys.map((k) => b[k] > 0 && <div key={k} style={{ width: `${(100 * b[k]) / tot}%`, background: BAND_COLORS[k], borderRight: "2px solid #fff" }} />)}
    </div>
  );
}

function BandLegend() {
  return <span style={{ display: "inline-flex", gap: 12, flexWrap: "wrap" }}>{(Object.keys(BAND_COLORS) as (keyof Bands)[]).map((k) => <span key={k}><i style={{ display: "inline-block", width: 10, height: 10, background: BAND_COLORS[k], borderRadius: 2, marginRight: 5 }} />{k}</span>)}</span>;
}

function GroupChart({ rows, noun, total }: { rows: Group[]; noun: string; total: number }) {
  const maxN = Math.max(1, ...rows.map((r) => r.appeared));
  if (!rows.length) return <div className="empty">No data yet.</div>;
  const cols = "minmax(110px,190px) 1fr 1fr 1.3fr";
  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: cols, gap: "6px 18px", alignItems: "center", fontSize: 12, color: "var(--muted)", fontWeight: 600, marginBottom: 6 }}>
        <span>{noun}</span><span><i style={{ display: "inline-block", width: 10, height: 10, background: BLUE, borderRadius: 2, marginRight: 6 }} />Students who appeared</span><span><i style={{ display: "inline-block", width: 10, height: 10, background: GREEN, borderRadius: 2, marginRight: 6 }} />Average national percentile</span><span>Readiness of registered students</span>
      </div>
      {rows.map((r) => (
        <div key={r.name} style={{ display: "grid", gridTemplateColumns: cols, gap: "6px 18px", alignItems: "center", padding: "7px 0", borderTop: "1px solid var(--line)", opacity: r.appeared < MIN_N ? 0.55 : 1 }}>
          <div style={{ fontWeight: 600, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis" }} title={r.name}>{r.name}<div style={{ fontSize: 11, color: "var(--muted)", fontWeight: 400 }}>{r.registered} registered · avg best {r.avgBest ?? "-"}%{r.appeared < MIN_N ? " · small group" : ""}</div></div>
          <Bar v={r.appeared} max={maxN} color={BLUE} label={`${r.appeared} (${total ? Math.round((100 * r.appeared) / total) : 0}%)`} title={`${r.name}: ${r.appeared} of ${r.registered} registered students appeared (${r.appearedPct}%). Share of all who appeared: ${r.sharePct}%.`} />
          {r.avgPercentile == null ? <span style={{ color: "var(--muted)", fontSize: 13 }}>No mock yet</span> : <Bar v={r.avgPercentile} max={100} color={GREEN} label={`${r.avgPercentile}`} title={`${r.name}: average national percentile ${r.avgPercentile}, average best score ${r.avgBest ?? "-"}%.`} />}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}><div style={{ flex: 1 }}><Mix b={r.bands} name={r.name} /></div><b style={{ fontSize: 13, minWidth: 64 }}>{r.readyPct}% ready</b></div>
        </div>
      ))}
      <div className="tiny" style={{ marginTop: 10, color: "var(--muted)" }}><BandLegend /> <span style={{ marginLeft: 10 }}>Ready means best mock score of 70% or more.</span></div>
    </div>
  );
}

/** Histogram of each student's best mock score, in ten-point bands. */
function ScoreSpread({ students }: { students: Stu[] }) {
  const done = students.filter((x) => x.best != null);
  if (!done.length) return null;
  const bins = Array.from({ length: 10 }, (_, i) => done.filter((x) => Math.min(9, Math.floor(x.best! / 10)) === i).length);
  const mx = Math.max(1, ...bins);
  const color = (i: number) => (i >= 7 ? GREEN : i >= 5 ? "#F2B84B" : i >= 3 ? "#E98B3C" : RED);
  return (
    <Card title="How the best mock scores are spread" style={{ marginTop: 14 }} right={<span className="tiny muted">{done.length} students who appeared</span>}>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 150, padding: "0 4px" }}>
        {bins.map((n, i) => (
          <div key={i} title={`${i * 10}% to ${i === 9 ? 100 : i * 10 + 9}%: ${n} students (${Math.round((100 * n) / done.length)}%)`} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%" }}>
            <b style={{ fontSize: 12 }}>{n}</b>
            <div style={{ width: "100%", height: `${(100 * n) / mx}%`, minHeight: n ? 3 : 0, background: color(i), borderRadius: "4px 4px 0 0" }} />
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, padding: "4px 4px 0", fontSize: 11, color: "var(--muted)" }}>{bins.map((_, i) => <span key={i} style={{ flex: 1, textAlign: "center" }}>{i * 10}{i === 9 ? "-100" : `-${i * 10 + 9}`}</span>)}</div>
      <p className="tiny muted" style={{ marginBottom: 0 }}>Best mock score in percent. Students at 70 and above are counted ready for NSCT.</p>
    </Card>
  );
}


const MIN_N = 20;
const REAL = { mean: 46.28, pass: 38.6 }; // NSCT 2026 national result published by HEC (different test and population, for orientation only)
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const r1 = (v: number | null) => (v == null ? "-" : String(Math.round(v * 10) / 10));

function Note({ children }: { children: React.ReactNode }) { return <p className="tiny muted" style={{ margin: "10px 0 0" }}>{children}</p>; }

/** Do the parts add up to the total? Shown under group charts so a wrong report is caught, not published. */
function SumCheck({ rows, total }: { rows: Group[]; total: number }) {
  const sum = rows.reduce((a, r) => a + r.registered, 0);
  return sum === total
    ? <p className="tiny" style={{ color: "#0B7A5E", margin: "6px 0 0" }}>Check passed: the {rows.length} groups add up to all {total.toLocaleString()} registered students.</p>
    : <p className="tiny" style={{ color: "#B3372D", margin: "6px 0 0" }}>Check failed: the groups add up to {sum.toLocaleString()} but {total.toLocaleString()} students are registered. Tell the admin.</p>;
}

function Overview({ o, students }: { o: Data["overall"] & { funnel?: { step: string; n: number }[]; mockAvg?: { n: number; avg: number | null; attempts: number }[] }; students: Stu[] }) {
  const took = students.filter((x) => x.best != null);
  const scores = took.map((x) => x.best!);
  const sorted = [...scores].sort((a, b) => a - b);
  const med = sorted.length ? (sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2) : null;
  const mu = mean(scores);
  const sd = mu == null || scores.length < 2 ? null : Math.sqrt(scores.reduce((a, v) => a + (v - mu) ** 2, 0) / (scores.length - 1));
  const passPct = scores.length ? (100 * scores.filter((v) => v >= 50).length) / scores.length : null;
  const readyPct = scores.length ? (100 * scores.filter((v) => v >= 70).length) / scores.length : null;
  const bins = Array.from({ length: 10 }, (_, i) => scores.filter((v) => Math.min(9, Math.floor(v / 10)) === i).length);
  const mx = Math.max(1, ...bins);

  const funnel = o.funnel ?? [];
  const f0 = funnel[0]?.n || 1;

  // Section I (ten core courses, 75% of Part A) and Section II (domain courses, 25% of Part A), from each student's own course results.
  const coreKeys = new Set(ALL_SUBJECTS.filter((x) => x.section === 1).map((x) => x.key as string));
  const perStudent = took.map((x) => {
    const sec = x.sections ?? {};
    const c = Object.entries(sec).filter(([k]) => coreKeys.has(k)).map(([, v]) => v);
    const d = Object.entries(sec).filter(([k]) => sectionOf(k) === 2).map(([, v]) => v);
    return { s1: mean(c), s2: mean(d) };
  });
  const s1 = mean(perStudent.map((x) => x.s1).filter((v): v is number => v != null));
  const s2list = perStudent.map((x) => x.s2).filter((v): v is number => v != null);
  const s2 = mean(s2list);
  const partA = s1 != null && s2 != null ? 0.75 * s1 + 0.25 * s2 : null;
  const domainRows = ALL_SUBJECTS.filter((x) => x.section === 2).map((x) => {
    const v = took.map((t) => t.sections?.[x.key]).filter((q): q is number => q != null);
    return { key: x.key, name: x.name, n: v.length, avg: mean(v) };
  }).filter((x) => x.n > 0).sort((a, b) => (a.avg ?? 0) - (b.avg ?? 0));

  const both = students.filter((x) => x.change != null);
  const improved = both.filter((x) => x.change! > 0).length;
  const delta = mean(both.map((x) => x.change!));
  const mocks = (o.mockAvg ?? []);

  if (!took.length) return <Card title="Overview" style={{ marginTop: 14 }}><div className="empty">No mock results yet.</div></Card>;
  return (
    <>
      <div className="grid g2" style={{ marginTop: 14, alignItems: "start" }}>
        <Card title="From registration to readiness">
          {funnel.map((f, i) => (
            <div key={f.step} style={{ display: "grid", gridTemplateColumns: "110px 1fr", gap: 12, alignItems: "center", margin: "8px 0" }}>
              <div style={{ fontSize: 13, textAlign: "right" }}>{f.step}</div>
              <Bar v={f.n} max={f0} color={BLUE} label={`${f.n} (${Math.round((100 * f.n) / f0)}%)`} title={`${f.step}: ${f.n} students, ${Math.round((100 * f.n) / f0)}% of registered${i ? `. ${funnel[i - 1].n ? Math.round((100 * (funnel[i - 1].n - f.n)) / funnel[i - 1].n) : 0}% fewer than the step before.` : "."}`} />
            </div>
          ))}
          <div style={{ display: "grid", gridTemplateColumns: "110px 1fr", gap: 12, alignItems: "center", margin: "8px 0" }}>
            <div style={{ fontSize: 13, textAlign: "right" }}>Ready (70%+)</div>
            <Bar v={o.bands.Ready} max={f0} color={GREEN} label={`${o.bands.Ready} (${Math.round((100 * o.bands.Ready) / f0)}%)`} title="Students whose best mock score is 70% or more." />
          </div>
          <Note>Each bar is a share of all {o.registered.toLocaleString()} registered students. A student counts at a step only after submitting that mock.</Note>
        </Card>
        <Card title="Mock by mock progress">
          {mocks.map((m) => (
            <div key={m.n} style={{ display: "grid", gridTemplateColumns: "110px 1fr", gap: 12, alignItems: "center", margin: "8px 0" }}>
              <div style={{ fontSize: 13, textAlign: "right" }}>Mock {m.n}<div className="tiny muted">{m.attempts} tests</div></div>
              {m.avg == null ? <span className="muted small">No tests yet</span> : <Bar v={m.avg} max={100} color={m.attempts < MIN_N ? GREY : BLUE} label={`${Math.round(m.avg)}%`} title={`Average score of ${m.attempts} Mock ${m.n} tests.`} />}
            </div>
          ))}
          <div style={{ borderTop: "1px solid var(--line)", marginTop: 12, paddingTop: 10, fontSize: 13 }}>
            {both.length < MIN_N ? <span className="muted">Only {both.length} students took more than one mock, too few to say if scores improve.</span>
              : <>Among <b>{both.length}</b> students who took more than one mock, <b>{Math.round((100 * improved) / both.length)}%</b> improved. Average change from first to latest mock: <b>{(delta ?? 0) >= 0 ? "+" : ""}{r1(delta)} points</b>.</>}
          </div>
          <Note>Averages compare different groups of students, so a lower Mock 3 can simply mean different students. Grey bars have fewer than {MIN_N} tests.</Note>
        </Card>
      </div>

      <Card title="Where best mock scores fall" style={{ marginTop: 14 }} right={<span className="tiny muted">{took.length} students who appeared</span>}>
        <div style={{ position: "relative", height: 170, display: "grid", gridTemplateColumns: "repeat(10, 1fr)", alignItems: "end" }}>
          {bins.map((n, i) => (
            <div key={i} title={`${i * 10} to ${i === 9 ? 100 : i * 10 + 9}%: ${n} students (${Math.round((100 * n) / took.length)}%)`} style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center", padding: "0 4px" }}>
              <b style={{ fontSize: 12 }}>{n}</b>
              <div style={{ width: "100%", height: `${(100 * n) / mx}%`, minHeight: n ? 3 : 0, background: i >= 7 ? GREEN : i >= 5 ? "#F2B84B" : RED, borderRadius: "4px 4px 0 0" }} />
            </div>
          ))}
          {[[5, "Pass line 50"], [7, "Ready line 70"]].map(([i, t]) => (
            <div key={String(i)} style={{ position: "absolute", left: `${(i as number) * 10}%`, top: 0, bottom: 0, borderLeft: "2px dashed #14213D" }}><span style={{ position: "absolute", top: -2, left: 6, fontSize: 11, fontWeight: 700, whiteSpace: "nowrap" }}>{t}</span></div>
          ))}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(10, 1fr)", fontSize: 11, color: "var(--muted)", textAlign: "center", marginTop: 4 }}>{bins.map((_, i) => <span key={i}>{i * 10}{i === 9 ? "-100" : `-${i * 10 + 9}`}</span>)}</div>
        <div className="grid g4" style={{ marginTop: 14 }}>
          <Stat k="Average" v={`${r1(mu)}%`} d={`Median ${r1(med)}%`} />
          <Stat k="Spread" v={sd == null ? "-" : `${r1(sd)}`} d="Standard deviation, in points" />
          <Stat k="Score 50 or more" v={`${r1(passPct)}%`} d="Share of students who appeared" />
          <Stat k="Score 70 or more" v={`${r1(readyPct)}%`} d="Counted as ready" />
        </div>
        <div style={{ border: "1px solid var(--line)", background: "#F7F9FC", borderRadius: 10, padding: "10px 14px", marginTop: 12, fontSize: 13 }}>
          <b>For orientation: the real NSCT 2026</b> had a national average of <b>{REAL.mean}</b> and <b>{REAL.pass}%</b> of candidates scored 50 or more (HEC report). {passPct != null && mu != null && <>These students average <b>{r1(mu)}</b> with <b>{r1(passPct)}%</b> at 50 or more. </>}<span className="muted">This is a different test and a different group of students, so treat it as a reference point, not a ranking.</span>
        </div>
      </Card>

      <Card title="NSCT 2027 paper: Section I, Section II and Part B" style={{ marginTop: 14 }}>
        <div className="grid g4">
          <Stat k="Section I average" v={s1 == null ? "-" : `${Math.round(s1)}%`} d="Ten Computing Core courses. 75% of Part A" />
          <Stat k="Section II average" v={s2 == null ? "-" : `${Math.round(s2)}%`} d={`Domain courses of each programme. 25% of Part A. ${s2list.length} students`} />
          <Stat k="Part A estimate" v={partA == null ? "-" : `${Math.round(partA)}%`} d="75% Section I plus 25% Section II" />
          <Stat k="Part B" v="Own report" d="Prompt writing is marked separately. See Part B results" />
        </div>
        {domainRows.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 6 }}>Section II: average by domain course</div>
            {domainRows.map((d) => (
              <div key={d.key} style={{ display: "grid", gridTemplateColumns: "minmax(160px,280px) 1fr", gap: 12, alignItems: "center", margin: "6px 0", opacity: d.n < MIN_N ? 0.6 : 1 }}>
                <div style={{ fontSize: 13, textAlign: "right" }}>{d.name}<div className="tiny muted">{d.n} students{d.n < MIN_N ? ", small group" : ""}</div></div>
                <Bar v={d.avg!} max={100} color={d.n < MIN_N ? GREY : d.avg! < 40 ? RED : d.avg! < 60 ? "#F2B84B" : GREEN} label={`${Math.round(d.avg!)}%`} title={`${d.name}: average ${Math.round(d.avg!)}% across ${d.n} students.`} />
              </div>
            ))}
            <Note>Each programme has its own three domain courses, so compare a domain course only with other domain courses, not with Section I. Courses from older 2026 papers are not counted here.</Note>
          </div>
        )}
      </Card>
    </>
  );
}


type WeakData = { subjects: { key: string; name: string; section: number; questions: number; pct: number; topics: { topic: string; n: number; pct: number }[] }[]; students: number; attempts: { label: string | null; date: string | null; score: number; correct: number; total: number }[]; student: { fullName: string; rollNumber: string; program: string; semester: string; section: string | null; campus: string | null; university: string | null } | null; error?: string };
const toneOf = (v: number) => (v >= 70 ? GREEN : v >= 50 ? "#F2B84B" : v >= 35 ? "#E8893C" : RED);

/** Pop-up with the full picture of one student or one group: every course, and inside a course every topic, weakest first. */
function DrillPanel({ title, sub, ids, onClose }: { title: string; sub?: string; ids: string[]; onClose: () => void }) {
  const [d, setD] = useState<WeakData | null>(null);
  const [open, setOpen] = useState<string>("");
  useEffect(() => {
    let live = true;
    setD(null);
    fetch("/api/results/weak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userIds: ids }) }).then((r) => r.json()).then((j) => { if (live) { setD(j); setOpen(j.subjects?.[0]?.key ?? ""); } }).catch(() => live && setD({ subjects: [], students: 0, attempts: [], student: null, error: "Could not load." }));
    return () => { live = false; };
  }, [ids]);
  const one = ids.length === 1;
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(10,20,40,.5)", zIndex: 60, display: "flex", justifyContent: "center", alignItems: "flex-start", overflowY: "auto", padding: "30px 14px" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 14, width: "min(980px, 100%)", padding: 22, boxShadow: "0 20px 60px rgba(0,0,0,.3)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
          <div><h2 style={{ margin: 0, fontSize: 20 }}>{title}</h2>{sub && <div className="muted small" style={{ marginTop: 2 }}>{sub}</div>}</div>
          <button className="btn sm sec" onClick={onClose}>Close</button>
        </div>
        {!d ? <p className="muted">Loading...</p> : d.error ? <p style={{ color: "#B3372D" }}>{d.error}</p> : !d.subjects.length ? <p className="muted" style={{ marginTop: 14 }}>No mock answers yet, so there is nothing to analyse.</p> : (
          <>
            {one && d.attempts.length > 0 && (
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", margin: "14px 0 4px" }}>
                {d.attempts.map((a, i) => (
                  <div key={i} style={{ border: "1px solid var(--line)", borderRadius: 10, padding: "8px 14px", minWidth: 120 }}>
                    <div className="tiny muted">{a.label ?? "Mock"} · {a.date}</div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: toneOf(a.score) }}>{a.score}%</div>
                    <div className="tiny muted">{a.correct} of {a.total} correct</div>
                  </div>
                ))}
              </div>
            )}
            <p className="small muted" style={{ margin: "12px 0 8px" }}>{one ? "Every answer from this student's mocks." : `Every answer from the mocks of ${d.students} students.`} Courses are ordered weakest first. <b>Click a course</b> to see which topics inside it are weak.</p>
            {d.subjects.map((s) => (
              <div key={s.key} style={{ borderTop: "1px solid var(--line)" }}>
                <div onClick={() => setOpen(open === s.key ? "" : s.key)} style={{ display: "grid", gridTemplateColumns: "minmax(170px,300px) 1fr 90px", gap: 12, alignItems: "center", padding: "9px 4px", cursor: "pointer" }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>{open === s.key ? "▾" : "▸"} {s.name}<div className="tiny muted" style={{ fontWeight: 400 }}>{s.section === 2 ? "Section II (domain)" : "Section I (core)"} · {s.questions} questions</div></div>
                  <Bar v={s.pct} max={100} color={toneOf(s.pct)} label={`${s.pct}%`} title={`${s.name}: ${s.pct}% correct`} />
                  <div className="tiny" style={{ textAlign: "right", color: toneOf(s.pct), fontWeight: 700 }}>{s.pct < 35 ? "Very weak" : s.pct < 50 ? "Weak" : s.pct < 70 ? "Average" : "Strong"}</div>
                </div>
                {open === s.key && (
                  <div style={{ background: "#F7F9FC", borderRadius: 10, padding: "8px 14px 10px", margin: "0 0 10px" }}>
                    <div className="tiny muted" style={{ marginBottom: 4 }}>Topics in {s.name}, weakest first</div>
                    {s.topics.map((t) => (
                      <div key={t.topic} style={{ display: "grid", gridTemplateColumns: "minmax(170px,300px) 1fr 70px", gap: 12, alignItems: "center", padding: "4px 0", opacity: t.n < 3 ? 0.6 : 1 }}>
                        <div style={{ fontSize: 13 }}>{t.topic}</div>
                        <Bar v={t.pct} max={100} color={toneOf(t.pct)} label={`${t.pct}%`} title={`${t.topic}: ${t.pct}% over ${t.n} questions`} />
                        <div className="tiny muted" style={{ textAlign: "right" }}>{t.n} q{t.n < 3 ? ", few" : ""}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}


/** Course by group table: average score in each of the 10 core courses, plus the domain courses, for every program, department, campus or university. */
function CourseMatrix({ students, keyOf, noun, onOpen }: { students: Stu[]; keyOf: (s: Stu) => string; noun: string; onOpen?: (name: string, ids: string[]) => void }) {
  const took = students.filter((x) => x.best != null && x.sections);
  const names = [...new Set(took.map(keyOf))].sort();
  const domain = ALL_SUBJECTS.filter((x) => x.section === 2);
  const tone = (v: number) => (v >= 70 ? "#BFE8DA" : v >= 50 ? "#FBE7B5" : v >= 35 ? "#F8CFC9" : "#F1A9A1");
  const rows = names.map((name) => {
    const g = took.filter((x) => keyOf(x) === name);
    const av = (k: string) => { const v = g.map((x) => x.sections![k]).filter((q): q is number => q != null); return v.length ? { v: Math.round(v.reduce((a, b) => a + b, 0) / v.length), n: v.length } : null; };
    const all = [...SUBJECTS, ...domain].map((c) => ({ c, a: av(c.key) })).filter((d) => d.a && d.a.n >= Math.min(5, g.length)).sort((a, b) => a.a!.v - b.a!.v);
    return { name, n: g.length, weak: all.slice(0, 3), core: SUBJECTS.map((c) => av(c.key)), dom: domain.map((c) => ({ c, a: av(c.key) })).filter((d) => d.a) };
  }).sort((a, b) => b.n - a.n);
  if (!rows.length) return null;
  return (
    <Card title={`Course-wise result of each ${noun.toLowerCase()}`} style={{ marginTop: 14 }}>
      <div style={{ overflowX: "auto" }}>
        <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 12.5 }}>
          <thead><tr>
            <th style={{ textAlign: "left", padding: "6px 8px", minWidth: 150 }}>{noun}</th>
            <th style={{ padding: "6px 6px" }}>Appeared</th>
            <th style={{ textAlign: "left", padding: "6px 8px", minWidth: 190 }}>Weakest 3 courses</th>
            {SUBJECTS.map((c) => <th key={c.key} title={c.name} style={{ padding: "6px 6px", cursor: "help" }}>{c.key}</th>)}
            <th style={{ textAlign: "left", padding: "6px 8px", minWidth: 220 }}>Domain courses (Section II)</th>
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name} style={{ borderTop: "1px solid var(--line)", opacity: r.n < MIN_N ? 0.6 : 1 }}>
                <td onClick={() => onOpen?.(r.name, took.filter((x) => keyOf(x) === r.name).map((x) => x.userId))} title="Click to see the weak topics" style={{ padding: "6px 8px", fontWeight: 600, cursor: onOpen ? "pointer" : undefined, color: onOpen ? BLUE : undefined, textDecoration: onOpen ? "underline" : undefined }}>{r.name}{r.n < MIN_N && <span className="tiny muted" style={{ fontWeight: 400 }}> small group</span>}</td>
                <td style={{ textAlign: "center" }}>{r.n}</td>
                <td style={{ padding: "6px 8px" }}>{r.weak.map((d) => <span key={d.c.key} title={`${d.c.name}: ${d.a!.v}%`} style={{ display: "inline-block", margin: "2px 4px 2px 0", padding: "2px 7px", borderRadius: 999, background: "#F8CFC9", fontWeight: 700 }}>{d.c.key} {d.a!.v}%</span>)}</td>
                {r.core.map((a, i) => <td key={i} title={a ? `${SUBJECTS[i].name}: ${a.v}% (${a.n} students)` : "No data"} style={{ textAlign: "center", padding: "6px 4px", background: a && r.n >= MIN_N ? tone(a.v) : a ? "#EEF1F5" : "transparent", fontWeight: 600 }}>{a ? a.v : "-"}</td>)}
                <td style={{ padding: "6px 8px" }}>{r.dom.length ? r.dom.map((d) => <span key={d.c.key} title={`${d.c.name}: ${d.a!.n} students`} style={{ display: "inline-block", margin: "2px 4px 2px 0", padding: "2px 7px", borderRadius: 999, background: r.n >= MIN_N ? tone(d.a!.v) : "#EEF1F5", fontWeight: 600 }}>{d.c.key} {d.a!.v}%</span>) : <span className="muted">-</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="tiny muted" style={{ margin: "10px 0 0" }}>Average score (%) in each course among students who appeared. Green is 70 or more, yellow 50 to 69, orange 35 to 49, red below 35. Hover a heading for the full course name. Click a name to open its weak topics. Groups under {MIN_N} students are grey. Domain courses belong to each programme, so compare them only within the same programme.</p>
    </Card>
  );
}

function Insight({ rows, noun }: { rows: Group[]; noun: string }) {
  const done = rows.filter((r) => r.avgPercentile != null && r.appeared >= MIN_N);
  if (done.length < 2) return <p className="small" style={{ marginTop: 14, marginBottom: 0, color: "var(--muted)" }}>Groups with fewer than {MIN_N} students who appeared are shown in grey and left out of the comparison, because one or two students can swing their average.</p>;
  const most = [...rows].sort((a, b) => b.appeared - a.appeared)[0], best = done[0], low = done[done.length - 1];
  return (
    <p className="small" style={{ marginTop: 14, marginBottom: 0, color: "var(--muted)" }}>
      <b style={{ color: "var(--ink)" }}>{most.name}</b> has the largest participation ({most.appeared} students). <b style={{ color: "var(--ink)" }}>{best.name}</b> shows the strongest average percentile ({best.avgPercentile}), while <b style={{ color: "var(--ink)" }}>{low.name}</b> ({low.avgPercentile}) needs focused support. Groups with fewer than {MIN_N} students who appeared are shown in grey and left out of this comparison. Hover any bar for detail.
    </p>
  );
}

/** Result reports: subject-wise, student-wise, department, program, campus and university views of mock results. */
export default function ResultReports() {
  const [tab, setTab] = useState<TabKey>("overview");
  const [f, setF] = useState({ university: "", campus: "", department: "", program: "" });
  const [q, setQ] = useState("");
  const [drill, setDrill] = useState<{ title: string; sub?: string; ids: string[] } | null>(null);
  const [band, setBand] = useState("");
  const qs = `department=${encodeURIComponent(f.department)}&campus=${encodeURIComponent(f.campus)}&university=${encodeURIComponent(f.university)}&program=${encodeURIComponent(f.program)}`;
  const { data, error } = useApi<Data>(`/api/results/analysis?${qs}`, [qs]);
  const pick = (list: { id: string; name: string }[] | undefined, id: string) => list?.find((x) => x.id === id)?.name;
  const filterText = [pick(data?.filters.universities, f.university), pick(data?.filters.campuses, f.campus), pick(data?.filters.departments, f.department), f.program].filter(Boolean).join(", ");
  const pngBtn = (rows: Group[], noun: string, title: string, file: string) => <button className="btn sm sec" onClick={() => downloadGroupChartPng(rows, noun, title, filterText, file)}>Download graph (PNG)</button>;

  const subjects = useMemo(() => (data?.overall.sections ?? []).filter((s) => s.pct != null).sort((a, b) => a.pct! - b.pct!), [data]);
  const tierOf = (i: number, n: number) => (i < Math.min(3, Math.floor(n / 3) || 1) ? 0 : i >= n - Math.min(3, Math.floor(n / 3) || 1) ? 2 : 1);
  const students = useMemo(() => (data?.students ?? []).filter((s) => (!band || s.band === band) && (!q || `${s.fullName} ${s.rollNumber}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (b.percentile ?? -1) - (a.percentile ?? -1) || a.rollNumber.localeCompare(b.rollNumber)), [data, q, band]);

  const sel = (key: keyof typeof f, opts: { id: string; name: string }[], all: string) => opts.length > 1 && (
    <select className="input" style={{ width: "auto" }} value={f[key]} onChange={(e) => { const order = ["university", "campus", "department", "program"]; const nf = { ...f, [key]: e.target.value } as typeof f; order.slice(order.indexOf(key) + 1).forEach((k) => { (nf as Record<string, string>)[k] = ""; }); setF(nf); }}>
      <option value="">{all}</option>{opts.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
    </select>
  );

  const o = data?.overall;
  const showUni = !!data && (data.isAdmin || data.universities.length > 1);
  const tabs: [TabKey, string][] = [["overview", "Overview"], ["subjects", "Course-wise"], ["attributes", "Graduate attributes"], ...(data?.viewerOnly ? [] : [["students", "Student-wise"] as [TabKey, string]]), ["class", "Class-wise"], ["dept", "Department-wise"], ["programs", "Program-wise"], ["campus", "Campus-wise"], ...(showUni ? [["uni", "University-wise"] as [TabKey, string]] : [])];

  return (
    <Page title="Result reports" sub="Mock test results by subject, student, department, program, campus and university. Percentile compares each student with every student in Pakistan who took a TayariHub mock."
      actions={<div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {data && sel("university", data.filters.universities, "All universities")}
        {data && sel("campus", data.filters.campuses, "All campuses")}
        {data && !data.scoped && sel("department", data.filters.departments, "All departments")}
        {data && sel("program", data.filters.programs ?? [], "All programs")}
        <button className="btn sec" onClick={() => download(`/api/results/analysis?format=xlsx&${qs}`, "result-reports.xlsx")}>Download (Excel)</button>
      </div>}>
      {!data || !o ? <Loading error={error} /> : (
        <>
          <div className="grid g4" style={{ marginBottom: 14 }}>
            <Stat k="Students appeared" v={o.tookMock} d={`of ${o.registered} registered (${o.tookPct}%)`} />
            <Stat k="Average best score" v={o.avgBest == null ? "-" : `${o.avgBest}%`} d={o.nationalAvg == null ? "" : `National average ${o.nationalAvg}%`} />
            <Stat k="Average national percentile" v={o.avgPercentile ?? "-"} d={`Among ${o.nationalTakers.toLocaleString()} students nationally`} />
            <Stat k="Ready for NSCT" v={o.bands.Ready} d="Best mock score 70% or more" />
          </div>
          <Tabs tabs={tabs} value={tab} onChange={setTab} />

          {tab === "overview" && <Overview o={o as never} students={data.students} />}

          {tab === "subjects" && (
            <Card title="Subject-wise proficiency breakdown" style={{ marginTop: 14 }}>
              <p className="small muted" style={{ marginTop: -6 }}>Average correct answers as a percentage of questions asked in each subject, across all mocks taken.</p>
              {!subjects.length ? <div className="empty">No mock results yet.</div> : (
                <>
                  {subjects.map((s, i) => { const t = TIER[tierOf(i, subjects.length)]; return (
                    <div key={s.key} style={{ display: "grid", gridTemplateColumns: "minmax(140px,240px) 1fr", gap: 14, alignItems: "center", margin: "8px 0" }}>
                      <div style={{ fontSize: 13, textAlign: "right" }}>{s.name}<div style={{ fontSize: 11, color: "var(--muted)" }}>{s.weight}% of NSCT · {s.questions} answers</div></div>
                      <Bar v={s.pct!} max={100} color={t[1]} label={`${s.pct}%`} title={`${s.name}: ${s.pct}% correct (${t[0].toLowerCase()} group)`} />
                    </div>); })}
                  <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 12, color: "var(--muted)", margin: "10px 0 16px" }}>
                    {TIER.map(([k, c, d]) => <span key={k}><i style={{ display: "inline-block", width: 10, height: 10, background: c, borderRadius: 2, marginRight: 6 }} />{k} ({d})</span>)}
                  </div>
                  <div className="grid g2">
                    <div style={{ border: "1px solid #F3C9C5", background: "#FDF1F0", borderRadius: 12, padding: 16, textAlign: "center" }}>
                      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".08em", color: "#B3372D" }}>▼ CRITICAL WEAKNESS</div>
                      <div style={{ fontSize: 18, fontWeight: 800, margin: "4px 0" }}>{subjects[0].name} ({subjects[0].pct}%)</div>
                      <div className="small muted">Lowest average. Arrange revision sessions and point students to its Preparation levels.</div>
                    </div>
                    <div style={{ border: "1px solid #BFE8DA", background: "#EEFAF5", borderRadius: 12, padding: 16, textAlign: "center" }}>
                      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".08em", color: "#0B7A5E" }}>▲ HIGHEST STRENGTH</div>
                      <div style={{ fontSize: 18, fontWeight: 800, margin: "4px 0" }}>{subjects[subjects.length - 1].name} ({subjects[subjects.length - 1].pct}%)</div>
                      <div className="small muted">Highest average. Keep it steady and spend more time on weak subjects.</div>
                    </div>
                  </div>
                </>
              )}
            </Card>
          )}

          {tab === "attributes" && <Attributes qs={qs} />}
          {tab === "students" && (
            <Card title={`Student-wise results (${students.length}). Click a student for the full detail`} style={{ marginTop: 14 }} right={
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <input className="input" placeholder="Search name or roll number" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 210 }} />
                <select className="input" style={{ width: "auto" }} value={band} onChange={(e) => setBand(e.target.value)}>
                  <option value="">All students</option>{["Ready", "Almost ready", "Needs work", "Not started"].map((b) => <option key={b}>{b}</option>)}
                </select>
              </div>}>
              <div style={{ overflowX: "auto" }}>
                <Table rows={students} empty="No students match." onRow={(s) => setDrill({ title: s.fullName, sub: `${s.rollNumber} · ${s.program} ${s.semester}${s.section ?? ""} · ${s.campus}`, ids: [s.userId] })} cols={[
                  ["Rank", (s) => (s.percentile == null ? "-" : students.filter((x) => x.percentile != null).indexOf(s) + 1)],
                  ["Student", (s) => <div><b>{s.fullName}</b><div style={{ fontSize: 12, color: "var(--muted)" }}>{s.rollNumber}</div></div>],
                  ["Program", (s) => `${s.program} ${s.semester}${s.section ?? ""}`],
                  ["Department", (s) => s.department],
                  ["Campus", (s) => s.campus],
                  ...(showUni ? [["University", (s: Stu) => s.university] as [string, (s: Stu) => React.ReactNode]] : []),
                  ["Mocks", (s) => s.mocksTaken],
                  ["Best score", (s) => (s.best == null ? "-" : `${s.best}%`)],
                  ["National percentile", (s) => s.percentile == null ? <span className="muted">Not taken</span> : <div style={{ minWidth: 120 }}><Bar v={s.percentile} max={100} color={GREEN} label={`${s.percentile}`} title={`Better than about ${s.percentile}% of students nationally`} /></div>],
                  ["Readiness", (s) => s.band],
                  ["Weak subjects", (s) => <span style={{ fontSize: 12 }}>{s.weak.join(", ") || "-"}</span>],
                ]} />
              </div>
            </Card>
          )}

          {tab === "class" && <CourseMatrix onOpen={(name, ids) => setDrill({ title: name, sub: `${ids.length} students who appeared`, ids })} students={data.students} keyOf={(x) => `${(x.program || "Not given").toUpperCase()} · Semester ${x.semester || "?"}${x.section ? " · Section " + x.section : ""}`} noun="Class" />}
          {tab === "dept" && <ScoreSpread students={data.students} />}
          {tab === "dept" && <Card title="Department-wise participation and performance" style={{ marginTop: 14 }} right={pngBtn(data.deptGroups, "Department", "Department-wise participation and performance", "department-graph.png")}><GroupChart rows={data.deptGroups} noun="Department" total={o.tookMock} /><SumCheck rows={data.deptGroups} total={o.registered} /><Insight rows={data.deptGroups} noun="department" /></Card>}
          {tab === "dept" && <CourseMatrix onOpen={(name, ids) => setDrill({ title: name, sub: `${ids.length} students who appeared`, ids })} students={data.students} keyOf={(x) => x.department || "Not given"} noun="Department" />}
          {tab === "programs" && <ScoreSpread students={data.students} />}
          {tab === "programs" && <Card title="Program-wise participation and performance" style={{ marginTop: 14 }} right={pngBtn(data.programs, "Program", "Program-wise participation and performance", "program-graph.png")}><GroupChart rows={data.programs} noun="Program" total={o.tookMock} /><SumCheck rows={data.programs} total={o.registered} /><Insight rows={data.programs} noun="program" /></Card>}
          {tab === "programs" && <CourseMatrix onOpen={(name, ids) => setDrill({ title: name, sub: `${ids.length} students who appeared`, ids })} students={data.students} keyOf={(x) => (x.program || "Not given").toUpperCase()} noun="Program" />}
          {tab === "campus" && <ScoreSpread students={data.students} />}
          {tab === "campus" && <Card title="Campus-wise participation and performance" style={{ marginTop: 14 }} right={pngBtn(data.campuses, "Campus", "Campus-wise participation and performance", "campus-graph.png")}><GroupChart rows={data.campuses} noun="Campus" total={o.tookMock} /><SumCheck rows={data.campuses} total={o.registered} /><Insight rows={data.campuses} noun="campus" /></Card>}
          {tab === "campus" && <CourseMatrix onOpen={(name, ids) => setDrill({ title: name, sub: `${ids.length} students who appeared`, ids })} students={data.students} keyOf={(x) => x.campus || "Not given"} noun="Campus" />}
          {tab === "uni" && <ScoreSpread students={data.students} />}
          {tab === "uni" && <Card title="University-wise participation and performance" style={{ marginTop: 14 }} right={pngBtn(data.universities, "University", "University-wise participation and performance", "university-graph.png")}><GroupChart rows={data.universities} noun="University" total={o.tookMock} /><SumCheck rows={data.universities} total={o.registered} /><Insight rows={data.universities} noun="university" /></Card>}
          {tab === "uni" && <CourseMatrix onOpen={(name, ids) => setDrill({ title: name, sub: `${ids.length} students who appeared`, ids })} students={data.students} keyOf={(x) => x.university || "Not given"} noun="University" />}
          {["dept", "programs", "campus", "uni"].includes(tab) && <p className="tiny muted" style={{ marginTop: 12 }}>Percentages in the blue bars are each group&apos;s share of all students who appeared. Groups are ordered by average national percentile.</p>}
        </>
      )}
      {drill && <DrillPanel title={drill.title} sub={drill.sub} ids={drill.ids} onClose={() => setDrill(null)} />}
    </Page>
  );
}

type AttrData = {
  tests: number; students: number; threshold: number;
  attributes: { key: string; name: string; plo: string; share: number; questions: number; pct: number | null; attainedPct: number | null }[];
  levels: { key: string; name: string; share: number; questions: number; pct: number | null }[];
  competencies: { key: string; name: string; questions: number; pct: number | null }[];
  programs: { program: string; students: number; ga: Record<string, { pct: number | null; attainedPct: number | null }> }[];
};
const attrTone = (p: number | null) => (p == null ? "#9AA7BA" : p >= 70 ? "#0B7A5E" : p >= 50 ? "#8A5A0B" : "#B3372D");

/** NSCT 2027 view: graduate attributes (GA2 to GA5), cognitive levels and the industry competency profile. */
function Attributes({ qs }: { qs: string }) {
  const { data, error } = useApi<AttrData>(`/api/results/attributes?${qs}`, [qs]);
  if (!data) return <Loading error={error} />;
  const Bar = ({ label, note, p, right }: { label: string; note?: string; p: number | null; right?: string }) => (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(160px,300px) 1fr 120px", gap: 12, alignItems: "center", padding: "7px 0", borderTop: "1px solid #EDF1F7" }}>
      <div><div style={{ fontWeight: 700, fontSize: 13 }}>{label}</div>{note && <div className="tiny muted">{note}</div>}</div>
      <div style={{ height: 12, background: "#EDF1F7", borderRadius: 99 }}><div style={{ width: `${p ?? 0}%`, height: "100%", borderRadius: 99, background: attrTone(p) }} /></div>
      <div style={{ textAlign: "right", fontSize: 12 }}><b style={{ color: attrTone(p), fontSize: 14 }}>{p == null ? "-" : `${p}%`}</b>{right ? <div className="tiny muted">{right}</div> : null}</div>
    </div>
  );
  if (!data.attributes.some((a) => a.questions > 0)) return <Card title="Graduate attributes" style={{ marginTop: 14 }}><div className="empty">No results on the NSCT 2027 question bank yet. This report fills in as students take the new mock tests.</div></Card>;
  return (
    <>
      <Card title="Graduate attribute attainment (Seoul Accord)" style={{ marginTop: 14 }}>
        <p className="small muted" style={{ marginTop: -6 }}>Every NSCT question is mapped to one graduate attribute. This shows the average score on each attribute across {data.tests.toLocaleString()} mock tests by {data.students.toLocaleString()} students, and the share of students who scored {data.threshold}% or more on it. It can be used as evidence for outcome-based accreditation.</p>
        {data.attributes.map((a) => <Bar key={a.key} label={`${a.key}: ${a.name}`} note={`${a.plo}. About ${a.share}% of the paper.`} p={a.pct} right={a.attainedPct == null ? undefined : `${a.attainedPct}% of students attained`} />)}
      </Card>
      <div className="grid g2" style={{ marginTop: 14, alignItems: "start" }}>
        <Card title="By cognitive level">
          <p className="small muted" style={{ marginTop: -6 }}>The NSCT paper has no pure recall questions. A low score on Analyze or Evaluate means students know the content but struggle to use it.</p>
          {data.levels.map((l) => <Bar key={l.key} label={l.name} note={`${l.share}% of the paper`} p={l.pct} />)}
        </Card>
        <Card title="Industry competency profile">
          <p className="small muted" style={{ marginTop: -6 }}>The ten job skills that NSCT reports to employers.</p>
          {[...data.competencies].sort((a, b) => (a.pct ?? 0) - (b.pct ?? 0)).map((c) => <Bar key={c.key} label={c.name} p={c.pct} />)}
        </Card>
      </div>
      <Card title="Attribute attainment by programme" style={{ marginTop: 14 }}>
        <Table rows={data.programs} empty="No results yet." cols={[
          ["Programme", (r) => <b>{r.program}</b>],
          ["Students", (r) => r.students],
          ...data.attributes.map((a) => [a.key, (r: AttrData["programs"][number]) => { const g = r.ga[a.key]; return g?.pct == null ? "-" : <span><b style={{ color: attrTone(g.pct) }}>{g.pct}%</b>{g.attainedPct != null && <span className="tiny muted"> · {g.attainedPct}% attained</span>}</span>; }] as [string, (r: AttrData["programs"][number]) => React.ReactNode]),
        ]} />
      </Card>
    </>
  );
}
