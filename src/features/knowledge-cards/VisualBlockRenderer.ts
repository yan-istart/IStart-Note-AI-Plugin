import type { VisualBlock } from "../../core/knowledge/VisualBlocks";
import { parseVisualBlock } from "../../core/knowledge/VisualBlocks";
import { mountReaderChart } from "./ReaderCharts";

/** 安全渲染：节点标签只用 text；禁止 HTML、远程脚本和网络资源。 */
export function renderVisualBlock(root: HTMLElement, block: VisualBlock, registerCleanup?: (dispose:()=>void)=>void): void {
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
      const table = region.createEl("table",{cls:"kr-responsive-table"});
      const head = table.createEl("thead").createEl("tr");
      block.columns.forEach(column => head.createEl("th", { text: column, attr: { scope: "col" } }));
      const body = table.createEl("tbody");
      block.rows.forEach(row => {
        const tr = body.createEl("tr");
        row.forEach((value, i) => tr.createEl(i === 0 ? "th" : "td", { text: value, attr: { "data-column":block.columns[i], ...(i===0?{scope:"row"}:{}) } }));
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
      if(registerCleanup){const canvas=root.createDiv({cls:"kr-numeric-chart"});registerCleanup(mountReaderChart(canvas,block));}
      const chart = root.createDiv({ cls: "istart-v-chart kr-number-table", attr: { role: "group", "aria-label": block.title + " " + block.unit } });
      values.forEach(value => {
        const row = chart.createDiv({ cls: "istart-v-bar-row" });
        row.createSpan({ text: value.label });
        if (block.type === "bars" && !registerCleanup) {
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
export function mountVisualBlock(source: string, root: HTMLElement, registerCleanup?: (dispose:()=>void)=>void): void {
  const parsed = parseVisualBlock(source);
  if (parsed.ok) renderVisualBlock(root, parsed.block,registerCleanup);
  else {
    root.createDiv({ text: "图表暂不可用：" + parsed.error, cls: "istart-v-detail" });
    root.createEl("pre").createEl("code", { text: source });
  }
}
