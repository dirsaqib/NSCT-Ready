# TayariHub

A national platform where computing students in Pakistan prepare for the National Skills Competency Test (NSCT) 2027. Free for students, with an optional Pro plan for students whose university has no plan or sponsor.

Built with Next.js 14, TypeScript, PostgreSQL (Prisma), NextAuth and the Anthropic API for the AI tutor.

## Panels and roles

| Role | Sees | Home |
|---|---|---|
| STUDENT | Own preparation, results, certificates, community | /dashboard |
| FACULTY | Question bank (write, peer review, fix weak items), student doubts | /contribute |
| HOD | Own department: students, verification, reports, announcements | /university |
| CAMPUS_ADMIN | Own campus, same tools | /university |
| FOCAL, CHAIR | Whole university, same tools | /university |
| GOV | Live anonymised national dashboard and published reports | /gov |
| EMPLOYER | Opt-in talent pool, shortlist, messages, hiring tests, certificate checks | /employer |
| SPONSOR | Impact of their sponsorship, PDF impact report | /sponsor |
| ADMIN | Everything | /admin/analytics |

Staff scoping is enforced on the server (`profileScope` in `lib/auth.ts`). Staff roles (except the super admin) must use two-factor sign-in.

## NSCT 2027 framework

The platform follows the HEC and ETC framework for NSCT 2027 (computer based test on 23 and 24 January 2027).

- Part A: single best answer MCQs with four options and no negative marking. Section I covers ten Computing Core courses with equal weight (75%). Section II covers the three Domain Core courses of the student's programme (25%)
- Section I courses: PF, OOP, DB, DS, SEC, AI, NET, SE, OS, AA. Courses, programmes and papers are defined in `lib/syllabus.ts`
- Every question carries a cognitive level (Understand, Apply, Analyse, Evaluate), a graduate attribute (GA2 to GA5) and a competency. No recall questions
- The 2027 question bank is in `seed/questions27-<COURSE>.json` and is loaded by `prisma/seed.ts` on every deploy. Older questions stay in the database but are retired from papers
- Mock papers are built by `nsctPaper` in `lib/tests.ts`. Section II is added to a mock only when all three courses of the programme have enough live questions
- Section II bank so far: Computer Science (TOA, CA, PDC), Software Engineering (SCD, SQE, SRE), Artificial Intelligence (ML, DL, NLP), Data Science (DM, DV, BDA), Information Technology (WT, DBA, SNA), Multimedia and Gaming (MM, GDD, VPT), Bioinformatics (EB, BIO, GEN), Cyber Security (NS, SSD, DF), Information Systems (SA, ERP, MIS) and Computer Engineering (CA, DLD, SS). A student sees the Domain Core courses of their own programme in Preparation (`preparation` in `lib/student.ts`) as soon as those courses have live questions
- Lab tests (focal person, HOD, campus admin) can use a full NSCT Part A paper for one programme: 5 questions from each of the ten Computing Core courses and 5 from each of the three Domain Core courses of that programme, 65 questions, 120 minutes, no negative marking. A campus can be chosen so only its students are eligible. The portal refuses the paper until the programme's Section II bank is ready.
- Part B practice (`/partb`): one scenario, 30 minutes, one prompt of 300 to 600 words, marked on five criteria out of 100. AI marking needs `ANTHROPIC_API_KEY` and can be switched off with `PARTB_AI_MARKING=off`. `PARTB_AI_DAILY` sets the marked attempts per student per day (default 3)
- Reports: students see a skills profile by level, attribute and competency. Staff see a Graduate attributes tab in Result reports and Part B results

## Features

**Sign-in and accounts**
- Password sign-in only. Students sign in with university plus roll number (or email), staff with email. No CNIC
- Students self-register with proof of enrollment; their focal person approves. Focal persons self-register with an appointment letter; the super admin approves
- Bulk upload gives every student a temporary password that must be changed at first sign-in. Focal persons reset student passwords, the super admin resets focal passwords
- Three panels: Student (tests, results, lessons, AI coach), Focal person (own university only: verification, logins, question bank, lab tests, detailed PDF reports for HODs) and Super admin (everything plus system logs)
- Two-factor (authenticator app) for all staff except the super admin, with reset by the super admin
- Account lock after 5 wrong codes, rate limits on sign-in, OTP, AI and payments
- Status: pending, verified, active, blocked. Focal persons verify or ask the student to fix details. Changing roll number or university sends the account back to pending
- English interface

**Students**
- Diagnostic, full mock, subject mini mock, national mock in a scheduled window (one attempt), topic practice with a difficulty filter, mistakes notebook, bookmarks
- Question types: single answer, multi-select with partial credit, scenario-based, and coding (run against tests through Judge0)
- Auto-save every 15 seconds plus a local copy, so a dropped connection loses nothing. Extra time for students with a disability
- Results with percentile, subject radar, comparison with university and national averages, progress over time
- Certificates with a QR code and a public verification page
- Re-check requests on any question, wrong-question reports
- AI tutor, lessons with notes and video, discussion forum, support tickets, FAQ and help, surveys, notifications
- Pro plan through JazzCash, Easypaisa or card, discount codes, referrals (7 days free per paid referral), invoices

**Universities (HOD, campus admin, focal person, chair)**
- Verification queue, student records, extra time, activate or deactivate
- Bulk upload from Excel or a Moodle user export
- Breakdowns by campus, department, program and section, national rank and average
- Subject heatmap, weakest topics, students at risk and not started
- PDF and Excel reports, per-student PDF
- Announcements by in-app, email, SMS and WhatsApp

**Department lab tests (CBT and offline)**
- HODs, campus admins and focal persons schedule a test for their own students, by program, section and semester
- Paper drawn from the department's own bank, the national bank or both, or picked question by question
- **Online lab (CBT):** students use the portal on lab PCs. Locked to the lab's network address and a 6-character access code shown on the projector. The invigilator sees every student live, adds time, restarts a crashed PC, and ends the test for everyone
- **Offline (internet off):** download an encrypted package, run the NSCT Lab Server (`lab-server` folder, Node.js only) on one lab PC, and students connect over the lab network. Answers are saved on that PC after every change and survive a restart. The signed results file is uploaded afterwards and the portal marks every answer again
- Results stay hidden until the department releases them

**Department question bank**
- Faculty, HODs and focal persons upload questions from Excel or CSV (template included), up to 1,000 per file, or write them one by one
- Department questions are live at once for that department's lab tests and never appear in national mocks. National submissions still go through review

**Question bank**
- Submitted, peer review, expert review, live. Only the super admin makes a question live
- Exact and near-duplicate detection, version history, a secure pool for national mocks that contributors never see
- Item analysis: difficulty, discrimination, report flags. Import from Excel

**HEC and government**
- Live dashboard filtered by province, city, sector, program and gender, with a province heatmap and breakdowns by district, city, university and program
- Consenting students only, every group under the minimum size (default 20) withheld
- Published weekly snapshots and archive

**Super admin**
- Analytics (KPIs, 30 day trends, funnel, study hours, readiness, subjects, topics, all breakdowns, consent), drill down from national to student, live activity and server health
- Users and roles with hierarchy pickers, blocking, two-factor reset, Pro grants
- Universities, campuses, departments and programs
- Test blueprints (subject counts, difficulty mix, time, pass mark, negative marking) and national mock windows
- Business: university plans, sponsors and sponsorships, discount codes, payments, refunds, invoices, employers and API keys. Amounts in lakh and crore
- Support tickets and re-checks (uphold for one student or credit everyone), lessons, FAQ, surveys, events and awards
- Settings for branding, notifications, scoring, pricing and limits. Full audit log

## Exam integrity

- Questions picked and graded on the server. Answers never reach the browser before submit
- Options shuffled per student, server deadline with 30 seconds grace
- Full screen required, copy, paste and right-click blocked, student watermark on screen
- Signals recorded: tab switches, full-screen exits, very fast high scores, shared device, shared network, matching answer patterns. Flagged tests get no certificate and appear in Integrity review
- Webcam proctoring is not included, by decision

## Run it locally

Requirements: Node.js 20, Docker.

```bash
cp .env.example .env              # fill in the values
docker compose up -d db
npm install
npx prisma migrate dev --name init
npm run db:seed                   # universities with a main campus, starter questions, FAQ, a national mock window
npm run dev                       # http://localhost:3000
npx tsx scripts/set-role.ts you@example.com ADMIN
```

Checks: `npm run typecheck` and `npm test`.

## Scheduled jobs

Call these with `Authorization: Bearer $CRON_SECRET`:

| Job | Schedule | What it does |
|---|---|---|
| `POST /api/cron/notify` | every minute | Sends queued email, SMS and WhatsApp messages |
| `POST /api/cron/nightly` | 02:00 PKT | Countdown reminders, question discrimination recompute, weekly HEC snapshot on Mondays |

Use Cloud Scheduler, a cron container, or Vercel cron.

## Deploy (recommended: Google Cloud)

1. **App:** Cloud Run, minimum 2 instances, maximum 20, 2 vCPU and 2 GB each. Build with the included Dockerfile
2. **Database:** Cloud SQL PostgreSQL 16 with high availability, PgBouncer or the Cloud SQL connector for pooling, a read replica for dashboards
3. **Edge:** Cloudflare in front for DNS, TLS, caching of static files and DDoS protection
4. **Backups:** automated daily Cloud SQL backups kept 30 days, point-in-time recovery on, a monthly restore test
5. **Staging:** a second Cloud Run service and database, sandbox payment keys, deploy there first
6. **Secrets:** Secret Manager for everything in `.env.example`
7. **Code runner:** a self-hosted Judge0 on a separate VM with no outbound network
8. **Monitoring:** `/api/health` for uptime checks, Cloud Logging, alerts on 5xx and database CPU

Before each national mock: load test with k6 at 20,000 concurrent students, scale minimum instances up, watch Live activity.

## Before going live

- Test JazzCash and Easypaisa in sandbox with the merchant team. Field names follow the public guides
- Register the WhatsApp template and an SMS sender ID with PTA
- Legal review of the terms and privacy pages against PECA and Pakistan's data protection rules
- Keep at least 300 reviewed questions per course, with a separate secure pool for national mocks

## Branding

The platform is independent. Do not use HEC, PSEB, P@SHA or VU logos, and keep the "not affiliated" line in the footer.

## Project layout

```
app/(app)/        signed-in pages for every panel
app/api/          REST endpoints
app/verify/       public certificate verification
lib/              auth, tests, questions, payments, notify, integrity, certificates, reports, settings, i18n
prisma/           schema and seed
components/       UI kit, charts, question editor, navigation
scripts/          set-role
```
- Programme names: sign-up, profile and bulk upload use one list (`PROGRAMME_CHOICES` in `lib/syllabus.ts`). Bulk upload saves the standard programme name and warns about rows whose programme is missing or unknown, because the programme decides which Section II questions a student gets. The mock page shows each student their own paper (`mockPlan` in `lib/student.ts`).
- All campuses report: universities share a `groupName` (Air University and affiliated colleges). A focal person marked `groupWide` by the super admin sees every campus in one report and Excel download (`/group-report`). Campus names are normalised through `lib/campusNames.ts`, and the super admin can merge duplicate campuses at `/admin/campus-cleanup`.
