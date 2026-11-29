# Code the Voice: Bootcamp Kit

Code the Voice is a three-day bootcamp in which Class 11 and 12 students build AI voice agents. BGIEM (Baderia Global Institute of Engineering & Management, Jabalpur) runs it in the school's computer lab, three hours a day (540 minutes in all), for up to 40 students working in teams of 2 or 3 on lab PCs with Windows and Google Chrome. Every team builds a voice agent on the cascade architecture (listen, think, act, speak) twice: first without code on ElevenLabs, then in Python with Pipecat. Every team builds an inbound agent. Teams that finish early also build an outbound one, in simulation, with no real phone calls. On the last day, each team's agent takes a live call in front of the school's teachers. The approved proposal, with the full timings, is [BGIEM_Code_the_Voice_Proposal.pdf](../BGIEM_Code_the_Voice_Proposal.pdf).

This page is the front page of the kit for trainers. It shows what each folder is for, how to start each day and how to run the tests. The minute-by-minute run-sheets are in the trainer guide.

| Document | Who it is for | What is in it |
|---|---|---|
| [BGIEM_Code_the_Voice_Proposal.pdf](../BGIEM_Code_the_Voice_Proposal.pdf) | Schools | The approved plan and the day-wise timing breakdown |
| [BGIEM_Code_the_Voice_Trainer_Guide.pdf](../BGIEM_Code_the_Voice_Trainer_Guide.pdf) | Trainers and mentors | The age-terms decision, accounts and keys, preparation checklist, run-sheets for each day, troubleshooting, backup plan |
| [BGIEM_Code_the_Voice_Student_Handbook.pdf](../BGIEM_Code_the_Voice_Student_Handbook.pdf) | Students | Module-wise steps, key ideas, worksheets, Demo Day |
| Each day's `README.md` in this folder | Trainers, mentors and students | The exact commands, steps, checkpoints and troubleshooting for that day |

## Day-by-day map

| Day | Module | Folder | What teams build | Minutes |
|---|---|---|---|---|
| 1 | 1. AI Voice Agents Landscape | none | Nothing yet. Teams watch a finished agent take a live call and learn where voice agents are used. | 45 |
| 1 | 2. Foundations of AI Voice Agents and Their Architectures | `day1-voice-loop/` | A listen-think-speak loop in Chrome. Teams do TODO 1 to 3 in the starter during the 40-minute mini-lab inside the Cascade Architecture session (1:10 to 2:10). In the wrap-up, each team chooses its use case. | 115 |
| 2 | 3. Building Voice Agents on a No-Code Platform (ElevenLabs) | `day2-elevenlabs/` | One inbound agent from agent files 01 to 04: school helpdesk, clinic desk, admission enquiry line or exam revision tutor. It has a structured prompt, English and Hindi, a workflow with sub-agents, a knowledge base, an A/B branch, Google Calendar booking and guardrails, and another team tests it live. Fast teams: an outbound simulation (agent 05, then 06). | 160 |
| 3 | 4. Building Code-Based Voice Agents with Pipecat | `day3-pipecat/` | The Riverside Demo School helpdesk in Python. `bot.py` runs as it is, then teams do TODO 1 (persona and first message), TODO 2 (a new function, `cancel_booking`) and TODO 3 (voice and language settings). Fast teams: the outbound fee-reminder mode in `bot_solution.py` (`AGENT_MODE=outbound`). | 100 |
| 3 | Capstone, Demo Day and Feedback | `day3-pipecat/`, `feedback-form.md` | Teams fix the top three items on their fix list and rehearse. At Demo Day, each team's agent (no-code or code) takes a live call in front of the teachers' panel. Then the feedback form, certificates and awards. | 70 |
| All | Breaks, recaps and daily wrap-ups | | | 50 |
| | **Total** | | | **540** |

Each day is 180 minutes:

- **Day 1:** Modules 1 and 2 (160), plus a break and the wrap-up (20).
- **Day 2:** Module 3 (160), plus the recap and a break (20).
- **Day 3:** Module 4 (100), Capstone, Demo Day and Feedback (70), and a break (10).

## What is in this folder

```
bootcamp/
  README.md                    this page
  feedback-form.md             Google Form questions for Day 3 Feedback and Closing
  day1-voice-loop/             Day 1, Module 2 mini-lab (no accounts, no keys)
    README.md                  run steps, TODO 1 to 3, troubleshooting, tests
    package.json               lets Node run the tests (npm test)
    starter/                   index.html  style.css  app.js  brain.js   (students work here)
    solution/                  index.html  style.css  app.js  brain.js
    tests/
      brain.test.mjs           unit tests for both brain.js files
      e2e.test.mjs             Chromium tests with fake speech APIs (Playwright)
  day2-elevenlabs/             Day 2, Module 3 (no code)
    README.md                  click-by-click guide: before the day, then Sessions 1 to 10
    agents/
      01-school-helpdesk.md                    inbound (main thread)
      02-clinic-appointment-desk.md            inbound
      03-admission-enquiry.md                  inbound
      04-exam-revision-tutor.md                inbound
      05-outbound-fee-reminder.md              outbound simulation (fast teams)
      06-outbound-appointment-confirmation.md  outbound simulation (fast teams)
    knowledge-base/            fictional documents to upload once to the workspace
      riverside-demo-school.md
      carewell-demo-clinic.md
      demo-institute-admissions.md
      exam-tutor-motion-notes.md
    workflow-designs.md        workflow designs A, B and C
    guardrails-checklist.md    Security-tab settings and the Guardrail Challenge
    live-testing-scorecard.md  printable scorecard, A/B table and fix list
  day3-pipecat/                Day 3, Module 4 (Python, Pipecat 1.17.0)
    README.md                  setup, keys, run, TODO 1 to 3, outbound mode, troubleshooting, tests
    bot.py                     starter: runs as it is; TODO 1 to 3
    bot_solution.py            all TODOs done, plus the outbound persona
    booking_db.py              SQLite booking store; creates and fills bookings.db
    requirements.txt           pinned Pipecat version and extras
    requirements-dev.txt       requirements.txt plus pytest (for trainers)
    pytest.ini                 test settings
    .env.example               key template; copied to .env on each lab PC
    tests/
      conftest.py
      test_booking_db.py
      test_functions.py
      test_pipeline_build.py
      test_runner_smoke.py
```

Three things are created on each PC and are never committed: `.env` (the keys), `bookings.db` (the Day 3 bookings) and `.venv/` (the Day 3 Python packages). The repository's `.gitignore` already lists them.

## Quick start

These are the first steps for each day. The full steps are in each day's README.

### Day 1: browser voice loop

You need Python 3 and Google Chrome. No accounts, keys or other installs.

1. Open a terminal in `day1-voice-loop/starter`. On Windows: open the folder in File Explorer, click the address bar, type `cmd` and press Enter.
2. Start a small web server:

   ```
   python -m http.server 8000
   ```

   On Windows, if `python` is not found or opens the Microsoft Store, use `py -m http.server 8000`.
3. In Chrome, type `http://localhost:8000` in the address bar yourself. Do not use the address the terminal prints.
4. Click the red mic button and allow the microphone.
5. To run the solution at the same time, open a second terminal in `day1-voice-loop/solution`, run `python -m http.server 8001` and open `http://localhost:8001`.

If the pink box stays although the server is running, follow "The pink box stays" in the Day 1 README. If one lab PC needs that fix, expect every PC to need it.

### Day 2: ElevenLabs (no code)

There is nothing to install. Everything happens in Chrome, in the BGIEM ElevenLabs workspace. An operator (a trainer or mentor) does the clicking, and students design the agent.

1. Before the day, do steps A to H under "Before the day (trainer)" in the Day 2 README. They cover operators, the workspace, the minutes budget, the demo Google calendar, the knowledge-base upload, the reference agent and printing.
2. On the day, the operator opens `https://elevenlabs.io/app/agents` and creates a new agent from the **Blank template** (label may differ).
3. Name the agent with the team code and the agent name, for example `T03 Riverside Helpdesk`.
4. Paste the English first message and the Role section of the prompt from the team's agent file (`agents/01` to `agents/04`). The full prompt follows in Session 3. Then follow Sessions 2 to 10 in the Day 2 README.
5. Test with **Test AI agent** (label may differ), or open the agent's talk-to link: `https://elevenlabs.io/app/talk-to?agent_id=<agent-id>`.
6. Fast teams: build `agents/05-outbound-fee-reminder.md` and open its talk-to link with the sample student name: `https://elevenlabs.io/app/talk-to?agent_id=<agent-id>&var_student_name=Aarav`.

### Day 3: Pipecat (Python)

You need Python 3.12 or 3.13 (64-bit), Google Chrome, the code editor VS Code, a headset and the keys from the trainer. The first install takes several minutes, so do it on every lab PC the day before.

On Windows, open the `day3-pipecat` folder in File Explorer, click the address bar, type `cmd` and press Enter. Then:

```
py -3.12 -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```

On Linux and macOS, in a terminal in `day3-pipecat`:

```
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Next:

1. A trainer or mentor opens `.env` and replaces each `your-...-here` value with the BGIEM key ("Add your keys" in the Day 3 README).
2. Run the starter:

   ```
   python bot.py -t webrtc
   ```

3. Wait for `Bot ready!`, then open `http://localhost:7860/client/` in Chrome and click **Connect**. The bot speaks first.
4. To stop, click **Disconnect**, then press `Ctrl+C` in the terminal.
5. Fast teams: set `AGENT_MODE=outbound` in `.env`, then run `python bot_solution.py -t webrtc`.

If port 7860 is busy, run `python bot.py -t webrtc --port 7861` and open `http://localhost:7861/client/`. The trainer's laptop also runs `python bot_solution.py -t webrtc` for the Day 1 kick-off and the Day 3 live demo.

## Accounts and keys

All accounts belong to BGIEM. No student under 18 creates an account on any AI service (the one optional exception, for students aged 18 or over, is point 5 below). Trainers and mentors operate the accounts, and students design the prompts, flows and code.

| Service | Used for | Who operates it |
|---|---|---|
| None | Day 1 | Chrome's own speech recognition and speech. The weather bonus uses Open-Meteo, which needs no key. |
| ElevenLabs (BGIEM workspace) | Day 2 agents; Day 3 text-to-speech | A trainer or mentor signs in and clicks for each team. |
| Demo Google account and calendar | Day 2 bookings | Only the trainer signs in, when an agent connects to Google Calendar. |
| Deepgram | Day 3 speech-to-text | A BGIEM key in `.env` |
| Google AI Studio (Gemini) | Day 3 language model | A BGIEM key in `.env`, with billing on. Keep `GEMINI_MODEL=gemini-3.5-flash-lite`. |

1. Create the keys a few days before the bootcamp. Give them usage limits where the service allows it.
2. A trainer or mentor types the keys into `.env` in `day3-pipecat` on each lab PC. Keys are never written on the board, shared in chat groups or committed to Git. Only `.env.example` is committed.
3. `ELEVENLABS_VOICE_ID` must be a premade voice id from the BGIEM ElevenLabs account. Step F of "Before the day" in the Day 2 README shows how to find one.
4. Delete or rotate every key the evening after Day 3.
5. Optional, and only with the school's written agreement: students aged 18 or over may use their own free ElevenLabs account on Day 2 (Day 2 README, step A). This departs from section 8 of the proposal, which tells the school that no student creates an account on any AI service. These students still join a trainer-operated team for the calendar session and Live Testing.
6. Check every price, free credit and limit on each provider's pricing page in the week of the bootcamp.

The full list, with the minutes budget, is in section 3 of the [trainer guide](../BGIEM_Code_the_Voice_Trainer_Guide.pdf). Students find their own steps in the [student handbook](../BGIEM_Code_the_Voice_Student_Handbook.pdf).

### Age terms: a decision for BGIEM

Deepgram, ElevenLabs and the Gemini API require their users to be 18 or older, and Gemini and ElevenLabs also restrict apps aimed at under-18s, so this kit defaults to trainer-operated accounts. Before the bootcamp is confirmed with a school, BGIEM must choose one of the options in section 2 of the [trainer guide](../BGIEM_Code_the_Voice_Trainer_Guide.pdf) ("Decision Needed Before Booking a School") in writing, including who speaks on test calls and on Demo Day.

## Run all tests

The tests need no microphone, no keys and no internet. They cannot check the live services, so also make one real call on each lab PC before Day 3, as the Day 3 README says.

### Day 1

You need Node.js 22 or newer, and Playwright with Chromium for the browser tests. Install Playwright once if it is missing:

```
npm install -g playwright
npx playwright install chromium
```

From the repository root:

```
cd bootcamp/day1-voice-loop
npm test
```

`npm test` runs `tests/brain.test.mjs` and `tests/e2e.test.mjs`. If Playwright is missing, the browser tests are skipped, not failed, so check that the summary says `# skipped 0`. Run the tests on a fresh copy of the kit: one test checks that the starter still has its three TODOs, so it fails once students finish them.

### Day 3

Use a virtual environment and `requirements-dev.txt`, which adds `pytest` to `requirements.txt`.

On Windows, from the repository root:

```
cd bootcamp\day3-pipecat
py -3.12 -m venv .venv
.venv\Scripts\activate
pip install -r requirements-dev.txt
python -m pytest
```

On Linux and macOS, from the repository root:

```
cd bootcamp/day3-pipecat
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
python -m pytest
```

The runner smoke test starts the real Pipecat dev runner and is marked `slow`. To skip it, run `python -m pytest -m "not slow"`. The tests use fake keys, a fixed date and a temporary database, so they never touch the real `bookings.db`.

### Results of the last run

Run on 29 November 2026 in the build container (Linux), with Node.js 22.23.4 and Playwright Chromium, and with Python 3.13.18, pipecat-ai 1.17.0 and pytest 9.2.0. The suites have not been run on a Windows lab PC.

| Suite | Command | Result |
|---|---|---|
| Day 1, unit tests | `node --test tests/brain.test.mjs` | 120 pass, 0 fail |
| Day 1, browser tests | `node --test tests/e2e.test.mjs` | 10 pass, 0 fail, 0 skipped |
| Day 1, both | `npm test` | 130 tests: 130 pass, 0 fail, 0 skipped |
| Day 3, all | `python -m pytest` | 99 passed |
| Day 3, without the runner smoke test | `python -m pytest -m "not slow"` | 97 passed, 2 deselected |

The 99 Day 3 tests are: `test_booking_db.py` 45, `test_functions.py` 20, `test_pipeline_build.py` 32 and `test_runner_smoke.py` 2.

## Sample data is fictional

Every organisation, person and number in this kit is fictional practice data. The data is the same on all three days.

| Sample | Where it is used |
|---|---|
| Riverside Demo School, Narmada Road, Jabalpur | The main thread: the Day 1 school intent, Day 2 agents 01, 05 and 06, and the Day 3 bot |
| CareWell Demo Clinic, Jabalpur | Day 2 agent 02 |
| Demo Institute of Technology, Jabalpur | Day 2 agent 03. It never quotes fees. |
| Class 11 Physics, "Motion in a Straight Line" | Day 2 agent 04. These are our own short notes, not textbook text. |
| The student "Aarav" and the Term 2 fee of ₹12,500, due on 15 December 2026 | The outbound fee-reminder agent (Day 2 agent 05 and Day 3 outbound mode) |

1. Every knowledge-base file says at the top that it is fictional.
2. Never replace the samples with real institutions or people, and never add invented facts about BGIEM or a real school.
3. Bookings use sample names only, for example Aarav or Meera, never the students' own names.
4. The agents never ask for Aadhaar numbers, passwords or payment details.
5. Day 2 bookings go only to the BGIEM demo calendar. Day 3 bookings go only to the local `bookings.db`.

## Feedback form

[`feedback-form.md`](feedback-form.md) has the 16 questions for the student feedback form.

1. Before Day 3, copy the questions into a Google Form and make its QR code.
2. Show the QR code in Feedback and Closing (Day 3, 2:45 to 3:00).
3. After the bootcamp, export the responses to Google Sheets and send the school the figures listed under "For the trainer" in the file.
