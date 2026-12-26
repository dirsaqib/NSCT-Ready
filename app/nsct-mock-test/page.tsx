import Link from "next/link";
import type { Metadata } from "next";
import SeoPage, { type Faq } from "@/components/SeoPage";

export const metadata: Metadata = {
  title: "Free NSCT Mock Test Online: Mock 1, 2 and 3",
  description: "Take a free NSCT mock test online in the NSCT 2027 pattern. Mock 1, 2 and 3, a free 10 minute trial with no login, and a report that shows your weak courses.",
  alternates: { canonical: "/nsct-mock-test" },
};
const faqs: Faq[] = [
  { q: "Is the NSCT mock test free?", a: "Yes. All mock tests on TayariHub are free. You only need to register to save your results and see your full report." },
  { q: "Can I try a test without logging in?", a: "Yes. The 10 minute trial has 10 questions, one from each Computing Core course, and needs no account. Nothing from the trial is saved." },
  { q: "Do the mocks follow the NSCT 2027 pattern?", a: "Yes. They cover the 10 Computing Core courses, the 3 Domain Core courses of your programme and Part B prompt writing." },
  { q: "What do I get after a mock test?", a: "A score, your position among students, a course by course breakdown, your weak topics and a study plan." },
];
export default function Page() {
  return (
    <SeoPage path="/nsct-mock-test" title="Free NSCT mock test online" lead="Full length practice in the NSCT 2027 pattern. Start with a 10 minute trial, no login needed." faqs={faqs}>
      <h2>Try first, register later</h2>
      <p>The <Link href="/try">10 minute trial</Link> gives you 10 questions, one from each Computing Core course, with explanations at the end. It is a quick way to feel the test and see where you stand.</p>
      <h2>Mock 1, Mock 2 and Mock 3</h2>
      <p>After you register, take full mock tests in the NSCT 2027 pattern. Each one tests the Computing Core and your programme's Domain courses. Taking three mocks lets you see real progress, not just one score.</p>
      <h2>What the report shows</h2>
      <ul>
        <li>Your score and readiness, and how you compare with other students.</li>
        <li>Every course as a bar, so weak courses are easy to see.</li>
        <li>The top 3 courses to improve first, with the weak topics inside them.</li>
        <li>A clear note on which tests are counted and which are not.</li>
      </ul>
      <h2>Part B practice</h2>
      <p>Part B asks you to write prompts for an AI tool. TayariHub lets you practise this and gives a score with feedback.</p>
      <p>Not sure of your courses? See the <Link href="/nsct-syllabus">NSCT syllabus</Link>, or read the <Link href="/nsct">NSCT 2027 guide</Link>.</p>
    </SeoPage>
  );
}
