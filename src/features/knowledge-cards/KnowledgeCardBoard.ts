import { App, FuzzySuggestModal, MarkdownPostProcessorContext, MarkdownRenderChild, Notice } from "obsidian";
import type { KnowledgeIndexService, IndexEntry } from "../../core/knowledge/KnowledgeIndexService";
import { cardCatalog, filterCards, relatedCards, type KnowledgeCard } from "../../core/knowledge/KnowledgeCards";

export class KnowledgeCardBoard extends MarkdownRenderChild {
  private query = "";
  private group = "";
  private selected = "";
  private cards: KnowledgeCard[] = [];
  private list?: HTMLElement;
  private related?: HTMLElement;
  private filters?: HTMLSelectElement;
  private count?: HTMLElement;
  private pending = false;
  private disposed = false;

  constructor(container: HTMLElement, private app: App, private index: KnowledgeIndexService,
              private domain: string, private sourcePath: string, private openStudio?: (domain: string) => void) {
    super(container);
  }

  onload(): void {
    this.disposed = false;
    const root = this.containerEl;
    root.addClass("istart-kc-board");
    const hero = root.createDiv({ cls: "istart-kc-hero" });
    hero.createSpan({ cls: "istart-kc-eyebrow", text: "KNOWLEDGE ATLAS  /  知识图谱" });
    hero.createEl("h2", { text: this.domain });
    hero.createDiv({ cls: "istart-kc-subtitle", text: "概念 · 原理 · 比较 · 工程实践" });
    if (this.openStudio) {
      const studio = hero.createEl("button", { text: "打开知识工作台 ↗", cls: "istart-s-primary", attr: { type: "button" } });
      studio.addEventListener("click", () => this.openStudio?.(this.domain));
    }
    this.count = hero.createDiv({ cls: "istart-kc-count", attr: { "aria-live": "polite" } });
    const toolbar = root.createDiv({ cls: "istart-kc-toolbar" });
    const search = toolbar.createEl("input", { attr: { type: "search", placeholder: "搜索知识卡或术语…", "aria-label": "搜索知识卡" }, cls: "istart-kc-search" });
    search.addEventListener("input", () => { this.query = search.value; this.renderList(); });
    this.filters = toolbar.createEl("select", { attr: { "aria-label": "主题筛选" }, cls: "istart-kc-select" });
    this.filters.addEventListener("change", () => {
      this.group = this.filters?.value ?? "";
      this.renderList();
    });
    this.related = root.createDiv({ cls: "istart-kc-focus", attr: { tabindex: "-1", "aria-label": "关联图" } });
    this.list = root.createDiv({ cls: "istart-kc-list" });
    this.refresh();
    // The single vault index is updated by the plugin's existing listeners.
    // Coalesce a metadata batch, including deletions and renames.
    const queue = () => {
      if (this.disposed || this.pending) return;
      this.pending = true;
      queueMicrotask(() => {
        if (this.disposed || !this.pending) return;
        this.pending = false;
        this.refresh();
      });
    };
    this.registerEvent(this.app.metadataCache.on("changed", queue));
    this.registerEvent(this.app.metadataCache.on("resolved", queue));
    this.registerEvent(this.app.vault.on("delete", queue));
    this.registerEvent(this.app.vault.on("rename", queue));
    this.app.workspace.onLayoutReady(queue);
  }

  onunload(): void {
    this.disposed = true;
    this.pending = false;
    this.containerEl.empty();
  }

  private refresh(): void {
    this.cards = cardCatalog(this.index.getAll(), this.domain);
    if (!this.cards.some(card => card.id === this.selected)) this.selected = this.cards[0]?.id ?? "";
    if (this.group && !this.cards.some(card => card.group === this.group)) this.group = "";
    if (this.filters) {
      this.filters.empty();
      this.filters.createEl("option", { text: "全部主题", value: "" });
      for (const group of new Set(this.cards.map(card => card.group))) this.filters.createEl("option", { text: group, value: group });
      this.filters.value = this.group;
    }
    this.renderFocus();
    this.renderList();
  }

  private open(card: KnowledgeCard): void {
    void this.app.workspace.openLinkText(card.path, this.sourcePath, false)
      .catch(error => new Notice("无法打开知识卡：" + String(error)));
  }

  private focus(card: KnowledgeCard): void {
    this.selected = card.id;
    this.renderFocus();
    this.renderList();
    this.related?.scrollIntoView({ block: "nearest" });
    this.related?.focus({ preventScroll: true });
  }

  private renderFocus(): void {
    const root = this.related;
    if (!root) return;
    root.empty();
    const current = this.cards.find(card => card.id === this.selected);
    if (!current) { root.createDiv({ cls: "istart-kc-empty", text: "暂无可用知识卡。请确认笔记的 knowledge_card 与 domain 属性。" }); return; }
    const header = root.createDiv({ cls: "istart-kc-focus-header" });
    header.createSpan({ cls: "istart-kc-eyebrow", text: "关联图 · 点击节点探索" });
    const open = header.createEl("button", { text: "阅读当前卡片", cls: "istart-kc-secondary", attr: { type: "button" } });
    open.addEventListener("click", () => this.open(current));
    const graph = root.createDiv({ cls: "istart-kc-graph" });
    const center = graph.createDiv({ cls: "istart-kc-center" });
    center.createSpan({ cls: "istart-kc-category", text: current.group });
    center.createEl("strong", { text: current.title });
    const neighbors = relatedCards(this.cards, current.id);
    const edges = graph.createDiv({ cls: "istart-kc-edges", attr: { role: "list", "aria-label": "关联知识卡" } });
    if (!neighbors.length) edges.createDiv({ text: "暂时没有关联", cls: "istart-kc-empty" });
    for (const relation of neighbors) {
      const edge = edges.createDiv({ cls: "istart-kc-edge", attr: { role: "listitem" } });
      edge.createSpan({ cls: "istart-kc-edge-label", text: relation.direction === "out" ? relation.label + " →" : "← " + relation.label });
      const node = edge.createEl("button", { text: relation.card.title, cls: "istart-kc-node", attr: { type: "button", title: relation.card.group } });
      node.addEventListener("click", () => this.focus(relation.card));
    }
  }

  private renderList(): void {
    const container = this.list;
    if (!container) return;
    container.empty();
    const visible = filterCards(this.cards, this.query, this.group);
    this.count?.setText(this.cards.length + " 张知识卡  ·  " + new Set(this.cards.map(card => card.group)).size + " 个主题  ·  当前 " + visible.length + " 张");
    if (!visible.length) { container.createDiv({ cls: "istart-kc-empty", text: "没有匹配卡片。试试其他关键词或选择全部主题。" }); return; }
    for (const group of new Set(visible.map(card => card.group))) {
      const section = container.createEl("section", { cls: "istart-kc-section" });
      const heading = section.createDiv({ cls: "istart-kc-section-heading" });
      heading.createEl("h3", { text: group });
      const subset = visible.filter(card => card.group === group);
      heading.createSpan({ text: subset.length + " 张", cls: "istart-kc-muted" });
      const grid = section.createDiv({ cls: "istart-kc-grid" });
      for (const card of subset) {
        const tile = grid.createEl("article", { cls: "istart-kc-tile" });
        tile.toggleClass("is-selected", card.id === this.selected);
        tile.createSpan({ cls: "istart-kc-code", text: String(card.order).padStart(2, "0") });
        const title = tile.createEl("button", { text: card.title, cls: "istart-kc-title", attr: { type: "button" } });
        title.addEventListener("click", () => this.open(card));
        tile.createEl("p", { cls: "istart-kc-summary", text: card.summary });
        const footer = tile.createDiv({ cls: "istart-kc-tile-footer" });
        footer.createSpan({ text: new Set(relatedCards(this.cards, card.id).map(r => r.card.id)).size + " 个关联", cls: "istart-kc-muted" });
        const link = footer.createEl("button", { cls: "istart-kc-secondary", text: "关联图", attr: { type: "button", "aria-pressed": String(card.id === this.selected) } });
        link.addEventListener("click", () => this.focus(card));
      }
    }
  }
}

/** A dashboard is ordinary vault Markdown; other topics can use the same processor. */
export function mountKnowledgeCardBoard(source: string, element: HTMLElement, ctx: MarkdownPostProcessorContext, app: App, index: KnowledgeIndexService, openStudio?: (domain: string) => void): void {
  const domain = source.trim();
  if (!domain || domain.includes("\n")) {
    element.createDiv({ text: "istart-knowledge-cards：请填写单行 domain 名称。", cls: "istart-kc-empty" });
    return;
  }
  ctx.addChild(new KnowledgeCardBoard(element, app, index, domain, ctx.sourcePath, openStudio));
}

export class KnowledgeCardMapPicker extends FuzzySuggestModal<IndexEntry> {
  constructor(app: App, private index: KnowledgeIndexService) {
    super(app);
    this.setPlaceholder("打开知识图谱…");
  }
  getItems(): IndexEntry[] {
    return this.index.getByType("domain-index").filter(entry => entry.tags.includes("knowledge-card-map"));
  }
  getItemText(item: IndexEntry): string { return item.title; }
  onChooseItem(item: IndexEntry): void {
    void this.app.workspace.openLinkText(item.path, "", false)
      .catch(error => new Notice("无法打开知识图谱：" + String(error)));
  }
}
