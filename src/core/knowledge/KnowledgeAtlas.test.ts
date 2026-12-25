import { describe, expect, it } from "vitest";
import { atlasDomains, projectAtlas, suggestedPath } from "./KnowledgeAtlas";
import { parseCardMetadata } from "./KnowledgeCards";

function entry(id: string, group: string, relations: string[] = [], domain = "测试") {
  return { path: id + ".md", title: id, domain, card: parseCardMetadata({ type: "concept", knowledge_card: true, card_version: 1, card_id: id, card_group: group, card_summary: id, card_relations: relations }) };
}
describe("知识工作台派生投影", () => {
  it("聚合实际关系、忽略悬空并报告缺失，按领域隔离", () => {
    const entries = [entry("a","甲",["前置|b","协作|c","前置|missing"]),entry("b","乙"),entry("c","乙"),entry("d","甲",[],"其他")];
    const atlas = projectAtlas(entries, "测试");
    expect(atlas.groups.map(g => g.cards.length)).toEqual([1,2]);
    expect(atlas.connections).toEqual([{ from:"甲",to:"乙",count:2 }]);
    expect(atlas.relations).toBe(2);
    expect(atlas.missing).toBe(1);
    expect(atlasDomains(entries)).toEqual(["其他","测试"].sort((a,b)=>a.localeCompare(b)));
  });
  it("改名路径不影响稳定 ID；更新后无需重建静态地图", () => {
    const a = entry("a","甲",["前置|b"]), b = entry("b","乙");
    expect(projectAtlas([a,b],"测试").relations).toBe(1);
    expect(projectAtlas([a,{...b,path:"new.md"}],"测试").relations).toBe(1);
    expect(projectAtlas([a],"测试").missing).toBe(1);
    expect(projectAtlas([a,b,{...b,path:"copy.md"}],"测试").duplicateCount).toBe(2);
  });
  it("建议路径尊重前置，不把循环当作完整路径", () => {
    const cards = projectAtlas([entry("a","甲",["前置|b"]),entry("b","乙")],"测试").cards;
    expect(suggestedPath(cards).cards.map(c=>c.id)).toEqual(["b","a"]);
    const cycle = projectAtlas([entry("a","甲",["前置|b"]),entry("b","乙",["前置|a"])],"测试");
    expect(suggestedPath(cycle.cards)).toEqual({cards:[],cyclic:true});
  });
});
