// End-to-end tests in Chromium with fake speech APIs. Run from bootcamp/day1-voice-loop:
//   node --test tests/e2e.test.mjs
// Needs Playwright with Chromium. If Playwright is missing, these tests are skipped.
//
// No microphone, speaker or internet is used: SpeechRecognition and
// speechSynthesis are replaced by fakes before the page loads, the clock is
// fixed, and Open-Meteo is answered by Playwright.

import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { execSync } from "node:child_process";

const KIT_ROOT = fileURLToPath(new URL("..", import.meta.url));
const FIXED_NOW = new Date("2026-11-29T15:05:00Z"); // 8:35 pm in India
const DEVANAGARI = /[ऀ-ॿ]/;

async function loadPlaywright() {
  try {
    return await import("playwright");
  } catch {
    // import() does not look in the global folder (npm install -g playwright), so try there too.
    try {
      const globalRoot = execSync("npm root -g", { encoding: "utf8" }).trim();
      return createRequire(path.join(globalRoot, "index.js"))("playwright");
    } catch {
      return null;
    }
  }
}

const playwright = await loadPlaywright();
const skip = playwright ? false : "Playwright not found. Install it: npm install -g playwright && npx playwright install chromium";

// A tiny static file server for the day1-voice-loop folder, like python -m http.server.
const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};

// contentTypes can be changed to copy a Windows PC whose registry says .js is text/plain.
function startServer(contentTypes = CONTENT_TYPES) {
  const server = http.createServer(async (request, response) => {
    const filePath = path.join(KIT_ROOT, decodeURIComponent(new URL(request.url, "http://localhost").pathname));
    if (!filePath.startsWith(KIT_ROOT)) {
      response.writeHead(403).end();
      return;
    }
    try {
      const body = await readFile(filePath);
      response.writeHead(200, { "Content-Type": contentTypes[path.extname(filePath)] ?? "application/octet-stream" });
      response.end(body);
    } catch {
      response.writeHead(404).end("Not found");
    }
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

// Runs inside the page before app.js. Replaces the browser speech APIs with
// fakes that record what would be spoken and let the test "say" things.
function installSpeechMocks({ withRecognition }) {
  const fire = (target, type, details = {}) => {
    const event = Object.assign(new Event(type), details);
    target[`on${type}`]?.call(target, event);
    target.dispatchEvent(event);
  };

  window.__spoken = [];
  window.__cancelCount = 0;
  window.__speechDelayMs = 30;
  window.__startedWith = [];

  const VOICES = [
    { name: "Test English (India)", lang: "en-IN", localService: true, default: true, voiceURI: "test-en-in" },
    { name: "Test Hindi (India)", lang: "hi-IN", localService: true, default: false, voiceURI: "test-hi-in" },
  ];

  class FakeUtterance extends EventTarget {
    constructor(text = "") {
      super();
      Object.assign(this, { text, lang: "", voice: null, rate: 1, pitch: 1, volume: 1 });
    }
  }

  class FakeSynthesis extends EventTarget {
    constructor() {
      super();
      this.queue = [];
      this.current = null;
      this.voicesReady = false;
      // Like Chrome: no voices at first, then a voiceschanged event.
      setTimeout(() => {
        this.voicesReady = true;
        fire(this, "voiceschanged");
      }, 50);
    }
    get speaking() { return this.current !== null; }
    get pending() { return this.queue.length > 0; }
    get paused() { return false; }
    getVoices() { return this.voicesReady ? VOICES : []; }
    speak(utterance) {
      window.__spoken.push({ text: utterance.text, lang: utterance.lang, voice: utterance.voice?.name ?? null });
      this.queue.push(utterance);
      if (!this.current) this.next();
    }
    next() {
      this.current = this.queue.shift() ?? null;
      if (!this.current) return;
      const utterance = this.current;
      fire(utterance, "start");
      utterance.timer = setTimeout(() => {
        this.current = null;
        fire(utterance, "end");
        this.next();
      }, window.__speechDelayMs);
    }
    cancel() {
      window.__cancelCount += 1;
      const { current, queue } = this;
      this.current = null;
      this.queue = [];
      if (current) {
        clearTimeout(current.timer);
        fire(current, "error", { error: "interrupted" });
      }
      for (const utterance of queue) fire(utterance, "error", { error: "canceled" });
    }
    pause() {}
    resume() {}
  }

  class FakeRecognition extends EventTarget {
    constructor() {
      super();
      Object.assign(this, { lang: "", continuous: false, interimResults: false, maxAlternatives: 1, running: false });
      window.__recognition = this;
    }
    start() {
      if (this.running) throw new DOMException("Recognition has already started.", "InvalidStateError");
      this.running = true;
      window.__startedWith.push(this.lang);
      fire(this, "start");
    }
    stop() {
      this.end();
    }
    abort() {
      if (!this.running) return;
      fire(this, "error", { error: "aborted" });
      this.end();
    }
    end() {
      if (!this.running) return;
      this.running = false;
      fire(this, "end");
    }
  }

  // The test "speaks" with __say(text) and makes errors with __fail(code).
  window.__say = (transcript, { isFinal = true, confidence = 0.92 } = {}) => {
    const recognition = window.__recognition;
    const result = Object.assign([{ transcript, confidence }], { isFinal });
    fire(recognition, "result", { resultIndex: 0, results: [result] });
    if (isFinal) recognition.end();
  };
  window.__fail = (code) => {
    fire(window.__recognition, "error", { error: code, message: "" });
    window.__recognition.end();
  };

  Object.defineProperty(window, "speechSynthesis", { value: new FakeSynthesis(), configurable: true });
  window.SpeechSynthesisUtterance = FakeUtterance;
  window.SpeechRecognition = withRecognition ? FakeRecognition : undefined;
  window.webkitSpeechRecognition = withRecognition ? FakeRecognition : undefined;
}

describe("Day 1 voice loop in Chromium (fake speech APIs)", { skip }, () => {
  let server;
  let browser;
  let baseUrl;

  before(async () => {
    server = await startServer();
    baseUrl = `http://127.0.0.1:${server.address().port}`;
    browser = await playwright.chromium.launch();
  });

  after(async () => {
    await browser?.close();
    server?.close();
  });

  async function openApp(t, folder, { withRecognition = true } = {}) {
    const context = await browser.newContext({ timezoneId: "Asia/Kolkata", locale: "en-IN" });
    t.after(() => context.close());
    const page = await context.newPage();
    const consoleErrors = [];
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    page.on("pageerror", (error) => consoleErrors.push(error.message));
    await page.addInitScript(installSpeechMocks, { withRecognition });
    await page.clock.setFixedTime(FIXED_NOW);
    await page.goto(`${baseUrl}/${folder}/index.html`);
    await page.waitForFunction(() => document.getElementById("boot-note").hidden);
    await page.waitForFunction(() => document.getElementById("voice-note").textContent.startsWith("Voice:"));
    return { page, consoleErrors };
  }

  const appState = (page) => page.evaluate(() => document.body.dataset.state);
  const spokenTexts = (page) => page.evaluate(() => window.__spoken.map((item) => item.text));
  const waitForState = (page, state) => page.waitForFunction((wanted) => document.body.dataset.state === wanted, state);

  async function waitForSpoken(page, pattern, timeout = 10000) {
    const handle = await page.waitForFunction(
      (source) => window.__spoken.find((item) => new RegExp(source).test(item.text)),
      pattern.source,
      { timeout },
    );
    return handle.jsonValue();
  }

  test("solution: loads cleanly, shows the Open-Meteo credit and stays silent before a click", async (t) => {
    const { page, consoleErrors } = await openApp(t, "solution");
    assert.equal(await appState(page), "idle");
    assert.equal(await page.textContent("#voice-note"), "Voice: Test English (India)");
    assert.deepEqual(await spokenTexts(page), []);
    const credit = page.getByRole("link", { name: "Weather data by Open-Meteo.com" });
    assert.equal(await credit.getAttribute("href"), "https://open-meteo.com/");
    assert.deepEqual(consoleErrors, []);
  });

  test("solution: mic, 'what time is it', spoken reply with the mocked time", async (t) => {
    const { page, consoleErrors } = await openApp(t, "solution");
    await page.click("#mic");
    assert.equal(await appState(page), "listening");
    assert.deepEqual(await page.evaluate(() => window.__startedWith), ["en-IN"]);

    await page.evaluate(() => window.__say("what ti", { isFinal: false }));
    assert.equal(await page.textContent("#heard"), "what ti");

    await page.evaluate(() => window.__say("what time is it"));
    const spoken = await waitForSpoken(page, /8:35/);
    assert.match(spoken.text, /^It is 8:35\s?pm\.$/i);
    assert.equal(spoken.lang, "en-IN");
    assert.equal(spoken.voice, "Test English (India)");

    await waitForState(page, "idle");
    const log = await page.locator("#log").innerText();
    assert.match(log, /what time is it/);
    assert.match(log, /Heard with 92% confidence/);
    assert.match(log, /It is 8:35/);
    assert.equal(await page.textContent("#heard"), "");
    assert.deepEqual(consoleErrors, []);
  });

  test("solution: Hindi switch, 'समय क्या है', Devanagari reply in a Hindi voice", async (t) => {
    const { page, consoleErrors } = await openApp(t, "solution");
    await page.getByText("Hindi", { exact: true }).click();
    assert.equal(await page.textContent("#voice-note"), "Voice: Test Hindi (India)");

    await page.click("#mic");
    assert.deepEqual(await page.evaluate(() => window.__startedWith), ["hi-IN"]);
    await page.evaluate(() => window.__say("समय क्या है"));

    const spoken = await waitForSpoken(page, /बजे/);
    assert.match(spoken.text, DEVANAGARI);
    assert.match(spoken.text, /8:35/);
    assert.equal(spoken.lang, "hi-IN");
    assert.equal(spoken.voice, "Test Hindi (India)");
    assert.deepEqual(consoleErrors, []);
  });

  test("solution: timer counts down, says 'Time is up', and can be cancelled", async (t) => {
    const { page, consoleErrors } = await openApp(t, "solution");
    await page.click("#mic");
    await page.evaluate(() => window.__say("set a timer for 2 seconds"));
    await waitForSpoken(page, /^Timer set for 2 seconds\.$/);
    assert.equal(await page.locator("#timer").isVisible(), true);

    await waitForSpoken(page, /^Time is up!/);
    await page.locator("#timer").waitFor({ state: "hidden" });
    assert.match(await page.locator("#log").innerText(), /Time is up! Your timer has finished\./);

    await page.getByRole("button", { name: "Set a timer for 10 seconds" }).click();
    await page.locator("#timer").waitFor({ state: "visible" });
    await page.click("#timer-cancel");
    assert.equal(await page.locator("#timer").isHidden(), true);
    assert.deepEqual(consoleErrors, []);
  });

  test("solution: long reply is split into pieces and 'Stop speaking' cancels it", async (t) => {
    const { page, consoleErrors } = await openApp(t, "solution");
    await page.evaluate(() => { window.__speechDelayMs = 10000; });
    assert.equal(await page.locator("#stop").isDisabled(), true);

    await page.click("#mic");
    await page.evaluate(() => window.__say("tell me about the school"));
    await waitForState(page, "speaking");
    const pieces = await spokenTexts(page);
    assert.equal(pieces.length, 2, "the school reply is spoken in two pieces");
    assert.ok(pieces.every((piece) => piece.length <= 180));
    assert.equal(await page.locator("#stop").isEnabled(), true);

    const cancelsBefore = await page.evaluate(() => window.__cancelCount);
    await page.click("#stop");
    assert.equal(await page.evaluate(() => window.__cancelCount), cancelsBefore + 1);
    assert.equal(await appState(page), "idle");
    assert.equal(await page.locator("#stop").isDisabled(), true);
    assert.deepEqual(consoleErrors, []);
  });

  test("solution: friendly messages for recognition errors", async (t) => {
    const { page, consoleErrors } = await openApp(t, "solution");
    const cases = [
      ["not-allowed", /microphone is blocked/],
      ["no-speech", /did not hear anything/],
      ["network", /needs the internet/],
      ["audio-capture", /No microphone was found/],
    ];
    for (const [code, message] of cases) {
      await page.click("#mic");
      await page.evaluate((errorCode) => window.__fail(errorCode), code);
      assert.match(await page.textContent("#status"), message, code);
      assert.equal(await page.locator("#status.error").count(), 1);
      assert.equal(await appState(page), "idle");
    }
    assert.deepEqual(consoleErrors, []);
  });

  test("solution: browser without speech recognition gets a clear message and can still type", async (t) => {
    const { page, consoleErrors } = await openApp(t, "solution", { withRecognition: false });
    assert.equal(await page.locator("#mic").isDisabled(), true);
    assert.match(await page.textContent("#problem"), /cannot listen.*Google Chrome/);

    await page.fill("#type-input", "what time is it");
    await page.press("#type-input", "Enter");
    const spoken = await waitForSpoken(page, /8:35/);
    assert.match(spoken.text, /^It is 8:35/);
    assert.deepEqual(consoleErrors, []);
  });

  test("solution: weather uses Open-Meteo geocoding, then the forecast", async (t) => {
    const { page, consoleErrors } = await openApp(t, "solution");
    const requested = [];
    const cors = { "Access-Control-Allow-Origin": "*" };
    await page.route("https://geocoding-api.open-meteo.com/**", (route) => {
      requested.push(route.request().url());
      return route.fulfill({ headers: cors, json: { results: [{ name: "Jabalpur", latitude: 23.16, longitude: 79.95, timezone: "Asia/Kolkata" }] } });
    });
    await page.route("https://api.open-meteo.com/**", (route) => {
      requested.push(route.request().url());
      return route.fulfill({ headers: cors, json: { current: { time: "2026-11-29T20:30", interval: 900, temperature_2m: 22.6, weather_code: 2 } } });
    });

    await page.getByRole("button", { name: "What is the weather in Jabalpur?" }).click();
    await waitForSpoken(page, /^It is 23 degrees Celsius in Jabalpur right now, partly cloudy\.$/);
    assert.equal(requested.length, 2);
    assert.match(requested[0], /^https:\/\/geocoding-api\.open-meteo\.com\/v1\/search\?name=Jabalpur/);
    assert.match(requested[1], /^https:\/\/api\.open-meteo\.com\/v1\/forecast\?.*current=temperature_2m,weather_code/);
    assert.deepEqual(consoleErrors, []);
  });

  test("starter: loads with zero console errors and shows a text reply after a simulated result", async (t) => {
    const { page, consoleErrors } = await openApp(t, "starter");
    assert.equal(await appState(page), "idle");

    await page.click("#mic");
    assert.equal(await appState(page), "listening");
    await page.evaluate(() => window.__say("what time is it"));
    const reply = page.locator("#log .msg-agent").first();
    await reply.waitFor();
    assert.match(await reply.innerText(), /It is 8:35/);
    await waitForState(page, "idle");

    await page.getByText("Hindi", { exact: true }).click();
    await page.getByRole("button", { name: "समय क्या है?" }).click();
    const hindiReply = page.locator("#log .msg-agent").nth(1);
    await hindiReply.waitFor();
    assert.match(await hindiReply.innerText(), DEVANAGARI);

    assert.deepEqual(consoleErrors, []);
  });

  test("starter and solution: .js sent as text/plain keeps the pink box, which points to F12", async (t) => {
    const plainServer = await startServer({ ...CONTENT_TYPES, ".js": "text/plain" });
    t.after(() => plainServer.close());
    const context = await browser.newContext();
    t.after(() => context.close());

    for (const folder of ["starter", "solution"]) {
      const page = await context.newPage();
      const mimeError = page.waitForEvent("console", { predicate: (message) => /MIME type/.test(message.text()) });
      await page.goto(`http://127.0.0.1:${plainServer.address().port}/${folder}/index.html`);
      // This is the Console message the README tells students to look for.
      assert.match((await mimeError).text(), /"text\/plain"/, folder);
      assert.equal(await page.locator("#boot-note").isVisible(), true, folder);
      assert.match(await page.textContent("#boot-note"), /already running, press F12 and read the Console/, folder);
      assert.equal(await page.textContent("#status"), "Starting…", folder);
    }
  });
});
