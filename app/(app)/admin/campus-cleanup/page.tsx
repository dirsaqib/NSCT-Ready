"use client";
import { useState } from "react";
import { Page, useApi, Loading } from "@/components/ui";
import { api } from "@/components/api";

type Camp = { id: string; name: string; _count: { profiles: number; users: number; departments: number } };
type Data = {
  universities: { id: string; name: string; groupName: string | null; campuses: number }[];
  duplicates: { universityId: string; university: string; campuses: Camp[] }[];
  focals: { id: string; name: string | null; email: string | null; status: string; groupWide: boolean; university: { name: string; groupName: string | null } | null }[];
  noCampus: number;
  suggestions: { fromId: string; from: string; students: number; users: number; intoId: string; into: string; key: string }[];
};
type MergeInfo = { from: string; into: string; students: number; accounts: number; rollClashes: string[]; linked?: number };

/** Super admin: merge duplicate campuses, group Air University and its colleges, allow all-campus reports. */
export default function CampusCleanup() {
  const { data, error, reload } = useApi<Data>("/api/admin/campus-cleanup");
  const [msg, setMsg] = useState("");
  const [group, setGroup] = useState("Air University");
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [mFrom, setMFrom] = useState("");
  const [mInto, setMInto] = useState("");
  if (!data) return <Page title="Campus cleanup"><Loading error={error} /></Page>;
  const post = async (body: object, ok: string) => {
    setMsg("");
    try { const r = await api<{ linked?: number }>("/api/admin/campus-cleanup", { method: "POST", body }); setMsg(r.linked != null ? `${ok} ${r.linked} students linked.` : ok); reload(); }
    catch (e) { setMsg((e as Error).message); }
  };
  const air = data.universities.filter((u) => /^Air University|Fazaia|Bilquis|Aero Medical|College of Education/i.test(u.name));
  return (
    <Page title="Campus cleanup and groups" sub="Fix the campus problems focal persons reported: one campus listed under several names, and no single report across all campuses.">
      {msg && <div className="card" style={{ marginBottom: 12 }}>{msg}</div>}

      <div className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ marginTop: 0 }}>1. University group</h2>
        <p className="muted">Put Air University and its affiliated colleges in one group. Tick the ones that belong, then save. Group name: <input value={group} onChange={(e) => setGroup(e.target.value)} style={{ width: 220 }} /></p>
        <table><thead><tr><th>Use</th><th>University or college</th><th>Current group</th></tr></thead><tbody>
          {data.universities.filter((u) => air.includes(u) || u.groupName).map((u) => (
            <tr key={u.id}><td><input type="checkbox" checked={picked[u.id] ?? !!u.groupName} onChange={(e) => setPicked({ ...picked, [u.id]: e.target.checked })} /></td><td>{u.name}</td><td>{u.groupName ?? "none"}</td></tr>
          ))}
        </tbody></table>
        <button className="btn sm" style={{ marginTop: 10 }} onClick={async () => {
          const rows = data.universities.filter((u) => air.includes(u) || u.groupName);
          for (const u of rows) { const on = picked[u.id] ?? !!u.groupName; await post({ op: "group", universityId: u.id, groupName: on ? group : null }, "Group saved."); }
        }}>Save group</button>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ marginTop: 0 }}>2. Focal persons who may see all campuses</h2>
        <table><thead><tr><th>Name</th><th>University</th><th>All campuses</th></tr></thead><tbody>
          {data.focals.map((f) => (
            <tr key={f.id}><td>{f.name ?? f.email}</td><td>{f.university?.name ?? "none"}</td>
              <td><input type="checkbox" disabled={!f.university?.groupName} checked={f.groupWide} onChange={(e) => post({ op: "groupWide", userId: f.id, value: e.target.checked }, "Saved.")} />{!f.university?.groupName && <span className="tiny muted"> set the group first</span>}</td></tr>
          ))}
        </tbody></table>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ marginTop: 0 }}>3. Duplicate campuses</h2>
        {data.duplicates.length === 0 && <p className="muted" style={{ margin: 0 }}>No duplicate campus names found.</p>}
        {data.duplicates.map((d) => (
          <div key={d.universityId} style={{ marginBottom: 12 }}>
            <b>{d.university}</b>
            {d.campuses.map((c) => (
              <div key={c.id} style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 6 }}>
                <span style={{ minWidth: 260 }}>{c.name} ({c._count.profiles} students, {c._count.departments} departments)</span>
                <select defaultValue="" onChange={(e) => { if (e.target.value && confirm(`Move everything from "${c.name}" into the chosen campus and delete "${c.name}"?`)) post({ op: "merge", fromId: c.id, intoId: e.target.value }, "Merged."); e.target.value = ""; }}>
                  <option value="">Merge into…</option>
                  {d.campuses.filter((x) => x.id !== c.id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>4. Students with no campus</h2>
        <p className="muted">{data.noCampus} students have no campus record. This links those who typed a campus name at sign-up to the matching campus.</p>
        <button className="btn sm" onClick={() => post({ op: "relink" }, "Done.")}>Link students to campuses</button>
        <p className="muted" style={{ marginTop: 14 }}>Students who never typed a campus: in a university row with only one campus record, they belong to that campus.</p>
        <button className="btn sm" onClick={async () => {
          setMsg("");
          try {
            const pv = await api<{ linked: number }>("/api/admin/campus-cleanup", { method: "POST", body: { op: "fillCampus", dryRun: true } });
            if (!confirm(`Put ${pv.linked} students with no campus into the single campus of their university row?`)) return;
            await post({ op: "fillCampus" }, "Done.");
          } catch (e) { setMsg((e as Error).message); }
        }}>Fill campus for students with none</button>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h2 style={{ marginTop: 0 }}>5. Same place listed more than once</h2>
        <p className="muted">These rows have the same campus under another spelling (for example Air University E-9, Islamabad and Main Campus). Each one is merged into the biggest row for that campus: students, staff, departments and notices move over and the extra row is deleted. Students with the same roll number in both rows stop the merge and nothing changes.</p>
        {data.suggestions.length === 0 && <p className="muted" style={{ margin: 0 }}>Nothing to merge.</p>}
        {data.suggestions.length > 0 && (
          <table><thead><tr><th>Row to remove</th><th>Students</th><th>Merge into</th><th></th></tr></thead><tbody>
            {data.suggestions.map((x) => (
              <tr key={x.fromId}><td>{x.from}</td><td>{x.students}</td><td>{x.into}</td>
                <td><button className="btn sm" onClick={async () => {
                  setMsg("");
                  try {
                    const pv = await api<MergeInfo>("/api/admin/campus-cleanup", { method: "POST", body: { op: "mergeUniversity", fromId: x.fromId, intoId: x.intoId, dryRun: true } });
                    if (pv.rollClashes.length) { setMsg(`Cannot merge "${x.from}": same roll number in both rows (${pv.rollClashes.slice(0, 5).join(", ")}).`); return; }
                    if (!confirm(`Move ${pv.students} students and ${pv.accounts} accounts from "${pv.from}" into "${pv.into}", then delete "${pv.from}"?`)) return;
                    const r = await api<MergeInfo>("/api/admin/campus-cleanup", { method: "POST", body: { op: "mergeUniversity", fromId: x.fromId, intoId: x.intoId } });
                    setMsg(`Merged. ${r.students} students moved into ${r.into}.`); reload();
                  } catch (e) { setMsg((e as Error).message); }
                }}>Merge</button></td></tr>
            ))}
          </tbody></table>
        )}

        <h3 style={{ marginBottom: 6 }}>Merge any two rows yourself</h3>
        <p className="muted" style={{ marginTop: 0 }}>For rows the list above does not catch, for example a college under a second spelling. You see how many students move before anything changes.</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <select value={mFrom} onChange={(e) => setMFrom(e.target.value)}><option value="">Row to remove…</option>{data.universities.filter((u) => u.groupName).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
          <span>into</span>
          <select value={mInto} onChange={(e) => setMInto(e.target.value)}><option value="">Keep this row…</option>{data.universities.filter((u) => u.groupName && u.id !== mFrom).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
          <button className="btn sm" disabled={!mFrom || !mInto} onClick={async () => {
            setMsg("");
            try {
              const pv = await api<MergeInfo>("/api/admin/campus-cleanup", { method: "POST", body: { op: "mergeUniversity", fromId: mFrom, intoId: mInto, dryRun: true } });
              if (pv.rollClashes.length) { setMsg(`Cannot merge "${pv.from}": same roll number in both rows (${pv.rollClashes.slice(0, 5).join(", ")}).`); return; }
              if (!confirm(`Move ${pv.students} students and ${pv.accounts} accounts from "${pv.from}" into "${pv.into}", then delete "${pv.from}"?`)) return;
              const r = await api<MergeInfo>("/api/admin/campus-cleanup", { method: "POST", body: { op: "mergeUniversity", fromId: mFrom, intoId: mInto } });
              setMsg(`Merged. ${r.students} students moved into ${r.into}.`); setMFrom(""); setMInto(""); reload();
            } catch (e) { setMsg((e as Error).message); }
          }}>Merge</button>
        </div>
      </div>
    </Page>
  );
}
