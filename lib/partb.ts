// NSCT 2027 Part B practice: the prompt-writing task.
// Design follows the HEC NSCT 2027 framework: one realistic, messy scenario, 30 minutes, one prompt of about
// 300 to 600 words written for an AI assistant. Only the prompt is marked, out of 100, on five criteria.
// The scenarios below are TayariHub's own. They are built with the same kinds of difficulty the HEC sample has:
// an unexplained past failure, conflicting stakeholders, weak data, tight resources and effects on society.

export type Scenario = { key: string; title: string; summary: string; intro: string[]; blocks: { h: string; items: string[] }[] };

export const PARTB_MINUTES = 30;
export const PARTB_WORDS = { min: 300, max: 600 };

export const SCENARIOS: Scenario[] = [
  {
    key: "garmi-alert",
    title: "Garmi Alert: a heat-wave warning and response system for Shahrabad",
    summary: "A coastal megacity must warn and protect its people before the next heat wave.",
    intro: [
      "Shahrabad is a fictional coastal city of 1.6 crore people. Last June a six-day heat wave hit the city and hospitals recorded 780 deaths. A government inquiry could not agree on the cause. Some members blame a forecast that was issued two days late. Others blame hospital figures that reached the city control room after 36 hours, cooling centres that were opened in the wrong neighbourhoods, or long power cuts on the same days. Many deaths at home were never counted at all.",
      "The city government has hired your team to design and build Garmi Alert before next summer, 8 months from now. The system must forecast dangerous heat for each neighbourhood, warn people, and direct the response of hospitals, ambulances and cooling centres.",
    ],
    blocks: [
      { h: "What exists today", items: [
        "9 weather stations. Four of them are read by hand once a day.",
        "Satellite land-temperature data that arrives about 6 hours late.",
        "34 hospitals with different record systems. Only 5 share data electronically.",
        "An ambulance service whose dispatch software has no API.",
        "Power cut schedules that the power utility publishes as PDF files.",
        "Twelve years of death records on paper and in spreadsheets with inconsistent formats.",
        "A city IT cell of 5 staff with basic networking skills.",
      ] },
      { h: "The people involved", items: [
        "About 45% of residents live in informal settlements, many under tin roofs.",
        "Urdu, Sindhi, Pashto, Balochi and other languages are spoken. Adult literacy is low in many areas.",
        "Daily-wage workers work outdoors and lose income if they stop. Many elderly people live alone.",
        "Many women do not own a phone. Feature phones are common.",
        "Mosque loudspeakers and local shopkeepers are trusted sources of information.",
        "Last year a false social media message about free ice at a stadium caused a crush in which people were hurt.",
      ] },
      { h: "What the stakeholders want (they disagree)", items: [
        "Health department: at least 48 hours of warning and a forecast of hospital load for each district.",
        "City commissioner: one dashboard that shows where to act, with a clear record of who decided what.",
        "Employers' association: no more than 3 alert days in a season, because alerts stop outdoor work.",
        "Power utility: will share outage data only under a written agreement and does not want to be blamed.",
        "Telecom operators: bulk SMS must follow the telecom regulator's rules and be authorised by government.",
        "NGOs: open data, and priority for the poorest areas, women and persons with disabilities.",
        "Residents: warnings they understand and trust, and a cool place they can actually reach.",
      ] },
      { h: "Constraints", items: [
        "Capital budget PKR 7 crore. Running budget PKR 1.2 crore a year.",
        "Health and location data on residents must be protected under national data-protection rules.",
        "Sensor stations must run on solar power and survive heat, dust and theft.",
        "The system must keep working, in some form, during power cuts and when mobile networks are congested.",
        "Equipment that reaches the end of its life must not be dumped as e-waste.",
      ] },
    ],
  },
  {
    key: "zameen-record",
    title: "Zameen Record: one trusted land record for Darya Khan and Kot Sabz",
    summary: "Two districts in two provinces need a shared digital land record after a compensation scandal.",
    intro: [
      "Darya Khan and Kot Sabz are fictional neighbouring districts that lie in two different provinces. Land records are kept by village revenue officers in paper registers. Last year a dam resettlement project paid compensation for 14,000 plots. About 2,300 payments went to the wrong person or were disputed. An inquiry could not agree on the cause. The candidates are forged entries, registers that were never updated after inheritance, data-entry errors in a 2019 scanning project, or officials working together with middlemen.",
      "The two provincial governments have hired your team to design and build Zameen Record within 12 months. The system must hold one trusted record of who owns each plot, record every transfer, and let courts, banks and owners check it.",
    ],
    blocks: [
      { h: "What exists today", items: [
        "About 1,100 paper registers, some damaged by floods.",
        "A 2019 scan of 60% of the pages, stored as images with no index.",
        "Two provincial record formats that do not match and share no common plot identifier.",
        "Identity checks through the national identity service, which is paid per check and has a daily quota.",
        "Court stay orders that arrive by paper letter, sometimes weeks late.",
        "Banks that take about 3 weeks to confirm ownership before a loan.",
        "Six district IT staff across both districts.",
      ] },
      { h: "The people involved", items: [
        "About 70% of owners are rural and many cannot read.",
        "Women's inheritance shares are often left out of the registers.",
        "Many plots are held jointly by large families. Some owners work overseas.",
        "Local middlemen are trusted and are paid to speed things up.",
        "Several languages are spoken and offices are far from many villages.",
      ] },
      { h: "What the stakeholders want (they disagree)", items: [
        "Each provincial Board of Revenue: keep its own format and keep control of its data.",
        "Courts: no transfer while a case is pending, and the full history of every plot.",
        "Banks: ownership confirmed within 1 day.",
        "Farmers: low fees and no repeated trips to the city.",
        "Women's rights groups: inheritance shares enforced and visible.",
        "Village revenue officers: many fear losing their role and income, and some resist the change.",
        "Donors: open data for transparency. Owners want their holdings kept private.",
      ] },
      { h: "Constraints", items: [
        "Capital budget PKR 12 crore. Running budget PKR 2 crore a year.",
        "Ownership and identity data must be protected under national data-protection rules.",
        "Offices have 6 to 8 hours of power a day and weak internet.",
        "Every change to a record must be traceable to a named person.",
        "Paper records stay legally valid for 3 more years and must run in parallel.",
        "The governments do not want to be locked in to one vendor.",
      ] },
    ],
  },
  {
    key: "dawa-supply",
    title: "Dawa Supply: medicines that reach every health unit in Registan",
    summary: "A desert district ran out of medicines in an outbreak while its store destroyed expired stock.",
    intro: [
      "Registan is a fictional desert district of 9 lakh people served by 62 basic health units. Last winter, during an outbreak of pneumonia and diarrhoea, 19 health units ran out of antibiotics and oral rehydration salts. In the same months the district store destroyed expired stock worth PKR 1.4 crore. An inquiry could not agree on the cause. The candidates are a wrong demand forecast, stock registers that were not kept up to date, delivery trucks sent elsewhere, cold-chain failures that went unreported, or theft.",
      "The district health office has hired your team to design and build Dawa Supply within 10 months. The system must forecast demand, track stock from the district store to each health unit, and raise an alert before a unit runs out.",
    ],
    blocks: [
      { h: "What exists today", items: [
        "Paper stock registers at every health unit, reported once a month as a photo sent by WhatsApp.",
        "A district store that tracks stock in one spreadsheet.",
        "A provincial procurement system that places orders once a quarter and has no API.",
        "Four delivery trucks with no tracking.",
        "Vaccine fridges with temperature logs written by hand.",
        "Weekly disease counts that arrive about 2 weeks late.",
        "A district IT team of 3 staff.",
      ] },
      { h: "The people involved", items: [
        "Most health units have one dispenser who also keeps the records and has basic smartphone skills.",
        "Lady health workers visit homes and carry a small stock of medicines.",
        "Many patients cannot read. Several local languages are spoken.",
        "Mobile coverage is patchy and power cuts last 10 hours or more.",
        "Villages are far apart and some roads close after rain or sandstorms.",
      ] },
      { h: "What the stakeholders want (they disagree)", items: [
        "District health officer: no stock-outs of the 20 essential medicines.",
        "Provincial procurement: fixed quarterly orders at the lowest price, under strict audit rules.",
        "Audit office: expired stock under 2% and every item traceable.",
        "Health unit staff: no extra paperwork.",
        "Donor partners: open data on medicine availability by health unit.",
        "Patients: the medicine is there when they arrive, and they are not sent to a private shop.",
      ] },
      { h: "Constraints", items: [
        "Capital budget PKR 5 crore. Running budget PKR 80 lakh a year.",
        "Patient data must be protected under national data-protection rules.",
        "Devices must work offline and synchronise later.",
        "Cold-chain sensors must run on battery or solar power.",
        "Expired medicines and old devices must be disposed of without polluting land or water.",
        "After handover the system must be run by the 3-person district IT team.",
      ] },
    ],
  },
];

export const TASK_LINES = [
  "You have 30 minutes. You have access to a capable AI assistant (a large language model). It knows nothing about this scenario except what you tell it.",
  "Write ONE detailed prompt that will make the assistant act as your technical partner and produce a solution design that your team could defend before the client.",
  "Only your prompt is marked. Examiners judge how well it frames the problem and directs the work, not what an AI would reply.",
  "Start by stating your discipline, for example: I am a Data Science graduate. You may lead from your specialisation, but the design must cover the whole system.",
  "Write in English, in plain text, about 300 to 600 words. Refer to the scenario instead of copying it. Do not write anything addressed to the examiner.",
];

export const STRONG_PROMPT = [
  "Gives the assistant the context, its role and the goal.",
  "Says what is known, what is uncertain and what must be found out, including the unexplained past failure.",
  "Asks for the models and abstractions the design needs, and the knowledge they rest on.",
  "Names the conflicting requirements and stakeholders, and says how trade-offs should be decided.",
  "Asks for a design and for how it will be evaluated, including safety, society, culture and environment.",
  "Asks for tools and techniques to be chosen and justified, with their limitations.",
  "Says what the answer should look like and how the assistant should handle assumptions and doubts.",
];

export type Criterion = { id: string; name: string; ga: string | null; weight: number; indicators: { id: string; text: string }[] };

/** The five marking criteria and their observable indicators. */
export const CRITERIA: Criterion[] = [
  { id: "C1", name: "Knowledge application and abstraction", ga: "GA1", weight: 20, indicators: [
    { id: "a", text: "Breaks the system into named sub-systems or stages, for example sensing, data, forecasting, decision, delivery" },
    { id: "b", text: "Asks for explicit models or abstractions, for example an architecture or data-flow diagram, a state machine, a data model or a risk model" },
    { id: "c", text: "Asks for a quantitative or scientific basis, for example thresholds, error trade-offs, capacity, availability or uncertainty" },
    { id: "d", text: "Uses knowledge of the stated discipline correctly and in a way that fits the scenario" },
    { id: "e", text: "Turns stakeholder targets into measurable parameters" },
  ] },
  { id: "C2", name: "Problem identification and formulation", ga: "GA2", weight: 25, indicators: [
    { id: "a", text: "Frames the problem as the end-to-end outcome, not as build an app or build a model" },
    { id: "b", text: "Treats the cause of the past failure as unknown, and asks for possible causes and the evidence that would separate them" },
    { id: "c", text: "Names at least three conflicts between requirements" },
    { id: "d", text: "Identifies stakeholders with different needs, including weaker voices and those who may push in a harmful direction" },
    { id: "e", text: "Separates facts, assumptions and unknowns, and asks for research into earlier practice with sources" },
    { id: "f", text: "Asks for priorities or decision rules for trade-offs, and for conclusions backed by evidence" },
  ] },
  { id: "C3", name: "Design and evaluation", ga: "GA3", weight: 25, indicators: [
    { id: "a", text: "Asks for a design across the whole chain, including a reduced mode for when power, internet or mobile networks fail" },
    { id: "b", text: "Asks for at least two alternative designs compared against stated criteria" },
    { id: "c", text: "Defines evaluation measures or acceptance tests" },
    { id: "d", text: "Public safety: failure modes, fail-safe behaviour, human authorisation, protection against fake messages or misuse" },
    { id: "e", text: "Society and culture: local languages, low literacy, people without phones, disability, trust, fairness, a record of decisions" },
    { id: "f", text: "Environment and law: power, e-waste, data protection, sector rules" },
    { id: "g", text: "Fits the constraints: budget, time, team size and long-term maintenance" },
  ] },
  { id: "C4", name: "Tools, techniques and limitations", ga: "GA4", weight: 20, indicators: [
    { id: "a", text: "Asks for specific, fitting classes of technique or tool, each tied to a purpose in the scenario" },
    { id: "b", text: "Asks for each choice to be justified against alternatives and the local context: cost, skills, maintainability" },
    { id: "c", text: "Requires the limitations of each tool or technique" },
    { id: "d", text: "Asks for adaptation where ready-made tools fall short, for example messy old records, a system with no API, missing sensors" },
    { id: "e", text: "Asks how tools will be validated, for example testing on past events, a pilot or drills" },
    { id: "f", text: "Shows awareness of the AI assistant's own limits: it can invent facts, lacks local knowledge, and its output must be checked" },
  ] },
  { id: "C5", name: "Prompt craft and verifiability", ga: null, weight: 10, indicators: [
    { id: "a", text: "States a role, the context and a goal for the assistant" },
    { id: "b", text: "Is structured (sections or numbered asks) and unambiguous" },
    { id: "c", text: "Specifies the output: deliverables, format and level of detail" },
    { id: "d", text: "Tells the assistant to state assumptions, ask clarifying questions or flag uncertainty" },
    { id: "e", text: "Refers to the scenario instead of copying it, without padding" },
  ] },
];

export const BANDS: { min: number; name: string }[] = [
  { min: 80, name: "Distinguished" },
  { min: 65, name: "Proficient" },
  { min: 50, name: "Competent" },
  { min: 0, name: "Not yet competent" },
];
export const bandFor = (total: number) => BANDS.find((b) => total >= b.min)!.name;

/** Level 0 to 4 of one criterion from the indicators present. A required indicator that is missing costs one level. */
export function levelFor(id: string, present: string[], technicalError = false): number {
  const has = (k: string) => present.includes(k);
  const n = present.length;
  let lv = 0;
  if (id === "C1") lv = n >= 4 ? (has("b") && has("c") ? 4 : 3) : n === 3 ? (has("b") ? 3 : 2) : n === 2 ? 2 : n === 1 ? 1 : 0;
  else if (id === "C2") lv = n >= 5 ? (has("b") && has("c") ? 4 : 3) : n === 4 ? (has("b") || has("c") ? 3 : 2) : n >= 2 ? 2 : n === 1 ? 1 : 0;
  else if (id === "C3") lv = n >= 6 ? (has("c") && has("d") && has("e") ? 4 : 3) : n >= 4 ? (has("c") && (has("d") || has("e")) ? 3 : 2) : n >= 2 ? 2 : n === 1 ? 1 : 0;
  else if (id === "C4") lv = n >= 5 ? (has("c") ? 4 : 3) : n === 4 ? (has("c") ? 3 : 2) : n >= 2 ? 2 : n === 1 ? 1 : 0;
  else if (id === "C5") lv = n >= 5 ? 4 : n === 4 ? 3 : n === 3 ? 2 : n >= 1 ? 1 : 0;
  return technicalError ? Math.min(lv, 3) : lv;
}

export type CriterionResult = {
  id: string; name: string; ga: string | null; weight: number; level: number; marks: number; feedback: string; technicalError: string | null;
  indicators: { id: string; text: string; present: boolean; evidence: string }[];
};
export type PartBResult = {
  total: number; band: string; criteria: CriterionResult[];
  ga: { key: string; attained: boolean }[];
  flags: { offTopic: boolean; examinerDirected: boolean; copiedSharePct: number };
};

/** Builds the full result from the indicators credited. All arithmetic is done here, never by the AI marker. */
export function scorePrompt(credited: Record<string, { present: string[]; evidence?: Record<string, string>; technicalError?: string | null; feedback?: string }>, flags?: Partial<PartBResult["flags"]>): PartBResult {
  const criteria: CriterionResult[] = CRITERIA.map((c) => {
    const got = credited[c.id] ?? { present: [] };
    const present = c.indicators.map((i) => i.id).filter((k) => got.present.includes(k));
    const level = levelFor(c.id, present, !!got.technicalError);
    const missing = c.indicators.filter((i) => !present.includes(i.id));
    return {
      id: c.id, name: c.name, ga: c.ga, weight: c.weight, level, marks: Math.round(((c.weight * level) / 4) * 10) / 10,
      feedback: got.feedback?.trim() || (missing.length ? `Most valuable thing to add: ${missing[0].text.charAt(0).toLowerCase()}${missing[0].text.slice(1)}.` : "Every indicator of this criterion is present."),
      technicalError: got.technicalError?.trim() || null,
      indicators: c.indicators.map((i) => ({ id: i.id, text: i.text, present: present.includes(i.id), evidence: got.evidence?.[i.id] ?? "" })),
    };
  });
  const total = Math.round(criteria.reduce((t, c) => t + c.marks, 0));
  return {
    total, band: bandFor(total), criteria,
    ga: criteria.filter((c) => c.ga).map((c) => ({ key: c.ga!, attained: c.level >= 2 })),
    flags: { offTopic: !!flags?.offTopic, examinerDirected: !!flags?.examinerDirected, copiedSharePct: Math.max(0, Math.min(100, Math.round(flags?.copiedSharePct ?? 0))) },
  };
}

export const wordCount = (t: string) => (t.trim().match(/\S+/g) ?? []).length;

export function scenarioText(s: Scenario) {
  return [s.title, "", ...s.intro, "", ...s.blocks.flatMap((b) => [b.h, ...b.items.map((i) => `- ${i}`), ""])].join("\n");
}

/** Rough share of the student's sentences that are lifted from the scenario text. */
export function copiedShare(text: string, s: Scenario) {
  const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const source = norm(scenarioText(s));
  const parts = text.split(/[.!?\n]+/).map(norm).filter((p) => p.split(" ").length >= 6);
  if (!parts.length) return 0;
  const copied = parts.filter((p) => source.includes(p)).length;
  return Math.round((100 * copied) / parts.length);
}
