/**
 * Records the README demo (docs/demo.gif): a four-player dive on a starter
 * pack, seen from the host's screen, cut down to its key moments: a typed
 * question, a multiple-choice one, the finale and a revision sheet.
 *
 *   npm run dev          # in one terminal
 *   npm run demo         # in another
 *
 * Needs Chrome (CHROME_PATH) and ffmpeg.
 */
import { execFileSync } from "node:child_process";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { chromium, type Browser, type Page } from "playwright-core";
import { answerKey, pass, prompt, questionType, READY, signIn, submitTyped } from "./lib/play";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:4747";
const FRAMES = path.resolve(".e2e/demo-frames");
const OUT = path.resolve("docs/demo.gif");
const FPS = 10;
const SIZE = { width: 1040, height: 720 };
const QUESTIONS = 5;

const key = answerKey(["ml"], "en");
let frame = 0;

/** Screenshots the page at a steady rate for `ms`. */
async function film(page: Page, ms: number) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const next = Date.now() + 1000 / FPS;
    await page.screenshot({ path: path.join(FRAMES, `${String(frame++).padStart(4, "0")}.png`) });
    const wait = next - Date.now();
    if (wait > 0) await page.waitForTimeout(wait);
  }
}

async function join(browser: Browser, code: string | null, name: string, avatar: number, size = { width: 800, height: 600 }) {
  const context = await browser.newContext({ locale: "en-US", viewport: size });
  const page = await context.newPage();
  if (!code) await signIn(page, BASE, name);
  await page.goto(code ? `${BASE}/room/${code}` : `${BASE}/new`, { waitUntil: "networkidle" });
  await page.locator("#player-name").fill(name);
  await page.locator('[aria-labelledby="player-avatar"] button').nth(avatar).click();
  return page;
}

/** Answers the question on screen, right or wrong as asked. */
async function play(page: Page, right: boolean) {
  const known = key.get((await prompt(page).innerText()).trim());
  if (!known) throw new Error("the demo met a question it has no answer for");
  if ((await questionType(page)) === "open") {
    if (right) await submitTyped(page, known.answers[0].toLowerCase());
    else {
      await submitTyped(page, "gradient");
      await pass(page);
    }
    return;
  }
  const options = page.locator('[data-testid^="option-"]');
  const labels = (await options.allInnerTexts()).map((label) => label.replace(/^[A-D]\s*/, "").replace(/\s*×\d+$/, "").trim());
  const answer = labels.indexOf(known.answers[0]);
  await options.nth(right ? answer : (answer + 1) % labels.length).click();
}

/** Types like a person in a hurry: lower case, and two letters swapped when the word is long enough. */
function hurried(answer: string): string {
  const at = Math.floor(answer.length / 2);
  const swappable = answer.length >= 9 && /^\p{L}{2}$/u.test(answer.slice(at, at + 2)) && answer[at] !== answer[at + 1];
  return (swappable ? answer.slice(0, at) + answer[at + 1] + answer[at] + answer.slice(at + 2) : answer).toLowerCase();
}

/** The host answers a typed question on camera: a first try that falls short, then the answer with a typo. */
async function typeOnCamera(page: Page) {
  const known = key.get((await prompt(page).innerText()).trim());
  if (!known) throw new Error("the demo met a question it has no answer for");
  const target = known.answers[0];
  const input = page.locator('[data-testid="answer-input"]');
  if (target.length > 7) {
    await Promise.all([
      input.pressSequentially(target.slice(0, Math.ceil(target.length / 2)).toLowerCase(), { delay: 80 }),
      film(page, 1200),
    ]);
    await page.keyboard.press("Enter");
    await page.waitForSelector('[data-testid="answer-hint"]');
    await film(page, 1500);
  }
  const typed = hurried(target);
  await Promise.all([input.pressSequentially(typed, { delay: 80 }), film(page, 300 + typed.length * 80)]);
  await page.keyboard.press("Enter");
  await film(page, 1200);
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? "/usr/local/bin/google-chrome",
  args: ["--no-sandbox"],
});
try {
  await rm(FRAMES, { recursive: true, force: true });
  await mkdir(FRAMES, { recursive: true });

  const host = await join(browser, null, "Kxyorin", 6, SIZE);
  await host.locator('[aria-labelledby="question-count"] button', { hasText: String(QUESTIONS) }).first().click();
  await host.locator('[aria-labelledby="question-seconds"] button').first().click();
  await host.locator('[data-testid="source-starters"]').click();
  await host.evaluate(() => window.scrollTo(0, 0));
  await film(host, 700);
  await host.locator('[data-testid="starter-ml"]').click();
  await film(host, 1100);
  await host.locator('[data-testid="create-room"]').click();
  await host.waitForURL(/\/room\/[A-Z]{5}$/);
  const code = host.url().slice(-5);

  // Who gets each question right, so the water column spreads out.
  const guests = [
    { name: "Lina", avatar: 0, delay: 900, right: [true, true, false, true, true] },
    { name: "Mehdi", avatar: 2, delay: 1500, right: [false, true, true, false, true] },
    { name: "Sofia", avatar: 4, delay: 2100, right: [true, false, false, true, false] },
  ];
  const pages: Page[] = [];
  const filming = film(host, 2600);
  for (const guest of guests) {
    const page = await join(browser, code, guest.name, guest.avatar);
    await page.locator('button[type="submit"]').click();
    await page.waitForSelector('[data-testid="room-code"]');
    pages.push(page);
  }
  await filming;
  await film(host, 900);

  await host.locator("button", { hasText: "Start the dive" }).click();
  await film(host, 3900);

  let typedShown = false;
  let pickedShown = false;
  for (let q = 0; q < QUESTIONS; q++) {
    await Promise.all([host, ...pages].map((p) => p.waitForSelector(READY, { timeout: 20000 })));
    // One typed question and one multiple-choice question are shown; the others are played off camera.
    const typed = (await questionType(host)) === "open";
    const shown = typed ? !typedShown : !pickedShown;
    if (shown && typed) typedShown = true;
    if (shown && !typed) pickedShown = true;

    const others = (async () => {
      const started = Date.now();
      for (const [i, guest] of guests.entries()) {
        await pages[i].waitForTimeout(Math.max(0, (shown ? guest.delay : 200) - (Date.now() - started)));
        // On camera the slowest guest waits for the host, so the host's answer is seen locking in.
        if (shown && typed && i === guests.length - 1) await host.waitForSelector('[data-testid="answer-input"][disabled]');
        await play(pages[i], guest.right[q]);
      }
    })();
    if (shown && typed) {
      await film(host, 1500);
      await typeOnCamera(host);
    } else {
      if (shown) await film(host, 3000);
      else await host.waitForTimeout(700);
      await play(host, q !== 3);
    }
    await others;
    await host.waitForSelector('[data-testid="outcome"]');
    if (shown) await film(host, typed ? 4000 : 3200);
    await host.waitForSelector('[data-testid="outcome"]', { state: "detached", timeout: 20000 });
  }

  await host.waitForSelector('[data-testid="finale-title"]');
  await film(host, 3000);

  // The revision sheet of someone who has mistakes to go over.
  const learner = pages[1];
  await learner.setViewportSize(SIZE);
  await learner.getByRole("link", { name: "My revision sheet" }).click();
  await learner.waitForSelector("article");
  await film(learner, 1500);
  const scrolling = learner.evaluate(async () => {
    const distance = Math.min(520, document.documentElement.scrollHeight - window.innerHeight);
    for (let i = 1; i <= 40; i++) {
      window.scrollTo(0, (distance * i) / 40);
      await new Promise((resolve) => setTimeout(resolve, 55));
    }
  });
  await film(learner, 2400);
  await scrolling;
  await film(learner, 1400);
} finally {
  await browser.close();
}

const palette = path.join(FRAMES, "palette.png");
const input = ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", path.join(FRAMES, "%04d.png")];
execFileSync("ffmpeg", [...input, "-vf", "palettegen=max_colors=128:stats_mode=diff", palette]);
execFileSync("ffmpeg", [...input, "-i", palette, "-lavfi", "paletteuse=dither=none:diff_mode=rectangle", OUT]);
console.log(`${frame} frames -> ${OUT}`);
