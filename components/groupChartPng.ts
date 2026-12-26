/** Draws a department, campus, program or university chart as a PNG and saves it, so it can go into a report or slides. */
export type PngGroup = { name: string; registered: number; appeared: number; avgBest: number | null; avgPercentile: number | null; readyPct: number; bands: { Ready: number; "Almost ready": number; "Needs work": number; "Not started": number } };

export function downloadGroupChartPng(rows: PngGroup[], noun: string, title: string, filter: string, file: string) {
  const BLUE = "#1D55CC", GREEN = "#13A47F", INK = "#14213D", MUTED = "#5B6678", LINE = "#E3E8F0";
  const BANDS: [keyof PngGroup["bands"], string][] = [["Ready", GREEN], ["Almost ready", "#F2B84B"], ["Needs work", "#D9534F"], ["Not started", "#C9D1DE"]];
  const S = 2, W = 1560, left = 400, rowH = 46, top = 124, pad = 28;
  const H = top + rows.length * rowH + 60;
  const c = document.createElement("canvas");
  c.width = W * S; c.height = H * S;
  const g = c.getContext("2d")!;
  g.scale(S, S);
  g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
  const fit = (t: string, w: number) => { if (g.measureText(t).width <= w) return t; while (t.length > 3 && g.measureText(t + "...").width > w) t = t.slice(0, -1); return t.trim() + "..."; };
  g.fillStyle = INK; g.font = "700 22px Arial"; g.fillText(title, pad, 40);
  g.fillStyle = MUTED; g.font = "13px Arial";
  g.fillText(`TayariHub, NSCT 2027 mock tests${filter ? `. ${filter}` : ""}. ${new Date().toLocaleDateString("en-GB")}`, pad, 62);
  const colW = (W - left - pad - 48) / 3;
  const x1 = left, x2 = left + colW + 24, x3 = left + 2 * (colW + 24);
  g.font = "700 13px Arial"; g.fillStyle = INK; g.fillText(noun, pad, 100);
  const head = (x: number, col: string, t: string) => { g.fillStyle = col; g.fillRect(x, 89, 12, 12); g.fillStyle = INK; g.font = "600 13px Arial"; g.fillText(t, x + 18, 100); };
  head(x1, BLUE, "Students who appeared"); head(x2, GREEN, "Average national percentile (0 to 100)");
  g.fillStyle = INK; g.font = "600 13px Arial"; g.fillText("Readiness of registered students", x3, 100);
  const maxN = Math.max(1, ...rows.map((r) => r.appeared));
  rows.forEach((r, i) => {
    const y = top + i * rowH;
    g.strokeStyle = LINE; g.beginPath(); g.moveTo(pad, y); g.lineTo(W - pad, y); g.stroke();
    const small = r.appeared < 20;
    g.globalAlpha = small ? 0.55 : 1;
    g.fillStyle = INK; g.font = "600 14px Arial"; g.fillText(fit(r.name, left - pad - 16), pad, y + 20);
    g.fillStyle = MUTED; g.font = "11px Arial"; g.fillText(`${r.registered} registered, avg best ${r.avgBest ?? "-"}%${small ? ", small group (under 20)" : ""}`, pad, y + 37);
    const bar = (x: number, v: number, max: number, col: string, label: string) => {
      const w = Math.max(2, (colW - 60) * (v / max));
      g.fillStyle = col; g.fillRect(x, y + 11, w, 22);
      g.fillStyle = INK; g.font = "700 13px Arial"; g.fillText(label, x + w + 8, y + 27);
    };
    bar(x1, r.appeared, maxN, BLUE, String(r.appeared));
    if (r.avgPercentile == null) { g.fillStyle = MUTED; g.font = "13px Arial"; g.fillText("No mock yet", x2, y + 27); }
    else bar(x2, r.avgPercentile, 100, GREEN, String(r.avgPercentile));
    const tot = BANDS.reduce((a, [k]) => a + r.bands[k], 0) || 1;
    const bw = colW - 80; let x = x3;
    for (const [k, col] of BANDS) { const w = (bw * r.bands[k]) / tot; if (w > 0) { g.fillStyle = col; g.fillRect(x, y + 11, Math.max(1, w - 2), 22); x += w; } }
    g.fillStyle = INK; g.font = "700 13px Arial"; g.fillText(`${r.readyPct}% ready`, x3 + bw + 8, y + 27);
    g.globalAlpha = 1;
  });
  const ly = top + rows.length * rowH + 30;
  let lx = pad; g.font = "12px Arial";
  for (const [k, col] of BANDS) { g.fillStyle = col; g.fillRect(lx, ly - 10, 12, 12); g.fillStyle = MUTED; g.fillText(k, lx + 18, ly); lx += 28 + g.measureText(k).width + 14; }
  g.fillStyle = MUTED; g.fillText("Ready means a best mock score of 70% or more.", lx + 10, ly);
  c.toBlob((b) => {
    if (!b) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b); a.download = file; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, "image/png");
}
