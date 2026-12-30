import { App, ButtonComponent, Modal, Notice, Setting } from "obsidian";
import { BaiduSyncService } from "./BaiduSyncService";
import { BaiduSyncConfig } from "../../types";
import { openFileConflicts } from "./FileConflictModal";
import { SyncProgressHub } from "./SyncProgressHub";
import { mountSyncProgressPanel } from "./SyncProgressPanel";
import { fileProgress } from "./SyncProgress";

type SyncMode = "sync" | "backup" | "restore" | "force-restore";
type ConflictStrategy = "ask" | "local" | "remote" | "keep-both";

export class BaiduSyncModal extends Modal {
  private mode: SyncMode = "sync";
  private folder = "";
  private overwrite = false;
  private conflictStrategy: ConflictStrategy = "ask";
  private deleteRemoteOnLocalDelete = false;
  private unsubscribe?: () => void;

  constructor(
    app: App,
    private config: BaiduSyncConfig,
    private onSaveToken: (accessToken: string, expiresAt: string) => Promise<void>,
    private readonly progress?: SyncProgressHub,
  ) {
    super(app);
    this.titleEl.setText("IStart 数据同步");
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.createEl("p", { text: "存储服务：百度网盘 · 文件备份与同步", cls: "istart-sync-hint" });

    new Setting(contentEl)
      .setName("操作模式")
      .addDropdown((drop) =>
        drop
          .addOption("sync", "双向同步（推荐）")
          .addOption("backup", "仅备份到百度云")
          .addOption("restore", "仅从百度云恢复")
          .addOption("force-restore", "强制覆盖本地（以云端为准，危险操作）")
          .setValue(this.mode)
          .onChange((v: string) => { this.mode = v as SyncMode; this.refresh(); })
      );

    new Setting(contentEl)
      .setName("目录范围")
      .setDesc("留空表示整个 Vault；填写相对路径如 Knowledge/Q&A 则只同步该目录")
      .addText((text) =>
        text
          .setPlaceholder("Knowledge/Q&A")
          .setValue(this.folder)
          .onChange((v) => (this.folder = v.trim()))
      );

    if (this.mode === "sync") {
      new Setting(contentEl)
        .setName("冲突处理")
        .setDesc("默认先查看具体差异，再批量分配处理方案")
        .addDropdown((drop) =>
          drop
            .addOption("ask", "查看差异并批量处理（推荐）")
            .addOption("keep-both", "保留两份（本地加 .conflict 后缀）")
            .addOption("local", "以本地为准")
            .addOption("remote", "以远端为准")
            .setValue(this.conflictStrategy)
            .onChange((v: string) => (this.conflictStrategy = v as ConflictStrategy))
        );

      new Setting(contentEl)
        .setName("本地删除时同步删除远端")
        .setDesc("开启后，本地删除的文件也会从百度云删除")
        .addToggle((t) =>
          t.setValue(this.deleteRemoteOnLocalDelete).onChange((v) => (this.deleteRemoteOnLocalDelete = v))
        );
    }

    if (this.mode === "restore") {
      new Setting(contentEl)
        .setName("覆盖本地文件")
        .setDesc("开启后，远端文件将覆盖本地同名文件")
        .addToggle((t) => t.setValue(this.overwrite).onChange((v) => (this.overwrite = v)));
    }

    if (this.mode === "force-restore") {
      contentEl.createEl("p", {
        text: "警告：强制覆盖将删除本地指定目录下的所有文件，然后从云端完整恢复。此操作不可撤销！",
        cls: "istart-sync-modal-warning",
      });
    }

    contentEl.createEl("p", {
      text: `远端路径：${this.config.remotePath}/${this.folder || "(vault root)"}`,
      cls: "istart-sync-modal-remote-path",
    });

    const progressRoot = contentEl.createDiv();
    const panel = mountSyncProgressPanel(progressRoot);

    const modeLabels: Record<SyncMode, string> = {
      sync: "开始同步",
      backup: "开始备份",
      restore: "开始恢复",
      "force-restore": "确认强制覆盖",
    };

    let startButton: ButtonComponent | undefined;
    new Setting(contentEl)
      .addButton((btn) => {
        startButton = btn.setButtonText(modeLabels[this.mode]).setCta().onClick(() => this.run());
      })
      .addButton((btn) => btn.setButtonText("取消").onClick(() => this.close()));

    this.unsubscribe?.();
    const progress = this.progress;
    this.unsubscribe = progress?.subscribe(() => {
      panel.update(progress.state);
      startButton?.setDisabled(progress.busy);
    });
  }

  private refresh() {
    this.contentEl.empty();
    this.onOpen();
  }

  private async run() {
    if (this.progress?.busy) return;

    const service = new BaiduSyncService(this.app, this.config);
    const tokenOk = await service.ensureValidToken();
    if (!tokenOk) {
      new Notice("Token 已过期，请重新授权");
      return;
    }
    await this.onSaveToken(this.config.accessToken, this.config.tokenExpiresAt);

    try {
      if (this.mode === "sync") {
        await this.runSync(service);
      } else if (this.mode === "backup") {
        await this.runBackup(service);
      } else if (this.mode === "force-restore") {
        await this.runForceRestore(service);
      } else {
        await this.runRestore(service);
      }
    } catch (error) {
      const message = (error as Error).message;
      this.progress?.fail(message);
      new Notice(`同步操作失败：${message}`);
    }
  }

  private async runSync(service: BaiduSyncService) {
    this.progress?.begin("files", "正在双向同步");
    const notice = this.progress ? undefined : new Notice("同步中...", 0);
    try {
      const result = await service.sync(
        this.folder,
        { conflictStrategy: this.conflictStrategy, deleteRemoteOnLocalDelete: this.deleteRemoteOnLocalDelete },
        (event) => { this.progress?.report(event); notice?.setMessage(event.detail ? `${event.label}：${event.detail}` : event.label); },
      );
      const parts = [
        result.uploaded > 0 && `上传 ${result.uploaded}`,
        result.downloaded > 0 && `下载 ${result.downloaded}`,
        result.conflicts.length > 0 && `冲突 ${result.conflicts.length}`,
        result.deleted > 0 && `删除 ${result.deleted}`,
        result.failed > 0 && `失败 ${result.failed}`,
      ].filter(Boolean).join("  ");
      const summary = parts ? `同步完成：${parts}` : "已是最新，无需同步";
      this.progress?.succeed(summary);
      new Notice(summary);

      if (result.errors.length > 0) {
        console.error("[IStart-Note-AI] 同步错误：", result.errors);
      }
      if (this.conflictStrategy === "ask" && result.conflicts.length) {
        await openFileConflicts(this.app, this.config, result.conflicts, undefined, undefined,
          () => this.onSaveToken(this.config.accessToken, this.config.tokenExpiresAt));
      }
    } finally { notice?.hide(); }
  }

  private async runBackup(service: BaiduSyncService) {
    this.progress?.begin("files", "正在备份到百度网盘");
    const notice = this.progress ? undefined : new Notice("备份中...", 0);
    const result = await service.backup(this.folder, (event) => {
      this.progress?.report(event);
      notice?.setMessage(event.detail ? `${event.label}：${event.detail}` : event.label);
    });
    notice?.hide();
    const summary = result.failed > 0
      ? `备份完成：上传 ${result.uploaded}，跳过 ${result.skipped}，失败 ${result.failed}`
      : `备份完成：上传 ${result.uploaded}，跳过 ${result.skipped}`;
    this.progress?.succeed(summary);
    new Notice(summary);
    if (result.errors.length > 0) console.error("[IStart-Note-AI] 备份错误：", result.errors);
  }

  private async runRestore(service: BaiduSyncService) {
    this.progress?.begin("files", "正在从百度网盘恢复");
    const notice = this.progress ? undefined : new Notice("恢复中...", 0);
    const result = await service.restore(this.folder, this.overwrite, (event) => {
      this.progress?.report(event);
      notice?.setMessage(event.detail ? `${event.label}：${event.detail}` : event.label);
    });
    notice?.hide();
    const summary = result.failed > 0
      ? `恢复完成：下载 ${result.downloaded}，跳过 ${result.skipped}，失败 ${result.failed}`
      : `恢复完成：下载 ${result.downloaded}，跳过 ${result.skipped}`;
    this.progress?.succeed(summary);
    new Notice(summary);
    if (result.errors.length > 0) console.error("[IStart-Note-AI] 恢复错误：", result.errors);
  }

  private async runForceRestore(service: BaiduSyncService) {
    service.assertSyncFolder(this.folder);
    this.progress?.begin("files", "正在强制覆盖本地");
    const notice = this.progress ? undefined : new Notice("强制覆盖：清理本地文件...", 0);

    const files = this.app.vault.getFiles().filter(file => service.isSyncableFile(file));
    const targetFiles = this.folder
      ? files.filter((f) => f.path === this.folder || f.path.startsWith(this.folder.replace(/\/+$/, "") + "/"))
      : files;

    for (const [index, file] of targetFiles.entries()) {
      this.progress?.report(fileProgress("scan-local", "清理本地文件", {
        current: index + 1, total: targetFiles.length, detail: file.path,
      }));
      notice?.setMessage(`强制覆盖：清理本地 (${index + 1}/${targetFiles.length})`);
      try {
        await this.app.fileManager.trashFile(file);
      } catch { /* 忽略删除失败 */ }
    }

    notice?.setMessage("强制覆盖：从云端恢复...");
    const result = await service.restore(this.folder, true, (event) => {
      this.progress?.report(event);
      notice?.setMessage(event.detail ? `${event.label}：${event.detail}` : event.label);
    });
    notice?.hide();

    const summary = `强制覆盖完成：删除本地 ${targetFiles.length} 个文件，从云端恢复 ${result.downloaded} 个文件`;
    this.progress?.succeed(summary);
    new Notice(summary);
  }

  onClose() {
    this.unsubscribe?.();
    this.contentEl.empty();
  }
}
