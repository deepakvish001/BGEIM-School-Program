// brain.js: the THINK step of the voice loop (listen -> think -> speak).
//
// This file only works with text. It never touches the page, the microphone
// or the speakers, so the same code runs in the browser and in Node tests.
//
//   detectIntent(text, lang)      -> "time", "joke", ... or "fallback"
//   await reply(text, lang, deps) -> { text, action? }
//
// lang is "en-IN" (reply in English) or "hi-IN" (reply in Hindi, Devanagari).
// deps is optional. Tests use it to fix the clock and fake the network:
//   { now: () => new Date(...), timeZone: "Asia/Kolkata", fetch, random: () => 0 }

// ---------------------------------------------------------------------------
// 1. Keywords
// Every intent lists English, Hindi (Devanagari) and Hinglish (Roman) words.
// The order matters: the first intent that matches wins. "school" comes
// before "time" so that "school ka time kya hai" is about the school.
// ---------------------------------------------------------------------------
const KEYWORDS = {
  timer: ["timer", "countdown", "टाइमर", "taimar"],
  weather: ["weather", "temperature", "मौसम", "तापमान", "वेदर", "टेंपरेचर", "mausam", "mosam", "tapman"],
  school: [
    "school", "riverside", "office", "principal", "contact", "phone", "email",
    "स्कूल", "विद्यालय", "ऑफिस", "कार्यालय", "प्रिंसिपल", "फोन", "संपर्क",
    "skool", "vidyalaya", "daftar", "sampark",
  ],
  time: ["time", "clock", "समय", "बजे", "बज", "टाइम", "samay", "baje", "baj"],
  date: ["date", "day", "तारीख", "दिनांक", "दिन", "डेट", "tarikh", "tareekh", "din"],
  joke: ["joke", "jokes", "funny", "चुटकुला", "चुटकुले", "जोक", "मज़ाक", "chutkula", "chutkule", "mazak", "majak"],
  greeting: [
    "hello", "hi", "hey", "good morning", "good afternoon", "good evening", "how are you",
    "नमस्ते", "नमस्कार", "हेलो", "हैलो", "प्रणाम",
    "namaste", "namaskar", "kaise ho", "kya haal",
  ],
};

// Arithmetic needs two numbers and one of these operator words.
const OPERATORS = [
  { symbol: "+", english: "plus", hindi: "जोड़", words: ["+", "plus", "add", "प्लस", "जोड़", "जोड़ो", "jod", "jodo"] },
  { symbol: "-", english: "minus", hindi: "घटा", words: ["-", "minus", "माइनस", "घटा", "घटाओ", "ghata", "ghatao"] },
  // In Indian English "5 into 3" means 5 times 3.
  { symbol: "×", english: "times", hindi: "गुणा", words: ["x", "×", "*", "times", "into", "multiply", "multiplied", "मल्टीप्लाई", "गुणा", "गुना", "guna"] },
  { symbol: "÷", english: "divided by", hindi: "भाग", words: ["/", "÷", "divide", "divided", "डिवाइड", "भाग", "bhag", "bhaag"] },
];

const TIME_UNITS = [
  { seconds: 1, words: ["second", "seconds", "sec", "secs", "सेकंड", "सेकेंड", "sekand"] },
  { seconds: 60, words: ["minute", "minutes", "min", "mins", "मिनट", "मिनिट", "minat"] },
];
const MAX_TIMER_SECONDS = 60 * 60;

// Speech engines usually write numbers as digits, but not always.
const NUMBER_WORDS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  "शून्य": 0, "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पांच": 5, "छह": 6, "सात": 7, "आठ": 8, "नौ": 9, "दस": 10,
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

const JOKES = {
  en: [
    "Why did the computer go to the doctor? Because it had a virus!",
    "Why was the maths book sad? Because it had too many problems.",
    "Why did the student bring a ladder to school? Because she wanted to go to high school!",
  ],
  hi: [
    "कंप्यूटर डॉक्टर के पास क्यों गया? क्योंकि उसे वायरस हो गया था!",
    "गणित की किताब उदास क्यों थी? क्योंकि उसमें बहुत सारे सवाल थे!",
    "टीचर: पानी का फ़ॉर्मूला बताओ। छात्र: H, I, J, K, L, M, N, O. टीचर: यह क्या है? छात्र: आपने ही तो कहा था, H to O!",
  ],
};

// ---------------------------------------------------------------------------
// 3. Weather (bonus). Open-Meteo needs no key. Show its attribution on the page.
// ---------------------------------------------------------------------------
const GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const DEFAULT_CITY = "Jabalpur";
const WEATHER_TIMEOUT_MS = 8000;

// Hindi speech gives Devanagari city names. We search with the English name.
const HINDI_CITY_NAMES = {
  "जबलपुर": "Jabalpur", "भोपाल": "Bhopal", "इंदौर": "Indore", "ग्वालियर": "Gwalior",
  "दिल्ली": "Delhi", "मुंबई": "Mumbai", "कोलकाता": "Kolkata", "चेन्नई": "Chennai",
  "जयपुर": "Jaipur", "पुणे": "Pune",
};

const PLACE_AFTER = ["in", "at", "for"]; // "weather in Jabalpur"
const PLACE_MARKERS = ["में", "का", "की", "के", "mein", "me", "main", "ka", "ki", "ke"]; // "जबलपुर का मौसम"
const HINDI_TIME_WORDS = ["आज", "अभी", "कल", "aaj", "abhi", "kal"]; // "Bhopal mein aaj mausam"
const NOT_A_PLACE = [
  "today", "now", "right", "please", "like", "tomorrow", "moment", "the", "tell", "give", "show",
  "what", "whats", "how", "is", "and",
  ...HINDI_TIME_WORDS,
];
const MAX_CITY_WORDS = 2; // enough for "New Delhi"

// WMO weather codes from the Open-Meteo docs. The Hindi words are our own.
// The server may send a code that is not in this table, so always check.
const WEATHER_CODES = {
  0: ["clear sky", "साफ़ आसमान"],
  1: ["mainly clear", "ज़्यादातर साफ़"],
  2: ["partly cloudy", "आंशिक रूप से बादल"],
  3: ["overcast", "घने बादल"],
  45: ["fog", "कोहरा"],
  48: ["depositing rime fog", "पाले वाला कोहरा"],
  51: ["light drizzle", "हल्की बूंदाबांदी"],
  53: ["moderate drizzle", "मध्यम बूंदाबांदी"],
  55: ["dense drizzle", "तेज़ बूंदाबांदी"],
  56: ["light freezing drizzle", "हल्की जमने वाली बूंदाबांदी"],
  57: ["dense freezing drizzle", "तेज़ जमने वाली बूंदाबांदी"],
  61: ["slight rain", "हल्की बारिश"],
  63: ["moderate rain", "मध्यम बारिश"],
  65: ["heavy rain", "तेज़ बारिश"],
  66: ["light freezing rain", "हल्की जमने वाली बारिश"],
  67: ["heavy freezing rain", "तेज़ जमने वाली बारिश"],
  71: ["slight snowfall", "हल्की बर्फ़बारी"],
  73: ["moderate snowfall", "मध्यम बर्फ़बारी"],
  75: ["heavy snowfall", "भारी बर्फ़बारी"],
  77: ["snow grains", "बर्फ़ के दाने"],
  80: ["slight rain showers", "हल्की बौछारें"],
  81: ["moderate rain showers", "मध्यम बौछारें"],
  82: ["violent rain showers", "बहुत तेज़ बौछारें"],
  85: ["slight snow showers", "हल्की बर्फ़ की बौछारें"],
  86: ["heavy snow showers", "भारी बर्फ़ की बौछारें"],
  95: ["thunderstorm", "आंधी-तूफ़ान"],
  96: ["thunderstorm with slight hail", "आंधी-तूफ़ान और हल्के ओले"],
  97: ["heavy thunderstorm", "तेज़ आंधी-तूफ़ान"],
  99: ["thunderstorm with heavy hail", "आंधी-तूफ़ान और भारी ओले"],
};

// ---------------------------------------------------------------------------
// 4. Turning text into words
// ---------------------------------------------------------------------------

// Hindi can be typed in more than one way. Make both ways look the same.
function normalize(text) {
  return String(text ?? "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/़/g, "") // drop the nukta dot: ज़ -> ज, फ़ -> फ, ड़ -> ड
    .replace(/ँ/g, "ं"); // chandrabindu -> anusvara: पाँच -> पांच
}

// "What's 5+3?" -> ["whats", "5", "+", "3"]
function toWords(text) {
  return normalize(text)
    .replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x0966)) // Hindi digits -> 0-9
    .replace(/(\d),(?=\d{3})/g, "$1") // 1,000 -> 1000
    .replace(/(\d)\s*([+\-x×*\/÷])\s*(?=\d)/g, "$1 $2 ") // 5x3 -> 5 x 3
    .replace(/['’]/g, "") // what's -> whats
    .replace(/[^\p{L}\p{M}\p{N}+\-×*\/÷.\s]/gu, " ") // drop other punctuation, including the danda ।
    .replace(/\.(?!\d)/g, " ") // a full stop that is not a decimal point
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => (Object.hasOwn(NUMBER_WORDS, word) ? String(NUMBER_WORDS[word]) : word));
}

function hasAny(words, keywords) {
  const sentence = ` ${words.join(" ")} `;
  return keywords.some((keyword) => sentence.includes(` ${normalize(keyword)} `));
}

function isNumber(word) {
  return /^\d+(\.\d+)?$/.test(word);
}

function isHindi(lang) {
  return String(lang).toLowerCase().startsWith("hi");
}

function inLang(lang, english, hindi) {
  return isHindi(lang) ? hindi : english;
}

// ---------------------------------------------------------------------------
// 5. Intent detection
// ---------------------------------------------------------------------------

// lang is not used to pick keywords: people mix Hindi and English, so we
// check the words of every language whatever the chosen language is.
export function detectIntent(text, lang) {
  const words = toWords(text);
  // "Add a timer for 2 minutes and 30 seconds" has two numbers and "add",
  // but it is not a sum. So timers are checked first.
  if (hasAny(words, KEYWORDS.timer)) return "timer";
  if (parseArithmetic(words)) return "arithmetic";
  for (const [intent, keywords] of Object.entries(KEYWORDS)) {
    if (hasAny(words, keywords)) return intent;
  }
  return "fallback";
}

// ---------------------------------------------------------------------------
// 6. Replies
// ---------------------------------------------------------------------------
export async function reply(text, lang = "en-IN", deps = {}) {
  const now = deps.now ? deps.now() : new Date();
  const words = toWords(text);

  switch (detectIntent(text, lang)) {
    case "greeting":
      return {
        text: inLang(lang,
          "Hello! I am your voice helper. Ask me the time, the date, a sum, a timer, a joke, the weather, or about Riverside Demo School.",
          "नमस्ते! मैं आपका वॉइस हेल्पर हूँ। मुझसे समय, तारीख, जोड़-घटाना, टाइमर, चुटकुला, मौसम या रिवरसाइड डेमो स्कूल के बारे में पूछिए।"),
      };
    case "time":
      return { text: timeReply(now, lang, deps.timeZone) };
    case "date":
      return { text: dateReply(now, lang, deps.timeZone) };
    case "timer":
      return timerReply(words, lang);
    case "arithmetic":
      return { text: arithmeticReply(words, lang) };
    case "joke":
      return { text: jokeReply(lang, deps.random ?? Math.random) };
    case "school":
      return { text: schoolReply(words, lang) };
    case "weather":
      return { text: await weatherReply(words, lang, deps.fetch ?? fetchWithTimeout) };
    default:
      return {
        text: inLang(lang,
          "Sorry, I did not understand that. Try asking: what time is it?",
          "माफ़ कीजिए, मुझे समझ नहीं आया। ऐसे पूछकर देखिए: समय क्या है?"),
      };
  }
}

// What app.js says when a timer ends.
export function timerDoneText(lang) {
  return inLang(lang, "Time is up! Your timer has finished.", "समय पूरा हुआ! आपका टाइमर खत्म हो गया है।");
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

function timerReply(words, lang) {
  const seconds = timerSeconds(words);
  if (seconds <= 0) {
    return {
      text: inLang(lang,
        "For how long? Say, for example: set a timer for 2 minutes.",
        "कितनी देर का टाइमर? ऐसे कहिए: 2 मिनट का टाइमर लगाओ।"),
    };
  }
  if (seconds > MAX_TIMER_SECONDS) {
    return { text: inLang(lang, "I can set timers up to 60 minutes.", "60 मिनट से लंबा टाइमर नहीं लग सकता।") };
  }
  const duration = formatDuration(seconds, lang);
  return {
    text: inLang(lang, `Timer set for ${duration}.`, `${duration} का टाइमर लगा दिया है।`),
    action: { type: "timer", seconds },
  };
}

// "1 minute 30 seconds" -> 90. A number counts only if a unit comes right after it.
function timerSeconds(words) {
  let total = 0;
  for (let i = 0; i < words.length - 1; i++) {
    const unit = TIME_UNITS.find((u) => hasAny([words[i + 1]], u.words));
    if (isNumber(words[i]) && unit) total += Number(words[i]) * unit.seconds;
  }
  return Math.round(total);
}

function formatDuration(totalSeconds, lang) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const parts = [];
  if (isHindi(lang)) {
    if (minutes) parts.push(`${minutes} मिनट`);
    if (seconds) parts.push(`${seconds} सेकंड`);
    return parts.join(" ");
  }
  if (minutes) parts.push(`${minutes} ${minutes === 1 ? "minute" : "minutes"}`);
  if (seconds) parts.push(`${seconds} ${seconds === 1 ? "second" : "seconds"}`);
  return parts.join(" and ");
}

// Takes the first two numbers and the first operator word it finds, so both
// "5 plus 3" and "5 और 3 जोड़ो" (5 and 3, add) work.
function parseArithmetic(words) {
  const numbers = words.filter(isNumber).map(Number);
  const operator = OPERATORS.find((op) => hasAny(words, op.words));
  if (numbers.length < 2 || !operator) return null;
  return { a: numbers[0], b: numbers[1], operator };
}

function calculate(a, b, symbol) {
  if (symbol === "+") return a + b;
  if (symbol === "-") return a - b;
  if (symbol === "×") return a * b;
  return a / b;
}

function arithmeticReply(words, lang) {
  const { a, b, operator } = parseArithmetic(words);
  if (operator.symbol === "÷" && b === 0) {
    return inLang(lang, "I cannot divide by zero.", "शून्य से भाग नहीं दिया जा सकता।");
  }
  const answer = Math.round(calculate(a, b, operator.symbol) * 100) / 100; // at most 2 decimal places
  return inLang(lang,
    `${a} ${operator.english} ${b} is ${answer}.`,
    `${a} ${operator.hindi} ${b} बराबर ${answer}।`);
}

function jokeReply(lang, random) {
  const jokes = isHindi(lang) ? JOKES.hi : JOKES.en;
  return jokes[Math.floor(random() * jokes.length)];
}

function schoolReply(words, lang) {
  const topic = Object.keys(SCHOOL_TOPICS).find((name) => hasAny(words, SCHOOL_TOPICS[name])) ?? "hours";
  return inLang(lang, SCHOOL_REPLIES[topic].en, SCHOOL_REPLIES[topic].hi);
}

// Finds the city in "weather in New Delhi", "जबलपुर का मौसम", "Bhopal mein aaj mausam"
// or "mausam Bhopal mein". Returns null when no city is named.
function findCity(words) {
  for (let i = 0; i < words.length; i++) {
    if (!PLACE_AFTER.includes(words[i])) continue;
    const place = cityAfter(words, i + 1);
    if (place) return place;
  }
  const keyword = words.findIndex(isWeatherWord);
  // Skip a time word between the city and the weather word: "Bhopal mein aaj mausam".
  const marker = HINDI_TIME_WORDS.includes(words[keyword - 1]) ? keyword - 2 : keyword - 1;
  if (isMarker(words[marker]) && isPlaceWord(words[marker - 1])) return words[marker - 1]; // "जबलपुर का मौसम"
  if (isMarker(words[keyword + 2]) && isPlaceWord(words[keyword + 1])) return words[keyword + 1]; // "मौसम जबलपुर में"
  return null;
}

// "in new delhi right now" -> "new delhi". Stops at the first word that is
// not part of a place name, such as "today", "what" or "weather".
function cityAfter(words, start) {
  const city = [];
  for (const word of words.slice(start)) {
    if (!isPlaceWord(word) || city.length === MAX_CITY_WORDS) break;
    city.push(word);
  }
  return city.join(" ");
}

function isWeatherWord(word) {
  return hasAny([word], KEYWORDS.weather);
}

function isMarker(word) {
  return hasAny([word ?? ""], PLACE_MARKERS);
}

function isPlaceWord(word) {
  return Boolean(word) && !NOT_A_PLACE.includes(word) && !isWeatherWord(word);
}

function titleCase(name) {
  return name.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

// A school firewall can swallow a request so that no answer ever comes.
// Giving up after 8 seconds lets the agent say sorry instead of thinking forever.
function fetchWithTimeout(url) {
  return fetch(url, { signal: AbortSignal.timeout(WEATHER_TIMEOUT_MS) });
}

async function getJson(fetchFn, url) {
  const response = await fetchFn(url);
  if (!response.ok) throw new Error(`HTTP ${response.status} from ${url}`);
  return response.json();
}

async function weatherReply(words, lang, fetchFn) {
  const said = findCity(words);
  const city = said ? HINDI_CITY_NAMES[said] ?? titleCase(said) : DEFAULT_CITY;
  try {
    const geocodeParams = new URLSearchParams({ name: city, count: "1", language: isHindi(lang) ? "hi" : "en", format: "json" });
    const places = await getJson(fetchFn, `${GEOCODE_URL}?${geocodeParams}`);
    const place = places.results?.[0]; // Open-Meteo leaves out "results" when nothing matches
    if (!place) {
      return inLang(lang,
        `Sorry, I could not find a place called ${city}.`,
        `माफ़ कीजिए, मुझे ${city} नाम की कोई जगह नहीं मिली।`);
    }
    const forecastParams = new URLSearchParams({
      latitude: place.latitude,
      longitude: place.longitude,
      current: "temperature_2m,weather_code",
      timezone: "auto",
    });
    const forecast = await getJson(fetchFn, `${FORECAST_URL}?${forecastParams.toString().replace(/%2C/g, ",")}`);
    const temperature = forecast.current?.temperature_2m;
    if (typeof temperature !== "number") throw new Error("The forecast has no current temperature.");
    return weatherSentence(place.name, temperature, forecast.current.weather_code, lang);
  } catch {
    return inLang(lang,
      "Sorry, I could not get the weather right now. Please try again later.",
      "माफ़ कीजिए, अभी मौसम की जानकारी नहीं मिल पाई। थोड़ी देर बाद फिर से पूछिए।");
  }
}

function weatherSentence(place, temperature, code, lang) {
  const degrees = Math.round(temperature);
  const sky = WEATHER_CODES[code]; // undefined for a code we do not know
  if (isHindi(lang)) {
    const first = `${place} में अभी तापमान ${degrees} डिग्री सेल्सियस है।`;
    return sky ? `${first} मौसम: ${sky[1]}।` : first;
  }
  const first = `It is ${degrees} degrees Celsius in ${place} right now`;
  return sky ? `${first}, ${sky[0]}.` : `${first}.`;
}
