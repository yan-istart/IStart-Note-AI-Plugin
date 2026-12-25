export class TFile {
  path = "";
  stat = { size: 0, mtime: 0, ctime: 0 };
}

export const Platform = { isWin: false };
export function requireApiVersion(): boolean { return false; }

export class Notice {
  setMessage() {}
  hide() {}
}

export class MarkdownView {}

export function normalizePath(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
}

export async function requestUrl(): Promise<never> { throw new Error("Unexpected real network request in tests"); }

// Host base classes referenced by the knowledge-card board and command picker.
export class MarkdownRenderChild {
  constructor(public containerEl: HTMLElement) {}
}
export class FuzzySuggestModal<T> {
  constructor(public app: unknown) {}
  setPlaceholder(_placeholder: string) {}
  open() {}
}
