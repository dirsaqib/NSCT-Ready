"use client";
import { useMemo, useState } from "react";
import { Page, Card, Stat, useApi, Loading, Table } from "@/components/ui";

type Stu = { userId: string; fullName: string; rollNumber: string; program: string; semester: string; section: string | null; department: string | null; attempts: number; best: number; band: string; marker: string; lastAt: string; levels: Record<string, number> };
type Data = {
  students: Stu[];
  summary: { students: number; attempts: number; average: number; bands: { name: string; count: number }[]; criteria: { id: string; name: string; ga: string | null; weight: number; avgLevel: number; attained: number }[] };
};
const tone = (p: number) => (p >= 65 ? "#0B7A5E" : p >= 50 ? "#8A5A0B" : "#B3372D");
const BAND_COLOR: Record<string, string> = { Distinguished: "#0B7A5E", Proficient: "#1D55CC", Competent: "#8A5A0B", "Not yet competent": "#B3372D" };

/** Part B (prompt writing) practice results for focal persons, HODs and the super admin. */
export default function PartBReport() {
  const { data, error } = useApi<Data>("/api/partb/report");
  const [q, setQ] = useState("");
  const list = useMemo(() => (data?.students ?? []).filter((s) => !q.trim() || `${s.fullName} ${s.rollNumber} ${s.program} ${s.department ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())), [data, q]);
  if (!data) return <Page title="Part B results"><Loading error={error} /></Page>;
  const s = data.summary;
  return (
    <Page title="Part B results" sub="Practice results for the NSCT 2027 prompt-writing task. Each student is shown with the best attempt.">
      <div className="grid g4" style={{ marginBottom: 16 }}>
        <Stat k="Students who practised" v={s.students} d={`${s.attempts} attempts in total`} />
        <Stat k="Average best mark" v={<span style={{ color: tone(s.average) }}>{s.average}/100</span>} />
        <Stat k="Competent or above" v={s.students ? `${Math.round((100 * s.bands.filter((b) => b.name !== "Not yet competent").reduce((t, b) => t + b.count, 0)) / s.students)}%` : "0%"} d="50 marks or more" />
        <Stat k="Distinguished" v={s.bands.find((b) => b.name === "Distinguished")?.count ?? 0} d="80 marks or more" />
      </div>
      <div className="grid g2" style={{ marginBottom: 16, alignItems: "start" }}>
        <Card title="Result bands">
          {s.bands.map((b) => (
            <div key={b.name} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 0" }}>
              <div style={{ flex: "0 0 150px", fontWeight: 600, fontSize: 13 }}>{b.name}</div>
              <div style={{ flex: 1, height: 12, background: "#EDF1F7", borderRadius: 99 }}><div style={{ width: `${s.students ? (100 * b.count) / s.students : 0}%`, height: "100%", borderRadius: 99, background: BAND_COLOR[b.name] }} /></div>
              <div style={{ flex: "0 0 40px", textAlign: "right", fontWeight: 800 }}>{b.count}</div>
            </div>
          ))}
        </Card>
        <Card title="Criteria and graduate attributes">
          {s.criteria.map((c) => (
            <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 0", borderTop: "1px solid #EDF1F7" }}>
              <div style={{ flex: "1 1 50%", minWidth: 0 }}><div style={{ fontWeight: 600, fontSize: 13 }}>{c.id}. {c.name}</div><div className="tiny muted">{c.ga ? `${c.ga}, ` : ""}{c.weight} marks</div></div>
              <div style={{ flex: "0 0 110px", fontSize: 12 }}>Avg level <b style={{ color: tone((100 * c.avgLevel) / 4) }}>{c.avgLevel}</b> of 4</div>
              <div style={{ flex: "0 0 110px", fontSize: 12, textAlign: "right" }}>{c.ga ? <>Attained by <b style={{ color: tone(c.attained) }}>{c.attained}%</b></> : ""}</div>
            </div>
          ))}
          <p className="tiny muted" style={{ marginBottom: 0 }}>An attribute counts as attained when its criterion is at level 2 or above.</p>
        </Card>
      </div>
      <Card title="Students" right={<input type="text" placeholder="Search name, roll number or programme" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 280 }} />}>
        <Table rows={list.slice(0, 500)} empty="No student has practised Part B yet." cols={[
          ["Student", (r) => <><b>{r.fullName}</b><div className="tiny muted">{r.rollNumber} · {r.program} {r.semester}{r.section ?? ""}{r.department ? ` · ${r.department}` : ""}</div></>],
          ["Best mark", (r) => <b style={{ color: tone(r.best) }}>{r.best}/100</b>],
          ["Band", (r) => <span style={{ color: BAND_COLOR[r.band] ?? "inherit", fontWeight: 700 }}>{r.band}</span>],
          ["C1", (r) => r.levels.C1 ?? "-"], ["C2", (r) => r.levels.C2 ?? "-"], ["C3", (r) => r.levels.C3 ?? "-"], ["C4", (r) => r.levels.C4 ?? "-"], ["C5", (r) => r.levels.C5 ?? "-"],
          ["Attempts", (r) => r.attempts],
          ["Marked by", (r) => r.marker === "AI" ? "AI examiner" : r.marker === "SELF" ? "Own check" : "Automatic"],
        ]} />
      </Card>
    </Page>
  );
}
