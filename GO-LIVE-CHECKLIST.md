# TayariHub go-live checklist

## 1. Before you push
- Unzip the newest zip over `D:\SimFusion\NSCT_Portal`, then `git add . && git commit -m "v20" && git push`.
- Never paste passwords, the Google OAuth client secret file or database URLs in chat or in the repository.

## 2. Vercel and Neon settings
- `DATABASE_URL`: the Neon host that has `-pooler` in its name, ending with `?sslmode=require&pgbouncer=true&connection_limit=10&pool_timeout=30`.
- `DIRECT_URL`: the direct Neon host (no `-pooler`). The build uses it for `prisma db push`.
- Check the Neon plan limits (storage, compute hours, connections) and the Vercel Hobby limits (function time, bandwidth). A free plan can fail under a crowd of students on the same hour.
- Keep `NEXTAUTH_URL` and `NEXTAUTH_SECRET` set. Rotate any secret that was ever shared in chat.

## 3. After the build
- Open the Vercel build log. It must end without a type error. The seed step should print the number of questions (about 7,929 national questions).
- Open the site. The first page should say about 7,900+ curated MCQs.

## 4. Test with three accounts
Student (use a test roll number):
- Sign up with a programme from the list. Profile shows that programme.
- Mock tests page shows "Your paper" with your programme and 65 questions, 120 minutes (CS, SE, AI, Data Science, IT) or Section I only (other programmes for now).
- Start Mock 1, answer, submit. Result opens, Part B button shows.
- Try Mock 2 before Mock 1: it must be locked.

Focal person:
- Bulk upload a small Excel with 5 students: two correct programmes, one blank, one misspelt. The blank and misspelt rows must show a warning.
- Create a lab test: "Each student gets the paper of their own programme", pick a campus, leave the network field empty (home) or fill it (lab). Note the access code.
- Sign in as one uploaded student, start the test with the code. Check 65 questions and the countdown.
- Campus results page lists the campus and the programmes.

Super admin:
- Sign in (no authenticator prompt unless you turned it on in Security).
- Student view preview opens.

## 5. Pilot
- Run one real campus test with 10 to 20 students from two programmes, with a spare PC and a focal person present.
- Collect problems: slow pages, wrong programme, wrong time, anything confusing.

## 6. Before 23 and 24 January 2027
- Finish Section II for all programmes (see the question bank status in README).
- Ask two subject teachers to review a sample of each programme's questions in the review workbook.
- Decide on Part B marking (AI or teacher) and tell students how it works.
- Back up the database in Neon (branch or export) one week before and again the day before.

## All campuses report and campus cleanup (v26)

Air University and its affiliated colleges are separate university rows, so a focal person used to see one campus only.
After pushing v26, the super admin does this once:

1. Open Campus cleanup and groups. Tick Air University and the affiliated colleges and save the group "Air University".
   (The build also sets this group by itself.)
2. In part 2, tick All campuses for each focal person who should report across the group.
3. In part 3, merge duplicate campuses (Main Campus, Islamabad Campus, Islamabad E-9 Campus) into one.
4. In part 4, press Link students to campuses, so students who typed a campus name get a campus record.
5. The focal person opens All campuses report. The Excel download has a Summary sheet and an All students sheet, with every campus and college.

## v27 (load fix)
- The bell icon in the top bar now checks for new notices every 5 minutes, and only while the tab is open and visible. Before, every open tab called the database every minute, which kept the database awake and used up Neon compute.
