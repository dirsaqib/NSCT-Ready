import Link from "next/link";
import type { ReactNode } from "react";

export const SITE = "https://tayarihub.sim-fusion.com";
export type Faq = { q: string; a: string };

/** Shared shell for the public NSCT guide pages: readable text, internal links, and structured data for search engines. */
export default function SeoPage({ path, title, lead, faqs, children }: { path: string; title: string; lead: string; faqs?: Faq[]; children: ReactNode }) {
  const ld: object[] = [
    { "@context": "https://schema.org", "@type": "WebPage", name: title, url: SITE + path, description: lead, isPartOf: { "@type": "WebSite", name: "TayariHub", url: SITE }, inLanguage: "en-PK" },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "TayariHub", item: SITE }, { "@type": "ListItem", position: 2, name: title, item: SITE + path }] },
  ];
  if (faqs?.length) ld.push({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) });
  return (
    <div style={{ background: "#F2F6F4", minHeight: "100vh", color: "#13201A", fontFamily: "inherit" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 22px", maxWidth: 980, margin: "0 auto" }}>
        <Link href="/" style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 20, fontWeight: 700, textDecoration: "none", color: "inherit" }}><img src="/tayari-icon.png" alt="TayariHub" width={32} height={32} />Tayari<span style={{ color: "#E39A10" }}>Hub</span></Link>
        <Link href="/signup" style={{ background: "#0B6E4F", color: "#fff", padding: "8px 16px", borderRadius: 999, fontWeight: 600, fontSize: 14, textDecoration: "none" }}>Register free</Link>
      </header>
      <div style={{ background: "linear-gradient(135deg,#073b2e,#0f7a5c)", color: "#fff", padding: "34px 20px 40px", textAlign: "center" }}>
        <h1 style={{ fontSize: "clamp(26px,5vw,40px)", margin: "0 auto 12px", maxWidth: 760, lineHeight: 1.15 }}>{title}</h1>
        <p style={{ maxWidth: 640, margin: "0 auto 20px", opacity: 0.9, lineHeight: 1.55 }}>{lead}</p>
        <Link href="/try" style={{ background: "linear-gradient(180deg,#FFC845,#F5A623)", color: "#1E1A05", padding: "12px 22px", borderRadius: 12, fontWeight: 800, textDecoration: "none", display: "inline-block" }}>Try a free 10 minute test, no login</Link>
      </div>
      <main style={{ maxWidth: 820, margin: "0 auto", padding: "26px 18px 20px", lineHeight: 1.7, fontSize: 16.5 }}>
        {children}
        {faqs?.length ? (<section><h2>Frequently asked questions</h2>{faqs.map((f) => <details key={f.q} style={{ background: "#fff", border: "1px solid #DCE6E0", borderRadius: 12, padding: "12px 16px", margin: "10px 0" }}><summary style={{ fontWeight: 700, cursor: "pointer" }}>{f.q}</summary><p style={{ margin: "8px 0 0" }}>{f.a}</p></details>)}</section>) : null}
        <div style={{ background: "#fff", border: "1px solid #DCE6E0", borderRadius: 16, padding: 20, margin: "28px 0", textAlign: "center" }}>
          <b style={{ fontSize: 19 }}>Practise for NSCT 2027 free on TayariHub</b>
          <p style={{ margin: "6px 0 14px", color: "#5E6B64" }}>Mock 1, 2 and 3, a report of your weak courses, Part B practice and a study plan.</p>
          <Link href="/signup" style={{ background: "#0B6E4F", color: "#fff", padding: "11px 22px", borderRadius: 10, fontWeight: 700, textDecoration: "none" }}>Register free</Link>
        </div>
        <p style={{ fontSize: 13.5, color: "#5E6B64" }}>TayariHub is an independent practice site and is not run by HEC. Registration and the real test are only through the official portal, <a href="https://nsct.hec.gov.pk" target="_blank" rel="noopener noreferrer" style={{ color: "#0B6E4F" }}>nsct.hec.gov.pk</a>. Our scores are practice estimates and not official NSCT results.</p>
      </main>
      <footer style={{ textAlign: "center", padding: "6px 14px 40px", fontSize: 14, display: "flex", gap: 16, justifyContent: "center", flexWrap: "wrap" }}>
        <Link href="/nsct">NSCT 2027 guide</Link><Link href="/nsct-mock-test">NSCT mock test</Link><Link href="/nsct-syllabus">NSCT syllabus</Link><Link href="/tools">Practice tools</Link><Link href="/">Home</Link>
      </footer>
    </div>
  );
}
