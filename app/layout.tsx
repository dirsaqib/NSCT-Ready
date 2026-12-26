import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

const SITE = "https://tayarihub.sim-fusion.com";
export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "NSCT 2027 Preparation: Free Mock Tests, Practice and Results | TayariHub", template: "%s | TayariHub" },
  description: "Free NSCT 2027 preparation for Pakistan. Full length mock tests in the new pattern, 10 Computing Core courses plus Domain courses, Part B prompt writing, and a personal report that shows your weak topics.",
  keywords: ["NSCT", "NSCT 2027", "NSCT preparation", "NSCT mock test", "NSCT past papers", "NSCT syllabus", "National Skills Competency Test", "HEC NSCT", "NSCT test preparation online", "NSCT MCQs", "NSCT Part B prompt writing", "TayariHub"],
  alternates: { canonical: "/" },
  applicationName: "TayariHub",
  openGraph: { type: "website", url: SITE, siteName: "TayariHub", locale: "en_PK", title: "NSCT 2027 Preparation: free mock tests and practice | TayariHub", description: "Free NSCT mock tests, Computing Core and Domain practice, Part B prompt writing and a report of your weak topics. Try a 10 minute test with no login.", images: [{ url: "/tayari-logo.png", alt: "TayariHub" }] },
  twitter: { card: "summary_large_image", title: "NSCT 2027 Preparation | TayariHub", description: "Free mock tests, practice and personal reports for NSCT 2027.", images: ["/tayari-logo.png"] },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large" } },
  // Google Search Console ownership check. Set GOOGLE_SITE_VERIFICATION in Vercel.
  verification: process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : undefined,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
