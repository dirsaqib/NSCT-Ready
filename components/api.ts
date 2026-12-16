"use client";
import { ALL_SUBJECTS, DOMAIN } from "@/lib/syllabus";

export async function api<T = unknown>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const r = await fetch(path, {
    method: init?.method ?? (init?.body ? "POST" : "GET"),
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    body: init?.body ? JSON.stringify(init.body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((data as { error?: string }).error || "Something went wrong.");
  return data as T;
}

export const SUBJECT_SHORT: Record<string, string> = Object.fromEntries(ALL_SUBJECTS.map((s) => [s.key, s.short]));
/** The ten Computing Core courses as short column labels for result tables (NSCT 2027 Section I order). */
export const CORE_COLS: [string, string][] = [["PF", "PF"], ["OOP", "OOP"], ["DB", "DB"], ["DS", "DS"], ["SEC", "IS"], ["AI", "AI"], ["NET", "CN"], ["SE", "SE"], ["OS", "OS"], ["AA", "AA"]];
const DOMAIN_KEYS = new Set<string>(DOMAIN.map((d) => d.key));
/** Section II (Domain Core) total of one test, from its per-course sections. */
export function sectionTwo(sections: Record<string, { c: number; t: number }>) {
  let c = 0, t = 0;
  for (const [k, v] of Object.entries(sections)) if (DOMAIN_KEYS.has(k)) { c += v.c; t += v.t; }
  return t ? { c, t, pct: Math.round((100 * c) / t) } : null;
}

export const fmtTime = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, "0")}`;
