// app.js: the ears and the mouth of the voice loop.
//
//   LISTEN  SpeechRecognition turns your voice into text.
//   THINK   brain.js turns that text into a reply.
//   SPEAK   speechSynthesis reads the reply out loud.
//
// This file handles the page and the browser speech APIs. All the "what
// should I answer?" logic lives in brain.js.

import { reply, timerDoneText } from "./brain.js";

// Chrome and Edge provide the API under both names. Older versions only have
// the "webkit" one.
const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
const canSpeak = "speechSynthesis" in window;

const ui = {
  bootNote: document.getElementById("boot-note"),
  problem: document.getElementById("problem"),
  mic: document.getElementById("mic"),
  micLabel: document.getElementById("mic-label"),
  status: document.getElementById("status"),
  heard: document.getElementById("heard"),
  stop: document.getElementById("stop"),
  voiceNote: document.getElementById("voice-note"),
  langInputs: document.querySelectorAll('input[name="lang"]'),
  chips: document.querySelectorAll(".chip"),
  typeForm: document.getElementById("type-form"),
  typeInput: document.getElementById("type-input"),
  log: document.getElementById("log"),
  timer: document.getElementById("timer"),
  timerText: document.getElementById("timer-text"),
  timerCancel: document.getElementById("timer-cancel"),
};

const STATES = {
  idle: { label: "Tap to talk", status: "Ready. Tap the mic and ask a question." },
  listening: { label: "Listening…", status: "Listening… speak now. Tap again to stop." },
  thinking: { label: "Thinking…", status: "Thinking…" },
  speaking: { label: "Speaking…", status: "Speaking… use Stop speaking to cut me off." },
};

// Friendly words for the error codes that SpeechRecognition can send.
const RECOGNITION_ERRORS = {
  "not-allowed": "The microphone is blocked. Click the icon at the left end of the address bar, allow the microphone, then reload. Open the page from http://localhost:8000, not from a file or a network address.",
  "service-not-allowed": "Speech recognition is not allowed here. Open the page from http://localhost:8000 in Google Chrome.",
  "no-speech": "I did not hear anything. Move closer to the microphone and try again.",
  "audio-capture": "No microphone was found. Plug one in, check it is chosen in Chrome's settings, and try again.",
  "network": "Chrome needs the internet to understand speech. Check the connection and try again.",
  "language-not-supported": "This language is not available for speech recognition here. Try English.",
};

let state = "idle";
let lang = "en-IN";
let voices = [];
let currentSpeech = 0;
let timerId = null;
// Chrome blocks speechSynthesis.speak() until the user has clicked or typed
// on the page, so we only speak after that has happened.
let userHasInteracted = false;

const recognition = SpeechRecognitionAPI ? createRecognition() : null;

// ---------------------------------------------------------------- LISTEN ---

function createRecognition() {
  const r = new SpeechRecognitionAPI();
  r.continuous = false; // one question at a time
  r.interimResults = true; // send words while the user is still speaking
  r.maxAlternatives = 1;
  r.onresult = handleResult;
  r.onerror = handleError;
  r.onend = () => {
    if (state === "listening") setState("idle");
  };
  return r;
}

function startListening() {
  recognition.lang = lang;
  ui.heard.textContent = "";
  try {
    recognition.start();
    setState("listening");
  } catch {
    // start() throws if the last session has not ended yet.
    setStatus("The microphone is still busy. Wait a second and tap again.", true);
  }
}

function handleResult(event) {
  let interim = "";
  for (let i = event.resultIndex; i < event.results.length; i++) {
    const result = event.results[i];
    const bestGuess = result[0];
    if (result.isFinal) {
      handleUserText(bestGuess.transcript, bestGuess.confidence);
    } else {
      interim += bestGuess.transcript;
    }
  }
  ui.heard.textContent = interim;
}

function handleError(event) {
  if (event.error === "aborted") return; // we stopped it ourselves
  setState("idle");
  setStatus(RECOGNITION_ERRORS[event.error] || `Speech recognition error: ${event.error}. Please try again.`, true);
}

// ----------------------------------------------------------------- THINK ---

async function handleUserText(text, confidence) {
  const question = text.trim();
  if (!question) return;
  const replyLang = lang;
  addMessage("you", question, replyLang, confidence);
  setState("thinking");

  const answer = await reply(question, replyLang);
  addMessage("agent", answer.text, replyLang);
  if (answer.action?.type === "timer") startTimer(answer.action.seconds, replyLang);

  await speak(answer.text, replyLang);
  if (state === "thinking") setState("idle"); // speech was skipped
}

// ----------------------------------------------------------------- SPEAK ---

function speak(text, speechLang) {
  return new Promise((resolve) => {
    if (!canSpeak || !userHasInteracted) return resolve();
    const sentences = splitIntoSentences(text);
    if (!sentences.length) return resolve();

    if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
    const speechId = ++currentSpeech;
    const finish = () => {
      if (speechId === currentSpeech && state === "speaking") setState("idle");
      resolve();
    };
    const voice = pickVoice(speechLang);
    setState("speaking");

    sentences.forEach((sentence, index) => {
      const utterance = new SpeechSynthesisUtterance(sentence);
      utterance.lang = speechLang;
      if (voice) utterance.voice = voice;
      utterance.onerror = finish; // also fires when "Stop speaking" cancels
      if (index === sentences.length - 1) utterance.onend = finish;
      speechSynthesis.speak(utterance);
    });
  });
}

function stopSpeaking() {
  speechSynthesis.cancel();
  setState("idle");
}

// Chrome cuts off speech that lasts longer than about 15 seconds, so we speak
// a long reply in short pieces. Each piece ends at a sentence end (. ? ! or
// the Hindi danda ।) and stays under maxLength characters.
function splitIntoSentences(text, maxLength = 180) {
  const sentences = String(text).match(/[^.!?।]+[.!?।]*\s*/g) || [];
  const pieces = [];
  let current = "";
  for (const sentence of sentences) {
    if ((current + sentence).length > maxLength && current) {
      pieces.push(current.trim());
      current = "";
    }
    if (sentence.length > maxLength) {
      for (const word of sentence.split(/\s+/)) {
        if ((current + " " + word).length > maxLength && current) {
          pieces.push(current.trim());
          current = "";
        }
        current += (current ? " " : "") + word;
      }
    } else {
      current += sentence;
    }
  }
  if (current.trim()) pieces.push(current.trim());
  return pieces;
}

// Pick a voice for "hi-IN" or "en-IN": exact match first, then the same
// language (for example "en-GB"), and a voice on this computer if possible.
function pickVoice(speechLang) {
  const tag = (value) => String(value).replace(/_/g, "-").toLowerCase();
  const wanted = tag(speechLang);
  const language = wanted.split("-")[0];
  const exact = voices.filter((voice) => tag(voice.lang) === wanted);
  const sameLanguage = voices.filter((voice) => tag(voice.lang).split("-")[0] === language);
  const choices = exact.length ? exact : sameLanguage;
  return choices.find((voice) => voice.localService) || choices[0] || null;
}

// Chrome loads its voices a moment after the page opens and then fires
// "voiceschanged". Until then getVoices() returns an empty list.
function loadVoices() {
  voices = speechSynthesis.getVoices();
  showVoiceNote();
}

function showVoiceNote() {
  if (!canSpeak) {
    ui.voiceNote.textContent = "This browser cannot speak. Replies will appear as text.";
    return;
  }
  const voice = pickVoice(lang);
  const languageName = lang === "hi-IN" ? "Hindi" : "English";
  ui.voiceNote.textContent = voice
    ? `Voice: ${voice.name}`
    : `No ${languageName} voice found on this computer yet. The browser will use its default voice.`;
}

// ----------------------------------------------------------------- TIMER ---

function startTimer(seconds, timerLang) {
  clearInterval(timerId);
  let remaining = seconds;
  showTimer(remaining);
  timerId = setInterval(() => {
    remaining -= 1;
    showTimer(remaining);
    if (remaining <= 0) finishTimer(timerLang);
  }, 1000);
}

function finishTimer(timerLang) {
  stopTimer();
  const message = timerDoneText(timerLang);
  addMessage("agent", message, timerLang);
  speak(message, timerLang);
}

function stopTimer() {
  clearInterval(timerId);
  timerId = null;
  ui.timer.hidden = true;
}

function showTimer(remaining) {
  const minutes = Math.floor(remaining / 60);
  const seconds = Math.max(remaining % 60, 0);
  ui.timerText.textContent = `${minutes}:${String(seconds).padStart(2, "0")}`;
  ui.timer.hidden = false;
}

// -------------------------------------------------------------------- UI ---

function setState(next) {
  state = next;
  document.body.dataset.state = next;
  ui.micLabel.textContent = STATES[next].label;
  ui.stop.disabled = next !== "speaking";
  setStatus(STATES[next].status);
}

function setStatus(message, isError = false) {
  ui.status.textContent = message;
  ui.status.classList.toggle("error", isError);
}

function showProblem(message) {
  ui.problem.textContent = message;
  ui.problem.hidden = false;
}

function addMessage(who, text, messageLang, confidence) {
  const item = document.createElement("li");
  item.className = `msg msg-${who}`;
  item.lang = messageLang === "hi-IN" ? "hi" : "en";

  const name = document.createElement("span");
  name.className = "msg-who";
  name.textContent = who === "you" ? "You" : "Agent";

  const body = document.createElement("span");
  body.className = "msg-text";
  body.textContent = text;
  item.append(name, body);

  // Speech recognition is a guess. Confidence shows how sure it was (0 to 1).
  if (confidence > 0) {
    const sure = document.createElement("span");
    sure.className = "msg-confidence";
    sure.textContent = `Heard with ${Math.round(confidence * 100)}% confidence`;
    item.append(sure);
  }

  ui.log.append(item);
  item.scrollIntoView({ block: "nearest" });
}

function showSuggestions() {
  ui.chips.forEach((chip) => {
    chip.hidden = chip.dataset.lang !== lang;
  });
  ui.typeInput.placeholder = lang === "hi-IN" ? "समय क्या है?" : "What time is it?";
}

function setLanguage(nextLang) {
  lang = nextLang;
  if (state === "listening") recognition.abort(); // the next tap listens in the new language
  showVoiceNote();
  showSuggestions();
}

// ---------------------------------------------------------------- EVENTS ---

ui.mic.addEventListener("click", () => {
  userHasInteracted = true;
  if (state === "listening") {
    recognition.stop();
    return;
  }
  if (state === "speaking") stopSpeaking();
  startListening();
});

ui.stop.addEventListener("click", stopSpeaking);
ui.timerCancel.addEventListener("click", stopTimer);

ui.langInputs.forEach((input) => {
  input.addEventListener("change", () => setLanguage(input.value));
});

ui.chips.forEach((chip) => {
  chip.addEventListener("click", () => {
    userHasInteracted = true;
    handleUserText(chip.textContent);
  });
});

ui.typeForm.addEventListener("submit", (event) => {
  event.preventDefault();
  userHasInteracted = true;
  handleUserText(ui.typeInput.value);
  ui.typeInput.value = "";
});

// ----------------------------------------------------------------- START ---

function start() {
  ui.bootNote.hidden = true;
  setState("idle");
  showSuggestions();
  if (canSpeak) {
    loadVoices();
    speechSynthesis.addEventListener("voiceschanged", loadVoices);
  } else {
    showVoiceNote();
  }

  if (!recognition) {
    ui.mic.disabled = true;
    showProblem("This browser cannot listen. Please open this page in Google Chrome. You can still type your question below.");
  } else if (!window.isSecureContext) {
    ui.mic.disabled = true;
    showProblem(`The microphone only works on http://localhost or https. This page is open at ${location.origin}. Open http://localhost:8000 on this computer instead.`);
  }
}

start();
