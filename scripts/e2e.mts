/**
 * Plays whole dives in real browsers against a running dev server:
 *
 *   npm run dev          # in one terminal
 *   npm run e2e          # in another
 *
 * 1. A five-player dive on two starter packs, typed answers and all, through
 *    to every player's revision sheet and a rematch.
 * 2. A solo dive on two generated .pptx files, parsed in the browser.
 * 3. A solo dive on a starter pack, started without a waiting room.
 * 4. A Lantern Party of three in a public room, with the chat, down to the
 *    last diver afloat and a rematch.
 * 5. Two friends: a request by code, an invite to a party joined from a
 *    toast, and messages both ways.
 * 6. A Free account's daily PowerPoints: counted per deck, refused past the
 *    limit with the uploads left, and starter packs still open after.
 * 7. "Why was I wrong?": wrong answers explained at the reveal, on the
 *    revision sheet and at the end of a Daily Dive, never before the reveal.
 *
 * With SHOTS=1 it also refreshes the README screenshots in docs/preview.
 * With VIDEO_DIR=folder it records each browser there, with a visible pointer.
 * Needs Chrome: set CHROME_PATH if it is not at the default location.
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright-core";
import PptxGenJS from "pptxgenjs";
import { judge } from "../src/lib/game/match";
import type { StarterId } from "../src/lib/questions/starters/catalog";
import { formatFriendCode } from "../src/lib/game/friends";
import { answerKey, pass, prompt, questionType, READY, signIn, submitTyped, type Known } from "./lib/play";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:4747";
const LANG = process.env.E2E_LANG === "fr" ? "fr" : "en";
const SHOTS = process.env.SHOTS === "1";
const SHOT_DIR = path.resolve("docs/preview");
/** Records every browser into this folder, with a visible pointer and a slower pace. */
const VIDEO_DIR = process.env.VIDEO_DIR ? path.resolve(process.env.VIDEO_DIR) : null;
const WORK_DIR = path.resolve(".e2e");

const L = {
  fr: { review: "Ma fiche de révision", practice: "Rejouer mes erreurs", rematch: "Replonger", joinNext: "Rejoindre la nouvelle plongée", all: /^Tout/ },
  en: { review: "My revision sheet", practice: "Replay my mistakes", rematch: "Dive again", joinNext: "Join the new dive", all: /^All/ },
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

/**
 * A pointer drawn on the page, so a recording shows where each click lands.
 * Plain source rather than a function: tsx would wrap a function in helpers
 * that do not exist in the page.
 */
const CURSOR_OVERLAY = `(() => {
  const install = () => {
    if (document.getElementById("e2e-cursor")) return;
    const dot = document.createElement("div");
    dot.id = "e2e-cursor";
    dot.style.cssText = "position:fixed;left:-11px;top:-11px;width:22px;height:22px;border-radius:50%;" +
      "background:rgba(255,93,143,.85);border:2px solid #fff;box-shadow:0 0 12px rgba(255,93,143,.9);" +
      "z-index:2147483647;pointer-events:none;transform:translate(-100px,-100px);transition:scale .12s";
    document.documentElement.appendChild(dot);
    addEventListener("mousemove", (e) => { dot.style.transform = "translate(" + e.clientX + "px," + e.clientY + "px)"; }, true);
    addEventListener("mousedown", () => { dot.style.scale = "0.7"; }, true);
    addEventListener("mouseup", () => { dot.style.scale = "1"; }, true);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", install);
  else install();
})();`;

async function open(browser: Browser, diver: Diver): Promise<Page> {
  const viewport = diver.mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 };
  diver.context = await browser.newContext({
    locale: LANG === "fr" ? "fr-FR" : "en-US",
    // Each diver gets an address of their own, so back-to-back runs stay under the per-address room limit.
    extraHTTPHeaders: { "x-forwarded-for": `198.51.100.${1 + Math.floor(Math.random() * 254)}` },
    viewport,
    deviceScaleFactor: VIDEO_DIR ? 1 : 2,
    isMobile: diver.mobile ?? false,
    hasTouch: diver.mobile ?? false,
    ...(VIDEO_DIR ? { recordVideo: { dir: path.join(VIDEO_DIR, diver.name.toLowerCase()), size: viewport } } : {}),
  });
  if (VIDEO_DIR) await diver.context.addInitScript(CURSOR_OVERLAY);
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
  // A page left a moment ago may still be in the document, hidden: only the one on screen counts.
  await page.locator("#player-name:visible").fill(diver.name);
  await page.locator('[aria-labelledby="player-avatar"]:visible button').nth(diver.avatarIndex).click();
}

/** Types an answer the way people do: no capitals, no accents, a slip of the finger, or the other language. */
function sloppy(known: Known, random: () => number): string {
  const [canonical] = known.answers;
  const roll = random();
  if (roll < 0.2) return known.answers[known.answers.length - 1];
  if (roll < 0.45) return canonical.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  const word = /^[\p{L} '-]+$/u.test(canonical) && canonical.replace(/[^\p{L}]/gu, "").length >= 8;
  if (roll < 0.75 && word && canonical !== canonical.toUpperCase()) {
    const at = Math.floor(canonical.length / 2);
    const [a, b] = [canonical[at], canonical[at + 1]];
    if (/\p{L}/u.test(a) && /\p{L}/u.test(b) && a !== b) return canonical.slice(0, at) + b + a + canonical.slice(at + 2);
  }
  return canonical.toLowerCase();
}

/** Answers the question on screen; returns whether the diver got it right. */
async function answer(page: Page, diver: Diver, key: Map<string, Known>, random: () => number) {
  const text = (await prompt(page).innerText()).trim();
  const known = key.get(text);

  if ((await questionType(page)) === "open") {
    if (!known) {
      await pass(page);
      return false;
    }
    if (random() < diver.skill) {
      const typed = sloppy(known, random);
      const verdict = await submitTyped(page, typed);
      if (verdict !== "correct") throw new Error(`E2E check failed: "${typed}" should count for "${known.answers[0]}"`);
      return true;
    }
    // A wrong guess: the answer to some other question.
    const others = [...key.values()].filter((other) => other !== known && other.answers.length > 1);
    const guess = others[Math.floor(random() * others.length)].answers[0];
    const verdict = await submitTyped(page, guess);
    if (verdict === "correct") throw new Error(`E2E check failed: "${guess}" should not count for "${known.answers[0]}"`);
    // Half of them find it on the second try, the others give up.
    if (random() < 0.5) return (await submitTyped(page, known.answers[0])) === "correct";
    await pass(page);
    return false;
  }

  const options = page.locator('[data-testid^="option-"]');
  const labels = (await options.allInnerTexts()).map((label) => label.replace(/^[A-D]\s*/, "").replace(/\s*×\d+$/, "").trim());
  const right = known ? labels.indexOf(known.answers[0]) : -1;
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
  console.log("\n== Five divers, two starter packs ==");
  const random = seeded(7);
  const starters: StarterId[] = ["ml", "networks"];
  const key = answerKey(starters, LANG);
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

  await signIn(hostPage, BASE, host.name);
  await hostPage.goto(`${BASE}/new`, { waitUntil: "networkidle" });
  await fillProfile(hostPage, host);
  await hostPage.locator('[aria-labelledby="question-count"] button', { hasText: String(QUESTIONS) }).click();
  await hostPage.locator('[aria-labelledby="question-seconds"] button').first().click();
  await hostPage.locator('[data-testid="source-starters"]').click();
  for (const id of starters) await hostPage.locator(`[data-testid="starter-${id}"]`).click();
  await hostPage.evaluate(() => window.scrollTo(0, 0));
  await hostPage.waitForTimeout(400);
  await shot(hostPage, "12-starters");
  await hostPage.locator('[data-testid="create-room"]').click();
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
  await hostPage.waitForFunction((n) => document.querySelectorAll('[data-testid="player-list"] > li').length === n, divers.length);
  check(true, `${divers.length} divers in the lobby`);
  await hostPage.waitForTimeout(500);
  await shot(hostPage, "03-lobby");

  // A latecomer cannot take a seat once the dive has left.
  await hostPage.locator("button", { hasText: /Lancer la plongée|Start the dive/ }).click();
  const late = await browser.newContext();
  const latePage = await late.newPage();

  const tally = new Map(divers.map((d) => [d.name, 0]));
  const types: string[] = [];
  let typedShot = false;
  let pickedShot = false;
  for (let q = 0; q < QUESTIONS; q++) {
    await Promise.all(divers.map((d) => d.page!.waitForSelector(READY, { timeout: 20000 })));
    const type = await questionType(hostPage);
    types.push(type);
    // The screenshots show one typed question, a few questions in, and one hard one.
    const staged = type === "open" && !typedShot && q >= 3;
    const hard = type === "mcq" && !pickedShot && q >= 1;
    if (staged) typedShot = true;
    if (hard) pickedShot = true;
    if (q === 0) {
      await latePage.goto(`${BASE}/room/${code}`);
      await latePage.waitForSelector("h1");
      check((await latePage.locator("#player-name").count()) === 0, "a latecomer is not offered a seat");
      await late.close();
    }
    const order = [...divers].sort((a, b) => a.thinkMs - b.thinkMs);
    // For the screenshots, the host and the phone are still thinking while the others have answered.
    if (staged || hard) order.sort((a, b) => Number(a === host || a.mobile === true) - Number(b === host || b.mobile === true));
    const started = Date.now();
    for (const [i, diver] of order.entries()) {
      const wait = diver.thinkMs - (Date.now() - started);
      if (wait > 0) await diver.page!.waitForTimeout(wait);
      if (staged && i === order.length - 2) {
        // The host has missed once and is typing again: feedback, hint and tries are on screen.
        const known = key.get((await prompt(hostPage).innerText()).trim())!;
        const target = known.answers[0];
        // The first half of a long answer can be an accepted short form ("supervised"), so check each candidate.
        const near =
          [/^\d/.test(target) ? "0" : target.slice(0, Math.ceil(target.length / 2)), target.slice(0, 2), "zz"].find(
            (candidate) => judge(candidate, known.answers).verdict !== "correct",
          ) ?? "zz";
        const verdict = await submitTyped(hostPage, near);
        check(verdict !== "correct", `"${near}" is not taken for "${target}"`);
        await hostPage.waitForSelector('[data-testid="answer-hint"]');
        await hostPage.locator('[data-testid="answer-input"]').pressSequentially(target.slice(0, Math.max(2, target.length - 3)), { delay: 40 });
        await guests[0].page!.locator('[data-testid="answer-input"]').pressSequentially(target.slice(0, 3), { delay: 40 });
        await hostPage.waitForTimeout(900);
        await shot(hostPage, "04-question");
        await shot(guests[0].page!, "08-mobile-question");
      }
      if (hard && i === order.length - 2) {
        await hostPage.waitForTimeout(900);
        await shot(hostPage, "13-hard-question");
      }
      if (await answer(diver.page!, diver, key, random)) tally.set(diver.name, tally.get(diver.name)! + 1);
    }
    await Promise.all(divers.map((d) => d.page!.waitForSelector('[data-testid="outcome"]', { timeout: 20000 })));
    if (q === 0) {
      const shown = await hostPage.locator('[data-testid^="option-"][data-correct], [data-testid="answer-text"]').count();
      check(shown > 0, "the answer is shown once the question is closed");
    }
    if (staged) {
      await hostPage.waitForTimeout(1300);
      await shot(hostPage, "05-reveal");
      await shot(guests[0].page!, "09-mobile-reveal");
    }
    await Promise.all(divers.map((d) => d.page!.waitForSelector('[data-testid="outcome"]', { state: "detached", timeout: 20000 })));
  }

  await Promise.all(divers.map((d) => d.page!.waitForSelector('[data-testid="finale-title"]', { timeout: 20000 })));
  check(true, "every diver reached the finale");
  const typedCount = types.filter((type) => type === "open").length;
  check(typedCount > QUESTIONS / 2 && typedCount < QUESTIONS, `${typedCount}/${QUESTIONS} questions were typed, the rest multiple choice`);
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

  // The diver with the most to go over, so the replay has typed cards in it.
  const learner = guests[3];
  await learner.page!.getByRole("tab").first().click();
  await learner.page!.waitForTimeout(400);
  await shot(learner.page!, "07-revision-sheet", true);
  await shot(guests[0].page!, "10-mobile-revision");
  await learner.page!.getByRole("button", { name: L.practice }).click();
  const dialog = learner.page!.locator('[role="dialog"]');
  // Skip ahead to a typed card: that is what most of a replay looks like.
  await dialog.locator("h2").waitFor();
  for (let card = 0; card < QUESTIONS; card++) {
    if ((await dialog.locator('[data-testid="practice-input"]').count()) > 0) break;
    if ((await dialog.locator("ul button").count()) === 0) break;
    await dialog.locator("ul button").first().click();
    await dialog.locator("button", { hasText: /Suivante|Next|Voir le résultat|See the result/ }).click();
    await learner.page!.waitForTimeout(150);
  }
  const card = key.get((await dialog.locator("h2").innerText()).trim());
  check(card !== undefined, "the replay asks a question of the dive again");
  await dialog.locator('[data-testid="practice-input"]').fill("plouf");
  await learner.page!.keyboard.press("Enter");
  await dialog.locator('[data-testid="practice-input"]').fill(card!.answers[0].toUpperCase());
  await learner.page!.keyboard.press("Enter");
  await dialog.locator('[data-testid="practice-input"][disabled]').waitFor();
  check(true, "a replayed question is answered by typing, with the same tolerance");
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
  const follower = guests[1];
  await follower.page!.goBack();
  await follower.page!.getByRole("button", { name: L.joinNext }).click({ timeout: 15000 });
  await follower.page!.waitForURL(new RegExp(`/room/${nextCode}$`));
  await hostPage.waitForFunction(() => document.querySelectorAll('[data-testid="player-list"] > li').length === 2);
  check(true, `rematch room ${nextCode} opened and joined`);

  for (const diver of divers) await diver.context!.close();
}

async function buildDecks(): Promise<{ files: string[]; lines: string[] }> {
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
  return { files, lines: decks.flatMap((deck) => deck.slides.flatMap(([, bullets]) => bullets)) };
}

async function pptxDive(browser: Browser) {
  // With a key on the server the questions come from the model: their answers are not known here.
  const { ai } = (await (await fetch(`${BASE}/api/config`)).json()) as { ai: boolean };
  console.log(`\n== Solo diver, two generated .pptx, ${ai ? "questions written by the model" : "offline questions"} ==`);
  const { files, lines } = await buildDecks();
  const diver: Diver = { name: "Kxyorin", avatarIndex: 6, skill: 1, thinkMs: 500 };
  const page = await open(browser, diver);
  await signIn(page, BASE, diver.name);
  await page.goto(`${BASE}/new`, { waitUntil: "networkidle" });
  await page.locator('[data-testid="deck-input"]').setInputFiles(files);
  await page.waitForFunction(() => document.querySelectorAll('button[aria-label*="BDD"], button[aria-label*="Réseaux"]').length === 2);
  check(true, "both .pptx files were read in the browser");
  await fillProfile(page, diver);
  await page.locator('[aria-labelledby="question-count"] button').first().click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  await shot(page, "02-create");

  await page.locator('[data-testid="create-room"]').click();
  await page.waitForURL(/\/room\/[A-Z]{5}$/, { timeout: 60000 });
  if (ai) {
    await page.getByText(/^(Questions IA|AI questions)$/).first().waitFor({ timeout: 10000 });
    check(true, "the room says its questions were written by the model");
  }
  await page.locator("button", { hasText: /Lancer la plongée|Start the dive/ }).click();

  const random = seeded(3);
  const seen: string[] = [];
  let typedRight = 0;
  let typedAsked = 0;
  for (let q = 0; q < 5; q++) {
    await page.waitForSelector(READY, { timeout: 20000 });
    const text = (await prompt(page).innerText()).trim();
    seen.push(text);
    if ((await questionType(page)) === "open") {
      typedAsked++;
      // A blank is the word taken out of a line of the slides: find the line, type the word.
      const quoted = /[«“]\s*(.+?)\s*[»”]\s*$/.exec(text)?.[1] ?? "";
      const [before, after] = quoted.split("_____");
      const line = after === undefined ? undefined : lines.find((l) => l.startsWith(before) && l.endsWith(after));
      const word = line?.slice(before.length, line.length - after.length).replace(/[.,;:!?]+$/, "") ?? "";
      console.log(`  Q${q + 1}: ${text}\n      typed: ${word || "(pass)"}`);
      if (word === "") await pass(page);
      else if ((await submitTyped(page, word.toUpperCase())) === "correct") typedRight++;
      else await pass(page);
    } else {
      const options = (await page.locator('[data-testid^="option-"]').allInnerTexts()).map((o) => o.replace(/\s+/g, " "));
      console.log(`  Q${q + 1}: ${text}\n      ${options.join(" | ")}`);
      await answer(page, diver, new Map(), random);
    }
    await page.waitForSelector('[data-testid="outcome"]');
    await page.waitForSelector('[data-testid="outcome"]', { state: "detached", timeout: 20000 });
  }
  check(typedAsked >= 1, `${typedAsked}/5 ${ai ? "AI" : "offline"} questions were typed`);
  if (!ai) check(typedRight === typedAsked, "every missing word, typed in capitals, was counted right");
  check(new Set(seen).size === 5, "five different questions came out of the slides");
  await page.waitForSelector('[data-testid="finale-title"]');
  await page.getByRole("link", { name: L.review }).click();
  await page.getByRole("tab", { name: L.all }).click();
  await page.waitForFunction(() => document.querySelectorAll("article").length === 5);
  check((await page.locator("article").count()) === 5, "the solo revision sheet lists all five questions");
  const sourced = await page.locator("article footer", { hasText: /slide \d+/ }).count();
  check(sourced === 5, "every question cites the deck and slide it came from");
  check((await page.locator('[data-testid="why-toggle"]').count()) === 0, "questions from a PowerPoint offer no \"Why?\"");
  const room = /\/room\/([A-Z]{5})\/review$/.exec(page.url())?.[1] ?? "";
  const seat = await page.evaluate((c) => JSON.parse(localStorage.getItem(`deckdive:room:${c}`)!).token as string, room);
  const refused = await page.request.post(`${BASE}/api/rooms/${room}/explain`, {
    headers: { "x-player-token": seat },
    data: { index: 0, lang: LANG },
  });
  check(
    refused.status() === 403 && ((await refused.json()) as { error?: string }).error === "explain_unavailable",
    "and the server refuses to explain them",
  );
  await diver.context!.close();
}

async function soloStarterDive(browser: Browser) {
  console.log("\n== Solo diver, one starter pack, no waiting room ==");
  const key = answerKey(["ocean"], LANG);
  const random = seeded(11);
  const diver: Diver = { name: "Kxyorin", avatarIndex: 6, skill: 1, thinkMs: 500 };
  const page = await open(browser, diver);
  await signIn(page, BASE, diver.name);
  await page.goto(`${BASE}/new`, { waitUntil: "networkidle" });
  await page.locator('[data-testid="source-starters"]').click();
  await page.locator('[data-testid="starter-ocean"]').click();
  await fillProfile(page, diver);
  await page.locator('[aria-labelledby="question-count"] button').first().click();
  await page.locator('[data-testid="create-solo"]').click();
  await page.waitForURL(/\/room\/[A-Z]{5}$/);
  await page.waitForSelector(READY, { timeout: 20000 });
  check((await page.locator('[data-testid="room-code"]').count()) === 0, "a solo dive starts without a waiting room");

  let right = 0;
  for (let q = 0; q < 5; q++) {
    await page.waitForSelector(READY, { timeout: 20000 });
    if (await answer(page, diver, key, random)) right++;
    await page.waitForSelector('[data-testid="outcome"][data-outcome="correct"]');
    await page.waitForSelector('[data-testid="outcome"]', { state: "detached", timeout: 20000 });
  }
  check(right === 5, "five right answers, typed or picked");
  await page.waitForSelector('[data-testid="finale-title"]');
  await page.getByRole("link", { name: L.review }).click();
  await page.getByRole("tab", { name: L.all }).click();
  await page.waitForFunction(() => document.querySelectorAll('article[data-correct="true"]').length === 5);
  check(true, "the solo revision sheet shows five right answers");
  await diver.context!.close();
}

/** The diver whose page says the lantern is theirs, if any. */
async function holderOf(divers: Diver[]): Promise<Diver | null> {
  for (const diver of divers) {
    if ((await diver.page!.locator('[data-testid="party-status"][data-yours="true"]').count()) > 0) return diver;
  }
  return null;
}

async function lanternParty(browser: Browser) {
  console.log("\n== Lantern Party: three divers, a public room, one lantern ==");
  const key = answerKey(["ocean"], LANG);
  const host: Diver = { name: "Lina", avatarIndex: 6, skill: 1, thinkMs: 0 };
  const sam: Diver = { name: "Sam", avatarIndex: 1, skill: 1, thinkMs: 0, mobile: true };
  const noor: Diver = { name: "Noor", avatarIndex: 2, skill: 0, thinkMs: 0 };
  const divers = [host, sam, noor];

  const hostPage = await open(browser, host);
  await signIn(hostPage, BASE, host.name);
  await hostPage.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await hostPage.locator('[data-testid="home-party"]').click();
  await hostPage.waitForURL(/\/party$/);
  await hostPage.locator('[data-testid="host-party"]').click();
  await hostPage.waitForURL(/\/new#party$/);
  await hostPage.waitForSelector('[data-testid="mode-party"][aria-pressed="true"]');
  check((await hostPage.locator('[data-testid="create-solo"]').count()) === 0, "a party cannot be played solo");
  await fillProfile(hostPage, host);
  await hostPage.locator('[aria-labelledby="question-seconds"] button').first().click();
  await hostPage.locator('[data-testid="public-toggle"]').click();
  await hostPage.locator('[data-testid="source-starters"]').click();
  await hostPage.locator('[data-testid="starter-ocean"]').click();
  await hostPage.evaluate(() => window.scrollTo(0, 0));
  await hostPage.waitForTimeout(400);
  await shot(hostPage, "14-party-create");
  await hostPage.locator('[data-testid="create-room"]').click();
  await hostPage.waitForURL(/\/room\/[A-Z]{5}$/);
  const code = (await hostPage.locator('[data-testid="room-code"]').innerText()).trim();
  check(await hostPage.locator('[data-testid="start-game"]').isDisabled(), "a lantern cannot be lit alone");

  // One guest walks in from the list of public rooms, the other types the code.
  const noorPage = await open(browser, noor);
  await noorPage.goto(`${BASE}/party`, { waitUntil: "networkidle" });
  await fillProfile(noorPage, noor);
  const listed = noorPage.locator(`[data-testid="public-rooms"] li[data-code="${code}"]`);
  await listed.waitFor({ timeout: 15000 });
  check(/lina/i.test(await listed.innerText()), "the public room is listed with its host");
  await noorPage.waitForTimeout(400);
  await shot(noorPage, "15-party-lobby");
  await listed.locator("button").click();
  await noorPage.waitForURL(new RegExp(`/room/${code}$`));

  const samPage = await open(browser, sam);
  await samPage.goto(`${BASE}/party`, { waitUntil: "networkidle" });
  await fillProfile(samPage, sam);
  await samPage.locator('[data-testid="join-code"]').fill(code.toLowerCase());
  await samPage.locator('[data-testid="join-submit"]').click();
  await samPage.waitForURL(new RegExp(`/room/${code}$`));
  await hostPage.waitForFunction(() => document.querySelectorAll('[data-testid="player-list"] > li').length === 3);
  check(true, "three divers are seated, one from the list and one by code");

  await samPage.locator('[data-testid="chat-input"]').fill("ready?");
  await samPage.keyboard.press("Enter");
  await hostPage.locator('[data-testid="chat-log"] li', { hasText: "ready?" }).waitFor({ timeout: 10000 });
  await hostPage.locator('[data-testid="chat-input"]').fill("lighting it");
  await hostPage.keyboard.press("Enter");
  await noorPage.locator('[data-testid="chat-log"] li', { hasText: "lighting it" }).waitFor({ timeout: 10000 });
  check((await noorPage.locator('[data-testid="chat-log"] li').count()) === 5, "the chat shows who came in and what was said");
  await hostPage.waitForTimeout(500);
  await shot(hostPage, "16-party-waiting");

  await hostPage.locator('[data-testid="start-game"]').click();
  await Promise.all(
    divers.map((d) => d.page!.waitForSelector('[data-testid="party-status"][data-phase="question"]', { timeout: 20000 })),
  );

  // Two lives each. Lina always knows. Sam knows until Noor has sunk. Noor lets the lantern go out on her.
  const seatOut = (name: string) =>
    hostPage.locator(`[data-testid="seat"][data-player="${name}"][data-out="true"]`).count();
  let rights = 0;
  let sawMiss = false;
  let sawDraft = false;
  let sawPop = false;
  let sawTurn = false;
  const deadline = Date.now() + 240_000;
  while ((await hostPage.locator('[data-testid="party-win"]').count()) === 0) {
    if (Date.now() > deadline) throw new Error("E2E check failed: the party never ended");
    if (!sawPop && (await hostPage.locator('[data-testid="party-pop"]').count()) > 0) {
      sawPop = true;
      await hostPage.waitForTimeout(350);
      await shot(hostPage, "18-party-pop");
    }
    const holder = await holderOf(divers);
    const plays = holder === host || (holder === sam && (await seatOut("Noor")) === 0);
    if (!holder || !plays) {
      await hostPage.waitForTimeout(200);
      continue;
    }
    const page = holder.page!;
    const text = (await page.locator('[data-testid="party-prompt"]').innerText()).trim();
    const known = key.get(text);
    if (!known) throw new Error(`E2E check failed: no answer key for "${text}"`);
    const type = await page.locator('[data-testid="party-question"]').getAttribute("data-type");
    const answered = () => page.waitForResponse((r) => r.url().endsWith("/answer") && r.request().method() === "POST");

    if (type === "open") {
      const box = page.locator('[data-testid="party-input"]');
      if (!sawMiss) {
        const [response] = await Promise.all([answered(), box.fill("plouf").then(() => page.keyboard.press("Enter"))]);
        check(((await response.json()) as { verdict: string }).verdict === "wrong", "a wrong answer keeps the lantern");
        await page.locator('[data-testid="party-hint"]').waitFor();
        sawMiss = true;
      }
      if (!sawDraft) {
        await box.pressSequentially(known.answers[0].slice(0, 3), { delay: 40 });
        await noorPage.locator('[data-testid="party-draft"]').waitFor({ timeout: 10_000 });
        check(true, "the room reads what the holder is typing");
        sawDraft = true;
      }
      if (!sawTurn && holder === host) {
        await shot(page, "17-party-question");
        await shot(samPage, "19-mobile-party");
        sawTurn = true;
      }
      const [response] = await Promise.all([
        answered(),
        box.fill(known.answers[0]).then(() => page.keyboard.press("Enter")),
      ]);
      const verdict = ((await response.json()) as { verdict?: string }).verdict;
      if (verdict === "correct") rights++;
    } else {
      const options = page.locator('[data-testid^="party-option-"]');
      const labels = (await options.allInnerTexts()).map((label) => label.replace(/^[A-D]\s*/, "").trim());
      const right = labels.indexOf(known.answers[0]);
      if (right < 0) throw new Error(`E2E check failed: "${known.answers[0]}" is not among the options`);
      const [response] = await Promise.all([answered(), options.nth(right).click()]);
      if (((await response.json()) as { verdict?: string }).verdict === "correct") rights++;
    }
    // The lantern has moved on before the next look at the room.
    await page.locator('[data-testid="party-status"][data-yours="false"]').waitFor({ timeout: 8000 }).catch(() => undefined);
  }

  check(sawMiss && sawDraft, "typed answers were missed, hinted and read by the room");
  check(sawPop, "the lantern went out on someone");
  check(rights >= 2, `${rights} right answers passed the lantern on`);
  const title = (await hostPage.locator('[data-testid="party-win"]').innerText()).trim();
  check(/you win|tu gagnes/i.test(title), "the last diver afloat wins");
  check((await seatOut("Noor")) === 1 && (await seatOut("Sam")) === 1, "the two others are out of lives");
  await samPage.waitForSelector('[data-testid="party-win"]', { timeout: 15000 });
  check(/Lina/i.test(await samPage.locator('[data-testid="party-win"]').innerText()), "the others see who won");
  await hostPage.waitForTimeout(700);
  await shot(hostPage, "20-party-win");

  await samPage.getByRole("link", { name: L.review }).click();
  await samPage.getByRole("tab", { name: L.all }).click();
  await samPage.waitForSelector("article");
  const asked = await samPage.locator("article").count();
  const others = await samPage.locator("article header", { hasText: /asked to|posée à/i }).count();
  check(asked >= 2 && others >= 1 && others < asked, `Sam's sheet lists the ${asked} questions asked, ${others} of them put to someone else`);

  await hostPage.getByRole("button", { name: LANG === "fr" ? "Rejouer" : "Play again" }).click();
  await hostPage.waitForURL((url) => /\/room\/[A-Z]{5}$/.test(url.pathname) && !url.pathname.endsWith(code));
  await hostPage.waitForSelector('[data-testid="start-game"]');
  check(
    /public/i.test(await hostPage.locator("aside:visible").innerText()),
    "a rematch opens a new party room, public like the last one",
  );
  await Promise.all(divers.map((d) => d.context!.close()));
}

/** Clicks like a person when recording: the pointer travels to the target first. */
async function press(page: Page, target: ReturnType<Page["locator"]>) {
  if (VIDEO_DIR) {
    await target.scrollIntoViewIfNeeded();
    const box = await target.boundingBox();
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 18 });
      await page.waitForTimeout(250);
    }
  }
  await target.click();
}

async function pause(page: Page, ms: number) {
  if (VIDEO_DIR) await page.waitForTimeout(ms);
}

/** Types the name friends will see, and waits until the server has it. */
async function nameForFriends(page: Page, diver: Diver) {
  const saved = page.waitForResponse((r) => r.url().endsWith("/api/friends/profile") && r.ok(), { timeout: 15000 });
  await page.locator("#player-name:visible").pressSequentially(diver.name, { delay: VIDEO_DIR ? 90 : 0 });
  await press(page, page.locator('[aria-labelledby="player-avatar"]:visible button').nth(diver.avatarIndex));
  await saved;
}

async function friendsScenario(browser: Browser) {
  console.log("\n== Friends: a request by code, an invite to a party, messages ==");
  const ana: Diver = { name: "Ana", avatarIndex: 3, skill: 1, thinkMs: 0 };
  const ben: Diver = { name: "Ben", avatarIndex: 5, skill: 1, thinkMs: 0, mobile: true };
  const anaPage = await open(browser, ana);
  const benPage = await open(browser, ben);
  await signIn(anaPage, BASE, ana.name);
  const benEmail = await signIn(benPage, BASE, ben.name);

  await anaPage.goto(`${BASE}/friends`, { waitUntil: "networkidle" });
  await anaPage.locator('[data-testid="friend-code"]').waitFor();
  const anaCode = (await anaPage.locator('[data-testid="friend-code"]').getAttribute("data-code")) ?? "";
  check(/^[A-HJ-NP-Z2-9]{8}$/.test(anaCode), `Ana has the friend code ${formatFriendCode(anaCode)}`);
  await nameForFriends(anaPage, ana);
  await pause(anaPage, 600);

  // Ben opens the link Ana shared: the code is already in the form.
  await benPage.goto(`${BASE}/friends?add=${anaCode}`, { waitUntil: "networkidle" });
  await benPage.locator('[data-testid="friend-code"]').waitFor();
  const benCode = (await benPage.locator('[data-testid="friend-code"]').getAttribute("data-code")) ?? "";
  await nameForFriends(benPage, ben);
  check((await benPage.locator('[data-testid="add-code"]').inputValue()) === formatFriendCode(anaCode), "a shared link fills the code in");
  await press(benPage, benPage.locator('[data-testid="add-submit"]'));
  await benPage.locator(`[data-testid="friend-requests"] li[data-kind="outgoing"][data-code="${anaCode}"]`).waitFor();
  check(true, "Ben's request is waiting for Ana");

  const incoming = anaPage.locator(`[data-testid="friend-requests"] li[data-kind="incoming"][data-code="${benCode}"]`);
  await incoming.waitFor({ timeout: 20000 });
  check(/ben/i.test(await incoming.innerText()), "Ana sees Ben's request, under the name he plays with");
  check(!(await anaPage.content()).includes(benEmail), "Ben's email address appears nowhere on Ana's page");
  await pause(anaPage, 500);
  await press(anaPage, incoming.locator('[data-testid="accept-request"]'));
  const benRow = anaPage.locator(`[data-testid="friends-list"] li[data-code="${benCode}"]`);
  await benRow.waitFor();
  await anaPage.locator(`[data-testid="friends-list"] li[data-code="${benCode}"][data-online="true"]`).waitFor({ timeout: 20000 });
  check(true, "Ben is in Ana's friends, shown online");
  await benPage.locator(`[data-testid="friends-list"] li[data-code="${anaCode}"]`).waitFor({ timeout: 25000 });
  check(true, "Ana is in Ben's friends");

  // Ana opens a Lantern Party and invites Ben from the waiting room.
  await anaPage.goto(`${BASE}/new#party`, { waitUntil: "networkidle" });
  await anaPage.waitForSelector('[data-testid="mode-party"][aria-pressed="true"]');
  await anaPage.locator('[data-testid="source-starters"]').click();
  await anaPage.locator('[data-testid="starter-ocean"]').click();
  await press(anaPage, anaPage.locator('[data-testid="create-room"]'));
  await anaPage.waitForURL(/\/room\/[A-Z]{5}$/);
  const room = (await anaPage.locator('[data-testid="room-code"]').innerText()).trim();
  check(/^[A-Z]{5}$/.test(room), `Ana's party room ${room} is open`);
  await pause(anaPage, 600);
  await press(anaPage, anaPage.locator('[data-testid="invite-friends"]:visible'));
  const invitee = anaPage.locator(`[data-testid="invite-list"] li[data-code="${benCode}"]`);
  await invitee.waitFor({ timeout: 10000 });
  check(/ben/i.test(await anaPage.locator('[data-testid="invite-list"] section').first().innerText()), "the invite list shows Ben among the friends online");
  await press(anaPage, invitee.locator('[data-testid="invite-friend"]'));
  await invitee.locator('[data-testid="invite-friend"][disabled]').waitFor();
  check(true, "Ana invited Ben");
  await pause(anaPage, 700);
  await anaPage.keyboard.press("Escape");

  // Ben, still on the friends page: the invite is listed there and pops up as a toast.
  await benPage.locator(`[data-testid="friend-invites"] li[data-room="${room}"]`).waitFor({ timeout: 20000 });
  check(true, "the invite is listed on Ben's friends page");
  const toastBox = benPage.locator("[data-sonner-toast]", { hasText: /Ana/i });
  await toastBox.waitFor({ timeout: 15000 });
  check(true, "Ben gets a toast for the invite");
  await pause(benPage, 900);
  await press(benPage, toastBox.getByRole("button", { name: /^(Join|Rejoindre)$/ }));
  await benPage.waitForURL(new RegExp(`/room/${room}$`));
  await benPage.locator('[data-testid="room-code"]').waitFor();
  await anaPage.waitForFunction(() => document.querySelectorAll('[data-testid="player-list"] > li').length === 2);
  check(/ben/i.test(await anaPage.locator('[data-testid="player-list"]').innerText()), "Ben joined the party from the invite, under his name");
  await pause(anaPage, 800);

  // Ben writes to Ana; she reads it from another tab, the party still open in the first.
  await benPage.goto(`${BASE}/friends`, { waitUntil: "networkidle" });
  await press(benPage, benPage.locator(`[data-testid="friends-list"] li[data-code="${anaCode}"] [data-testid="open-chat"]`));
  await benPage.locator('[data-testid="dm-panel"]').waitFor();
  await benPage.locator('[data-testid="dm-invite"]').first().waitFor();
  check(true, "the invite shows in their conversation");
  await benPage.locator('[data-testid="dm-input"]').pressSequentially("see you down there", { delay: VIDEO_DIR ? 70 : 0 });
  await press(benPage, benPage.locator('[data-testid="dm-send"]'));
  await benPage.locator('[data-testid="dm-message"][data-mine="true"]', { hasText: "see you down there" }).waitFor();

  await anaPage.locator('[data-testid="unread-badge"]').waitFor({ timeout: 15000 });
  check(true, "an unread badge lights up on Ana's account chip");
  await anaPage.locator("[data-sonner-toast]", { hasText: /Ben/i }).waitFor({ timeout: 5000 });
  check(true, "Ana gets a toast for the message");
  await pause(anaPage, 900);
  const anaChat = await ana.context!.newPage();
  await anaChat.goto(`${BASE}/friends`, { waitUntil: "networkidle" });
  await anaChat.locator(`[data-testid="friends-list"] li[data-code="${benCode}"] [data-testid="friend-unread"]`).waitFor();
  await press(anaChat, anaChat.locator(`[data-testid="friends-list"] li[data-code="${benCode}"] [data-testid="open-chat"]`));
  await anaChat.locator('[data-testid="dm-message"][data-mine="false"]', { hasText: "see you down there" }).waitFor();
  check(true, "Ana reads Ben's message");
  await anaChat.locator('[data-testid="dm-input"]').pressSequentially("on my way!", { delay: VIDEO_DIR ? 70 : 0 });
  await anaChat.keyboard.press("Enter");
  await benPage.locator('[data-testid="dm-message"][data-mine="false"]', { hasText: "on my way!" }).waitFor({ timeout: 10000 });
  check(true, "Ben gets Ana's reply in the open conversation");
  await anaChat.locator('[data-testid="unread-badge"]').waitFor({ state: "detached", timeout: 15000 });
  check(true, "reading the conversation clears the badge");
  await pause(benPage, 1500);

  await Promise.all([ana.context!.close(), ben.context!.close()]);
}

/** A small deck as the browser sends it once a .pptx is read, for dives opened straight through the API. */
function deckText(name: string) {
  const lines = [
    "TCP is a reliable, connection-oriented transport protocol.",
    "UDP is a connectionless protocol used for streaming and DNS.",
    "An IPv6 address is 128 bits long.",
    "A router forwards packets between networks.",
  ];
  return { name, slides: [1, 2, 3, 4].map((index) => ({ index, title: `Networks part ${index}`, lines, notes: "" })) };
}

async function quotaScenario(browser: Browser) {
  console.log("\n== Free account: 7 PowerPoints a day, starter packs unlimited ==");
  const diver: Diver = { name: "Kxyorin", avatarIndex: 6, skill: 1, thinkMs: 500 };
  const page = await open(browser, diver);
  await signIn(page, BASE, diver.name);
  const quotaLine = page.locator('[data-testid="quota-line"]');
  await page.goto(`${BASE}/new`, { waitUntil: "networkidle" });
  await quotaLine.waitFor();
  check(/7 (PowerPoints left today|PowerPoints restants)/.test(await quotaLine.innerText()), "a new account has 7 PowerPoints left");

  const create = (decks: number) =>
    page.request.post(`${BASE}/api/rooms`, {
      data: {
        host: { name: diver.name, avatar: "jelly" },
        questionCount: 5,
        secondsPerQuestion: 25,
        lang: LANG,
        decks: Array.from({ length: decks }, (_, i) => deckText(`Deck ${i + 1}`)),
      },
    });
  for (const decks of [3, 3]) check((await create(decks)).ok(), `a dive on ${decks} decks opens`);
  const refused = await create(2);
  check(refused.status() === 403, "a dive on 2 decks with 1 upload left is refused");
  check(
    JSON.stringify(await refused.json()) === JSON.stringify({ left: 1, limit: 7, error: "quota_reached" }),
    "the refusal says quota_reached and that 1 upload is left",
  );

  await page.reload({ waitUntil: "networkidle" });
  await quotaLine.waitFor();
  check(/^(1 PowerPoint left today|1 PowerPoint restant)/.test(await quotaLine.innerText()), "the page counts the decks, not the dives");
  const { files } = await buildDecks();
  await page.locator('[data-testid="deck-input"]').setInputFiles(files);
  await page.waitForFunction(() => document.querySelectorAll('button[aria-label*="BDD"], button[aria-label*="Réseaux"]').length === 2);
  await page.locator('[data-testid="quota-line"][data-over]').waitFor();
  check(true, "picking 2 PowerPoints with 1 left turns the line into a warning");
  await fillProfile(page, diver);
  await page.locator('[aria-labelledby="question-count"] button').first().click();
  await page.locator('[data-testid="create-solo"]').click();
  await page.locator("[data-sonner-toast]", { hasText: /1 PowerPoint left today|qu'1 PowerPoint/ }).waitFor();
  check(page.url().endsWith("/new"), "the form refuses it and says 1 PowerPoint is left");

  await page.locator('button[aria-label*="BDD"]').click();
  await page.locator('[data-testid="create-solo"]').click();
  await page.waitForURL(/\/room\/[A-Z]{5}$/, { timeout: 60000 });
  check(true, "a dive on the last PowerPoint of the day opens");

  await page.goto(`${BASE}/new`, { waitUntil: "networkidle" });
  await page.locator('[data-testid="gate-quota"]').waitFor();
  check(true, "with no upload left, the decks tab shows the daily limit instead of the buttons");
  await page.locator('[data-testid="gate-starters"]').click();
  await quotaLine.waitFor();
  check(/Starter packs do not count|packs de départ ne comptent pas/.test(await quotaLine.innerText()), "the starters tab says starters do not count");
  await page.locator('[data-testid="starter-ocean"]').click();
  await fillProfile(page, diver);
  await page.locator('[aria-labelledby="question-count"] button').first().click();
  await page.locator('[data-testid="create-solo"]').click();
  await page.waitForURL(/\/room\/[A-Z]{5}$/, { timeout: 60000 });
  check(true, "a starter dive still opens on a spent day");
  await diver.context!.close();
}

/** Opens "Why?" on the reveal on screen and returns the explanations it shows. */
async function whyOnReveal(page: Page, count: number): Promise<{ texts: string[]; sources: string[] }> {
  await press(page, page.locator('[data-testid="why-button"]'));
  const items = page.locator('[data-testid="why-panel"] [data-testid="why-item"]');
  await items.nth(count - 1).waitFor({ timeout: 15000 });
  await pause(page, 2600);
  return {
    texts: await items.allInnerTexts(),
    sources: await items.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-source") ?? "")),
  };
}

async function explainScenario(browser: Browser) {
  const { ai } = (await (await fetch(`${BASE}/api/config`)).json()) as { ai: boolean };
  console.log(`\n== Why was I wrong? ${ai ? "explanations written by the model" : "no AI key, fallback explanations"} ==`);
  const fallback = LANG === "fr" ? /ne fait pas partie des réponses attendues|Presque/ : /is not one of the expected answers|Almost/;
  const key = answerKey(["ocean"], LANG);
  const random = seeded(5);
  const diver: Diver = { name: "Kxyorin", avatarIndex: 6, skill: 1, thinkMs: 500 };
  const page = await open(browser, diver);
  await signIn(page, BASE, diver.name);
  await page.goto(`${BASE}/new`, { waitUntil: "networkidle" });
  await press(page, page.locator('[data-testid="source-starters"]'));
  await press(page, page.locator('[data-testid="starter-ocean"]'));
  await fillProfile(page, diver);
  await page.locator('[aria-labelledby="question-count"] button').first().click();
  await press(page, page.locator('[data-testid="create-solo"]'));
  await page.waitForURL(/\/room\/[A-Z]{5}$/);
  const code = page.url().slice(-5);
  const token = await page.evaluate((c) => JSON.parse(localStorage.getItem(`deckdive:room:${c}`)!).token as string, code);
  const explain = (index: number) =>
    page.request.post(`${BASE}/api/rooms/${code}/explain`, { headers: { "x-player-token": token }, data: { index, lang: LANG } });

  let missedTyped = false;
  let missedPick = false;
  for (let q = 0; q < 5; q++) {
    await page.waitForSelector(READY, { timeout: 20000 });
    const known = key.get((await prompt(page).innerText()).trim());
    const type = await questionType(page);
    if (type === "open" && !missedTyped && known) {
      await pause(page, 800);
      check((await submitTyped(page, "plouf")) !== "correct", '"plouf" is a miss');
      const early = await explain(q);
      check(
        early.status() === 409 && ((await early.json()) as { error?: string }).error === "not_revealed",
        "no explanation while the question can still be answered",
      );
      await pause(page, 600);
      await submitTyped(page, "glouglou");
      await pause(page, 600);
      await pass(page);
      await page.waitForSelector('[data-testid="outcome"][data-outcome="wrong"]');
      const { texts, sources } = await whyOnReveal(page, 2);
      check(texts.length === 2 && texts[0].includes("plouf") && texts[1].includes("glouglou"), "the reveal explains both wrong tries");
      if (!ai) check(sources.every((s) => s === "fallback") && texts.every((t) => fallback.test(t)), "without a key, the fallback explains them");
      missedTyped = true;
    } else if (type !== "open" && !missedPick && known) {
      const labels = (await page.locator('[data-testid^="option-"]').allInnerTexts()).map((l) => l.replace(/^[A-D]\s*/, "").trim());
      const wrong = labels.findIndex((label) => label !== known.answers[0]);
      await pause(page, 800);
      await press(page, page.locator(`[data-testid="option-${wrong}"]`));
      await page.waitForSelector('[data-testid="outcome"][data-outcome="wrong"]');
      const { texts } = await whyOnReveal(page, 1);
      if (!ai) check(texts[0].includes(LANG === "fr" ? "Tu as choisi" : "You picked"), "a wrong pick is explained with the right option");
      missedPick = true;
    } else {
      await answer(page, diver, key, random);
      await page.waitForSelector('[data-testid="outcome"]');
    }
    await page.waitForSelector('[data-testid="outcome"]', { state: "detached", timeout: 20000 });
  }
  check(missedTyped, "a typed question was missed on purpose");

  await page.waitForSelector('[data-testid="finale-title"]');
  await pause(page, 800);
  await press(page, page.getByRole("link", { name: L.review }));
  await page.waitForURL(/\/review$/);
  // A fresh load, so the sheet asks the server rather than reusing what the dive fetched.
  await page.reload({ waitUntil: "networkidle" });
  const card = page.locator('article[data-correct="false"]', { hasText: "glouglou" });
  await card.waitFor();
  check((await page.locator('[data-testid="why-item"]').count()) === 0, "explanations load only when asked for");
  const [response] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/explain") && r.request().method() === "POST"),
    press(page, card.locator('[data-testid="why-toggle"]')),
  ]);
  check(response.ok(), "the revision sheet asks for the explanation");
  await card.locator('[data-testid="why-item"]').first().waitFor();
  const sheet = await card.locator('[data-testid="why-item"]').allInnerTexts();
  check(sheet.length === 2 && sheet[0].includes("plouf") && sheet[1].includes("glouglou"), "the sheet explains every wrong try, not only the last");
  if (!ai) check(sheet.every((text) => fallback.test(text)), "the sheet shows the fallback");
  await pause(page, 2500);
  await diver.context!.close();

  // The Daily Dive: a typed miss, "Why?" at its reveal, then the misses listed at the end.
  const noor: Diver = { name: "Noor", avatarIndex: 2, skill: 0, thinkMs: 0, mobile: true };
  const phone = await open(browser, noor);
  await phone.goto(`${BASE}/daily`, { waitUntil: "networkidle" });
  await fillProfile(phone, noor);
  await press(phone, phone.locator('[data-testid="daily-go"]'));
  await phone.waitForURL(/\/room\/[A-Z]{5}$/, { timeout: 60000 });
  for (let q = 0; q < 7; q++) {
    await phone.waitForSelector(READY, { timeout: 20000 });
    if (q === 0) {
      check((await submitTyped(phone, "plouf")) !== "correct", 'a Daily Dive prompt does not take "plouf"');
      await pass(phone);
      await phone.waitForSelector('[data-testid="outcome"][data-outcome="wrong"]');
      const { texts } = await whyOnReveal(phone, 1);
      check(texts[0].includes("plouf"), "the Daily Dive reveal explains the miss, on a phone");
    } else {
      await pass(phone);
    }
    await phone.waitForSelector('[data-testid="outcome"]', { state: "detached", timeout: 20000 });
  }
  const misses = phone.locator('[data-testid="daily-misses"]');
  await misses.waitFor({ timeout: 20000 });
  check((await misses.locator("li").count()) === 1, "the Daily Dive results list the prompt missed");
  await press(phone, misses.locator('[data-testid="why-button"]'));
  await misses.locator('[data-testid="why-item"]').waitFor();
  check(true, "and explain it there too");
  await pause(phone, 2000);
  await noor.context!.close();
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? "/usr/local/bin/google-chrome",
  args: ["--no-sandbox"],
});
try {
  if (SHOTS) await mkdir(SHOT_DIR, { recursive: true });
  const only = process.env.ONLY;
  if (!only || only === "starters") await multiplayerDive(browser);
  if (!only || only === "pptx") await pptxDive(browser);
  if (!only || only === "solo") await soloStarterDive(browser);
  if (!only || only === "party") await lanternParty(browser);
  if (!only || only === "friends") await friendsScenario(browser);
  if (!only || only === "quota") await quotaScenario(browser);
  if (!only || only === "explain") await explainScenario(browser);
  console.log("\nAll E2E checks passed.");
} finally {
  await browser.close();
}
