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

## 5. Verified technical decisions (research of 29 Nov 2026)

The research notes live outside the repo. The points that drive the build:

- **Pipecat 1.17.0** (requires Python ≥ 3.11)
  - **Install:** `pip install "pipecat-ai[runner,webrtc,silero,deepgram,google,elevenlabs]==1.17.0"`.
  - **Windows:** binary wheels resolve only on Python **3.12 and 3.13** for x64, so lab PCs need Python 3.12 or 3.13.
  - **The 1.x API is not the 0.0.x API:**
    - `PipelineWorker` + `WorkerRunner` replace `PipelineTask`/`PipelineRunner`.
    - Silero VAD goes in `LLMUserAggregatorParams(vad_analyzer=...)` on `LLMContextAggregatorPair`.
    - Services take `settings=Service.Settings(...)`.
    - Tool schemas live in `pipecat.adapters.llm.schemas.*`.
    - Interruptions are on by default.
    - The bot speaks first via `@worker.rtvi.event_handler("on_client_ready")`, which queues `LLMRunFrame()`.
  - **Dev runner:** `python bot.py -t webrtc` serves the prebuilt UI at `http://localhost:7860/client/`. It needs no Daily account.
- **Speech-to-text:** Deepgram `nova-3` with `language="multi"` handles Hindi + English code-switching. Flux multilingual (`flux-general-multi`) is the documented alternative.
- **LLM:** Gemini, with the model set through `GEMINI_MODEL`.
  - Default: `gemini-3.5-flash-lite`, because the free-tier daily limits of Flash are too low for a class.
  - Billing is recommended for a live class.
  - Pipecat's own default is `gemini-3.6-flash`.
- **Text-to-speech:** ElevenLabs `eleven_flash_v2_5`, which includes Hindi.
  - The voice id comes from the instructor account's **premade** voices, set through `ELEVENLABS_VOICE_ID`.
  - Voice Library voices are refused over the API on the free plan.
- **Optional India-based provider:** Sarvam STT/TTS ships in Pipecat 1.17 (`sarvam` extra). It is documented in the README as an alternative and is not the default.
- **ElevenLabs Agents:** the product is now called "ElevenAgents".
  - Since 9 Nov 2026, Agents Home opens the "Architect" builder; a blank agent is still available.
  - The kit uses these features:
    - system tools: `end_call`, `language_detection`, `transfer_to_agent`, `transfer_to_number`, `skip_turn`, `play_keypad_touch_tone`, `voicemail_detection`
    - native Google Calendar (OAuth) and Cal.com integrations
    - workflows with subagent, tool and transfer nodes
    - versioning → branches → traffic split for A/B tests
    - Security-tab guardrails: Focus, Manipulation, Content and Custom
    - the Tests tab: Next reply, Tool call and Simulation
    - the "Test AI agent" button and a talk-to link
  - **Labels not confirmed in a live account:** the guide marks UI labels "(label may differ)" wherever a live check is pending.
- **Browser speech:**
  - Use `window.SpeechRecognition || window.webkitSpeechRecognition`.
  - Serve over `http://localhost`, because `file://` does not work. A plain-http LAN IP blocks the microphone.
  - `speechSynthesis.speak()` needs a user click first.
  - Split long replies by sentence to avoid Chrome's ~15 s cut-off.
  - Weather: Open-Meteo geocoding `/v1/search` then forecast `current=temperature_2m,weather_code&timezone=auto`. CORS is allowed and no key is needed. Show the "Weather data by Open-Meteo.com" attribution.
- **Age terms (unresolved — decision for BGIEM):**
  - Deepgram, ElevenLabs and the Gemini API require users to be 18+.
  - Gemini and ElevenLabs also restrict apps directed at under-18s; ElevenLabs allows them only with its written approval.
  - The kit therefore supports **trainer-operated accounts**: students design the prompts, flows and code, and a trainer or mentor account runs the paid services.
  - The trainer guide states the decision BGIEM must take before running the bootcamp with under-18 students.

## 6. Shared sample data (identical across Day 1, Day 2 and Day 3)

All of this data is fictional and labelled as such wherever it appears.

**Riverside Demo School, Narmada Road, Jabalpur**

| Item | Detail |
|---|---|
| School hours | Monday to Saturday, 8:00 am to 2:00 pm |
| Office hours | Monday to Friday, 9:00 am to 4:00 pm; Saturday, 9:00 am to 12:00 pm |
| Closed | Sundays and listed holidays |
| Phone | +91 98765 00000 (sample) |
| Email | office@riverside-demo.example |
| Principal | "Mrs. A. Sharma (sample)" |
| Classes | Nursery to Class 12; CBSE (sample) |
| Bookable appointments | `campus visit` (for new parents) and `parent-teacher meeting` |
| Weekday slots | 10:00, 11:00, 12:00 and 15:00 |
| Saturday slots | 10:00 and 11:00 |
| Sunday slots | none |

**Fee reminder (outbound)**

| Item | Detail |
|---|---|
| Term | Term 2 |
| Amount | ₹12,500 (sample) |
| Due date | 15 December 2026 |
| How to pay | at the school office or through the school app |
| Payment details | never collected on the call |

**CareWell Demo Clinic, Jabalpur**

| Item | Detail |
|---|---|
| Doctors | Dr. R. Mehta (general physician), Dr. S. Khan (paediatrics) |
| OPD hours | 10:00 am to 1:00 pm and 5:00 pm to 8:00 pm, Monday to Saturday |
| Emergencies | the agent always says "call 112 or go to the nearest hospital" |

**Demo Institute of Technology, Jabalpur**

| Item | Detail |
|---|---|
| Courses | B.Tech in CSE, CSE (AI & ML), ECE and Mechanical |
| Admission route | JEE Main / state counselling |
| Enquiry desk hours | 10:00 am to 5:00 pm |
| Fees | the agent always says "as per the official prospectus" and never quotes a number |
