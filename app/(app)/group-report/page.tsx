"use client";
import { useState } from "react";
import { Page, useApi, Loading } from "@/components/ui";

type Row = { university: string; campus: string; students: number; active: number; pending: number; avgReadiness: number | null };
type Data = { group: string; groups: string[]; universities: { id: string; name: string }[]; campuses: string[]; total: number; summary: Row[] };

/** Every campus and affiliated college of the university group in one place, with an Excel download of all students. */
export default function GroupReport() {
  const [uni, setUni] = useState("");
  const [campus, setCampus] = useState("");
  const qs = new URLSearchParams({ ...(uni ? { universityId: uni } : {}), ...(campus ? { campus } : {}) }).toString();
  const { data, error } = useApi<Data>(`/api/group/report${qs ? `?${qs}` : ""}`);
  if (!data) return <Page title="All campuses"><Loading error={error} /></Page>;
  return (
    <Page title={`${data.group}: all campuses and colleges`} sub="Every campus and affiliated college in one report. Campus spellings such as Main Campus, Islamabad Campus and E-9 Campus are counted as one. Students with no campus recorded appear as Campus not set, so nobody is missing." actions={<a className="btn sm" href={`/api/group/report?format=xlsx${qs ? `&${qs}` : ""}`}>Download Excel</a>}>
      <div className="card" style={{ marginBottom: 16, display: "flex", gap: 12, flexWrap: "wrap" }}>
        <label className="f"><span>University or college</span>
          <select value={uni} onChange={(e) => setUni(e.target.value)}><option value="">All</option>{data.universities.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        <label className="f"><span>Campus</span>
          <select value={campus} onChange={(e) => setCampus(e.target.value)}><option value="">All</option>{data.campuses.map((x) => <option key={x} value={x}>{x}</option>)}</select></label>
      </div>
      <div className="card">
        <table>
          <thead><tr><th>University or college</th><th>Campus</th><th>Students</th><th>Active</th><th>Pending approval</th><th>Average readiness</th></tr></thead>
          <tbody>
            {data.summary.map((s, i) => <tr key={i}><td>{s.university}</td><td>{s.campus}</td><td>{s.students}</td><td>{s.active}</td><td>{s.pending}</td><td>{s.avgReadiness ?? "none yet"}</td></tr>)}
            <tr><td colSpan={2}><b>Total</b></td><td><b>{data.total}</b></td><td colSpan={3} /></tr>
          </tbody>
        </table>
      </div>
    </Page>
  );
}
