import { App, Notice, TFile } from "obsidian";
import { BaiduSyncConfig, DeepSeekSettings, SyncableConfig } from "../../types";
import { BaiduPanClient } from "./BaiduPanClient";
import { BaiduSyncMeta, SyncAction, SyncPlan } from "./BaiduSyncMeta";
import { withFileSyncLock } from "./FileSyncLock";
import { SyncProgressListener, fileProgress, reportSyncProgress, syncActionLabel } from "./SyncProgress";
import {
  CONFIG_FILENAME, configRemotePath, controlDir, CONTROL_PATH_PATTERN,
  legacyConfigRemotePath, legacyMetaRemotePath, META_FILENAME, metaRemotePath,
} from "./SyncPaths";

export interface SyncResult {
  uploaded: number;
  downloaded: number;
  conflicts: string[];
  deleted: number;
  skipped: number;
  failed: number;
  errors: string[];
}

export interface FileSyncOptions { conflictStrategy?: "ask" | "local" | "remote" | "keep-both"; deleteRemoteOnLocalDelete?: boolean }

export class BaiduSyncService {
  private client: BaiduPanClient;

  constructor(private app: App, private config: BaiduSyncConfig) {
    this.client = new BaiduPanClient(config);
  }

  // ── 双向同步（核心） ───────────────────────────────────────

  async sync(localFolder = "", options: FileSyncOptions = {}, onProgress?: SyncProgressListener): Promise<SyncResult> {
    return withFileSyncLock(this.app, () => this.syncInternal(localFolder, options, onProgress));
  }

  private async syncInternal(
    localFolder = "",
    options: FileSyncOptions = {},
    onProgress?: SyncProgressListener
  ): Promise<SyncResult> {
    const result: SyncResult = { uploaded: 0, downloaded: 0, conflicts: [], deleted: 0, skipped: 0, failed: 0, errors: [] };
    const { conflictStrategy = "ask", deleteRemoteOnLocalDelete = false } = options;

    reportSyncProgress(onProgress, fileProgress("meta", "读取同步记录"));
    const meta = await this.loadMeta();

    reportSyncProgress(onProgress, fileProgress("scan-local", "扫描本地文件"));
    const localFiles = this.buildLocalFileMap(localFolder);
    reportSyncProgress(onProgress, fileProgress("scan-local", "扫描本地文件", { current: localFiles.size, total: localFiles.size }));

    reportSyncProgress(onProgress, fileProgress("scan-remote", "扫描云端文件"));
    const remoteRoot = this.remoteRoot(localFolder);
    await this.client.mkdir(remoteRoot);
    const remoteFiles = await this.buildRemoteFileMap(remoteRoot);
    reportSyncProgress(onProgress, fileProgress("scan-remote", "扫描云端文件", { current: remoteFiles.size, total: remoteFiles.size }));

    reportSyncProgress(onProgress, fileProgress("plan", "计算同步计划"));
    const plans = meta.buildSyncPlan(localFiles, remoteFiles);

    const total = plans.filter((p) => p.action !== SyncAction.Unchanged).length;
    let done = 0;
    reportSyncProgress(onProgress, fileProgress("transfer", "传输文件", { current: 0, total }));

    for (const plan of plans) {
      if (plan.action === SyncAction.Unchanged || this.shouldIgnorePath(plan.path, 0)) {
        result.skipped++;
        continue;
      }

      done++;
      reportSyncProgress(onProgress, fileProgress("transfer", syncActionLabel(plan.action), {
        current: done, total, detail: plan.path,
      }));

      try {
        switch (plan.action) {
          case SyncAction.Upload:
          case SyncAction.LocalOnly:
            await this.doUpload(plan, meta, result);
            break;

          case SyncAction.Download:
          case SyncAction.RemoteOnly:
            await this.doDownload(plan, meta, result);
            break;

          case SyncAction.Conflict:
            await this.handleConflict(plan, meta, result, conflictStrategy);
            break;

          case SyncAction.LocalDeleted:
            if (deleteRemoteOnLocalDelete) {
              const remotePath = this.toRemotePath(plan.path, localFolder);
              if (!await this.client.deleteFile(remotePath)) throw new Error(`Delete failed: ${plan.path}`);
              meta.delete(plan.path);
              result.deleted++;
            } else {
              result.conflicts.push(plan.path);
              result.skipped++;
            }
            break;

          case SyncAction.RemoteDeleted:
            result.conflicts.push(plan.path);
            result.skipped++;
            break;
        }
      } catch (err) {
        result.failed++;
        result.errors.push(`${plan.path}: ${(err as Error).message}`);
      }
    }

    reportSyncProgress(onProgress, fileProgress("save-meta", "保存同步记录"));
    await this.saveMeta(meta);

    return result;
  }

  // ── 纯备份（只上传，不下载） ───────────────────────────────

  async backup(localFolder = "", onProgress?: SyncProgressListener): Promise<SyncResult> {
    return withFileSyncLock(this.app, () => this.backupInternal(localFolder, onProgress));
  }

  private async backupInternal(
    localFolder = "",
    onProgress?: SyncProgressListener
  ): Promise<SyncResult> {
    const result: SyncResult = { uploaded: 0, downloaded: 0, conflicts: [], deleted: 0, skipped: 0, failed: 0, errors: [] };

    reportSyncProgress(onProgress, fileProgress("meta", "读取同步记录"));
    const meta = await this.loadMeta();
    reportSyncProgress(onProgress, fileProgress("scan-local", "扫描本地文件"));
    const localFiles = this.buildLocalFileMap(localFolder);
    reportSyncProgress(onProgress, fileProgress("scan-remote", "扫描云端文件"));
    const remoteRoot = this.remoteRoot(localFolder);
    await this.client.mkdir(remoteRoot);
    const remoteFiles = await this.buildRemoteFileMap(remoteRoot);
    reportSyncProgress(onProgress, fileProgress("plan", "计算同步计划"));
    const plans = meta.buildSyncPlan(localFiles, remoteFiles);
    const uploadPlans = plans.filter((p) =>
      p.action === SyncAction.Upload ||
      p.action === SyncAction.LocalOnly ||
      p.action === SyncAction.Conflict
    );

    let done = 0;
    reportSyncProgress(onProgress, fileProgress("transfer", "上传文件", { current: 0, total: uploadPlans.length }));
    for (const plan of uploadPlans) {
      done++;
      reportSyncProgress(onProgress, fileProgress("transfer", "上传", { current: done, total: uploadPlans.length, detail: plan.path }));
      try {
        await this.doUpload(plan, meta, result);
      } catch (err) {
        result.failed++;
        result.errors.push(`${plan.path}: ${(err as Error).message}`);
      }
    }

    result.skipped = plans.length - uploadPlans.length;
    reportSyncProgress(onProgress, fileProgress("save-meta", "保存同步记录"));
    await this.saveMeta(meta);

    return result;
  }

  // ── 恢复（只下载） ─────────────────────────────────────────

  async restore(localFolder = "", overwrite = false, onProgress?: SyncProgressListener): Promise<SyncResult> {
    return withFileSyncLock(this.app, () => this.restoreInternal(localFolder, overwrite, onProgress));
  }

  private async restoreInternal(
    localFolder = "",
    overwrite = false,
    onProgress?: SyncProgressListener
  ): Promise<SyncResult> {
    const result: SyncResult = { uploaded: 0, downloaded: 0, conflicts: [], deleted: 0, skipped: 0, failed: 0, errors: [] };

    reportSyncProgress(onProgress, fileProgress("scan-remote", "扫描云端文件"));
    const remoteRoot = this.remoteRoot(localFolder);
    const remoteFiles = await this.client.listAllFiles(remoteRoot, true);
    const root = this.config.remotePath.replace(/\/+$/, "");
    const total = remoteFiles.filter((f) => !f.isdir).length;
    reportSyncProgress(onProgress, fileProgress("transfer", "下载文件", { current: 0, total }));

    let done = 0;
    for (const entry of remoteFiles) {
      if (entry.isdir) continue;
      done++;
      if (!entry.path.startsWith(remoteRoot + "/")) { result.skipped++; continue; }
      const localPath = entry.path.slice(root.length + 1);
      if (this.shouldIgnorePath(localPath, entry.size)) { result.skipped++; continue; }
      reportSyncProgress(onProgress, fileProgress("transfer", "下载", { current: done, total, detail: localPath }));

      if (!overwrite && this.app.vault.getAbstractFileByPath(localPath)) {
        result.skipped++;
        continue;
      }

      try {
        const content = await this.client.downloadFile(entry.path);
        if (!content) { result.failed++; result.errors.push(`Download failed: ${entry.path}`); continue; }
        await this.writeLocalFile(localPath, content);
        result.downloaded++;
      } catch (err) {
        result.failed++;
        result.errors.push(`${localPath}: ${(err as Error).message}`);
      }
    }

    return result;
  }

  // ── Token 管理 ─────────────────────────────────────────────

  async ensureValidToken(): Promise<boolean> {
    if (!this.config.accessToken) return false;
    if (!this.client.isTokenExpired()) return true;
    const refreshed = await this.client.refreshAccessToken();
    if (!refreshed) return false;
    this.config.accessToken = refreshed.accessToken;
    this.config.tokenExpiresAt = new Date(Date.now() + refreshed.expiresIn * 1000).toISOString();
    return true;
  }

  // ── 配置同步 ───────────────────────────────────────────────

  async pushConfig(settings: DeepSeekSettings, deviceId: string): Promise<boolean> {
    const syncable: SyncableConfig = {
      baseUrl: settings.baseUrl,
      model: settings.model,
      savePath: settings.savePath,
      conceptsPath: settings.conceptsPath,
      questionsIndexPath: settings.questionsIndexPath,
      autoOpenGraph: settings.autoOpenGraph,
      baiduRemotePath: settings.baiduSync.remotePath,
      baiduAutoBackup: settings.baiduSync.autoBackup,
      baiduIgnorePattern: settings.baiduSync.ignorePattern,
      baiduFileSizeLimitMB: settings.baiduSync.fileSizeLimitMB,
      updatedAt: new Date().toISOString(),
      deviceId,
    };

    const bytes = new TextEncoder().encode(JSON.stringify(syncable, null, 2));
    await this.client.mkdir(controlDir(this.config.remotePath));
    return this.client.uploadFile(bytes.buffer, configRemotePath(this.config.remotePath));
  }

  async pullConfig(localUpdatedAt?: string): Promise<SyncableConfig | null> {
    try {
      const fresh = await this.client.downloadFile(configRemotePath(this.config.remotePath));
      const legacy = fresh ? null : await this.client.downloadFile(legacyConfigRemotePath(this.config.remotePath));
      if (legacy) {
        // 旧版根目录配置迁移到 _istart/，失败不影响本次拉取
        await this.client.mkdir(controlDir(this.config.remotePath));
        if (await this.client.uploadFile(legacy, configRemotePath(this.config.remotePath))) {
          await this.client.deleteFile(legacyConfigRemotePath(this.config.remotePath));
        }
      }
      const buf = fresh ?? legacy;
      if (!buf) return null;

      const parsed: unknown = JSON.parse(new TextDecoder().decode(buf));
      if (!parsed || typeof parsed !== "object") return null;
      const remote = parsed as SyncableConfig;

      if (localUpdatedAt && new Date(localUpdatedAt) >= new Date(remote.updatedAt)) {
        return null;
      }

      return remote;
    } catch {
      return null;
    }
  }

  static applyRemoteConfig(settings: DeepSeekSettings, remote: SyncableConfig): DeepSeekSettings {
    return {
      ...settings,
      baseUrl: remote.baseUrl,
      model: remote.model,
      savePath: remote.savePath,
      conceptsPath: remote.conceptsPath,
      questionsIndexPath: remote.questionsIndexPath,
      autoOpenGraph: remote.autoOpenGraph,
      baiduSync: {
        ...settings.baiduSync,
        remotePath: remote.baiduRemotePath,
        // Automatic behavior is a local preference and is never enabled by remote config.
        autoBackup: settings.baiduSync.autoBackup,
        ignorePattern: remote.baiduIgnorePattern,
        fileSizeLimitMB: remote.baiduFileSizeLimitMB,
      },
    };
  }

  // ── 私有方法 ───────────────────────────────────────────────

  private async doUpload(plan: SyncPlan, meta: BaiduSyncMeta, result: SyncResult) {
    const abstract = this.app.vault.getAbstractFileByPath(plan.path);
    if (!abstract || !(abstract instanceof TFile)) return;
    if (this.shouldIgnore(abstract)) { result.skipped++; return; }

    const remotePath = this.toRemotePath(plan.path, "");
    const remoteDir = remotePath.substring(0, remotePath.lastIndexOf("/"));
    if (remoteDir) await this.client.mkdir(remoteDir);

    const content = await this.app.vault.readBinary(abstract);
    const ok = await this.client.uploadFile(content, remotePath);
    if (ok) {
      meta.recordSync(plan.path, abstract.stat.mtime, Math.floor(Date.now() / 1000), abstract.stat.size);
      result.uploaded++;
    } else {
      result.failed++;
      result.errors.push(`Upload failed: ${plan.path}`);
    }
  }

  private async doDownload(plan: SyncPlan, meta: BaiduSyncMeta, result: SyncResult) {
    const remotePath = this.toRemotePath(plan.path, "");
    const content = await this.client.downloadFile(remotePath);
    if (!content) { result.failed++; result.errors.push(`Download failed: ${plan.path}`); return; }

    await this.writeLocalFile(plan.path, content);
    const abstract = this.app.vault.getAbstractFileByPath(plan.path);
    const mtime = (abstract instanceof TFile) ? abstract.stat.mtime : Date.now();
    meta.recordSync(plan.path, mtime, plan.remoteMtime ?? 0, content.byteLength);
    result.downloaded++;
  }

  private async handleConflict(
    plan: SyncPlan,
    meta: BaiduSyncMeta,
    result: SyncResult,
    strategy: "ask" | "local" | "remote" | "keep-both"
  ) {
    result.conflicts.push(plan.path);

    if (strategy === "ask") return;
    const local = this.app.vault.getAbstractFileByPath(plan.path);
    if (strategy === "local") {
      if (local instanceof TFile) await this.doUpload(plan, meta, result);
      else if (await this.client.deleteFile(this.toRemotePath(plan.path, ""))) { meta.delete(plan.path); result.deleted++; }
      else throw new Error(`Delete failed: ${plan.path}`);
    } else if (strategy === "remote") {
      if (plan.remoteMtime !== undefined) await this.doDownload(plan, meta, result);
      else {
        if (local instanceof TFile) await this.app.fileManager.trashFile(local);
        meta.delete(plan.path); result.deleted++;
      }
    } else {
      const conflictPath = plan.path.replace(/(\.\w+)?$/, `.conflict$1`);
      const abstract = this.app.vault.getAbstractFileByPath(plan.path);
      if (abstract instanceof TFile) await this.app.vault.rename(abstract, conflictPath);

      if (plan.remoteMtime !== undefined) await this.doDownload(plan, meta, result);
      else { meta.delete(plan.path); result.deleted++; }
      new Notice(`冲突：${plan.path}，本地版本已保存为 ${conflictPath}`);
    }
  }

  // ── Meta 持久化 ────────────────────────────────────────────

  private async loadMeta(): Promise<BaiduSyncMeta> {
    try {
      const fresh = await this.client.downloadFile(metaRemotePath(this.config.remotePath));
      if (fresh) return new BaiduSyncMeta(new TextDecoder().decode(fresh));
      const legacy = await this.client.downloadFile(legacyMetaRemotePath(this.config.remotePath));
      if (legacy) {
        const meta = new BaiduSyncMeta(new TextDecoder().decode(legacy));
        await this.migrateMeta(legacy);
        return meta;
      }
    } catch {
      // 首次同步，meta 不存在
    }
    return new BaiduSyncMeta();
  }

  /** 旧版将元数据放在 remotePath 根目录，读取后尽力迁移到 _istart/ 下 */
  private async migrateMeta(bytes: ArrayBuffer): Promise<void> {
    try {
      await this.client.mkdir(controlDir(this.config.remotePath));
      if (await this.client.uploadFile(bytes, metaRemotePath(this.config.remotePath))) {
        await this.client.deleteFile(legacyMetaRemotePath(this.config.remotePath));
      }
    } catch {
      // 迁移失败不影响本次同步，下次重试
    }
  }

  private async saveMeta(meta: BaiduSyncMeta) {
    await this.client.mkdir(controlDir(this.config.remotePath));
    const bytes = new TextEncoder().encode(meta.toJSON());
    await this.client.uploadFile(bytes.buffer, metaRemotePath(this.config.remotePath));
  }

  // ── 文件映射构建 ───────────────────────────────────────────

  private buildLocalFileMap(folder: string): Map<string, number> {
    const map = new Map<string, number>();
    const files = this.app.vault.getFiles();
    for (const f of files) {
      if (folder && f.path !== folder && !f.path.startsWith(folder.replace(/\/+$/, "") + "/")) continue;
      if (this.shouldIgnore(f)) continue;
      map.set(f.path, f.stat.mtime);
    }
    return map;
  }

  async scan(localFolder = "", onProgress?: SyncProgressListener): Promise<SyncPlan[]> {
    reportSyncProgress(onProgress, fileProgress("meta", "读取同步记录"));
    const meta = await this.loadMeta();
    reportSyncProgress(onProgress, fileProgress("scan-local", "扫描本地文件"));
    const localFiles = this.buildLocalFileMap(localFolder);
    reportSyncProgress(onProgress, fileProgress("scan-local", "扫描本地文件", { current: localFiles.size, total: localFiles.size }));
    reportSyncProgress(onProgress, fileProgress("scan-remote", "扫描云端文件"));
    const remoteFiles = await this.buildRemoteFileMap(this.remoteRoot(localFolder));
    reportSyncProgress(onProgress, fileProgress("scan-remote", "扫描云端文件", { current: remoteFiles.size, total: remoteFiles.size }));
    reportSyncProgress(onProgress, fileProgress("plan", "计算同步计划"));
    return meta.buildSyncPlan(localFiles, remoteFiles);
  }

  private async buildRemoteFileMap(remoteRoot: string): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    const root = this.config.remotePath.replace(/\/+$/, "");
    const entries = await this.client.listAllFiles(remoteRoot, true);
    for (const entry of entries) {
      if (entry.isdir || !entry.path.startsWith(root + "/")) continue;
      const path = entry.path.slice(root.length + 1);
      if (this.shouldIgnorePath(path, entry.size)) continue;
      map.set(path, entry.server_mtime);
    }
    return map;
  }

  // ── 工具方法 ───────────────────────────────────────────────

  assertSyncFolder(folder: string): void {
    if (folder && this.shouldIgnorePath(folder.replace(/\/+$/, ""), 0)) throw new Error("目录超出笔记同步范围");
  }

  isSyncableFile(file: TFile): boolean { return !this.shouldIgnore(file); }

  private remoteRoot(localFolder: string): string {
    this.assertSyncFolder(localFolder);
    return `${this.config.remotePath}${localFolder ? "/" + localFolder : ""}`.replace(/\/+/g, "/").replace(/\/+$/, "");
  }

  private toRemotePath(localPath: string, _localFolder: string): string {
    return `${this.config.remotePath}/${localPath}`.replace(/\/+/g, "/");
  }

  private shouldIgnore(file: TFile): boolean { return this.shouldIgnorePath(file.path, file.stat.size); }

  private shouldIgnorePath(path: string, size: number): boolean {
    if (!path || /[\\:]/.test(path) || Array.from(path).some(char => char.charCodeAt(0) < 32) || path.split("/").some(part => !part || part.startsWith("."))) return true;
    if (path === this.app.vault.configDir || path.startsWith(`${this.app.vault.configDir}/`)) return true;
    if (CONTROL_PATH_PATTERN.test(path) || path === META_FILENAME || path === CONFIG_FILENAME) return true;
    if (size > this.config.fileSizeLimitMB * 1024 * 1024) return true;
    if (this.config.ignorePattern && new RegExp(this.config.ignorePattern).test(path)) return true;
    return false;
  }

  private async writeLocalFile(localPath: string, content: ArrayBuffer) {
    if (this.shouldIgnorePath(localPath, content.byteLength)) throw new Error(`文件超出同步范围：${localPath}`);
    const dir = localPath.substring(0, localPath.lastIndexOf("/"));
    if (dir) {
      const exists = await this.app.vault.adapter.exists(dir);
      if (!exists) await this.app.vault.adapter.mkdir(dir);
    }
    const existing = this.app.vault.getAbstractFileByPath(localPath);
    if (existing instanceof TFile) {
      await this.app.vault.modifyBinary(existing, content);
    } else {
      await this.app.vault.createBinary(localPath, content);
    }
  }
}
