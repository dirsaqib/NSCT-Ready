import Link from "next/link";
import type { Metadata } from "next";
import SeoPage, { type Faq } from "@/components/SeoPage";
import { SUBJECTS, ALL_SUBJECTS, PROGRAMMES } from "@/lib/syllabus";

export const metadata: Metadata = {
  title: "NSCT 2027 Syllabus: Computing Core and Domain Courses",
  description: "The NSCT 2027 courses: 10 Computing Core courses for everyone and 3 Domain Core courses for each programme, including CS, SE, AI, Data Science, Cyber Security, IT and more.",
  alternates: { canonical: "/nsct-syllabus" },
};
const name = (k: string) => ALL_SUBJECTS.find((s) => s.key === k)?.name ?? k;
const faqs: Faq[] = [
  { q: "How many courses are in NSCT Part A?", a: "Part A has 10 Computing Core courses for every student and 3 Domain Core courses chosen by your programme." },
  { q: "Which Domain courses will I get?", a: "They depend on your programme. For example, Computer Science students get Theory of Automata, Computer Architecture and Parallel and Distributed Computing. Check the table on this page." },
  { q: "Where is the official syllabus?", a: "The official syllabus and notices are on the HEC NSCT portal, nsct.hec.gov.pk. This page lists the courses TayariHub practises." },
];
export default function Page() {
  return (
    <SeoPage path="/nsct-syllabus" title="NSCT 2027 syllabus: Computing Core and Domain courses" lead="The courses covered in Part A, and the three Domain courses for each programme." faqs={faqs}>
      <h2>Section I: 10 Computing Core courses</h2>
      <p>Every student answers questions from these courses.</p>
      <ol>{SUBJECTS.map((s) => <li key={s.key}>{s.name}</li>)}</ol>
      <h2>Section II: 3 Domain Core courses by programme</h2>
      <div style={{ overflowX: "auto" }}>
        <table style={{ borderCollapse: "collapse", width: "100%", background: "#fff", fontSize: 15 }}>
          <thead><tr><th style={{ textAlign: "left", padding: 10, borderBottom: "2px solid #DCE6E0" }}>Programme</th><th style={{ textAlign: "left", padding: 10, borderBottom: "2px solid #DCE6E0" }}>Domain courses</th></tr></thead>
          <tbody>{PROGRAMMES.map((p) => <tr key={p.code}><td style={{ padding: 10, borderBottom: "1px solid #E6EDE9", fontWeight: 600 }}>{p.name}</td><td style={{ padding: 10, borderBottom: "1px solid #E6EDE9" }}>{p.courses.map(name).join(", ")}</td></tr>)}</tbody>
        </table>
      </div>
      <h2>Part B</h2>
      <p>Part B is prompt writing. You practise it on TayariHub with scoring and feedback.</p>
      <p>Ready to practise? Start with the <Link href="/try">free trial</Link> or a full <Link href="/nsct-mock-test">NSCT mock test</Link>.</p>
    </SeoPage>
  );
}
