# Code the Voice – Bootcamp Kit: Build Spec

This spec is the single source of truth for the files under `bootcamp/` and for the
handbook PDFs. It follows the approved proposal (`source/code-the-voice-proposal.html`):
3 days × 3 hours, four modules, every team builds an **inbound** agent, and teams that
finish early build an **outbound** agent in **simulation** (no real phone calls).

## 1. Audience and constraints

- **Students:** Class 11–12, basic Python, working in teams of 2–3 on school lab PCs
  (mostly Windows, Google Chrome). Many are under 18.
- **Accounts and keys:** No student creates an AI-service account. BGIEM provides an
  ElevenLabs workspace and temporary, usage-limited API keys. Students aged 18 or over
  may optionally use their own free ElevenLabs account on Day 2. Keys never go into any
  file that is committed; only `.env.example` is committed.
- **Language:** All kit material is written in plain English. Agents speak English and
  Hindi, and must cope with Hinglish (Hindi written in Roman script).
- **Practice data:** All sample organisations and their data are **fictional**, and
  every knowledge-base file says so at the top. Real institutions (BGIEM, the schools)
  never appear with invented facts.
  - `Riverside Demo School, Jabalpur`: the school helpdesk. This is the main thread
    across all three days.
  - `CareWell Demo Clinic, Jabalpur`: the clinic appointment desk.
  - `Demo Institute of Technology, Jabalpur`: the admission enquiry line.
  - Exam tutor: Class 11 Physics, chapter "Motion in a Straight Line", written as our
    own short notes. No textbook text is copied.
- **Safety:**
  - Every agent prompt carries guardrails: it stays on topic, refuses unsafe or
    personal-data requests, never asks for Aadhaar numbers, passwords or payment
    details, and hands over to a human when unsure.
  - Bookings use sample data only.

## 2. Layout

```
bootcamp/
  README.md                      kit overview, day-by-day map, quick start, accounts and keys
  day1-voice-loop/               Module 2 mini-lab (Day 1)
    README.md
    starter/   index.html style.css app.js brain.js     (TODOs; runs from minute one)
    solution/  index.html style.css app.js brain.js
    tests/                       node:test unit tests for brain.js + Playwright e2e with mocked speech APIs
  day2-elevenlabs/               Module 3 (Day 2)
    README.md                    click-by-click build guide mapped to the Day 2 sessions
    agents/                      one file per agent: role, first message, system prompt, settings, tools, test script
      01-school-helpdesk.md                 inbound (main thread)
      02-clinic-appointment-desk.md         inbound
      03-admission-enquiry.md               inbound
      04-exam-revision-tutor.md             inbound
      05-outbound-fee-reminder.md           outbound (simulation)
      06-outbound-appointment-confirmation.md outbound (simulation)
    knowledge-base/              fictional source documents to upload
    workflow-designs.md          workflow + sub-agent designs
    guardrails-checklist.md
    live-testing-scorecard.md
  day3-pipecat/                  Module 4 (Day 3)
    README.md                    setup (venv, install, .env), run, open browser, what to change, troubleshooting
    requirements.txt             pinned
    .env.example
    booking_db.py                SQLite booking store (auto-create + seed)
    bot.py                       STARTER: runs as-is; TODO 1–3 for students
    bot_solution.py              all TODOs done + outbound mode
    tests/                       pytest: DB, function handlers, pipeline construction, runner smoke
  feedback-form.md               Google Form questions (Day 3 feedback)
source/ctv-student-handbook.html → BGIEM_Code_the_Voice_Student_Handbook.pdf
source/ctv-trainer-guide.html    → BGIEM_Code_the_Voice_Trainer_Guide.pdf
```

## 3. Component requirements

### Day 1: browser voice loop (`bootcamp/day1-voice-loop`)

- Plain HTML, CSS and JS with no build step. Students serve it with
  `python -m http.server 8000` and open `http://localhost:8000`, because speech
  recognition needs a secure context.
- **Architecture:** `brain.js` holds pure functions (intent detection and reply text)
  and is testable in Node. `app.js` handles the DOM and the browser speech APIs.
- **Features:**
  - a mic button and a transcript log
  - an English / Hindi switch (`en-IN` / `hi-IN`)
  - spoken replies through speechSynthesis, using a matching voice when one exists
  - a "stop speaking" control that cancels speech
- **Intents (solution):** greeting, time, date, a simple timer, basic arithmetic, a
  joke, Riverside Demo School info (timings and contact), and fallback.
- **Bonus intent:** weather through Open-Meteo (geocoding, then forecast), with
  graceful error handling.
- **Keywords:** each intent matches English, Hindi in Devanagari, and Hinglish.
- **Starter:** the same app with TODOs: (1) speak the reply, (2) handle the recognition
  result, (3) add one intent. The starter must load and run without errors before any
  TODO is done.
- **Tests:**
  - unit tests for every intent in all three scripts
  - Playwright e2e for the solution: mock SpeechRecognition and speechSynthesis, click
    the mic, simulate a phrase, and assert the spoken reply
  - a check that the starter page loads with no console errors

### Day 2: ElevenLabs kit (`bootcamp/day2-elevenlabs`)

- Every UI label and feature name must match the current ElevenLabs Agents platform,
  using the research facts. Anything unconfirmed is marked "(check in your dashboard)".
- Each agent file contains:
  - purpose and type (inbound or outbound simulation)
  - first message
  - a full system prompt in sections: Role, Goal, Tone, Steps, Rules / Guardrails,
    Hindi-English handling, and Handover
  - recommended voice, LLM and language settings
  - knowledge-base file(s) to attach
  - tools to enable
  - 5 test lines, including 2 that try to break the guardrails
- **Calendar booking:** follow the officially documented method from the research,
  with a safe demo calendar.
- **README:** maps exactly onto the Day 2 sessions in the proposal (getting started →
  prompt/voice/LLM → workflows and sub-agents → A/B testing and knowledge base →
  calendar and system tools → guardrails → advanced settings → live testing), with
  timings.

### Day 3: Pipecat bot (`bootcamp/day3-pipecat`)

- **Stack:** Pipecat 1.x (pinned), with the dev runner, SmallWebRTC browser client,
  Silero VAD, Deepgram STT, Google Gemini LLM and ElevenLabs TTS.
- **Functions:** `check_available_slots(date)` and
  `book_appointment(name, date, time)` work in the starter. The solution adds
  `cancel_booking(booking_id)`.
- The system prompt includes today's date, so "kal" / "tomorrow" resolves to a date.
- `AGENT_MODE=inbound|outbound` selects the persona. Outbound simulation is a
  fee-reminder call that greets first and follows a script.
- **Starter TODOs:**
  1. persona and first message
  2. add a new function: a commented scaffold for `cancel_booking`
  3. voice and language settings
- **Tests:**
  - DB unit tests
  - handler tests with a fake params object
  - pipeline construction with fake keys and no network
  - a dev-runner smoke test: start the runner, check the client URL returns 200, stop it

### Handbooks

- **Student handbook:** module-wise, step-by-step, and matched to the kit files.
- **Trainer guide:**
  - a minute-by-minute run-sheet that matches the proposal timings
  - a setup checklist for T-7, T-3, T-1 and the day itself
  - accounts and keys, troubleshooting, and a backup plan
- Same visual style as the other BGIEM PDFs: Source Serif 4, the BGIEM letterhead and
  the red accent.

## 4. Done means

- All tests pass in this container, and the exact commands are in each README.
- Every external fact (API names, UI labels, model ids, limits) either comes from the
  research notes or is marked as needing a check.
- No secrets are committed. `.env` and `*.db` are git-ignored.
- PDFs render cleanly with no overflow or orphaned headings.
