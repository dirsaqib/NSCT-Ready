"use client";
import Link from "next/link";
import StartButton from "@/components/StartButton";
import { Page, useApi, Loading, fmtDate } from "@/components/ui";
import { BLUEPRINTS, SUBJECTS } from "@/lib/syllabus";

type M = { n: number; unlocked: boolean; attempts: number; best: number | null; last: { id: string; score: number; submittedAt: string } | null };
type G = { key: string; name: string; weight: number; acc: number; gain: number; topics: string[] };
type Plan = { program: string | null; standardName: string | null; recognised: boolean; courses: { key: string; name: string; ready: boolean }[]; sectionOne: number; sectionTwo: number; sectionTwoReady: boolean; questions: number; minutes: number };
type Data = { plan: Plan; mocks: M[]; latest: { attemptId: string; label: string; score: number; subjects: G[]; study: G[]; skip: G[] } | null; uniQuestions: number };

const LEVEL = ["", "Paper 1", "Paper 2", "Paper 3"];
const tone = (p: number) => (p >= 90 ? "var(--brand)" : p >= 70 ? "#B7791F" : "var(--bad, #C2453A)");

/** Mock 1, 2 and 3: papers on the NSCT 2027 pattern, with clear guidance on what to study after each. */
export default function Mocks() {
  const { data, error } = useApi<Data>("/api/me/mocks");
  if (!data) return <Page title="Mock tests"><Loading error={error} /></Page>;
  const plan = data.plan;
  return (
    <Page title="Mock tests" sub={`Three papers on the NSCT 2027 pattern. Each paper has ${plan.questions} questions in ${plan.minutes} minutes. Finish one to open the next. Target: 70% or more.`}>
      <div className="card" style={{ marginBottom: 16, borderColor: plan.sectionTwoReady ? "var(--brand)" : "#B7791F" }}>
        <h3 style={{ marginTop: 0 }}>Your paper{plan.standardName ? `: ${plan.standardName}` : ""}</h3>
        <p className="small" style={{ margin: "4px 0" }}><b>Section I</b> has {plan.sectionOne} questions, five from each of the ten Computing Core courses.</p>
        {plan.sectionTwoReady
          ? <p className="small" style={{ margin: "4px 0" }}><b>Section II</b> has {plan.sectionTwo} questions, five from each of your three Domain Core courses: {plan.courses.map((c) => c.name).join(", ")}. This is the same shape as the real Part A on 23 and 24 January 2027: {plan.questions} questions, {plan.minutes} minutes, one correct answer each, no negative marking.</p>
          : plan.recognised
            ? <p className="small" style={{ margin: "4px 0" }}><b>Section II</b> for your programme is still being added ({plan.courses.filter((c) => !c.ready).map((c) => c.name).join(", ")}). Until it is ready your mock has Section I only: {plan.questions} questions in {plan.minutes} minutes. It will switch to the full {plan.sectionOne + 15} question paper by itself.</p>
            : <p className="small" style={{ margin: "4px 0", color: "var(--bad, #C2453A)" }}>We could not tell your programme{plan.program ? ` from "${plan.program}"` : ""}, so you only get Section I. <Link href="/profile">Choose your programme in your profile</Link> to get the Section II questions of your own programme.</p>}
        <p className="tiny muted" style={{ margin: "6px 0 0" }}>Part B of the real test is a separate 30-minute prompt-writing task. Practise it under <Link href="/partb">Part B practice</Link>.</p>
      </div>
      <div className="big3">
        {data.mocks.map((m) => (
          <div key={m.n} className="card" style={{ opacity: m.unlocked ? 1 : 0.6 }}>
            <div className="row between"><h2 style={{ margin: 0 }}>Mock {m.n}</h2><span className="pill">{LEVEL[m.n]}</span></div>
            {m.best == null
              ? <p className="small muted" style={{ margin: "4px 0 10px" }}>{m.unlocked ? "Not taken yet." : `Opens after you finish Mock ${m.n - 1}.`}</p>
              : <p className="small" style={{ margin: "4px 0 10px" }}>Best <b style={{ color: tone(m.best) }}>{m.best}%</b> · {m.attempts} attempt{m.attempts > 1 ? "s" : ""}{m.last ? ` · last ${fmtDate(m.last.submittedAt)}` : ""}</p>}
            {m.unlocked && <StartButton type="MOCK" mockNo={m.n} label={m.best == null ? `Start Mock ${m.n}` : "Take it again"} className={m.best == null ? "btn" : "btn sec"} confirmText={`Mock ${m.n}: ${plan.questions} questions, ${plan.minutes} minutes, timed. Find a quiet place. Start now?`} />}
            {m.last && <Link className="small" style={{ marginTop: 8 }} href={`/test/${m.last.id}`}>See answers and explanations</Link>}
          </div>
        ))}
      </div>

      {data.latest ? (
        <div className="card" style={{ marginBottom: 16, borderColor: "var(--brand)" }}>
          <div className="row between">
            <div><span className="tiny muted">Guidance from your {data.latest.label}</span><h2 style={{ margin: "2px 0" }}>{data.latest.score >= 90 ? "Excellent. Keep this level." : `You scored ${data.latest.score}%. Here is how to reach 90%.`}</h2></div>
            <Link className="btn sec sm" href="/prepare">Go to preparation</Link>
          </div>
          <div className="grid g2" style={{ marginTop: 10 }}>
            <div>
              <h3 style={{ marginBottom: 6 }}>Study these first</h3>
              {data.latest.study.length === 0 ? <p className="small muted">Nothing below 90%. Revise lightly and take the next mock.</p> : data.latest.study.slice(0, 5).map((s) => (
                <div key={s.key} style={{ borderTop: "1px solid var(--line)", padding: "8px 0" }}>
                  <div className="row between"><b className="small">{s.name}</b><span className="small" style={{ color: tone(s.acc) }}>{s.acc}%</span></div>
                  <div className="tiny muted">Worth {s.weight}% of the test{s.gain ? `, can add about ${s.gain} marks` : ""}.{s.topics.length ? ` Revise: ${s.topics.join(", ")}.` : ""}</div>
                  <div className="row" style={{ marginTop: 4 }}><Link className="tiny" href={`/learn?subject=${s.key}`}>Watch and read</Link><Link className="tiny" href="/prepare">Practise levels</Link></div>
                </div>
              ))}
            </div>
            <div>
              <h3 style={{ marginBottom: 6 }}>Already strong, light revision only</h3>
              {data.latest.skip.length === 0 ? <p className="small muted">No subject at 90% yet. Keep going.</p> : data.latest.skip.map((s) => (
                <div key={s.key} className="row between" style={{ borderTop: "1px solid var(--line)", padding: "8px 0" }}><span className="small">{s.name}</span><span className="small" style={{ color: tone(s.acc) }}>{s.acc}%</span></div>
              ))}
              <p className="tiny muted" style={{ marginTop: 10 }}>Spend about 80% of your time on the list on the left, starting from the top. It is ordered by how many marks each subject can still add.</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="card" style={{ marginBottom: 16 }}><h3 style={{ marginTop: 0 }}>Guidance appears here after your first mock</h3><p className="small muted" style={{ margin: 0 }}>You will see exactly which subjects and topics to study, and which you can revise lightly.</p></div>
      )}

      {data.uniQuestions > 0 && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="row between">
            <div><h2 style={{ margin: 0 }}>University test</h2><p className="small muted" style={{ margin: "4px 0 0" }}>{data.uniQuestions} questions set by your own university.</p></div>
            <StartButton type="PRACTICE" universityOnly count={20} label="Start university test" className="btn sec" />
          </div>
        </div>
      )}

      <div className="card flat">
        <h3 style={{ marginTop: 0 }}>What each mock covers</h3>
        <p className="small muted" style={{ marginTop: 0 }}>NSCT 2027 Part A has two sections. Section I is the ten Computing Core courses, equal in weight, and is 75% of Part A. Section II is the three Domain Core courses of your own programme and is 25%. Every question has four options, one correct answer, equal marks and no negative marking. The mix of thinking levels follows the HEC design: Understand 25%, Apply 30%, Analyze 25%, Evaluate 20%.</p>
        <table><tbody>
          <tr><th>Section I course</th><th>Weight in Section I</th><th>Questions</th></tr>
          {SUBJECTS.map((s) => <tr key={s.key}><td>{s.name}</td><td>{s.weight}%</td><td>{BLUEPRINTS.MOCK[s.key]}</td></tr>)}
        </tbody></table>
        <p className="small muted" style={{ marginBottom: 0 }}>Section II questions for your programme are added to your mock automatically as soon as that question bank is ready. Part B of the real test is a 30-minute prompt-writing task, which you can practise under <a href="/partb">Part B practice</a>.</p>
      </div>
    </Page>
  );
}
