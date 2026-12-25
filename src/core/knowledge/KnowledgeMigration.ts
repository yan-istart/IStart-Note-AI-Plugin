/** 从已有笔记提取可预览的定义候选，不使用模型、不修改源文件。 */
export function draftSummary(markdown: string): string {
  let inFence = false;
  const source = markdown.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "");
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    if (/^(?:```|~~~)/.test(line)) { inFence = !inFence; continue; }
    if (inFence || !line || /^#{1,6}\s|^\| |^!\[|^\[\[|^---$|^>\s*\[!/.test(line)) continue;
    const text = line.replace(/^>\s*/, "").replace(/^[-*]\s+/, "").trim();
    if (text.length >= 8) return text.slice(0,300);
  }
  return "";
}
export function validKnowledgePathPart(value: string): boolean {
  return value.length > 0 && value.length <= 100 && value !== "." && value !== ".." && !/[\\/:*?"<>|#[\]\r\n]/.test(value);
}
export function addCardProperties(fm: Record<string, unknown>, metadata: Record<string, unknown>): void {
  Object.assign(fm, metadata);
  const classes = Array.isArray(fm.cssclasses) ? fm.cssclasses.filter((v: unknown): v is string => typeof v === "string") : typeof fm.cssclasses === "string" ? [fm.cssclasses] : [];
  fm.cssclasses = [...new Set([...classes, "istart-kc-note"])];
}
