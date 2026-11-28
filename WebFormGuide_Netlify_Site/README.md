# Build Your First Web Form: Netlify site

Students log in, the guide saves their progress, they get a Code Lab editor in a second tab, and you get a teacher dashboard.

## What is inside
| Path | What it is |
|---|---|
| `public/index.html` | The student site (Guide, Code Lab and Me tabs) |
| `public/teacher.html` | Your dashboard (teacher password) |
| `netlify/functions/api.mjs` | The server part: accounts, saved progress, saved projects, teacher data |
| `netlify.toml`, `package.json` | Netlify settings |
| `guide_src/` | Source of the guide (only needed if you want to change lessons, then run `python3 guide_src/build_site.py`) |
| `dev-server.mjs` | Optional: run the whole site on a computer for testing (`npm install`, then `node dev-server.mjs`) |

Student data lives in **Netlify Blobs** (built into Netlify, no other account or database needed).

## Deploy (about 15 minutes, once)
Use **Git deploy** (recommended). A plain drag-and-drop deploy is not recommended because the server function needs its package installed.

1. Make a free GitHub account and a new empty repository (for example `webform-guide`).
2. Unzip this folder and upload **everything inside it** to the repository (GitHub: *Add file → Upload files*, drag all the files and folders, then *Commit*).
3. On Netlify: *Add new site → Import an existing project → GitHub →* choose the repository.
   - Build command: leave empty
   - Publish directory: `public`
   - Functions directory: `netlify/functions` (already in `netlify.toml`)
4. Before the first deploy finishes, open *Site configuration → Environment variables* and add three:

| Name | Value |
|---|---|
| `AUTH_SECRET` | any long random text, 40 or more characters (this signs the login tokens; never share it) |
| `TEACHER_PASSWORD` | your password for the teacher page |
| `CLASS_CODE` | a word you give your students so strangers cannot register (optional but recommended) |

5. *Deploys → Trigger deploy → Deploy site* (environment variables only apply to new deploys).
6. Check `https://YOUR-SITE.netlify.app/api/health`. You should see `"secret":true,"teacher":true`.
7. Open `/teacher.html`, log in with your teacher password and import your class list (see below). Then open the site and log in as one student to test. Delete the test student when you are done.

Alternative with the Netlify CLI: `npm install`, `npx netlify login`, `npx netlify link`, then `npx netlify deploy --prod`.

## Using it
## Importing your class list
1. Open `/teacher.html`, log in, tap **＋ Import class list**.
2. Either choose a CSV file or paste rows straight from Excel / Google Sheets. Columns: **Student ID, Name, Section** (Section is optional). You can also have separate *Last name* and *First name* columns (shown as "Last, First"). A header row is detected by itself. *Download blank template* gives you a sample.
3. Tap **Check list**. You see which rows are ready, which already have accounts and which need a fix (missing name, bad ID, listed twice). Nothing is saved yet.
4. Tap **Import**. Up to hundreds of students at once. Importing the same list again is safe: existing students are skipped, and their password and progress are never touched. Tick *update names and sections* if you corrected the list.
5. Tell your students: *open the link, username = your student ID, password = your student ID, then change your password in the 👤 tab.*

Rules for IDs: 3 to 30 letters, numbers, `-`, `.` or `_`. Spaces and capitals are ignored when logging in. If Excel dropped leading zeros (0012345 became 12345), format the ID column as Text and export again.

**Students:** open the link and log in with the student ID as both username and password. A yellow bar reminds them to change the password until they do. After that the ID no longer works as a password. On the same phone they stay logged in for 60 days. Progress saves by itself (look for *Saved* at the top). If the signal drops, work stays on the phone and uploads later.

**Code Lab tab:** three files (index.html, style.css, script.js), live preview, a Console that shows `console.log` and errors, a row of symbol keys for phones, five starter templates, up to 25 saved projects per student, Download and Share. Every code box in the guide has an *Open in Code Lab* button.

**You (teacher page):**
- Progress table for every student: overall %, steps, checkpoints, final tests, minutes, last active. Search, filter by section, sort, export CSV.
- Click a student: checkpoint results question by question, their final project code (view and run), edited step code, every Code Lab project (view and run).
- *Hardest checkpoint questions* and *where students are stuck*, across the class.
- *Reset password to student ID* for a student who forgot it (they log in with the ID again and are asked to pick a new password). *Set a new password…* if you prefer to choose one. *Delete student* removes everything about them.
- The list marks students whose password is still the ID, and a card shows how many have never logged in.
- The switch *Let students create their own accounts* turns self-registration on or off. **Turn it off after importing** so only people on your list can get in.

## Good to know
- Passwords are stored only as salted hashes. Nobody, including you, can read them. 8 wrong tries lock an account (or the teacher page) for 10 minutes.
- Students can read and run only their own data. The teacher page needs the teacher password for every request.
- Student code runs in a sandboxed frame, so it cannot read logins or other students' data.
- **Weak point of ID passwords:** until a student changes it, anyone who knows (or guesses) another student's ID can open that account and see or change their progress. IDs are not secret. This is why the site nags until the password is changed and why you can see who has not changed it. Ask students to change it in the first session, then check the *Password still ID* column in the CSV.
- Students who have not logged in yet are the ones at risk: someone else can log in first and change the password. Reset that student to their ID if it happens.
- Self-registration is off after you switch it off in the teacher page. `CLASS_CODE` only applies to self-registration.
- Back up now and then with the **CSV** button. Student data is kept between deploys.
- Check your Netlify plan's usage page after the first week. A class sends only small requests, but plan limits change.
- The registration box asks students to agree to saving their data (Data Privacy Act of 2012). Tell them not to type private information in the Code Lab.
