// Unit tests for brain.js (solution and starter). Run from bootcamp/day1-voice-loop:
//   node --test tests/brain.test.mjs
// No network and no browser are needed: the clock and fetch are injected.

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import * as solution from "../solution/brain.js";
import * as starter from "../starter/brain.js";

// 29 Nov 2026, 15:05 UTC is 8:35 pm on a Sunday in India.
const DEPS = { now: () => new Date("2026-11-29T15:05:00Z"), timeZone: "Asia/Kolkata", random: () => 0 };
const DEVANAGARI = /[ऀ-ॿ]/;
const SCHOOL_PHONE = "+91 98765 00000";
const SCHOOL_EMAIL = "office@riverside-demo.example";

// [what the user said, language, expected intent]
const SOLUTION_PHRASES = [
  ["Hello there", "en-IN", "greeting"],
  ["नमस्ते", "hi-IN", "greeting"],
  ["Namaste, kaise ho?", "en-IN", "greeting"],
  ["What time is it?", "en-IN", "time"],
  ["समय क्या है", "hi-IN", "time"],
  ["Abhi kitne baje hain?", "en-IN", "time"],
  ["What is today's date?", "en-IN", "date"],
  ["आज की तारीख़ क्या है?", "hi-IN", "date"],
  ["Aaj ki tarikh kya hai", "en-IN", "date"],
  ["आज की डेट क्या है", "hi-IN", "date"],
  ["Set a timer for 2 minutes", "en-IN", "timer"],
  ["2 मिनट का टाइमर लगाओ", "hi-IN", "timer"],
  ["30 second ka timer laga do", "en-IN", "timer"],
  ["What is 12 times 4?", "en-IN", "arithmetic"],
  ["12 गुणा 4 कितना है?", "hi-IN", "arithmetic"],
  ["5 jod 3 kitna hota hai", "en-IN", "arithmetic"],
  ["5 मल्टीप्लाई 3", "hi-IN", "arithmetic"],
  ["Tell me a joke", "en-IN", "joke"],
  ["चुटकुला सुनाओ", "hi-IN", "joke"],
  ["Ek joke sunao", "en-IN", "joke"],
  ["What are the school timings?", "en-IN", "school"],
  ["स्कूल का फ़ोन नंबर बताओ", "hi-IN", "school"],
  ["School ka time kya hai?", "en-IN", "school"],
  ["What is the weather in Jabalpur?", "en-IN", "weather"],
  ["जबलपुर का मौसम कैसा है?", "hi-IN", "weather"],
  ["Bhopal ka mausam kaisa hai", "en-IN", "weather"],
  ["आज का वेदर कैसा है", "hi-IN", "weather"],
  ["टेंपरेचर कितना है", "hi-IN", "weather"],
  ["Play some music", "en-IN", "fallback"],
  ["गाना बजाओ", "hi-IN", "fallback"],
  ["", "en-IN", "fallback"],
];

// A fake fetch for Open-Meteo. It records every URL and answers from the
// table: geocode and forecast are { status, body } or an Error to throw.
function fakeOpenMeteo({ geocode, forecast }) {
  const calls = [];
  async function fetch(url) {
    calls.push(new URL(url));
    const answer = url.includes("geocoding-api") ? geocode : forecast;
    if (answer instanceof Error) throw answer;
    return { ok: answer.status >= 200 && answer.status < 300, status: answer.status, json: async () => answer.body };
  }
  return { fetch, calls };
}

const PLACE = (name) => ({
  status: 200,
  body: { results: [{ id: 1, name, latitude: 23.16, longitude: 79.95, country: "India", timezone: "Asia/Kolkata" }], generationtime_ms: 0.4 },
});
const CURRENT = (temperature, code) => ({
  status: 200,
  body: { latitude: 23.16, longitude: 79.95, timezone: "Asia/Kolkata", current: { time: "2026-11-29T20:30", interval: 900, temperature_2m: temperature, weather_code: code } },
});

async function say(brain, text, lang, extraDeps = {}) {
  return brain.reply(text, lang, { ...DEPS, ...extraDeps });
}

describe("solution brain: detectIntent", () => {
  for (const [text, lang, expected] of SOLUTION_PHRASES) {
    test(`"${text}" (${lang}) -> ${expected}`, () => {
      assert.equal(solution.detectIntent(text, lang), expected);
    });
  }

  test("timer is not mistaken for time, and school beats time", () => {
    assert.equal(solution.detectIntent("set a timer for 5 minutes", "en-IN"), "timer");
    assert.equal(solution.detectIntent("स्कूल का टाइम क्या है", "hi-IN"), "school");
  });

  test("a timer with two numbers and 'add' is not a sum", () => {
    assert.equal(solution.detectIntent("add a timer for 2 minutes and 30 seconds", "en-IN"), "timer");
    assert.equal(solution.detectIntent("add 5 and 3", "en-IN"), "arithmetic");
  });
});

describe("solution brain: greeting, time and date", () => {
  test("greeting in English, Hindi and Hinglish", async () => {
    assert.match((await say(solution, "Good morning", "en-IN")).text, /^Hello!/);
    assert.match((await say(solution, "नमस्कार", "hi-IN")).text, /^नमस्ते!/);
    assert.match((await say(solution, "kya haal hai", "en-IN")).text, /^Hello!/);
  });

  test("time uses the injected clock", async () => {
    assert.equal((await say(solution, "What time is it?", "en-IN")).text, "It is 8:35 pm.");
    assert.equal((await say(solution, "Abhi kitne baje hain?", "en-IN")).text, "It is 8:35 pm.");
  });

  test("Hindi time uses a Hindi day period", async () => {
    const { text } = await say(solution, "समय क्या है", "hi-IN");
    assert.match(text, /^अभी (रात|शाम) 8:35 बजे हैं।$/);
    const morning = await say(solution, "कितने बजे हैं", "hi-IN", { now: () => new Date("2026-11-29T03:45:00Z") });
    assert.equal(morning.text, "अभी सुबह 9:15 बजे हैं।");
  });

  test("date in English, Hindi and Hinglish", async () => {
    assert.equal((await say(solution, "What is today's date?", "en-IN")).text, "Today is Sunday, 29 November 2026.");
    assert.equal((await say(solution, "आज की तारीख क्या है", "hi-IN")).text, "आज रविवार, 29 नवंबर 2026 है।");
    assert.equal((await say(solution, "aaj kaun sa din hai", "en-IN")).text, "Today is Sunday, 29 November 2026.");
  });
});

describe("solution brain: timer", () => {
  test("English timer returns a timer action", async () => {
    assert.deepEqual(await say(solution, "Set a timer for 2 minutes", "en-IN"),
      { text: "Timer set for 2 minutes.", action: { type: "timer", seconds: 120 } });
    assert.deepEqual(await say(solution, "timer for 1 minute 30 seconds", "en-IN"),
      { text: "Timer set for 1 minute and 30 seconds.", action: { type: "timer", seconds: 90 } });
    assert.deepEqual(await say(solution, "add a timer for 2 minutes and 30 seconds", "en-IN"),
      { text: "Timer set for 2 minutes and 30 seconds.", action: { type: "timer", seconds: 150 } });
  });

  test("Hindi timer, with Devanagari digits too", async () => {
    assert.deepEqual(await say(solution, "२ मिनट का टाइमर लगा दो", "hi-IN"),
      { text: "2 मिनट का टाइमर लगा दिया है।", action: { type: "timer", seconds: 120 } });
    assert.deepEqual(await say(solution, "दस सेकंड का टाइमर लगाओ", "hi-IN"),
      { text: "10 सेकंड का टाइमर लगा दिया है।", action: { type: "timer", seconds: 10 } });
  });

  test("Hinglish timer", async () => {
    assert.deepEqual(await say(solution, "30 second ka timer laga do", "en-IN"),
      { text: "Timer set for 30 seconds.", action: { type: "timer", seconds: 30 } });
  });

  test("no duration or too long gives no action", async () => {
    const noTime = await say(solution, "set a timer", "en-IN");
    assert.equal(noTime.action, undefined);
    assert.match(noTime.text, /For how long/);
    const tooLong = await say(solution, "set a timer for 90 minutes", "en-IN");
    assert.equal(tooLong.action, undefined);
    assert.match(tooLong.text, /60 minutes/);
    assert.match((await say(solution, "टाइमर लगाओ", "hi-IN")).text, DEVANAGARI);
  });

  test("timerDoneText in both languages", () => {
    assert.equal(solution.timerDoneText("en-IN"), "Time is up! Your timer has finished.");
    assert.match(solution.timerDoneText("hi-IN"), /^समय पूरा हुआ!/);
  });
});

describe("solution brain: arithmetic", () => {
  const cases = [
    ["What is 12 times 4?", "en-IN", "12 times 4 is 48."],
    ["5 plus 3", "en-IN", "5 plus 3 is 8."],
    ["5+3", "en-IN", "5 plus 3 is 8."],
    ["10 minus 4", "en-IN", "10 minus 4 is 6."],
    ["7 x 6", "en-IN", "7 times 6 is 42."],
    ["5 into 3", "en-IN", "5 times 3 is 15."],
    ["20 divided by 4", "en-IN", "20 divided by 4 is 5."],
    ["10 / 4", "en-IN", "10 divided by 4 is 2.5."],
    ["10 divided by 3", "en-IN", "10 divided by 3 is 3.33."],
    ["five plus three", "en-IN", "5 plus 3 is 8."],
    ["12 गुणा 4 कितना है?", "hi-IN", "12 गुणा 4 बराबर 48।"],
    ["५ जोड़ ३", "hi-IN", "5 जोड़ 3 बराबर 8।"],
    ["5 और 3 जोड़ो", "hi-IN", "5 जोड़ 3 बराबर 8।"],
    ["10 में से 4 घटाओ", "hi-IN", "10 घटा 4 बराबर 6।"],
    ["20 को 4 से भाग दो", "hi-IN", "20 भाग 4 बराबर 5।"],
    ["दस गुणा दो", "hi-IN", "10 गुणा 2 बराबर 20।"],
    ["5 jod 3 kitna hota hai", "en-IN", "5 plus 3 is 8."],
    ["10 ghata 4", "en-IN", "10 minus 4 is 6."],
    ["6 guna 7", "en-IN", "6 times 7 is 42."],
    ["20 bhag 4", "en-IN", "20 divided by 4 is 5."],
    ["6 guna 7", "hi-IN", "6 गुणा 7 बराबर 42।"],
    ["add 5 and 3", "en-IN", "5 plus 3 is 8."],
    ["5 multiply 3", "en-IN", "5 times 3 is 15."],
    ["divide 20 by 4", "en-IN", "20 divided by 4 is 5."],
    ["5 मल्टीप्लाई 3", "hi-IN", "5 गुणा 3 बराबर 15।"],
    ["20 डिवाइड 4", "hi-IN", "20 भाग 4 बराबर 5।"],
    ["10 ko 2 se divide karo", "en-IN", "10 divided by 2 is 5."],
  ];
  for (const [text, lang, expected] of cases) {
    test(`"${text}" (${lang})`, async () => {
      assert.equal((await say(solution, text, lang)).text, expected);
    });
  }

  test("dividing by zero is handled", async () => {
    assert.equal((await say(solution, "10 divided by 0", "en-IN")).text, "I cannot divide by zero.");
    assert.equal((await say(solution, "10 bhag 0", "hi-IN")).text, "शून्य से भाग नहीं दिया जा सकता।");
  });

  test("one number alone is not a sum", () => {
    assert.notEqual(solution.detectIntent("plus 5", "en-IN"), "arithmetic");
  });
});

describe("solution brain: joke", () => {
  test("joke in English, Hindi and Hinglish (random injected)", async () => {
    assert.equal((await say(solution, "Tell me a joke", "en-IN")).text,
      "Why did the computer go to the doctor? Because it had a virus!");
    assert.equal((await say(solution, "चुटकुला सुनाओ", "hi-IN")).text,
      "कंप्यूटर डॉक्टर के पास क्यों गया? क्योंकि उसे वायरस हो गया था!");
    const last = await say(solution, "ek joke sunao", "en-IN", { random: () => 0.99 });
    assert.match(last.text, /ladder/);
  });
});

describe("solution brain: Riverside Demo School (sample data)", () => {
  test("school hours in English, with the sample label", async () => {
    const { text } = await say(solution, "What are the school timings?", "en-IN");
    assert.match(text, /Monday to Saturday, 8:00 am to 2:00 pm/);
    assert.match(text, /Monday to Friday, 9:00 am to 4:00 pm/);
    assert.match(text, /Saturday, 9:00 am to 12:00 pm/);
    assert.match(text, /closed on Sundays and listed holidays/);
    assert.match(text, /\(Sample data for practice\.\)/);
  });

  test("office hours in Hinglish", async () => {
    const { text } = await say(solution, "office kab khulta hai", "en-IN");
    assert.match(text, /^The Riverside Demo School office is open Monday to Friday/);
  });

  test("contact in Hindi uses the shared sample phone and email", async () => {
    const { text } = await say(solution, "स्कूल का फ़ोन नंबर बताओ", "hi-IN");
    assert.ok(text.includes(SCHOOL_PHONE));
    assert.ok(text.includes(SCHOOL_EMAIL));
    assert.match(text, /नमूना/);
  });

  test("principal in English and Hindi", async () => {
    assert.equal((await say(solution, "Who is the principal?", "en-IN")).text,
      "The principal of Riverside Demo School is Mrs. A. Sharma (sample).");
    assert.match((await say(solution, "प्रिंसिपल कौन है", "hi-IN")).text, /श्रीमती ए. शर्मा/);
  });

  test("Hindi school hours", async () => {
    const { text } = await say(solution, "स्कूल का समय बताओ", "hi-IN");
    assert.match(text, /सोमवार से शनिवार/);
    assert.match(text, /नमूना जानकारी/);
  });
});

describe("solution brain: weather (Open-Meteo, faked)", () => {
  test("English: geocoding first, then the forecast", async () => {
    const api = fakeOpenMeteo({ geocode: PLACE("Jabalpur"), forecast: CURRENT(22.6, 2) });
    const { text } = await say(solution, "What is the weather in Jabalpur?", "en-IN", { fetch: api.fetch });
    assert.equal(text, "It is 23 degrees Celsius in Jabalpur right now, partly cloudy.");

    const [geocode, forecast] = api.calls;
    assert.equal(geocode.origin + geocode.pathname, "https://geocoding-api.open-meteo.com/v1/search");
    assert.equal(geocode.searchParams.get("name"), "Jabalpur");
    assert.equal(geocode.searchParams.get("count"), "1");
    assert.equal(geocode.searchParams.get("language"), "en");
    assert.equal(forecast.origin + forecast.pathname, "https://api.open-meteo.com/v1/forecast");
    assert.equal(forecast.searchParams.get("latitude"), "23.16");
    assert.equal(forecast.searchParams.get("longitude"), "79.95");
    assert.equal(forecast.searchParams.get("current"), "temperature_2m,weather_code");
    assert.equal(forecast.searchParams.get("timezone"), "auto");
  });

  test("Hindi: Devanagari city is searched by its English name, reply in Hindi", async () => {
    const api = fakeOpenMeteo({ geocode: PLACE("जबलपुर"), forecast: CURRENT(22.4, 0) });
    const { text } = await say(solution, "जबलपुर का मौसम कैसा है?", "hi-IN", { fetch: api.fetch });
    assert.equal(text, "जबलपुर में अभी तापमान 22 डिग्री सेल्सियस है। मौसम: साफ़ आसमान।");
    assert.equal(api.calls[0].searchParams.get("name"), "Jabalpur");
    assert.equal(api.calls[0].searchParams.get("language"), "hi");
  });

  test("Hinglish: city before 'ka mausam'", async () => {
    const api = fakeOpenMeteo({ geocode: PLACE("Bhopal"), forecast: CURRENT(19.2, 61) });
    const { text } = await say(solution, "Bhopal ka mausam kaisa hai", "en-IN", { fetch: api.fetch });
    assert.equal(text, "It is 19 degrees Celsius in Bhopal right now, slight rain.");
    assert.equal(api.calls[0].searchParams.get("name"), "Bhopal");
  });

  test("no city named: uses Jabalpur; two-word cities work", async () => {
    const api = fakeOpenMeteo({ geocode: PLACE("Jabalpur"), forecast: CURRENT(25, 1) });
    await say(solution, "tell me the weather today", "en-IN", { fetch: api.fetch });
    assert.equal(api.calls[0].searchParams.get("name"), "Jabalpur");
    await say(solution, "aaj ka mausam kaisa hai", "en-IN", { fetch: api.fetch });
    assert.equal(api.calls[2].searchParams.get("name"), "Jabalpur");
    await say(solution, "weather in new delhi right now", "en-IN", { fetch: api.fetch });
    assert.equal(api.calls[4].searchParams.get("name"), "New Delhi");
  });

  // [what the user said, language, the name sent to the geocoding API]
  const cityCases = [
    ["weather at the moment", "en-IN", "Jabalpur"],
    ["In Jabalpur what is the weather", "en-IN", "Jabalpur"],
    ["What is the weather like in Bhopal today?", "en-IN", "Bhopal"],
    ["weather for today in Delhi", "en-IN", "Delhi"],
    ["get me the weather", "en-IN", "Jabalpur"],
    ["Bhopal mein aaj mausam kaisa hai", "en-IN", "Bhopal"],
    ["भोपाल में आज मौसम कैसा है", "hi-IN", "Bhopal"],
    ["mausam Indore mein kaisa hai", "en-IN", "Indore"],
    ["आज का वेदर कैसा है", "hi-IN", "Jabalpur"],
    ["टेंपरेचर कितना है", "hi-IN", "Jabalpur"],
  ];
  for (const [text, lang, expected] of cityCases) {
    test(`city: "${text}" -> ${expected}`, async () => {
      const api = fakeOpenMeteo({ geocode: PLACE(expected), forecast: CURRENT(24, 0) });
      await say(solution, text, lang, { fetch: api.fetch });
      assert.equal(api.calls[0].searchParams.get("name"), expected);
    });
  }

  test("code 97 from the docs table is mapped", async () => {
    const api = fakeOpenMeteo({ geocode: PLACE("Jabalpur"), forecast: CURRENT(30, 97) });
    const { text } = await say(solution, "weather", "en-IN", { fetch: api.fetch });
    assert.equal(text, "It is 30 degrees Celsius in Jabalpur right now, heavy thunderstorm.");
  });

  test("unknown weather code: temperature only", async () => {
    const api = fakeOpenMeteo({ geocode: PLACE("Jabalpur"), forecast: CURRENT(-0.4, 12345) });
    assert.equal((await say(solution, "weather", "en-IN", { fetch: api.fetch })).text,
      "It is 0 degrees Celsius in Jabalpur right now.");
    assert.equal((await say(solution, "मौसम", "hi-IN", { fetch: api.fetch })).text,
      "Jabalpur में अभी तापमान 0 डिग्री सेल्सियस है।");
  });

  test("no match: Open-Meteo leaves out 'results'", async () => {
    const api = fakeOpenMeteo({ geocode: { status: 200, body: { generationtime_ms: 0.3 } }, forecast: CURRENT(20, 0) });
    assert.equal((await say(solution, "weather in Xyzzyville", "en-IN", { fetch: api.fetch })).text,
      "Sorry, I could not find a place called Xyzzyville.");
    assert.equal(api.calls.length, 1, "no forecast call without a place");
    const hindi = await say(solution, "Xyzzyville ka mausam", "hi-IN", { fetch: api.fetch });
    assert.match(hindi.text, /नहीं मिली/);
  });

  const SORRY_EN = "Sorry, I could not get the weather right now. Please try again later.";
  const failures = [
    ["geocoding HTTP 400", { geocode: { status: 400, body: { error: true, reason: "Parameter count must be between 1 and 100." } }, forecast: CURRENT(20, 0) }],
    ["forecast HTTP 500", { geocode: PLACE("Jabalpur"), forecast: { status: 500, body: {} } }],
    ["network error", { geocode: new TypeError("Failed to fetch"), forecast: CURRENT(20, 0) }],
    ["forecast without 'current'", { geocode: PLACE("Jabalpur"), forecast: { status: 200, body: { latitude: 23.16 } } }],
    ["geocoding returns null", { geocode: { status: 200, body: null }, forecast: CURRENT(20, 0) }],
  ];
  for (const [name, answers] of failures) {
    test(`failure: ${name} gives a polite reply`, async () => {
      const api = fakeOpenMeteo(answers);
      assert.equal((await say(solution, "weather in Jabalpur", "en-IN", { fetch: api.fetch })).text, SORRY_EN);
      assert.match((await say(solution, "जबलपुर का मौसम", "hi-IN", { fetch: api.fetch })).text, /^माफ़ कीजिए, अभी मौसम/);
    });
  }

  test("the real fetch gets a timeout, and a timeout gives the polite reply", async (t) => {
    const realFetch = globalThis.fetch;
    t.after(() => { globalThis.fetch = realFetch; });
    const options = [];
    globalThis.fetch = async (url, init) => {
      options.push(init);
      throw new DOMException("The operation timed out.", "TimeoutError");
    };
    assert.equal((await say(solution, "weather in Jabalpur", "en-IN")).text, SORRY_EN);
    assert.ok(options[0]?.signal instanceof AbortSignal, "fetch should get an AbortSignal");
  });
});

describe("solution brain: fallback", () => {
  test("fallback in English, Hindi and Hinglish", async () => {
    assert.match((await say(solution, "Play some music", "en-IN")).text, /^Sorry, I did not understand/);
    assert.match((await say(solution, "गाना बजाओ", "hi-IN")).text, /^माफ़ कीजिए, मुझे समझ नहीं आया/);
    assert.match((await say(solution, "gaana chalao", "en-IN")).text, /^Sorry/);
  });

  test("every Hindi reply is in Devanagari", async () => {
    const api = fakeOpenMeteo({ geocode: PLACE("जबलपुर"), forecast: CURRENT(20, 3) });
    for (const [text] of SOLUTION_PHRASES) {
      const answer = await say(solution, text, "hi-IN", { fetch: api.fetch });
      assert.match(answer.text, DEVANAGARI, `reply to "${text}" should be Hindi`);
    }
  });
});

describe("starter brain", () => {
  const STARTER_PHRASES = [
    ["Hello", "en-IN", "greeting"],
    ["नमस्ते", "hi-IN", "greeting"],
    ["Namaste ji", "en-IN", "greeting"],
    ["What time is it?", "en-IN", "time"],
    ["समय क्या है", "hi-IN", "time"],
    ["Kitne baje hain", "en-IN", "time"],
    ["What is the date today?", "en-IN", "date"],
    ["आज की तारीख क्या है", "hi-IN", "date"],
    ["Aaj ki tarikh kya hai?", "en-IN", "date"],
    ["आज की डेट क्या है", "hi-IN", "date"],
    ["School office hours", "en-IN", "school"],
    ["स्कूल का समय बताओ", "hi-IN", "school"],
    ["School ka phone number kya hai", "en-IN", "school"],
    ["Play some music", "en-IN", "fallback"],
    ["गाना बजाओ", "hi-IN", "fallback"],
  ];
  for (const [text, lang, expected] of STARTER_PHRASES) {
    test(`"${text}" (${lang}) -> ${expected}`, () => {
      assert.equal(starter.detectIntent(text, lang), expected);
    });
  }

  test("replies in English and Hindi", async () => {
    assert.match((await say(starter, "Hello", "en-IN")).text, /^Hello!/);
    assert.match((await say(starter, "नमस्ते", "hi-IN")).text, /^नमस्ते!/);
    assert.deepEqual(await say(starter, "What time is it?", "en-IN"), { text: "It is 8:35 pm." });
    assert.match((await say(starter, "समय क्या है", "hi-IN")).text, /^अभी (रात|शाम) 8:35 बजे हैं।$/);
    assert.equal((await say(starter, "Aaj ki tarikh kya hai?", "en-IN")).text, "Today is Sunday, 29 November 2026.");
    assert.equal((await say(starter, "आज की तारीख क्या है", "hi-IN")).text, "आज रविवार, 29 नवंबर 2026 है।");
    assert.match((await say(starter, "School office hours", "en-IN")).text, /office is open Monday to Friday/);
    assert.ok((await say(starter, "School ka phone number kya hai", "en-IN")).text.includes(SCHOOL_PHONE));
    assert.match((await say(starter, "Play some music", "en-IN")).text, /^Sorry/);
    assert.match((await say(starter, "गाना बजाओ", "hi-IN")).text, /^माफ़ कीजिए/);
  });

  test("starter and solution share the same school data", async () => {
    for (const question of ["school timings", "office hours", "phone number of the school", "principal"]) {
      for (const lang of ["en-IN", "hi-IN"]) {
        assert.equal((await say(starter, question, lang)).text, (await say(solution, question, lang)).text);
      }
    }
  });
});

describe("kit check (run on a fresh copy of the kit)", () => {
  test("starter keeps its three TODOs and the solution has none", async () => {
    const read = (file) => readFile(new URL(`../${file}`, import.meta.url), "utf8");
    const starterApp = await read("starter/app.js");
    const starterBrain = await read("starter/brain.js");
    assert.match(starterApp, /TODO 1: Make the agent speak/);
    assert.match(starterApp, /TODO 2: Handle the recognition result/);
    assert.match(starterBrain, /TODO 3: Add one new intent/);
    for (const file of ["solution/app.js", "solution/brain.js", "solution/index.html"]) {
      assert.doesNotMatch(await read(file), /TODO/, `${file} should have no TODO`);
    }
  });
});
