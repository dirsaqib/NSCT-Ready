"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Page, Card, Stat, useApi, Loading } from "@/components/ui";
import RankCard from "@/components/RankCard";
import type { Report, CourseRow, Status } from "@/lib/report";

const LOOK: Record<Status, { label: string; ink: string; bg: string }> = {
  strong: { label: "Strong", ink: "#0B7A5E", bg: "#D9F3E8" },
  fair: { label: "Needs work", ink: "#8A5A0B", bg: "#FFF1D6" },
  weak: { label: "Weak", ink: "#B3372D", bg: "#FBE0DC" },
  few: { label: "Not enough practice", ink: "#5E6B64", bg: "#EEF1F6" },
};

export default function ReportPage() { return <Suspense fallback={<div className="spin" />}><View /></Suspense>; }

/** The student's result report. Staff open the same page for one student with ?student=<id>. */
function View() {
  const sid = useSearchParams().get("student");
  const { data, error } = useApi<Report>(sid ? `/api/students/${sid}/report` : "/api/me/report", [sid]);
  if (!data) return <Page title="Result report"><Loading error={error} /></Page>;
  const d = data;
  const mine = !sid;
  return (
    <Page title={mine ? "My result report" : `Result report: ${d.student.name}`} sub={[d.student.roll, d.student.program, d.student.university, d.student.campus].filter(Boolean).join(" · ")}
      actions={<button className="btn sm" onClick={() => window.print()}>Print or save as PDF</button>}>
      {mine && <RankCard />}
      <div className="grid g4" style={{ marginBottom: 16 }}>
        <Stat k="Readiness" v={d.readiness} d={d.band.label} />
        <Stat k="Best mock" v={`${d.bestMock}%`} />
        <Stat k="Percentile" v={d.percentile ?? "n/a"} d={d.percentile != null ? `ahead of ${d.percentile}% of active students` : "take a test first"} />
        <Stat k="Part B" v={d.partB?.best != null ? `${d.partB.best}/100` : "Not attempted"} d={d.partB?.band ?? "Prompt writing"} />
      </div>

      <Card title={mine ? "Improve these first" : "Improve these first (this student)"} style={{ marginBottom: 16 }}>
        {d.improveFirst.length === 0 ? <p className="muted" style={{ margin: 0 }}>No weak course yet. Keep practising to stay strong in every course.</p> : (
          <ol style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 12 }}>
            {d.improveFirst.map((x) => (
              <li key={x.key}>
                <b>{x.name}</b>
                <div className="small">{x.why}</div>
                {x.topics.length > 0 && <div className="small muted">Weak topics: {x.topics.join(", ")}</div>}
              </li>
            ))}
          </ol>
        )}
        {mine && d.improveFirst.length > 0 && <p style={{ marginBottom: 0 }}><a className="btn sm" href="/prepare">Practise now</a></p>}
      </Card>

      <Courses title="Section I: Computing Core (10 courses)" rows={d.sectionI} min={d.minAnswers} />
      {d.paper ? <Courses title={`Section II: Domain Core, ${d.paper.name} (3 courses)`} rows={d.sectionII} min={d.minAnswers} /> : null}

      <Card title="Mock tests" style={{ marginBottom: 16 }}>
        <table><tbody>
          <tr><th>Mock</th><th>Best score</th><th>Attempts</th><th>Last taken</th><th>Pattern</th></tr>
          {d.mocks.map((m) => <tr key={m.n}><td>{m.label}</td><td>{m.best != null ? <b>{m.best}%</b> : <span className="muted">not taken</span>}</td><td>{m.tries}</td><td className="small">{m.last ? new Date(m.last).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "n/a"}</td><td className="small">{m.pattern ? (m.pattern === "2027" ? "2027 pattern" : "Earlier 2026 pattern") : ""}</td></tr>)}
        </tbody></table>
      </Card>

      <Card title="What is counted in this report, and what is not">
        <div className="grid g2" style={{ alignItems: "start" }}>
          <div><b className="small">Counted</b><ul className="small" style={{ margin: "6px 0 0", paddingLeft: 18 }}>{d.counted.length ? d.counted.map((c) => <li key={c}>{c}</li>) : <li>Nothing yet.</li>}</ul></div>
          <div><b className="small">Not counted, and why</b><ul className="small" style={{ margin: "6px 0 0", paddingLeft: 18 }}>{d.notCounted.length ? d.notCounted.map((c) => <li key={c}>{c}</li>) : <li>Everything you did is counted.</li>}</ul></div>
        </div>
        <p className="tiny muted" style={{ marginBottom: 0 }}>Readiness scores are estimates based on practice, not official NSCT results. Generated {new Date(d.generatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.</p>
      </Card>
    </Page>
  );
}

function Courses({ title, rows, min }: { title: string; rows: CourseRow[]; min: number }) {
  return (
    <Card title={title} style={{ marginBottom: 16 }}>
      <div style={{ display: "grid", gap: 10 }}>
        {rows.map((c) => {
          const l = LOOK[c.status];
          return (
            <div key={c.key} style={{ display: "grid", gridTemplateColumns: "minmax(140px,240px) 1fr 150px", gap: 10, alignItems: "center", fontSize: 13 }}>
              <span>{c.name}</span>
              <div style={{ position: "relative", height: 12, background: "#EDF1F7", borderRadius: 99 }}>
                <div style={{ width: `${c.accuracy ?? 0}%`, height: "100%", borderRadius: 99, background: l.ink, opacity: c.status === "few" ? 0.35 : 1 }} />
                {c.national != null && <div title={`National ${c.national}%`} style={{ position: "absolute", left: `${c.national}%`, top: -4, width: 3, height: 20, borderRadius: 2, background: "#14213D" }} />}
              </div>
              <span style={{ textAlign: "right" }}><b style={{ color: l.ink }}>{c.accuracy == null ? "n/a" : `${c.accuracy}%`}</b> <span className="small" style={{ background: l.bg, color: l.ink, padding: "1px 8px", borderRadius: 99 }}>{l.label}</span></span>
              {c.weakTopics.length > 0 && <div className="small muted" style={{ gridColumn: "1 / -1", marginTop: -4 }}>Weak topics: {c.weakTopics.map((t) => `${t.topic} (${t.accuracy}%)`).join(", ")}</div>}
            </div>
          );
        })}
      </div>
      <p className="tiny muted" style={{ marginBottom: 0 }}>The dark marker is the national average. A course needs at least {min} answers before it is rated.</p>
    </Card>
  );
}
