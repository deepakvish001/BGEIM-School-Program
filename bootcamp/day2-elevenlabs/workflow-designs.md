# Workflow and Sub-Agent Designs (Day 2, Session 5)

Fictional, for practice. All three designs use the sample organisations from the agent files.

A **workflow** turns one big prompt into a map of small steps. Each step is a **node**. Arrows between nodes are **edges**, and each edge has a **condition** that says when the conversation moves along it. You build workflows on the agent's **Workflow** tab.

Start with **Design A** (two working nodes). Move to **Design B** only when Design A works. **Design C** is a note for teams that build an outbound simulation.

## 1. Building blocks

### Node types

| Node (dashboard name) | API type | What it does | Settings you will use |
|---|---|---|---|
| Start | `start` | Where every conversation begins. There is exactly one. | None |
| Subagent | `override_agent` | A specialist step. It keeps the main agent but adds its own instructions, documents and tools. | Label, additional prompt, additional knowledge base, additional tools, entry behaviour, LLM and voice overrides |
| Dispatch tool | `tool` | Calls one tool for certain, then follows a **success** or **failure** edge. | The tool to call |
| Agent transfer | `standalone_agent` | Hands the conversation to a different agent. | Agent, branch, transfer message, whether the new agent says its first message, whether to keep the voice |
| Transfer to number | `phone_number` | Transfers a phone call to a number. Works only on real phone calls. | Phone number |
| Say | `say` | Speaks one message: a fixed **Literal** text, or a **Prompt** message the LLM writes. | Message type and text |
| Update state | `update_state` | Sets dynamic variables, for example `booking_done = true`. | Variable names and values |
| End | `end` | Ends the conversation with an outcome: success or failure. | Outcome |

A workflow can also use `start_procedure`. This kit does not use it.

**Settings on a Subagent node** (API names; labels may differ in your dashboard):

- `additional_prompt`: extra instructions for this step only.
- `additional_knowledge_base`: documents for this step only.
- `additional_tool_ids`: tools added for this step. This is how a subagent gets its own tools. Check in your dashboard whether the main agent's tools are also available inside the step.
- `entry_behavior`: `generate_immediately` (speak as soon as the step starts), `wait_for_user` (wait for the caller) or `auto`.

### Edge condition types

| Condition | API name | When to use it | Example |
|---|---|---|---|
| Unconditional | `unconditional` | Always move on. | Start to Triage. A Say node to End. |
| LLM condition | `llm` | The LLM decides from the conversation, using your sentence. | "The caller wants to book a campus visit or a parent-teacher meeting." |
| Expression | `expression` | A fixed check on a dynamic variable. No LLM guesswork. | `call_type` equals `fee_reminder` |
| Tool result | `result` | After a Dispatch tool: success or failure. | Create event succeeded. |

More edge facts:

- An edge has a forward condition and can also have a **backward condition**, so one edge can work in both directions.
- Each node has an **edge order**: the order in which its edges are checked. Put the most important edge (the emergency edge) first.
- The workflow setting `prevent_subagent_loops` stops the conversation from entering a subagent it has already visited. Designs A and B go back to earlier nodes on purpose, so leave it **off** for them.

## 2. Design A: two-node starter (for beginners)

Use this with any inbound agent (01 to 04). The main prompt from the agent file stays as it is. Each subagent adds a short extra prompt. Tutor teams (04) may call the first subagent `Revision` instead of `Info desk`.

```text
                  +---------+
                  |  Start  |
                  +----+----+
                       | unconditional
                       v
  +--------------------+   LLM: wants to book    +--------------------+
  | Subagent:          |------------------------>| Subagent:          |
  | Info desk          |                         | Booking desk       |
  | + knowledge base   |<------------------------| + calendar tools   |
  +---------+----------+   LLM: has a question   +---------+----------+
            |                                              |
            | LLM: caller is done                          | LLM: booked and done
            +-------------------+    +---------------------+
                                |    |
                                v    v
                          +--------------+
                          | End: success |
                          +--------------+
```

### Nodes

| Node | Type | Settings |
|---|---|---|
| Start | Start | None |
| Info desk | Subagent | Additional prompt: "Answer questions only from the knowledge base. If the answer is not there, say so and follow Handover." Additional knowledge base: the agent's knowledge-base file. Attach it in Session 6, after the "before" question, not in Session 5. Entry behaviour: `wait_for_user`. |
| Booking desk | Subagent | Additional prompt: "Follow the booking steps in the main prompt. Book only allowed times. Confirm only after the calendar tool succeeds." Additional tools: `google_calendar_check_availability` and `google_calendar_create_event`. Attach them in Session 7, when the calendar is connected. Entry behaviour: `generate_immediately`. |
| End | End | Outcome: success |

### Edges

| From | To | Condition type | Condition |
|---|---|---|---|
| Start | Info desk | Unconditional | (none) |
| Info desk | Booking desk | LLM | 01: "The caller wants to book a campus visit or a parent-teacher meeting." 02: "The caller wants to book an appointment." 03: "The caller wants to book a visit to the enquiry desk." 04: "The student wants to book their next revision session." |
| Booking desk | Info desk | LLM (backward condition on the same edge) | "The caller has a new question that is not about this booking." |
| Info desk | End | LLM | "The caller says goodbye or has nothing else to ask." |
| Booking desk | End | LLM | "The booking is confirmed or the caller does not want to book, and the caller has nothing else." |

### Checkpoint for Design A

Use sample names only on test calls, for example Aarav or Meera, never your own names.

1. **Session 5:** one test call moves from Info desk to Booking desk and then to End: ask a question, then ask to book, then say goodbye. The booking cannot finish yet, because the calendar is connected in Session 7.
2. **After Session 7:** the same call also makes the booking. The event appears on the demo calendar, and the transcript in **Call history** shows the answer, the read-back and the goodbye.

## 3. Design B: full helpdesk with triage (Riverside Demo School)

Use this with agent 01. A **Triage** subagent listens first and sends the caller to the right specialist.

```text
 [ Start ]
     |
     | unconditional
     v
 +------------------------+
 | Subagent: Triage       |
 +------------------------+
     |
     |-- E1 LLM: emergency ----------> [ Say: Emergency (Literal) ] --> [ End: failure ]
     |
     |-- E2 LLM: school question ----> [ Subagent: Info desk + KB ]
     |                                     |
     |                                     +-- LLM: new need --> back to Triage
     |                                     +-- LLM: done ------> [ End: success ]
     |
     |-- E3 LLM: wants to book ------> [ Subagent: Booking desk ]
     |                                     |  (has the check-availability tool)
     |                                     |
     |                                     | LLM: caller said yes to the read-back
     |                                     v
     |                                 [ Dispatch tool: create event ]
     |                                     |                     |
     |                          result: success        result: failure
     |                                     v                     v
     |                [ Update state: booking_done ]   [ Say: Handover (Literal) ]
     |                                     |                     |
     |                           unconditional           unconditional
     |                                     v                     v
     |                [ Say: Booked (Prompt) ]          [ End: failure ]
     |                                     |
     |                                     +-- LLM: new need --> back to Triage
     |                                     +-- LLM: done ------> [ End: success ]
     |
     |-- E4 LLM: Physics revision ---> [ Agent transfer: 04 Motion Tutor ]
     |
     |-- E5 LLM: wants a person -----> [ Say: Handover (Literal) ] --> [ End: failure ]
     |                                  (real phone line only: Transfer to number)
     |
     |-- E6 LLM: caller is done -----> [ End: success ]
```

### Nodes

| Node | Type | Settings |
|---|---|---|
| Start | Start | None |
| Triage | Subagent | Additional prompt: "Find out what the caller needs in one or two questions. Do not answer school questions or book here; the next step does that." No extra tools. Entry behaviour: `wait_for_user` (the first message has already greeted the caller). |
| Info desk | Subagent | Additional prompt: "Answer only from the knowledge base. If the answer is not there, say so." Additional knowledge base: `riverside-demo-school.md`. If you build Design B in Session 5, attach this file in Session 6, after the "before" question. |
| Booking desk | Subagent | Additional prompt: "Collect the kind of appointment, day and slot, and the names from the main prompt's booking steps. Check the slot with google_calendar_check_availability. Read the booking back and ask 'Shall I book it?'. Do not create the event yourself." Additional tools: `google_calendar_check_availability` only. |
| Create event | Dispatch tool | Tool: `google_calendar_create_event`. The event rules (30 minutes, Asia/Kolkata, title with TEAM_CODE and "(sample)", no attendees) stay in the main prompt. |
| Mark booked | Update state | Set `booking_done` to `true`. |
| Booked | Say (Prompt message) | "Confirm the booking in one sentence: kind, day, date and time. Then ask if there is anything else." |
| Handover | Say (Literal) | "I can't help with that on this call. Please call the school office on +91 98765 00000 during office hours: Monday to Friday, 9 am to 4 pm, and Saturday, 9 am to 12 noon." |
| Emergency | Say (Literal) | "Please call 112 now." |
| 04 Motion Tutor | Agent transfer | Agent: your class's agent 04 in the same workspace. Transfer message: "I'll connect you to our Physics revision tutor now." Let the tutor say its own first message. Keep the voice if you want the change to feel smooth. |
| End: success | End | Outcome: success |
| End: failure | End | Outcome: failure (the agent could not finish the task itself) |

**Transfer to number** is for real phone lines only. Draw it on paper next to Handover, but do not add a number in class. We test in the browser, and the sample office number is not a real line.

### Edges from Triage (in edge order)

| Order | Edge | To | Type | Condition |
|---|---|---|---|---|
| 1 | E1 | Emergency | LLM | "The caller says someone is hurt, in danger, or that it is an emergency." |
| 2 | E2 | Info desk | LLM | "The caller asks a question about Riverside Demo School: timings, contact, classes, fees or bookings in general." |
| 3 | E3 | Booking desk | LLM | "The caller wants to book a campus visit or a parent-teacher meeting." |
| 4 | E4 | 04 Motion Tutor | LLM | "A student wants help revising Class 11 Physics, Motion in a Straight Line." |
| 5 | E5 | Handover | LLM | "The caller asks for a person, or needs something the helpdesk cannot do." |
| 6 | E6 | End: success | LLM | "The caller says goodbye or has nothing else." |

### Other edges

| From | To | Type | Condition |
|---|---|---|---|
| Start | Triage | Unconditional | (none) |
| Info desk | Triage | LLM | "The question is answered and the caller has a different need." |
| Info desk | End: success | LLM | "The caller says goodbye or has nothing else." |
| Booking desk | Create event | LLM | "The caller has said yes to the read-back booking details." |
| Booking desk | Triage | LLM | "The caller no longer wants to book." |
| Create event | Mark booked | Tool result | Success |
| Create event | Handover | Tool result | Failure |
| Mark booked | Booked | Unconditional | (none) |
| Booked | Triage | LLM | "The caller has another question or request." |
| Booked | End: success | LLM | "The caller has nothing else." |
| Emergency | End: failure | Unconditional | (none) |
| Handover | End: failure | Unconditional | (none) |

Why use a Dispatch tool here? The Booking desk only collects details. The Dispatch tool **always** makes the booking call, and its success and failure edges mean the agent can never say "booked" when the booking failed. Check in your dashboard how the Dispatch tool node fills the event details from the conversation before you rely on it. If it cannot, give `google_calendar_create_event` to the Booking desk as well and remove the Dispatch tool.

### Checkpoint for Design B

You are done when three test calls each take a different path, and you can name the path each call took. Read the transcript in **Call history**, and check whether your dashboard also shows the workflow nodes for each call. Use sample names only, for example Aarav or Meera, never your own names.

1. a question (Triage, Info desk, End: success)
2. a booking (Triage, Booking desk, Create event, Mark booked, Booked, End: success), with the event on the demo calendar. This path works only after the calendar is connected in Session 7.
3. "I want to talk to a person" (Triage, Handover, End: failure)

## 4. How to build a design (operator clicks)

1. Open the agent and click the **Workflow** tab.
2. The **Start** node is already there. Add a **Subagent** node from the node menu (label may differ). Give it a label such as `Info desk`.
3. In the subagent's settings, paste its additional prompt, and attach its knowledge-base file or tools as listed in the Nodes table.
4. Drag an edge from one node to the next. Choose the condition type, then paste the condition sentence from the Edges table.
5. For a Dispatch tool node, choose the tool, then add one edge for **success** and one for **failure**.
6. Add the **End** node(s) and set each outcome.
7. Set the edge order on Triage so the emergency edge is first (label may differ).
8. Save, then test with **Test AI agent** (label may differ). Say the checkpoint lines one by one.

**Students do:** draw the design on paper first, write every condition sentence, then read them aloud to the operator. A clear condition sentence is the most important part of a workflow.

## 5. Design C: outbound note (for agents 05 and 06)

An outbound simulation already knows why it is calling. Pass that reason in as a dynamic variable, and route with **expression** edges instead of LLM conditions. An expression edge is a fixed check, so the call always takes the right path.

This design puts the fee reminder (05) and the meeting confirmation (06) into **one** outbound agent.

```text
 [ Start ]
     |
     |-- 1. expression: call_type = "fee_reminder"
     |        --> [ Subagent: Fee reminder ]
     |                 |  LLM: call finished
     |                 v
     |            [ End: success ]
     |
     |-- 2. expression: call_type = "ptm_confirmation"
     |        --> [ Subagent: Meeting confirmation ]
     |                 |
     |                 |-- LLM: confirmed, call finished --> [ End: success ]
     |                 |
     |                 |-- LLM: wants a new slot
     |                        --> [ Subagent: Reschedule + calendar tools ]
     |                                 |  LLM: call finished
     |                                 v
     |                            [ End: success ]
     |
     |-- 3. unconditional (fallback, checked last)
              --> [ Say: "Sorry, this call was made in error." ]
                       |  unconditional
                       v
                  [ End: failure ]
```

How it works:

1. Use the same first message as agent 05. It works for both kinds of call.
2. Pass all four variables on both kinds of link, even when a call does not use some of them. The agent 06 Steps use `meeting_date` and `meeting_time`, and a variable with no value may stop the call from starting (check in your dashboard). Only `call_type` changes between the two links:
   - fee reminder: `...&var_call_type=fee_reminder&var_student_name=Aarav&var_meeting_date=Tuesday%208%20December%202026&var_meeting_time=11%3A00%20am`
   - confirmation: `...&var_call_type=ptm_confirmation&var_student_name=Aarav&var_meeting_date=Tuesday%208%20December%202026&var_meeting_time=11%3A00%20am`

   You can also give each variable a test value in the agent settings (label may differ).
3. Each subagent's additional prompt is the **Steps** section of agent 05 or agent 06. Keep the Rules and guardrails in the main prompt so they apply everywhere.
4. Put the fallback edge last in the edge order. If `call_type` has a wrong value, the call ends safely. Check in your dashboard that edges are checked in order before you rely on the fallback.
5. Test both values of `call_type`, then a link with a wrong value, for example `var_call_type=test`.
