"use client";
import { useState } from "react";
import { api } from "@/components/api";
import { Page, Card, useApi, Loading, Table, Pill, fmtDate } from "@/components/ui";

type Member = { id: string; name: string | null; email: string | null; role: string; designation: string | null; status: string; lastSeenAt: string | null; totpEnabled: boolean; mustChangePassword: boolean; campus: { name: string } | null; department: { name: string } | null };
type Data = { team: Member[]; campuses: { id: string; name: string; departments: { id: string; name: string }[] }[]; canMakeDean: boolean };

/** Team access: the focal person creates the Head of Department and Dean accounts of their own university. */
export default function Team() {
  const { data, error, reload } = useApi<Data>("/api/university/staff");
  const [kind, setKind] = useState<"HOD" | "DEAN">("HOD");
  const [campus, setCampus] = useState("");
  const [note, setNote] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const depts = data?.campuses.find((c) => c.id === campus)?.departments ?? [];

  const act = async (id: string, action: string, ask?: string) => {
    if (ask && !window.confirm(ask)) return;
    try {
      const r = await api<{ tempPassword?: string }>("/api/university/staff", { method: "PATCH", body: { id, action } });
      setNote({ tone: "ok", text: r.tempPassword ? `New temporary password: ${r.tempPassword}. Share it privately. It is shown once and must be changed at first sign-in.` : "Done." });
      reload();
    } catch (e) { setNote({ tone: "bad", text: (e as Error).message }); }
  };

  return (
    <Page title="Team access" sub="Create sign-in accounts for your Heads of Department and your Dean, so they can see their own results.">
      {!data ? <Loading error={error} /> : (
        <>
          <div className="grid g2" style={{ alignItems: "start" }}>
            <Card title="Who can see what">
              <Table rows={[
                ["Head of Department", "Only the students of their own department", "You can create"],
                ["Dean", "All students of your university campus, all departments", data.canMakeDean ? "You can create" : "University focal person only"],
                ["Vice Chancellor, Director QEC", "Whole university, report views", "Only the NSCT super admin"],
              ]} cols={[["Account", (r) => <b>{r[0]}</b>], ["Sees", (r) => r[1]], ["Created by", (r) => <Pill tone={r[2] === "Only the NSCT super admin" ? "grey" : undefined}>{r[2]}</Pill>]]} />
              <p className="tiny muted" style={{ margin: "10px 0 0" }}>Every account sees results only. Each person signs in with their email, changes the temporary password, then sets up two-factor sign-in with an authenticator app.</p>
            </Card>
            <Card title="Add an account">
              <form onSubmit={async (e) => {
                e.preventDefault(); const el = e.currentTarget; const fd = new FormData(el); setBusy(true);
                try {
                  const r = await api<{ tempPassword: string }>("/api/university/staff", { body: { name: fd.get("name"), email: fd.get("email"), kind, campusId: fd.get("campusId") || undefined, departmentId: fd.get("departmentId") || undefined } });
                  setNote({ tone: "ok", text: `Account created. Temporary password: ${r.tempPassword}. Share it privately with the person. It is shown once and must be changed at first sign-in.` });
                  el.reset(); setCampus(""); reload();
                } catch (er) { setNote({ tone: "bad", text: (er as Error).message }); }
                setBusy(false);
              }} style={{ display: "grid", gap: 10 }}>
                <label className="f">Account type
                  <select value={kind} onChange={(e) => setKind(e.target.value as "HOD" | "DEAN")}>
                    <option value="HOD">Head of Department</option>
                    {data.canMakeDean && <option value="DEAN">Dean</option>}
                  </select>
                </label>
                <label className="f">Full name<input name="name" required placeholder="Dr. Full Name" /></label>
                <label className="f">Official email<input name="email" type="email" required placeholder="name@university.edu.pk" /></label>
                {kind === "HOD" && (
                  <>
                    <label className="f">Campus<select name="campusId" required value={campus} onChange={(e) => setCampus(e.target.value)}><option value="">Choose</option>{data.campuses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
                    <label className="f">Department<select name="departmentId" required defaultValue=""><option value="">Choose</option>{depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
                  </>
                )}
                <button className="btn" type="submit" disabled={busy}>{busy ? "Creating..." : "Create account"}</button>
              </form>
            </Card>
          </div>
          {note && <div className={note.tone === "ok" ? "notice info" : "notice bad"} style={{ margin: "14px 0" }}>{note.text}</div>}
          <Card title={`Your team (${data.team.length})`} style={{ marginTop: 14 }}>
            <Table rows={data.team} empty="No accounts yet. Add the first Head of Department on the right." cols={[
              ["Person", (m) => <><b>{m.name}</b><div className="tiny muted">{m.email}</div></>],
              ["Post", (m) => m.designation ?? m.role],
              ["Scope", (m) => (m.department ? `${m.department.name}${m.campus ? `, ${m.campus.name}` : ""}` : "Whole university")],
              ["Status", (m) => <Pill tone={m.status === "BLOCKED" ? "bad" : undefined}>{m.status === "ACTIVE" ? (m.mustChangePassword ? "invited" : "active") : m.status.toLowerCase()}</Pill>],
              ["2FA", (m) => (m.totpEnabled ? "On" : "Not yet")],
              ["Last seen", (m) => fmtDate(m.lastSeenAt)],
              ["", (m) => <div className="row">
                <button className="btn sm sec" onClick={() => act(m.id, "resetPassword", "Give this person a new temporary password?")}>New password</button>
                {m.totpEnabled && <button className="btn sm ghost" onClick={() => act(m.id, "reset2fa", "Reset two-factor sign-in for this person?")}>Reset 2FA</button>}
                {m.status === "BLOCKED" ? <button className="btn sm ghost" onClick={() => act(m.id, "unblock")}>Unblock</button> : <button className="btn sm ghost" onClick={() => act(m.id, "block", "Block this account?")}>Block</button>}
              </div>],
            ]} />
          </Card>
        </>
      )}
    </Page>
  );
}
