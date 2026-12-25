import { Component, ItemView, MarkdownRenderer, Notice, setIcon, TFile, type WorkspaceLeaf } from "obsidian";
import type DeepSeekPlugin from "../../main";
import { atlasDomains, projectAtlas, suggestedPath, type AtlasGroup } from "../../core/knowledge/KnowledgeAtlas";
import { filterCards, relatedCards, type KnowledgeCard } from "../../core/knowledge/KnowledgeCards";
import { adaptCardMarkdown } from "../../core/knowledge/VisualBlocks";
import { BatchCardSetupModal } from "./BatchCardSetupModal";
import { CardSetupModal } from "./KnowledgeStudioActions";

export const KNOWLEDGE_STUDIO_VIEW = "istart-knowledge-studio";
type Mode = "map" | "cards" | "path";
const colors = ["layers", "zap", "layers-3", "database", "network", "settings-2", "shield-check"];

/** 单一工作台视图：同一状态、同一 DOM，按容器宽度改变呈现方式。 */
export class KnowledgeStudioPanel extends Component {
  private domain = "";
  private group = "";
  private detailId = "";
  private mode: Mode = "map";
  private query = "";
  private main?: HTMLElement;
  private renderOwner?: Component;
  private generation = 0;
  private timer?: number;
  private studioOpened = false;
  private topicOnly = false;
  private pendingDomain = "";
  private scrollBeforeDetail = 0;
  private studioHistory: { domain: string; group: string; detailId: string; mode: Mode; query: string; topicOnly: boolean; scroll: number }[] = [];
  constructor(private contentEl: HTMLElement, private plugin: DeepSeekPlugin) { super(); }
  private get app() { return this.plugin.app; }
  onload(): void { this.ensureMounted(); }
  /** 标签延迟恢复与命令打开共享同一个幂等挂载入口。 */
  ensureMounted(): void {
    if (this.studioOpened && this.contentEl.querySelector(".istart-s-shell")) return;
    if (this.studioOpened) { this.renderStudio(); return; }
    this.studioOpened = true;
    this.contentEl.addClass("istart-studio");
    const queue = () => {
      if (!this.studioOpened || this.timer !== undefined) return;
      this.timer = window.setTimeout(() => { this.timer = undefined; if (this.studioOpened) this.renderStudio(true); }, 80);
    };
    this.registerEvent(this.app.metadataCache.on("changed", queue));
    this.registerEvent(this.app.metadataCache.on("resolved", queue));
    this.registerEvent(this.app.vault.on("rename", queue));
    this.registerEvent(this.app.vault.on("delete", queue));
    this.app.workspace.onLayoutReady(queue);
    this.renderStudio();
  }
  onunload(): void {
    this.studioOpened = false;
    if (this.timer !== undefined) window.clearTimeout(this.timer);
    this.timer = undefined;
    this.clearRender();
    this.contentEl.empty();
  }
  selectDomain(domain: string): void {
    if (domain && domain !== this.domain) {
      this.pendingDomain = domain; this.domain = domain; this.group = ""; this.detailId = ""; this.mode = "map"; this.query = ""; this.topicOnly = false; this.studioHistory = [];
    }
    this.renderStudio();
  }
  private clearRender(): void {
    this.generation++;
    if (this.renderOwner) this.removeChild(this.renderOwner);
    this.renderOwner = undefined;
  }
  private pushHistory(): void {
    this.studioHistory.push({ domain: this.domain, group: this.group, detailId: this.detailId, mode: this.mode, query: this.query, topicOnly: this.topicOnly, scroll: this.scrollPosition() });
    if (this.studioHistory.length > 50) this.studioHistory.shift();
  }
  private back(): void {
    const last = this.studioHistory.pop();
    if (last) {
      this.domain = last.domain; this.group = last.group; this.detailId = last.detailId;
      this.mode = last.mode; this.query = last.query; this.topicOnly = last.topicOnly; this.scrollBeforeDetail = last.scroll;
    } else { this.detailId = ""; this.topicOnly = false; this.group = ""; this.mode = "map"; }
    this.renderStudio();
    this.restoreScroll(this.scrollBeforeDetail);
  }
  private scrollPosition(): number {
    return Math.max(this.main?.scrollTop ?? 0, this.contentEl.querySelector<HTMLElement>(".istart-s-shell")?.scrollTop ?? 0);
  }
  private restoreScroll(position: number): void {
    if (this.main) this.main.scrollTop = position;
    const shell = this.contentEl.querySelector<HTMLElement>(".istart-s-shell");
    if (shell) shell.scrollTop = position;
  }
  private open(card: KnowledgeCard): void {
    this.pushHistory();
    this.detailId = card.id; this.group = card.group; this.topicOnly = false;
    this.renderStudio();
  }
  private selectGroup(group: string): void {
    this.pushHistory();
    this.group = group; this.detailId = ""; this.topicOnly = true; this.query = "";
    this.renderStudio();
  }
  private button(root: HTMLElement, label: string, run: () => void, cls = "istart-s-button"): HTMLButtonElement {
    const button = root.createEl("button", { cls, text: label, attr: { type: "button" } });
    button.addEventListener("click", run);
    return button;
  }
  private renderIcon(root: HTMLElement, name: string, cls = "istart-s-icon"): void {
    const icon = root.createSpan({ cls, attr: { "aria-hidden": "true" } });
    setIcon(icon, name);
  }
  private renderStudio(preserveScroll = false): void {
    if (!this.studioOpened) return;
    const position = preserveScroll ? this.scrollPosition() : 0;
    this.clearRender();
    const entries = this.plugin.knowledgeIndex.getAll();
    const domains = atlasDomains(entries);
    if (domains.includes(this.pendingDomain)) this.pendingDomain = "";
    if (!domains.includes(this.domain) && (!this.pendingDomain || this.pendingDomain !== this.domain)) {
      this.domain = domains[0] ?? ""; this.group = ""; this.detailId = ""; this.topicOnly = false;
    }
    const atlas = projectAtlas(entries, this.domain);
    if (!this.group && this.mode === "map") this.group = atlas.groups[0]?.name ?? "";
    const selected = atlas.cards.find(card => card.id === this.detailId);
    if (!selected) this.detailId = "";
    if (this.group && !atlas.groups.some(group => group.name === this.group)) { this.group = ""; this.topicOnly = false; }
    const root = this.contentEl; root.empty();
    const shell = root.createDiv({ cls: "istart-s-shell" });
    shell.toggleClass("is-detail", !!selected);
    shell.toggleClass("is-topic", this.topicOnly);
    const nav = shell.createEl("nav", { cls: "istart-s-nav", attr: { "aria-label": "知识领域" } });
    nav.createDiv({ text: "ISTART KNOWLEDGE", cls: "istart-s-eyebrow" });
    nav.createEl("h3", { text: "启点知识工作台" });
    nav.createDiv({ text: "领域", cls: "istart-s-muted" });
    domains.forEach(domain => {
      const item = this.button(nav, domain, () => this.selectDomain(domain), "istart-s-navlink");
      item.toggleClass("is-active", domain === this.domain); item.setAttribute("aria-pressed", String(domain === this.domain));
    });
    this.button(nav, "批量登记概念", () => new BatchCardSetupModal(this.plugin).open(), "istart-s-navlink");
    nav.createDiv({ text: "本领域", cls: "istart-s-muted istart-s-nav-description" });
    atlas.groups.forEach(group => {
      const item = this.button(nav, group.name, () => this.selectGroup(group.name), "istart-s-navlink");
      item.toggleClass("is-active", group.name === this.group);
    });
    const main = shell.createEl("main", { cls: "istart-s-main" });
    this.main = main;
    const top = main.createDiv({ cls: "istart-s-top" });
    if (selected || this.topicOnly) this.button(top, "‹ 返回", () => this.back());
    const crumb = top.createDiv({ cls: "istart-s-crumb", text: selected ? this.domain + " / " + selected.group : this.topicOnly ? this.domain + " / " + this.group : "知识库 / " + (this.domain || "全部领域") });
    crumb.setAttribute("aria-label", "当前位置");
    const select = top.createEl("select", { cls: "istart-s-domain-select", attr: { "aria-label": "选择领域" } });
    for (const domain of domains) select.createEl("option", { text: domain, value: domain });
    if (this.pendingDomain && !domains.includes(this.pendingDomain)) select.createEl("option", { text: this.pendingDomain, value: this.pendingDomain });
    select.value = this.domain; select.addEventListener("change", () => this.selectDomain(select.value));
    this.button(top, "新增知识", () => new CardSetupModal(this.app, this.plugin.knowledgeIndex, undefined, this.domain, this.group, domain => this.selectDomain(domain)).open(), "istart-s-primary istart-s-add");
    if (selected) {
      const aside = shell.createEl("aside", { cls: "istart-s-aside" });
      this.renderDetail(main, selected, aside);
      const related = relatedCards(atlas.cards, selected.id);
      this.renderRelations(aside, selected, related);
      this.restoreScroll(position);
      return;
    }
    const hero = main.createDiv({ cls: "istart-s-hero" });
    const heading = hero.createDiv({ cls: "istart-s-heading" });
    this.renderIcon(heading, "network");
    heading.createEl("h1", { text: this.topicOnly ? this.group : this.domain || "知识工作台" });
    hero.createEl("p", { text: this.topicOnly ? "探索主题中的概念与关联" : "概念 · 原理 · 对比 · 工程实践" });
    const topic = this.topicOnly ? atlas.groups.find(group => group.name === this.group) : undefined;
    hero.createDiv({ cls: "istart-s-stats", text: topic ? topic.cards.length + " 张知识卡 · " + topic.cards.reduce((sum,c) => sum + c.relations.filter(r => atlas.cards.some(candidate => candidate.id === r.target)).length, 0) + " 条出向关联" : atlas.cards.length + " 知识卡  ·  " + atlas.groups.length + " 主题  ·  " + atlas.relations + " 关联" });
    if (atlas.missing || atlas.duplicateCount) hero.createDiv({ cls: "istart-s-alert", text: "知识维护提示：" + atlas.missing + " 条未解析关系，" + atlas.duplicateCount + " 张重复 ID 卡片。" });
    const tabs = main.createDiv({ cls: "istart-s-tabs", attr: { role: "group", "aria-label": "知识视图" } });
    const modes: [Mode,string][] = [["map","全景地图"],["cards","卡片列表"],["path","学习路径"]];
    for (const [mode, label] of modes) {
      const btn = this.button(tabs, label, () => { this.mode = mode; this.topicOnly = false; this.group = ""; this.query = ""; this.renderStudio(); });
      btn.toggleClass("is-active", mode === this.mode && !this.topicOnly);
      btn.setAttribute("aria-pressed", String(mode === this.mode && !this.topicOnly));
    }
    if (!atlas.cards.length) {
      main.createDiv({ cls: "istart-s-empty", text: "暂无知识卡。新增知识，或将已有笔记登记为知识卡。" });
      return;
    }
    const aside = shell.createEl("aside", { cls: "istart-s-aside" });
    if (this.mode === "map" && !this.topicOnly) {
      if (!this.group) this.group = atlas.groups[0]?.name ?? "";
      const grid = main.createDiv({ cls: "istart-s-map" });
      const center = grid.createDiv({ cls: "istart-s-map-center", text: this.domain + " · 知识地图" });
      center.setAttribute("aria-hidden", "true");
      const groupGrid = grid.createDiv({ cls: "istart-s-group-grid" });
      atlas.groups.forEach(group => this.renderGroup(groupGrid, group));
      // 主题关联以真实聚合边展示，不把不相关节点连在一起。
      const routes = main.createDiv({ cls: "istart-s-panel" });
      routes.createEl("h3", { text: "主题关联主干" });
      routes.createDiv({ cls: "istart-s-muted", text: "精选关联较密切的主题 · 完整关系见卡片" });
      const edges = routes.createDiv({ cls: "istart-s-routes" });
      for (const edge of atlas.connections.slice(0,6)) {
        const row = edges.createDiv({ cls: "istart-s-route" });
        this.button(row, edge.from, () => this.selectGroup(edge.from));
        row.createSpan({ text: "→ " + edge.count, cls: "istart-s-muted" });
        this.button(row, edge.to, () => this.selectGroup(edge.to));
      }
      if (!atlas.connections.length) edges.createDiv({ text: "暂无跨主题关联", cls: "istart-s-muted" });
      const preview = atlas.groups.find(group => group.name === this.group) ?? atlas.groups[0];
      if (preview) {
        this.renderTopic(aside, preview, false);
        aside.createEl("h3", { text: "关联预览" });
        atlas.connections.filter(edge => edge.from === preview.name || edge.to === preview.name).slice(0,4).forEach(edge => {
          const other = edge.from === preview.name ? edge.to : edge.from;
          this.button(aside, (edge.from === preview.name ? "→ " : "← ") + other + " · " + edge.count, () => this.selectGroup(other), "istart-s-navlink");
        });
      }
      const path = suggestedPath(atlas.cards);
      if (path.cards.length) {
        const pathPreview = main.createDiv({ cls: "istart-s-panel istart-s-path-preview" });
        pathPreview.createEl("h3", { text: "建议学习路径" });
        const row = pathPreview.createDiv({ cls: "istart-s-pills" });
        path.cards.slice(0,3).forEach(card => this.button(row, card.title, () => this.open(card)));
        this.button(pathPreview, "查看学习路径 →", () => { this.mode = "path"; this.topicOnly = false; this.renderStudio(); });
      }
    } else if (this.mode === "path" && !this.topicOnly) {
      const path = suggestedPath(atlas.cards);
      main.createDiv({ cls: "istart-s-muted", text: "建议学习路径：根据已登记的前置关系排序；无关系卡片按顺序排列。" });
      if (path.cyclic) main.createDiv({ cls: "istart-s-alert", text: "检测到循环前置关系，以下仅显示可确定顺序的部分。" });
      const list = main.createEl("ol", { cls: "istart-s-path" });
      path.cards.forEach(card => this.renderCardRow(list.createEl("li"), card));
    } else {
      if (topic) this.renderTopicGraph(main, topic);
      const search = main.createEl("input", { cls: "istart-s-search", attr: { type: "search", placeholder: "搜索知识卡…", "aria-label": "搜索知识卡" } });
      search.value = this.query;
      const list = main.createDiv({ cls: "istart-s-list" });
      const update = () => {
        list.empty();
        const cards = filterCards(atlas.cards, this.query, this.topicOnly ? this.group : "");
        if (!cards.length) list.createDiv({ cls: "istart-s-empty", text: "无匹配知识卡" });
        cards.forEach(card => this.renderCardRow(list, card));
      };
      search.addEventListener("input", () => { this.query = search.value; update(); });
      update();
      if (this.topicOnly) {
        aside.createEl("h3", { text: "相关主题" });
        atlas.connections.filter(edge => edge.from === this.group || edge.to === this.group).slice(0,8).forEach(edge => {
          const name = edge.from === this.group ? edge.to : edge.from;
          this.button(aside, name + " · " + edge.count, () => this.selectGroup(name), "istart-s-navlink");
        });
      }
    }
    this.restoreScroll(position);
  }
  private renderTopicGraph(root: HTMLElement, group: AtlasGroup): void {
    const hub = [...group.cards].sort((a,b) => relatedCards(group.cards,b.id).length - relatedCards(group.cards,a.id).length)[0];
    if (!hub) return;
    const neighbors = relatedCards(group.cards, hub.id);
    if (!neighbors.length) return;
    const graph = root.createDiv({ cls: "istart-s-panel istart-s-topic-graph" });
    graph.createEl("h3", { text: "核心概念关联" });
    this.button(graph, hub.title, () => this.open(hub), "istart-s-map-center");
    const branches = graph.createDiv({ cls: "istart-s-branches" });
    const chosen = new Set<string>();
    for (const neighbor of neighbors) {
      if (chosen.has(neighbor.card.id)) continue;
      chosen.add(neighbor.card.id);
      const branch = branches.createDiv();
      branch.createSpan({ cls: "istart-s-muted", text: neighbor.direction === "out" ? "↓ " + neighbor.label : "↑ " + neighbor.label });
      this.button(branch, neighbor.card.title, () => this.open(neighbor.card));
      if (chosen.size >= 3) break;
    }
  }
  private renderGroup(root: HTMLElement, group: AtlasGroup): void {
    const button = root.createEl("button", { cls: "istart-s-group tone-" + group.color, attr: { type: "button" } });
    const title = button.createDiv({ cls: "istart-s-group-title" });
    this.renderIcon(title, colors[group.color]);
    title.createEl("strong", { text: group.name });
    button.createSpan({ cls: "istart-s-muted", text: group.cards.length + " 张知识卡" });
    const tags = button.createDiv({ cls: "istart-s-pills" });
    group.cards.slice(0,3).forEach(card => tags.createSpan({ text: card.title }));
    button.toggleClass("is-active", this.group === group.name);
    button.addEventListener("click", () => {
      if (this.contentEl.clientWidth <= 620) this.selectGroup(group.name);
      else { this.group = group.name; this.renderStudio(true); }
    });
  }
  private renderTopic(root: HTMLElement, group: AtlasGroup, all: boolean): void {
    root.createEl("h3", { text: group.name });
    root.createDiv({ text: group.cards.length + " 张知识卡", cls: "istart-s-muted" });
    group.cards.slice(0, all ? undefined : 4).forEach(card => this.renderCardRow(root, card));
    this.button(root, "查看全部知识卡 →", () => this.selectGroup(group.name), "istart-s-primary");
  }
  private renderCardRow(root: HTMLElement, card: KnowledgeCard): void {
    const button = root.createEl("button", { cls: "istart-s-card-row", attr: { type: "button" } });
    this.renderIcon(button, "file-text");
    const text = button.createDiv();
    text.createEl("strong", { text: card.title });
    text.createDiv({ cls: "istart-s-muted", text: card.summary });
    button.createSpan({ text: "›", cls: "istart-s-chevron" });
    button.addEventListener("click", () => this.open(card));
  }
  private renderRelations(root: HTMLElement, card: KnowledgeCard, related: ReturnType<typeof relatedCards>): void {
    root.createEl("h3", { text: "关联知识" });
    root.createDiv({ cls: "istart-s-map-center", text: card.title });
    if (!related.length) root.createDiv({ text: "暂无关联", cls: "istart-s-muted" });
    const grouped = new Map<string, { card: KnowledgeCard; labels: string[] }>();
    for (const relation of related) {
      const item = grouped.get(relation.card.id) ?? { card: relation.card, labels: [] };
      item.labels.push(relation.direction === "out" ? relation.label + " →" : "← " + relation.label);
      grouped.set(relation.card.id, item);
    }
    for (const item of grouped.values()) {
      const line = root.createDiv({ cls: "istart-s-relation" });
      line.createSpan({ text: [...new Set(item.labels)].join(" · "), cls: "istart-s-muted" });
      this.renderCardRow(line, item.card);
    }
  }
  private renderDetail(root: HTMLElement, card: KnowledgeCard, aside: HTMLElement): void {
    const header = root.createDiv({ cls: "istart-s-hero" });
    header.createEl("h1", { text: card.title });
    header.createEl("p", { text: card.summary });
    this.button(header, "打开原文 / 编辑 ↗", () => {
      void this.app.workspace.openLinkText(card.path, card.path, true).catch(error => new Notice(String(error)));
    });
    this.button(header, "编辑属性", () => { const file = this.app.vault.getAbstractFileByPath(card.path); if (file instanceof TFile) new CardSetupModal(this.app, this.plugin.knowledgeIndex, file).open(); });
    this.button(header, "关联知识 ↓", () => this.contentEl.querySelector(".istart-s-aside")?.scrollIntoView({ block: "start" }));
    const body = root.createDiv({ cls: "istart-s-reading markdown-rendered" });
    const owner = this.addChild(new Component()); this.renderOwner = owner;
    const generation = this.generation;
    void (async () => {
      const file = this.app.vault.getAbstractFileByPath(card.path);
      if (!(file instanceof TFile)) { body.setText("原始笔记已移动或删除"); return; }
      const source = await this.app.vault.cachedRead(file);
      if (!this.studioOpened || generation !== this.generation) return;
      const content = source.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "").replace(/^\s*# [^\n]+\n/, "")
        .replace(/^\s*> \[!abstract\] 一句话定义\r?\n> ([^\n]+)\r?\n/, (match, summary: string) => summary.trim() === card.summary.trim() ? "" : match);
      await MarkdownRenderer.render(this.app, adaptCardMarkdown(content), body, card.path, owner);
      if (!this.studioOpened || generation !== this.generation) return;
      const headings = body.querySelectorAll("h2");
      if (headings.length) {
        const toc = header.createDiv({ cls: "istart-s-toc istart-s-toc-mobile", attr: { role: "group", "aria-label": "本页目录" } });
        const deskToc = aside.createDiv({ cls: "istart-s-toc-desktop", attr: { role: "group", "aria-label": "本页目录" } });
        aside.prepend(deskToc);
        deskToc.createEl("h3", { text: "本页目录" });
        headings.forEach(h => {
          const run = () => h.scrollIntoView({ block: "start" });
          this.button(toc, h.textContent ?? "", run);
          this.button(deskToc, h.textContent ?? "", run, "istart-s-navlink");
        });
      }
    })().catch(error => { if (generation === this.generation) body.setText("无法读取完整知识卡：" + String(error)); });
  }
}
/** 宿主 View 只负责生命周期，业务状态不与 Obsidian 内部字段重名。 */
export class KnowledgeStudioView extends ItemView {
  private studioPanel?: KnowledgeStudioPanel;
  constructor(leaf: WorkspaceLeaf, private plugin: DeepSeekPlugin) { super(leaf); }
  getViewType(): string { return KNOWLEDGE_STUDIO_VIEW; }
  getDisplayText(): string { return "知识工作台"; }
  getIcon(): string { return "network"; }
  onOpen(): Promise<void> {
    this.ensureStudioPanel();
    return Promise.resolve();
  }
  onClose(): Promise<void> {
    if (this.studioPanel) this.removeChild(this.studioPanel);
    this.studioPanel = undefined;
    return Promise.resolve();
  }
  selectDomain(domain: string): void {
    this.ensureStudioPanel();
    this.studioPanel?.selectDomain(domain);
  }
  private ensureStudioPanel(): void {
    if (this.studioPanel) return;
    const panel = this.addChild(new KnowledgeStudioPanel(this.contentEl, this.plugin));
    this.studioPanel = panel;
    panel.ensureMounted();
  }
}
export async function openKnowledgeStudio(plugin: DeepSeekPlugin, domain?: string): Promise<void> {
  const leaf = plugin.app.workspace.getLeavesOfType(KNOWLEDGE_STUDIO_VIEW)[0] ?? plugin.app.workspace.getLeaf("tab");
  if (!(leaf.view instanceof KnowledgeStudioView)) await leaf.setViewState({ type: KNOWLEDGE_STUDIO_VIEW, active: true });
  await plugin.app.workspace.revealLeaf(leaf);
  await leaf.loadIfDeferred();
  if (!(leaf.view instanceof KnowledgeStudioView)) throw new Error("知识工作台视图未加载，请重试");
  leaf.view.selectDomain(domain ?? "");
}
