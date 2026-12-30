import type { IndexEntry } from "./KnowledgeIndexService";

export type ReaderEntry = Pick<IndexEntry, "path" | "title" | "type" | "domain" | "card"> & Partial<Pick<IndexEntry, "headings" | "tags" | "backlinks" | "mtime" | "topic" | "chapter">>;
export interface ReaderDocument {
  path: string;
  title: string;
  summary: string;
  domain: string;
  group: string;
  typed: boolean;
  order: number;
  headings: string[];
  tags: string[];
  mtime: number;
  cardId?: string;
}
export interface ReaderRelation { from: string; to: string; label: string; kind: "typed" | "link" }
export interface ReaderIssue { from: string; target: string; reason: "missing" | "ambiguous" | "unqualified" }
export interface ReaderGroup { name: string; documents: ReaderDocument[]; typedCount: number; color: number }
export interface ReaderDomain { name: string; documents: ReaderDocument[]; groups: ReaderGroup[]; typedCount: number; color: number }
export interface ReaderCatalog { documents: ReaderDocument[]; domains: ReaderDomain[]; relations: ReaderRelation[]; issues: ReaderIssue[]; duplicateCount: number; byPath: Map<string, ReaderDocument>; incident:Map<string,ReaderRelation[]> }
const stripOrder = (value: string) => value.replace(/^\d{1,3}[ .、_-]+/, "").trim();
const stringValue = (value: unknown) => typeof value === "string" ? value.trim() : "";
const orderOf = (a: ReaderDocument,b: ReaderDocument) => Number(b.typed)-Number(a.typed) || a.order-b.order || a.title.localeCompare(b.title,"zh-CN") || a.path.localeCompare(b.path);

/** 只读投影。显式领域优先，Knowledge 目录作为零配置后备；其余普通笔记可在全部笔记中浏览。 */
export function buildReaderCatalog(entries: readonly ReaderEntry[]): ReaderCatalog {
  const byPath = new Map<string, ReaderDocument>(), byScopedId = new Map<string, ReaderDocument[]>(), byId = new Map<string, ReaderDocument[]>();
  const key = (domain: string,id: string) => JSON.stringify([domain,id]);
  for (const entry of entries) {
    if (!entry.path.endsWith(".md") || entry.type === "publishing-draft") continue;
    const parts=entry.path.split("/");
    const inside=parts[0]==="Knowledge";
    const reading=inside&&parts[1]==="Reading";
    if(!inside&&!stringValue(entry.domain)&&!entry.card)continue;
    const domain = stringValue(entry.domain) || (reading ? "阅读项目" : inside && parts.length>3 ? stripOrder(parts[2]) : "待整理");
    const folderGroup = reading&&parts.length>3 ? stripOrder(parts[2]) : inside && parts.length>4 ? stripOrder(parts[3]) : "";
    const chapter=reading ? /^(\d+)[ .、_-]/.exec(parts[parts.length-1]) : null;
    const readingOrder=reading ? entry.type==="reading-project" ? 0 : typeof entry.chapter==="number"&&Number.isSafeInteger(entry.chapter)&&entry.chapter>=0 ? entry.chapter : chapter ? Number(chapter[1]) : Number.MAX_SAFE_INTEGER : Number.MAX_SAFE_INTEGER;
    const group = entry.card?.group || stripOrder(stringValue(entry.topic)) || folderGroup || (entry.type==="concept"?"基础概念":"普通笔记");
    const doc:ReaderDocument={path:entry.path,title:entry.title||parts[parts.length-1]||entry.path,domain,group,typed:!!entry.card,order:entry.card?.order??readingOrder,
      summary:entry.card?.summary||entry.headings?.slice(0,2).join(" · ")||"阅读原始笔记",headings:entry.headings??[],tags:entry.tags??[],mtime:entry.mtime??0,cardId:entry.card?.id};
    byPath.set(entry.path,doc);
    if (doc.cardId) {
      const k=key(doc.domain,doc.cardId);
      byScopedId.set(k,[...(byScopedId.get(k)??[]),doc]);
      byId.set(doc.cardId,[...(byId.get(doc.cardId)??[]),doc]);
    }
  }
  const documents=[...byPath.values()].sort(orderOf), relations:ReaderRelation[]=[], issues:ReaderIssue[]=[], seen=new Set<string>(), typedPairs=new Set<string>();
  const add=(from:string,to:string,label:string,kind:ReaderRelation["kind"])=>{
    if(from===to || !byPath.has(to))return;
    const pair=JSON.stringify([from,to]);
    if(kind==="link"&&typedPairs.has(pair))return;
    const edge=JSON.stringify([from,to,label,kind]); if(seen.has(edge))return;
    seen.add(edge);if(kind==="typed")typedPairs.add(pair);relations.push({from,to,label,kind});
  };
  for(const entry of entries) {
    const doc=byPath.get(entry.path);if(!doc||!entry.card)continue;
    if((byScopedId.get(key(doc.domain,entry.card.id))?.length??0)>1)continue;
    for(const relation of entry.card.relations) {
      // 旧契约为领域内唯一；跨领域必须显式 domain::card_id，不擅自把本地 ID 改成全局。
      const split=relation.target.indexOf("::");
      const targetDomain=split<0?doc.domain:relation.target.slice(0,split).trim();
      const id=split<0?relation.target:relation.target.slice(split+2).trim();
      const candidates=byScopedId.get(key(targetDomain,id))??[];
      if(candidates.length===1)add(doc.path,candidates[0].path,relation.label,"typed");
      else issues.push({from:doc.path,target:relation.target,reason:candidates.length>1?"ambiguous":split<0&&byId.has(id)?"unqualified":"missing"});
    }
  }
  // 只使用 Obsidian 已解析的反链，跨领域链接天然可用，不从文字猜测语义。
  for(const entry of entries) if(byPath.has(entry.path))for(const from of entry.backlinks??[])if(byPath.has(from))add(from,entry.path,"笔记链接","link");
  const byDomain=new Map<string,ReaderDocument[]>();
  for(const doc of documents){const group=byDomain.get(doc.domain);if(group)group.push(doc);else byDomain.set(doc.domain,[doc]);}
  const domains=[...byDomain.entries()].map(([name,docs])=>({name,documents:docs,typedCount:docs.filter(d=>d.typed).length})).sort((a,b)=>Number(a.name==="待整理")-Number(b.name==="待整理")||b.typedCount-a.typedCount||b.documents.length-a.documents.length||a.name.localeCompare(b.name,"zh-CN"))
    .map((domain,color)=>{
      const groups=new Map<string,ReaderDocument[]>();
      for(const doc of domain.documents){const group=groups.get(doc.group);if(group)group.push(doc);else groups.set(doc.group,[doc]);}
      return {...domain,color:color%7,groups:[...groups.entries()].map(([name,docs],index)=>({name,documents:docs,typedCount:docs.filter(d=>d.typed).length,color:index%7}))};
    });
  const incident=new Map<string,ReaderRelation[]>();for(const edge of relations){for(const path of [edge.from,edge.to]){const list=incident.get(path);if(list)list.push(edge);else incident.set(path,[edge]);}}
  return {documents,domains,relations,issues,incident,duplicateCount:[...byScopedId.values()].filter(v=>v.length>1).reduce((n,v)=>n+v.length,0),byPath};
}

export function readerSearch(documents: readonly ReaderDocument[],query:string):ReaderDocument[]{
  const terms=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return documents.filter(doc=>terms.every(term=>[doc.title,doc.summary,doc.domain,doc.group,...doc.headings,...doc.tags].some(s=>s.toLowerCase().includes(term))));
}
export function readerNeighbors(catalog:ReaderCatalog,path:string){
  const grouped=new Map<string,{document:ReaderDocument;labels:string[];edges:ReaderRelation[]}>();
  for(const edge of catalog.incident.get(path)??[]){
    const other=edge.from===path?edge.to:edge.from;
    const doc=catalog.byPath.get(other);if(!doc)continue;
    const item=grouped.get(other)??{document:doc,labels:[],edges:[]};
    const label=edge.from===path?edge.label+" →":"← "+edge.label;
    if(!item.labels.includes(label))item.labels.push(label);
    item.edges.push(edge);grouped.set(other,item);
  }
  return [...grouped.values()].sort((a,b)=>Number(b.edges.some(e=>e.kind==="typed"))-Number(a.edges.some(e=>e.kind==="typed"))||orderOf(a.document,b.document));
}
export interface GroupEdge {from:string;to:string;count:number;labels:string[]}
export function readerGroupEdges(catalog:ReaderCatalog,domain:ReaderDomain):GroupEdge[]{
  const map=new Map<string,GroupEdge>();
  for(const edge of catalog.relations){
    const from=catalog.byPath.get(edge.from),to=catalog.byPath.get(edge.to);
    if(!from||!to||from.domain!==domain.name||to.domain!==domain.name||from.group===to.group)continue;
    const key=JSON.stringify([from.group,to.group]), row=map.get(key)??{from:from.group,to:to.group,count:0,labels:[]};
    row.count++;if(!row.labels.includes(edge.label))row.labels.push(edge.label);map.set(key,row);
  }
  return [...map.values()].sort((a,b)=>b.count-a.count||a.from.localeCompare(b.from)||a.to.localeCompare(b.to));
}
export function readerLearningPath(catalog:ReaderCatalog,documents:readonly ReaderDocument[]){
  const byPath=new Map(documents.map(d=>[d.path,d])), dependencies=new Map(documents.map(d=>[d.path,new Set<string>()]));
  for(const edge of catalog.relations)if(edge.kind==="typed"&&edge.label==="前置"&&byPath.has(edge.from)&&byPath.has(edge.to))dependencies.get(edge.from)?.add(edge.to);
  const remaining=new Set(byPath.keys()),ordered:ReaderDocument[]=[];
  while(remaining.size){
    const next=documents.find(d=>remaining.has(d.path)&&[...(dependencies.get(d.path)??[])].every(p=>!remaining.has(p)));
    if(!next)return {documents:ordered,cyclic:true};
    remaining.delete(next.path);ordered.push(next);
  }
  return {documents:ordered,cyclic:false};
}

/** 最大权重生成森林，仅挑选真实聚合关系，优先覆盖各主题且不画回环重复线。 */
export function coreReaderEdges(groups:readonly string[],edges:readonly GroupEdge[],limit:number):GroupEdge[]{
  const parent=new Map(groups.map(g=>[g,g]));
  function find(x:string):string{const p=parent.get(x)??x;if(p===x)return x;const root=find(p);parent.set(x,root);return root;}
  const result:GroupEdge[]=[];
  const ordered=[...edges].filter(e=>parent.has(e.from)&&parent.has(e.to)).sort((a,b)=>b.count-a.count||a.from.localeCompare(b.from)||a.to.localeCompare(b.to));
  for(const edge of ordered){if(result.length>=limit)break;const a=find(edge.from),b=find(edge.to);if(a===b)continue;parent.set(a,b);result.push(edge);}
  return result;
}
