// NSCT 2027 syllabus and test blueprints. Single source of truth.
// Source: HEC "NSCT Test Specification and Guidelines for Question Setters" (NSCT 2027).
// Part A: Section I is the ten Computing Core courses (75% of Part A, equal weight).
// Section II is the three Domain Core courses of the student's own programme (25% of Part A).
import type { Subject, AttemptType } from "@prisma/client";

export type SubjectInfo = { key: Subject; name: string; short: string; weight: number; section: 1 | 2 | 0 };

/** Section I: Computing Core, in the order of the HEC blueprint. Weight is the share of Section I. */
export const CORE: SubjectInfo[] = [
  { key: "PF", name: "Programming Fundamentals", short: "Programming Fund.", weight: 10, section: 1 },
  { key: "OOP", name: "Object Oriented Programming", short: "OOP", weight: 10, section: 1 },
  { key: "DB", name: "Database Systems", short: "Databases", weight: 10, section: 1 },
  { key: "DS", name: "Data Structures", short: "Data Structures", weight: 10, section: 1 },
  { key: "SEC", name: "Information Security", short: "Info. Security", weight: 10, section: 1 },
  { key: "AI", name: "Artificial Intelligence", short: "AI", weight: 10, section: 1 },
  { key: "NET", name: "Computer Networks", short: "Networks", weight: 10, section: 1 },
  { key: "SE", name: "Software Engineering", short: "Software Eng.", weight: 10, section: 1 },
  { key: "OS", name: "Operating Systems", short: "OS", weight: 10, section: 1 },
  { key: "AA", name: "Analysis of Algorithms", short: "Algorithms", weight: 10, section: 1 },
];

/** Section II papers: one per BS programme, three Domain Core courses each. */
export const PROGRAMMES: { code: string; name: string; courses: Subject[] }[] = [
  { code: "CS", name: "Computer Science", courses: ["TOA", "CA", "PDC"] },
  { code: "SE", name: "Software Engineering", courses: ["SCD", "SQE", "SRE"] },
  { code: "AI", name: "Artificial Intelligence", courses: ["ML", "DL", "NLP"] },
  { code: "DS", name: "Data Science", courses: ["DM", "DV", "BDA"] },
  { code: "CY", name: "Cyber Security", courses: ["NS", "SSD", "DF"] },
  { code: "BI", name: "Bioinformatics", courses: ["EB", "BIO", "GEN"] },
  { code: "ISY", name: "Information Systems", courses: ["SA", "ERP", "MIS"] },
  { code: "MG", name: "Multimedia and Gaming", courses: ["MM", "GDD", "VPT"] },
  { code: "IT", name: "Information Technology", courses: ["WT", "DBA", "SNA"] },
  { code: "CE", name: "Computer Engineering", courses: ["DLD", "CA", "SS"] },
];

/** Section II: Domain Core courses. */
export const DOMAIN: SubjectInfo[] = [
  { key: "TOA", name: "Theory of Automata and Formal Languages", short: "Automata", weight: 0, section: 2 },
  { key: "CA", name: "Computer Architecture", short: "Architecture", weight: 0, section: 2 },
  { key: "PDC", name: "Parallel and Distributed Computing", short: "Parallel Comp.", weight: 0, section: 2 },
  { key: "SCD", name: "Software Construction and Development", short: "Construction", weight: 0, section: 2 },
  { key: "SQE", name: "Software Quality Engineering", short: "Quality Eng.", weight: 0, section: 2 },
  { key: "SRE", name: "Software Requirement Engineering", short: "Requirements", weight: 0, section: 2 },
  { key: "ML", name: "Machine Learning", short: "Machine Learning", weight: 0, section: 2 },
  { key: "DL", name: "Artificial Neural Networks and Deep Learning", short: "Deep Learning", weight: 0, section: 2 },
  { key: "NLP", name: "Natural Language Processing", short: "NLP", weight: 0, section: 2 },
  { key: "DM", name: "Data Mining", short: "Data Mining", weight: 0, section: 2 },
  { key: "DV", name: "Data Visualization", short: "Visualization", weight: 0, section: 2 },
  { key: "BDA", name: "Big Data Analytics", short: "Big Data", weight: 0, section: 2 },
  { key: "NS", name: "Network Security", short: "Network Sec.", weight: 0, section: 2 },
  { key: "SSD", name: "Secure Software Design and Development", short: "Secure Software", weight: 0, section: 2 },
  { key: "DF", name: "Digital Forensics", short: "Forensics", weight: 0, section: 2 },
  { key: "EB", name: "Evolutionary Biology", short: "Evolution", weight: 0, section: 2 },
  { key: "BIO", name: "Introduction to Bioinformatics and Computational Biology", short: "Bioinformatics", weight: 0, section: 2 },
  { key: "GEN", name: "Fundamentals of Genetics", short: "Genetics", weight: 0, section: 2 },
  { key: "SA", name: "System Analysis", short: "System Analysis", weight: 0, section: 2 },
  { key: "ERP", name: "Enterprise Resource Planning Systems", short: "ERP", weight: 0, section: 2 },
  { key: "MIS", name: "Management of Information Systems", short: "MIS", weight: 0, section: 2 },
  { key: "MM", name: "Mobile Multimedia", short: "Mobile Media", weight: 0, section: 2 },
  { key: "GDD", name: "Game Design and Development", short: "Game Design", weight: 0, section: 2 },
  { key: "VPT", name: "Video Production Techniques", short: "Video Prod.", weight: 0, section: 2 },
  { key: "WT", name: "Web Technologies", short: "Web Tech.", weight: 0, section: 2 },
  { key: "DBA", name: "Database Administration and Management", short: "DB Admin", weight: 0, section: 2 },
  { key: "SNA", name: "System and Network Administration", short: "Sys Admin", weight: 0, section: 2 },
  { key: "DLD", name: "Digital Logic Design", short: "Digital Logic", weight: 0, section: 2 },
  { key: "SS", name: "Signals and Systems", short: "Signals", weight: 0, section: 2 },
];

/** Areas of the 2026 test pattern. Kept only so that results of older tests still show their names. */
export const LEGACY: SubjectInfo[] = [
  { key: "PS", name: "Problem Solving (2026 pattern)", short: "Problem Solving", weight: 0, section: 0 },
  { key: "PROG", name: "Programming (2026 pattern)", short: "Programming", weight: 0, section: 0 },
  { key: "DSA", name: "Data Structures and Algorithms (2026 pattern)", short: "DSA", weight: 0, section: 0 },
  { key: "WEB", name: "Web Development (2026 pattern)", short: "Web Dev", weight: 0, section: 0 },
];

/** The active subject list used across the portal: the ten Computing Core courses. */
export const SUBJECTS: SubjectInfo[] = CORE;
/** Every subject code the database can hold, for looking up names. */
export const ALL_SUBJECTS: SubjectInfo[] = [...CORE, ...DOMAIN, ...LEGACY];
export const SUBJECT_KEYS = ALL_SUBJECTS.map((s) => s.key) as [Subject, ...Subject[]];
export const subjectName = (k: string) => ALL_SUBJECTS.find((s) => s.key === k)?.name ?? k;
export const subjectShort = (k: string) => ALL_SUBJECTS.find((s) => s.key === k)?.short ?? k;
export const sectionOf = (k: string): 0 | 1 | 2 => ALL_SUBJECTS.find((s) => s.key === k)?.section ?? 0;

export const WEIGHT: Record<Subject, number> = Object.fromEntries(
  ALL_SUBJECTS.map((s) => [s.key, s.weight]),
) as Record<Subject, number>;

/** Which Section II paper a student sits, worked out from the programme name on the profile. */
export function paperFor(program: string | null | undefined): (typeof PROGRAMMES)[number] | null {
  const p = (program ?? "").toLowerCase();
  if (!p.trim()) return null;
  const code = /bio/.test(p) ? "BI"
    : /cyber|security/.test(p) ? "CY"
    : /artificial|\bai\b|bsai/.test(p) ? "AI"
    : /data sci|\bds\b|bsds/.test(p) ? "DS"
    : /software|\bse\b|bsse/.test(p) ? "SE"
    : /game|gaming|multimedia|cgd|animation/.test(p) ? "MG"
    : /information tech|\bit\b|bsit/.test(p) ? "IT"
    : /information sys|\bmis\b|bsis/.test(p) ? "ISY"
    : /computer eng|\bce\b|bsce/.test(p) ? "CE"
    : /computer sci|computing|\bcs\b|bscs/.test(p) ? "CS"
    : null;
  return PROGRAMMES.find((x) => x.code === code) ?? null;
}

/** The programme names a student or a focal person can choose. One list for sign-up, profile and bulk upload. */
export const PROGRAMME_CHOICES: string[] = [
  "BS Artificial Intelligence", "BS Bioinformatics", "BS Computer Science", "BS Computer Engineering", "BS Cyber Security",
  "BS Data Science", "BS Information Systems", "BS Information Technology", "BS Multimedia and Gaming (Computer Games Development)", "BS Software Engineering",
];
/** The standard name for any spelling of a programme ("BSCS", "Computer Games Development"), or null when it is not recognised. */
export function programmeName(program: string | null | undefined): string | null {
  const paper = paperFor(program);
  if (!paper) return null;
  return PROGRAMME_CHOICES.find((n) => paperFor(n)?.code === paper.code) ?? null;
}

// ---------- Cognitive levels, graduate attributes and industry competencies (HEC blueprint) ----------
export const LEVELS: { key: string; name: string; share: number }[] = [
  { key: "Understand", name: "Understand", share: 25 },
  { key: "Apply", name: "Apply", share: 30 },
  { key: "Analyse", name: "Analyze", share: 25 },
  { key: "Evaluate", name: "Evaluate", share: 20 },
];
export const GRADUATE_ATTRIBUTES: { key: string; name: string; plo: string; share: number }[] = [
  { key: "GA2", name: "Apply computing knowledge to defined problems", plo: "PLO 1: Knowledge for solving computing problems", share: 40 },
  { key: "GA3", name: "Analyse problems and reach justified conclusions", plo: "PLO 2: Problem analysis", share: 25 },
  { key: "GA4", name: "Design and evaluate solutions", plo: "PLO 3 and 4: Design and development of solutions", share: 17 },
  { key: "GA5", name: "Select and apply modern tools, knowing their limits", plo: "PLO 5: Modern tool usage", share: 18 },
];
export const COMPETENCIES: { key: string; name: string }[] = [
  { key: "CODE", name: "Code reading and debugging" },
  { key: "PERF", name: "Performance and capacity estimation" },
  { key: "DESIGN", name: "Software and system design" },
  { key: "DATA", name: "Data management and SQL" },
  { key: "SEC", name: "Secure engineering" },
  { key: "AIML", name: "AI and ML practice" },
  { key: "NET", name: "Networking and operations" },
  { key: "PROC", name: "Process, testing and tooling" },
  { key: "CONC", name: "Concurrency and synchronisation" },
  { key: "ALGO", name: "Algorithmic problem solving" },
];

export const TEST_DATE = new Date("2027-01-23T09:00:00+05:00");

type Blueprint = Partial<Record<Subject, number>>;
const each = (n: number): Blueprint => Object.fromEntries(CORE.map((s) => [s.key, n])) as Blueprint;

/** Questions per Computing Core course. A full mock adds Section II when the student's programme bank is ready. */
export const BLUEPRINTS: Record<"DIAGNOSTIC" | "MOCK" | "NATIONAL_MOCK", Blueprint> = {
  DIAGNOSTIC: each(2),
  MOCK: each(5),
  NATIONAL_MOCK: each(5),
};
/** Questions per Domain Core course in Section II of a mock (three courses, so 15 questions). */
export const DOMAIN_PER_COURSE = 5;
/** Minutes per question, from the HEC design of about 65 questions in 2 hours. */
export const MIN_PER_QUESTION = 1.85;

export const DURATION_SEC: Partial<Record<AttemptType, number>> = {
  DIAGNOSTIC: 40 * 60,
  MOCK: 90 * 60,
  NATIONAL_MOCK: 90 * 60,
  MINI_MOCK: 20 * 60,
};

/** Minimum group size for any figure shown in an anonymised report. */
export const MIN_GROUP = 20;
