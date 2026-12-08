/**
 * Plays whole dives in real browsers against a running dev server:
 *
 *   npm run dev          # in one terminal
 *   npm run e2e          # in another
 *
 * 1. A five-player dive on the sample deck, through to every player's revision
 *    sheet and a rematch.
 * 2. A solo dive on two generated .pptx files, parsed in the browser.
 *
 * With SHOTS=1 it also refreshes the README screenshots in docs/preview.
 * Needs Chrome: set CHROME_PATH if it is not at the default location.
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright-core";
import PptxGenJS from "pptxgenjs";
import { sampleQuestions } from "../src/lib/questions/sample";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:4747";
const LANG = process.env.E2E_LANG === "fr" ? "fr" : "en";
const SHOTS = process.env.SHOTS === "1";
const SHOT_DIR = path.resolve("docs/preview");
const WORK_DIR = path.resolve(".e2e");

const L = {
  fr: { sample: "Essayer le deck d'exemple", submit: "Générer les questions", review: "Ma fiche de révision", practice: "Rejouer mes erreurs", rematch: "Replonger", joinNext: "Rejoindre la nouvelle plongée", all: /^Tout/ },
  en: { sample: "Try the sample deck", submit: "Generate the questions", review: "My revision sheet", practice: "Replay my mistakes", rematch: "Dive again", joinNext: "Join the new dive", all: /^All/ },
}[LANG];

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`E2E check failed: ${message}`);
  console.log(`  ok  ${message}`);
}

async function shot(page: Page, name: string, fullPage = false) {
  if (!SHOTS) return;
  await page.screenshot({ path: path.join(SHOT_DIR, `${name}.png`), fullPage });
  console.log(`  shot ${name}.png`);
}

interface Diver {
  name: string;
  avatarIndex: number;
  /** Chance of knowing the answer. */
  skill: number;
  thinkMs: number;
  mobile?: boolean;
  context?: BrowserContext;
  page?: Page;
}

async function open(browser: Browser, diver: Diver): Promise<Page> {
  diver.context = await browser.newContext({
    locale: LANG === "fr" ? "fr-FR" : "en-US",
    viewport: diver.mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    deviceScaleFactor: 2,
    isMobile: diver.mobile ?? false,
    hasTouch: diver.mobile ?? false,
  });
  diver.page = await diver.context.newPage();
  diver.page.on("pageerror", (error) => {
    throw new Error(`[${diver.name}] page error: ${error.message}`);
  });
  diver.page.on("console", (message) => {
    if (message.type() === "error") console.log(`  [${diver.name}] console error: ${message.text()}`);
  });
  return diver.page;
}

async function fillProfile(page: Page, diver: Diver) {
  await page.locator("#player-name").fill(diver.name);
  await page.locator('[aria-labelledby="player-avatar"] button').nth(diver.avatarIndex).click();
}

const prompt = (page: Page) => page.locator("h1").first();

/** Answers the question on screen; returns whether the pick was the right one. */
async function answer(page: Page, diver: Diver, key: Map<string, string>, random: () => number) {
  const text = (await prompt(page).innerText()).trim();
  const options = page.locator('[data-testid^="option-"]');
  const labels = (await options.allInnerTexts()).map((label) => label.replace(/^[A-D]\s*/, "").trim());
  const right = key.has(text) ? labels.indexOf(key.get(text)!) : -1;
  let pick = Math.floor(random() * labels.length);
  if (right >= 0) {
    if (random() < diver.skill) pick = right;
    else pick = (right + 1 + Math.floor(random() * (labels.length - 1))) % labels.length;
  }
  await options.nth(pick).click();
  return pick === right;
}

function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a * 1664525 + 1013904223) % 4294967296;
    return a / 4294967296;
  };
}

async function multiplayerDive(browser: Browser) {
  console.log("\n== Five divers, sample deck ==");
  const random = seeded(7);
  const key = new Map(sampleQuestions(LANG).map((q) => [q.prompt, q.options[q.answer]]));
  const QUESTIONS = 10;

  const divers: Diver[] = [
    { name: "Kxyorin", avatarIndex: 6, skill: 0.92, thinkMs: 900 },
    { name: "Lina", avatarIndex: 0, skill: 0.75, thinkMs: 1500, mobile: true },
    { name: "Mehdi", avatarIndex: 2, skill: 0.6, thinkMs: 2300 },
    { name: "Sofia", avatarIndex: 4, skill: 0.45, thinkMs: 1200 },
    { name: "Yanis", avatarIndex: 1, skill: 0.25, thinkMs: 3000 },
  ];
  const [host, ...guests] = divers;

  const hostPage = await open(browser, host);
  await hostPage.goto(BASE);
  await hostPage.waitForSelector("text=DeckDive");
  await hostPage.waitForTimeout(600);
  await shot(hostPage, "01-home");

  await hostPage.goto(`${BASE}/new`, { waitUntil: "networkidle" });
  await fillProfile(hostPage, host);
  await hostPage.locator('[aria-labelledby="question-count"] button', { hasText: String(QUESTIONS) }).click();
  await hostPage.locator('[aria-labelledby="question-seconds"] button').first().click();
  await hostPage.getByRole("button", { name: L.sample }).click();
  await hostPage.waitForURL(/\/room\/[A-Z]{5}$/);
  const code = (await hostPage.locator('[data-testid="room-code"]').innerText()).trim();
  check(/^[A-Z]{5}$/.test(code), `room created with code ${code}`);

  for (const guest of guests) {
    const page = await open(browser, guest);
    await page.goto(`${BASE}/room/${code}`, { waitUntil: "networkidle" });
    await fillProfile(page, guest);
    await page.locator('button[type="submit"]').click();
    await page.waitForSelector('[data-testid="room-code"]');
  }
  await hostPage.waitForFunction((n) => document.querySelectorAll("section ul.grid > li").length === n, divers.length);
  check(true, `${divers.length} divers in the lobby`);
  await hostPage.waitForTimeout(500);
  await shot(hostPage, "03-lobby");

  // A latecomer cannot take a seat once the dive has left.
  await hostPage.locator("button", { hasText: /Lancer la plongée|Start the dive/ }).click();
  const late = await browser.newContext();
  const latePage = await late.newPage();

  const tally = new Map(divers.map((d) => [d.name, 0]));
  const SHOT_AT = 6;
  for (let q = 0; q < QUESTIONS; q++) {
    await Promise.all(divers.map((d) => d.page!.waitForSelector('[data-testid="option-0"]:not([disabled])', { timeout: 20000 })));
    if (q === 0) {
      await latePage.goto(`${BASE}/room/${code}`);
      await latePage.waitForSelector("h1");
      check((await latePage.locator("#player-name").count()) === 0, "a latecomer is not offered a seat");
      await late.close();
    }
    const order = [...divers].sort((a, b) => a.thinkMs - b.thinkMs);
    // For the screenshots, the host and the phone are still thinking while the others have answered.
    if (q === SHOT_AT) order.sort((a, b) => Number(a === host || a.mobile === true) - Number(b === host || b.mobile === true));
    const started = Date.now();
    for (const [i, diver] of order.entries()) {
      const wait = diver.thinkMs - (Date.now() - started);
      if (wait > 0) await diver.page!.waitForTimeout(wait);
      if (q === SHOT_AT && i === order.length - 2) {
        await hostPage.waitForTimeout(1200);
        await shot(hostPage, "04-question");
        await shot(guests[0].page!, "08-mobile-question");
      }
      if (await answer(diver.page!, diver, key, random)) tally.set(diver.name, tally.get(diver.name)! + 1);
    }
    await Promise.all(divers.map((d) => d.page!.waitForSelector('[data-testid="outcome"]', { timeout: 20000 })));
    if (q === 0) {
      const leaked = await hostPage.locator('[data-testid^="option-"][data-correct]').count();
      check(leaked > 0, "the answer is shown once the question is closed");
    }
    if (q === SHOT_AT) {
      await hostPage.waitForTimeout(1300);
      await shot(hostPage, "05-reveal");
      await shot(guests[0].page!, "09-mobile-reveal");
    }
    await Promise.all(divers.map((d) => d.page!.waitForSelector('[data-testid="outcome"]', { state: "detached", timeout: 20000 })));
  }

  await Promise.all(divers.map((d) => d.page!.waitForSelector('[data-testid="finale-title"]', { timeout: 20000 })));
  check(true, "every diver reached the finale");
  console.log("  correct answers:", Object.fromEntries(tally));
  await hostPage.waitForTimeout(900);
  await shot(hostPage, "06-finale");

  for (const diver of divers) {
    const page = diver.page!;
    await page.getByRole("link", { name: L.review }).click();
    await page.waitForURL(/\/review$/);
    await page.getByRole("tab", { name: L.all }).click();
    await page.waitForFunction((n) => document.querySelectorAll("article").length === n, QUESTIONS);
    const cards = await page.locator("article").count();
    const right = await page.locator('article[data-correct="true"]').count();
    check(cards === QUESTIONS && right === tally.get(diver.name), `${diver.name}'s sheet: ${right}/${cards} right`);
  }

  const learner = guests[1];
  await learner.page!.getByRole("tab").first().click();
  await learner.page!.waitForTimeout(400);
  await shot(learner.page!, "07-revision-sheet", true);
  await shot(guests[0].page!, "10-mobile-revision");
  await learner.page!.getByRole("button", { name: L.practice }).click();
  await learner.page!.locator('[role="dialog"] ul button').first().click();
  await learner.page!.waitForTimeout(400);
  await shot(learner.page!, "11-practice");
  await learner.page!.keyboard.press("Escape");

  // The personal link opens the sheet on a device that never played.
  const token = await learner.page!.evaluate((c) => JSON.parse(localStorage.getItem(`deckdive:room:${c}`)!).token, code);
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await otherPage.goto(`${BASE}/room/${code}/review`);
  await otherPage.waitForSelector("h1");
  check((await otherPage.locator("article").count()) === 0, "the sheet is closed to someone who did not play");
  await otherPage.goto(`${BASE}/room/${code}/review#t=${token}`);
  await otherPage.waitForSelector("article");
  check(!otherPage.url().includes("#t="), "a personal link opens the sheet and leaves the address bar clean");
  await other.close();

  // Rematch: the host opens a new room, the others follow from the finale.
  await hostPage.goBack();
  await hostPage.getByRole("button", { name: L.rematch }).click();
  await hostPage.waitForURL((url) => /\/room\/[A-Z]{5}$/.test(url.pathname) && !url.pathname.endsWith(code));
  const nextCode = hostPage.url().slice(-5);
  const follower = guests[2];
  await follower.page!.goBack();
  await follower.page!.getByRole("button", { name: L.joinNext }).click({ timeout: 15000 });
  await follower.page!.waitForURL(new RegExp(`/room/${nextCode}$`));
  await hostPage.waitForFunction(() => document.querySelectorAll("section ul.grid > li").length === 2);
  check(true, `rematch room ${nextCode} opened and joined`);

  for (const diver of divers) await diver.context!.close();
}

async function buildDecks(): Promise<string[]> {
  await mkdir(WORK_DIR, { recursive: true });
  const decks: { file: string; title: string; slides: [string, string[]][] }[] = [
    {
      file: "Réseaux - Chapitre 2 - Modèle OSI.pptx",
      title: "Le modèle OSI",
      slides: [
        ["Pourquoi un modèle en couches", [
          "Le modèle OSI découpe la communication réseau en 7 couches indépendantes.",
          "Chaque couche fournit un service à la couche supérieure.",
          "L'encapsulation ajoute un en-tête à chaque couche traversée.",
        ]],
        ["Couche physique et liaison", [
          "La couche physique transmet des bits sur le support.",
          "La couche liaison de données transmet des trames entre deux machines voisines.",
          "Une adresse MAC est codée sur 48 bits.",
          "Le commutateur est un équipement de la couche liaison.",
        ]],
        ["Couche réseau", [
          "La couche réseau achemine des paquets d'un réseau à un autre.",
          "Le routeur est un équipement de la couche réseau.",
          "Une adresse IPv4 est codée sur 32 bits.",
          "Une adresse IPv6 est codée sur 128 bits.",
        ]],
        ["Couche transport", [
          "TCP est un protocole fiable, orienté connexion.",
          "UDP est un protocole sans connexion, plus rapide mais sans garantie de livraison.",
          "TCP établit une connexion en 3 étapes : SYN, SYN-ACK, ACK.",
          "Un port est codé sur 16 bits.",
        ]],
        ["Couches hautes", [
          "La couche session gère l'ouverture et la fermeture des dialogues.",
          "La couche présentation gère l'encodage et le chiffrement des données.",
          "HTTP est un protocole de la couche application.",
          "DNS traduit un nom de domaine en adresse IP.",
        ]],
      ],
    },
    {
      file: "BDD - Cours 4 - SQL et normalisation.pptx",
      title: "SQL et normalisation",
      slides: [
        ["Le modèle relationnel", [
          "Une relation est un ensemble de tuples partageant les mêmes attributs.",
          "Une clé primaire identifie de manière unique chaque ligne d'une table.",
          "Une clé étrangère référence la clé primaire d'une autre table.",
        ]],
        ["Requêtes SQL", [
          "SELECT permet de lire des lignes dans une table.",
          "La clause WHERE filtre les lignes avant le regroupement.",
          "La clause HAVING filtre les groupes après le regroupement.",
          "Une jointure interne ne garde que les lignes qui ont une correspondance dans les deux tables.",
        ]],
        ["Normalisation", [
          "La première forme normale impose des attributs atomiques.",
          "La deuxième forme normale interdit les dépendances partielles vis-à-vis de la clé.",
          "La troisième forme normale interdit les dépendances transitives.",
        ]],
        ["Transactions", [
          "Une transaction respecte les propriétés ACID.",
          "L'atomicité garantit qu'une transaction est exécutée entièrement ou pas du tout.",
          "L'isolation garantit que les transactions concurrentes ne se perturbent pas.",
          "Un index accélère les lectures mais ralentit les écritures.",
        ]],
      ],
    },
  ];

  const files: string[] = [];
  for (const deck of decks) {
    const pptx = new PptxGenJS();
    const cover = pptx.addSlide();
    cover.addText(deck.title, { x: 0.5, y: 2, w: 9, h: 1.2, fontSize: 40, bold: true });
    for (const [title, bullets] of deck.slides) {
      const slide = pptx.addSlide();
      slide.addText(title, { x: 0.5, y: 0.3, w: 9, h: 0.9, fontSize: 28, bold: true });
      slide.addText(
        bullets.map((text) => ({ text, options: { bullet: true, breakLine: true } })),
        { x: 0.5, y: 1.4, w: 9, h: 3.8, fontSize: 18 },
      );
    }
    const file = path.join(WORK_DIR, deck.file);
    await pptx.writeFile({ fileName: file });
    files.push(file);
  }
  return files;
}

async function pptxDive(browser: Browser) {
  console.log("\n== Solo diver, two generated .pptx ==");
  const files = await buildDecks();
  const diver: Diver = { name: "Kxyorin", avatarIndex: 6, skill: 1, thinkMs: 500 };
  const page = await open(browser, diver);
  await page.goto(`${BASE}/new`, { waitUntil: "networkidle" });
  await page.locator('[data-testid="deck-input"]').setInputFiles(files);
  await page.waitForFunction(() => document.querySelectorAll('button[aria-label*="BDD"], button[aria-label*="Réseaux"]').length === 2);
  check(true, "both .pptx files were read in the browser");
  await fillProfile(page, diver);
  await page.locator('[aria-labelledby="question-count"] button').first().click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  await shot(page, "02-create");

  await page.getByRole("button", { name: L.submit }).click();
  await page.waitForURL(/\/room\/[A-Z]{5}$/, { timeout: 60000 });
  await page.locator("button", { hasText: /Lancer la plongée|Start the dive/ }).click();

  const random = seeded(3);
  const seen: string[] = [];
  for (let q = 0; q < 5; q++) {
    await page.waitForSelector('[data-testid="option-0"]:not([disabled])', { timeout: 20000 });
    const text = (await prompt(page).innerText()).trim();
    const options = (await page.locator('[data-testid^="option-"]').allInnerTexts()).map((o) => o.replace(/\s+/g, " "));
    seen.push(text);
    console.log(`  Q${q + 1}: ${text}\n      ${options.join(" | ")}`);
    await answer(page, diver, new Map(), random);
    await page.waitForSelector('[data-testid="outcome"]');
    await page.waitForSelector('[data-testid="outcome"]', { state: "detached", timeout: 20000 });
  }
  check(new Set(seen).size === 5, "five different questions came out of the slides");
  await page.waitForSelector('[data-testid="finale-title"]');
  await page.getByRole("link", { name: L.review }).click();
  await page.getByRole("tab", { name: L.all }).click();
  await page.waitForFunction(() => document.querySelectorAll("article").length === 5);
  check((await page.locator("article").count()) === 5, "the solo revision sheet lists all five questions");
  const sourced = await page.locator("article footer", { hasText: /slide \d+/ }).count();
  check(sourced === 5, "every question cites the deck and slide it came from");
  await diver.context!.close();
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? "/usr/local/bin/google-chrome",
  args: ["--no-sandbox"],
});
try {
  if (SHOTS) await mkdir(SHOT_DIR, { recursive: true });
  if (process.env.ONLY !== "pptx") await multiplayerDive(browser);
  if (process.env.ONLY !== "sample") await pptxDive(browser);
  console.log("\nAll E2E checks passed.");
} finally {
  await browser.close();
}
