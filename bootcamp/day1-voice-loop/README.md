# Day 1 mini-lab: a voice loop in the browser

This lab is part of Module 2 on Day 1, inside the 60-minute **Cascade Architecture**
session (1:10 to 2:10). Each team of 2 or 3 builds a simple voice agent that
listens, thinks and speaks, in Google Chrome. You need no accounts, no API keys
and no installs apart from Python.

## What this lab teaches

This lab builds the core loop of a cascade voice agent: listen, think and speak.
The app shows these three steps as boxes at the top, and the box for the current
step lights up in red.

| Step | In this lab | In a real agent (Day 2 and Day 3) |
|---|---|---|
| 1. Listen | Chrome's `SpeechRecognition` turns your voice into text | speech-to-text, for example Deepgram |
| 2. Think | `brain.js` finds the intent and picks a reply | a language model with a system prompt and a knowledge base |
| 3. Speak | Chrome's `speechSynthesis` reads the reply aloud | text-to-speech, for example ElevenLabs |

The full cascade has a fourth step, **Act**, between Think and Speak: the agent
uses a tool to do something or to fetch facts. You can see it twice in the
solution. For a timer, `brain.js` returns a timer action and `app.js` starts it.
For the weather, `brain.js` calls the Open-Meteo service. On Day 2 and Day 3 the
tools book appointments in a calendar or a database.

While you work, notice these things:

- Speech-to-text is a guess. The solution (and the starter after TODO 2) shows
  how confident the guess was.
- `brain.js` uses keyword rules. Try a question it does not expect and see it fail.
  This is why real agents use a language model for the Think step.
- People mix Hindi and English. The brain checks English, Hindi (Devanagari) and
  Hinglish (Hindi in Roman letters) keywords, whatever language is selected.

### Suggested timing inside the session

The session starts with 20 minutes of theory on the board, then 40 minutes of
lab. This is a suggestion for the 40 lab minutes. The trainer guide has the full
run-sheet.

| Minutes | What teams do |
|---|---|
| 5 | Start the server, open the starter, try the mic and the "Try saying" buttons |
| 10 | TODO 1: make the agent speak |
| 10 | TODO 2: handle the recognition result |
| 10 | TODO 3: add a new intent |
| 5 | Trainer shows the solution: sums, timer, joke and weather |

## What is in this folder

```
day1-voice-loop/
  README.md        this guide
  package.json     lets Node treat the .js files as modules (for the tests only)
  starter/         the app with three TODOs. Students work here.
    index.html  style.css  app.js  brain.js
  solution/        the finished app
    index.html  style.css  app.js  brain.js
  tests/
    brain.test.mjs   unit tests for both brain.js files
    e2e.test.mjs     browser tests with fake speech APIs (Playwright)
```

- `app.js` handles the page, the microphone and the speaker.
- `brain.js` only works with text. It has no browser code, so Node can test it.

## Run the app

You need Python 3 and Google Chrome. The steps are the same for `starter` and
`solution`.

1. Open a terminal in the `starter` folder.
   On Windows: open the folder in File Explorer, click the address bar, type `cmd`
   and press Enter.
2. Start a small web server:

   ```
   python -m http.server 8000
   ```

   On Windows, if `python` is not found or opens the Microsoft Store, use
   `py -m http.server 8000`.
3. Open Chrome and type `http://localhost:8000` in the address bar yourself.
   Ignore the address that the terminal prints (for example `http://[::]:8000/`
   or `http://0.0.0.0:8000/`). It is not `localhost`, so the page may not load
   or the microphone may be blocked.
4. Click the red mic button. When Chrome asks to use your microphone, allow it
   (the exact wording may differ in your Chrome version).
5. Speak a question, for example "What time is it?".
6. To stop the server, press `Ctrl+C` in the terminal.

To run the solution at the same time, open a second terminal in `solution` and
use another port: `python -m http.server 8001`, then `http://localhost:8001`.

No microphone? Click the "Try saying" buttons or type in the box at the bottom.
The Think and Speak steps still work.

### Why opening the file directly or using a network address fails

- **Opening `index.html` by double-clicking (`file://`)**: Chrome does not run
  module scripts from files, and speech recognition needs a web server. The page
  then shows a pink box that tells you to start the server. If the pink box stays
  although the server is running, see "The pink box stays" under Troubleshooting.
- **A network address such as `http://192.168.1.20:8000`**: the microphone only
  works on secure pages. `http://localhost` counts as secure, but a plain `http`
  network address does not, so Chrome blocks the microphone. Each team runs the
  server on its own PC and opens `localhost`.

## The three TODOs (in `starter`)

The starter runs from minute one. Until TODO 1 is done, replies appear as text
only. After each change, save the file and reload the page with `Ctrl+Shift+R`
so Chrome does not use an old copy.

### TODO 1: make the agent speak (`app.js`, function `speak`)

Goal: the agent reads every reply aloud.

1. Stop early (call `done()`) if `canSpeak` or `userHasInteracted` is false.
   Chrome does not let a page speak before the user has clicked on it.
2. Split the reply with `splitIntoSentences(text)`. Chrome cuts off speech that
   lasts longer than about 15 seconds, so we speak short pieces.
3. Call `setState("speaking")`.
4. For each piece, create `new SpeechSynthesisUtterance(piece)`, set `lang` and
   `voice` (use `pickVoice(speechLang)`), then call `speechSynthesis.speak(...)`.
5. Set `utterance.onerror = done` on every piece, and `utterance.onend = done` on
   the last one.

Check: ask "What time is it?". You hear the answer, and the Speak box lights up.
Ask about the school and press "Stop speaking" while it talks.

### TODO 2: handle the recognition result (`app.js`, function `handleResult`)

Goal: show your words while you speak, and answer only when you have finished.

1. In `createRecognition()`, set `interimResults` to `true`.
2. In `handleResult(event)`, loop from `event.resultIndex` to `event.results.length`.
3. `event.results[i][0].transcript` is the text and `.confidence` is how sure it is.
4. If `event.results[i].isFinal` is false, add the text to a string `interim`.
   If it is true, call `handleUserText(transcript, confidence)`.
5. After the loop, show the live words: `ui.heard.textContent = interim;`

Try step 1 alone first: the agent now answers half sentences. That shows why
`isFinal` matters.

Check: your words appear in grey while you speak, and each question in the log
shows "Heard with ...% confidence".

### TODO 3: add one new intent (`brain.js`)

Goal: the agent can do one more thing, for example tell a joke.

1. In `KEYWORDS`, above `greeting`, add a line with English, Hindi and Hinglish
   words, for example `joke: ["joke", "चुटकुला", "chutkula"],`.
2. In `reply()`, add `case "joke":` that returns an English or a Hindi reply with
   `inLang(lang, englishText, hindiText)`. Wrap the reply as `{ text: ... }`,
   because `app.js` reads `answer.text`:

   ```js
   case "joke":
     return { text: inLang(lang, "Why was the maths book sad? Because it had too many problems.", "गणित की किताब उदास क्यों थी? क्योंकि उसमें बहुत सारे सवाल थे!") };
   ```

Check: "Tell me a joke" in English mode and "चुटकुला सुनाओ" in Hindi mode.

More ideas: a thank-you reply, the school's classes (Nursery to Class 12, CBSE,
sample data), or your team's own use case for Day 2.

## Try these

The starter answers greeting, time, date, school and fallback. The solution
answers all of these.

| Intent | English | Hindi | Hinglish |
|---|---|---|---|
| Greeting | Hello | नमस्ते | Namaste, kaise ho? |
| Time | What time is it? | समय क्या है? | Abhi kitne baje hain? |
| Date | What is today's date? | आज की तारीख क्या है? | Aaj ki tarikh kya hai? |
| School (sample) | School office hours | स्कूल का फ़ोन नंबर बताओ | School ka time kya hai? |
| Timer (solution) | Set a timer for 2 minutes | 2 मिनट का टाइमर लगाओ | 30 second ka timer laga do |
| Sums (solution) | What is 12 times 4? | 12 गुणा 4 कितना है? | 5 jod 3 kitna hota hai? |
| Joke (solution) | Tell me a joke | चुटकुला सुनाओ | Ek joke sunao |
| Weather (solution) | What is the weather in Jabalpur? | जबलपुर का मौसम कैसा है? | Bhopal ka mausam kaisa hai? |

Sums work with `+ - x /` and the words plus, add, minus, times, into, multiply,
divided by, divide, jod, ghata, guna and bhag (also in Devanagari). Weather uses
Jabalpur when you do not name a city.

## Troubleshooting

| What you see | What to do |
|---|---|
| A pink box: "If this message does not go away, the app did not start" | If you opened the file directly, start the server and open `http://localhost:8000`. If the server is already running, press `F12` and read the Console, then see "The pink box stays" below this table. |
| Windows shows a security alert about Python the first time you start the server | Ask the trainer what to choose. The app only needs this PC (`localhost`), not other computers on the network. The labels in the alert may differ. |
| "The microphone is blocked" | Click the icon at the left end of the address bar and allow the microphone, then reload. Check that the address starts with `http://localhost`. On school PCs the IT team may block the microphone; ask them to check `chrome://policy`. |
| "I did not hear anything" | Wait for "Listening…", then speak clearly and close to the microphone. |
| "No microphone was found" | Plug in a microphone. Choose it in Chrome's microphone settings at `chrome://settings/content/microphone` (labels may differ in your Chrome version). |
| "Chrome needs the internet to understand speech" | Chrome sends the audio to a speech server, so recognition needs the internet. Check the connection or the school firewall. |
| "This browser cannot listen" | Use Google Chrome. Edge has had speech server outages, and Firefox only recognises speech on the device. You can still type questions. |
| No sound | Check the volume. Look at the small grey line to the right of the language switch (under it on a narrow window): it names the voice in use. A Hindi voice may be missing on some PCs; the browser then uses its default voice. |
| Hindi mode gives odd words | Speak a little slower. Recognition of mixed Hindi and English is not perfect. Try English mode for Hinglish. |
| Speech stops halfway | Press "Stop speaking" and ask again. Long replies are already split into short pieces. |
| The terminal says the address is already in use | Another server uses port 8000. Use `python -m http.server 8001` and open `http://localhost:8001`. |
| Your code change does not show | Save the file and press `Ctrl+Shift+R` in Chrome. Press `F12` and look at the Console tab for red errors. |
| Weather says "Sorry, I could not get the weather" | Check the internet. Open-Meteo is free for education, but the limits are shared by everyone on the school's internet address (10,000 calls a day, 600 a minute). If a request gets no answer for 8 seconds, for example because a firewall blocks it, the app stops waiting and says sorry. |

### The pink box stays

Some Windows PCs tell Python that `.js` files are plain text. Python's server
then sends `app.js` as `text/plain`, and Chrome refuses to run it. The pink box
stays and the status keeps saying "Starting…", even though the server is running.

1. Press `F12` and click the Console tab.
2. Look for a red message that mentions `MIME type` and `"text/plain"`. If you
   see it, stop the server with `Ctrl+C`.
3. Start the server with this command instead. It is one line; copy it exactly:

   ```
   python -c "import http.server as h; h.SimpleHTTPRequestHandler.extensions_map['.js']='text/javascript'; h.test(h.SimpleHTTPRequestHandler, port=8000)"
   ```

   Use `py` instead of `python` if that is how you started the server before.
   For the solution on port 8001, change `port=8000` to `port=8001`.
4. Reload the page with `Ctrl+Shift+R`.

## For trainers

### Before the session

1. On one real lab PC, start the server with `python -m http.server 8000` in the
   `starter` folder and open `http://localhost:8000`. The pink box must go away
   at once. If it stays, follow "The pink box stays" under Troubleshooting. Lab
   PCs are often copies of one setup, so if one PC needs the other command, plan
   for every PC to need it, and write the command on the board.
2. Run the solution and click the "Try saying" buttons in English and in Hindi.
   The small grey line to the right of the language switch shows which voice
   Chrome uses. Hindi voices depend on the Windows language packs and on Chrome,
   so check this on a real lab PC.
3. Click the mic and say "What time is it?" in both languages. Chrome's
   recognition needs the internet.
4. If the microphone is blocked on every PC, ask the IT team to check Chrome's
   microphone policy.

Privacy: Chrome sends the recorded audio to a speech server. Tell students not to
say personal details into the app.

The Riverside Demo School details are fictional sample data, the same as on Day 2
and Day 3. The solution shows the "Weather data by Open-Meteo.com" link, which the
Open-Meteo licence asks for.

### Running the tests

You need Node.js 22 or newer. For the browser tests you also need Playwright with
Chromium. If Playwright is missing, the browser tests are skipped with a message.

1. Install Playwright once (not needed if it is already installed):

   ```
   npm install -g playwright
   npx playwright install chromium
   ```

2. From the repository root, go to this folder and run the tests:

   ```
   cd bootcamp/day1-voice-loop
   node --test tests/brain.test.mjs
   node --test tests/e2e.test.mjs
   ```

   Or run both with `npm test`.

Expected result: `# pass 120` and `# fail 0` for `brain.test.mjs`, and `# pass 10`
and `# fail 0` for `e2e.test.mjs`. The tests use no microphone, no speaker and no
internet: the clock, the network and the speech APIs are all faked.

What the tests check:

- `brain.test.mjs`: every solution intent in English, Hindi and Hinglish, with a
  fixed clock (29 November 2026, 8:35 pm in India); weather with a fake Open-Meteo,
  including how the city is found, no match, HTTP errors, network errors, the
  8-second timeout and unknown weather codes; the starter intents; and that the
  starter still has its three TODOs.
- `e2e.test.mjs`: starts a small web server, replaces the speech APIs with fakes,
  then clicks the mic and "says" phrases. It checks the spoken time in English and
  Hindi, the timer, "Stop speaking", the error messages, a browser without speech
  recognition, the weather request, and that the starter loads with no console
  errors and shows a text reply. It also copies a PC that sends `.js` files as
  `text/plain`, and checks that the pink box stays and points students to `F12`.

Run the tests on a fresh copy of the kit. The TODO check fails once students
finish the starter, which is expected.
