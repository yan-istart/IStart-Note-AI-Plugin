import { describe,it,expect } from "vitest";
import { addCardProperties,draftSummary,validKnowledgePathPart } from "./KnowledgeMigration";
describe("旧领域批量预览基础契约",()=>{
  it("从已有笔记选取真实原文，跳过元数据、标题和代码",()=>{
    const raw="---\ntype: concept\n---\n# 主题\n\n```js\nprivateCode();\n```\n> [!abstract] 定义\n> 使用权威系统查询实时库存，不使用模型记忆。";
    expect(draftSummary(raw)).toBe("使用权威系统查询实时库存，不使用模型记忆。");
    expect(draftSummary("# 只有标题\n")).toBe("");
  });
  it("防止无效目录段，同时保留中文命名",()=>{
    expect(validKnowledgePathPart("分布式系统")).toBe(true);
    for(const value of ["../x","a/b","..","a\\b","a:b","","a\n"])expect(validKnowledgePathPart(value)).toBe(false);
  });
  it("属性更新保留其他元数据与 cssclasses，并保持幂等",()=>{
    const fm:Record<string,unknown>={tags:["java"],cssclasses:["existing"],custom:42};
    addCardProperties(fm,{knowledge_card:true});addCardProperties(fm,{knowledge_card:true});
    expect(fm).toEqual({tags:["java"],cssclasses:["existing","istart-kc-note"],custom:42,knowledge_card:true});
  });
});
