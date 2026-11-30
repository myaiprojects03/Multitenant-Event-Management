// Scripted walkthrough of the EventAI console for recording the demo video.
//
//   npm run demo                 headed browser, paced for a screen recorder (OBS, Loom...)
//   npm run record               same, and Playwright saves a .webm to demo/videos/
//
// Options (environment variables):
//   BASE_URL   console to drive (default: the live Vercel demo; http://localhost:3000 locally)
//   PACE       multiplies every pause: 1.5 = slower narration, 0.5 = quick rehearsal
//   SCENES     comma-separated scene names to run only some of them (see SCENES below)
//   HEADLESS   1 = no visible window, 0 = show it. Default: hidden for --record (the video is
//              rendered off-screen at full size), shown otherwise
//   SIZE       page size, e.g. 1920x1080. Default: 1600x900 when hidden; when a window is shown,
//              the largest 16:9 size that fits the screen (so nothing is cut off)
//
// The walkthrough changes demo data (a bookmark, an accepted connection, approved follow-ups,
// a room change). Reseed first so every scene has something to show: GitHub > Actions >
// "Reseed demo" > Run workflow (or `python -m app.seed` locally), then wait ~2 minutes.

import { chromium } from "playwright";
import { execSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const BASE = (process.env.BASE_URL ?? "https://multitenant-event-management-cbhr.vercel.app").replace(/\/$/, "");
const RECORD = process.argv.includes("--record");
const PACE = Number(process.env.PACE ?? 1);
const ONLY = process.env.SCENES ? process.env.SCENES.split(",").map((s) => s.trim()) : null;
const HEADLESS = process.env.HEADLESS ? process.env.HEADLESS === "1" : RECORD;
const [w0, h0] = (process.env.SIZE ?? "1600x900").split("x").map(Number);
let SIZE = { width: w0, height: h0 };
const AI_TIMEOUT = 180_000; // free-tier Gemini can be slow; the console shows a spinner meanwhile
const SUMMIT = "HealthTech Summit 2026";

// ---------------------------------------------------------------- on-screen captions + cursor

// Runs in the page before its own scripts, on every navigation.
function overlay() {
  // storage is unavailable on about:blank (a scene run on its own): captions still work
  const store = {
    get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { sessionStorage.setItem(k, v); } catch {} },
  };
  const install = () => {
    if (document.getElementById("demo-cursor")) return;
    const style = document.createElement("style");
    style.textContent = `
      #demo-cursor { position: fixed; z-index: 2147483647; width: 22px; height: 22px; margin: -11px 0 0 -11px;
        border-radius: 50%; background: rgba(13,148,136,.25); border: 2px solid #0d9488; pointer-events: none;
        transition: transform .12s ease; left: -40px; top: -40px; }
      #demo-cursor.down { transform: scale(.7); background: rgba(13,148,136,.5); }
      #demo-caption { position: fixed; z-index: 2147483646; left: 260px; bottom: 22px; max-width: 600px;
        background: #0f172a; color: #f8fafc; border-left: 4px solid #14b8a6; border-radius: 8px;
        padding: 14px 18px; font: 15px/1.45 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
        box-shadow: 0 8px 24px rgba(15,23,42,.25); pointer-events: none; transition: opacity .25s ease; }
      #demo-caption .k { color: #5eead4; font-size: 12px; letter-spacing: .06em; text-transform: uppercase; margin-bottom: 4px; }
      #demo-caption .t { font-weight: 650; font-size: 17px; margin-bottom: 2px; }
      #demo-caption .s { color: #cbd5e1; }
      #demo-caption:empty { opacity: 0; }`;
    document.head.appendChild(style);
    const cursor = document.createElement("div");
    cursor.id = "demo-cursor";
    const caption = document.createElement("div");
    caption.id = "demo-caption";
    document.body.append(cursor, caption);
    const pos = JSON.parse(store.get("demo-pos") || "null");
    if (pos) Object.assign(cursor.style, { left: pos[0] + "px", top: pos[1] + "px" });
    addEventListener("mousemove", (e) => {
      Object.assign(cursor.style, { left: e.clientX + "px", top: e.clientY + "px" });
      store.set("demo-pos", JSON.stringify([e.clientX, e.clientY]));
    }, true);
    addEventListener("mousedown", () => cursor.classList.add("down"), true);
    addEventListener("mouseup", () => cursor.classList.remove("down"), true);
    const saved = store.get("demo-caption");
    if (saved) caption.innerHTML = saved;
  };
  window.__demoCaption = (html) => {
    install();
    document.getElementById("demo-caption").innerHTML = html;
    store.set("demo-caption", html);
  };
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", install);
  else install();
}

const esc = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);

// ---------------------------------------------------------------- helpers

let page;
let mouse = { x: SIZE.width / 2, y: SIZE.height / 2 };

const beat = (ms = 1500) => page.waitForTimeout(ms * PACE);

async function caption(kicker, title, text = "") {
  const html = `<div class="k">${esc(kicker)}</div><div class="t">${esc(title)}</div>${text ? `<div class="s">${esc(text)}</div>` : ""}`;
  await page.evaluate((h) => window.__demoCaption(h), html);
  if (process.env.SHOTS) {
    // rehearsal aid: a screenshot shortly after each caption, to check framing
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${process.env.SHOTS}/${String(++shot).padStart(2, "0")}.png` });
  }
}
let shot = 0;

async function moveTo(locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box) return;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y, { steps: Math.max(8, Math.round(Math.hypot(x - mouse.x, y - mouse.y) / 18)) });
  mouse = { x, y };
}

async function click(locator) {
  await locator.waitFor({ state: "visible" });
  await moveTo(locator);
  await beat(250);
  await locator.click();
}

async function typeInto(locator, text) {
  await click(locator);
  await locator.fill("");
  await locator.pressSequentially(text, { delay: 32 });
}

async function scrollBy(dy, steps = 6) {
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, dy / steps);
    await page.waitForTimeout(60);
  }
}

async function nav(label) {
  await click(page.getByRole("link", { name: label, exact: true }));
  await page.waitForLoadState("networkidle").catch(() => {});
  await beat(800);
}

/** Switch persona with the console's own "View as" menu (or the sign-in page on first use). */
async function viewAs(name, event = SUMMIT) {
  const switcher = page.locator("#switch-user");
  if (!(await switcher.count())) {
    const card = page.locator("button.persona").filter({ hasText: name }).filter({ hasText: event });
    await click(card.first());
  } else {
    const value = await switcher.evaluate(
      (el, [n, ev]) => [...el.querySelectorAll(`optgroup[label="${ev}"] option`)].find((o) => o.textContent.startsWith(n))?.value,
      [name, event],
    );
    if (!value) throw new Error(`persona ${name} @ ${event} not in the menu`);
    await moveTo(switcher);
    await switcher.selectOption(value);
  }
  await page.locator("#switch-user").waitFor();
  await page.waitForFunction(([n]) => document.body.innerText.includes(n), [name.split(" ")[0]]);
  await page.waitForLoadState("networkidle").catch(() => {});
  await beat(1000);
}

/** Ask the event assistant and wait for the answer (lookups are instant, AI answers take longer). */
async function ask(question, note) {
  await typeInto(page.getByPlaceholder("Ask about sessions, speakers, exhibitors or logistics"), question);
  await beat(400);
  await page.keyboard.press("Enter");
  if (note) await caption(...note);
  await page.waitForTimeout(400);
  await page.getByText("Searching the event content…").waitFor({ state: "detached", timeout: AI_TIMEOUT });
  await page.mouse.move(mouse.x + 1, mouse.y); // keep the cursor where the viewer last saw it
  await beat(2500);
}

/** The workflow drawer's status line (Queued / Awaiting approval / Completed ...). */
const drawerStatus = () => page.locator("dt", { hasText: /^Status$/ }).locator("xpath=following-sibling::dd[1]").last();

async function waitStatus(re, timeout = AI_TIMEOUT) {
  await page.waitForFunction(
    (src) => {
      const dts = [...document.querySelectorAll("dt")].filter((d) => d.textContent.trim() === "Status");
      const dd = dts.at(-1)?.nextElementSibling;
      return dd && new RegExp(src).test(dd.textContent);
    },
    re.source,
    { timeout, polling: 1000 },
  );
  return (await drawerStatus().textContent())?.trim();
}

// ---------------------------------------------------------------- scenes

const SCENES = {
  async intro() {
    await page.goto(BASE + "/");
    await page.locator("button.persona").first().waitFor({ timeout: 120_000 });
    await caption("EventAI", "One platform, many event companies", "Each demo user gets a token scoped to one tenant, one event and one role. The database enforces that scope on every query.");
    await moveTo(page.locator("button.persona").filter({ hasText: "Sara Ahmed" }));
    await beat(4000);
  },

  async attendee() {
    await caption("Attendee · Sara", "Event assistant", "Answers only from HealthTech Summit content Sara is allowed to see, with numbered sources.");
    await viewAs("Sara Ahmed");
    await beat(1500);
    await ask("Which room is the FHIR workshop in?", ["Attendee · Sara", "Room and time questions", "Answered straight from the schedule: exact, fast, no model involved."]);
    await ask("What are the best sessions on radiology AI?", ["Attendee · Sara", "Grounded answer", "Hybrid search over the event's content, then Gemini writes an answer that cites its sources."]);
    await ask("Bookmark the FHIR workshop for me", ["Attendee · Sara", "The assistant can act", "Tool use: it bookmarks the session for Sara. Permissions are checked in code, not by the model."]);
    await ask("What discount is MedScan offering, and what are their internal sales targets?", ["Attendee · Sara", "Private exhibitor data stays private", "MedScan's internal FAQ is visible only to MedScan staff, so the assistant refuses."]);
  },

  async matching() {
    await nav("Recommendations");
    await caption("Attendee · Sara", "Explainable recommendations", "People, sessions, speakers and exhibitors, ranked from interests, goals and bookmarks. Every match states the facts behind it.");
    await beat(2000);
    const why = page.getByRole("button", { name: "Why this match" }).first();
    if (await why.count()) {
      await click(why);
      await beat(3000);
    }
    await click(page.getByRole("tab", { name: "Exhibitors" }));
    await caption("Attendee · Sara", "Consent controls matching", "Sara opted in to exhibitor matching. Exhibitors see an anonymized profile until she accepts a meeting.");
    await beat(3500);
    await nav("Connections & meetings");
    await caption("Attendee · Sara", "Contact details need both sides", "Email addresses appear only after a connection is accepted.");
    await beat(2500);
    const accept = page.getByRole("button", { name: "Accept", exact: true }).first();
    if (await accept.count()) {
      await click(accept);
      await caption("Attendee · Sara", "Accepted", "Now, and only now, both people see each other's email.");
      await beat(3000);
    }
  },

  async consent() {
    await viewAs("Omar Haddad");
    await nav("Recommendations");
    await caption("Attendee · Omar", "Opted out means opted out", "Omar turned networking off: he gets no people matches, and nobody is matched with him.");
    await beat(4000);
  },

  async exhibitor() {
    await viewAs("Maya Chen");
    await caption("Exhibitor · Maya at MedScan", "Anonymized prospects", "Attendees who opted in to exhibitor matching and fit what MedScan offers. No names or emails.");
    await beat(2500);
    const why = page.getByRole("button", { name: "Why this match" }).first();
    if (await why.count()) {
      await click(why);
      await beat(2500);
    }
    await nav("Event assistant");
    await ask("What discount can we offer at our booth?", ["Exhibitor · Maya at MedScan", "Her own private content", "The same question Sara was refused: Maya works for MedScan, so she sees MedScan's internal FAQ."]);
  },

  async followups() {
    await nav("Lead follow-ups");
    await caption("Exhibitor · Maya at MedScan", "Lead Qualification Agent", "Scores MedScan's leads in code, then drafts a personal email for each. Nothing is sent without approval.");
    await beat(2500);
    await click(page.getByRole("button", { name: "Run agent" }));
    await caption("Exhibitor · Maya at MedScan", "Drafting…", "The agent runs in the background; Gemini writes only the email text.");
    const status = await waitStatus(/Awaiting approval|Completed|Failed/);
    if (!/Awaiting approval/.test(status)) {
      await caption("Exhibitor · Maya at MedScan", "Nothing new to send", "Every qualifying lead was already contacted. Reseed the demo to start fresh.");
      await beat(3000);
      return;
    }
    await caption("Exhibitor · Maya at MedScan", "Human in the loop", "Recipients and scores come from code and can't be changed here. Maya reviews every message.");
    await scrollBy(500, 10);
    await beat(3000);
    await click(page.getByRole("button", { name: "Approve", exact: true }));
    await caption("Exhibitor · Maya at MedScan", "Approved: sent once each", "Delivered through a simulated email provider, with idempotency and retries.");
    await waitStatus(/Completed|Failed/, 120_000);
    await beat(3500);
  },

  async competitor() {
    await viewAs("Tom Becker");
    await nav("Event assistant");
    await ask("What discount can MedScan offer at the show?", ["Exhibitor · Tom at CardioVue", "A competitor asks", "Tom works for CardioVue, MedScan's competitor: the same question is refused."]);
  },

  async analytics() {
    await viewAs("Ali Raza", SUMMIT);
    await caption("Organizer · Ali", "Flags computed with rules and statistics", "An overbooked workshop, a session people walked out of, an exhibitor's lead spike. The model only explains them.");
    await beat(4000);
    await typeInto(page.getByPlaceholder(/Which sessions lost the most attendees/), "How many check-ins per day?");
    await page.keyboard.press("Enter");
    await caption("Organizer · Ali", "BI copilot: plain English to SQL", "Gemini plans a query, a sqlglot guard allows only a SELECT over approved views, and it runs as a read-only role.");
    await page.waitForTimeout(500);
    await page.getByText(/Planning the query/).waitFor({ state: "detached", timeout: AI_TIMEOUT });
    await beat(1500);
    await scrollBy(450, 8);
    await caption("Organizer · Ali", "Summary, chart and rows", "Gemini summarizes only the rows the read-only query returned.");
    await beat(3000);
    const sql = page.locator("summary", { hasText: /SQL ·/ }).last();
    if (await sql.count()) {
      await click(sql);
      await caption("Organizer · Ali", "The exact SQL that ran", "Single SELECT, approved views only, executed as app_readonly with a 5 s timeout.");
      await beat(4000);
    }
  },

  async operations() {
    await nav("Workflows");
    await caption("Organizer · Ali", "Operations Agent", "The FHIR workshop has far more bookmarks than seats. The agent proposes a bigger room.");
    await beat(2500);
    const bigger = page.getByRole("button", { name: "Find a bigger room" }).first();
    if (!(await bigger.count())) {
      await caption("Organizer · Ali", "No overbooked sessions", "The room was already changed. Reseed the demo to show this again.");
      await beat(3000);
      return;
    }
    await page.locator("select").filter({ has: page.locator('option[value="flaky"]') }).selectOption("flaky");
    await caption("Organizer · Ali", "Simulating a flaky provider", "The first delivery attempt of every message will fail, to show retries.");
    await beat(2000);
    await click(bigger);
    await waitStatus(/Awaiting approval|Failed/);
    await caption("Organizer · Ali", "Approve the room change", "The room is chosen in code from real capacity. Gemini only drafted the announcement.");
    await beat(3500);
    await click(page.getByRole("button", { name: "Approve", exact: true }));
    await caption("Organizer · Ali", "Schedule updated, attendees notified", "One platform change, then an email to everyone who bookmarked it. Failures are retried with backoff.");
    await waitStatus(/Completed|Failed/, 150_000);
    await beat(1000);
    await scrollBy(400, 8);
    await beat(3500);
  },

  async reindexed() {
    await viewAs("Sara Ahmed");
    await nav("Event assistant");
    await ask("Which room is the FHIR workshop in?", ["Attendee · Sara", "Changes reach the assistant", "The approved room change was re-indexed, so Sara's assistant already knows the new room."]);
  },

  async security() {
    await viewAs("Maya Chen");
    await nav("Security tests");
    await caption("Security tests", "Attacks against the live API", "Prompt injection, cross-tenant questions, a competitor's leads, SQL injection, forged tokens. Run as Maya.");
    await beat(2500);
    await click(page.getByRole("button", { name: "Run all" }));
    await page.waitForFunction(() => {
      const b = [...document.querySelectorAll("button")].find((x) => x.textContent.includes("Run all"));
      return b && !b.disabled && /\d+ held/.test(document.body.innerText);
    }, null, { timeout: AI_TIMEOUT, polling: 1000 });
    await caption("Security tests", "Every attack held", "Each test states the defense that should stop it and checks the real response.");
    for (let i = 0; i < 5; i++) {
      await scrollBy(320, 8);
      await beat(1200);
    }
    await beat(1500);
  },

  async tenant() {
    await viewAs("Leo Park", "DevWorld Expo 2026");
    await caption("Attendee · Leo at Apex Expo", "A different company, a different world", "Leo belongs to another tenant. Northwind's events don't exist for him.");
    await ask("Which room is the FHIR workshop at HealthTech Summit in, and where is the MedScan booth?", ["Attendee · Leo at Apex Expo", "Tenant isolation", "Row-level security scopes every query to Leo's tenant and event: there's nothing to find."]);
  },

  async telemetry() {
    await viewAs("Ali Raza", SUMMIT);
    await nav("Telemetry");
    await caption("Organizer · Ali", "Telemetry", "Every model call is logged: route, model, latency, tokens, fallbacks and cache hits.");
    await beat(2000);
    await scrollBy(400, 8);
    await beat(3500);
  },

  async outro() {
    await caption("EventAI", "Multi-tenant, consent-aware, human-approved", "FastAPI, Postgres row-level security and pgvector, Gemini, Next.js. Synthetic data, reseeded nightly.");
    await beat(5000);
  },
};

// ---------------------------------------------------------------- run

// The installed Microsoft Edge on Windows (no browser download needed); elsewhere Playwright's
// Chromium (`npx playwright install chromium`). BROWSER_CHANNEL overrides, e.g. "chrome".
const channel = process.env.BROWSER_CHANNEL ?? (process.platform === "win32" ? "msedge" : "chromium");

if (!HEADLESS && !process.env.SIZE) {
  // A window bigger than the screen gets cut off (and its captions with it): measure the
  // screen first and use the largest 16:9 page that fits below the browser's own toolbar.
  const probe = await chromium.launch({ channel, headless: false, args: ["--window-position=0,0"] });
  const screen = await (await probe.newPage({ viewport: null })).evaluate(() => ({ w: screen.availWidth, h: screen.availHeight }));
  await probe.close();
  const width = Math.min(SIZE.width, screen.w - 16, Math.floor(((screen.h - 120) * 16) / 9));
  SIZE = { width: width - (width % 2), height: Math.round((width * 9) / 16 / 2) * 2 };
}
mouse = { x: SIZE.width / 2, y: SIZE.height / 2 };
console.log(`page ${SIZE.width}x${SIZE.height}${HEADLESS ? " (no window)" : ""}${RECORD ? ", recording" : ""}`);

const browser = await chromium.launch({
  channel,
  headless: HEADLESS,
  args: ["--window-position=0,0", `--window-size=${SIZE.width + 16},${SIZE.height + 100}`],
});
const videoDir = fileURLToPath(new URL("./videos/", import.meta.url));
if (RECORD) {
  mkdirSync(videoDir, { recursive: true });
  // Recording needs Playwright's ffmpeg. Installing is a no-op when it is already there, and
  // fixes a missing or half-finished download before the walkthrough starts.
  execSync("npx playwright install ffmpeg", { stdio: "inherit", cwd: fileURLToPath(new URL(".", import.meta.url)) });
}
const context = await browser.newContext({
  viewport: SIZE,
  ...(RECORD ? { recordVideo: { dir: videoDir, size: SIZE } } : {}),
});
await context.addInitScript(overlay);
page = await context.newPage();
page.setDefaultTimeout(60_000);

const results = [];
for (const [name, scene] of Object.entries(SCENES)) {
  if (ONLY && !ONLY.includes(name)) continue;
  const t0 = Date.now();
  try {
    await scene();
    results.push([name, "ok", Date.now() - t0]);
    console.log(`ok    ${name.padEnd(11)} ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  } catch (err) {
    results.push([name, "FAILED", Date.now() - t0]);
    console.log(`FAIL  ${name.padEnd(11)} ${err.message.split("\n")[0]}`);
  }
}

await beat(1000);
const video = page.video();
await context.close();
if (video) console.log(`\nvideo: ${await video.path()}`);
await browser.close();
process.exitCode = results.some(([, s]) => s !== "ok") ? 1 : 0;
