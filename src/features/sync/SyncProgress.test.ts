import { describe, expect, it } from "vitest";
import {
  fileProgress, formatSyncProgress, gitProgress, syncActionLabel, syncProgressPercent, syncProgressValueText,
} from "./SyncProgress";
import { SyncProgressHub } from "./SyncProgressHub";

describe("sync progress percent and labels", () => {
  it("maps a counted Git snapshot into the snapshot range without inventing a percent for unknown totals", () => {
    expect(syncProgressPercent(gitProgress("snapshot", "保存本地修改"))).toBeUndefined();
    expect(syncProgressPercent(gitProgress("snapshot", "保存本地修改", { current: 0, total: 10 }))).toBe(4);
    expect(syncProgressPercent(gitProgress("snapshot", "保存本地修改", { current: 5, total: 10 }))).toBe(16);
    expect(syncProgressPercent(gitProgress("snapshot", "保存本地修改", { current: 10, total: 10 }))).toBe(28);
  });

  it("treats an empty counted phase as the end of that phase", () => {
    expect(syncProgressPercent(gitProgress("download", "下载版本包", { current: 0, total: 0 }))).toBe(58);
    expect(syncProgressPercent(fileProgress("transfer", "传输文件", { current: 0, total: 0 }))).toBe(96);
  });

  it("clamps overflow counts and formats the current file for display", () => {
    expect(syncProgressPercent(fileProgress("transfer", "上传", { current: 12, total: 10 }))).toBe(96);
    expect(formatSyncProgress(gitProgress("snapshot", "保存本地修改", {
      current: 2, total: 8, detail: "Knowledge/Q&A/架构.md",
    }))).toBe("保存本地修改（2 / 8）：架构.md");
    expect(syncActionLabel("local-only")).toBe("上传");
    expect(syncProgressValueText(fileProgress("transfer", "上传", {
      current: 1, total: 3, detail: "notes/a.md",
    }), 60)).toBe("上传，1 / 3，notes/a.md，60%");
  });
});

describe("sync progress hub", () => {
  it("ignores late reports after completion and keeps the success summary", () => {
    const hub = new SyncProgressHub();
    const seen: string[] = [];
    hub.subscribe(() => seen.push(hub.state.status));
    hub.begin("git", "正在同步整库");
    hub.report(gitProgress("snapshot", "保存本地修改", { current: 1, total: 2, detail: "a.md" }));
    expect(hub.busy).toBe(true);
    expect(hub.state.percent).toBe(16);
    hub.succeed("已与云端一致");
    hub.report(gitProgress("apply", "写入笔记库", { current: 2, total: 2 }));
    expect(hub.state).toMatchObject({ status: "success", percent: 100, result: "已与云端一致" });
    expect(seen).toEqual(["idle", "running", "running", "success"]);
  });

  it("records a failure without keeping a stale success percent as the only signal", () => {
    const hub = new SyncProgressHub();
    hub.begin("files", "正在双向同步");
    hub.fail("Token 已过期，请重新授权");
    expect(hub.busy).toBe(false);
    expect(hub.state).toMatchObject({ status: "error", error: "Token 已过期，请重新授权" });
  });
});
