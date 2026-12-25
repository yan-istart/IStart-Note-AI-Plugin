import { describe, expect, it } from "vitest";
import { isCardReadingPage } from "./CardReadingMode";
describe("card reading opt-in", () => {
  it("accepts only valid explicitly opted-in concepts and atlas indexes", () => {
    expect(isCardReadingPage({ type: "concept", knowledge_card: true, card_version: 1, card_id: "x", card_group: "g", card_summary: "s" })).toBe(true);
    expect(isCardReadingPage({ type: "domain-index", tags: ["knowledge-card-map"] })).toBe(true);
    expect(isCardReadingPage({ type: "concept" })).toBe(false);
    expect(isCardReadingPage({ type: "concept", knowledge_card: true, card_version: 999 })).toBe(false);
    expect(isCardReadingPage({ type: "domain-index", tags: ["other"] })).toBe(false);
  });
});

import { vi, beforeEach, afterEach } from "vitest";
import { registerCardReadingMode } from "./CardReadingMode";
import type { Plugin, TFile } from "obsidian";

describe("reading navigation boundary", () => {
  beforeEach(() => { vi.stubGlobal("window", globalThis); vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  function fixture() {
    let handler: (file: TFile | null) => void = () => {};
    const setViewState = vi.fn().mockResolvedValue(undefined);
    const leaf = { getViewState: () => ({ type: "markdown", state: { mode: "source", keep: true } }), setViewState };
    const view = { file: { path: "card.md" }, leaf, getMode: () => "source" };
    const fm = { type: "concept", knowledge_card: true, card_version: 1, card_id: "x", card_group: "g", card_summary: "s" };
    const app = { workspace: {
      on: (_event: string, listener: typeof handler) => { handler = listener; return {}; },
      getActiveViewOfType: () => view, getMostRecentLeaf: () => leaf,
    }, metadataCache: { getFileCache: (file: TFile) => ({ frontmatter: file.path === "card.md" ? fm : { type: "concept" } }) } };
    registerCardReadingMode({app, registerEvent: vi.fn(), register: vi.fn()} as unknown as Plugin);
    const open = (path: string, extension: string) => { view.file.path = path; handler({path,extension} as TFile); vi.advanceTimersByTime(101); };
    return { open, setViewState };
  }
  it("opens a card in reading mode and preserves state fields", () => {
    const { open, setViewState } = fixture(); open("card.md", "md");
    expect(setViewState).toHaveBeenCalledWith({ type: "markdown", state: { mode: "preview", file: "card.md", keep: true } });
  });
  it("does not force manually switched edit mode for the same current card", () => {
    const { open, setViewState } = fixture(); open("card.md","md"); open("card.md","md");
    expect(setViewState).toHaveBeenCalledTimes(1);
  });
  it("re-enters reading after leaving for the canvas; doesn't alter unrelated notes", () => {
    const { open, setViewState } = fixture(); open("card.md","md"); open("map.canvas","canvas"); open("card.md","md"); open("ordinary.md","md");
    expect(setViewState).toHaveBeenCalledTimes(2);
  });
});
