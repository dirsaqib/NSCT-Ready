"use client";
import { Page, Card, Stat, useApi, Loading } from "@/components/ui";
import type { Brief } from "@/lib/brief";

type View = Omit<Brief, "students">;
const tone = (weak: number | null) => (weak == null ? "#5E6B64" : weak >= 50 ? "#B3372D" : weak >= 30 ? "#8A5A0B" : "#0B7A5E");

/** Leadership brief: where effort is needed, how departments and campuses compare, what is and is not counted. */
export default function BriefPage() {
  const q = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("group") : null;
  const base = q ? `group=${encodeURIComponent(q)}&` : "";
  const { data, error } = useApi<View>(`/api/reports/brief?${base}format=json`, [q]);
  if (!data) return <Page title="Leadership brief"><Loading error={error} /></Page>;
  const k = data.kpi;
  const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);
  return (
    <Page title="Leadership brief" sub={data.scopeName}
      actions={<div style={{ display: "flex", gap: 8 }}>
        <a className="btn sm" href={`/api/reports/brief?${base}format=pdf`}>Download PDF</a>
        <a className="btn sm" href={`/api/reports/brief?${base}format=xlsx`}>Download Excel</a>
      </div>}>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 12 }}>
        <Stat k="Registered" v={k.registered} />
        <Stat k="Took a test" v={`${k.started}`} d={`${pct(k.started, k.registered)}% of registered`} />
        <Stat k="Average readiness" v={k.avgReadiness ?? "n/a"} d={k.nationalReadiness != null ? `National ${k.nationalReadiness}` : undefined} />
        <Stat k="Ready (60 or more)" v={k.readyPct != null ? `${k.readyPct}%` : "n/a"} d="of students who tested" />
        <Stat k="Need attention" v={k.needAttention} d="readiness under 45" />
      </div>

      <Card title="Where effort is needed">
        {data.focus.length ? (
          <>
            <p className="muted" style={{ marginTop: 0 }}>Courses with the highest share of weak students (under 50%). Extra teaching and practice here will move results most.</p>
            {data.focus.map((c, i) => (
              <div key={c.key} style={{ padding: "8px 0", borderTop: i ? "1px solid #E4EAE6" : "none" }}>
                <b>{i + 1}. {c.name}</b>
                <div className="muted">{c.weakPct}% of rated students are weak. Average {c.avg}%{c.national != null ? `, national ${c.national}%` : ""}. {c.rated} students rated.</div>
              </div>
            ))}
          </>
        ) : <p className="muted">Not enough rated students yet to name the courses that need most effort.</p>}
      </Card>

      <Card title="All courses">
        <div style={{ overflowX: "auto" }}>
          <table className="tbl">
            <thead><tr><th>Course</th><th>Rated</th><th>Average</th><th>Weak</th><th>Strong</th><th>National</th></tr></thead>
            <tbody>
              {data.courses.map((c) => (
                <tr key={c.key}>
                  <td>{c.section === 2 ? "II. " : ""}{c.name}</td><td>{c.rated}</td>
                  <td>{c.avg != null ? `${c.avg}%` : "n/a"}</td>
                  <td style={{ color: tone(c.weakPct), fontWeight: 600 }}>{c.weakPct != null ? `${c.weakPct}%` : "n/a"}</td>
                  <td>{c.strongPct != null ? `${c.strongPct}%` : "n/a"}</td><td>{c.national != null ? `${c.national}%` : "n/a"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {[["By department", data.departments], ["By campus", data.campuses]].map(([t, list]) => (
        (list as View["departments"]).length > 1 || t === "By department" ? (
          <Card key={t as string} title={t as string}>
            <div style={{ overflowX: "auto" }}>
              <table className="tbl">
                <thead><tr><th>Name</th><th>Registered</th><th>Started</th><th>Avg readiness</th><th>Ready</th><th>Weakest course</th></tr></thead>
                <tbody>
                  {(list as View["departments"]).map((g) => (
                    <tr key={g.name}><td>{g.name}</td><td>{g.students}</td><td>{g.started}</td><td>{g.avgReadiness ?? "n/a"}</td><td>{g.readyPct != null ? `${g.readyPct}%` : "n/a"}</td><td>{g.weakestCourse ?? "n/a"}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : null
      ))}

      <Card title="Participation">
        <p style={{ margin: 0 }}>{k.tested2027} tested under the 2027 pattern. {k.earlyOnly} only under the earlier 2026 pattern. {k.notStarted} not started. {k.allThreeMocks} took all three mocks. {k.partB} attempted Part B.</p>
      </Card>

      <Card title="What is counted in this brief, and what is not">
        <ul style={{ margin: 0, paddingLeft: 18 }}>{data.notes.map((n) => <li key={n} style={{ marginBottom: 6 }}>{n}</li>)}</ul>
      </Card>
    </Page>
  );
}
