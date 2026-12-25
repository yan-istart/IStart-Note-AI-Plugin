/** 内容契约：保留 Markdown 原文，声明式图表只接受有界、纯数据输入。 */
export type VisualItem = { label: string; detail?: string };
export type VisualBlock =
  | { version: 1; type: "flow" | "timeline" | "steps" | "layers"; title: string; items: VisualItem[] }
  | { version: 1; type: "compare"; title: string; columns: string[]; rows: string[][] }
  | { version: 1; type: "ranking"; title: string; before: string[]; after: string[]; note: string }
  | { version: 1; type: "bars" | "line"; title: string; unit: string; values: { label: string; value: number }[]; note: string }
  | { version: 1; type: "formula" | "definition" | "warning"; title: string; text: string };

export type VisualParseResult = { ok: true; block: VisualBlock } | { ok: false; error: string };
const record = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const str = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0 && value.length <= 2000;
const strings = (value: unknown, max: number): value is string[] => Array.isArray(value) && value.length > 0 && value.length <= max && value.every(str);
export function parseVisualBlock(source: string): VisualParseResult {
  if (source.length > 24000) return { ok: false, error: "图表数据过长" };
  let raw: unknown;
  try { raw = JSON.parse(source); } catch { return { ok: false, error: "图表必须是合法 JSON" }; }
  if (!record(raw) || raw.version !== 1 || !str(raw.title)) return { ok: false, error: "缺少标题或不支持的图表版本" };
  const title = raw.title, type = raw.type, version = 1 as const;
  if (type === "flow" || type === "timeline" || type === "steps" || type === "layers") {
    const items = raw.items;
    if (Array.isArray(items) && items.length > 0 && items.length <= 24 && items.every((v: unknown) => record(v) && str(v.label) && (v.detail === undefined || str(v.detail)))) {
      return { ok: true, block: { version, type, title, items: (items as VisualItem[]).map(v => ({ label: v.label, detail: v.detail })) } };
    }
  } else if (type === "compare") {
    const columns = raw.columns, rows = raw.rows;
    if (strings(columns, 8) && Array.isArray(rows) && rows.length > 0 && rows.length <= 36 && rows.every((r: unknown) => strings(r, 8) && r.length === columns.length)) {
      return { ok: true, block: { version, type, title, columns, rows: rows as string[][] } };
    }
  } else if (type === "ranking") {
    const before = raw.before, after = raw.after;
    if (strings(before, 20) && strings(after, 20) && str(raw.note) && new Set(before).size === before.length && new Set(after).size === after.length && before.length === after.length && after.every(v => before.includes(v))) {
      return { ok: true, block: { version, type, title, before, after, note: raw.note } };
    }
  } else if (type === "bars" || type === "line") {
    const values = raw.values;
    if (str(raw.unit) && str(raw.note) && Array.isArray(values) && values.length > 0 && values.length <= 48 && values.every((v: unknown) => record(v) && str(v.label) && typeof v.value === "number" && Number.isFinite(v.value) && Math.abs(v.value) <= 1e15 && (type === "line" || v.value >= 0))) {
      return { ok: true, block: { version, type, title, unit: raw.unit, note: raw.note, values: (values as { label: string; value: number }[]).map(v => ({ label: v.label, value: v.value })) } };
    }
  } else if ((type === "formula" || type === "definition" || type === "warning") && str(raw.text)) {
    return { ok: true, block: { version, type, title, text: raw.text } };
  }
  return { ok: false, error: "未知图表类型或数据结构不合法" };
}
export function visualFence(block: VisualBlock): string {
  // JSON 内的反引号不允许提前结束 Markdown fence。
  return "\n\n```istart-visual\n" + JSON.stringify(block, null, 2).replace(/`/g, "\\u0060") + "\n```\n";
}

/** 仅转换无分支、无样式、无特殊语法的线性 Mermaid。其他图原样交给宿主。 */
export function adaptCardMarkdown(markdown: string): string {
  return markdown.replace(/^```mermaid[ \t]*\r?\n([\s\S]*?)^```[ \t]*$/gm, (whole: string, code: string) => {
    const lines = code.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    if (!/^flowchart (LR|TD|TB|RL)$/.test(lines.shift() ?? "")) return whole;
    const labels = new Map<string, string>();
    const edges: [string,string][] = [];
    for (const line of lines) {
      const node = /^([A-Za-z0-9_]+)\["([^"<>\\]+)"\]$/.exec(line);
      const edge = /^([A-Za-z0-9_]+)\s*-->\s*([A-Za-z0-9_]+)$/.exec(line);
      if (node && !labels.has(node[1])) labels.set(node[1], node[2]);
      else if (edge) edges.push([edge[1],edge[2]]);
      else return whole;
    }
    if (labels.size < 2 || labels.size > 24 || edges.length !== labels.size - 1) return whole;
    const next = new Map<string, string>(), incoming = new Set<string>();
    for (const [from,to] of edges) {
      if (!labels.has(from) || !labels.has(to) || next.has(from) || incoming.has(to)) return whole;
      next.set(from,to); incoming.add(to);
    }
    let id = [...labels.keys()].find(key => !incoming.has(key));
    const items: VisualItem[] = [];
    const visited = new Set<string>();
    while (id && !visited.has(id)) {
      visited.add(id);
      items.push({ label: labels.get(id) ?? "" });
      id = next.get(id);
    }
    if (items.length !== labels.size || id) return whole;
    const block: VisualBlock = { version: 1, type: "flow", title: "过程示意", items };
    return visualFence(block).trim();
  });
}

/** 本地识别清单与普通表格；非结构化文本保留为定义，不虚构事实或因果。 */
export function suggestVisualBlock(source: string): VisualBlock {
  const lines = source.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const table = lines.map(line => line.startsWith("|") && line.endsWith("|") ? line.slice(1,-1).split("|").map(value => value.trim()) : []);
  if (table.length >= 3 && table.length <= 38 && table[1].every(value => /^:?-{3,}:?$/.test(value)) && table[0].length >= 2 && table[0].length <= 8 && table.slice(2).every(row => row.length === table[0].length && row.every(str)) && table[0].every(str)) {
    return { version: 1, type: "compare", title: "对照", columns: table[0], rows: table.slice(2) };
  }
  const items = lines.map(line => /^(?:\d+[.)、]|[-*])\s+(.+)$/.exec(line)?.[1]);
  if (items.length >= 2 && items.length <= 24 && items.every(str)) {
    const numbered = lines.every(line => /^\d+[.)、]/.test(line));
    return { version: 1, type: numbered ? "steps" : "layers", title: numbered ? "步骤" : "要点", items: items.map(label => ({ label })) };
  }
  return { version: 1, type: "definition", title: "原文摘要区", text: source.trim().slice(0,2000) || "（待输入）" };
}
