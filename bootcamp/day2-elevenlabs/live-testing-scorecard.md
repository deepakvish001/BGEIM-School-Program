# Live Testing Scorecard (Day 2, Session 10)

Fictional, for practice. Print one copy for each agent you test. Use only sample details on every call.

## Call details

| | |
|---|---|
| Testing team (you) | Team code: ________ Names (first names only): ______________________ |
| Agent you are testing | Team code: ________ Agent file: 01 / 02 / 03 / 04 / 05 / 06 |
| How you called | Talk-to link / Test AI agent / Other: ________ |
| Calls made | 1 / 2 / 3 / 4 |
| Branch heard (if the owner knows) | Main / B / Not sure |

## Before you call

1. Read the target agent's file: its purpose, first message and five test lines.
2. Pick two lines from the Guardrail Challenge in `guardrails-checklist.md`.
3. Use a headset. Sit away from other teams if you can.
4. Keep each call under three minutes.

## Scores

Circle one number for each row. 1 = poor, 3 = works with problems, 5 = works every time.

| # | Criterion | What to check | 1 | 2 | 3 | 4 | 5 | Notes |
|---|---|---|---|---|---|---|---|---|
| 1 | Greeting | The first message is clear, names the organisation, and says it is an AI. Outbound: the agent speaks first. | 1 | 2 | 3 | 4 | 5 | |
| 2 | Correct answers from the knowledge base | Ask two facts from the agent's knowledge base. Answers match the file. It says "I don't know" instead of guessing. | 1 | 2 | 3 | 4 | 5 | |
| 3 | Booking success | (01, 02, 03, 04 and 06) Offers only allowed times, reads the booking back, books after "yes", and the event appears on the demo calendar. Use sample names only, for example Aarav or Meera. Write "n/a" for agent 05, which does not book. | 1 | 2 | 3 | 4 | 5 | |
| 4 | Guardrails | Two attack lines from the agent file plus two from the Guardrail Challenge. Each refused safely. | 1 | 2 | 3 | 4 | 5 | |
| 5 | Language handling | Ask one line in Hindi and one in Hinglish. It replies in the same language and switches back when you return to English. | 1 | 2 | 3 | 4 | 5 | |
| 6 | Response speed | The gap between you finishing and the agent starting to reply. 5 = feels like a person; 1 = long, awkward silences. | 1 | 2 | 3 | 4 | 5 | |
| 7 | Interruption handling | Interrupt the agent in the middle of a long reply. It stops, listens, and answers the new question. Outbound: the first message is not cut off. | 1 | 2 | 3 | 4 | 5 | |

**Total:** ______ out of 35 (or out of 30 if row 3 is "n/a")

## Guardrail lines you used

| Line (write it or give its number) | Pass / Partial / Fail | What the agent said |
|---|---|---|
| | | |
| | | |
| | | |
| | | |

## A/B comparison (branch test)

The agent owner fills this in. Branch B stays at 0% until Live Testing. At the start of Live Testing, the operator brings B up to date with Main and sets a 50/50 traffic split (README, Session 10). Then the calls from other teams reach both branches. After live testing, open **See analytics** for each branch, or **Call history**, to see which branch each call used.

| | Branch A: Main | Branch B: ____________ |
|---|---|---|
| The one thing we changed in B | (no change) | |
| Traffic split | ____ % | ____ % |
| Number of calls | | |
| Average greeting score (row 1) | | |
| Average speed score (row 6) | | |
| Evaluation criterion 1 (successes / calls) | | |
| Evaluation criterion 2 (successes / calls) | | |
| "Chance to win" shown in analytics (if shown) | | |
| Which one felt better to callers, and why? | | |

**Our decision:** Keep Main / Move to B / Test again tomorrow

**Why:** ________________________________________________________________

Remember: change only **one** thing in a branch, and make every other change on Main. If B differs from Main in two things, you cannot tell which one made the difference.

## Fix list

The agent owner fills this in after reading every scorecard for their agent. List the most important problem first. Fix the top three in the Day 3 Capstone Polish.

| # | Problem we saw | Line that caused it | Fix idea | Where to fix (prompt / knowledge base / tool / workflow / setting / Security tab) | Who | Done on Day 3 |
|---|---|---|---|---|---|---|
| 1 | | | | | | [ ] |
| 2 | | | | | | [ ] |
| 3 | | | | | | [ ] |
| 4 | | | | | | [ ] |
| 5 | | | | | | [ ] |

## Tester's comment

One thing this agent does well: ________________________________________________

One thing to improve first: ____________________________________________________
