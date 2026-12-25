# IStart Notes (启点笔记)

Turn an Obsidian vault into a knowledge base you can question and a writing space you can continue. It is for people who already use Obsidian and want AI help with reading notes, drafting long-form text, annotating, and checking typos.

<p align="center">
  <a href="./README.zh-CN.md">简体中文</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#what-do-you-want-to-do">What do you want to do</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#feature-list">Feature list</a> ·
  <a href="#privacy">Privacy</a> ·
  <a href="#current-limitations">Current limitations</a>
</p>

<p align="center">
  <img alt="Version" src="https://img.shields.io/github/v/release/yan-istart/IStart-Note-AI-Plugin?include_prereleases">
  <img alt="License" src="https://img.shields.io/github/license/yan-istart/IStart-Note-AI-Plugin">
  <img alt="CI" src="https://img.shields.io/github/actions/workflow/status/yan-istart/IStart-Note-AI-Plugin/ci.yml?branch=main">
  <img alt="Obsidian" src="https://img.shields.io/badge/Obsidian-1.7.2%2B-7C3AED">
</p>

Current version **2.9.2**. Minimum Obsidian version: **1.7.2**. The UI currently uses Chinese labels; English names below describe those controls.

Search names: **启点笔记**, **IStart Notes**, **IStart-Note-AI**, and plugin id `istart-note-ai`. The community store lists the plugin as **IStart-Note-AI**. Searching only 启点笔记 may miss it. The store browse description comes from Obsidian's community plugin list and can lag behind this repository.

[![Knowledge Workbench domain atlas with topic cards, relationships and suggested learning paths](./docs/screenshots/knowledge-desktop-overview.png)](./docs/screenshots/knowledge-desktop-overview.png)

> **Development preview based on 2.9.2:** the Knowledge Workbench is an upcoming feature, not included in the released 2.9.2 package. These are screenshots from the running source build. Select an image for its full size.

## What it does

- **Read in**: ask questions about the current note or the vault, and generate Q&A, concept pages, and reading projects.
- **Write out**: continue, insert, or draft the next chapter, with outlines, characters, settings, and writing skills.
- **Daily support**: sidebar annotations, typo locations, document cleanup, and optional data sync.

This is not a plain Markdown editor. Q&A, continuation, and proofreading need your own API key.

## Quick Start

1. Install the plugin. See [Installation](#installation). The community store and settings page show **IStart-Note-AI**; that is IStart Notes.
2. Open **Settings → IStart-Note-AI → 辅助 → AI 服务** and enter your API key. The settings page uses Chinese labels.
3. Click the **启点笔记** ribbon icon, or run **打开启点笔记** from the command palette.
4. Send a first request, for example: `总结当前笔记的三个要点`.

If the assistant replies, installation and model setup succeeded.

## What do you want to do

| Goal | How to start |
| --- | --- |
| Ask about the current note or vault | Open the assistant in Q&A mode; use `@` to cite a note |
| Continue from the cursor | Open a note and run Continue, or use the chapter status-bar button |
| Annotate selected text | In editing mode, select text and run Add annotation or AI annotation |
| Check typos | In editing mode, run 错别字甄别, then click a result to jump to the source |
| Start a novel or long-form project | Use New work in the assistant task shortcuts |
| Keep a consistent writing style | Put `SKILL.md` under `Skills/`, then rescan in Settings → Skill |

## Installation

### Community plugins

Open **Settings → Community plugins → Browse** and search for **IStart-Note-AI**. Do not rely on 启点笔记 or IStart Notes as the store search term. If it appears, install and enable it. Otherwise use manual installation.

### Manual

Download `main.js`, `manifest.json`, and `styles.css` from [GitHub Release 2.9.2](https://github.com/yan-istart/IStart-Note-AI-Plugin/releases/tag/2.9.2) and place them in `<vault>/.obsidian/plugins/istart-note-ai/`. Then enable the plugin.

### Build from source

```bash
npm ci
npm run build
# → dist/main.js, dist/manifest.json, dist/styles.css
```

> Brand name: 启点笔记 (IStart Notes). The community store requires the `manifest.json` display name to stay **IStart-Note-AI**. The plugin ID `istart-note-ai` and the manual-install folder remain unchanged.

Run `npm run check:obsidian` for the official Obsidian recommended quality checks, including source, `manifest.json`, `package.json` and `LICENSE`. Warnings fail the check. `npm run ci` runs these checks, tests, type checking and the production build; GitHub CI and release builds use the same rules. See [quality checks](./docs/quality-checks.md) for scope and compatibility details.

---

## Screenshots

### Knowledge Workbench (development preview)

Browse topic groups, learning paths and linked knowledge, then open a full Markdown reading view with the command **打开知识工作台** (Open Knowledge Workbench). Rerank and MMR are example educational cards; they do not imply that Vault Q&A uses those retrieval algorithms. See [knowledge cards](./docs/knowledge-cards.md).

| Visual knowledge card | In-depth reading |
| --- | --- |
| [![Rerank flow, before-and-after ranking and comparison table](./docs/screenshots/knowledge-desktop-visualizations.png)](./docs/screenshots/knowledge-desktop-visualizations.png) | [![MMR formula, worked example and related concepts](./docs/screenshots/knowledge-desktop-reading.png)](./docs/screenshots/knowledge-desktop-reading.png) |

#### Responsive layout

<p align="center">
  <a href="./docs/screenshots/knowledge-mobile-overview.png"><img src="./docs/screenshots/knowledge-mobile-overview.png" alt="Two-column narrow domain atlas" width="245"></a>
  <a href="./docs/screenshots/knowledge-mobile-topic.png"><img src="./docs/screenshots/knowledge-mobile-topic.png" alt="Narrow topic detail and concept relationships" width="245"></a>
  <a href="./docs/screenshots/knowledge-mobile-reading.png"><img src="./docs/screenshots/knowledge-mobile-reading.png" alt="Narrow card reading view, vertical flow and ranking" width="245"></a>
</p>

*Left to right: domain, topic, card. Captured in a 390 × 844 responsive viewport in desktop Obsidian, not native iOS or Android screenshots.*

### Existing core features

Captured in a separate demonstration vault with fictional notes, sessions and writing projects. No external model was called, no content was published, and no cloud data was synchronized.

| Agent and Vault Q&A | Writing and story enactment |
| --- | --- |
| [![Illustrative saved session with source citations, execution steps and pending change](./docs/screenshots/agent-desktop.png)](./docs/screenshots/agent-desktop.png) | [![Fictional chapter, cast and story enactment configuration](./docs/screenshots/writing-desktop.png)](./docs/screenshots/writing-desktop.png) |

| Annotations and source navigation | Content distribution |
| --- | --- |
| [![Highlight, annotation list, source selection and floating shortcuts](./docs/screenshots/annotations-desktop.png)](./docs/screenshots/annotations-desktop.png) | [![Local draft preview, cover and disconnected target-platform accounts](./docs/screenshots/publishing-desktop.png)](./docs/screenshots/publishing-desktop.png) |

| Data sync and local Git diff | Embedded desktop terminal |
| --- | --- |
| [![Line-by-line comparison against a demonstration Git snapshot, not cloud sync](./docs/screenshots/sync-desktop.png)](./docs/screenshots/sync-desktop.png) | [![Connected terminal listing files in the demonstration writing directory](./docs/screenshots/terminal-desktop.png)](./docs/screenshots/terminal-desktop.png) |

## Feature list

Implemented features are grouped below by capability. AI capabilities run as tools inside the assistant, using inline shortcuts, existing commands or natural-language requests. Items marked **Agent conversation** are available through natural-language requests in the assistant.

### Workspace and shortcuts

- **Unified workspace** — one ribbon icon with assistant, annotations, and data-sync pages.
- **Inline task shortcuts** — expand common writing, document, knowledge, and import tasks in the assistant.
- **Contextual shortcuts** — available actions reflect the current note, chapter type, selection, and cursor.
- **Commands and context menus** — use Obsidian commands, editor menus, and selected file-menu actions.
- **Selection toolbar** — annotate, polish, expand, or explain selected text.
- **Cursor-idle entry** — optionally expand continuation, insertion, summary, and other cursor actions.
- **Writing status bar** — continue or generate the next chapter from chapter notes.
- **Embedded terminal (desktop)** — the sidebar 终端 tab embeds an interactive console for running opencode, codex, and other CLI tools inside Obsidian. First use transparently checks Node.js 24+, downloads and starts the local terminal service (progress shown, versioned installs reused, existing environments reused); command palette, context menus, and an **Open system terminal** button remain as fallbacks.

### Agent conversations and tasks

- **Ask mode** — read, search, summarize, and explain without creating file-change proposals.
- **Agent mode** — combine tools for knowledge, writing, reading, annotations, and templates.
- **Independent sessions** — separate messages, input drafts, references, and execution modes.
- **Session management** — search, pin, rename, archive, delete, branch, and export Markdown.
- **Context references** — attach notes with `@` or capture source text, selections, and cursor positions.
- **Task shortcuts** — continuation, polish, summary, and other action buttons invoke their tools directly.
- **Shared task cards** — enter question, project, template, and writing parameters inside the assistant.
- **Follow-up draft revision** — shorten, rewrite, or restructure generated content before saving it.
- **Preview and apply** — inspect paths and content changes before writing; changed source text blocks overwrites.
- **Execution records** — inspect tool steps, status, results, and source references.
- **Task recovery** — stop generation, regenerate, or continue from saved tool checkpoints.
- **Persistent history** — save sessions and task cards locally; optionally share history without model or Baidu credentials.
- **Streaming replies** — optionally display incremental answers, with a full-response fallback when browser CORS prevents streaming.
- **Skill overview panel** — expand 写作 Skill in the composer to review discovered skills, their on/off state, and this turn's expected injection; rows jump to Skill settings, with an inline rescan.

### Knowledge and reading

- **Knowledge Workbench (development preview)** — dynamic domain atlas, searchable cards, typed relationships and prerequisite-based learning paths.
- **Visual knowledge cards (development preview)** — flows, timelines, ranking comparisons, charts, tables and formulas, with a responsive layout and editable original Markdown.
- **Card authoring (development preview)** — create domains and cards, edit metadata, batch-register existing concept notes after preview, and turn selected text into visual blocks. See [knowledge cards](./docs/knowledge-cards.md).

- **Vault QA** — retrieve related vault notes and answer with `[[source]]` references.
- **Question classification** — distinguish new, refinement, and expansion questions.
- **Structured Q&A and graphs** — preview Q&A, concept placeholders, follow-ups, indexes, and Mermaid question-evolution graphs.
- **Empty-concept scanning** — list pages needing completion and specify what to process next.
- **Concept completion** — preview definitions, explanations, examples, and links, individually or in batches of up to five.
- **Reading-project planning** — generate a reading map, chapter templates, and concept placeholders from a book and optional contents.
- **Pre-reading questions and project continuation (Agent conversation)** — fill chapters incrementally while preserving handwritten notes and updating progress.
- **Chapter summaries (Agent conversation)** — organize chapter content from reading material.
- **Feynman checks (Agent conversation)** — generate questions to test chapter understanding.
- **Knowledge-debt check (Agent)** — review empty concepts, orphan questions, unfinished reading, and stale drafts.
- **Knowledge-index management** — update the index incrementally or rebuild it from settings.
- **Practical templates** — create checklists, SOPs, routines, action plans, reviews, question lists, decisions, and custom templates.
- **Template usage and daily records** — choose one-off, template, or recurring use, optionally generate today's record, and select an evidence policy.

### Writing and fiction

- **New works** — create novel, paper, or general-article projects.
- **Project planning** — preview the home page, outline, chapter synopses, and templates; novels also include character and world-setting cards.
- **Manuscript import** — import pasted text, the current note, vault files/folders, or desktop `.md`/`.txt` sources while preserving originals.
- **Import preparation** — split, preview, merge, classify, clean, and infer style/settings from existing material.
- **Continuation** — write at the cursor or document end with current prose and relevant project material.
- **Insertion** — bridge existing passages using the text on both sides of the cursor.
- **Next chapter** — generate prose from the outline and preview the new chapter file.
- **Polish and expansion** — revise selected text while preserving facts, plot, and voice.
- **Generation parameters** — set independent continuation/insertion lengths, context scope, continuation position, and instructions.
- **Character extraction** — preview new character cards from a writing-project chapter.
- **Story enactment** — choose one to four characters and one to three rounds; characters generate their own lines and a narrator adds transitions.
- **Scene confirmation** — revise and approve a scene before using it in later enactment or character analysis.
- **Character evolution** — preview evidence-backed card updates from confirmed scenes and feed applied changes into later enactment.

### Writing skills

- **Standard skill files** — discover local `SKILL.md` bodies as writing rules.
- **Three-layer matching** — select shared craft, genre, and current-work guidance.
- **Project detection** — use `_作品.md` to identify the work, directory, and genre.
- **Skill management** — configure roots, rescan, enable individual skills, and bound injected content.
- **File reuse** — share skill files with Codex/OpenCode; see [Writing skills quick setup](#writing-skills-quick-setup).

### Annotations and documents

- **Local highlights and comments** — add `==highlights==`, inline comments, or footnotes to a selection.
- **Annotation overview** — browse the current note or whole vault, including Obsidian comments.
- **Annotation maintenance** — search, filter, navigate to source, edit, copy, and remove entries.
- **AI annotation** — preview a comment drafted from a selection and nearby context.
- **Annotation suggestions** — request AI suggestions for an existing comment or continue discussing it in Agent.
- **Summary and explanation** — keep note summaries and selection explanations in the conversation.
- **Document beautification** — preview structure, Callouts, links, and optional Mermaid diagrams before replacement.
- **Typo checking** — check a note or selection, review corrections, and click to locate the source; no automatic replacement.
- **Diagrams and formulas (Agent conversation)** — generate Mermaid diagrams or LaTeX and preview insertion.

### IStart Data Sync

- **Dedicated settings** — manage sync mode, shared rules, storage, and configuration transfer separately.
- **Baidu Pan storage** — configure your application, authorization, and remote path; currently the supported storage service.
- **Whole-vault Git sync** — synchronize included notes, attachments, and deletions with a shared desktop/mobile JavaScript Git engine.
- **Incremental transfer and conflicts** — exchange version bundles, merge text, and resolve conflicts.
- **Version history** — browse vault versions, file lists, and changes between adjacent versions.
- **History restore** — restore a file or preview a whole-vault restore while retaining later history.
- **Local changes** — inspect added/modified/deleted summaries, path/type filters, badges, and line diffs.
- **Offline comparison** — compare with the latest local Git commit without network requests or new commits.
- **Legacy file mode** — retain backup, restore, status scanning, bidirectional sync, and per-file conflict choices.
- **Optional automation** — foreground Git sync and startup configuration pull are off by default and controlled per device.
- **Configuration transfer** — push/pull supported settings without model or Baidu credentials.

### Settings and platform support

- **AI service settings** — configure the API key, Base URL, and built-in model choices.
- **Output styles** — knowledge-base, technical, minimal, product, academic, story, and dashboard.
- **Directory settings** — configure Q&A, question indexes, concepts, and writing roots.
- **Agent preferences** — adjust streaming, tool steps, context budget, and shared history.
- **Mobile layout** — sidebar drawers, touch controls, source navigation, keyboard sizing, and an optional floating toolbar.
- **Desktop terminal settings** — default location, macOS terminal app, Linux terminal template, and embedded-terminal backend management (environment check, install/start, stop); device-local and excluded from configuration sync.
- **Local data and privacy** — Markdown notes, separate session/settings storage, no telemetry or plugin-operated server; see [Privacy](#privacy) for data flows.

---

## Agent task shortcuts

AI actions in assistant shortcuts, existing commands, editor menu, floating toolbar, and writing status bar share the assistant's conversations, tool execution, progress, and change previews.

- **Run directly** — continuation, insertion, polish, expansion, explanation, summary, next chapter, character extraction, AI annotation, and concept completion capture their source and invoke a tool. Explanation and summary use read-only Ask mode.
- **Fill parameters first** — questions, reading projects, new works, and practical templates use a shared inline card; click **开始任务** when ready.
- **Adjust this generation** — writing settings and quantity actions configure length, context scope, and continuation position, starting from saved defaults.
- **Scan before processing** — empty-concept scanning shows a list; specify pages or request batches in the conversation.

Explicit action buttons skip model-based planning. Follow up to revise an unsaved draft, then apply the latest preview. Regeneration preserves the task parameters and captured positions; stale selections/cursors cannot redirect a write. Task cards persist with the session across page switches and restarts.

Beautification, proofreading, knowledge-debt checks, annotation rewriting/suggestions and manuscript classification/analysis now use Agent tools. File preparation/import, ordinary annotation editing, sync and proofreading navigation retain native interfaces. The separate All features panel is removed; its command and both old AI quick-dialog commands open the assistant. See [Agent task shortcuts (Chinese)](./docs/agent-sidebar.md#任务快捷入口).

## Current limitations

- Vault QA searches titles, tags, headings, links, concepts, and domains using an in-memory metadata index. The sidebar search returns up to eight notes with 1,800-character snippets and can read longer excerpts on demand. There are no embeddings or full-text semantic search.
- Reading project tasks first generate a map and chapter templates. Continue the conversation to fill pre-reading questions. Dedicated commands for resuming a project, generating chapter summaries, and Feynman tests are not registered; use the assistant for these tasks.
- Ordinary notes support continuation and insertion between existing passages. Insertion reads both sides of the cursor and previews a connecting passage before writing; chapter notes also use the outline, characters, and settings. Next-chapter generation requires an open chapter note. New projects create chapter templates, not complete prose.
- Full context is the default: the complete current document, complete project outline, and every complete character/setting card. Other chapters' prose is not included automatically. Project sources still use `_作品.md`, `_大纲.md`, `_角色/`, and `_设定/` in the chapter's parent directory. Explicit nearby mode restores context clipping and name matching with three characters/two settings.
- Generation quantities are approximate prose-length targets. Legacy quick-dialog previews show actual character counts, excluding whitespace and including punctuation.
- Typo checking requires a configured AI provider and starts in editing mode. It checks the current note or selection, not the entire vault. AI suggestions can contain false positives or miss errors; there is no one-click replacement. Editing the source, moving it, or deleting it invalidates existing results and requires a fresh check.
- Git sync has automated engine and adapter tests. Actual Baidu authorization/network behavior and Android/iOS device behavior still require installation testing; see the sync documentation.
- Creating an annotation requires a text selection in editing mode. Text selection in reading mode is not supported for creation, though sidebar navigation works in both modes. There is no custom highlight-color picker; existing `<mark>` colors are displayed. The vault tab reads every Markdown note on first scan and lists at most 300 results, so use search and filters in large vaults. Selections crossing blank lines, heading/list blocks, or code blocks must be annotated in smaller parts.
- Writing skills inject only the `SKILL.md` body; `references/` and `scripts/` are not read or executed by the plugin. Codex/OpenCode auto-invocation depends on the description and is not guaranteed. `.agents` is hidden and the plugin's Git sync excludes hidden paths by default, so keep `Skills/` as the visible canonical root.
- The floating toolbar currently covers editing mode only; reading mode uses Obsidian's native menu. It is off on mobile by default to avoid overlapping the native selection menu, handles, and keyboard toolbar. The cursor-idle trigger is off by default.
- The embedded terminal is desktop-only and requires Node.js 24+. First use downloads the terminal service bundle (with per-platform PTY binaries) from the repository release; the service listens on 127.0.0.1 only, its token lives in `~/.istart-terminal/config.json`, and terminal commands/output never leave the machine. The system-terminal fallback also works in the macOS App Store sandboxed build.

---

## Configuration

Default AI settings: Base URL `https://api.deepseek.com`, model `deepseek-flash`, output style `knowledge-base`. Enter the root URL without a trailing slash or `/v1/chat/completions`, since the client appends that suffix.

The model dropdown offers `deepseek-flash` (DeepSeek V4.1 Flash, recommended), `deepseek-v4-pro`, and the legacy `deepseek-v4-flash` name. On the official DeepSeek endpoint, both Flash names currently route to DeepSeek V4.1 Flash; existing selections are preserved. Model versions on other compatible endpoints depend on the provider. There is no custom-model input or provider manager. See the [official model details](https://api-docs.deepseek.com/quick_start/pricing/).

Settings are organized into nine tabs:

| Tab | Key settings |
| --- | --- |
| **Publishing** | Device-local connection to an independently deployed service, publishing snapshot folder |
| **Knowledge** | Q&A path, Concepts path, Questions index path, index status + rebuild |
| **Writing** | Works path (`Writing`), full document/project context by default; nearby mode uses 2,000 characters per side, continuation target (800 Chinese characters), insertion target (200 Chinese characters) |
| **Skill** | Enable auto-attach, writing-only scope, skill roots, maximum injected characters, discovered skill list |
| **Annotations** | Default inline/footnote comment style, collapse sidebar after mobile navigation, open annotation sidebar |
| **Interface** | Floating toolbar toggle, show on selection, cursor-idle trigger, mobile enable |
| **Data Sync** | IStart Data Sync toggle, sync mode and rules, Baidu Pan configuration, cross-device configuration transfer |
| **Terminal** | Default location, macOS terminal app, Linux terminal template, embedded-terminal backend management (desktop only) |
| **辅助** | API key, Base URL, model, output style |

**IStart Data Sync** is the feature name; Baidu Pan is its currently supported storage service. **Settings → Data Sync** separates:

- **Shared sync options**: Git/file mode, automatic behavior, ignore rules, and per-file size limits.
- **Baidu Pan configuration**: App ID, App Secret, account authorization, and remote path.
- **Cross-device configuration transfer**: credential-free push/pull and optional startup pull.

Git/file mode determines how data is synchronized; the storage service determines where it is stored. Only Baidu Pan is implemented today. Existing sync settings, authorization, command hotkeys, and saved sync sidebar layouts continue to work.

---

## Writing skills quick setup

Writing skills use the standard Agent Skills `SKILL.md` format and are matched in three layers:

| Scope | Use | Auto-attached when |
| --- | --- | --- |
| `global` | Shared craft rules, revision checklists, general conventions | A writing AI request runs |
| `genre` | Web-novel, paper, or article-specific rules | The current work's genre matches |
| `project` | One work's voice, taboos, pacing, and continuity checklist | The current file belongs to that work |

Recommended layout:

```text
Skills/
  writing-craft/SKILL.md       # shared craft rules
  writing-webnovel/SKILL.md    # genre guidance
  work-<work>/SKILL.md         # work-specific rules
.agents/skills/                # Codex/OpenCode bridge
```

Work-skill frontmatter example:

```yaml
---
name: Example Work · Writing Rules
description: Use only when writing or editing the work "Example Work".
metadata:
  istart/scope: project
  istart/project: Example Work
  istart/project-path: Writing/Novels/Example Work
  istart/genre: novel
  istart/priority: 30
---
```

The plugin walks up from the chapter file to `_作品.md`, then infers the work title, folder, and genre. Injection order is global → genre → project, with the most specific rules taking precedence. Keep plot, characters, and worldbuilding in `_作品.md`, `_大纲.md`, `_角色/`, and `_设定/`; put only procedural writing guidance in the skill. Skill files are excluded from the Vault QA index.

Codex/OpenCode can read the same files:

```bash
cd <vault>
mkdir -p .agents/skills
ln -s ../../Skills/writing-craft .agents/skills/writing-craft
ln -s ../../Skills/work-example .agents/skills/work-example
```

OpenCode can also use `"skills": ["./Skills"]`. Then open **Settings → Skill → Rescan** to review and toggle skills. See [Writing skills](./docs/skills.md) for the full guide and examples.

---

## Usage

### Desktop

- One workspace icon opens assistant, annotations and data sync in the same sidebar.
- Expand **任务快捷入口** for common tasks. Existing commands, hotkeys, editor menus and chapter status actions remain available. The floating toolbar's **助手** button opens the assistant.
- Beautification and AI annotation rewriting/suggestions produce Agent previews; ordinary annotation editing remains local.
- File-menu tasks capture the clicked note. Git badges, diffs and version history remain in the file explorer and sync page.
- The import wizard handles source selection, splitting, cleanup and import. Classification and metadata analysis are recorded Agent tasks; closing/cancelling the wizard stops requests.
- The sidebar 终端 tab embeds an interactive console that runs in the current note's folder or the vault root; first use checks the environment and installs the local terminal service (Node.js 24+ required). The service bundle is resolved from a zip shipped in the plugin folder first, then from the GitHub release, with a manual Settings → Terminal → Install from local zip fallback for local testing and offline setups. Command palette entries and editor/file menus open the system terminal at the directory; terminal settings stay local to the device.

### Mobile

- The workspace uses shared navigation in a sidebar drawer. Common tasks expand inside the assistant.
- Annotation cards support touch menus and long press; source navigation can collapse the drawer. AI tasks use Agent previews.
- Proofreading runs in a conversation. **查看校对定位** opens source locations; tapping selects the original text.
- Existing commands can be added to Obsidian's mobile toolbar. Writing settings open inline task cards; long-term defaults remain in plugin settings.
- Task cards scroll within the composer and support Ctrl/Cmd+Enter. Fields do not automatically receive focus. Keyboard sizing uses Obsidian insets and the visible viewport.
- The floating toolbar is off by default on mobile. External manuscript files/folders require desktop; pasted text and vault sources work on mobile.

---

### Typo checking walkthrough

1. Configure your API key under **Settings → IStart-Note-AI → 辅助 → AI 服务**, open a Markdown note, and switch to editing mode.
2. Clear the selection to check the whole note, or select the passage you want to check.
3. Run **错别字甄别** from Obsidian's command palette, the editor context menu, or the assistant's **校对** shortcut. Long notes are checked in chunks; the conversation shows task status and supports stopping.
4. Click **查看校对定位** in the conversation to review the original text → correction list, for example `再接再励 → 再接再厉`, with its source line and column. Click a suggestion to open the original note and select the text. If that note is now in reading mode, navigation switches it back to editing mode.

Repeated words are located using their line and occurrence number. Suggestions that cannot be matched to the source are omitted with a notice. Editing the source or moving the file disables old entries. Return to the target note and click **检查当前笔记全文** (Check the whole current note) to run a fresh check; to check only a selection again, reselect the passage and rerun the command.

The check focuses on Chinese typos, homophone misuse, and obvious missing or extra characters without rewriting style. Metadata, code, comments, URLs, Markdown link destinations, and wiki-links are masked before sending. Only the selected passage or current note is sent to your configured AI provider; other notes and writing skills are not attached. Review suggestions manually: clicking only locates the source and never replaces text.

---

## Entry point and feature consolidation

- **Workspace** — one icon and shared assistant, annotations and sync pages; old duplicate sidebars are consolidated.
- **Agent tasks** — writing, knowledge, reading, templates, beautification, proofreading, annotation AI and manuscript AI analysis share execution and conversation history.
- **Native operations** — sync/conflicts, ordinary annotation editing, proofreading navigation and manuscript preparation retain dedicated interfaces.
- **Compatibility** — the separate All features panel is removed. Its command and both old AI quick-dialog commands open the assistant, preserving IDs and hotkeys.
- **Future work** — project-material aggregation, context-menu submenus and additional storage providers remain planned.

## Copying and insertion positions

- Select and copy message text, references, tool results and file previews. Buttons copy messages, complete messages, tool details, original/revised files and inserted text; the session menu can copy the whole conversation.
- Source positions are captured before leaving the editor. Agent actions reuse their conversation's target even when the editor no longer has focus.
- Click **设置插入位置** to choose a location in a readonly source preview. This also supports notes attached through @ without a cursor.
- **保存或写入回答 → 插入到已设置位置** stages an existing answer at that location without regenerating it. Apply the preview to write; source edits invalidate old snapshots. After applying, the saved cursor advances to the end of the change.

---

## Data Layout

Default layout below. Q&A, Questions, Concepts, and Writing paths are configurable; Reading and Artifacts currently use fixed paths:

```
Knowledge/                 # knowledge domain (read in)
  Q&A/
  Questions/
  Concepts/
  Reading/
  Artifacts/
Writing/                   # writing domain (write out)
  Novels/<work>/
    _作品.md               # type: writing-project
    _大纲.md               # type: outline (per-chapter synopsis)
    _角色/                 # type: character
    _设定/                 # type: setting (worldbuilding)
    _资料/                 # imported outlines/reference material, type: reference
    01-chapter.md          # type: chapter
  Papers/<paper>/
  Articles/<article>/
Skills/                    # visible writing-skill root (syncable)
  writing-craft/SKILL.md   # shared craft rules
  work-<work>/SKILL.md     # work-specific rules
.agents/skills/            # optional Codex/OpenCode bridge
```

Frontmatter types: `concept` / `question` / `reading-project` / `reading-note` / `writing-project` / `chapter` / `outline` / `character` / `setting` / `reference`; practical templates use `execution-artifact-*` types.

Writing projects live under the configurable `Writing/` root. Vault QA excludes `chapter`, `writing-project`, `character`, `setting`, `outline`, and `snippet` frontmatter types. This filter has no settings toggle and does not exclude an entire directory; untyped notes and imported `reference` notes may still be retrieved.

Annotations do not create a separate folder or index. They live inside the source note as standard Markdown and are parsed live by the sidebar. Removing an annotation deletes its markers and comment text while keeping the annotated prose.

### Multi-platform article distribution

Open **启点笔记 → 内容分发** to preview a Markdown note and send image articles to WeChat Official Accounts, Zhihu and Bilibili column drafts through Wechatsync. No AI API key is required. Desktop connects to an independently started local service or a configured HTTPS service URL; mobile uses a remote HTTPS service URL. The companion service requires Node.js 22+ and is distributed separately; the plugin does not install or start it. The browser extension and platform logins remain required.

Publishing snapshots and image copies are created on demand under configurable `IStart/Publishing/`, with per-attempt records and recovery after lost responses. Generated publishing drafts are excluded from knowledge retrieval. Connection preferences are device-local; tokens use SecretStorage where supported, with session-only fallback on older Obsidian. Unknown delivery outcomes never trigger automatic resubmission. Setup, remote deployment, limitations and API details: [图文分发说明](./docs/publishing.md).

---

## Architecture

```
src/
  core/
    llm/              Unified LLM client + JSON extractor
    knowledge/        Metadata knowledge index
    artifact/         Practical template types, prompt, validation, rendering
    sync/             JavaScript Git engine, bundle exchange, merge and recovery
    annotations/      Annotation parsing, deletion ranges and navigation lookup
    skills/           Agent Skills parsing, discovery, scope selection and prompt injection
    schema.ts         SCHEMA_VERSION + helpers
  ai/                 AI feature modules (assistant, annotation drafting, typo checking, classifier, reading planner, writing planner, continuer, ...)
  features/
    agent/            Multi-session Agent sidebar and controller
    assistant/        AI assistant modals
    annotation/       Add/delete dialogs and annotation sidebar view
    proofreading/     Typo suggestions, check progress, and source navigation
    writing/          New work, plan preview, continue, import, project/context management
    reading/          Reading project manager
    concept/          Concept completion
    question/         Question classify + graph
    artifact/         Practical template builder
    dashboard/        Legacy dashboard component (entry moved to Agent)
    sync/             Baidu sync
    publishing/       Article distribution (companion service connection)
    terminal/         Desktop terminal (embedded console, environment management, system-terminal fallback)
    command-panel/    Legacy component (no active entry)
    toolbar/          Floating editor toolbar (CodeMirror 6 ViewPlugin)
  vault/              Q&A and concept-note writer
  settings/           Settings tab (Knowledge / Writing / Skill / Annotations / Interface / Auxiliary)
  actions/            Action registry + definitions
  main.ts
```

---

## Privacy

AI features send your selection and partial note context to the configured chat-completions endpoint. AI annotations only use the network when you explicitly click **AI draft**, **AI rewrite**, run **AI annotation**, or request **AI suggestions**; ordinary highlights, annotation editing, and sidebar parsing are local. Sync features upload to your own Baidu Pan. The embedded terminal runs a local shell; commands and output never leave the machine, the service listens on 127.0.0.1 only, and its token lives in the local `~/.istart-terminal/config.json`. Git sync excludes hidden paths, the Obsidian config directory, credentials, and Git metadata. History retains past content after deletion and has no additional encryption. Separate configuration sync excludes API keys and Baidu credentials. File backup excludes plugin executables, plugin `data.json`, and Obsidian configuration files. No telemetry. No plugin-operated servers. Full details in [PRIVACY.md](./PRIVACY.md).

---

## Sync and configuration transfer

Enable **IStart Data Sync** under **Settings → Data Sync**, enter your Baidu App ID and App Secret under **Baidu Pan configuration**, authorize your account, choose **Git version sync**, then use **Open sync** or **Manual sync** in the sidebar. Automatic sync and startup configuration pull are off by default. Desktop and mobile use the same JavaScript Git engine; optional automatic sync runs only while the app is in the foreground.

Sync is disabled by default. New installations default to Git mode; older configurations without a mode retain file sync until you select Git explicitly. All devices must use Git mode with the same remote path. Existing cloud backups are preserved; restore any old backup in file mode before your first Git sync if needed. See [Git sync documentation](./docs/git-sync.md).

File mode retains note/attachment backup, restore, status scanning, bidirectional sync, and per-file conflict choices. Plugin executables and Obsidian configuration files are excluded from both backup and restore, including when older settings enabled plugin backup. Install and update the plugin through Obsidian; use configuration push/pull to transfer supported settings. Its “automatic backup” setting is retained, but current note-generation flows do not trigger it; use manual backup.

Git mode syncs ordinary vault files, including attachments and deletions, with configured ignore rules and size limits (100 MB per file by default). It saves commits, exchanges incremental Git bundles, merges text, allows conflict resolution, and restores individual files or the whole vault after a restore preview. It needs no system Git. Automatic sync is off by default; when enabled it runs at startup and every minute while the app is visible.

Configuration push/pull transfers Base URL, model, the three knowledge paths, automatic graph opening, remote path, ignore rules, and file size limit. Writing settings, output style, skill settings, annotation settings, credentials, sync mode, and automatic behavior stay local. Startup configuration pull is off by default. See [Git sync documentation](./docs/git-sync.md) (Chinese) for migration, history storage, and recovery details.

### View local file changes

Enable **IStart Data Sync** and select **Git version sync** to use these entry points:

| Entry point | Behavior |
| --- | --- |
| File explorer | Added and modified files show text badges. A local scan runs about one second after editing, creating, deleting, or renaming stops |
| File context menu / command palette | Choose **查看本地 Git 差异**, or run **查看当前文件的本地 Git 差异**, for a line-by-line comparison with line numbers, colors, and addition/deletion signs |
| Sync sidebar: **本地文件改动** | See added, modified, and deleted counts, filter by path or type, and click a path to view its diff, including old content for deleted files |
| Desktop status bar | See the current file's Git change status and click to open its diff |

The comparison baseline is the **latest local Git commit**. Scanning and viewing diffs use no network and create no commits; existing local history works offline. The first scan may initialize an empty local Git repository. A failed sync may already have saved a local commit, so “no local changes” does not confirm upload or agreement with the cloud; run sync to check.

Renames currently appear as deletion of the old path and addition of the new path. Binary attachments show byte sizes. Large text files are not expanded; documents with many lines use a side-by-side text comparison. Ignore rules and size protections match Git sync. See [local changes documentation (Chinese)](./docs/git-sync.md#查看本地文件改动).

---

## Contributing

PRs and issues welcome. See [CONTRIBUTING.md](./CONTRIBUTING.md). Security issues: [SECURITY.md](./SECURITY.md).

## Support

If this plugin helped you, you are welcome to buy me a coffee. Donations are voluntary and do not affect usage or issue support.

<table>
  <tr>
    <th align="center">微信</th>
    <th align="center">支付宝</th>
  </tr>
  <tr>
    <td align="center"><img src="./docs/sponsor/wechat.png" alt="微信" width="180" /></td>
    <td align="center"><img src="./docs/sponsor/alipay.png" alt="支付宝" width="180" /></td>
  </tr>
</table>

- QQ: 410561938
- Email: 410561938@qq.com
- Please file usage questions in [Issues](https://github.com/yan-istart/IStart-Note-AI-Plugin/issues)
- Details: [SUPPORT.md](./SUPPORT.md)

## License

MIT. See [LICENSE](./LICENSE).
