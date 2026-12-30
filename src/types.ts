import { DEFAULT_AGENT_SETTINGS, type AgentSettings } from "./core/agent/types";
import { DEFAULT_PUBLISHING_SETTINGS, type PublishingSettings } from "./core/publishing/types";
import { DEFAULT_TERMINAL_SETTINGS, type TerminalSettings } from "./features/terminal/types";
export interface DeepSeekSettings {
  /** 本地知识阅读器收藏的笔记路径。 */
  knowledgeReaderFavorites?: string[];
  publishing: PublishingSettings;
  agent: AgentSettings;
  terminal: TerminalSettings;
  apiKey: string;
  baseUrl: string;
  model: "deepseek-flash" | "deepseek-v4-flash" | "deepseek-v4-pro";
  outputStyle: "minimal" | "technical" | "product" | "academic" | "knowledge-base" | "story" | "dashboard";
  savePath: string;
  autoOpenGraph: boolean;
  conceptsPath: string;
  questionsIndexPath: string;
  writingPath: string;
  continueContextChars: number;
  writingContextScope: "full" | "nearby";
  continueTargetWords: number;
  insertTargetWords: number;
  continueMode: "cursor" | "chapter";
  annotationCommentStyle: "inline" | "footnote";
  annotationCollapseSidebarOnMobile: boolean;
  skills: SkillSettings;
  floatingToolbar: FloatingToolbarSettings;
  baiduSync: BaiduSyncConfig;
}

/** Editor selection/cursor floating action bar. */
export interface FloatingToolbarSettings {
  enabled: boolean;
  showOnSelection: boolean;
  /** Show a small trigger after the cursor is idle; click to expand the toolbar. */
  showAtCursor: boolean;
  /** Desktop only unless explicitly enabled. */
  mobile: boolean;
}

export const DEFAULT_FLOATING_TOOLBAR_SETTINGS: FloatingToolbarSettings = {
  enabled: true,
  showOnSelection: true,
  showAtCursor: false,
  mobile: false,
};

export function loadFloatingToolbarSettings(saved?: Partial<FloatingToolbarSettings>): FloatingToolbarSettings {
  return {
    ...DEFAULT_FLOATING_TOOLBAR_SETTINGS,
    ...saved,
    enabled: saved?.enabled !== false,
    showOnSelection: saved?.showOnSelection !== false,
    showAtCursor: saved?.showAtCursor === true,
    mobile: saved?.mobile === true,
  };
}

/** Local writing-skill discovery and injection. Skill files remain standard Agent Skills. */
export interface SkillSettings {
  enabled: boolean;
  /** Vault-relative roots, e.g. Skills and .agents/skills. */
  roots: string[];
  /** Total maximum characters injected into one AI request. */
  maxChars: number;
  /** Skill IDs excluded from automatic injection. */
  disabledSkillIds: string[];
  /** If true, writing skills are only injected for writing contexts or writing AI features. */
  writingOnly: boolean;
}

export const DEFAULT_SKILL_ROOTS = ["Skills", ".agents/skills"];

export const DEFAULT_SKILL_SETTINGS: SkillSettings = {
  enabled: true,
  roots: [...DEFAULT_SKILL_ROOTS],
  maxChars: 6000,
  disabledSkillIds: [],
  writingOnly: true,
};

export function loadSkillSettings(saved?: Partial<SkillSettings>): SkillSettings {
  const savedRoots = Array.isArray(saved?.roots) ? saved?.roots ?? [] : [];
  const roots = savedRoots.filter((root): root is string => typeof root === "string" && root.trim().length > 0);
  const savedMax = saved?.maxChars;
  const maxChars = typeof savedMax === "number" && Number.isFinite(savedMax) && savedMax > 0
    ? Math.min(20000, Math.round(savedMax))
    : DEFAULT_SKILL_SETTINGS.maxChars;
  const disabledSkillIds = Array.isArray(saved?.disabledSkillIds)
    ? (saved?.disabledSkillIds ?? []).filter((id): id is string => typeof id === "string")
    : [];
  return {
    ...DEFAULT_SKILL_SETTINGS,
    ...saved,
    enabled: saved?.enabled !== false,
    roots: roots.length ? roots : [...DEFAULT_SKILL_ROOTS],
    maxChars,
    disabledSkillIds,
    writingOnly: saved?.writingOnly !== false,
  };
}

export interface BaiduSyncConfig {
  enabled: boolean;
  syncEngine: "git" | "files";
  autoSync: boolean;       // 前台自动同步，默认关闭，不跨设备同步此偏好
  autoPullConfig: boolean; // 启动时拉取配置，默认关闭
  appId: string;           // 百度开放平台 App ID
  appSecret: string;       // App Secret
  accessToken: string;
  refreshToken: string;
  tokenExpiresAt: string;  // ISO 时间字符串
  remotePath: string;      // 远端备份根目录，如 /apps/istart-note-ai
  autoBackup: boolean;     // 每次生成笔记后自动备份
  ignorePattern: string;   // 忽略规则（正则）
  fileSizeLimitMB: number; // 单文件大小限制
}

export const DEFAULT_BAIDU_SYNC_CONFIG: BaiduSyncConfig = {
  enabled: false,
  syncEngine: "git",
  autoSync: false,
  autoPullConfig: false,
  appId: "",
  appSecret: "",
  accessToken: "",
  refreshToken: "",
  tokenExpiresAt: "",
  remotePath: "/apps/istart-note-ai",
  autoBackup: false,
  ignorePattern: "",
  fileSizeLimitMB: 100,
};

export function loadBaiduSyncConfig(saved?: Partial<BaiduSyncConfig>): BaiduSyncConfig {
  return {
    ...DEFAULT_BAIDU_SYNC_CONFIG,
    ...saved,
    // Do not silently change an existing vault's synchronization protocol.
    syncEngine: saved?.syncEngine ?? (saved ? "files" : "git"),
    autoSync: saved?.autoSync === true,
    autoPullConfig: saved?.autoPullConfig === true,
  };
}

export const DEFAULT_SETTINGS: DeepSeekSettings = {
  publishing: { ...DEFAULT_PUBLISHING_SETTINGS },
  agent: { ...DEFAULT_AGENT_SETTINGS },
  terminal: { ...DEFAULT_TERMINAL_SETTINGS },
  apiKey: "",
  baseUrl: "https://api.deepseek.com",
  model: "deepseek-flash",
  outputStyle: "knowledge-base",
  savePath: "Knowledge/Q&A",
  autoOpenGraph: false,
  conceptsPath: "Knowledge/Concepts",
  questionsIndexPath: "Knowledge/Questions",
  writingPath: "Writing",
  continueContextChars: 2000,
  writingContextScope: "full",
  continueTargetWords: 800,
  insertTargetWords: 200,
  continueMode: "cursor",
  annotationCommentStyle: "inline",
  annotationCollapseSidebarOnMobile: true,
  skills: { ...DEFAULT_SKILL_SETTINGS, roots: [...DEFAULT_SKILL_ROOTS] },
  floatingToolbar: { ...DEFAULT_FLOATING_TOOLBAR_SETTINGS },
  baiduSync: { ...DEFAULT_BAIDU_SYNC_CONFIG },
};

/**
 * 可跨设备同步的配置（不含凭证）
 * 存储在百度云：{remotePath}/_istart/istart-config.json（旧版为 {remotePath}/istart-config.json，读取时自动迁移）
 */
export interface SyncableConfig {
  // DeepSeek
  baseUrl: string;
  model: DeepSeekSettings["model"];
  // 路径
  savePath: string;
  conceptsPath: string;
  questionsIndexPath: string;
  // 行为
  autoOpenGraph: boolean;
  // 同步规则（不含凭证）
  baiduRemotePath: string;
  baiduAutoBackup: boolean;
  baiduIgnorePattern: string;
  baiduFileSizeLimitMB: number;
  // 元信息
  updatedAt: string; // ISO，用于多设备冲突判断
  deviceId: string;  // 最后更新的设备标识
}

export type CompletionDepth = "light" | "standard";

export type QuestionCategory = "new" | "refinement" | "expansion";

export interface QuestionClassification {
  category: QuestionCategory;
  parent: string | null;       // 父问题标题（refinement 时有值）
  related: string[];           // 相关问题标题列表
  confidence: number;          // 0-1
  refinements: string[];       // 推荐深化问题
  expansions: string[];        // 推荐扩展问题
}

export interface ConceptCompletionResult {
  definition: string;
  explanation: string;
  examples: string[];
  related_concepts: { name: string; relation: string; description: string }[];
  related_questions: string[];
  tags: string[];
  domain?: string; // 知识领域（技术、经济、哲学等）
}

export interface DeepSeekResponse {
  answer: string;
  concepts: string[];
  relations: Relation[];
  tags: string[];
}

export interface Relation {
  from: string;
  relation: string;
  to: string;
}

export interface ContextQAInput {
  question: string;
  context: string;           // 框选内容
  sourceNote: string;        // 来源文件路径
  surroundingContext?: string; // 上下文段落（可选）
}

export interface ContextQAResponse {
  answer: string;
  concepts: string[];
  relations: Relation[];
  suggested_questions: string[];
  tags: string[];
}
