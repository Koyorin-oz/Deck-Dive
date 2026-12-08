/**
 * Records the README demo (docs/demo.gif): a four-player dive on the sample
 * deck, seen from the host's screen, cut down to its key moments.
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
import { sampleQuestions } from "../src/lib/questions/sample";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:4747";
const FRAMES = path.resolve(".e2e/demo-frames");
const OUT = path.resolve("docs/demo.gif");
const FPS = 10;
const SIZE = { width: 1040, height: 720 };
const QUESTIONS = 5;

const key = new Map(sampleQuestions("en").map((q) => [q.prompt, q.options[q.answer]]));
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
  await page.goto(code ? `${BASE}/room/${code}` : `${BASE}/new`, { waitUntil: "networkidle" });
  await page.locator("#player-name").fill(name);
  await page.locator('[aria-labelledby="player-avatar"] button').nth(avatar).click();
  return page;
}

async function pick(page: Page, right: boolean) {
  const text = (await page.locator("h1").first().innerText()).trim();
  const options = page.locator('[data-testid^="option-"]');
  const labels = (await options.allInnerTexts()).map((label) => label.replace(/^[A-D]\s*/, "").trim());
  const answer = labels.indexOf(key.get(text) ?? "");
  await options.nth(right ? answer : (answer + 1) % labels.length).click();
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
  await host.getByRole("button", { name: "Try the sample deck" }).click();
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

  for (let q = 0; q < QUESTIONS; q++) {
    await Promise.all([host, ...pages].map((p) => p.waitForSelector('[data-testid="option-0"]:not([disabled])', { timeout: 20000 })));
    // Only the first two questions are shown; the others are played off camera.
    const shown = q < 2;
    const play = (async () => {
      const started = Date.now();
      for (const [i, guest] of guests.entries()) {
        await pages[i].waitForTimeout(Math.max(0, (shown ? guest.delay : 200) - (Date.now() - started)));
        await pick(pages[i], guest.right[q]);
      }
      await host.waitForTimeout(shown ? 700 : 100);
      await pick(host, q !== 3);
    })();
    if (shown) await film(host, 3000);
    await play;
    await host.waitForSelector('[data-testid="outcome"]');
    if (shown) await film(host, q === 0 ? 4200 : 3200);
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
