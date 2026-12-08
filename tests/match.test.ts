import { describe, expect, it } from "vitest";
import { judge, normalizeAnswer } from "@/lib/game/match";

const verdict = (input: string, ...accept: string[]) => judge(input, accept).verdict;

describe("normalizeAnswer", () => {
  it("ignores case, accents, punctuation, articles and spaces", () => {
    expect(normalizeAnswer("  La Rétro-propagation ")).toBe("retropropagation");
    expect(normalizeAnswer("l'apprentissage supervisé")).toBe("apprentissagesupervise");
    expect(normalizeAnswer("The Rate of Learning")).toBe("ratelearning");
    expect(normalizeAnswer("C++")).toBe("c++");
  });

  it("keeps an answer that is only an article", () => {
    expect(normalizeAnswer("A")).toBe("a");
  });
});

describe("judge", () => {
  it("accepts the answer however it is cased or accented", () => {
    expect(verdict("retropropagation", "Rétropropagation")).toBe("correct");
    expect(verdict("LA DESCENTE DE GRADIENT", "descente de gradient")).toBe("correct");
    expect(verdict("back propagation", "backpropagation")).toBe("correct");
    expect(verdict("k means", "k-means")).toBe("correct");
  });

  it("forgives small typos, more of them in longer answers", () => {
    expect(verdict("gradiant", "gradient")).toBe("correct");
    expect(verdict("overfiting", "overfitting")).toBe("correct");
    expect(verdict("regularisaton", "régularisation")).toBe("correct");
    expect(verdict("graident", "gradient")).toBe("correct");
    expect(verdict("normalizatoin", "normalisation")).toBe("correct");
    expect(verdict("normalizzatoin", "normalisation")).toBe("close");
    expect(verdict("file", "pile")).toBe("wrong");
    expect(verdict("relu", "ReLU")).toBe("correct");
  });

  it("says when an answer is close but not there", () => {
    expect(verdict("gradint dscent", "gradient descent")).toBe("correct");
    expect(verdict("gradnt dscnt", "gradient descent")).toBe("close");
    expect(verdict("gradient", "descente de gradient")).toBe("close");
    expect(verdict("régression logistique", "régression")).toBe("close");
  });

  it("does not take a short word or an acronym for another", () => {
    expect(verdict("UDP", "TCP")).toBe("wrong");
    expect(verdict("TCQ", "TCP")).toBe("wrong");
    expect(verdict("tcp", "TCP")).toBe("correct");
    expect(verdict("LSTN", "LSTM")).not.toBe("correct");
  });

  it("does not take a word for its opposite", () => {
    expect(verdict("supervised", "unsupervised")).toBe("wrong");
    expect(verdict("unsupervised", "supervised")).toBe("wrong");
    expect(verdict("symétrique", "asymétrique")).toBe("wrong");
    expect(verdict("overfitting", "underfitting")).toBe("wrong");
    expect(verdict("sous-apprentissage", "sur-apprentissage")).toBe("wrong");
    expect(verdict("macroéconomie", "microéconomie")).toBe("wrong");
    expect(verdict("apprentissage non supervisé", "apprentissage supervisé")).toBe("wrong");
    expect(verdict("apprentissage supervisé", "apprentissage non supervisé")).toBe("wrong");
    expect(verdict("nonsupervisé", "non supervisé")).toBe("correct");
    expect(verdict("unsupervised learning", "supervised learning")).toBe("wrong");
    expect(verdict("O(n)", "O(log n)")).toBe("wrong");
  });

  it("still forgives a typo that happens to look like a prefix", () => {
    expect(verdict("aprentissage", "apprentissage")).toBe("correct");
    expect(verdict("imformation", "information")).toBe("correct");
    expect(verdict("unsupervized", "unsupervised")).toBe("correct");
  });

  it("compares numbers as numbers", () => {
    expect(verdict("32", "32")).toBe("correct");
    expect(verdict("33", "32")).toBe("wrong");
    expect(verdict("32 bits", "32")).toBe("correct");
    expect(verdict("32", "32 bits")).toBe("correct");
    expect(verdict("32 bytes", "32 bits")).toBe("close");
    expect(verdict("10935", "10 935")).toBe("correct");
    expect(verdict("10,935 m", "10935")).toBe("correct");
    expect(verdict("3.14", "3,14")).toBe("correct");
    expect(verdict("314", "3,14")).toBe("wrong");
    expect(verdict("trois", "3")).toBe("correct");
    expect(verdict("seven", "7")).toBe("correct");
  });

  it("keeps the digits of a name exact", () => {
    expect(verdict("IPv6", "IPv4")).toBe("wrong");
    expect(verdict("ipv4", "IPv4")).toBe("correct");
    expect(verdict("3NF", "2NF")).toBe("wrong");
  });

  it("accepts any listed form, such as a translation or a short form", () => {
    const accept = ["surapprentissage", "sur-apprentissage", "overfitting"];
    expect(judge("Overfitting", accept)).toEqual({ verdict: "correct", matched: "overfitting" });
    expect(judge("sur apprentisage", accept).verdict).toBe("correct");
    expect(judge("le pacifique", ["océan Pacifique", "Pacifique", "Pacific"]).verdict).toBe("correct");
    expect(judge("pacific ocean", ["océan Pacifique", "Pacifique", "Pacific Ocean"]).verdict).toBe("correct");
  });

  it("rejects an empty or unrelated answer", () => {
    expect(verdict("", "gradient")).toBe("wrong");
    expect(verdict("   ", "gradient")).toBe("wrong");
    expect(verdict("bananas", "gradient")).toBe("wrong");
  });
});
