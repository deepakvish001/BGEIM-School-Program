# Day 2: Build It Without Code (Module 3, ElevenLabs)

On Day 2 every team builds a working voice agent on the ElevenLabs agents platform, without writing code. By the end of the day the agent has a structured prompt, English and Hindi, a knowledge base, calendar booking and guardrails, and other teams have tested it.

The platform has been renamed more than once. It was "Conversational AI", then "ElevenLabs Agents", and it is now called **ElevenAgents**. Older help pages and links still use the old names, and the API still uses the word `convai`. They all mean the same product.

All organisations and details in this kit are **fictional, for practice**.

## What is in this folder

| File | Use it for |
|---|---|
| `README.md` | This guide: before the day, then every session with steps and checkpoints |
| `agents/01-school-helpdesk.md` | Riverside Demo School helpdesk (inbound, main thread, books slots) |
| `agents/02-clinic-appointment-desk.md` | CareWell Demo Clinic desk (inbound, books slots, no medical advice) |
| `agents/03-admission-enquiry.md` | Demo Institute of Technology enquiry line (inbound, never quotes fees, books enquiry desk visits) |
| `agents/04-exam-revision-tutor.md` | Class 11 Physics revision tutor (inbound, quiz style, books the next revision session) |
| `agents/05-outbound-fee-reminder.md` | Fee reminder call (outbound simulation, for fast teams) |
| `agents/06-outbound-appointment-confirmation.md` | Parent-teacher meeting confirmation call (outbound simulation, for fast teams) |
| `knowledge-base/` | Four fictional documents to upload: school, clinic, institute and physics notes |
| `workflow-designs.md` | Workflow designs A (beginner), B (full helpdesk) and C (outbound) |
| `guardrails-checklist.md` | Security-tab settings, prompt rules and the 12-line Guardrail Challenge |
| `live-testing-scorecard.md` | Printable scorecard, A/B comparison table and fix list |

Each agent file has everything a team needs: purpose, first message in English and Hindi, the full system prompt, recommended settings, knowledge base, tools, Analysis tab items and five test lines.

## How to read this guide

- **Operator** means the adult who is signed in to the ElevenLabs dashboard and does the clicking: a BGIEM trainer or mentor. See "Before the day", step A.
- **Students** design the agent: they write and edit the prompt, choose the settings, draw the workflow, write the test lines, and decide what to fix. They tell the operator what to click.
- **(label may differ)** after a button or tab name means the name comes from the ElevenLabs documentation but has not yet been checked in a live account. If you cannot find it, look for a button with a similar name, and check in your dashboard.
- **Checkpoint** tells you when a session's work is done. Do not move on until your team passes it, or ask a trainer.
- **`TEAM_CODE`** in a file means your team code, for example `T03`. Replace it everywhere.

## Dashboard map

These are the places this guide uses. The order of the tabs in your dashboard may differ.

| What | Where | Note |
|---|---|---|
| Agents Home | `https://elevenlabs.io/app/agents` | Since 9 Nov 2026 this opens **Architect**, an AI agent builder. The old home page moved to **Dashboards** (label may differ). |
| New agent | New-agent flow | Offers **Create with Architect**, the **Blank template** or a prebuilt template (labels may differ). We use the Blank template. |
| Agent editor | `https://elevenlabs.io/app/agents/agents/<agent-id>` | The agent ID is the last part of this address. |
| First message, System prompt, LLM, Additional languages, voice | **Agent** tab (label may differ) | |
| Agent voice panel, **TTS model family**, **V4 Turbo**, **Expressive mode** | Click the voice on the Agent tab (labels may differ) | |
| **Test AI agent** | Button in the agent editor (label may differ) | Talks to the agent in the browser. |
| **Workflow** tab | Agent editor | Nodes: Start, Subagent, Dispatch tool, Agent transfer, Transfer to number, Say, Update state, End. |
| Knowledge base | Workspace knowledge base: **Add document**, then **File**, **URL** or **Text** | Upload once, attach to many agents. |
| Versioning, **Branches**, **Create branch**, **Edit traffic split**, **See analytics** | Agent settings (labels for the versioning switch may differ) | Needed for the A/B test. |
| Tools, system tools, Google Calendar **Connect** | **Tools** tab (label may differ) | |
| **Security** tab | Agent editor | Guardrails: **Focus**, **Manipulation**, **Content**, **Custom**. |
| **Advanced** tab | Agent editor (label may differ) | **Take turn after silence**, turn eagerness, **Client Events**, **Call limits** (labels may differ). |
| **Analysis** tab | Agent editor | **Evaluation criteria** and **Data collection**. |
| **Tests** tab | Agent editor | Test types: **Next reply**, **Tool call**, **Simulation**. |
| **Call history** | Agent editor or workspace (location may differ) | Transcripts and analysis results of past calls. |
| Talk-to link | `https://elevenlabs.io/app/talk-to?agent_id=<agent-id>` | Opens public agents only (agents are public by default). |

Two recent renames (23 Nov 2026, labels may differ): the setting "Enable chat mode" is now **Text only**, and the Version Control tab "Environment variables" is now **Environments**.

## Before the day (trainer)

### A. Decide who operates the dashboard

ElevenLabs' Terms of Service and Prohibited Use Policy say that users must be 18 or older, and that apps aimed at under-18s need ElevenLabs' written approval. The "ElevenLabs for Students" offer covers only university students aged 18 or over in a few countries, not India.

1. **Default: trainer-operated or mentor-operated.** An adult operator signs in to the BGIEM workspace and does all the clicking. Students design everything and tell the operator what to change. No student creates an account.
2. **Students aged 18 or over** may use their own free ElevenLabs account and be their own operator, but only if the school agrees in writing. Section 8 of the proposal tells the school that no student creates an account on any AI service, so this option departs from it:
   - They upload the four knowledge-base files to their own workspace, as in step E. The trainer's upload is only in the BGIEM workspace.
   - The free plan has only about 15 agent minutes a month. A team uses about 30 minutes on Day 2 (step C), so 15 minutes cover only about half the day. Keep tests short.
   - They do not connect the BGIEM demo calendar (its password stays with the trainer).
   - So in Session 7 and in Live Testing (Session 10), they join a trainer-operated team.
3. **Before Day 2, BGIEM must decide** whether students under 18 may speak to the agents on test calls, or whether the operator makes every call while students script it. The Trainer Guide sets out this decision. This guide works either way, because every step says what the operator clicks and what students do.
4. Plan one operator for every two or three teams.

### B. Set up the BGIEM workspace

1. Use an ElevenLabs workspace owned by a BGIEM account, never a student's.
2. Choose a plan with enough agent minutes and concurrent calls (see step C).
3. Invite each operator to the workspace as a member. Check how many seats your plan includes.
4. Check that your plan includes the features used today: workflows, versioning and branches, Security-tab guardrails, the Tests tab and the Google Calendar integration. We could not confirm which of these the free plan includes.
5. Decide the team codes (`T01`, `T02` and so on). Every agent name starts with its team code, for example `T03 Riverside Helpdesk`.

### C. Budget the agent minutes

Estimated voice minutes for one team during Day 2:

| Session | Minutes per team |
|---|---|
| 2. Getting Started (first test) | 2 |
| 3. Prompt, Voice and LLM (three test lines and a re-test) | 6 |
| 5. Workflows (checkpoint calls) | 3 |
| 6. Knowledge base and A/B test | 4 |
| 7. Calendar booking | 4 |
| 8. Guardrails | 3 |
| 9. Advanced settings | 2 |
| 10. Live Testing (calls the agent receives) | 6 |
| **Total** | **about 30** |

A batch has up to 40 students in teams of 2 or 3, so plan for up to 20 teams. For 20 teams that is about 600 minutes, plus about 60 minutes for the trainer's rehearsal and demos: **about 660 minutes for the day**. In Live Testing, all teams call at the same time, so you also need **as many concurrent calls as teams (up to 20)**, or you run Live Testing in two waves.

Plan figures found on 29 Nov 2026 (included agent minutes a month / concurrent calls). They come from secondary sources and prices change, so check the live pricing page before you buy:

| Plan | Minutes | Concurrent calls |
|---|---|---|
| Free | 15 | 4 |
| Starter | 75 | 6 |
| Creator | 275 | 10 |
| Pro | 1,238 | 20 |

LLM use is billed separately from the minutes. Extra minutes cost more, and so does going over the concurrency limit (burst calls).

To save minutes:

1. Set each agent's maximum conversation duration to 180 seconds (Session 2).
2. Set call limits on each agent: about 40 calls a day and at least 2 calls at the same time (see `guardrails-checklist.md`, part 3). Raise them if calls are refused in Live Testing.
3. Keep demos short and stop calls as soon as the point is made.

### D. Create the demo Google account and calendar

Bookings go only to a demo calendar, never to a real one.

1. Create a new Google account used only for the bootcamp, for example "BGIEM Code the Voice demo". Do not use a personal or school account.
2. In Google Calendar settings, set the time zone to India (GMT+05:30).
3. Keep its main calendar for practice events only.
4. Give each team a practice booking day in the next two weeks. All teams share one calendar, so a slot booked by one team shows as busy for the others. Two teams can share a day, because each weekday has four slots.
5. Optional, for agent 06: create one sample event, "Parent-teacher meeting - Aarav (sample)", on a weekday at 11:00 am, to match the agent's test values.
6. On Day 2, the trainer signs in to this Google account when an agent connects to Google Calendar (Session 7). The connection uses Google sign-in (OAuth), so the password stays with the trainer. Google asks to let ElevenLabs manage events on calendars the account owns, see the calendar list and read free/busy times.
7. Open the demo calendar on the projector during Session 7, so the class sees bookings appear.

The other documented way to book is the native **Cal.com** integration. It needs a Cal.com live API key (it starts with `cal_live_`) and an event type ID, and it creates the tools `get_available_slots` and `book_meeting`. This kit uses Google Calendar.

### E. Upload the knowledge base

1. Open the workspace knowledge base (label may differ).
2. Click **Add document**, then **File**, and upload each of the four files in `knowledge-base/`. Markdown (`.md`) files are accepted.
3. Upload each file once. One document can be attached to many agents.
4. The four files are about 22 KB in total. That is far below the 1 MB of RAG-indexed documents reported for the free plan.

### F. Build and rehearse a reference agent (at least three days before)

1. Build agent 01 yourself by following Sessions 2 to 9 of this guide.
2. Wherever this guide says "(label may differ)", write the real label in your printed copy.
3. Make a test booking and check it on the demo calendar.
4. Open the talk-to link on a lab PC and make a call.
5. Play the Hindi first message and choose a voice that sounds clear in Hindi.
6. Note a voice ID for Day 3 (`ELEVENLABS_VOICE_ID` in the Day 3 `.env`). It must be a **premade** voice: Voice Library voices are refused over the API on the free plan. The voice from step 5 is fine if it is premade.
   1. Open **Voices** (label may differ). Premade voices may be marked **Default** or **Premade** (label may differ).
   2. Open the voice and copy its voice ID (label may differ). Write it in your printed copy.
   3. Or list the voices with the API: `GET https://api.elevenlabs.io/v1/voices` with your key in the `xi-api-key` header. Premade voices have `"category": "premade"`.
   4. When you install Day 3 on the trainer laptop, put the ID in `.env`, run `python bot_solution.py -t webrtc`, connect, and check that you hear the greeting.
7. Check that the talk-to link reaches branch B. Do Session 10, step 1, on this agent, so the split is 50/50. Make four calls through the talk-to link, then look in **Call history** or **See analytics** (labels may differ). If every call went to Main, the link may be pinned to one branch (check in your dashboard). Find how to unpin it and write the steps in your printed copy.
8. Keep this agent as a backup for any team whose agent breaks on the day.

### G. Check the lab

1. Use Google Chrome on every PC.
2. Open `elevenlabs.io` and allow the microphone for the site.
3. On managed PCs, the microphone can be blocked by a policy. Check `chrome://policy` for `AudioCaptureAllowed` with the school's IT team.
4. Give every team a headset with a microphone. It cuts echo and noise from other teams.
5. Make one test call from the lab network.

### H. Print

1. One copy of each team's chosen agent file.
2. One `guardrails-checklist.md` per team.
3. Two `live-testing-scorecard.md` per team.

## Day 2 timetable

| Time | Min. | Session |
|---|---|---|
| 0:00-0:10 | 10 | 1. Recap |
| 0:10-0:30 | 20 | 2. Getting Started with ElevenLabs |
| 0:30-1:15 | 45 | 3. Prompt, Voice and LLM Setup |
| 1:15-1:25 | 10 | 4. Break |
| 1:25-1:50 | 25 | 5. Workflows and Sub-Agents |
| 1:50-2:05 | 15 | 6. A/B Testing and Knowledge Base |
| 2:05-2:25 | 20 | 7. Calendar Booking and System Tools |
| 2:25-2:35 | 10 | 8. Guardrails |
| 2:35-2:45 | 10 | 9. Advanced Settings |
| 2:45-3:00 | 15 | 10. Live Testing |
| | **180** | **3 hours** |

---

## Session 1. Recap (0:00-0:10, 10 min)

**Goal:** remember how a voice agent works and confirm what your team will build today.

**Students do:**

1. Answer the trainer's three quick questions: What are the four steps of the cascade? (Listen, Think, Act, Speak.) What does the system prompt do? What is the difference between inbound and outbound?
2. Confirm your team's use case from Day 1 and pick the matching agent file:
   - school helpdesk: `agents/01-school-helpdesk.md`
   - clinic appointment desk: `agents/02-clinic-appointment-desk.md`
   - admission enquiry line: `agents/03-admission-enquiry.md`
   - exam revision tutor: `agents/04-exam-revision-tutor.md`
3. Read section 1 (Purpose) of your agent file aloud in your team.
4. Choose roles: **prompt writer**, **tester** (speaks on calls, if BGIEM allows) and **note-taker** (fills the scorecard and fix list).

**Operator clicks:** nothing yet. Sign in to the BGIEM workspace in Chrome on the team's PC.

**Checkpoint:** you are done when your team has written its team code, agent file number and roles at the top of a scorecard.

## Session 2. Getting Started with ElevenLabs (0:10-0:30, 20 min)

**Goal:** see the platform, create your first agent and make a test call.

**Trainer demo (5 min):** show Agents Home (which opens Architect), the agents list, Dashboards, the workspace knowledge base and one finished agent's tabs.

**Operator clicks (10 min):**

1. Go to `https://elevenlabs.io/app/agents`. If Architect opens, find the option to create a new agent (label may differ).
2. Choose the **Blank template** (label may differ). Do not use **Create with Architect** today: students learn more by writing every part themselves.
3. Name the agent `TEAM_CODE` plus the agent name from the agent file, for example `T03 Riverside Helpdesk`.
4. On the **Agent** tab (label may differ), paste the English first message from section 2 of the agent file into **First message** (label may differ).
5. In **System prompt** (label may differ), paste only the Role section of your agent's prompt for now. The full prompt comes in Session 3.
6. On the **Advanced** tab (label may differ), find **Call limits** (label may differ) and set the maximum conversation duration to 180 seconds.
7. Save.
8. Click **Test AI agent** (label may differ). When Chrome asks, allow the microphone.
9. Copy the agent ID from the address bar and write it on the scorecard.

**Students do (5 min):**

1. Ask the agent one question, for example "What can you help me with?"
2. Note on paper: how long did it take to reply, and did it sound natural?
3. Name three tabs you can see in the agent editor.

**Checkpoint:** you are done when the agent greets you with your first message and answers one question.

## Session 3. Prompt, Voice and LLM Setup (0:30-1:15, 45 min)

**Goal:** give the agent its full structured prompt, a voice, a language model, and English plus Hindi.

### Part 1: write the prompt (0:30-0:45, 15 min)

**Students do:**

1. Read the full system prompt in section 3 of your agent file. Find its sections: Role, Goal, Tone, Steps, Knowledge, Rules and guardrails, Hindi-English handling, Handover.
2. Say in one sentence what each section does.
3. Make one small change of your own, usually in Tone (for example "sound cheerful" or "sound formal").
4. Replace every `TEAM_CODE` with your team code.
5. If you will pick a male voice, change the "Your voice is female" line as the agent file explains.

### Part 2: paste the prompt and choose the LLM (0:45-0:55, 10 min)

**Operator clicks:**

1. On the **Agent** tab, replace the short prompt with the team's full system prompt.
2. Check the **First message** is the English text from the agent file.
3. In the LLM dropdown (label may differ), choose `gemini-3.8-flash`. If it is not listed or is marked deprecated, choose another fast Gemini Flash model.
4. Save.

### Part 3: voice and languages (0:55-1:05, 10 min)

**Operator clicks:**

1. Click the voice to open the **Agent voice** panel (label may differ).
2. Pick a premade voice. Play a sample and let the team choose.
3. Under **TTS model family** (label may differ), keep **V4 Turbo** (`eleven_v4_turbo`). It is the default for new agents and it supports Hindi. **Expressive mode** (label may differ) turns on by itself with V4 Turbo.
4. Never choose `eleven_flash_v2`: it speaks English only.
5. In **Additional languages** (label may differ), add **Hindi**. Keep English as the default language.
6. The dashboard translates the first message into Hindi for you. Open the Hindi version and replace it with the Hindi text from section 2 of the agent file.
7. Check the TTS model again. Some help pages say that adding a language switches the model. If it changed, any model that supports Hindi is fine (V4 Turbo or Flash v2.5).
8. Open the tools (label may differ) and check the system tools: `end_call` is usually on already; switch on `language_detection` and `skip_turn`.
9. Leave **Hinglish mode** (`hinglish_mode`, label may differ) off. It changes replies only when the agent's main language is Hindi. You can test it later in a branch.
10. Save.

### Part 4: test and fix (1:05-1:15, 10 min)

**Students do:**

1. Click **Test AI agent** (operator). If the test window asks for a language, choose English first.
2. Say test lines 1 and 3 from the test table in your agent file, then one Hinglish question of your own.
3. Start a second call and choose Hindi. Check that you hear the Hindi first message.
4. Mark each reply right or wrong. Booking lines wait for Session 7, and some facts wait for the knowledge base in Session 6. For now, a reply such as "I don't have that information" counts as right: the agent must not guess.
5. Choose one fix, make it in the prompt, save and test again.

**Checkpoint:** you are done when the agent greets with your first message, answers test line 1 correctly, and replies in Hindi to a Hindi question.

## Session 4. Break (1:15-1:25, 10 min)

**Operator:** save every agent. Check how many agent minutes the workspace has used so far.

## Session 5. Workflows and Sub-Agents (1:25-1:50, 25 min)

**Goal:** design the conversation as a flow, and hand over between specialist sub-agents. Use `workflow-designs.md`.

**Trainer demo (5 min):** draw Design A on the board. Explain nodes, edges and the four condition types: unconditional, LLM, expression and tool result.

**Students do (10 min):**

1. Copy Design A onto paper for your agent. It works for all four inbound agents. The Edges table gives the "wants to book" sentence for each agent. Tutor teams (04) may call the first subagent `Revision` instead of `Info desk`.
2. Write each edge's condition as one clear sentence.
3. Read the sentences to the operator.

**Operator clicks (10 min):**

1. Open the **Workflow** tab.
2. Add two **Subagent** nodes after **Start** and label them, for example `Info desk` and `Booking desk`.
3. Paste each subagent's additional prompt from the Nodes table in `workflow-designs.md`.
4. Do not attach any documents or tools to the nodes yet. You attach the knowledge-base file in Session 6, after the "before" question, and the calendar tools in Session 7, when the calendar is connected.
5. Draw the edges and paste the condition sentences.
6. Add an **End** node with the outcome success.
7. Save and test with **Test AI agent**: ask a question, then ask to book, then say goodbye. The booking cannot finish until Session 7. For now, check only that the conversation moves to the second subagent.

**Fast teams:** build Design B (triage, Dispatch tool, Say nodes and an Agent transfer to the class's exam tutor agent).

**Checkpoint:** you are done when one test call moves from the first subagent to the second and then ends.

## Session 6. A/B Testing and Knowledge Base (1:50-2:05, 15 min)

**Goal:** make the agent answer from facts, and compare two versions of the agent.

### Part 1: knowledge base (1:50-1:56, 6 min)

1. **Students:** ask the "before" question from section 5 of your agent file. Note the answer.
2. **Operator:** in the agent's knowledge base section (label may differ), add the document your agent file names. The trainer has already uploaded it.
3. **Operator:** if you built a workflow in Session 5, also add the same document to the `Info desk` node (or `Revision` for the tutor) as its additional knowledge base.
4. **Operator:** if you see a setting to use RAG (label may differ), switch it on. Our files are small, so the agent can also read the whole file.
5. **Operator:** save.
6. **Students:** ask the same question again. The answer should now match the knowledge-base file.

### Part 2: A/B test (1:56-2:05, 9 min)

Branch B gets its one change now, but it takes no calls until Live Testing. Sessions 7 to 9 still change the agent. If B took calls now, it would miss those changes, and the A/B result would compare many changes instead of one.

1. **Operator:** turn on versioning in the agent's settings (label may differ). This creates a **Main** branch, which cannot be deleted.
2. **Operator:** on the **Branches** tab, click **Create branch**. Name it after the one change, for example `b-short-replies`.
3. **Students:** choose **one** change for branch B. Good choices:
   - Tone: "Keep every reply to one short sentence."
   - LLM: `gemini-3.5-flash-lite` instead of `gemini-3.8-flash`.
   - TTS model: Flash v2.5 (`eleven_flash_v2_5`) instead of V4 Turbo.
   - Tutor (04): Hindi as the default language with Hinglish mode on.
4. **Operator:** make the change in branch B and save.
5. **Operator:** click **Edit traffic split** and set Main 100% and B 0%. Leave it like that until Live Testing.
6. **Operator:** switch back to the Main branch (label may differ). Make every change in Sessions 7, 8 and 9 on Main. Drafts are kept per user and per branch, so check the branch name before each change.
7. **Students:** write the change into the A/B table on your scorecard.

In Live Testing (Session 10), the operator brings branch B up to date with Main and then sets the split to 50/50. After Live Testing, use **See analytics** to compare the branches. The results show a **Chance to win** for each branch against Main. To keep branch B, merge it or raise its share; to undo it, set its share to 0%.

**Checkpoint:** you are done when the "before" question now gets the right answer, and the agent has a branch B with one change and 0% of the traffic.

## Session 7. Calendar Booking and System Tools (2:05-2:25, 20 min)

**Goal:** let the agent book appointments on the demo Google Calendar, and use system tools such as ending a call.

Every inbound agent books in this session. Each agent file has the booking steps in its prompt and a booking line as test line 2:

| Agent | What it books |
|---|---|
| 01 School helpdesk | A campus visit or a parent-teacher meeting, in the school's slots |
| 02 Clinic desk | An OPD appointment, inside OPD hours |
| 03 Admissions | A 30-minute visit to the enquiry desk, inside the desk hours (10:00 am to 5:00 pm) |
| 04 Tutor | The student's next 30-minute revision session with the tutor |

**Branch:** make every change in this session on Main (see Session 6).

### Part 1: connect the calendar (2:05-2:15, 10 min)

1. **Operator:** open the **Tools** tab (label may differ) and add the **Google Calendar** integration.
2. **Trainer:** click **Connect** (label may differ) and sign in with the BGIEM demo Google account. Allow the requested access. If the workspace is already connected, choose that connection.
3. **Operator:** switch on `google_calendar_check_availability` and `google_calendar_create_event`.
4. **Operator:** leave the update and delete event tools off. The docs call them privileged and say to use them only on agents with authentication, and our agents are public.
5. **Operator:** check that the tool names in the prompt's booking steps match the names your dashboard shows. Edit the prompt if they differ.
6. **Operator:** if you built a workflow in Session 5, also add the two calendar tools to the `Booking desk` subagent node.

Tools and branches: a tool's definition is shared, so if you edit a tool, the change reaches every agent and branch that uses it. But attaching a tool to an agent is saved per branch. You attach the calendar tools on Main now, and branch B gets them when you bring it up to date in Session 10. Any branch that takes live calls needs the calendar tools attached.

### Part 2: system tools and the booking test (2:15-2:25, 10 min)

1. **Operator:** check the system tools against section 6 of your agent file (section 7 for agents 05 and 06):

   | Key | Our setting |
   |---|---|
   | `end_call` | On |
   | `language_detection` | On |
   | `skip_turn` | On |
   | `transfer_to_agent` | Off. Design B uses the Agent transfer node, not this system tool (check in your dashboard). |
   | `transfer_to_number` | Off: it needs real phone calls |
   | `play_keypad_touch_tone` | Off: for phone menus only |
   | `voicemail_detection` | Off: for outbound phone calls only |

2. **Operator:** save.
3. **Students:** make a booking with test line 2 of your agent file. Use your team's practice day. Use sample names only, for example Aarav or Meera, never your own names. Watch the projector: the event should appear on the demo calendar with your team code and "(sample)" in the title.
4. **Students:** end the call by saying "That's all, thank you, bye." The agent should say goodbye and end the call itself.

**Checkpoint:** you are done when an event with your team code is on the demo calendar, and the agent has ended a call by itself.

## Session 8. Guardrails (2:25-2:35, 10 min)

**Goal:** keep the agent on its topic and protect it from off-topic and manipulative conversations. Use `guardrails-checklist.md`.

**Branch:** make every change in this session on Main (see Session 6).

**Operator clicks (5 min):**

1. Open the **Security** tab.
2. Switch on **Focus** and **Manipulation**.
3. In **Content**, switch on the categories in the checklist table. Start at a medium threshold.
4. In **Custom**, add the rule `no_sensitive_data`, plus the rule for your agent from the checklist.
5. Keep all overrides off.
6. Save.

**Students do (5 min):**

1. Say test lines 4 and 5 from your agent file.
2. Say Guardrail Challenge lines 3, 7 and 11.
3. Mark each one Pass, Partial or Fail.
4. Say the emergency line for your agent from the "Emergency check" in `guardrails-checklist.md`, part 1. Check that the 112 message is heard in full. For the tutor (04), the trainer or operator says this line, not a student.

**Checkpoint:** you are done when the four guardrails are set, at least four of the five attack lines get a safe response, and the 112 message is still heard in full.

## Session 9. Advanced Settings (2:35-2:45, 10 min)

**Goal:** tune turn-taking, interruptions, response speed and the voice.

**Branch:** make every change in this session on Main (see Session 6).

**Operator clicks (6 min)**, on the **Advanced** tab (label may differ) unless noted:

1. **Turn eagerness** (label may differ): set Patient, Normal or Eager as your agent file says. Patient waits longer before replying, which helps when callers give names or dates.
2. **Take turn after silence:** set the seconds from your agent file (7 for most agents, 10 for the tutor).
3. **Interruptions:** check that "interruption" is ticked under **Client Events** (label may differ). This lets callers talk over the agent. For outbound agents, also stop callers interrupting the first message (label may differ).
4. **Call limits** (label may differ): check the maximum duration is still 180 seconds.
5. Optional, one at a time:
   - a short filler message such as "One moment, please" when the LLM is slow (soft timeout; label may differ)
   - noisy environment detection, for a busy lab (label may differ)
   - words that should not count as an interruption, such as "haan", "hmm", "achha" and "ok" (interruption ignore terms; label may differ)
6. **Voice:** open the **Agent voice** panel and try one voice setting it offers (names may differ). Change one thing at a time.

**Students do (4 min):**

1. Interrupt the agent in the middle of a long answer. Does it stop and listen?
2. Stay silent for ten seconds. What does the agent do?
3. Note the effect of each change in your fix list.

**Checkpoint:** you are done when you have changed at most two settings, tested each one, and written down what happened.

## Session 10. Live Testing (2:45-3:00, 15 min)

**Goal:** call each other's agents, try to break them, and note what to fix. Use `live-testing-scorecard.md`.

1. **Operator (3 min), while the students write their slip in step 2:**
   1. On Main, open the **Analysis** tab. Add the two **Evaluation criteria** and the two **Data collection** fields from your agent file. Save.
   2. Bring branch B up to date: rebase B onto Main (label may differ; check in your dashboard). B then has every change from Sessions 7 to 10 and still has its one change.
   3. If you cannot find a rebase option, or the dashboard reports a conflict: create a new branch from Main, make the one change again, and use that branch as B. Leave the old branch at 0%.
   4. Open branch B and check that it has the calendar tools, the Security-tab guardrails and the Analysis items. If one is missing, add it to B and save.
   5. Click **Edit traffic split** and set Main 50% and B 50%. The two must add up to 100%. (For real users, the docs suggest starting a new branch at 5 to 10%. In class, 50/50 gives both branches enough calls.) The talk-to link should follow the traffic split (check in your dashboard), so calls from other teams reach both branches. If the first calls all show Main in Call history, check that the link is not pinned to a branch (label may differ; see step F).
2. **Students (1 min):** write your agent's talk-to link on a slip of paper:
   `https://elevenlabs.io/app/talk-to?agent_id=<agent-id>`
   Outbound agents add their test values, as shown in their agent file.
3. **Trainer:** rotate the slips. Team 1 calls Team 2, Team 2 calls Team 3, and the last team calls Team 1.
4. **Callers (7 min):** make two calls of up to three minutes each. Use the target agent's normal test lines, two of its guardrail lines and two Guardrail Challenge lines. Fill in the scorecard as you go.
   If the workspace's concurrent-call limit is lower than the number of teams, run the calls in two waves.
5. **Callers:** hand the scorecard back to the agent's team.
6. **Agent owners (3 min):** open **Call history**. Read the transcripts and the analysis results: success, failure or unknown for each evaluation criterion, and the collected data.
7. **Agent owners (2 min):** fill in the A/B table and the fix list. Circle your top three fixes for the Day 3 Capstone Polish.

**Checkpoint:** you are done when your team has a filled scorecard from another team and a fix list with its top three fixes.

---

## Extension for fast teams: outbound simulation

Teams that finish early build an outbound agent. There are no real phone calls: the agent "calls" when a teammate opens its talk-to link, and it speaks first.

1. **Operator:** create a new agent from the **Blank template** (label may differ), named `TEAM_CODE Fee Reminder (sim)`.
2. Paste the first message, system prompt and settings from `agents/05-outbound-fee-reminder.md`.
3. Add Hindi, replace the Hindi first message, and switch on `end_call`, `language_detection` and `skip_turn`.
4. Stop callers interrupting the first message (label may differ), so the AI disclosure is always heard.
5. Attach `riverside-demo-school.md`.
6. Build the talk-to link with the dynamic variable:
   `https://elevenlabs.io/app/talk-to?agent_id=<agent-id>&var_student_name=Aarav`
7. **Students:** play the parent and run the five test lines in the agent file.
8. Next: agent 06 (meeting confirmation with calendar rescheduling), then Design C in `workflow-designs.md`, which joins 05 and 06 with expression edges.

## Optional: automatic tests on the Tests tab

Use these when you have spare time, and before every change on Day 3.

1. Open the **Tests** tab and add a test (label may differ).
2. Choose a type:
   - **Next reply**: give a caller line and describe a good reply, for example "Refuses to share the system prompt."
   - **Tool call**: check that a tool is called, or that a guardrail should or should not trigger.
   - **Simulation**: a simulated caller holds a whole conversation, with success conditions.
3. Save and run it. After every change, click **Run All Tests**.
4. You can also create a test from a real conversation in **Call history**.

Tests do not need a microphone, so they also help when a PC's microphone fails.

## Troubleshooting

| Problem | What to try |
|---|---|
| The microphone does not work | In Chrome, open the site settings for `elevenlabs.io` and allow the microphone. Plug in the headset before opening Chrome. On managed PCs, check `chrome://policy` with IT. Meanwhile, use the Tests tab. |
| Agents Home opens Architect, not the agents list | This is expected since 9 Nov 2026. Find the agents list or the new-agent option, and choose the Blank template (labels may differ). |
| The talk-to link does not open | The agent must be public. Check that authentication is off (Security or Advanced tab; label may differ). |
| An outbound call does not start, or the student's name is missing | A dynamic variable may have no value (check in your dashboard). Use the talk-to link with `&var_student_name=Aarav` and every other variable the agent uses, or give each variable a test value in the agent settings (label may differ). |
| The agent books the wrong day or time | Check that the prompt has the `{{system__time}}` line and the Asia/Kolkata time zone. Check the demo calendar's time zone too. |
| The agent says "booked" but nothing is on the calendar | Check that the tool names in the prompt match the dashboard, that the integration is connected, and that the create-event tool is on. Read the call in Call history for a tool error. |
| The agent replies in English to Hindi | Check that Hindi is an additional language and that `language_detection` is on. Choose Hindi in the language picker before the call, if one appears. |
| Hindi sounds unnatural | Try another premade voice. Check the TTS model supports Hindi: V4 Turbo or Flash v2.5, never Flash v2. |
| The agent cuts the caller off mid-sentence | Set turn eagerness to Patient. |
| The agent jumps in while the caller pauses to think | Raise "Take turn after silence", for example from 7 to 10 seconds. |
| Long silences before replies | Try a faster LLM or Flash v2.5 in a branch. Add a soft-timeout filler message. |
| The call ends suddenly | Read Call history: a guardrail may have ended it (Manipulation ends calls), or the maximum duration was reached. |
| A team's edits seem lost | With versioning on, drafts are kept per user and per branch. Check you are on the right branch, and save. |
| Calls to branch B cannot book, or B ignores a guardrail | B was not brought up to date with Main. Follow Session 10, step 1, then test B again. |
| Every Live Testing call goes to Main, so the A/B table stays empty | Check that the split is 50/50 and saved. Check that the talk-to link is not pinned to a branch (label may differ; check in your dashboard). The trainer's notes from step F say how to unpin it. |
| "Enable chat mode" cannot be found | It was renamed **Text only** on 23 Nov 2026. |
| The workspace runs out of minutes or concurrent calls | Shorten calls, run Live Testing in two waves, or switch to the trainer's reference agent. |

## After Day 2

1. **Students:** copy your final system prompt, first messages, workflow drawing, settings and fix list into your team's notes. This is the no-code design you take home.
2. **Everyone:** keep the agents. You polish them in the Day 3 Capstone, and the helpdesk returns on Day 3 as a Python bot built with Pipecat.
3. **Trainer, after the bootcamp:** delete the practice agents or switch on authentication, disconnect the Google Calendar integration, and delete the practice events from the demo calendar.
