// brain.js: the THINK step of the voice loop (listen -> think -> speak).
//
// This file only works with text. It never touches the page, the microphone
// or the speakers, so the same code runs in the browser and in Node tests.
//
//   detectIntent(text, lang)      -> "time", "school", ... or "fallback"
//   await reply(text, lang, deps) -> { text }
//
// lang is "en-IN" (reply in English) or "hi-IN" (reply in Hindi, Devanagari).
// deps is optional. Tests use it to fix the clock:
//   { now: () => new Date(...), timeZone: "Asia/Kolkata" }

// ---------------------------------------------------------------------------
// 1. Keywords
// Every intent lists English, Hindi (Devanagari) and Hinglish (Roman) words.
// The order matters: the first intent that matches wins. "school" comes
// before "time" so that "school ka time kya hai" is about the school.
// ---------------------------------------------------------------------------
const KEYWORDS = {
  school: [
    "school", "riverside", "office", "principal", "contact", "phone", "email",
    "स्कूल", "विद्यालय", "ऑफिस", "कार्यालय", "प्रिंसिपल", "फोन", "संपर्क",
    "skool", "vidyalaya", "daftar", "sampark",
  ],
  time: ["time", "clock", "समय", "बजे", "बज", "टाइम", "samay", "baje", "baj"],
  date: ["date", "day", "तारीख", "दिनांक", "दिन", "डेट", "tarikh", "tareekh", "din"],
  // TODO 3: Add one new intent. Example: a joke.
  //   Step 1: add a line here (above greeting) with English, Hindi and Hinglish words:
  //           joke: ["joke", "चुटकुला", "chutkula"],
  //   Step 2: add  case "joke":  in reply() below.
  greeting: [
    "hello", "hi", "hey", "good morning", "good afternoon", "good evening", "how are you",
    "नमस्ते", "नमस्कार", "हेलो", "हैलो", "प्रणाम",
    "namaste", "namaskar", "kaise ho", "kya haal",
  ],
};

// ---------------------------------------------------------------------------
// 2. Practice data: Riverside Demo School is fictional, for practice.
// ---------------------------------------------------------------------------
const SCHOOL_PHONE = "+91 98765 00000";
const SCHOOL_EMAIL = "office@riverside-demo.example";

// Which part of the school data the user asked about. Checked in this order.
const SCHOOL_TOPICS = {
  contact: ["contact", "phone", "number", "email", "call", "संपर्क", "फोन", "नंबर", "ईमेल", "sampark"],
  principal: ["principal", "प्रिंसिपल", "प्रधानाचार्य", "प्राचार्य"],
  office: ["office", "ऑफिस", "कार्यालय", "दफ्तर", "daftar"],
};

const SCHOOL_REPLIES = {
  hours: {
    en: "Riverside Demo School is open Monday to Saturday, 8:00 am to 2:00 pm. " +
      "The school office is open Monday to Friday, 9:00 am to 4:00 pm, and on Saturday, 9:00 am to 12:00 pm. " +
      "The school is closed on Sundays and listed holidays. (Sample data for practice.)",
    hi: "रिवरसाइड डेमो स्कूल सोमवार से शनिवार, सुबह 8 बजे से दोपहर 2 बजे तक खुला रहता है। " +
      "स्कूल ऑफिस सोमवार से शुक्रवार सुबह 9 बजे से शाम 4 बजे तक, और शनिवार को सुबह 9 बजे से दोपहर 12 बजे तक खुला रहता है। " +
      "रविवार और घोषित छुट्टियों पर स्कूल बंद रहता है। (यह अभ्यास के लिए नमूना जानकारी है।)",
  },
  office: {
    en: "The Riverside Demo School office is open Monday to Friday, 9:00 am to 4:00 pm, and on Saturday, 9:00 am to 12:00 pm. " +
      "It is closed on Sundays and listed holidays. (Sample data for practice.)",
    hi: "रिवरसाइड डेमो स्कूल का ऑफिस सोमवार से शुक्रवार सुबह 9 बजे से शाम 4 बजे तक, और शनिवार को सुबह 9 बजे से दोपहर 12 बजे तक खुला रहता है। " +
      "रविवार और घोषित छुट्टियों पर ऑफिस बंद रहता है। (यह अभ्यास के लिए नमूना जानकारी है।)",
  },
  contact: {
    en: `You can call the Riverside Demo School office on ${SCHOOL_PHONE}, or email ${SCHOOL_EMAIL}. (Sample data for practice.)`,
    hi: `रिवरसाइड डेमो स्कूल ऑफिस का फ़ोन नंबर ${SCHOOL_PHONE} है, और ईमेल ${SCHOOL_EMAIL} है। (यह अभ्यास के लिए नमूना जानकारी है।)`,
  },
  principal: {
    en: "The principal of Riverside Demo School is Mrs. A. Sharma (sample).",
    hi: "रिवरसाइड डेमो स्कूल की प्रिंसिपल श्रीमती ए. शर्मा (नमूना नाम) हैं।",
  },
};

// ---------------------------------------------------------------------------
// 3. Turning text into words
// ---------------------------------------------------------------------------

// Hindi can be typed in more than one way. Make both ways look the same.
function normalize(text) {
  return String(text ?? "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/़/g, "") // drop the nukta dot: ज़ -> ज, फ़ -> फ, ड़ -> ड
    .replace(/ँ/g, "ं"); // chandrabindu -> anusvara: पाँच -> पांच
}

// "What's the time?" -> ["whats", "the", "time"]
function toWords(text) {
  return normalize(text)
    .replace(/['’]/g, "") // what's -> whats
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ") // drop punctuation, including the danda ।
    .split(/\s+/)
    .filter(Boolean);
}

function hasAny(words, keywords) {
  const sentence = ` ${words.join(" ")} `;
  return keywords.some((keyword) => sentence.includes(` ${normalize(keyword)} `));
}

function isHindi(lang) {
  return String(lang).toLowerCase().startsWith("hi");
}

function inLang(lang, english, hindi) {
  return isHindi(lang) ? hindi : english;
}

// ---------------------------------------------------------------------------
// 4. Intent detection
// ---------------------------------------------------------------------------

// lang is not used to pick keywords: people mix Hindi and English, so we
// check the words of every language whatever the chosen language is.
export function detectIntent(text, lang) {
  const words = toWords(text);
  for (const [intent, keywords] of Object.entries(KEYWORDS)) {
    if (hasAny(words, keywords)) return intent;
  }
  return "fallback";
}

// ---------------------------------------------------------------------------
// 5. Replies
// ---------------------------------------------------------------------------
export async function reply(text, lang = "en-IN", deps = {}) {
  const now = deps.now ? deps.now() : new Date();
  const words = toWords(text);

  switch (detectIntent(text, lang)) {
    case "greeting":
      return {
        text: inLang(lang,
          "Hello! I am your voice helper. Ask me the time, the date, or about Riverside Demo School.",
          "नमस्ते! मैं आपका वॉइस हेल्पर हूँ। मुझसे समय, तारीख या रिवरसाइड डेमो स्कूल के बारे में पूछिए।"),
      };
    case "time":
      return { text: timeReply(now, lang, deps.timeZone) };
    case "date":
      return { text: dateReply(now, lang, deps.timeZone) };
    case "school":
      return { text: schoolReply(words, lang) };
    // TODO 3 (step 2): add your new intent here, for example:
    //   case "joke":
    //     return { text: inLang(lang, "Why was the maths book sad? ...", "गणित की किताब उदास क्यों थी? ...") };
    default:
      return {
        text: inLang(lang,
          "Sorry, I did not understand that. Try asking: what time is it?",
          "माफ़ कीजिए, मुझे समझ नहीं आया। ऐसे पूछकर देखिए: समय क्या है?"),
      };
  }
}

function timeReply(now, lang, timeZone) {
  if (isHindi(lang)) {
    // dayPeriod "long" gives words like सुबह, दोपहर, शाम, रात instead of "am"/"pm".
    const time = now.toLocaleTimeString("hi-IN", { hour: "numeric", minute: "2-digit", dayPeriod: "long", timeZone });
    return `अभी ${time} बजे हैं।`;
  }
  const time = now.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone });
  return `It is ${time}.`;
}

function dateReply(now, lang, timeZone) {
  const options = { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone };
  if (isHindi(lang)) return `आज ${now.toLocaleDateString("hi-IN", options)} है।`;
  return `Today is ${now.toLocaleDateString("en-IN", options)}.`;
}

function schoolReply(words, lang) {
  const topic = Object.keys(SCHOOL_TOPICS).find((name) => hasAny(words, SCHOOL_TOPICS[name])) ?? "hours";
  return inLang(lang, SCHOOL_REPLIES[topic].en, SCHOOL_REPLIES[topic].hi);
}
