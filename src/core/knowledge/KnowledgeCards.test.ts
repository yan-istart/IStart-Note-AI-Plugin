import { describe, it, expect } from "vitest";
import { parseCardMetadata, cardCatalog, filterCards, relatedCards } from "./KnowledgeCards";
const from = (id: string, order: number, relations: string[] = []) => ({
  path: id + ".md", title: id, domain: "AI",
  card: parseCardMetadata({ type: "concept", knowledge_card: true, card_version: 1, card_id: id, card_group: "RAG", card_summary: "检索 " + id, card_order: order, card_relations: relations }),
});
describe("visual knowledge card model", () => {
  it("requires an explicitly opted-in concept and supported schema", () => {
    expect(parseCardMetadata({ type: "concept" })).toBeUndefined();
    expect(parseCardMetadata({ type: "concept", knowledge_card: true, card_version: 2 })).toBeUndefined();
  });
  it("parses valid typed links; strips self, malformed and exact duplicates", () => {
    const card = from("A", 1, ["前置|B", "前置|B", "协作|A", "坏", "a|b|c", " |C"]).card;
    expect(card?.relations).toEqual([{ label: "前置", target: "B" }]);
  });
  it("scopes by domain and sorts by stable display order", () => {
    expect(cardCatalog([from("B", 2), {...from("C", 0), domain: "Other"}, from("A", 1)], "AI").map(c => c.id)).toEqual(["A","B"]);
  });
  it("does not resolve ambiguous duplicate ids", () => {
    expect(cardCatalog([from("A", 1), {...from("A", 2), path: "copy.md"}], "AI")).toEqual([]);
  });
  it("finds both outgoing and incoming typed links and ignores missing targets", () => {
    const cards = cardCatalog([from("A",1,["前置|B","缺失|D"]),from("B",2),from("C",3,["协作|A"])],"AI");
    expect(relatedCards(cards, "A").map(r => [r.card.id,r.label,r.direction])).toEqual([["B","前置","out"],["C","协作","in"]]);
    expect(relatedCards(cards, "absent")).toEqual([]);
  });
  it("filters case-insensitive multi-term search and selected groups", () => {
    const cards = cardCatalog([from("Alpha",1),from("Beta",2)],"AI");
    expect(filterCards(cards,"alpha 检索","RAG").map(c => c.id)).toEqual(["Alpha"]);
    expect(filterCards(cards,"","missing")).toEqual([]);
  });
});
