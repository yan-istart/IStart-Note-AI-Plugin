import { SyncEngine, SyncProgressEvent, syncProgressPercent } from "./SyncProgress";

export type SyncRunStatus = "idle" | "running" | "success" | "error";

export interface SyncProgressState {
  status: SyncRunStatus;
  engine: SyncEngine;
  title: string;
  event?: SyncProgressEvent;
  /** 0–100；缺省表示当前阶段尚无可靠计数。 */
  percent?: number;
  result?: string;
  error?: string;
}

/** 同步界面共享的进度状态；侧栏、弹窗和自动同步写入同一处。 */
export class SyncProgressHub {
  state: SyncProgressState = { status: "idle", engine: "git", title: "" };
  private readonly listeners = new Set<() => void>();

  get busy(): boolean { return this.state.status === "running"; }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    listener();
    return () => { this.listeners.delete(listener); };
  }

  begin(engine: SyncEngine, title: string): void {
    this.state = { status: "running", engine, title, percent: undefined };
    this.emit();
  }

  report(event: SyncProgressEvent): void {
    if (this.state.status !== "running") return;
    this.state = {
      ...this.state,
      engine: event.engine,
      event,
      percent: syncProgressPercent(event),
    };
    this.emit();
  }

  succeed(result: string): void {
    this.state = { ...this.state, status: "success", percent: 100, result, error: undefined };
    this.emit();
  }

  fail(error: string): void {
    this.state = { ...this.state, status: "error", error, result: undefined };
    this.emit();
  }

  private emit(): void {
    for (const listener of this.listeners) listener();
  }
}
