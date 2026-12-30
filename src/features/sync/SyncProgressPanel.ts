import {
  shortSyncDetail, syncProgressCount, syncProgressValueText, syncSteps,
} from "./SyncProgress";
import { SyncProgressState } from "./SyncProgressHub";

export interface SyncProgressPanel {
  update(state: SyncProgressState): void;
}

/** 在同步界面绘制进度条、当前阶段和细粒度对象；进度刷新不重建整页。 */
export function mountSyncProgressPanel(root: HTMLElement): SyncProgressPanel {
  root.addClass("istart-sync-progress");
  root.setAttribute("aria-live", "off");
  const header = root.createDiv({ cls: "istart-sync-progress-header" });
  const title = header.createEl("strong", { cls: "istart-sync-progress-title" });
  const percent = header.createSpan({ cls: "istart-sync-progress-percent" });
  const bar = root.createEl("progress", {
    cls: "istart-sync-progress-bar",
    attr: { max: "100", "aria-label": "同步进度" },
  });
  const phase = root.createDiv({ cls: "istart-sync-progress-phase" });
  const phaseLabel = phase.createSpan({ cls: "istart-sync-progress-phase-label" });
  const phaseCount = phase.createSpan({ cls: "istart-sync-progress-phase-count" });
  const detail = root.createDiv({ cls: "istart-sync-progress-detail" });
  const steps = root.createEl("ol", { cls: "istart-sync-progress-steps" });
  const announce = root.createDiv({
    cls: "istart-sync-progress-announce",
    attr: { role: "status", "aria-live": "polite" },
  });
  let lastAnnounce = "";

  const renderSteps = (state: SyncProgressState) => {
    const items = syncSteps(state.engine);
    const current = state.event?.phase;
    const currentIndex = items.findIndex((step) => step.phase === current);
    steps.empty();
    for (const [index, step] of items.entries()) {
      const done = state.status === "success" || (currentIndex >= 0 && index < currentIndex);
      const active = state.status === "running" && step.phase === current;
      const item = steps.createEl("li", {
        cls: `istart-sync-progress-step${done ? " is-done" : ""}${active ? " is-active" : ""}`,
      });
      item.createSpan({ cls: "istart-sync-progress-step-mark", attr: { "aria-hidden": "true" } });
      item.createSpan({ text: step.label });
    }
  };

  const announceIfNeeded = (text: string) => {
    if (text === lastAnnounce) return;
    lastAnnounce = text;
    announce.setText(text);
  };

  return {
    update(state: SyncProgressState) {
      const visible = state.status !== "idle";
      root.toggleClass("is-visible", visible);
      root.toggleClass("is-success", state.status === "success");
      root.toggleClass("is-error", state.status === "error");
      root.toggleClass("is-running", state.status === "running");
      if (!visible) {
        lastAnnounce = "";
        announce.setText("");
        return;
      }

      title.setText(state.status === "error" ? "同步失败" : state.status === "success" ? "同步完成" : state.title);
      if (state.status === "success") percent.setText("100%");
      else if (state.percent === undefined) percent.setText(state.status === "running" ? "进行中" : "");
      else percent.setText(`${state.percent}%`);

      if (state.status === "running" && state.percent === undefined) bar.removeAttribute("value");
      else bar.setAttribute("value", String(state.status === "success" ? 100 : state.percent ?? 0));

      const event = state.event;
      if (state.status === "error") {
        phaseLabel.setText(state.error ?? "同步失败");
        phaseCount.setText("");
        detail.setText(event?.detail ?? "");
        detail.setAttribute("title", event?.detail ?? "");
        bar.setAttribute("aria-valuetext", state.error ?? "同步失败");
        announceIfNeeded(state.error ?? "同步失败");
      } else if (state.status === "success") {
        phaseLabel.setText(state.result ?? "同步完成");
        phaseCount.setText("");
        detail.setText("");
        detail.removeAttribute("title");
        bar.setAttribute("aria-valuetext", state.result ?? "同步完成");
        announceIfNeeded(state.result ?? "同步完成");
      } else if (event) {
        phaseLabel.setText(event.label);
        phaseCount.setText(syncProgressCount(event));
        const shown = event.detail ? shortSyncDetail(event.detail) : "";
        detail.setText(shown);
        if (event.detail) detail.setAttribute("title", event.detail);
        else detail.removeAttribute("title");
        bar.setAttribute("aria-valuetext", syncProgressValueText(event, state.percent));
        announceIfNeeded(event.label);
      } else {
        phaseLabel.setText("正在准备同步");
        phaseCount.setText("");
        detail.setText("");
        bar.removeAttribute("aria-valuetext");
        announceIfNeeded("正在准备同步");
      }
      renderSteps(state);
    },
  };
}
