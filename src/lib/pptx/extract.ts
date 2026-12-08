import { unzipSync, strFromU8 } from "fflate";
import { MAX_SLIDES_PER_DECK, MAX_SLIDE_CHARS } from "@/lib/game/constants";
import type { DeckText, SlideText } from "@/lib/game/types";

export type PptxErrorCode = "not_pptx" | "no_text";

export class PptxError extends Error {
  constructor(public readonly code: PptxErrorCode) {
    super(code);
  }
}

const WANTED = /^ppt\/(presentation\.xml|_rels\/presentation\.xml\.rels|slides\/(_rels\/)?slide\d+\.xml(\.rels)?|notesSlides\/notesSlide\d+\.xml)$/;

/**
 * Reads the text of a .pptx file. Only the slide XML is inflated, so a deck
 * weighed down by images or video costs no more than its text.
 */
export function parsePptx(name: string, bytes: Uint8Array): DeckText {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, { filter: (file) => WANTED.test(file.name) });
  } catch {
    throw new PptxError("not_pptx");
  }
  const xml = (path: string): string | null => (files[path] ? strFromU8(files[path]) : null);

  const slidePaths = orderedSlidePaths(xml, Object.keys(files));
  if (slidePaths.length === 0) throw new PptxError("not_pptx");

  const slides: SlideText[] = [];
  for (const path of slidePaths.slice(0, MAX_SLIDES_PER_DECK)) {
    const slideXml = xml(path);
    if (slideXml === null) continue;
    const notesPath = notesPathFor(path, xml);
    const notesXml = notesPath ? xml(notesPath) : null;
    slides.push(readSlide(slides.length + 1, slideXml, notesXml));
  }

  if (!slides.some((s) => s.title !== "" || s.lines.length > 0 || s.notes !== "")) {
    throw new PptxError("no_text");
  }
  return { name: cleanDeckName(name), slides };
}

export function cleanDeckName(fileName: string): string {
  const base = fileName.replace(/\.pptx$/i, "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim();
  return (base || "Deck").slice(0, 80);
}

/** Slide parts in presentation order, falling back to their file numbers. */
function orderedSlidePaths(xml: (path: string) => string | null, paths: string[]): string[] {
  const all = paths
    .filter((p) => /^ppt\/slides\/slide\d+\.xml$/.test(p))
    .sort((a, b) => slideNumber(a) - slideNumber(b));

  const presentation = xml("ppt/presentation.xml");
  const rels = xml("ppt/_rels/presentation.xml.rels");
  if (!presentation || !rels) return all;

  const targets = relationshipTargets(rels);
  const ordered: string[] = [];
  const list = /<p:sldIdLst>([\s\S]*?)<\/p:sldIdLst>/.exec(presentation)?.[1] ?? "";
  for (const match of list.matchAll(/<p:sldId\b[^>]*\br:id="([^"]+)"/g)) {
    const target = targets.get(match[1]);
    if (!target) continue;
    const path = resolvePath("ppt/", target);
    if (all.includes(path) && !ordered.includes(path)) ordered.push(path);
  }
  return ordered.length > 0 ? ordered : all;
}

function slideNumber(path: string): number {
  return Number(/slide(\d+)\.xml$/.exec(path)?.[1] ?? 0);
}

function relationshipTargets(relsXml: string): Map<string, string> {
  const targets = new Map<string, string>();
  for (const match of relsXml.matchAll(/<Relationship\b[^>]*>/g)) {
    const id = /\bId="([^"]+)"/.exec(match[0])?.[1];
    const target = /\bTarget="([^"]+)"/.exec(match[0])?.[1];
    if (id && target) targets.set(id, target);
  }
  return targets;
}

function notesPathFor(slidePath: string, xml: (path: string) => string | null): string | null {
  const rels = xml(slidePath.replace(/slides\/(slide\d+\.xml)$/, "slides/_rels/$1.rels"));
  if (!rels) return null;
  for (const match of rels.matchAll(/<Relationship\b[^>]*>/g)) {
    if (!/\bType="[^"]*\/notesSlide"/.test(match[0])) continue;
    const target = /\bTarget="([^"]+)"/.exec(match[0])?.[1];
    if (target) return resolvePath("ppt/slides/", target);
  }
  return null;
}

function resolvePath(base: string, target: string): string {
  if (target.startsWith("/")) return target.slice(1);
  const parts = base.split("/").filter(Boolean);
  for (const part of target.split("/")) {
    if (part === "..") parts.pop();
    else if (part !== ".") parts.push(part);
  }
  return parts.join("/");
}

function readSlide(index: number, slideXml: string, notesXml: string | null): SlideText {
  // Fields are slide numbers and dates, not course content.
  const xml = slideXml.replace(/<a:fld\b[\s\S]*?<\/a:fld>/g, "");
  const blocks: { at: number; lines: string[]; isTitle: boolean }[] = [];

  for (const match of xml.matchAll(/<p:sp(?:\s[^>]*)?>[\s\S]*?<\/p:sp>/g)) {
    const kind = placeholderType(match[0]);
    if (kind === "sldNum" || kind === "dt" || kind === "ftr") continue;
    const lines = paragraphs(match[0]);
    if (lines.length === 0) continue;
    blocks.push({ at: match.index, lines, isTitle: kind === "title" || kind === "ctrTitle" });
  }
  for (const match of xml.matchAll(/<a:tbl(?:\s[^>]*)?>[\s\S]*?<\/a:tbl>/g)) {
    const rows: string[] = [];
    for (const row of match[0].matchAll(/<a:tr\b[\s\S]*?<\/a:tr>/g)) {
      const cells = [...row[0].matchAll(/<a:tc\b[\s\S]*?<\/a:tc>/g)]
        .map((cell) => paragraphs(cell[0]).join(" "))
        .filter((text) => text !== "");
      if (cells.length > 0) rows.push(cells.join(" | "));
    }
    if (rows.length > 0) blocks.push({ at: match.index, lines: rows, isTitle: false });
  }
  blocks.sort((a, b) => a.at - b.at);

  const title = blocks.find((b) => b.isTitle)?.lines.join(" ") ?? "";
  const lines = capLines(
    blocks.filter((b) => !b.isTitle).flatMap((b) => b.lines),
    MAX_SLIDE_CHARS,
  );
  return { index, title: title.slice(0, 200), lines, notes: notesXml ? readNotes(notesXml) : "" };
}

function readNotes(notesXml: string): string {
  const xml = notesXml.replace(/<a:fld\b[\s\S]*?<\/a:fld>/g, "");
  const lines: string[] = [];
  for (const match of xml.matchAll(/<p:sp(?:\s[^>]*)?>[\s\S]*?<\/p:sp>/g)) {
    if (placeholderType(match[0]) !== "body") continue;
    lines.push(...paragraphs(match[0]));
  }
  return lines.join(" ").slice(0, MAX_SLIDE_CHARS / 2);
}

function placeholderType(shapeXml: string): string | null {
  const ph = /<p:ph\b[^>]*>/.exec(shapeXml)?.[0];
  if (!ph) return null;
  // A placeholder with no type attribute is a body placeholder.
  return /\btype="([^"]+)"/.exec(ph)?.[1] ?? "body";
}

function paragraphs(xml: string): string[] {
  const out: string[] = [];
  for (const match of xml.matchAll(/<a:p>[\s\S]*?<\/a:p>|<a:p\s[^>]*>[\s\S]*?<\/a:p>/g)) {
    const text = match[0]
      .replace(/<a:t\b[^>]*\/>/g, "")
      .replace(/<a:(br|tab)\b[^>]*\/?>/g, " ")
      .replace(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>|<[^>]+>/g, (_, run: string | undefined) => run ?? "");
    const clean = decodeEntities(text).replace(/\s+/g, " ").trim();
    if (clean !== "") out.push(clean);
  }
  return out;
}

function capLines(lines: string[], maxChars: number): string[] {
  const out: string[] = [];
  let used = 0;
  for (const line of lines) {
    if (used + line.length > maxChars) break;
    out.push(line);
    used += line.length;
  }
  return out;
}

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (whole, entity: string) => {
    const lower = entity.toLowerCase();
    if (lower === "amp") return "&";
    if (lower === "lt") return "<";
    if (lower === "gt") return ">";
    if (lower === "quot") return '"';
    if (lower === "apos") return "'";
    const code = lower.startsWith("#x") ? parseInt(lower.slice(2), 16) : parseInt(lower.slice(1), 10);
    return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}

export function deckStats(deck: DeckText): { slides: number; words: number } {
  const words = deck.slides
    .flatMap((s) => [s.title, ...s.lines, s.notes])
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;
  return { slides: deck.slides.length, words };
}
