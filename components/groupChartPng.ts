/** Draws a department, campus, program or university chart as a PNG and saves it, so it can go into a report or slides. */
export type PngGroup = { name: string; registered: number; appeared: number; avgPercentile: number | null; readyPct: number };

export function downloadGroupChartPng(rows: PngGroup[], noun: string, title: string, filter: string, file: string) {
  const BLUE = "#1D55CC", GREEN = "#13A47F", INK = "#14213D", MUTED = "#5B6678", LINE = "#E3E8F0";
  const S = 2, W = 1180, left = 400, rowH = 44, top = 118, pad = 28;
  const H = top + rows.length * rowH + 56;
  const c = document.createElement("canvas");
  c.width = W * S; c.height = H * S;
  const g = c.getContext("2d")!;
  g.scale(S, S);
  g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
  const fit = (t: string, w: number) => { if (g.measureText(t).width <= w) return t; while (t.length > 3 && g.measureText(t + "...").width > w) t = t.slice(0, -1); return t.trim() + "..."; };
  g.fillStyle = INK; g.font = "700 22px Arial"; g.fillText(title, pad, 40);
  g.fillStyle = MUTED; g.font = "13px Arial";
  g.fillText(`TayariHub, NSCT 2027 mock tests${filter ? `. ${filter}` : ""}. ${new Date().toLocaleDateString("en-GB")}`, pad, 62);
  // legend
  g.fillStyle = BLUE; g.fillRect(left, 82, 12, 12); g.fillStyle = INK; g.font = "600 13px Arial"; g.fillText("Students who appeared", left + 18, 93);
  g.fillStyle = GREEN; g.fillRect(left + 220, 82, 12, 12); g.fillStyle = INK; g.fillText("Average national percentile (0 to 100)", left + 238, 93);
  g.fillStyle = INK; g.font = "700 13px Arial"; g.fillText(noun, pad, 93);
  const colW = (W - left - pad - 24) / 2;
  const maxN = Math.max(1, ...rows.map((r) => r.appeared));
  rows.forEach((r, i) => {
    const y = top + i * rowH;
    g.strokeStyle = LINE; g.beginPath(); g.moveTo(pad, y); g.lineTo(W - pad, y); g.stroke();
    g.fillStyle = INK; g.font = "600 14px Arial"; g.fillText(fit(r.name, left - pad - 16), pad, y + 20);
    g.fillStyle = MUTED; g.font = "11px Arial"; g.fillText(`${r.registered} registered, ${r.readyPct}% ready`, pad, y + 36);
    const bar = (x: number, v: number, max: number, col: string, label: string) => {
      const w = Math.max(2, (colW - 60) * (v / max));
      g.fillStyle = col; g.fillRect(x, y + 10, w, 22);
      g.fillStyle = INK; g.font = "700 13px Arial"; g.fillText(label, x + w + 8, y + 26);
    };
    bar(left, r.appeared, maxN, BLUE, String(r.appeared));
    if (r.avgPercentile == null) { g.fillStyle = MUTED; g.font = "13px Arial"; g.fillText("No mock yet", left + colW + 24, y + 26); }
    else bar(left + colW + 24, r.avgPercentile, 100, GREEN, String(r.avgPercentile));
  });
  c.toBlob((b) => {
    if (!b) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b); a.download = file; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, "image/png");
}
