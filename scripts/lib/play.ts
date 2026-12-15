/** What the scripted players of the E2E run and of the demo share. */
import type { Page } from "playwright-core";
import { starterQuestions } from "../../src/lib/questions/starters";
import type { StarterId } from "../../src/lib/questions/starters/catalog";

export const prompt = (page: Page) => page.locator("h1").first();

/**
 * Signs the page's browser in with a fresh account, the way the email link
 * does. Needs a server with no mail provider, which hands the link back.
 */
export async function signIn(page: Page, base: string, name: string): Promise<string> {
  const email = `${name.toLowerCase()}-${Date.now().toString(36)}@e2e.deckdive.test`;
  const sent = await page.request.post(`${base}/api/auth/email`, { data: { email, lang: "en" } });
  const { devLink } = (await sent.json()) as { devLink?: string | null };
  if (!devLink) throw new Error("the server sends real emails: run this against a local copy without RESEND_API_KEY");
  const token = new URL(devLink).searchParams.get("token");
  const verified = await page.request.post(`${base}/api/auth/verify`, { data: { token } });
  if (!verified.ok()) throw new Error(`sign-in failed: ${verified.status()}`);
  return email;
}

/** The question on screen can be answered: its options or its answer box are enabled. */
export const READY = '[data-testid="option-0"]:not([disabled]), [data-testid="answer-input"]:not([disabled])';

export type Verdict = "correct" | "close" | "wrong";

export interface Known {
  /** The right option, or every answer a typed question accepts. */
  answers: string[];
}

export function answerKey(starters: StarterId[], lang: "fr" | "en"): Map<string, Known> {
  return new Map(
    starters
      .flatMap((id) => starterQuestions(id, lang))
      .map((q) => [q.prompt, { answers: q.type === "open" ? q.accept : [q.options[q.answer]] }]),
  );
}

export async function questionType(page: Page): Promise<"open" | "mcq" | "tf"> {
  return (await page.locator('[data-testid="question-type"]').getAttribute("data-type")) as "open" | "mcq" | "tf";
}

/** Submits a typed answer and returns how the server judged it. */
export async function submitTyped(page: Page, text: string): Promise<Verdict> {
  await page.locator('[data-testid="answer-input"]').fill(text);
  const [response] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/answer") && r.request().method() === "POST"),
    page.keyboard.press("Enter"),
  ]);
  return ((await response.json()) as { verdict: Verdict }).verdict;
}

export async function pass(page: Page) {
  await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/answer") && r.request().method() === "POST"),
    page.locator('[data-testid="answer-pass"]').click(),
  ]);
}
