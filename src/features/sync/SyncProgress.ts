/** 同步进度：阶段、当前对象与由真实计数算出的完成比例。 */

export type SyncEngine = "git" | "files";

export type GitSyncPhase = "prepare" | "snapshot" | "list" | "download" | "merge" | "upload" | "apply";
export type FileSyncPhase = "prepare" | "meta" | "scan-local" | "scan-remote" | "plan" | "transfer" | "save-meta";
export type SyncPhase = GitSyncPhase | FileSyncPhase;

export interface SyncProgressEvent {
  engine: SyncEngine;
  phase: SyncPhase;
  /** 当前阶段的用户可见名称。 */
  label: string;
  /** 当前文件、版本包或补充说明。 */
  detail?: string;
  current?: number;
  total?: number;
}

export type SyncProgressListener = (event: SyncProgressEvent) => void;

export interface SyncStep {
  phase: SyncPhase;
  label: string;
}

export const GIT_SYNC_STEPS: readonly SyncStep[] = [
  { phase: "prepare", label: "校验授权" },
  { phase: "snapshot", label: "保存本地修改" },
  { phase: "list", label: "读取云端版本" },
  { phase: "download", label: "下载版本包" },
  { phase: "merge", label: "合并设备修改" },
  { phase: "upload", label: "上传版本包" },
  { phase: "apply", label: "写入笔记库" },
];

export const FILE_SYNC_STEPS: readonly SyncStep[] = [
  { phase: "prepare", label: "校验授权" },
  { phase: "meta", label: "读取同步记录" },
  { phase: "scan-local", label: "扫描本地文件" },
  { phase: "scan-remote", label: "扫描云端文件" },
  { phase: "plan", label: "计算同步计划" },
  { phase: "transfer", label: "传输文件" },
  { phase: "save-meta", label: "保存同步记录" },
];

const GIT_RANGE: Record<GitSyncPhase, readonly [number, number]> = {
  prepare: [0, 4],
  snapshot: [4, 28],
  list: [28, 32],
  download: [32, 58],
  merge: [58, 72],
  upload: [72, 80],
  apply: [80, 99],
};

const FILE_RANGE: Record<FileSyncPhase, readonly [number, number]> = {
  prepare: [0, 6],
  meta: [6, 12],
  "scan-local": [12, 20],
  "scan-remote": [20, 36],
  plan: [36, 42],
  transfer: [42, 96],
  "save-meta": [96, 99],
};

const ACTION_LABELS: Record<string, string> = {
  upload: "上传",
  download: "下载",
  conflict: "处理冲突",
  "local-only": "上传",
  "remote-only": "下载",
  "local-deleted": "同步删除",
  "remote-deleted": "记录删除",
};

export function syncSteps(engine: SyncEngine): readonly SyncStep[] {
  return engine === "git" ? GIT_SYNC_STEPS : FILE_SYNC_STEPS;
}

export function syncActionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action;
}

/** 有明确 current/total 时返回 0–100；否则返回 undefined，界面使用不确定进度。 */
export function syncProgressPercent(event: SyncProgressEvent): number | undefined {
  const range = event.engine === "git"
    ? GIT_RANGE[event.phase as GitSyncPhase]
    : FILE_RANGE[event.phase as FileSyncPhase];
  if (!range) return undefined;
  const [start, end] = range;
  if (event.current === undefined || event.total === undefined) return undefined;
  if (event.total <= 0) return end;
  const ratio = Math.min(1, Math.max(0, event.current / event.total));
  return Math.round(start + (end - start) * ratio);
}

export function syncProgressCount(event: SyncProgressEvent): string {
  if (event.current === undefined || event.total === undefined) return "";
  return `${event.current} / ${event.total}`;
}

export function formatSyncProgress(event: SyncProgressEvent): string {
  const count = syncProgressCount(event);
  const detail = event.detail ? `：${shortSyncDetail(event.detail)}` : "";
  return count ? `${event.label}（${count}）${detail}` : `${event.label}${detail}`;
}

export function syncProgressValueText(event: SyncProgressEvent, percent?: number): string {
  const parts = [event.label];
  const count = syncProgressCount(event);
  if (count) parts.push(count);
  if (event.detail) parts.push(event.detail);
  if (percent !== undefined) parts.push(`${percent}%`);
  return parts.join("，");
}

export function shortSyncDetail(detail: string): string {
  const name = detail.split("/").pop() ?? detail;
  return name.length > 48 ? `${name.slice(0, 45)}…` : name;
}

export function reportSyncProgress(listener: SyncProgressListener | undefined, event: SyncProgressEvent): void {
  listener?.(event);
}

export function gitProgress(
  phase: GitSyncPhase, label: string, extra: Omit<SyncProgressEvent, "engine" | "phase" | "label"> = {},
): SyncProgressEvent {
  return { engine: "git", phase, label, ...extra };
}

export function fileProgress(
  phase: FileSyncPhase, label: string, extra: Omit<SyncProgressEvent, "engine" | "phase" | "label"> = {},
): SyncProgressEvent {
  return { engine: "files", phase, label, ...extra };
}
