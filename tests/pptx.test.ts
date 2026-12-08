import { describe, expect, it } from "vitest";
import PptxGenJS from "pptxgenjs";
import { zipSync, strToU8 } from "fflate";
import { cleanDeckName, deckStats, parsePptx, PptxError } from "@/lib/pptx/extract";

async function buildDeck(): Promise<Uint8Array> {
  const pptx = new PptxGenJS();
  const first = pptx.addSlide();
  first.addText("Photosynthèse", { placeholder: "title", x: 0.5, y: 0.3, w: 9, h: 1 });
  first.addText(
    [
      { text: "La chlorophylle absorbe la lumière", options: { bullet: true, breakLine: true } },
      { text: "6 CO2 + 6 H2O → C6H12O6 + 6 O2 & énergie", options: { bullet: true } },
    ],
    { x: 0.5, y: 1.5, w: 9, h: 3 },
  );
  first.addNotes("Insister sur le rôle des chloroplastes.");

  const second = pptx.addSlide();
  second.addText("Phases", { x: 0.5, y: 0.3, w: 9, h: 1 });
  second.addTable(
    [
      [{ text: "Phase" }, { text: "Lieu" }],
      [{ text: "Claire" }, { text: "Thylakoïdes" }],
      [{ text: "Sombre" }, { text: "Stroma" }],
    ],
    { x: 0.5, y: 1.5, w: 9 },
  );
  return new Uint8Array((await pptx.write({ outputType: "arraybuffer" })) as ArrayBuffer);
}

describe("parsePptx", () => {
  it("reads slide text, tables and speaker notes in slide order", async () => {
    const deck = parsePptx("Bio_chapitre_3.pptx", await buildDeck());
    expect(deck.name).toBe("Bio chapitre 3");
    expect(deck.slides).toHaveLength(2);

    const [first, second] = deck.slides;
    expect(first.index).toBe(1);
    const firstText = [first.title, ...first.lines].join("\n");
    expect(firstText).toContain("Photosynthèse");
    expect(firstText).toContain("La chlorophylle absorbe la lumière");
    // XML entities come back as the characters the author typed.
    expect(firstText).toContain("6 CO2 + 6 H2O → C6H12O6 + 6 O2 & énergie");
    expect(first.notes).toContain("chloroplastes");

    expect(second.lines).toContain("Claire | Thylakoïdes");
    expect(second.lines).toContain("Sombre | Stroma");
    expect(deckStats(deck).slides).toBe(2);
    expect(deckStats(deck).words).toBeGreaterThan(15);
  });

  it("rejects a file that is not a PowerPoint", () => {
    expect(() => parsePptx("notes.pptx", strToU8("plain text, not a zip"))).toThrowError(PptxError);
    const zip = zipSync({ "word/document.xml": strToU8("<w:document/>") });
    try {
      parsePptx("essay.pptx", zip);
      expect.unreachable();
    } catch (error) {
      expect((error as PptxError).code).toBe("not_pptx");
    }
  });

  it("reports a deck made only of images", () => {
    const zip = zipSync({
      "ppt/slides/slide1.xml": strToU8("<p:sld><p:cSld><p:spTree><p:pic/></p:spTree></p:cSld></p:sld>"),
    });
    try {
      parsePptx("photos.pptx", zip);
      expect.unreachable();
    } catch (error) {
      expect((error as PptxError).code).toBe("no_text");
    }
  });

  it("follows the presentation's slide order, not the file numbering", () => {
    const slide = (text: string) =>
      strToU8(`<p:sld><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>${text}</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`);
    const zip = zipSync({
      "ppt/presentation.xml": strToU8(
        '<p:presentation><p:sldIdLst><p:sldId id="256" r:id="rId2"/><p:sldId id="257" r:id="rId1"/></p:sldIdLst></p:presentation>',
      ),
      "ppt/_rels/presentation.xml.rels": strToU8(
        '<Relationships><Relationship Id="rId1" Type="x/slide" Target="slides/slide1.xml"/><Relationship Id="rId2" Type="x/slide" Target="slides/slide2.xml"/></Relationships>',
      ),
      "ppt/slides/slide1.xml": slide("shown second"),
      "ppt/slides/slide2.xml": slide("shown first"),
    });
    const deck = parsePptx("reordered.pptx", zip);
    expect(deck.slides.map((s) => s.lines[0])).toEqual(["shown first", "shown second"]);
    expect(deck.slides.map((s) => s.index)).toEqual([1, 2]);
  });

  it("skips slide numbers and empty runs", () => {
    const xml =
      '<p:sld><p:cSld><p:spTree>' +
      '<p:sp><p:nvSpPr><p:nvPr><p:ph type="sldNum"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:fld type="slidenum"><a:t>7</a:t></a:fld></a:p></p:txBody></p:sp>' +
      '<p:sp><p:txBody><a:p><a:r><a:t/></a:r><a:r><a:t>Loi d&apos;Ohm : U = R &#215; I</a:t></a:r><a:br/><a:r><a:t>suite</a:t></a:r></a:p></p:txBody></p:sp>' +
      "</p:spTree></p:cSld></p:sld>";
    const deck = parsePptx("elec.pptx", zipSync({ "ppt/slides/slide1.xml": strToU8(xml) }));
    expect(deck.slides[0].lines).toEqual(["Loi d'Ohm : U = R × I suite"]);
  });

  it("cleans file names into deck names", () => {
    expect(cleanDeckName("CM4__Thermo.PPTX")).toBe("CM4 Thermo");
    expect(cleanDeckName(".pptx")).toBe("Deck");
  });
});
