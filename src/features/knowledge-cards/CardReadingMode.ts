import { MarkdownView, type Plugin, type WorkspaceLeaf } from "obsidian";
import { frontmatterOf } from "../../util/frontmatter";
import { parseCardMetadata } from "../../core/knowledge/KnowledgeCards";

/** Visual cards open for reading, but switching to editing afterwards remains the user's choice. */
export function isCardReadingPage(fm: Record<string, unknown> | undefined): boolean {
  return Boolean(parseCardMetadata(fm)) || (fm?.type === "domain-index" && Array.isArray(fm.tags) && fm.tags.includes("knowledge-card-map"));
}

export function registerCardReadingMode(plugin: Plugin): void {
  const { app } = plugin;
  const visited = new WeakMap<WorkspaceLeaf, string>();
  let timer: number | undefined;
  plugin.register(() => { if (timer !== undefined) window.clearTimeout(timer); });
  plugin.registerEvent(app.workspace.on("file-open", file => {
    if (timer !== undefined) window.clearTimeout(timer);
    if (!file || file.extension !== "md") {
      const leaf = app.workspace.getMostRecentLeaf();
      if (leaf) visited.delete(leaf);
      return;
    }
    if (!isCardReadingPage(frontmatterOf(app.metadataCache.getFileCache(file)))) {
      const leaf = app.workspace.getMostRecentLeaf();
      if (leaf) visited.delete(leaf);
      return;
    }
    // Canvas navigation emits file-open before the leaf has finished switching
    // from Canvas to Markdown. Let Obsidian complete that transition once.
    timer = window.setTimeout(() => {
      timer = undefined;
      const view = app.workspace.getActiveViewOfType(MarkdownView);
      if (!view || view.file?.path !== file.path) return;
      const leaf = view.leaf;
      if (visited.get(leaf) === file.path) return;
      visited.set(leaf, file.path);
      if (view.getMode() !== "source") return;
      const state = leaf.getViewState();
      void leaf.setViewState({ ...state, state: { ...state.state, file: file.path, mode: "preview" } }).catch(() => {
        // The leaf may have closed during navigation.
      });
    }, 100);
  }));
}
