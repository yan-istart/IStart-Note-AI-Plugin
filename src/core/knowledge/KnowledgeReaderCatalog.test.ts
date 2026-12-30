import {describe,it,expect} from "vitest";
import {buildReaderCatalog,readerGroupEdges,readerNeighbors,readerLearningPath,readerSearch,coreReaderEdges,type ReaderEntry} from "./KnowledgeReaderCatalog";
import {parseCardMetadata} from "./KnowledgeCards";
function entry(id:string,domain:string,group:string,relations:string[]=[],path=id+".md"):ReaderEntry{
 return {path,title:id,domain,type:"concept",card:parseCardMetadata({type:"concept",knowledge_card:true,card_version:1,card_id:id,card_group:group,card_summary:id,card_relations:relations})};
}
describe("知识阅读器只读投影",()=>{
 it("普通笔记无需登记；目录自动产生领域主题、元数据优先，检索标题与目录",()=>{
   const input:ReaderEntry[]=[entry("a","AI","甲"),{path:"Knowledge/Concepts/经济学/01 货币/货币.md",title:"货币",type:"concept",domain:undefined},{path:"Knowledge/Notes/other.md",title:"无归类",domain:undefined,type:undefined},{path:"Knowledge/Notes/经济学/投资/市场.md",title:"市场",type:"note",domain:"金融",topic:"市场主题"}];
   const result=buildReaderCatalog(input);expect(result.domains.map(d=>d.name)).toContain("经济学");
   expect(result.byPath.get(input[1].path)).toMatchObject({domain:"经济学",group:"货币",typed:false});
   expect(result.byPath.get("Knowledge/Notes/other.md")?.domain).toBe("待整理");
   expect(readerSearch(result.documents,"市场主题").map(d=>d.title)).toEqual(["市场"]);
   expect(input[1].card).toBeUndefined();
 });
 it("阅读项目按书与章节归类，不将一本书误判成知识领域",()=>{
   const entries:ReaderEntry[]=[
     {path:"Knowledge/Reading/货币金融学/货币.md",title:"货币",type:"reading-note",domain:undefined,chapter:10},
     {path:"Knowledge/Reading/货币金融学/99-银行.md",title:"银行",type:"reading-note",domain:undefined,chapter:2},
     {path:"Knowledge/Reading/货币金融学/_索引.md",title:"货币金融学",type:"reading-project",domain:undefined},
     {path:"Knowledge/Reading/数学之美/01-信息论.md",title:"信息论",type:"reading-note",domain:undefined},
   ];
   const catalog=buildReaderCatalog(entries);
   expect(catalog.domains.map(d=>d.name)).toEqual(["阅读项目"]);
   expect(catalog.domains[0].groups.find(g=>g.name==="货币金融学")?.documents.map(d=>d.title)).toEqual(["货币金融学","银行","货币"]);
   expect(catalog.domains[0].groups.map(g=>g.name)).toContain("数学之美");
 });
 it("同域 ID 重复不误连；新跨领域语法明确目标，未限定的旧 ID 保留诊断",()=>{
   const a=entry("a","AI","甲",["前置|b","协作|数据::c","协作|c","对比|missing","对比|dup"]);
   const list=[a,entry("b","AI","乙"),entry("b","数据","甲",[],"b-other.md"),entry("c","数据","甲"),entry("dup","AI","甲",[],"dup1.md"),entry("dup","AI","乙",[],"dup2.md")];
   const result=buildReaderCatalog(list);
   expect(result.duplicateCount).toBe(2);
   expect(result.issues.map(x=>x.reason)).toEqual(["unqualified","missing","ambiguous"]);
   expect(readerNeighbors(result,a.path).map(x=>x.document.path).sort()).toEqual(["b.md","c.md"]);
   expect(readerGroupEdges(result,result.domains.find(d=>d.name==="AI")!)).toEqual([{from:"甲",to:"乙",count:1,labels:["前置"]}]);
 });
 it("链接使用已解析反链，不将普通链接变成前置；修改、删除、重命名可重投影",()=>{
   const a=entry("a","AI","甲",["前置|b"]), b=entry("b","AI","乙");
   const plain:ReaderEntry={path:"Knowledge/Notes/plain.md",title:"普通笔记",domain:"新领域",type:"note",backlinks:[a.path]};
   let result=buildReaderCatalog([a,b,plain]);
   expect(readerNeighbors(result,a.path).length).toBe(2);
   expect(readerLearningPath(result,[result.byPath.get(a.path)!,result.byPath.get(b.path)!]).documents.map(d=>d.title)).toEqual(["b","a"]);
   result=buildReaderCatalog([a,{...b,path:"renamed.md"},plain]);expect(readerNeighbors(result,a.path).find(n=>n.document.title==="b")?.document.path).toBe("renamed.md");
   expect(buildReaderCatalog([a,plain]).issues[0].reason).toBe("missing");
 });
 it("全景连线覆盖真实主题，不重复双向高密度边或虚构连线",()=>{
   const edges=[{from:"A",to:"B",count:12,labels:["协作"]},{from:"B",to:"A",count:10,labels:["协作"]},{from:"B",to:"C",count:2,labels:["组成"]},{from:"C",to:"A",count:1,labels:["对比"]}];
   expect(coreReaderEdges(["A","B","C","D"],edges,3)).toEqual([edges[0],edges[2]]);
 });
 it("循环前置关系不会伪装成确定路径",()=>{
   const result=buildReaderCatalog([entry("a","AI","甲",["前置|b"]),entry("b","AI","甲",["前置|a"])]);
   expect(readerLearningPath(result,result.documents)).toEqual({documents:[],cyclic:true});
 });
});
