"use client";
import { useEffect, useRef, useState } from "react";
import { useApi } from "@/components/ui";

type R = { ready: boolean; firstName?: string; readiness?: number; band?: string; rank?: number; active?: number; topPct?: number; university?: string; uniRank?: number; uniActive?: number };

/** Shows the student's position and lets them download a card to share. */
export default function RankCard() {
  const { data } = useApi<R>("/api/me/rank", []);
  const ref = useRef<HTMLCanvasElement>(null);
  const [name, setName] = useState(false);
  const d = data?.ready ? data : null;

  useEffect(() => {
    const c = ref.current; if (!c || !d) return;
    const g = c.getContext("2d"); if (!g) return;
    const W = 1080, H = 1080; c.width = W; c.height = H;
    const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, "#063a2d"); bg.addColorStop(1, "#13896a"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = "rgba(255,255,255,.06)"; g.beginPath(); g.arc(W - 90, 120, 320, 0, 7); g.fill(); g.beginPath(); g.arc(120, H - 60, 260, 0, 7); g.fill();
    g.textAlign = "center"; g.fillStyle = "#FFC845"; g.font = "700 34px sans-serif"; g.fillText("NSCT 2027 READINESS", W / 2, 120);
    g.fillStyle = "#fff"; g.font = "600 40px sans-serif"; g.fillText(name && d.firstName ? d.firstName : "My position", W / 2, 190);
    g.font = "800 230px sans-serif"; g.fillStyle = "#fff"; g.fillText(`Top ${d.topPct}%`, W / 2, 470);
    g.font = "500 40px sans-serif"; g.fillStyle = "rgba(255,255,255,.85)"; g.fillText(`Rank ${d.rank} of ${d.active} students practising`, W / 2, 540);
    const box = (x: number, t: string, v: string) => { g.fillStyle = "rgba(255,255,255,.12)"; g.beginPath(); g.roundRect(x, 620, 440, 190, 24); g.fill(); g.fillStyle = "rgba(255,255,255,.75)"; g.font = "500 28px sans-serif"; g.fillText(t, x + 220, 675); g.fillStyle = "#fff"; g.font = "800 66px sans-serif"; g.fillText(v, x + 220, 765); };
    box(80, "Readiness score", `${d.readiness}/100`); box(560, "In my university", `${d.uniRank} of ${d.uniActive}`);
    g.fillStyle = "#FFC845"; g.font = "700 40px sans-serif"; g.fillText(d.band ?? "", W / 2, 885);
    g.fillStyle = "#fff"; g.font = "700 44px sans-serif"; g.fillText("Practise free at tayarihub.sim-fusion.com", W / 2, 980);
    g.fillStyle = "rgba(255,255,255,.6)"; g.font = "400 24px sans-serif"; g.fillText("Practice estimate, not an official NSCT result", W / 2, 1028);
  }, [d, name]);

  if (!data) return null;
  if (!d) return <div className="card" style={{ marginBottom: 16 }}><b>My position</b><p className="small muted" style={{ margin: "6px 0 0" }}>Take a mock test or some practice to see your rank among all students and get a card to share.</p></div>;
  if ((d.topPct ?? 100) > 60) return <div className="card" style={{ marginBottom: 16 }}><b>My position: rank {d.rank} of {d.active}</b><p className="small muted" style={{ margin: "6px 0 0" }}>Every mock and practice session moves you up. Your shareable card appears once you reach the top 60%.</p></div>;
  const save = () => { const a = document.createElement("a"); a.download = "my-nsct-position.png"; a.href = ref.current!.toDataURL("image/png"); a.click(); };
  const text = `I am in the top ${d.topPct}% of students practising for NSCT 2027 on TayariHub. Practise free: https://tayarihub.sim-fusion.com`;
  return (
    <div className="card" style={{ marginBottom: 16, display: "flex", gap: 18, flexWrap: "wrap", alignItems: "center" }}>
      <canvas ref={ref} style={{ width: 260, height: 260, borderRadius: 14, boxShadow: "0 6px 18px rgba(0,0,0,.18)" }} />
      <div style={{ flex: 1, minWidth: 240 }}>
        <b style={{ fontSize: 18 }}>My position: top {d.topPct}%</b>
        <p className="small muted" style={{ margin: "6px 0 10px" }}>Rank {d.rank} of {d.active} students practising. In {d.university || "your university"}: {d.uniRank} of {d.uniActive}.</p>
        <label className="small" style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 10 }}><input type="checkbox" checked={name} onChange={(e) => setName(e.target.checked)} /> Show my first name on the card</label>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn sm" onClick={save}>Download card</button>
          <a className="btn sm sec" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(text)}`}>Share on WhatsApp</a>
          <a className="btn sm sec" target="_blank" rel="noreferrer" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent("https://tayarihub.sim-fusion.com")}`}>Share on LinkedIn</a>
        </div>
      </div>
    </div>
  );
}
