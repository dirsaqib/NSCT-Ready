import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Free Practice Tools for NSCT: SQL, Subnetting and Big-O",
  description: "Free browser tools for NSCT practice: SQL practice with auto checking, a subnet calculator with practice questions, and a Big-O complexity quiz. No login needed.",
  alternates: { canonical: "/tools" },
};
export default function L({ children }: { children: React.ReactNode }) { return children; }
