"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

type Tab = "sql" | "subnet" | "bigo";

export default function Tools() {
  const [tab, setTab] = useState<Tab>("sql");
  return (
    <div className="tl">
      <style>{CSS}</style>
      <header className="tl-top"><Link href="/" className="tl-brand"><img src="/tayari-icon.png" alt="" width="32" height="32" /><b>Tayari<em>Hub</em></b></Link><div><Link href="/try" className="tl-l">Free trial</Link><Link href="/signup" className="tl-reg">Register free</Link></div></header>
      <section className="tl-hero"><span>FREE PRACTICE TOOLS</span><h1>Practice the way the NSCT asks</h1><p>Hands on tools for Databases, Networks and Algorithms. They run in your browser, need no login and save nothing.</p></section>
      <nav className="tl-tabs">
        {([["sql", "🗄️ SQL practice"], ["subnet", "🌐 Subnetting"], ["bigo", "⏱ Big-O quiz"]] as [Tab, string][]).map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}
      </nav>
      <main className="tl-main">{tab === "sql" ? <Sql /> : tab === "subnet" ? <Subnet /> : <BigO />}</main>
      <footer className="tl-foot">Want mock tests, weak topic reports and a study plan? <Link href="/signup">Register free</Link></footer>
    </div>
  );
}

/* ---------- SQL ---------- */
const SEED = `
CREATE TABLE students(id INTEGER PRIMARY KEY, name TEXT, dept TEXT, cgpa REAL);
CREATE TABLE courses(code TEXT PRIMARY KEY, title TEXT, credits INTEGER);
CREATE TABLE enrollments(student_id INTEGER, course_code TEXT, marks INTEGER);
INSERT INTO students VALUES (1,'Ayesha','CS',3.6),(2,'Bilal','CS',2.9),(3,'Chaudhry','SE',3.2),(4,'Dua','SE',3.9),(5,'Ehsan','AI',3.4),(6,'Fatima','AI',2.7),(7,'Gul','CS',3.8);
INSERT INTO courses VALUES ('CS101','Programming',3),('CS201','Data Structures',3),('CS301','Databases',3),('CS401','Networks',2);
INSERT INTO enrollments VALUES (1,'CS101',88),(1,'CS201',91),(2,'CS101',61),(2,'CS301',55),(3,'CS201',74),(3,'CS301',82),(4,'CS101',95),(4,'CS201',90),(4,'CS301',93),(5,'CS101',70),(5,'CS401',66),(6,'CS301',48),(7,'CS201',85),(7,'CS401',79);
`;
const CH: { q: string; ref: string; hint: string }[] = [
  { q: "List the names of all students in the CS department.", ref: "SELECT name FROM students WHERE dept='CS'", hint: "Use WHERE dept = 'CS'." },
  { q: "Show the name and cgpa of students with cgpa above 3.5.", ref: "SELECT name, cgpa FROM students WHERE cgpa > 3.5", hint: "Filter with WHERE cgpa > 3.5." },
  { q: "Count how many students are in each department. Show dept and the count.", ref: "SELECT dept, COUNT(*) FROM students GROUP BY dept", hint: "GROUP BY dept with COUNT(*)." },
  { q: "Show the average marks for each course code.", ref: "SELECT course_code, AVG(marks) FROM enrollments GROUP BY course_code", hint: "GROUP BY course_code and use AVG(marks)." },
  { q: "Show student names with the titles of the courses they take (use a join).", ref: "SELECT s.name, c.title FROM students s JOIN enrollments e ON e.student_id=s.id JOIN courses c ON c.code=e.course_code", hint: "Join students, enrollments and courses on their keys." },
  { q: "Find the names of students who are not enrolled in any course.", ref: "SELECT name FROM students WHERE id NOT IN (SELECT student_id FROM enrollments)", hint: "Use NOT IN with a subquery, or a LEFT JOIN with IS NULL." },
  { q: "Show departments whose average cgpa is above 3.3.", ref: "SELECT dept FROM students GROUP BY dept HAVING AVG(cgpa) > 3.3", hint: "Use GROUP BY with HAVING." },
  { q: "Show the name of the student with the highest cgpa.", ref: "SELECT name FROM students WHERE cgpa = (SELECT MAX(cgpa) FROM students)", hint: "Compare with (SELECT MAX(cgpa) FROM students)." },
];
type Cell = string | number | null;
type SqlJs = { Database: new () => { exec: (s: string) => { columns: string[]; values: Cell[][] }[]; run: (s: string) => void } };

function Sql() {
  const dbRef = useRef<InstanceType<SqlJs["Database"]> | null>(null);
  const [ready, setReady] = useState<"load" | "ok" | "fail">("load");
  const [n, setN] = useState(0);
  const [sql, setSql] = useState("");
  const [out, setOut] = useState<{ cols: string[]; rows: Cell[][] } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [hint, setHint] = useState(false);
  const [done, setDone] = useState<boolean[]>(CH.map(() => false));

  useEffect(() => {
    const base = "https://cdn.jsdelivr.net/npm/sql.js@1.10.3/dist/";
    const w = window as unknown as { initSqlJs?: (c: object) => Promise<SqlJs> };
    const go = async () => { try { const S = await w.initSqlJs!({ locateFile: (f: string) => base + f }); const d = new S.Database(); d.run(SEED); dbRef.current = d; setReady("ok"); } catch { setReady("fail"); } };
    if (w.initSqlJs) { go(); return; }
    const s = document.createElement("script"); s.src = base + "sql-wasm.js"; s.onload = go; s.onerror = () => setReady("fail"); document.head.appendChild(s);
  }, []);

  const norm = (r: { values: Cell[][] }[]) => JSON.stringify((r[0]?.values ?? []).map((row) => row.map((v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v))).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))));
  const run = () => {
    const d = dbRef.current; if (!d) return;
    setMsg(null);
    try {
      if (/\b(drop|delete|update|insert|alter|create|attach|pragma)\b/i.test(sql)) throw new Error("Only SELECT queries are allowed here.");
      const r = d.exec(sql);
      setOut(r[0] ? { cols: r[0].columns, rows: r[0].values } : { cols: [], rows: [] });
      const ok = norm(r) === norm(d.exec(CH[n].ref));
      setMsg(ok ? { ok: true, t: "Correct. Your result matches the expected result." } : { ok: false, t: "The query runs, but the result is not what the question asks. Check the columns and rows." });
      if (ok) setDone((p) => p.map((v, i) => (i === n ? true : v)));
    } catch (e) { setOut(null); setMsg({ ok: false, t: (e as Error).message }); }
  };
  const pick = (i: number) => { setN(i); setSql(""); setOut(null); setMsg(null); setHint(false); };
  const solved = done.filter(Boolean).length;

  return (
    <div className="tl-card">
      <div className="tl-head"><div><h2>SQL practice</h2><p>Write a query for each question. Your result is checked against the expected result.</p></div><div className="tl-badge">{solved} / {CH.length} solved</div></div>
      {ready === "load" && <p className="tl-mut">Loading the SQL engine...</p>}
      {ready === "fail" && <div className="tl-bad">The SQL engine could not load. Check your internet connection and refresh the page.</div>}
      {ready === "ok" && (<>
        <div className="tl-chips">{CH.map((_, i) => <button key={i} className={(n === i ? "cur " : "") + (done[i] ? "ok" : "")} onClick={() => pick(i)}>{i + 1}</button>)}</div>
        <div className="tl-q"><b>Question {n + 1}.</b> {CH[n].q}</div>
        <details className="tl-schema"><summary>Show the tables</summary><pre>{"students(id, name, dept, cgpa)\ncourses(code, title, credits)\nenrollments(student_id, course_code, marks)"}</pre></details>
        <textarea value={sql} onChange={(e) => setSql(e.target.value)} placeholder="SELECT ..." spellCheck={false} onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") run(); }} />
        <div className="tl-act"><button className="tl-go" onClick={run} disabled={!sql.trim()}>Run query</button><button className="tl-sec" onClick={() => setHint(!hint)}>{hint ? "Hide hint" : "Show hint"}</button>{done[n] && n < CH.length - 1 && <button className="tl-sec" onClick={() => pick(n + 1)}>Next question →</button>}</div>
        {hint && <div className="tl-hint">💡 {CH[n].hint}</div>}
        {msg && <div className={msg.ok ? "tl-good" : "tl-bad"}>{msg.t}</div>}
        {out && out.cols.length > 0 && <div className="tl-tw"><table><thead><tr>{out.cols.map((c) => <th key={c}>{c}</th>)}</tr></thead><tbody>{out.rows.slice(0, 50).map((r, i) => <tr key={i}>{r.map((v, k) => <td key={k}>{String(v)}</td>)}</tr>)}</tbody></table></div>}
      </>)}
    </div>
  );
}

/* ---------- Subnetting ---------- */
const toNum = (ip: string) => { const p = ip.trim().split("."); if (p.length !== 4 || p.some((x) => !/^\d{1,3}$/.test(x) || +x > 255)) return null; return ((+p[0] << 24) >>> 0) + (+p[1] << 16) + (+p[2] << 8) + +p[3]; };
const toIp = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
function calc(ip: string, cidr: number) {
  const a = toNum(ip); if (a == null || cidr < 0 || cidr > 32) return null;
  const mask = cidr === 0 ? 0 : (0xffffffff << (32 - cidr)) >>> 0;
  const net = (a & mask) >>> 0, bc = (net | (~mask >>> 0)) >>> 0;
  const hosts = cidr >= 31 ? (cidr === 32 ? 1 : 2) : Math.pow(2, 32 - cidr) - 2;
  return { mask: toIp(mask), net: toIp(net), bc: toIp(bc), first: cidr >= 31 ? toIp(net) : toIp(net + 1), last: cidr >= 31 ? toIp(bc) : toIp(bc - 1), hosts, wild: toIp(~mask >>> 0) };
}
function Subnet() {
  const [ip, setIp] = useState("192.168.10.77"); const [cidr, setCidr] = useState(26);
  const r = useMemo(() => calc(ip, cidr), [ip, cidr]);
  const mk = () => { const c = 20 + Math.floor(Math.random() * 11); const o = [10 + Math.floor(Math.random() * 200), Math.floor(Math.random() * 255), Math.floor(Math.random() * 255), 1 + Math.floor(Math.random() * 253)]; return { ip: o.join("."), c }; };
  const [qz, setQz] = useState(mk); const [kind, setKind] = useState<"net" | "hosts">("net"); const [ans, setAns] = useState(""); const [res, setRes] = useState<{ ok: boolean; t: string } | null>(null);
  const truth = calc(qz.ip, qz.c)!;
  const check = () => { const want = kind === "net" ? truth.net : String(truth.hosts); const ok = ans.trim() === want; setRes({ ok, t: ok ? "Correct." : `Not quite. The answer is ${want}.` }); };
  const next = () => { setQz(mk()); setAns(""); setRes(null); setKind(Math.random() < 0.5 ? "net" : "hosts"); };
  return (
    <div className="tl-card">
      <div className="tl-head"><div><h2>Subnet calculator</h2><p>Type an IPv4 address and a prefix length to see the network details.</p></div></div>
      <div className="tl-row"><label>IP address<input value={ip} onChange={(e) => setIp(e.target.value)} /></label><label>Prefix /{cidr}<input type="range" min={8} max={32} value={cidr} onChange={(e) => setCidr(+e.target.value)} /></label></div>
      {r ? <div className="tl-grid">{([["Subnet mask", r.mask], ["Wildcard mask", r.wild], ["Network address", r.net], ["Broadcast address", r.bc], ["First usable host", r.first], ["Last usable host", r.last], ["Usable hosts", String(r.hosts)]] as [string, string][]).map(([k, v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}</div> : <div className="tl-bad">Enter a valid IPv4 address such as 192.168.1.10.</div>}
      <div className="tl-quiz"><h3>Practice question</h3>
        <p>{kind === "net" ? <>What is the <b>network address</b> of <code>{qz.ip}/{qz.c}</code>?</> : <>How many <b>usable hosts</b> are in <code>{qz.ip}/{qz.c}</code>?</>}</p>
        <div className="tl-act"><input value={ans} onChange={(e) => setAns(e.target.value)} placeholder={kind === "net" ? "for example 10.0.0.0" : "for example 62"} onKeyDown={(e) => e.key === "Enter" && check()} /><button className="tl-go" onClick={check} disabled={!ans.trim()}>Check</button><button className="tl-sec" onClick={next}>New question</button></div>
        {res && <div className={res.ok ? "tl-good" : "tl-bad"}>{res.t}</div>}
      </div>
    </div>
  );
}

/* ---------- Big-O ---------- */
const OPT = ["O(1)", "O(log n)", "O(n)", "O(n log n)", "O(n²)", "O(2ⁿ)"];
const BQ: { code: string; a: number; why: string }[] = [
  { code: "function f(a) { return a[0]; }", a: 0, why: "One step no matter how long the array is." },
  { code: "for (i = 0; i < n; i++) { sum += a[i]; }", a: 2, why: "One pass over n items." },
  { code: "for (i = 0; i < n; i++)\n  for (j = 0; j < n; j++)\n    count++;", a: 4, why: "A loop inside a loop gives n times n." },
  { code: "while (n > 1) { n = n / 2; }", a: 1, why: "n is halved each time, so about log n steps." },
  { code: "binarySearch(sortedArray, x)", a: 1, why: "Binary search halves the range every step." },
  { code: "mergeSort(a)", a: 3, why: "Splits log n times and merges n items at each level." },
  { code: "for (i = 0; i < n; i++)\n  for (j = i; j < n; j++)\n    work();", a: 4, why: "About n squared over 2 steps, which is still O(n²)." },
  { code: "function fib(n) { return n < 2 ? n : fib(n-1) + fib(n-2); }", a: 5, why: "Each call makes two more calls, so the work doubles." },
  { code: "for (i = 1; i < n; i *= 2) { work(); }", a: 1, why: "i doubles each time, so log n iterations." },
  { code: "hashMap.get(key)  // average case", a: 0, why: "A hash lookup takes constant time on average." },
  { code: "for (i = 0; i < n; i++) {\n  for (j = 1; j < n; j *= 2) work();\n}", a: 3, why: "n times log n." },
  { code: "a.sort(); then scan once for duplicates", a: 3, why: "Sorting costs n log n and dominates the single scan." },
];
function BigO() {
  const [order] = useState(() => [...BQ.keys()].sort(() => Math.random() - 0.5));
  const [i, setI] = useState(0); const [pick, setPick] = useState<number | null>(null); const [score, setScore] = useState(0);
  const q = BQ[order[i % order.length]];
  const choose = (k: number) => { if (pick != null) return; setPick(k); if (k === q.a) setScore((s) => s + 1); };
  return (
    <div className="tl-card">
      <div className="tl-head"><div><h2>Big-O quiz</h2><p>Choose the time complexity of each piece of code.</p></div><div className="tl-badge">{score} correct of {i + (pick != null ? 1 : 0)}</div></div>
      <pre className="tl-code">{q.code}</pre>
      <div className="tl-opts">{OPT.map((o, k) => <button key={o} onClick={() => choose(k)} className={pick == null ? "" : k === q.a ? "good" : k === pick ? "bad" : "dim"}>{o}</button>)}</div>
      {pick != null && <div className={pick === q.a ? "tl-good" : "tl-bad"}>{pick === q.a ? "Correct. " : `Not quite. The answer is ${OPT[q.a]}. `}{q.why}</div>}
      {pick != null && <div className="tl-act"><button className="tl-go" onClick={() => { setI(i + 1); setPick(null); }}>Next →</button></div>}
      <details className="tl-schema"><summary>Quick reference</summary><pre>{"O(1)        array index, hash lookup\nO(log n)     binary search, balanced tree\nO(n)         one loop, linear search\nO(n log n)   merge sort, heap sort\nO(n²)        nested loops, bubble sort\nO(2ⁿ)         naive recursion, subsets"}</pre></details>
    </div>
  );
}

const CSS = `
.tl{min-height:100vh;background:#F2F6F4;color:#13201A}.tl a{text-decoration:none;color:inherit}
.tl-top{display:flex;justify-content:space-between;align-items:center;padding:14px 22px;max-width:1000px;margin:0 auto}.tl-top>div{display:flex;gap:10px;align-items:center}
.tl-brand{display:flex;gap:10px;align-items:center;font-size:20px}.tl-brand em{font-style:normal;color:#E39A10}
.tl-l{font-weight:600;font-size:14px;padding:8px 12px}.tl-reg{background:#0B6E4F;color:#fff!important;padding:8px 16px;border-radius:999px;font-weight:600;font-size:14px}
.tl-hero{background:linear-gradient(135deg,#073b2e,#0f7a5c);color:#fff;text-align:center;padding:38px 20px 70px}.tl-hero span{font-size:12px;font-weight:700;letter-spacing:.1em;color:#FFC845}
.tl-hero h1{font-size:clamp(26px,5vw,40px);margin:10px 0}.tl-hero p{max-width:540px;margin:0 auto;opacity:.88;line-height:1.5}
.tl-tabs{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:-26px auto 0;padding:0 14px;position:relative}
.tl-tabs button{background:#fff;border:1px solid #D7E2DC;padding:12px 20px;border-radius:12px;font-weight:700;font-size:15px;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.08);color:#13201A}.tl-tabs button.on{background:#0B6E4F;color:#fff;border-color:#0B6E4F}
.tl-main{max-width:860px;margin:22px auto 40px;padding:0 14px}.tl-card{background:#fff;border:1px solid #DCE6E0;border-radius:18px;padding:22px;box-shadow:0 10px 28px rgba(7,59,46,.08)}
.tl-head{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;flex-wrap:wrap;margin-bottom:12px}.tl-head h2{margin:0 0 4px;font-size:22px}.tl-head p{margin:0;color:#5E6B64;font-size:14.5px}
.tl-badge{background:#E6F4EE;color:#0B6E4F;font-weight:700;padding:6px 12px;border-radius:999px;font-size:13px;white-space:nowrap}
.tl-chips{display:flex;gap:7px;margin:8px 0 14px;flex-wrap:wrap}.tl-chips button{width:36px;height:36px;border-radius:50%;border:1px solid #C9D5CF;background:#fff;font-weight:700;cursor:pointer}.tl-chips .cur{background:#0B6E4F;color:#fff;border-color:#0B6E4F}.tl-chips .ok{background:#D9F3E8;border-color:#0B7A5E}.tl-chips .cur.ok{background:#0B7A5E;color:#fff}
.tl-q{font-size:17px;line-height:1.5;margin-bottom:10px}.tl-schema{margin:8px 0}.tl-schema summary{cursor:pointer;color:#0B6E4F;font-weight:600;font-size:14px}
.tl-schema pre,.tl-code{background:#0f1f1a;color:#d7f5e8;padding:14px;border-radius:10px;overflow:auto;font-size:13.5px;line-height:1.55;margin:8px 0}.tl-code{font-size:15px}
.tl textarea{width:100%;min-height:110px;border:2px solid #D7E2DC;border-radius:12px;padding:12px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:14.5px;box-sizing:border-box;margin-top:6px}.tl textarea:focus,.tl input:focus{outline:none;border-color:#0B6E4F}
.tl-act{display:flex;gap:10px;margin:10px 0;flex-wrap:wrap;align-items:center}.tl-act input{flex:1;min-width:180px}
.tl-go{background:linear-gradient(180deg,#FFC845,#F5A623);color:#1E1A05;border:0;padding:11px 20px;border-radius:10px;font-weight:800;cursor:pointer;font-size:15px}.tl-go:disabled{opacity:.5;cursor:default}
.tl-sec{background:#EEF3F0;border:1px solid #D0DCD5;padding:10px 16px;border-radius:10px;font-weight:600;cursor:pointer;font-size:14.5px;color:#13201A}
.tl-good,.tl-bad,.tl-hint{padding:10px 14px;border-radius:10px;margin:10px 0;font-size:14.5px;line-height:1.5}.tl-good{background:#D9F3E8;color:#0A5C45}.tl-bad{background:#FBE0DC;color:#8A1F16}.tl-hint{background:#FFF4D6;color:#6B4A00}.tl-mut{color:#5E6B64}
.tl-tw{overflow:auto;border:1px solid #DCE6E0;border-radius:10px;margin-top:8px}.tl table{border-collapse:collapse;width:100%;font-size:14px}.tl th{background:#F2F6F4;text-align:left}.tl th,.tl td{padding:8px 12px;border-bottom:1px solid #E6EDE9}
.tl-row{display:flex;gap:16px;flex-wrap:wrap;margin:10px 0}.tl-row label{display:grid;gap:6px;font-weight:600;font-size:14px;flex:1;min-width:200px}.tl input{border:2px solid #D7E2DC;border-radius:10px;padding:10px 12px;font-size:15px;box-sizing:border-box}
.tl-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin:14px 0}.tl-grid div{background:#F4F8F6;border-radius:10px;padding:10px 14px}.tl-grid span{display:block;font-size:12.5px;color:#5E6B64}.tl-grid b{font-size:17px;font-family:ui-monospace,Menlo,monospace}
.tl-quiz{border-top:1px dashed #C9D5CF;margin-top:16px;padding-top:12px}.tl-quiz h3{margin:0 0 6px}.tl code{background:#EEF3F0;padding:2px 7px;border-radius:6px}
.tl-opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin:12px 0}.tl-opts button{padding:13px;border-radius:12px;border:2px solid #D7E2DC;background:#fff;font-weight:700;font-size:16px;cursor:pointer;color:#13201A}.tl-opts button:hover{border-color:#0B6E4F}
.tl-opts .good{background:#D9F3E8;border-color:#0B7A5E}.tl-opts .bad{background:#FBE0DC;border-color:#C2453A}.tl-opts .dim{opacity:.5}
.tl-foot{text-align:center;padding:10px 14px 40px;color:#5E6B64}.tl-foot a{color:#0B6E4F;font-weight:700}
`;
