import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Free NSCT Trial Test: 10 Questions in 10 Minutes, No Login",
  description: "Try a free mini NSCT test with 10 questions, one from each Computing Core course. No login, no cost. See your score and explanations in 10 minutes.",
  alternates: { canonical: "/try" },
};
export default function L({ children }: { children: React.ReactNode }) { return children; }
