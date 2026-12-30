import { describe, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => {
  class Element {
    children: Element[] = [];
    cls = new Set<string>();
    text = "";
    value = "";
    scrollTop = 0;
    clientWidth = 390;
    parentElement?: Element;
    setText(text:string) {this.text=text;}
    removeClass(name:string) {this.cls.delete(name);}
    insertBefore(child:Element,before:Element){this.children=this.children.filter(c=>c!==child);this.children.splice(Math.max(0,this.children.indexOf(before)),0,child);}
    actions = new Map<string, () => void>();
    createEl(_tag: string, options: {text?:string;cls?:string} = {}) {
      const item = new Element(); item.text = options.text ?? "";
      if(options.cls) options.cls.split(" ").forEach(c => item.cls.add(c));
      this.children.push(item); item.parentElement=this; return item;
    }
    createDiv(options = {}) { return this.createEl("div",options); }
    createSpan(options = {}) { return this.createEl("span",options); }
    addClass(name: string) { this.cls.add(name); }
    toggleClass(name: string, enabled: boolean) { if(enabled) this.cls.add(name); else this.cls.delete(name); }
    setAttribute() {}
    addEventListener(name:string, cb:()=>void) { this.actions.set(name,cb); }
    empty() { this.children=[]; this.text=""; }
    querySelectorAll(_selector:string):Element[]{return [];}
    querySelector(selector: string): Element | undefined {
      const name=selector.slice(1);
      return this.children.find(el=>el.cls.has(name)) ?? this.children.map(el=>el.querySelector(selector)).find(Boolean);
    }
    allText(): string { return [this.text,...this.children.map(c=>c.allText())].join(" "); }
    findByText(text:string):Element | undefined {
      return this.children.find(c=>c.text===text) ?? this.children.map(c=>c.findByText(text)).find(Boolean);
    }
  }
  class Component {
    children: Component[]=[];
    onload() {}
    onunload() {}
    addChild<T extends Component>(c:T):T {this.children.push(c);c.onload();return c;}
    removeChild(c:Component) {c.onunload();this.children=this.children.filter(child=>child!==c);}
    registerEvent() {}
  }
  class ItemView extends Component {
    contentEl = new Element();
    // 宿主生命周期字段属于宿主，不能由业务视图写入。
    readonly history = Object.freeze({owner:"host"});
    constructor(public leaf: unknown) { super(); }
  }
  return { Element, Component, ItemView };
});
vi.mock("obsidian", async importOriginal => ({
  ...await importOriginal<object>(),
  Component: mock.Component, ItemView: mock.ItemView,
  setIcon: () => undefined,
  MarkdownRenderer: {render: vi.fn()},
}));
vi.mock("./ReaderGraph",()=>({mountReaderGraph:()=>()=>{}}));
vi.mock("./BatchCardSetupModal",()=>({BatchCardSetupModal: class {open() {}}}));
vi.mock("./KnowledgeStudioActions",()=>({CardSetupModal: class {open() {}}}));
import { KnowledgeStudioView } from "./KnowledgeStudioView";
import { parseCardMetadata } from "../../core/knowledge/KnowledgeCards";
import type DeepSeekPlugin from "../../main";
import type { WorkspaceLeaf } from "obsidian";

function fixture(ordinary=false) {
  const event = { on: vi.fn(()=>({})) };
  const entries = [{
    path:"one.md",title:"知识",domain:"领域甲",
    card:parseCardMetadata({type:"concept",knowledge_card:true,card_version:1,card_id:"a",card_group:"主题甲",card_summary:"原理"}),
  }];
  if(ordinary)entries.push({path:"Knowledge/Concepts/经济与金融/货币/利率.md",title:"利率",domain:"经济与金融",card:undefined});
  const plugin = {app:{metadataCache:event,vault:event,workspace:{onLayoutReady:vi.fn()}},knowledgeIndex:{getAll:()=>entries}} as unknown as DeepSeekPlugin;
  const view=new KnowledgeStudioView({} as WorkspaceLeaf,plugin);
  return {view,event,root:view.contentEl as unknown as InstanceType<typeof mock.Element>};
}
describe("Obsidian 宿主入口与工作台组件",()=>{
  it("首次挂载实际工作台，重复打开不重复订阅；关页后可重新挂载",async()=>{
    const {view,event,root}=fixture();
    await view.onOpen();
    expect(root.querySelector(".istart-s-shell")).toBeDefined();
    expect(root.allText()).toContain("1 张已登记知识卡");
    expect(event.on).toHaveBeenCalledTimes(4);
    await view.onOpen();
    expect(event.on).toHaveBeenCalledTimes(4);
    await view.onClose();
    expect(root.children).toHaveLength(0);
    await view.onOpen();
    view.selectDomain("领域甲");
    expect(root.allText()).toContain("主题甲");
  });
  it("普通领域显示笔记导航，不提供空的知识卡学习路径",()=>{
    const {view,root}=fixture(true);
    view.selectDomain("经济与金融");
    expect(root.allText()).toContain("1 个主题 · 1 篇笔记");
    expect(root.allText()).not.toContain("0 张知识卡");
    expect(root.findByText("笔记列表")).toBeDefined();
    expect(root.querySelector(".kr-tabs")?.allText()).not.toContain("学习路径");
  });
  it("命令在宿主迟于创建时仍可显式挂载并显示不同领域",()=>{
    const {view,root}=fixture();
    view.selectDomain("领域甲");
    expect(root.allText()).toContain("领域甲");
    view.selectDomain("新领域");
    expect(root.allText()).toContain("新领域");
    expect(root.allText()).toContain("暂无知识卡");
  });
});
