import { describe,it,expect } from "vitest";
import { adaptCardMarkdown, parseVisualBlock, suggestVisualBlock, visualFence } from "./VisualBlocks";
const make = (type:string, data:object) => JSON.stringify({version:1,type,title:"示例",...data});
describe("通用图表契约",()=>{
  it.each(["flow","timeline","layers","steps"])("支持 %s 组件",type=>expect(parseVisualBlock(make(type,{items:[{label:"a",detail:"b"}]})).ok).toBe(true));
  it.each(["definition","formula","warning"])("支持 %s 文本组件",type=>expect(parseVisualBlock(make(type,{text:"示意"})).ok).toBe(true));
  it("接受比较矩阵、排序、柱状和折线",()=>{
    expect(parseVisualBlock(make("compare",{columns:["甲","乙"],rows:[["a","b"]]})).ok).toBe(true);
    expect(parseVisualBlock(make("ranking",{before:["a","b"],after:["b","a"],note:"示意"})).ok).toBe(true);
    expect(parseVisualBlock(make("bars",{unit:"ms",values:[{label:"a",value:0}],note:"示意"})).ok).toBe(true);
    expect(parseVisualBlock(make("line",{unit:"ms",values:[{label:"a",value:-2}],note:"示意"})).ok).toBe(true);
  });
  it("拒绝不完整、未知版本、非有限数值、负柱状和错列矩阵",()=>{
    for(const input of ["{","null",make("html",{text:"<script>"}),make("compare",{columns:["甲","乙"],rows:[["a"]]}),make("bars",{unit:"ms",values:[{label:"a",value:-1}],note:"示意"}),make("ranking",{before:["a","b"],after:["a","a"],note:"示意"}),'{"version":2,"type":"flow","title":"x","items":[]}']) expect(parseVisualBlock(input).ok).toBe(false);
  });
  it("限制超大输入，安全地编码 Markdown fence",()=>{
    expect(parseVisualBlock(" ".repeat(24001)).ok).toBe(false);
    const b = parseVisualBlock(make("definition",{text:"```"}));
    expect(b.ok).toBe(true);
    if(b.ok) expect(visualFence(b.block)).toContain("\\u0060");
  });
  it("线性 Mermaid 可由旧笔记无损实时派生，分支与自定义样式保留",()=>{
    const original = '```mermaid\nflowchart LR\nA["甲"]\nB["乙"]\nA --> B\n```';
    const changed = adaptCardMarkdown(original);
    expect(changed).toContain("istart-visual");
    expect(changed).toContain("甲");
    const branch = '```mermaid\nflowchart LR\nA["甲"]\nB["乙"]\nC["丙"]\nA --> B\nA --> C\n```';
    expect(adaptCardMarkdown(branch)).toBe(branch);
  });
});

describe("本地文本图表化", () => {
  it("保留普通文本，不猜测流程或数据", () => {
    expect(suggestVisualBlock("库存实时变化，查询 ERP。")).toEqual({version:1,type:"definition",title:"原文摘要区",text:"库存实时变化，查询 ERP。"});
  });
  it("将编号与结构化对照转换为可读组件", () => {
    expect(suggestVisualBlock("1. 召回\n2. 精排").type).toBe("steps");
    expect(suggestVisualBlock("| 概念 | 作用 |\n| --- | --- |\n| RAG | 检索 |").type).toBe("compare");
  });
  it("不把不规则表格或空值视为有效图表", () => {
    expect(suggestVisualBlock("| 概念 | 作用 |\n| --- | --- |\n| RAG |").type).toBe("definition");
    expect(parseVisualBlock(JSON.stringify(suggestVisualBlock(""))).ok).toBe(true);
  });
});
