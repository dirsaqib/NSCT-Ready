"use client";
import { Page, useApi, Loading } from "@/components/ui";

type Row = { students: number; tookMock: number; avgBest: number | null; above70: number; labSat: number };
type Data = { campuses: (Row & { campusId: string | null; campus: string; programmes: (Row & { program: string })[] })[] };
const head = ["Students", "Took a mock", "Average best score", "At 70% or more", "Sat a lab test"];
const cells = (r: Row) => [r.students, r.tookMock, r.avgBest == null ? "none yet" : `${r.avgBest}%`, r.above70, r.labSat];

/** Campus by campus: who is taking mocks, how they score, and the split by programme. Print it for a meeting. */
export default function CampusResults() {
  const { data, error } = useApi<Data>("/api/campus-results");
  if (!data) return <Page title="Campus results"><Loading error={error} /></Page>;
  return (
    <Page title="Campus results" sub="Every campus of your university, with its students split by programme. Use it to see which campus needs more practice before the test on 23 and 24 January 2027." actions={<button className="btn sec sm" onClick={() => window.print()}>Print</button>}>
      {data.campuses.length === 0 && <div className="card"><p className="muted" style={{ margin: 0 }}>No students yet.</p></div>}
      {data.campuses.map((c) => (
        <div key={c.campusId ?? "none"} className="card" style={{ marginBottom: 16 }}>
          <h2 style={{ marginTop: 0 }}>{c.campus}</h2>
          <table>
            <thead><tr><th>Programme</th>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>
              {c.programmes.map((p) => <tr key={p.program}><td>{p.program}</td>{cells(p).map((v, i) => <td key={i}>{v}</td>)}</tr>)}
              <tr><td><b>Whole campus</b></td>{cells(c).map((v, i) => <td key={i}><b>{v}</b></td>)}</tr>
            </tbody>
          </table>
        </div>
      ))}
    </Page>
  );
}
