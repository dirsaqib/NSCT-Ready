// Seeds universities and the starter question bank. Safe to run more than once.
import { PrismaClient, type Subject } from "@prisma/client";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { contentHash } from "../lib/crypto";
import { hashPassword } from "../lib/password";
import { seedQaAccounts } from "./qa-seed";

const prisma = new PrismaClient();

const UNIVERSITIES: [string, string, string][] = [
  ["Air University, E-9, Islamabad", "Islamabad", "Islamabad Capital Territory"],
  ["Air University, Multan Campus", "Multan", "Punjab"],
  ["Air University, Aerospace and Aviation Campus Kamra", "Kamra", "Punjab"],
  ["Air University, H-11, Islamabad", "Islamabad", "Islamabad Capital Territory"],
  ["Air University, Kharian Campus", "Kharian", "Punjab"],
  ["Air University, Karachi Campus", "Karachi", "Sindh"],
  ["Air University, Bahu Campus", "Bahu", "Punjab"],
  ["Bilquis College Nur Khan Base, Rawalpindi", "Rawalpindi", "Punjab"],
  ["Fazaia College of Education for Women, Lahore", "Lahore", "Punjab"],
  ["College of Education, Peshawar", "Peshawar", "Khyber Pakhtunkhwa"],
  ["Aero Medical Institute, PAF Base Masroor, Karachi", "Karachi", "Sindh"],
  ["College of Education for Women, Peshawar", "Peshawar", "Khyber Pakhtunkhwa"],
  ["Bahria University", "Islamabad", "Islamabad Capital Territory"],
  ["COMSATS University Islamabad", "Islamabad", "Islamabad Capital Territory"],
  ["FAST-NUCES", "Islamabad", "Islamabad Capital Territory"],
  ["NUST", "Islamabad", "Islamabad Capital Territory"],
  ["Quaid-i-Azam University", "Islamabad", "Islamabad Capital Territory"],
  ["International Islamic University Islamabad", "Islamabad", "Islamabad Capital Territory"],
  ["Riphah International University", "Islamabad", "Islamabad Capital Territory"],
  ["Capital University of Science and Technology", "Islamabad", "Islamabad Capital Territory"],
  ["SZABIST", "Karachi", "Sindh"],
  ["Foundation University", "Islamabad", "Islamabad Capital Territory"],
  ["NUML", "Islamabad", "Islamabad Capital Territory"],
  ["PMAS Arid Agriculture University", "Rawalpindi", "Punjab"],
  ["UET Lahore", "Lahore", "Punjab"],
  ["University of the Punjab", "Lahore", "Punjab"],
  ["LUMS", "Lahore", "Punjab"],
  ["Information Technology University", "Lahore", "Punjab"],
  ["University of Management and Technology", "Lahore", "Punjab"],
  ["University of Central Punjab", "Lahore", "Punjab"],
  ["GC University Lahore", "Lahore", "Punjab"],
  ["Lahore College for Women University", "Lahore", "Punjab"],
  ["University of Lahore", "Lahore", "Punjab"],
  ["Forman Christian College", "Lahore", "Punjab"],
  ["Bahauddin Zakariya University", "Multan", "Punjab"],
  ["University of Agriculture Faisalabad", "Faisalabad", "Punjab"],
  ["GC University Faisalabad", "Faisalabad", "Punjab"],
  ["University of Sargodha", "Sargodha", "Punjab"],
  ["Islamia University of Bahawalpur", "Bahawalpur", "Punjab"],
  ["University of Gujrat", "Gujrat", "Punjab"],
  ["University of Karachi", "Karachi", "Sindh"],
  ["NED University", "Karachi", "Sindh"],
  ["IBA Karachi", "Karachi", "Sindh"],
  ["Sir Syed University of Engineering and Technology", "Karachi", "Sindh"],
  ["Mehran UET", "Jamshoro", "Sindh"],
  ["University of Sindh", "Jamshoro", "Sindh"],
  ["Sukkur IBA University", "Sukkur", "Sindh"],
  ["University of Peshawar", "Peshawar", "Khyber Pakhtunkhwa"],
  ["UET Peshawar", "Peshawar", "Khyber Pakhtunkhwa"],
  ["IMSciences Peshawar", "Peshawar", "Khyber Pakhtunkhwa"],
  ["Abdul Wali Khan University Mardan", "Mardan", "Khyber Pakhtunkhwa"],
  ["Hazara University", "Mansehra", "Khyber Pakhtunkhwa"],
  ["University of Malakand", "Chakdara", "Khyber Pakhtunkhwa"],
  ["GIK Institute", "Topi", "Khyber Pakhtunkhwa"],
  ["University of Balochistan", "Quetta", "Balochistan"],
  ["BUITEMS Quetta", "Quetta", "Balochistan"],
  ["MUST Mirpur", "Mirpur", "Azad Jammu and Kashmir"],
  ["University of Azad Jammu and Kashmir", "Muzaffarabad", "Azad Jammu and Kashmir"],
  ["Karakoram International University", "Gilgit", "Gilgit-Baltistan"],
  ["Virtual University of Pakistan", "Lahore", "Punjab"],
  ["Fatima Jinnah Women University", "Rawalpindi", "Punjab"],
  ["Institute of Space Technology", "Islamabad", "Islamabad Capital Territory"],
  ["PIEAS", "Islamabad", "Islamabad Capital Territory"],
  ["HITEC University", "Taxila", "Punjab"],
  ["UET Taxila", "Taxila", "Punjab"],
  ["University of Wah", "Wah Cantt", "Punjab"],
  ["Iqra University", "Karachi", "Sindh"],
  ["Hamdard University", "Karachi", "Sindh"],
  ["DHA Suffa University", "Karachi", "Sindh"],
  ["Habib University", "Karachi", "Sindh"],
  ["Muhammad Ali Jinnah University", "Karachi", "Sindh"],
  ["Dawood University of Engineering and Technology", "Karachi", "Sindh"],
  ["Federal Urdu University", "Karachi", "Sindh"],
  ["Indus University", "Karachi", "Sindh"],
  ["Shah Abdul Latif University", "Khairpur", "Sindh"],
  ["Quaid-e-Awam UEST Nawabshah", "Nawabshah", "Sindh"],
  ["Lahore Garrison University", "Lahore", "Punjab"],
  ["Superior University", "Lahore", "Punjab"],
  ["Minhaj University Lahore", "Lahore", "Punjab"],
  ["University of Education Lahore", "Lahore", "Punjab"],
  ["Kinnaird College for Women", "Lahore", "Punjab"],
  ["University of South Asia", "Lahore", "Punjab"],
  ["National Textile University", "Faisalabad", "Punjab"],
  ["Government College Women University Sialkot", "Sialkot", "Punjab"],
  ["University of Sialkot", "Sialkot", "Punjab"],
  ["University of Okara", "Okara", "Punjab"],
  ["University of Sahiwal", "Sahiwal", "Punjab"],
  ["Ghazi University", "Dera Ghazi Khan", "Punjab"],
  ["Khwaja Fareed UEIT", "Rahim Yar Khan", "Punjab"],
  ["NFC Institute of Engineering and Technology", "Multan", "Punjab"],
  ["Women University Multan", "Multan", "Punjab"],
  ["Emerson University Multan", "Multan", "Punjab"],
  ["University of Mianwali", "Mianwali", "Punjab"],
  ["University of Jhang", "Jhang", "Punjab"],
  ["UET Mardan", "Mardan", "Khyber Pakhtunkhwa"],
  ["Islamia College Peshawar", "Peshawar", "Khyber Pakhtunkhwa"],
  ["Kohat University of Science and Technology", "Kohat", "Khyber Pakhtunkhwa"],
  ["University of Swat", "Swat", "Khyber Pakhtunkhwa"],
  ["Gomal University", "Dera Ismail Khan", "Khyber Pakhtunkhwa"],
  ["City University of Science and IT", "Peshawar", "Khyber Pakhtunkhwa"],
  ["Shaheed Benazir Bhutto Women University", "Peshawar", "Khyber Pakhtunkhwa"],
  ["University of Engineering and Applied Sciences Swat", "Swat", "Khyber Pakhtunkhwa"],
  ["Sardar Bahadur Khan Women's University", "Quetta", "Balochistan"],
  ["University of Turbat", "Turbat", "Balochistan"],
  ["Lasbela University", "Uthal", "Balochistan"],
  ["University of Kotli", "Kotli", "Azad Jammu and Kashmir"],
  ["Women University of AJK Bagh", "Bagh", "Azad Jammu and Kashmir"],
  ["University of Baltistan", "Skardu", "Gilgit-Baltistan"],
  // More universities and degree awarding institutes that run computing programs (public lists).
  ["Abasyn University", "Peshawar", "Khyber Pakhtunkhwa"],
  ["Abbottabad University of Science and Technology", "Havelian", "Khyber Pakhtunkhwa"],
  ["Al-Ghazali University", "Karachi", "Sindh"],
  ["Al-Hamd Islamic University", "Quetta", "Balochistan"],
  ["Al-Kawthar University", "Karachi", "Sindh"],
  ["Aror University of Art, Architecture, Design and Heritage", "Sukkur", "Sindh"],
  ["Bacha Khan University", "Charsadda", "Khyber Pakhtunkhwa"],
  ["Balochistan University of Engineering and Technology", "Khuzdar", "Balochistan"],
  ["Baqai Medical University", "Karachi", "Sindh"],
  ["Beaconhouse National University", "Lahore", "Punjab"],
  ["Begum Nusrat Bhutto Women University", "Sukkur", "Sindh"],
  ["Benazir Bhutto Shaheed University Lyari", "Karachi", "Sindh"],
  ["CECOS University of IT and Emerging Sciences", "Peshawar", "Khyber Pakhtunkhwa"],
  ["Center for Advanced Studies in Engineering (CASE)", "Islamabad", "Islamabad Capital Territory"],
  ["Dadabhoy Institute of Higher Education", "Karachi", "Sindh"],
  ["GIFT University", "Gujranwala", "Punjab"],
  ["Government College University Hyderabad", "Hyderabad", "Sindh"],
  ["Government College Women University Faisalabad", "Faisalabad", "Punjab"],
  ["Government Sadiq College Women University", "Bahawalpur", "Punjab"],
  ["Grand Asian University", "Sialkot", "Punjab"],
  ["Greenwich University", "Karachi", "Sindh"],
  ["Hajvery University", "Lahore", "Punjab"],
  ["Ibadat International University", "Islamabad", "Islamabad Capital Territory"],
  ["Institute of Business and Technology (BIZTEK)", "Karachi", "Sindh"],
  ["Institute of Business Management (IoBM)", "Karachi", "Sindh"],
  ["Institute of Southern Punjab", "Multan", "Punjab"],
  ["Iqra National University", "Peshawar", "Khyber Pakhtunkhwa"],
  ["Isra University", "Hyderabad", "Sindh"],
  ["Jinnah University for Women", "Karachi", "Sindh"],
  ["Karachi Institute of Economics and Technology (KIET)", "Karachi", "Sindh"],
  ["Karachi School of Business and Leadership", "Karachi", "Sindh"],
  ["KASB Institute of Technology", "Karachi", "Sindh"],
  ["Khushal Khan Khattak University", "Karak", "Khyber Pakhtunkhwa"],
  ["Kohsar University Murree", "Murree", "Punjab"],
  ["Lahore Leads University", "Lahore", "Punjab"],
  ["Mir Chakar Khan Rind University", "Sibi", "Balochistan"],
  ["Mohi-ud-Din Islamic University", "Nerian Sharif", "Azad Jammu and Kashmir"],
  ["Muhammad Nawaz Shareef University of Agriculture", "Multan", "Punjab"],
  ["Muhammad Nawaz Sharif University of Engineering and Technology", "Multan", "Punjab"],
  ["Muslim Youth University", "Islamabad", "Islamabad Capital Territory"],
  ["NAMAL University", "Mianwali", "Punjab"],
  ["National College of Business Administration and Economics", "Lahore", "Punjab"],
  ["National Skills University", "Islamabad", "Islamabad Capital Territory"],
  ["National University of Technology (NUTECH)", "Islamabad", "Islamabad Capital Territory"],
  ["Nazeer Hussain University", "Karachi", "Sindh"],
  ["Newports Institute of Communications and Economics", "Karachi", "Sindh"],
  ["Northern University", "Nowshera", "Khyber Pakhtunkhwa"],
  ["Nur International University", "Lahore", "Punjab"],
  ["Pak-Austria Fachhochschule Institute of Applied Sciences and Technology", "Haripur", "Khyber Pakhtunkhwa"],
  ["Preston University", "Kohat", "Khyber Pakhtunkhwa"],
  ["Qarshi University", "Lahore", "Punjab"],
  ["Qurtuba University of Science and IT", "Dera Ismail Khan", "Khyber Pakhtunkhwa"],
  ["Rashid Latif Khan University", "Lahore", "Punjab"],
  ["Salim Habib University", "Karachi", "Sindh"],
  ["Sarhad University of Science and IT", "Peshawar", "Khyber Pakhtunkhwa"],
  ["Shaheed Benazir Bhutto University, Shaheed Benazirabad", "Shaheed Benazirabad", "Sindh"],
  ["Shaheed Benazir Bhutto University, Sheringal", "Sheringal", "Khyber Pakhtunkhwa"],
  ["Shifa Tameer-e-Millat University", "Islamabad", "Islamabad Capital Territory"],
  ["Shuhada-e-Army Public School University of Technology", "Nowshera", "Khyber Pakhtunkhwa"],
  ["Sindh Agriculture University", "Tandojam", "Sindh"],
  ["Sindh Madressatul Islam University", "Karachi", "Sindh"],
  ["Sir Syed CASE Institute of Technology", "Islamabad", "Islamabad Capital Territory"],
  ["Sohail University", "Karachi", "Sindh"],
  ["Thal University Bhakkar", "Bhakkar", "Punjab"],
  ["The University of Agriculture Peshawar", "Peshawar", "Khyber Pakhtunkhwa"],
  ["The University of Faisalabad", "Faisalabad", "Punjab"],
  ["Times Institute Multan", "Multan", "Punjab"],
  ["University of Buner", "Buner", "Khyber Pakhtunkhwa"],
  ["University of Chenab", "Gujrat", "Punjab"],
  ["University of Chitral", "Chitral", "Khyber Pakhtunkhwa"],
  ["University of Gwadar", "Gwadar", "Balochistan"],
  ["University of Haripur", "Haripur", "Khyber Pakhtunkhwa"],
  ["University of Home Economics", "Lahore", "Punjab"],
  ["University of Lakki Marwat", "Lakki Marwat", "Khyber Pakhtunkhwa"],
  ["University of Loralai", "Loralai", "Balochistan"],
  ["University of Makran", "Panjgur", "Balochistan"],
  ["University of Narowal", "Narowal", "Punjab"],
  ["University of Poonch", "Rawalakot", "Azad Jammu and Kashmir"],
  ["University of Science and Technology Bannu", "Bannu", "Khyber Pakhtunkhwa"],
  ["University of Sufism and Modern Sciences", "Bhitshah", "Sindh"],
  ["University of Swabi", "Swabi", "Khyber Pakhtunkhwa"],
  ["Usman Institute of Technology University", "Karachi", "Sindh"],
  ["Women University Swabi", "Swabi", "Khyber Pakhtunkhwa"],
  ["Ziauddin University", "Karachi", "Sindh"],
  ["Other", "", ""],
];

/** Universities with several campuses that run computing programs. */
const CAMPUSES: Record<string, [string, string][]> = {
  "FAST-NUCES": [["Islamabad", "Islamabad"], ["Lahore", "Lahore"], ["Karachi", "Karachi"], ["Peshawar", "Peshawar"], ["Chiniot-Faisalabad", "Chiniot"], ["Multan", "Multan"]],
  "COMSATS University Islamabad": [["Islamabad", "Islamabad"], ["Lahore", "Lahore"], ["Wah", "Wah Cantt"], ["Abbottabad", "Abbottabad"], ["Attock", "Attock"], ["Sahiwal", "Sahiwal"], ["Vehari", "Vehari"]],
  "Bahria University": [["Islamabad", "Islamabad"], ["Lahore", "Lahore"], ["Karachi", "Karachi"]],
  "NUML": [["Islamabad", "Islamabad"], ["Lahore", "Lahore"], ["Karachi", "Karachi"], ["Rawalpindi", "Rawalpindi"]],
  "University of the Punjab": [["Lahore (Quaid-e-Azam Campus)", "Lahore"], ["Gujranwala", "Gujranwala"], ["Jhelum", "Jhelum"]],
  "Virtual University of Pakistan": [["Online", "Lahore"]],
};
const COMPUTING_PROGRAMS = ["BS Computer Science", "BS Software Engineering", "BS Information Technology", "BS Artificial Intelligence", "BS Data Science", "BS Cyber Security"];

type SeedQ = { id: string; s: Subject; t: string; d: number; q: string; code?: string; o: string[]; a: number; e: string; r?: string; x?: number; lv?: string; ga?: string; cp?: string };
// Raise this number whenever the reviewed bank in seed/questions*.json changes. Existing rows are then updated once.
const SEED_REV = 3;

async function main() {
  // Runs on every Vercel build. Each part checks what is already there and fills only what is missing,
  // so builds stay fast and edits made in the admin panel are never overwritten. FORCE_SEED=1 runs everything.
  const force = !!process.env.FORCE_SEED;
  const uniCount = await prisma.university.count();
  if (force || uniCount < UNIVERSITIES.length) {
  const PRIVATE = /^(University of (Lahore|Management|Central Punjab|South Asia|Sialkot|Faisalabad|Chenab)|The University of Faisalabad)/;
  const PUBLIC = /(University of|UET|NED|Mehran|Quaid|COMSATS|NUST|NUML|GC University|Government|Bahauddin|Islamia|Hazara|Malakand|Karakoram|Virtual University|International Islamic|Air University|Bahria|Lahore College|Abdul Wali|BUITEMS|MUST|PMAS|Sukkur IBA|IBA Karachi|IMSciences|Bacha Khan|Khushal|Kohsar|Thal|Benazir|Begum|Aror|Sindh|Muhammad Nawaz|National Skills|NUTECH|Pak-Austria|Shuhada|Mir Chakar|Women University|Abbottabad|Balochistan|Federal Urdu|Dawood|Fatima Jinnah|Institute of Space|PIEAS|Shah Abdul|Quaid-e-Awam|Ghazi|Khwaja|Kohat|Gomal|Shaheed Benazir|Sardar Bahadur|Lasbela|Turbat)/;
  for (const [name, city, province] of UNIVERSITIES) {
    const sector = name === "Other" ? null : !PRIVATE.test(name) && PUBLIC.test(name) ? "Public" : "Private";
    const u = await prisma.university.upsert({ where: { name }, create: { name, city, province, sector }, update: { city, province, sector } });
    // Every university starts with one main campus. Its focal person adds the real departments and programs.
    if (name !== "Other" && name !== "Air University, E-9, Islamabad" && !CAMPUSES[name]) {
      await prisma.campus.upsert({ where: { universityId_name: { universityId: u.id, name: "Main campus" } }, create: { universityId: u.id, name: "Main campus", city }, update: {} });
    }
  }

  // Air University, E-9, Islamabad: Faculty of Computing and AI departments for the pilot.
  const au = await prisma.university.findUnique({ where: { name: "Air University, E-9, Islamabad" } });
  if (au) {
    const c = await prisma.campus.upsert({ where: { universityId_name: { universityId: au.id, name: "Main campus" } }, create: { universityId: au.id, name: "Main campus", city: "Islamabad" }, update: {} });
    for (const [name, programs] of [
      ["Computer Games Development", ["BS Computer Games Development"]],
      ["Computer Science", ["BS Computer Science", "BS Information Technology", "BS Bioinformatics"]],
      ["Creative Technology", ["BS Artificial Intelligence", "BS Software Engineering", "BS Data Science"]],
    ] as [string, string[]][]) {
      await prisma.department.upsert({ where: { campusId_name: { campusId: c.id, name } }, create: { campusId: c.id, name, programs }, update: { programs } });
    }
  }
  for (const [uni, list] of Object.entries(CAMPUSES)) {
    const u = await prisma.university.findUnique({ where: { name: uni } });
    if (!u) continue;
    for (const [campus, city] of list) {
      await prisma.campus.upsert({ where: { universityId_name: { universityId: u.id, name: campus } }, create: { universityId: u.id, name: campus, city }, update: {} });
    }
  }
  console.log(`Seed: universities ready (${await prisma.university.count()}).`);
  }

  // Air University and its affiliated colleges are separate rows but one group, so a focal person can report across all of them.
  await prisma.university.updateMany({
    where: { OR: [{ name: { startsWith: "Air University" } }, { name: { in: ["Bilquis College Nur Khan Base, Rawalpindi", "Fazaia College of Education for Women, Lahore", "College of Education, Peshawar", "Aero Medical Institute, PAF Base Masroor, Karachi", "College of Education for Women, Peshawar"] } }], groupName: null },
    data: { groupName: "Air University" },
  });

  // ---------- Question bank: starter questions for every subject and every question type ----------
  const qs: SeedQ[] = [
    ...JSON.parse(readFileSync(join(process.cwd(), "seed", "questions.json"), "utf8")),
    ...JSON.parse(readFileSync(join(process.cwd(), "seed", "questions2.json"), "utf8")),
    ...JSON.parse(readFileSync(join(process.cwd(), "seed", "questions3.json"), "utf8")),
    ...JSON.parse(readFileSync(join(process.cwd(), "seed", "questions4.json"), "utf8")),
    ...JSON.parse(readFileSync(join(process.cwd(), "seed", "questions5.json"), "utf8")),
    ...JSON.parse(readFileSync(join(process.cwd(), "seed", "questions6.json"), "utf8")),
    // NSCT 2027 bank: one file per course, written and checked against the HEC 2027 framework.
    // The 2026-pattern questions above are all marked retired, so they stay in old results but are no longer given.
    ...readdirSync(join(process.cwd(), "seed")).filter((f) => /^questions27-.+\.json$/.test(f)).sort().flatMap((f) => JSON.parse(readFileSync(join(process.cwd(), "seed", f), "utf8")) as SeedQ[]),
  ];
  // Bank review sync: questions already in the database take the reviewed wording, options, difficulty and reference.
  // Questions marked "x" in the files (near-duplicates and weak items) are retired, so students no longer get them.
  // Runs once per SEED_REV. A question an admin retired by hand stays retired.
  const toRow = (x: SeedQ) => ({ id: `seed-${x.id}`, qtext: x.q, code: x.code || null, options: x.o, answers: [x.a], explanation: x.e, difficulty: x.d, reference: x.r ?? null, status: x.x ? "RETIRED" : "LIVE", hash: contentHash(x.q, x.o), topic: x.t, level: x.lv ?? null, ga: x.ga ?? null, cp: x.cp ?? null });
  const stale = await prisma.question.count({ where: { source: "SEED", seedRev: { lt: SEED_REV }, id: { in: qs.map((x) => `seed-${x.id}`) } } });
  if (stale > 0) {
    let done = 0;
    for (let i = 0; i < qs.length; i += 200) {
      const rows = qs.slice(i, i + 200).map(toRow);
      try {
        done += await prisma.$executeRaw`
          UPDATE "Question" q SET "text" = v.qtext, "code" = v.code, "options" = v.options, "answers" = v.answers, "explanation" = v.explanation,
            "difficulty" = v.difficulty, "reference" = v.reference, "contentHash" = v.hash, "seedRev" = ${SEED_REV}, "updatedAt" = now(),
            "topic" = v.topic, "skillLevel" = v.level, "ga" = v.ga, "competency" = v.cp,
            "status" = CASE WHEN q."status" = 'RETIRED' THEN q."status" ELSE v.status::"QuestionStatus" END
          FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS v(id text, qtext text, code text, options text[], answers int[], explanation text, difficulty int, reference text, status text, hash text, topic text, level text, ga text, cp text)
          WHERE q.id = v.id AND q."source" = 'SEED' AND q."seedRev" < ${SEED_REV}`;
      } catch (e) {
        // Slower but simple fallback, one row at a time, so a deploy never fails on the sync.
        console.log(`Seed: bulk sync failed for a batch, using row updates. ${(e as Error).message.slice(0, 200)}`);
        for (const r of rows) {
          const cur = await prisma.question.findFirst({ where: { id: r.id, source: "SEED", seedRev: { lt: SEED_REV } }, select: { status: true } });
          if (!cur) continue;
          await prisma.question.update({ where: { id: r.id }, data: { text: r.qtext, code: r.code, options: r.options, answers: r.answers, explanation: r.explanation, difficulty: r.difficulty, reference: r.reference, contentHash: r.hash, seedRev: SEED_REV, topic: r.topic, skillLevel: r.level, ga: r.ga, competency: r.cp, status: cur.status === "RETIRED" ? "RETIRED" : (r.status as "LIVE" | "RETIRED") } });
          done++;
        }
      }
    }
    console.log(`Seed: question bank review synced, ${done} questions updated.`);
  }
  const seeded = await prisma.question.count({ where: { source: "SEED" } });
  if (force || seeded < qs.length + 5) {
    // createMany with skipDuplicates is one query, so it is fast even from a distant build region.
    await prisma.question.createMany({
      skipDuplicates: true,
      data: qs.map((x) => ({ id: `seed-${x.id}`, type: "SINGLE" as const, subject: x.s, topic: x.t, difficulty: x.d, text: x.q, code: x.code || null, options: x.o, answers: [x.a], explanation: x.e, reference: x.r ?? null, skillLevel: x.lv ?? null, ga: x.ga ?? null, competency: x.cp ?? null, seedRev: SEED_REV, source: "SEED" as const, status: x.x ? ("RETIRED" as const) : ("LIVE" as const), contentHash: contentHash(x.q, x.o) })),
    });
    // Example multi-select, scenario and coding questions so every question type can be tried.
    const extras = [
      { id: "seed-x-multi1", type: "MULTI" as const, subject: "DB" as const, topic: "Transactions", difficulty: 2, text: "Which of these are ACID properties? Select all that apply.", options: ["Atomicity", "Consistency", "Availability", "Durability"], answers: [0, 1, 3], explanation: "ACID is Atomicity, Consistency, Isolation and Durability. Availability belongs to the CAP theorem." },
      { id: "seed-x-multi2", type: "MULTI" as const, subject: "SEC" as const, topic: "Web security", difficulty: 2, text: "Which practices reduce the risk of SQL injection? Select all that apply.", options: ["Parameterized queries", "Least-privilege database accounts", "Hiding the login page", "Input validation"], answers: [0, 1, 3], explanation: "Parameterized queries stop injection. Least privilege and validation limit the damage. Hiding a page does not." },
      { id: "seed-x-multi3", type: "MULTI" as const, subject: "NET" as const, topic: "Transport layer", difficulty: 2, text: "Which statements about TCP are true? Select all that apply.", options: ["It retransmits lost segments", "It has no connection setup", "It delivers data in order", "It uses a three-way handshake"], answers: [0, 2, 3], explanation: "TCP is connection-based, reliable and ordered. UDP is the one without connection setup." },
      { id: "seed-x-multi4", type: "MULTI" as const, subject: "AI" as const, topic: "Regularization", difficulty: 2, text: "Which techniques help reduce overfitting? Select all that apply.", options: ["Dropout", "More training data", "Training for many more epochs", "L2 regularisation"], answers: [0, 1, 3], explanation: "Dropout, more data and L2 all reduce overfitting. Training longer usually makes it worse." },
    ];
    for (const e of extras) {
      const { id, ...d } = e;
      await prisma.question.upsert({ where: { id }, create: { id, ...d, source: "SEED", status: "LIVE", contentHash: contentHash(d.text, d.options) }, update: {} });
    }
    const sc = await prisma.scenario.upsert({
      where: { id: "seed-scenario-1" },
      create: { id: "seed-scenario-1", title: "Online exam portal", passage: "A university runs an online exam portal. At 9:00 AM, 5,000 students log in at once. The single web server reaches 100% CPU and pages take 20 seconds to load. The database server is at 30% CPU. Session data is stored in the web server's memory." },
      update: {},
    });
    const scenarioQs = [
      { id: "seed-x-sc1", text: "What is the most likely bottleneck?", options: ["The database server", "The single web server", "The students' internet", "The DNS server"], answers: [1], explanation: "The web server is at 100% CPU while the database is at 30%." },
      { id: "seed-x-sc2", text: "What must change before adding more web servers behind a load balancer?", options: ["Move session data to a shared store such as Redis", "Increase the database size", "Use a faster DNS provider", "Nothing needs to change"], answers: [0], explanation: "Sessions in one server's memory break when requests go to different servers. A shared session store fixes this." },
    ];
    for (const q of scenarioQs) {
      const { id, ...d } = q;
      await prisma.question.upsert({ where: { id }, create: { id, type: "SCENARIO", subject: "NET", topic: "Cloud computing", difficulty: 2, scenarioId: sc.id, ...d, source: "SEED", status: "LIVE", contentHash: contentHash(d.text, d.options) }, update: {} });
    }
    const sc2 = await prisma.scenario.upsert({
      where: { id: "seed-scenario-2" },
      create: { id: "seed-scenario-2", title: "Startup delivery app", passage: "A Lahore startup must launch a food delivery app in 3 months. The client changes requirements every few weeks and wants to see working features often. The team has 5 developers and no tester." },
      update: {},
    });
    const scenario2 = [
      { id: "seed-x-sc3", topic: "Process models", text: "Which process model fits this project best?", options: ["Waterfall", "Scrum", "V-model", "Big bang"], answers: [1], explanation: "Scrum delivers working increments every sprint and absorbs changing requirements." },
      { id: "seed-x-sc4", topic: "Testing", text: "With no tester, what best protects existing features as requirements keep changing?", options: ["Manual testing at the end", "Automated regression tests run on every commit", "A two-month code freeze", "Skipping tests to save time"], answers: [1], explanation: "Automated tests in continuous integration catch broken features within minutes." },
    ];
    for (const q of scenario2) {
      const { id, ...d } = q;
      await prisma.question.upsert({ where: { id }, create: { id, type: "SCENARIO", subject: "SE", difficulty: 2, scenarioId: sc2.id, ...d, source: "SEED", status: "LIVE", contentHash: contentHash(d.text, d.options) }, update: {} });
    }
    await prisma.question.upsert({
      where: { id: "seed-x-code1" },
      create: {
        id: "seed-x-code1", type: "CODE", subject: "PROG", topic: "Functions", difficulty: 2, language: "python",
        text: "Read an integer n from input and print the sum of all even numbers from 1 to n.",
        starterCode: "n = int(input())\n# your code here\n", options: [], answers: [],
        tests: [{ input: "10", expected: "30", hidden: false }, { input: "1", expected: "0", hidden: false }, { input: "100", expected: "2550", hidden: true }, { input: "7", expected: "12", hidden: true }],
        explanation: "Loop from 2 to n in steps of 2 and add, or use the formula k(k+1) where k = n // 2.", source: "SEED", status: "LIVE",
      },
      update: {},
    });
    await prisma.question.upsert({
      where: { id: "seed-x-code2" },
      create: {
        id: "seed-x-code2", type: "CODE", subject: "DSA", topic: "Arrays", difficulty: 2, language: "javascript",
        text: "The input is one line of space-separated integers. Print the largest number.",
        starterCode: "const nums = require(\"fs\").readFileSync(0, \"utf8\").trim().split(/\\s+/).map(Number);\n// print the largest number\n", options: [], answers: [],
        tests: [{ input: "3 9 2", expected: "9", hidden: false }, { input: "-5 -2 -9", expected: "-2", hidden: true }, { input: "7", expected: "7", hidden: true }],
        explanation: "Start with the first number and keep the larger one as you go, so arrays of negative numbers also work.", source: "SEED", status: "LIVE",
      },
      update: {},
    });
    console.log(`Seed: question bank ready (${await prisma.question.count({ where: { status: "LIVE" } })} live questions).`);
  }

  // ---------- Lessons for every subject ----------
  if (force || (await prisma.lesson.count()) === 0) {
    const lessons: { subject: Subject; topic: string; title: string; notes: string; videoUrl: string | null; order: number }[] = JSON.parse(readFileSync(join(process.cwd(), "seed", "lessons.json"), "utf8"));
    for (const l of lessons) if (!(await prisma.lesson.count({ where: { subject: l.subject, title: l.title } }))) await prisma.lesson.create({ data: l });
    console.log(`Seed: ${lessons.length} lessons ready.`);
  }

  // ---------- Test blueprints (editable in Super admin > Tests and schedule) ----------
  // NSCT 2027 design: the ten Computing Core courses carry equal weight. Section II (Domain Core) is added
  // by the test engine for each student's programme, so it is not listed here.
  const coreEach = (n: number) => ({ PF: n, OOP: n, DB: n, DS: n, SEC: n, AI: n, NET: n, SE: n, OS: n, AA: n });
  const blueprints = [
    { key: "DIAGNOSTIC", name: "Diagnostic test", counts: coreEach(2), durationMin: 40, passMark: 50, negativeMarking: 0 },
    { key: "MOCK", name: "Full mock test", counts: coreEach(5), durationMin: 90, passMark: 50, negativeMarking: 0 },
    { key: "NATIONAL_MOCK", name: "National mock test", counts: coreEach(5), durationMin: 90, passMark: 50, negativeMarking: 0 },
  ];
  for (const b of blueprints) {
    const cur = await prisma.blueprint.findUnique({ where: { key: b.key } });
    if (!cur) await prisma.blueprint.create({ data: { ...b, difficulty: { 1: 25, 2: 50, 3: 25 } } });
    // A blueprint still on the 2026 areas is moved to the 2027 design once. A 2027 blueprint edited by the admin is left alone.
    else if (["PS", "PROG", "DSA", "WEB"].some((k) => ((cur.counts ?? {}) as Record<string, number>)[k] > 0)) {
      await prisma.blueprint.update({ where: { key: b.key }, data: { counts: b.counts, durationMin: b.durationMin } });
      console.log(`Seed: blueprint ${b.key} moved to the NSCT 2027 design.`);
    }
  }

  // ---------- Help centre FAQ ----------
  for (const [category, question, answer, order] of [
    ["Account", "How do I sign in?", "Use Google, an email link, or your mobile number with a code sent by SMS.", 1],
    ["Account", "Do I need a CNIC?", "No. You register with your university roll number. Your university focal person verifies it.", 2],
    ["Account", "Why is my account pending?", "Your university focal person checks your roll number. You can use the diagnostic, practice and lessons while you wait.", 3],
    ["Account", "My university or department is not in the list", "Choose Other for now and send a support request with the correct name. The team adds it within 2 working days.", 4],
    ["Tests", "What happens if my internet drops during a test?", "Your answers are saved every 15 seconds and kept on your device. Keep the page open. They sync when the connection returns.", 1],
    ["Tests", "Why does the test go full screen?", "Mock tests follow exam rules: full screen, no copy and paste, and leaving the window is recorded. Flagged tests do not receive certificates.", 2],
    ["Tests", "Can I get extra time?", "Students with a disability can ask their university focal person to add extra time to their account.", 3],
    ["Tests", "I think an answer key is wrong", "On your result page press Request re-check on that question. The team replies within 2 working days.", 4],
    ["Tests", "What is a lab test?", "A test your department runs in a computer lab. Your invigilator shows an access code on the board. Results appear after the department releases them.", 5],
    ["Certificates", "How do I get a certificate?", "Pass a full mock or the national mock with no integrity flags, on a verified account. Employers can check it with its code.", 1],
    ["Payments", "Do I have to pay?", "No. Core preparation is free. Students whose university has a plan or sponsor get Pro free. Others can buy Pro with JazzCash, Easypaisa or a card.", 1],
    ["About NSCT", "When is NSCT 2027?", "The computer based test is announced for 23 and 24 January 2027. Check the official announcement for any change.", 1],
    ["About NSCT", "What is the pattern of NSCT 2027?", "Part A is a 2 hour paper of single best answer MCQs with four options and no negative marking. Section I covers ten Computing Core courses with equal weight and is 75% of Part A. Section II covers three Domain Core courses of your own programme and is 25%. Part B is one scenario where you write a prompt in 30 minutes.", 3],
    ["About NSCT", "Which courses are in Section I?", "Programming Fundamentals, Object Oriented Programming, Database Systems, Data Structures, Information Security, Artificial Intelligence, Computer Networks, Software Engineering, Operating Systems and Analysis of Algorithms.", 4],
    ["About NSCT", "What kind of questions should I expect?", "Questions test thinking, not memory. The design is about 25% Understand, 30% Apply, 25% Analyse and 20% Evaluate. Code is short and only in C, C++, Java, Python or SQL. No calculator is allowed, so the numbers are simple.", 5],
    ["About NSCT", "How do I practise Part B?", "Open Part B practice. You get a scenario and 30 minutes to write one prompt of about 300 to 600 words. Your prompt is marked on five criteria out of 100, with feedback on each one.", 6],
    ["About NSCT", "Can I practise the Section II courses of my programme?", "Yes, once the questions for your programme are loaded. Your three Domain Core courses then appear in Preparation after the ten Computing Core courses, and your mock papers include Section II. Computer Science and Software Engineering are loaded first. The other programmes follow.", 7],
    ["About NSCT", "Is TayariHub an official platform?", "No. TayariHub is an independent, free preparation platform by SimFusion (Private) Limited and is not affiliated with any government body or organisation.", 2],
  ] as [string, string, string, number][])
    if (!(await prisma.faq.count({ where: { question } }))) await prisma.faq.create({ data: { category, question, answer, order } });

  // ---------- National mock window and a starter feedback survey ----------
  if (!(await prisma.testWindow.count({ where: { name: "National mock 1" } }))) await prisma.testWindow.create({ data: { name: "National mock 1", blueprintKey: "NATIONAL_MOCK", opensAt: new Date("2026-12-06T09:00:00+05:00"), closesAt: new Date("2026-12-07T21:00:00+05:00") } });
  if (!(await prisma.testWindow.count({ where: { name: "National mock 2" } }))) await prisma.testWindow.create({ data: { name: "National mock 2", blueprintKey: "NATIONAL_MOCK", opensAt: new Date("2027-01-09T09:00:00+05:00"), closesAt: new Date("2027-01-10T21:00:00+05:00") } });
  if (!(await prisma.survey.count())) await prisma.survey.create({ data: {
    title: "How is TayariHub working for you?", audience: "STUDENT", active: true,
    questions: [{ q: "How useful are the mock tests?", type: "scale" }, { q: "How clear are the explanations?", type: "scale" }, { q: "How easy is the site to use?", type: "scale" }, { q: "What should we add or improve?", type: "text" }],
  } });
  // ---------- Old FAQ wording that named other organisations ----------
  await prisma.faq.deleteMany({ where: { question: { in: ["Is NSCT Ready an official HEC platform?", "Is NSCT Ready an official platform?"] } } });
  await prisma.faq.updateMany({ where: { question: "When is NSCT 2027?" }, data: { answer: "The computer based test is announced for 23 and 24 January 2027. Check the official announcement for any change." } });

  // ---------- Study material videos (verified YouTube links from Harvard CS50, MIT and others) ----------
  if ((await prisma.studyVideo.count()) === 0) {
    const CS50_FULL = "LfaMVlDaQ24"; // Harvard CS50 (2023) full course, freeCodeCamp
    const V: [string, string, string, { v?: string; list?: string; t?: number }][] = [
      ["PS", "Computational thinking and problem solving (CS50x 2024 lectures)", "Harvard CS50", { list: "PLhQjrBD2T381WAHyx1pq-sBfykqMBI7V4" }],
      ["PS", "Algorithms: searching, sorting and running time", "Harvard CS50", { v: CS50_FULL, t: 25178 }],
      ["PROG", "Harvard CS50: full computer science course", "Harvard CS50 on freeCodeCamp", { v: CS50_FULL }],
      ["PROG", "Python, topic by topic (CS50 Python shorts)", "Harvard CS50", { list: "PLhQjrBD2T381eWtNm274cXo8zxUFX-lyn" }],
      ["DSA", "Introduction to Algorithms (MIT 6.006)", "MIT OpenCourseWare", { list: "PLUl4u3cNGP61Oq3tWYp6V_F-5jb5L2iHb" }],
      ["DSA", "Data structures: linked lists, trees, hash tables", "Harvard CS50", { v: CS50_FULL, t: 41193 }],
      ["DB", "SQL and relational databases", "Harvard CS50", { v: CS50_FULL, t: 57482 }],
      ["SE", "Testing, CI/CD and scalability (CS50 Web)", "Harvard CS50", { list: "PLhQjrBD2T380xvFSUmToMMzERZ3qB5Ueu" }],
      ["WEB", "Web programming with Python and JavaScript (CS50 Web)", "Harvard CS50", { list: "PLhQjrBD2T380xvFSUmToMMzERZ3qB5Ueu" }],
      ["WEB", "HTML, CSS and JavaScript", "Harvard CS50", { v: CS50_FULL, t: 65910 }],
      ["WEB", "HTTP and REST APIs, full course", "freeCodeCamp", { v: "2JYT5f2isg4" }],
      ["AI", "Artificial Intelligence with Python, full course", "Harvard CS50 on freeCodeCamp", { v: "5NgNicANyqM" }],
      ["AI", "CS50 AI lectures, one by one", "Harvard CS50", { list: "PLhQjrBD2T381PopUTYtMSstgk-hsTGkVm" }],
      ["NET", "How does the internet work? Full course", "freeCodeCamp", { v: "zN8YNNHcaZc" }],
      ["NET", "Computer networking course", "freeCodeCamp", { v: "qiQR5rTSshw" }],
      ["OS", "Operating systems lectures", "IIT Bombay, Prof. Mythili Vutukuru", { list: "PLDW872573QAb4bj0URobvQTD41IV6gRkx" }],
      ["SEC", "Cybersecurity", "Harvard CS50", { v: CS50_FULL, t: 90328 }],
    ];
    await prisma.studyVideo.createMany({ data: V.map(([subject, title, channel, x], i) => ({ subject: subject as never, title, channel, youtubeId: x.v ?? null, playlist: x.list ?? null, startSec: x.t ?? 0, order: i })) });
    console.log(`Seed: ${V.length} study videos.`);
  }

  // ---------- Remove the old placeholder "Computing" departments nobody uses ----------
  // Earlier versions gave every campus a generic "Computing" department. Each university now keeps its own list.
  {
    const used = new Set([
      ...(await prisma.labTest.findMany({ where: { departmentId: { not: null } }, select: { departmentId: true } })).map((x) => x.departmentId),
      ...(await prisma.question.findMany({ where: { ownerDepartmentId: { not: null } }, select: { ownerDepartmentId: true }, distinct: ["ownerDepartmentId"] })).map((x) => x.ownerDepartmentId),
    ]);
    const stale = await prisma.department.findMany({ where: { name: "Computing", profiles: { none: {} }, users: { none: {} } }, select: { id: true } });
    const ids = stale.map((d) => d.id).filter((id) => !used.has(id));
    if (ids.length) { await prisma.department.deleteMany({ where: { id: { in: ids } } }); console.log(`Seed: removed ${ids.length} placeholder departments.`); }
  }

  // ---------- Super admin account ----------
  // Set SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD in Vercel. The password is set only if the account has none,
  // so changing it later on the Security page sticks. SUPERADMIN_RESET=1 sets it again from the variable.
  const saEmail = process.env.SUPERADMIN_EMAIL?.trim().toLowerCase();
  const saPw = process.env.SUPERADMIN_PASSWORD;
  if (saEmail && saPw) {
    const ex = await prisma.user.findUnique({ where: { email: saEmail } });
    const setPw = !ex?.passwordHash || !!process.env.SUPERADMIN_RESET;
    await prisma.user.upsert({
      where: { email: saEmail },
      create: { email: saEmail, name: "Super admin", role: "ADMIN", status: "ACTIVE", passwordHash: hashPassword(saPw) },
      update: { role: "ADMIN", status: "ACTIVE", failedLogins: 0, lockedUntil: null, ...(setPw ? { passwordHash: hashPassword(saPw), mustChangePassword: false } : {}) },
    });
    console.log(`Seed: super admin ${saEmail} ready${setPw ? " (password set)" : ""}.`);
  }
  await seedQaAccounts(prisma);
  console.log("Seed: complete.");
}

main()
  .catch((e) => { console.error("Seed failed:", e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
