// AI tutor on the Anthropic API, with a daily per-student limit to control cost.
import Anthropic from "@anthropic-ai/sdk";
import type { Subject } from "@prisma/client";
import { z } from "zod";
import { prisma } from "./db";
import { HttpError } from "./errors";
import { pkDay } from "./scoring";
import { SUBJECTS } from "./syllabus";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const FAST = process.env.ANTHROPIC_MODEL_FAST || "claude-haiku-5-5";
const SMART = process.env.ANTHROPIC_MODEL_SMART || "claude-sonnet-5-5";
const DAILY_LIMIT = Number(process.env.AI_DAILY_LIMIT || 40);

export type Lang = "English";
const langLine = (_l: Lang) => "Answer in simple English.";

export async function useQuota(userId: string, cost = 1, limit = DAILY_LIMIT) {
  const day = pkDay();
  const row = await prisma.aiUsage.upsert({
    where: { userId_day: { userId, day } },
    create: { userId, day, calls: cost },
    update: { calls: { increment: cost } },
  });
  if (row.calls > limit) throw new HttpError(429, limit < DAILY_LIMIT ? "You have used today's free AI tutor calls. Get Pro access for more." : "You have used today's AI tutor limit. It resets at midnight.", limit < DAILY_LIMIT ? "PRO_REQUIRED" : undefined);
}

async function text(model: string, system: string, messages: Anthropic.MessageParam[], maxTokens = 700) {
  const r = await client.messages.create({ model, max_tokens: maxTokens, system, messages });
  return r.content.map((c) => (c.type === "text" ? c.text : "")).join("");
}

/** Part B marking is on when an API key is set, unless PARTB_AI_MARKING=off. */
export const aiMarkingOn = () => !!process.env.ANTHROPIC_API_KEY && process.env.PARTB_AI_MARKING !== "off";

/** One strict, repeatable examiner call (temperature 0). Used to mark Part B prompts against the rubric. */
export async function judge(system: string, user: string, maxTokens = 3000) {
  const r = await client.messages.create({ model: SMART, max_tokens: maxTokens, temperature: 0, system, messages: [{ role: "user", content: user }] });
  return r.content.map((c) => (c.type === "text" ? c.text : "")).join("");
}

const subjectName = (s: Subject) => SUBJECTS.find((x) => x.key === s)?.name ?? s;

export async function explainMistake(q: { subject: Subject; topic: string; text: string; code: string | null; options: string[]; answers: number[]; type: string }, chosen: number[], lang: Lang) {
  const L = "ABCDEF";
  const prompt = `Subject: ${subjectName(q.subject)}. Topic: ${q.topic}
Question: ${q.text}
${q.code ? `Code:\n${q.code}\n` : ""}Options:
${q.options.map((o, i) => `${L[i]}) ${o}`).join("\n")}
Correct answer: ${q.answers.map((i) => L[i]).join(", ")}${q.type === "MULTI" ? " (select all that apply)" : ""}
Student chose: ${chosen.length ? chosen.map((i) => L[i]).join(", ") : "no answer"}`;
  return text(
    FAST,
    `You are a friendly tutor for Pakistani computing students preparing for the NSCT. ${langLine(lang)} In under 150 words explain why the correct answer is right and the student's choice is wrong, then give one tip. No headings.`,
    [{ role: "user", content: prompt }],
    500,
  );
}

export async function tutorChat(history: { role: "user" | "assistant"; content: string }[], weak: string[], lang: Lang) {
  return text(
    FAST,
    `You are a patient tutor for Pakistani computing students preparing for the NSCT on 23 and 24 January 2027. Syllabus (NSCT 2027 Part A): Section I is ten Computing Core courses with equal weight (Programming Fundamentals, OOP, Database Systems, Data Structures, Information Security, Artificial Intelligence, Computer Networks, Software Engineering, Operating Systems, Analysis of Algorithms). Section II is the three Domain Core courses of the student's programme. ${langLine(lang)} Keep answers short with small examples. Student's weakest subjects: ${weak.join(", ") || "not measured yet"}. Stay on NSCT and computing topics.`,
    history.slice(-12),
    900,
  );
}

const GenQ = z.object({
  q: z.string().min(5),
  code: z.string().optional().default(""),
  options: z.array(z.string()).length(4),
  answer: z.number().int().min(0).max(3),
  explanation: z.string().min(3),
  topic: z.string().optional(),
  difficulty: z.number().int().min(1).max(3).optional(),
});

export async function generateQuestions(subject: Subject, topic: string | undefined, count: number) {
  const raw = await text(
    SMART,
    "You write exam questions. Reply with JSON only, no prose and no code fences.",
    [
      {
        role: "user",
        content: `Write ${count} new multiple-choice questions for Pakistan's NSCT for computing graduates.
Subject: ${subjectName(subject)}${topic ? `. Topic: ${topic}` : ""}.
Follow the HEC NSCT 2027 standard for question setters:
- Single best answer, exactly 4 options of similar length and form, one clearly correct. The other three are plausible and come from real student mistakes.
- No recall of definitions, names or dates. Mix the levels Understand, Apply, Analyze and Evaluate.
- Start with a short realistic work situation (Pakistani context where natural: mobile wallets, admission portals, health units, logistics) or a code fragment, then ask one clear question.
- Never use "all of the above", "none of the above" or options that refer to other options. The correct option must not be the longest.
- Code is at most 15 lines, in C, C++, Java, Python or standard SQL only, in "code". It must compile and run apart from any defect the question is about.
- Numbers must be easy to work out by hand in under two minutes. No calculator.
- Plain simple English. Explanations 1 to 3 sentences, showing the working.
Return {"questions":[{"q":"","code":"","options":["","","",""],"answer":0,"explanation":"","topic":"","difficulty":2}]}`,
      },
    ],
    3000,
  );
  const json = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
  const arr: unknown[] = Array.isArray(json?.questions) ? json.questions : [];
  return arr.flatMap((x) => {
    const p = GenQ.safeParse(x);
    return p.success ? [{ ...p.data, topic: (p.data.topic || topic || "General").slice(0, 60) }] : [];
  });
}

const CoachOut = z.object({
  headline: z.string().min(3).max(120),
  summary: z.string().min(3).max(600),
  focus: z.array(z.object({ title: z.string(), why: z.string(), action: z.string() })).min(1).max(4),
  weekPlan: z.array(z.string()).min(1).max(7),
});

/** Rewrites the rule-based coach plan in a warmer voice. Numbers and subjects must stay the same. */
export async function coachRewrite(plan: { headline: string; summary: string; focus: { title: string; why: string; action: string }[]; weekPlan: string[] }, data: unknown, lang: string) {
  const out = await text(
    FAST,
    `You are an encouraging NSCT preparation coach for a Pakistani computing student. ${langLine((lang as Lang) || "English")} Rewrite the plan below so it feels personal and motivating. Keep every number, subject and topic exactly as given, do not invent new facts, keep it short. Reply with JSON only, same keys: headline, summary, focus[{title, why, action}], weekPlan[].`,
    [{ role: "user", content: `Student data: ${JSON.stringify(data).slice(0, 4000)}\n\nPlan: ${JSON.stringify(plan)}` }],
    900,
  );
  return CoachOut.parse(JSON.parse(out.slice(out.indexOf("{"), out.lastIndexOf("}") + 1)));
}

/**
 * Second opinion: a separate model answers the question without seeing the key.
 * Returns true only if it picks the same option, so doubtful questions go to a human reviewer.
 */
export async function verifyAnswer(q: { text: string; code?: string | null; options: string[] }, answer: number) {
  try {
    const out = await text(
      SMART,
      "You are taking a computing exam. Reply with the number of the single correct option only (0, 1, 2 or 3). If no option or more than one option is correct, reply X.",
      [{ role: "user", content: `${q.text}${q.code ? `\n\n${q.code}` : ""}\n\n${q.options.map((o, i) => `${i}. ${o}`).join("\n")}` }],
      5,
    );
    return out.trim().startsWith(String(answer));
  } catch {
    return false;
  }
}
