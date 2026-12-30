import { Component, ItemView, MarkdownRenderer, Notice, setIcon, TFile, type WorkspaceLeaf } from "obsidian";
import type DeepSeekPlugin from "../../main";
import { buildReaderCatalog, readerSearch, readerNeighbors, readerGroupEdges, readerLearningPath, coreReaderEdges,
  type ReaderCatalog, type ReaderDomain, type ReaderDocument, type ReaderGroup } from "../../core/knowledge/KnowledgeReaderCatalog";
import { adaptCardMarkdown } from "../../core/knowledge/VisualBlocks";
import { BatchCardSetupModal } from "./BatchCardSetupModal";
import { CardSetupModal } from "./KnowledgeStudioActions";
import { mountReaderGraph, type ReaderGraphNode, type ReaderGraphEdge } from "./ReaderGraph";

export const KNOWLEDGE_STUDIO_VIEW = "istart-knowledge-studio";
type Mode = "topics"|"cards"|"path"|"relations";
type Route={kind:"home"|"domain"|"topic"|"detail"|"all"|"favorites"|"learn";domain?:string;group?:string;path?:string;mode?:Mode;query?:string;typedOnly?:boolean;cardId?:string};
const icons=["network","cpu","layers","database","brain","route","shield-check"];
const pageSize=40;

/** 原有 ItemView 的替换展示层：笔记/关系仍由统一索引提供。 */
export class KnowledgeStudioPanel extends Component {
  private route:Route={kind:"home"};
  private studioHistory:{route:Route;scroll:number}[]=[];
  private catalog?:ReaderCatalog;
  private renderOwner?:Component;
  private generation=0;
  private timer?:number;
  private measure?:ResizeObserver;
  private mountCleanups:(()=>void)[]=[];
  private studioOpened=false;
  private main?:HTMLElement;
  private narrow=true;
  private showAllDomains=false;
  constructor(private contentEl:HTMLElement,private plugin:DeepSeekPlugin){super();}
  private get app(){return this.plugin.app;}
  onload():void{this.ensureMounted();}
  ensureMounted():void{
    if(this.studioOpened&&this.contentEl.querySelector(".istart-s-shell"))return;
    if(this.studioOpened){this.renderStudio();return;}
    this.studioOpened=true;this.contentEl.addClass("istart-reader");
    this.narrow=this.contentEl.clientWidth<850;
    const queue=()=>{
      this.catalog=undefined;
      if(!this.studioOpened||this.timer!==undefined)return;
      this.timer=window.setTimeout(()=>{this.timer=undefined;if(this.studioOpened)this.renderStudio(true);},100);
    };
    this.registerEvent(this.app.metadataCache.on("changed",queue));
    this.registerEvent(this.app.metadataCache.on("resolved",queue));
    this.registerEvent(this.app.vault.on("rename",queue));
    this.registerEvent(this.app.vault.on("delete",queue));
    this.app.workspace.onLayoutReady(queue);
    if(typeof ResizeObserver!=="undefined"){
      this.measure=new ResizeObserver(()=>{
        const narrow=this.contentEl.clientWidth<850;
        if(narrow!==this.narrow){this.narrow=narrow;this.renderStudio(true);}
      });this.measure.observe(this.contentEl);
    }
    this.renderStudio();
  }
  onunload():void{
    this.studioOpened=false;if(this.timer!==undefined)window.clearTimeout(this.timer);this.timer=undefined;
    this.measure?.disconnect();this.clearRender();this.contentEl.removeClass("istart-reader");this.contentEl.empty();
  }
  private clearRender():void{
    this.generation++;for(const dispose of this.mountCleanups.splice(0))dispose();
    if(this.renderOwner)this.removeChild(this.renderOwner);this.renderOwner=undefined;
  }
  private getCatalog():ReaderCatalog{return this.catalog??(this.catalog=buildReaderCatalog(this.plugin.knowledgeIndex.getAll()));}
  private scroll():number{return this.main?.scrollTop??0;}
  private go(route:Route):void{
    this.studioHistory.push({route:{...this.route},scroll:this.scroll()});
    if(this.studioHistory.length>60)this.studioHistory.shift();
    this.route=route;this.renderStudio();
  }
  private back():void{
    const last=this.studioHistory.pop();
    this.route=last?.route??{kind:"home"};this.renderStudio();
    if(this.main)this.main.scrollTop=last?.scroll??0;
  }
  private home():void{this.studioHistory=[];this.route={kind:"home"};this.renderStudio();}
  selectDomain(domain:string):void{
    if(!domain){this.home();return;}
    if(this.route.kind==="domain"&&this.route.domain===domain){this.renderStudio();return;}
    this.go({kind:"domain",domain,mode:"topics",typedOnly:true});
  }
  private open(document:ReaderDocument):void{this.go({kind:"detail",domain:document.domain,group:document.group,path:document.path,cardId:document.cardId});}
  private openGroup(domain:ReaderDomain,group:ReaderGroup):void{this.go({kind:"topic",domain:domain.name,group:group.name,typedOnly:group.typedCount>0});}
  private icon(root:HTMLElement,name:string,cls="kr-icon"):HTMLElement{
    const el=root.createSpan({cls,attr:{"aria-hidden":"true"}});setIcon(el,name);return el;
  }
  private btn(root:HTMLElement,label:string,run:()=>void,cls="kr-button",icon?:string):HTMLButtonElement{
    const button=root.createEl("button",{cls,attr:{type:"button","aria-label":label}});
    if(icon)this.icon(button,icon);button.createSpan({text:label});button.addEventListener("click",run);return button;
  }
  private heading(root:HTMLElement,caption:string,heading:string,detail?:string):void{
    const hero=root.createDiv({cls:"kr-heading"});
    hero.createDiv({cls:"kr-eyebrow",text:caption});hero.createEl("h1",{text:heading});
    if(detail)hero.createEl("p",{cls:"kr-muted",text:detail});
  }
  private bar(root:HTMLElement,title:string,subtitle?:string):HTMLElement{
    const h=root.createDiv({cls:"kr-section-head"});h.createEl("h2",{text:title});if(subtitle)h.createSpan({cls:"kr-muted",text:subtitle});return h;
  }
  private empty(root:HTMLElement,title:string,description:string):void{
    const el=root.createDiv({cls:"kr-empty"});this.icon(el,"book-open");el.createEl("strong",{text:title});el.createEl("p",{text:description,cls:"kr-muted"});
  }
  private search(root:HTMLElement,label:string,onSearch:(query:string)=>void,initial=""):HTMLInputElement{
    const row=root.createDiv({cls:"kr-search"});this.icon(row,"search");
    const input=row.createEl("input",{attr:{type:"search",placeholder:label,"aria-label":label}});
    input.value=initial;input.addEventListener("input",()=>onSearch(input.value));return input;
  }
  private favorites():string[]{const raw=this.plugin.settings?.knowledgeReaderFavorites;return Array.isArray(raw)?raw.filter(p=>typeof p==="string"):[];}
  private toggleFavorite(doc:ReaderDocument,button:HTMLButtonElement):void{
    if(!this.plugin.settings)return;
    const old=this.favorites(),next=old.includes(doc.path)?old.filter(p=>p!==doc.path):[...old,doc.path];
    this.plugin.settings.knowledgeReaderFavorites=next;
    button.setAttribute("aria-pressed",String(next.includes(doc.path)));
    button.setText(next.includes(doc.path)?"已收藏":"收藏");
    void this.plugin.saveSettings().catch(error=>{this.plugin.settings.knowledgeReaderFavorites=old;new Notice("收藏保存失败："+String(error));this.renderStudio(true);});
  }
  private renderStudio(preserveScroll=false):void{
    if(!this.studioOpened)return;
    const position=preserveScroll?this.scroll():0;this.clearRender();
    const catalog=this.getCatalog(),root=this.contentEl;root.empty();
    const shell=root.createDiv({cls:"istart-s-shell kr-shell"});shell.toggleClass("kr-narrow",this.narrow);
    shell.toggleClass("kr-detail",this.route.kind==="detail");
    shell.toggleClass("kr-home",this.route.kind==="home");
    const nav=shell.createEl("nav",{cls:"kr-nav",attr:{"aria-label":"知识导航"}});
    this.renderNavigation(nav,catalog);
    const main=shell.createEl("main",{cls:"kr-main"});this.main=main;
    const top=main.createDiv({cls:"kr-top"});
    if(this.route.kind!=="home")this.btn(top,"返回",()=>this.back(),"kr-back","chevron-left");
    else this.icon(top,"book-open","kr-logo");
    top.createSpan({cls:"kr-brand",text:this.route.kind==="home"?"启点知识":this.route.kind==="detail"?(this.route.group??"知识详情"):this.route.kind==="domain"?"知识领域":this.route.domain??"知识工作台"});
    const spacer=top.createDiv({cls:"kr-spacer"});spacer.setAttribute("aria-hidden","true");
    if(this.route.kind!=="home")this.btn(top,"知识首页",()=>this.home(),"kr-icon-button","layout-grid");
    this.btn(top,"新增知识",()=>new CardSetupModal(this.app,this.plugin.knowledgeIndex,undefined,this.route.domain??"",this.route.group??"",d=>this.selectDomain(d)).open(),"kr-add","plus");
    const aside=shell.createEl("aside",{cls:"kr-aside"});
    switch(this.route.kind){
      case "home":this.renderHome(main,catalog,aside);break;
      case "all":this.renderCollection(main,catalog.documents.filter(d=>!this.route.typedOnly||d.typed),this.route.typedOnly?"知识卡":"全部笔记",this.route.typedOnly?"已登记的知识卡":"原始笔记与知识卡，无需登记即可阅读");break;
      case "favorites":this.renderCollection(main,catalog.documents.filter(d=>this.favorites().includes(d.path)),"我的收藏","在详情页收藏常读知识");break;
      case "learn":this.renderLearningHome(main,catalog);break;
      case "domain":{
        const domain=catalog.domains.find(d=>d.name===this.route.domain);
        if(!domain){this.heading(main,"KNOWLEDGE DOMAIN",this.route.domain??"领域");this.empty(main,"暂无知识卡","新增笔记后将自动出现。");break;}
        this.renderDomain(main,aside,catalog,domain);break;}
      case "topic":{
        const domain=catalog.domains.find(d=>d.name===this.route.domain),group=domain?.groups.find(g=>g.name===this.route.group);
        if(domain&&group)this.renderTopic(main,aside,catalog,domain,group);
        else this.empty(main,"主题已移动","返回领域查看最新目录。");break;}
      case "detail":{
        let doc=catalog.byPath.get(this.route.path??"");
        if(!doc&&this.route.cardId){const matches=catalog.documents.filter(d=>d.domain===this.route.domain&&d.cardId===this.route.cardId);if(matches.length===1)doc=matches[0];}
        if(doc)this.renderDetail(main,aside,catalog,doc);
        else this.empty(main,"笔记已移动或删除","请返回知识首页重新定位。");break;}
    }
    this.renderBottom(shell);
    if(this.main)this.main.scrollTop=position;
  }
  private renderNavigation(nav:HTMLElement,catalog:ReaderCatalog):void{
    const header=nav.createDiv({cls:"kr-nav-header"});this.icon(header,"book-open","kr-logo");header.createEl("strong",{text:"启点知识"});
    this.btn(nav,"知识首页",()=>this.home(),"kr-nav-link"+(this.route.kind==="home"?" is-active":""),"layout-grid");
    nav.createDiv({cls:"kr-nav-section",text:"知识领域"});
    for(const domain of catalog.domains.slice(0,12)){
      const b=this.btn(nav,domain.name,()=>this.selectDomain(domain.name),"kr-nav-link"+(this.route.domain===domain.name?" is-active":""),icons[domain.color]);
      b.createSpan({cls:"kr-nav-count",text:String(domain.typedCount||domain.documents.length)});
    }
    if(catalog.domains.length>12)this.btn(nav,"查看全部领域",()=>{this.showAllDomains=true;this.home();},"kr-nav-link","list");
    nav.createDiv({cls:"kr-nav-section",text:"浏览方式"});
    this.btn(nav,"全部普通笔记",()=>this.go({kind:"all"}),"kr-nav-link","folder-open");
    this.btn(nav,"学习路径",()=>this.go({kind:"learn"}),"kr-nav-link","route");
    this.btn(nav,"收藏知识",()=>this.go({kind:"favorites"}),"kr-nav-link","bookmark");
    this.btn(nav,"批量登记概念",()=>new BatchCardSetupModal(this.plugin).open(),"kr-nav-link","file-plus");
    nav.createDiv({cls:"kr-nav-footer",text:"本地 Markdown · 无需联网阅读"});
  }
  private renderBottom(shell:HTMLElement):void{
    const nav=shell.createEl("nav",{cls:"kr-bottom",attr:{"aria-label":"知识工作台快捷导航"}});
    if(this.route.kind==="detail"){
      nav.addClass("kr-detail-bottom");
      const doc=this.getCatalog().byPath.get(this.route.path??"");
      if(doc?.typed)this.btn(nav,"学习路径",()=>this.go({kind:"domain",domain:this.route.domain,mode:"path"}),"kr-bottom-tab","route");
      else this.btn(nav,"返回主题",()=>this.go({kind:"topic",domain:this.route.domain,group:this.route.group,typedOnly:false}),"kr-bottom-tab","chevron-left");
      const path=this.route.path;
      if(path)this.btn(nav,"打开原文",()=>{void this.app.workspace.openLinkText(path,path,true).catch(error=>new Notice(String(error)));},"kr-primary","external-link");
      return;
    }
    for(const [id,label,icon,run] of [
      ["home","全景","layout-grid",()=>this.home()],["learn","学习","route",()=>this.go({kind:"learn"})],["favorites","收藏","bookmark",()=>this.go({kind:"favorites"})]
    ] as const){const b=this.btn(nav,label,run,"kr-bottom-tab",icon);b.toggleClass("is-active",this.route.kind===id||(id==="home"&&["domain","topic","detail"].includes(this.route.kind)));}
  }
  private renderHome(main:HTMLElement,catalog:ReaderCatalog,aside:HTMLElement):void{
    const count=catalog.documents.filter(d=>d.typed).length;
    this.heading(main,"KNOWLEDGE LIBRARY","我的知识地图",count+" 张已登记知识卡 · "+catalog.documents.length+" 篇笔记");
    const results=main.createDiv({cls:"kr-home-search-results"});
    const normal=main.createDiv({cls:"kr-home-body"});
    const input=this.search(main,"搜索概念、笔记或主题",query=>{
      results.empty();normal.toggleClass("kr-hidden",!!query.trim());results.toggleClass("kr-hidden",!query.trim());
      if(query.trim())this.renderDocumentList(results,readerSearch(catalog.documents,query),query);
    });
    main.insertBefore(input.parentElement??input,results);results.addClass("kr-hidden");
    this.bar(normal,"知识领域",catalog.domains.length+" 个领域");
    const featured=catalog.domains.find(d=>d.typedCount>0)??catalog.domains[0];
    if(featured){
      const b=normal.createEl("button",{cls:"kr-feature",attr:{type:"button"}});
      b.createSpan({cls:"kr-feature-meta",text:featured.typedCount+" 张知识卡 · "+featured.groups.filter(g=>g.typedCount>0).length+" 个知识卡主题"});
      b.createEl("strong",{text:featured.name});b.createSpan({text:"探索核心知识 →",cls:"kr-feature-action"});this.icon(b,"network","kr-feature-mark");
      b.addEventListener("click",()=>this.selectDomain(featured.name));
    }
    const domains=catalog.domains.filter(d=>d!==featured);
    const grid=normal.createDiv({cls:"kr-domain-grid"});
    for(const domain of domains.slice(0,this.showAllDomains?undefined:5))this.domainTile(grid,domain);
    const ordinary=grid.createEl("button",{cls:"kr-domain-card tone-3",attr:{type:"button"}});
    this.icon(ordinary,"folder-open","kr-badge");ordinary.createEl("strong",{text:"全部普通笔记"});ordinary.createSpan({cls:"kr-muted",text:"按目录与搜索浏览"});ordinary.addEventListener("click",()=>this.go({kind:"all"}));
    if(domains.length>5)this.btn(normal,this.showAllDomains?"收起其他领域":"查看全部领域 ("+catalog.domains.length+")",()=>{this.showAllDomains=!this.showAllDomains;this.renderStudio(true);},"kr-button");
    this.bar(normal,"推荐阅读","按学习顺序");
    const recommended=featured?readerLearningPath(catalog,featured.documents.filter(d=>d.typed)).documents.slice(0,3):[];
    if(recommended.length)recommended.forEach(doc=>this.documentRow(normal,doc));else this.empty(normal,"暂无推荐","领域中新增知识卡后会生成学习入口。");
    this.bar(aside,"阅读空间","只读索引");
    aside.createDiv({cls:"kr-metrics",text:count+" 张知识卡"});aside.createDiv({cls:"kr-muted",text:"所有 Markdown 原文仍由 Obsidian 管理，图表按设备尺寸自动适配。"});
  }
  private domainTile(root:HTMLElement,domain:ReaderDomain):void{
    const b=root.createEl("button",{cls:"kr-domain-card tone-"+domain.color,attr:{type:"button"}});
    this.icon(b,icons[domain.color],"kr-badge");b.createEl("strong",{text:domain.name});
    b.createSpan({cls:"kr-muted",text:domain.typedCount?domain.typedCount+" 张知识卡 · "+domain.documents.length+" 篇笔记":domain.documents.length+" 篇笔记"});
    this.icon(b,"chevron-right","kr-chevron");b.addEventListener("click",()=>this.selectDomain(domain.name));
  }
  private modeTabs(root:HTMLElement,mode:Mode,hasCards:boolean):void{
    const tabs=root.createDiv({cls:"kr-tabs",attr:{role:"group","aria-label":"领域视图"}});
    for(const [key,label] of [["topics",this.narrow?"主题":"知识地图"],["cards",hasCards?"卡片列表":"笔记列表"],["path","学习路径"],["relations","关系"]] as const){
      if(key==="path"&&!hasCards)continue;
      const b=this.btn(tabs,label,()=>{this.route={...this.route,mode:key};this.renderStudio();},"kr-tab");b.toggleClass("is-active",key===mode);b.setAttribute("aria-pressed",String(key===mode));
    }
  }
  private renderDomain(main:HTMLElement,aside:HTMLElement,catalog:ReaderCatalog,domain:ReaderDomain):void{
    const mode=this.route.mode??"topics",typedGroups=domain.groups.filter(g=>g.typedCount>0),groups=typedGroups.length?typedGroups:domain.groups;
    const hero=main.createDiv({cls:"kr-domain-hero"});
    this.heading(hero,"KNOWLEDGE DOMAIN",domain.name,(domain.typedCount?domain.typedCount+" 张知识卡 · ":"")+domain.groups.length+" 个主题 · "+domain.documents.length+" 篇笔记");
    this.icon(hero,"network","kr-hero-mark");this.modeTabs(main,mode,domain.typedCount>0);
    const edges=readerGroupEdges(catalog,domain);
    if(mode==="topics"||mode==="relations"){
      if(!this.narrow||mode==="relations"){
        const groupLimit=this.narrow?5:12,selectedGroups=groups.slice(0,groupLimit),names=new Set(selectedGroups.map(g=>g.name));
        const core=coreReaderEdges([...names],edges,this.narrow?4:Math.max(0,selectedGroups.length-1));
        const section=main.createDiv({cls:"kr-panel"});this.bar(section,typedGroups.length?"知识卡主题地图":"主题地图","只显示核心关联");
        const graph=section.createDiv({cls:"kr-graph"+(this.narrow?" kr-graph-compact":""),attr:{"aria-label":"主题知识关系图"}});
        this.addGraph(graph,selectedGroups.map((g,i)=>({id:g.name,title:g.name,detail:g.typedCount?g.typedCount+" 张知识卡":g.documents.length+" 篇笔记",selected:i===0})),core.map(e=>({from:e.from,to:e.to,label:e.labels[0]+" "+e.count})),id=>{const group=domain.groups.find(g=>g.name===id);if(group)this.openGroup(domain,group);},this.narrow);
        section.createDiv({cls:"kr-muted",text:"显示 "+selectedGroups.length+" / "+groups.length+" 个主题，"+core.length+" / "+edges.length+" 条聚合连线；完整主题与关系可继续浏览。"});
      }
      const topicHeading=this.bar(main,"主题导航","点击进入主题");
      const list=main.createDiv({cls:"kr-topic-list"});
      groups.forEach(group=>this.groupRow(list,domain,group));
      const ordinary=domain.groups.filter(g=>!g.typedCount);
      if(typedGroups.length&&ordinary.length){
        this.bar(main,"未登记笔记主题","可直接阅读");const ordinaryList=main.createDiv({cls:"kr-topic-list"});ordinary.forEach(g=>this.groupRow(ordinaryList,domain,g));
      }
      const path=readerLearningPath(catalog,domain.documents.filter(d=>d.typed));
      if(path.documents.length){const panel=main.createDiv({cls:"kr-panel kr-path-panel"});this.bar(panel,"相关学习路径",path.cyclic?"存在循环，显示可确定部分":"依据前置关系");const row=panel.createDiv({cls:"kr-path-preview"});path.documents.slice(0,4).forEach((doc,i)=>{const b=this.btn(row,doc.title,()=>this.open(doc),"kr-path-step");b.createSpan({cls:"kr-step-index",text:String(i+1).padStart(2,"0")});});if(!this.narrow)main.insertBefore(panel,topicHeading);}
      if(mode==="relations"){
        const panel=main.createDiv({cls:"kr-panel"});this.bar(panel,"全部主题关系",edges.length+" 条");
        edges.forEach(e=>panel.createDiv({cls:"kr-edge-row",text:e.from+" → "+e.to+" · "+e.labels.join("、")+" · "+e.count+" 条"}));
      }
      this.renderPreview(aside,catalog,groups[0]?.documents[0]);
    }else if(mode==="path")this.renderPath(main,catalog,domain.documents.filter(d=>d.typed));
    else this.renderCollection(main,domain.documents,domain.typedCount?"本领域知识卡":"本领域笔记",(domain.typedCount?domain.typedCount+" 张已登记 · ":"")+domain.documents.length+" 篇笔记",true);
    const issues=catalog.issues.filter(i=>catalog.byPath.get(i.from)?.domain===domain.name);
    if(issues.length){
      const panel=main.createEl("details",{cls:"kr-maintenance"});panel.createEl("summary",{text:"知识维护 · "+issues.length+" 条待核对关联"});
      for(const issue of issues.slice(0,30))panel.createDiv({cls:"kr-muted",text:(catalog.byPath.get(issue.from)?.title??"")+" → "+issue.target+"（"+(issue.reason==="ambiguous"?"重复 ID":issue.reason==="unqualified"?"跨领域请使用 领域::ID":"目标不存在")+"）"});
    }
  }
  private groupRow(root:HTMLElement,domain:ReaderDomain,group:ReaderGroup):void{
    const b=root.createEl("button",{cls:"kr-topic-row tone-"+group.color,attr:{type:"button"}});
    this.icon(b,icons[group.color],"kr-badge");const copy=b.createDiv({cls:"kr-row-copy"});
    copy.createEl("strong",{text:group.name});copy.createSpan({cls:"kr-muted",text:group.documents.slice(0,2).map(d=>d.title).join(" · ")});
    b.createSpan({cls:"kr-count",text:String(group.typedCount||group.documents.length)});this.icon(b,"chevron-right","kr-chevron");
    b.addEventListener("click",()=>this.openGroup(domain,group));
  }
  private renderTopic(main:HTMLElement,aside:HTMLElement,catalog:ReaderCatalog,domain:ReaderDomain,group:ReaderGroup):void{
    this.heading(main,"TOPIC",group.name,(group.typedCount?group.typedCount+" 张知识卡 · ":"")+group.documents.length+" 篇笔记");
    const typed=group.documents.filter(d=>d.typed),candidates=typed.length?typed:group.documents;
    const within=new Set(candidates.map(d=>d.path));const hub=candidates.map(d=>({d,neighbors:readerNeighbors(catalog,d.path).filter(r=>within.has(r.document.path))})).sort((a,b)=>b.neighbors.filter(n=>n.edges.some(e=>e.kind==="typed")).length-a.neighbors.filter(n=>n.edges.some(e=>e.kind==="typed")).length||a.d.order-b.d.order||b.neighbors.length-a.neighbors.length)[0];
    if(hub?.neighbors.length){
      const panel=main.createDiv({cls:"kr-panel"});this.bar(panel,"核心知识关系","点击概念深入");
      const near=hub.neighbors.slice(0,3),nodes=[{id:hub.d.path,title:hub.d.title,selected:true},...near.map(r=>({id:r.document.path,title:r.document.title}))];
      const paths=new Set(nodes.map(n=>n.id));const graph=panel.createDiv({cls:"kr-graph kr-graph-compact",attr:{"aria-label":"核心概念关系图"}});
      const edges=near.flatMap(n=>{const e=n.edges.find(r=>r.kind==="typed")??n.edges[0];return e&&paths.has(e.from)&&paths.has(e.to)?[{from:e.from,to:e.to,label:e.label}]:[];});
      this.addGraph(graph,nodes,edges,path=>{const doc=catalog.byPath.get(path);if(doc)this.open(doc);},true);
      const holder=this.narrow?panel.createEl("details",{cls:"kr-local-detail"}):panel;if(this.narrow)holder.createEl("summary",{text:"关系详情 · "+near.length+" 项"});
      const links=holder.createDiv({cls:"kr-local-links"});for(const n of near)this.btn(links,n.document.title+" · "+n.labels[0],()=>this.open(n.document),"kr-pill");
    }
    this.bar(main,typed.length?"概念列表":"笔记列表",typed.length?"按学习顺序":"按目录顺序");
    const sorted=readerLearningPath(catalog,candidates);const listDocs=sorted.cyclic?candidates:sorted.documents;
    const listed=new Set(listDocs.map(d=>d.path));
    this.renderCollection(main,[...listDocs,...group.documents.filter(d=>!listed.has(d.path))],"","",group.typedCount>0);
    this.renderPreview(aside,catalog,hub?.d??group.documents[0]);
  }
  private addGraph(root:HTMLElement,nodes:ReaderGraphNode[],edges:ReaderGraphEdge[],onSelect:(id:string)=>void,compact:boolean):void{
    if(!nodes.length)return;this.mountCleanups.push(mountReaderGraph(root,nodes,edges,onSelect,compact));
  }
  private renderCollection(main:HTMLElement,documents:ReaderDocument[],title:string,description:string,showFilter=false):void{
    if(title)this.heading(main,"KNOWLEDGE COLLECTION",title,description);
    let filtered=documents,query=this.route.query??"",page=pageSize;
    let only=showFilter&&documents.some(d=>d.typed)&&(this.route.typedOnly??true);
    const search=this.search(main,"搜索知识卡或笔记",value=>{query=value;this.route.query=value;page=pageSize;update();},query);
    const tabs=main.createDiv({cls:"kr-filter"});
    const list=main.createDiv({cls:"kr-doc-list"});
    const update=()=>{
      list.empty();filtered=readerSearch(only?documents.filter(d=>d.typed):documents,query);
      list.createDiv({cls:"kr-muted kr-list-count",text:filtered.length+" 篇 · 显示 "+Math.min(page,filtered.length)+" 篇"});
      if(!filtered.length)this.empty(list,"无匹配笔记","尝试其他关键词或切换全部笔记。");
      filtered.slice(0,page).forEach(doc=>this.documentRow(list,doc));
      if(page<filtered.length)this.btn(list,"加载更多 ("+(filtered.length-page)+")",()=>{page+=pageSize;update();},"kr-button");
    };
    if(showFilter&&documents.some(d=>d.typed)){
      for(const [value,label] of [[true,"知识卡"],[false,"全部笔记"]] as const){const b=this.btn(tabs,label,()=>{only=value;this.route.typedOnly=value;page=pageSize;for(const el of Array.from(tabs.querySelectorAll("button")))el.toggleClass("is-active",el===b);update();},"kr-pill");b.toggleClass("is-active",only===value);}
    }
    search.setAttribute("autocomplete","off");update();
  }
  private renderDocumentList(root:HTMLElement,documents:ReaderDocument[],query:string):void{
    if(!documents.length){this.empty(root,"无匹配笔记","试试其他关键词。");return;}
    root.createDiv({cls:"kr-muted",text:"找到 "+documents.length+" 篇笔记"});documents.slice(0,pageSize).forEach(doc=>this.documentRow(root,doc));
    if(documents.length>pageSize)this.btn(root,"查看更多搜索结果",()=>this.go({kind:"all",query}),"kr-button");
  }
  private documentRow(root:HTMLElement,doc:ReaderDocument):void{
    const b=root.createEl("button",{cls:"kr-document-row",attr:{type:"button"}});
    this.icon(b,doc.typed?"file-text":"book-open","kr-badge");const copy=b.createDiv({cls:"kr-row-copy"});copy.createEl("strong",{text:doc.title});
    copy.createSpan({cls:"kr-muted",text:doc.summary});this.icon(b,"chevron-right","kr-chevron");b.addEventListener("click",()=>this.open(doc));
  }
  private renderLearningHome(main:HTMLElement,catalog:ReaderCatalog):void{
    this.heading(main,"LEARNING PATH","学习路径","按领域和明确前置关系组织，不猜测未标注的顺序。");
    catalog.domains.filter(d=>d.typedCount>0).forEach(domain=>{const panel=main.createDiv({cls:"kr-panel"});this.bar(panel,domain.name,domain.typedCount+" 张知识卡");this.btn(panel,"查看学习路径",()=>this.go({kind:"domain",domain:domain.name,mode:"path"}),"kr-primary","route");});
  }
  private renderPath(root:HTMLElement,catalog:ReaderCatalog,documents:ReaderDocument[]):void{
    const p=readerLearningPath(catalog,documents);this.bar(root,"建议学习路径",p.documents.length+" 个概念");
    if(p.cyclic)root.createDiv({cls:"kr-alert",text:"存在循环前置关系，只展示可确定的部分。"});
    if(!p.documents.length&&!p.cyclic)this.empty(root,"暂无学习路径","登记知识卡和前置关系即可形成路径。");
    const list=root.createEl("ol",{cls:"kr-learning-list"});p.documents.forEach((doc,i)=>{const row=list.createEl("li");row.createSpan({cls:"kr-step-index",text:String(i+1).padStart(2,"0")});this.documentRow(row,doc);});
  }
  private renderPreview(root:HTMLElement,catalog:ReaderCatalog,doc?:ReaderDocument):void{
    if(!doc){this.empty(root,"请选择知识","从主题或列表进入阅读。");return;}
    root.createDiv({cls:"kr-eyebrow",text:"SELECTED CONCEPT"});root.createEl("h2",{text:doc.title});root.createDiv({cls:"kr-muted",text:doc.group});
    root.createDiv({cls:"kr-summary",text:doc.summary});this.btn(root,"进入完整阅读",()=>this.open(doc),"kr-primary","book-open");this.renderRelations(root,catalog,doc,5);
  }
  private renderRelations(root:HTMLElement,catalog:ReaderCatalog,doc:ReaderDocument,limit?:number):void{
    const related=readerNeighbors(catalog,doc.path);this.bar(root,"关联知识",related.length+" 项");
    if(!related.length)root.createDiv({cls:"kr-muted",text:"暂无明确关联。普通笔记链接与卡片关系会自动出现在这里。"});
    related.slice(0,limit).forEach(item=>{
      const row=root.createDiv({cls:"kr-related"});row.createSpan({cls:"kr-related-label",text:item.labels.join(" · ")+(item.document.domain!==doc.domain?" · 跨领域 / "+item.document.domain:"")});
      this.documentRow(row,item.document);
    });
  }
  private renderDetail(main:HTMLElement,aside:HTMLElement,catalog:ReaderCatalog,doc:ReaderDocument):void{
    const header=main.createDiv({cls:"kr-reading-header"});
    const bilingual=/^([^\u3400-\u9fff]+?)\s+([\u3400-\u9fff].*)$/.exec(doc.title);
    this.heading(header,doc.typed?"CONCEPT":"NOTE",bilingual?.[2]??doc.title,bilingual?.[1]);
    if(doc.typed)header.createDiv({cls:"kr-summary",text:doc.summary});
    const actions=header.createDiv({cls:"kr-reading-actions"});
    const bookmark=this.btn(actions,this.favorites().includes(doc.path)?"已收藏":"收藏",()=>this.toggleFavorite(doc,bookmark),"kr-button","bookmark");bookmark.setAttribute("aria-pressed",String(this.favorites().includes(doc.path)));
    this.btn(actions,doc.typed?"编辑属性":"登记知识卡",()=>{const file=this.app.vault.getAbstractFileByPath(doc.path);if(file instanceof TFile)new CardSetupModal(this.app,this.plugin.knowledgeIndex,file).open();},"kr-button");
    this.btn(actions,"打开原文",()=>{void this.app.workspace.openLinkText(doc.path,doc.path,true).catch(error=>new Notice(String(error)));},"kr-primary kr-reading-open","external-link");
    const toc=header.createDiv({cls:"kr-toc",attr:{"aria-label":"本页目录"}});
    const body=main.createDiv({cls:"kr-reading markdown-rendered"});body.createDiv({text:"正在读取笔记…",cls:"kr-muted"});
    const related=main.createDiv({cls:"kr-mobile-relations"});this.renderRelations(related,catalog,doc);
    const owner=this.addChild(new Component());this.renderOwner=owner;const generation=this.generation;
    const sideToc=aside.createDiv({cls:"kr-side-toc"});this.bar(sideToc,"本页目录");
    this.renderRelations(aside,catalog,doc);
    void (async()=>{
      const file=this.app.vault.getAbstractFileByPath(doc.path);
      if(!(file instanceof TFile)){body.setText("原始笔记已移动或删除");return;}
      const source=await this.app.vault.cachedRead(file);
      if(!this.studioOpened||generation!==this.generation)return;
      const content=source.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/,"").replace(/^\s*# [^\n]+\n/,"")
        .replace(/^\s*> \[!abstract\] 一句话定义\r?\n> ([^\n]+)\r?\n/,(match,summary:string)=>doc.typed&&summary.trim()===doc.summary.trim()?"":match);
      body.empty();await MarkdownRenderer.render(this.app,adaptCardMarkdown(content),body,doc.path,owner);
      if(!this.studioOpened||generation!==this.generation)return;
      for(const h of Array.from(body.querySelectorAll("h2"))){
        const go=()=>h.scrollIntoView({block:"start"});
        this.btn(toc,h.textContent??"",go,"kr-pill");this.btn(sideToc,h.textContent??"",go,"kr-nav-link");
      }
      this.btn(toc,"关联知识",()=>related.scrollIntoView({block:"start"}),"kr-pill");
      this.decorateTables(body);
    })().catch(error=>{if(generation===this.generation)body.setText("无法读取完整笔记："+String(error));});
  }
  private decorateTables(body:HTMLElement):void{
    for(const table of Array.from(body.querySelectorAll("table"))){
      const head=Array.from(table.querySelectorAll("thead th"));if(head.length<2||head.length>8)continue;
      const rows=Array.from(table.querySelectorAll("tbody tr"));
      if(!rows.length||rows.some(row=>row.children.length!==head.length||Array.from(row.children).some(c=>c.hasAttribute("colspan")||c.hasAttribute("rowspan"))))continue;
      table.addClass("kr-responsive-table");
      rows.forEach(row=>Array.from(row.children).forEach((cell,i)=>cell.setAttribute("data-column",head[i].textContent??"")));
    }
  }
}

/** 宿主入口：保留原有 view ID，原有索引页与命令无需迁移。 */
export class KnowledgeStudioView extends ItemView {
  private studioPanel?:KnowledgeStudioPanel;
  constructor(leaf:WorkspaceLeaf,private plugin:DeepSeekPlugin){super(leaf);}
  getViewType():string{return KNOWLEDGE_STUDIO_VIEW;}
  getDisplayText():string{return "知识工作台";}
  getIcon():string{return "network";}
  onOpen():Promise<void>{this.ensureStudioPanel();return Promise.resolve();}
  onClose():Promise<void>{if(this.studioPanel)this.removeChild(this.studioPanel);this.studioPanel=undefined;return Promise.resolve();}
  selectDomain(domain:string):void{this.ensureStudioPanel();this.studioPanel?.selectDomain(domain);}
  private ensureStudioPanel():void{if(this.studioPanel)return;const panel=this.addChild(new KnowledgeStudioPanel(this.contentEl,this.plugin));this.studioPanel=panel;panel.ensureMounted();}
}
export async function openKnowledgeStudio(plugin:DeepSeekPlugin,domain?:string):Promise<void>{
  const leaf=plugin.app.workspace.getLeavesOfType(KNOWLEDGE_STUDIO_VIEW)[0]??plugin.app.workspace.getLeaf("tab");
  if(!(leaf.view instanceof KnowledgeStudioView))await leaf.setViewState({type:KNOWLEDGE_STUDIO_VIEW,active:true});
  await plugin.app.workspace.revealLeaf(leaf);await leaf.loadIfDeferred();
  if(!(leaf.view instanceof KnowledgeStudioView))throw new Error("知识工作台视图未加载，请重试");
  leaf.view.selectDomain(domain??"");
}
