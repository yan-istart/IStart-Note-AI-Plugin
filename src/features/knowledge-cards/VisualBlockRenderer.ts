import type { VisualBlock } from "../../core/knowledge/VisualBlocks";
import { parseVisualBlock } from "../../core/knowledge/VisualBlocks";

/** 安全渲染：节点标签只用 text；禁止 HTML、远程脚本和网络资源。 */
export function renderVisualBlock(root: HTMLElement, block: VisualBlock): void {
  root.empty();
  root.addClass("istart-visual");
  root.createEl("h3", { text: block.title, cls: "istart-v-title" });
  switch (block.type) {
    case "flow": case "timeline": case "steps": case "layers": {
      const list = root.createEl("ol", { cls: "istart-v-sequence istart-v-" + block.type });
      block.items.forEach((item, i) => {
        const row = list.createEl("li", { cls: "istart-v-step" });
        row.createSpan({ cls: "istart-v-number", text: String(i + 1).padStart(2, "0") });
        row.createEl("strong", { text: item.label });
        if (item.detail) row.createDiv({ cls: "istart-v-detail", text: item.detail });
      });
      break;
    }
    case "compare": {
      const region = root.createDiv({ cls: "istart-v-table-scroll", attr: { tabindex: "0", role: "region", "aria-label": block.title } });
      const table = region.createEl("table");
      const head = table.createEl("thead").createEl("tr");
      block.columns.forEach(column => head.createEl("th", { text: column, attr: { scope: "col" } }));
      const body = table.createEl("tbody");
      block.rows.forEach(row => {
        const tr = body.createEl("tr");
        row.forEach((value, i) => tr.createEl(i === 0 ? "th" : "td", { text: value, attr: i === 0 ? { scope: "row" } : {} }));
      });
      break;
    }
    case "ranking": {
      const grid = root.createDiv({ cls: "istart-v-ranking" });
      for (const [label, rows] of [["重排序前", block.before], ["重排序后", block.after]] as const) {
        const col = grid.createDiv({ cls: "istart-v-rank-column" });
        col.createEl("strong", { text: label });
        const list = col.createEl("ol", { attr: { role: "list" } });
        rows.forEach((row, i) => {
          const item = list.createEl("li", { cls: label === "重排序后" && i === 0 ? "is-top" : "" });
          item.createSpan({ text: String(i + 1), cls: "istart-v-rank-index" });
          item.createSpan({ text: row });
        });
      }
      root.createEl("p", { text: block.note, cls: "istart-v-detail" });
      break;
    }
    case "bars": case "line": {
      const values = block.values;
      const max = Math.max(0, ...values.map(v => v.value));
      const min = Math.min(0, ...values.map(v => v.value));
      const span = max - min || 1;
      const chart = root.createDiv({ cls: "istart-v-chart", attr: { role: "group", "aria-label": block.title + " " + block.unit } });
      if (block.type === "line") {
        const ns = "http://www.w3.org/2000/svg";
        const svg = root.ownerDocument.createElementNS(ns, "svg");
        svg.setAttribute("viewBox", "0 0 320 128");
        svg.setAttribute("class", "istart-v-line"); svg.setAttribute("aria-hidden", "true");
        const points = values.map((v,i) => [12 + i * 296 / Math.max(1, values.length - 1), 116 - (v.value - min) / span * 104]);
        const path = root.ownerDocument.createElementNS(ns, "polyline");
        path.setAttribute("points", points.map(p => p.join(",")).join(" ")); path.setAttribute("fill", "none"); path.setAttribute("stroke", "currentColor"); path.setAttribute("stroke-width", "3"); svg.appendChild(path);
        for (const [x,y] of points) { const dot = root.ownerDocument.createElementNS(ns, "circle"); dot.setAttribute("cx", String(x)); dot.setAttribute("cy", String(y)); dot.setAttribute("r","4"); dot.setAttribute("fill","currentColor"); svg.appendChild(dot); }
        chart.appendChild(svg);
      }
      values.forEach(value => {
        const row = chart.createDiv({ cls: "istart-v-bar-row" });
        row.createSpan({ text: value.label });
        if (block.type === "bars") {
          const meter = row.createEl("meter", { attr: { min: "0", max: String(max || 1), value: String(value.value), "aria-label": value.label } });
          meter.addClass("istart-v-meter");
        }
        row.createEl("strong", { text: String(value.value) + " " + block.unit });
      });
      root.createEl("p", { text: block.note, cls: "istart-v-detail" });
      break;
    }
    case "formula": case "definition": case "warning":
      root.createDiv({ text: block.text, cls: "istart-v-callout istart-v-" + block.type });
  }
}
export function mountVisualBlock(source: string, root: HTMLElement): void {
  const parsed = parseVisualBlock(source);
  if (parsed.ok) renderVisualBlock(root, parsed.block);
  else {
    root.createDiv({ text: "图表暂不可用：" + parsed.error, cls: "istart-v-detail" });
    root.createEl("pre").createEl("code", { text: source });
  }
}
