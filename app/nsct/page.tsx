import Link from "next/link";
import type { Metadata } from "next";
import SeoPage, { type Faq } from "@/components/SeoPage";

export const metadata: Metadata = {
  title: "NSCT 2027: Date, Pattern, Syllabus and How to Prepare",
  description: "Everything about NSCT 2027 in Pakistan: the test dates (23 and 24 January 2027), Part A and Part B pattern, Computing Core and Domain courses, and a free way to prepare with mock tests.",
  alternates: { canonical: "/nsct" },
};
const faqs: Faq[] = [
  { q: "What is the NSCT?", a: "The National Skills Competency Test (NSCT) is a computing skills test in Pakistan for final year and fresh graduates of computing programmes. Its official portal is nsct.hec.gov.pk." },
  { q: "When is NSCT 2027?", a: "NSCT 2027 is planned for 23 and 24 January 2027. Notices can change, so always confirm on the official portal." },
  { q: "What is the NSCT 2027 pattern?", a: "Part A has two sections. Section I covers 10 Computing Core courses and Section II covers 3 Domain Core courses of your programme. Part B tests prompt writing." },
  { q: "Is TayariHub free?", a: "Yes. Practice, mock tests, reports and the free 10 minute trial are all free." },
  { q: "Is TayariHub the official NSCT website?", a: "No. TayariHub is an independent practice platform. Registration and the real test are only on the official HEC portal." },
  { q: "How do I prepare for NSCT in a short time?", a: "Take a diagnostic or Mock 1 first, read your weak courses and topics in the report, practise those first, then take Mock 2 and Mock 3 to check progress." },
];
export default function Page() {
  return (
    <SeoPage path="/nsct" title="NSCT 2027: date, pattern and how to prepare" lead="A clear guide for final year students in Pakistan, with a free way to practise." faqs={faqs}>
      <h2>What is NSCT?</h2>
      <p>The National Skills Competency Test (NSCT) checks the computing skills of final year students and graduates in Pakistan. Students register through their university focal person on the official portal at nsct.hec.gov.pk.</p>
      <h2>NSCT 2027 date</h2>
      <p>The test is planned for <b>23 and 24 January 2027</b>. Please check the official portal for any change.</p>
      <h2>NSCT 2027 pattern</h2>
      <ul>
        <li><b>Part A, Section I:</b> 10 Computing Core courses: Programming Fundamentals, Object Oriented Programming, Database Systems, Data Structures, Information Security, Artificial Intelligence, Computer Networks, Software Engineering, Operating Systems and Algorithms.</li>
        <li><b>Part A, Section II:</b> 3 Domain Core courses chosen by your programme. See the <Link href="/nsct-syllabus">NSCT syllabus page</Link> for the list for each programme.</li>
        <li><b>Part B:</b> prompt writing, where you write instructions for an AI tool and are judged on clarity and results.</li>
      </ul>
      <h2>How to prepare</h2>
      <ol>
        <li>Take the <Link href="/try">free 10 minute trial</Link> to see how the questions feel.</li>
        <li>Register and take a full <Link href="/nsct-mock-test">NSCT mock test</Link>.</li>
        <li>Open your result report. It lists your weakest courses and topics and what to improve first.</li>
        <li>Practise those topics, and use the <Link href="/tools">free practice tools</Link> for SQL, subnetting and Big-O.</li>
        <li>Take Mock 2 and Mock 3 and compare your progress.</li>
      </ol>
      <h2>For universities</h2>
      <p>Focal persons and heads of department get course wise results for their students, with the weak courses shown clearly, plus a leadership report in PDF and Excel. <Link href="/signup/focal">Register as a focal person</Link>.</p>
    </SeoPage>
  );
}
