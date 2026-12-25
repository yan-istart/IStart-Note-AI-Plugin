import { Modal, Notice, TFile } from "obsidian";
import type DeepSeekPlugin from "../../main";
import { draftSummary, validKnowledgePathPart, addCardProperties } from "../../core/knowledge/KnowledgeMigration";

interface Draft { file: TFile; title: string; mtime: number; summary: string; }

/** 只登记用户明确勾选的旧概念笔记；先预览，提交前逐文件比较版本。 */
export class BatchCardSetupModal extends Modal {
  private selected = new Set<string>();
  private drafts: Draft[] = [];
  private closed = false;
  constructor(private plugin: DeepSeekPlugin) { super(plugin.app); }
  onOpen(): void {
    this.closed = false;
    this.titleEl.setText("批量登记已有概念");
    const candidates = this.plugin.knowledgeIndex.getByType("concept").filter(entry => !entry.card);
    const root = this.contentEl;
    root.createDiv({ text: "选择未登记知识卡的概念笔记（每批最多 30 张）。仅更新卡片属性，不改正文或移动文件。", cls: "istart-s-muted" });
    const search = root.createEl("input",{cls:"istart-s-search",attr:{type:"search",placeholder:"按标题或领域筛选", "aria-label":"搜索待登记笔记"}});
    const count = root.createDiv({cls:"istart-s-muted",attr:{role:"status"}});
    const list = root.createDiv({cls:"istart-s-batch-list"});
    const update = () => {
      list.empty();
      const q = search.value.trim().toLowerCase();
      const matches = candidates.filter(e => (e.title + " " + (e.domain ?? "") + " " + e.path).toLowerCase().includes(q));
      count.setText("匹配 " + matches.length + " 条 · 选中 " + this.selected.size + " 张（列表最多显示 100 条，请使用搜索）");
      matches.slice(0,100).forEach(entry => {
        const label = list.createEl("label", {cls:"istart-s-batch-row"});
        const box = label.createEl("input",{attr:{type:"checkbox"}});
        box.checked = this.selected.has(entry.path);
        label.createSpan({text:entry.title + " · " + (entry.domain ?? "未分类")});
        box.addEventListener("change",()=>{
          if (box.checked && this.selected.size < 30) this.selected.add(entry.path);
          else { this.selected.delete(entry.path); if (box.checked) {box.checked=false; new Notice("每批最多 30 张");} }
          count.setText("匹配 " + matches.length + " 条 · 选中 " + this.selected.size + " 张");
        });
      });
    };
    search.addEventListener("input",update); update();
    const next = root.createEl("button",{text:"生成本地预览",cls:"mod-cta",attr:{type:"button"}});
    const status = root.createDiv({attr:{role:"status"}});
    next.addEventListener("click",()=>{
      if (!this.selected.size) {status.setText("请先选择笔记"); return;}
      next.disabled=true;
      void (async()=>{
        const drafts:Draft[]=[];
        for(const path of this.selected) {
          const file=this.app.vault.getAbstractFileByPath(path);
          const entry=this.plugin.knowledgeIndex.get(path);
          if (!(file instanceof TFile) || !entry || entry.card || entry.type!=="concept") throw new Error("笔记已变更，请重新选择：" + path);
          const mtime=file.stat.mtime;
          const text=await this.app.vault.cachedRead(file);
          if(file.stat.mtime!==mtime) throw new Error("读取时笔记发生变更：" + entry.title);
          drafts.push({file,title:entry.title,mtime,summary:draftSummary(text)});
        }
        if(this.closed) return;
        this.drafts=drafts; this.preview();
      })().catch(error=>{if(!this.closed){status.setText(String(error));next.disabled=false;}});
    });
  }
  private preview():void {
    const root=this.contentEl;root.empty();
    this.titleEl.setText("确认卡片变更");
    root.createDiv({text:"预览将写入的领域、主题与定义。请检查每条摘要；正文保持原样。",cls:"istart-s-muted"});
    const form=root.createDiv({cls:"istart-s-form"});
    const domain=form.createEl("label",{text:"目标领域"}).createEl("input",{attr:{type:"text",placeholder:"例如 Java"}});
    const group=form.createEl("label",{text:"目标主题"}).createEl("input",{attr:{type:"text",placeholder:"例如 并发与线程"}});
    const list=form.createDiv({cls:"istart-s-batch-list"});
    for(const draft of this.drafts){
      const row=list.createDiv({cls:"istart-s-batch-preview"});
      row.createEl("strong",{text:draft.title});
      row.createDiv({text:draft.file.path,cls:"istart-s-muted"});
      const input=row.createEl("textarea",{attr:{rows:"2","aria-label":draft.title+" 的定义"}});
      input.value=draft.summary;
      input.addEventListener("input",()=>{draft.summary=input.value;});
    }
    const status=form.createDiv({attr:{role:"status"}});
    const button=form.createEl("button",{text:"确认登记 "+this.drafts.length+" 张知识卡",cls:"mod-cta",attr:{type:"button"}});
    button.addEventListener("click",()=>{
      const d=domain.value.trim(),g=group.value.trim();
      if(!validKnowledgePathPart(d)||!validKnowledgePathPart(g)||this.drafts.some(item=>!item.summary.trim())){status.setText("请填写有效领域、主题并确认每条定义");return;}
      if(this.drafts.some(item=>item.file.stat.mtime!==item.mtime)){status.setText("至少一张原笔记已变动，请关闭后重新预览");return;}
      button.disabled=true;
      void (async()=>{
        let saved=0;
        const errors:string[]=[];
        for(const item of this.drafts){
          if(this.closed)break;
          try {
            if(item.file.stat.mtime!==item.mtime)throw new Error("原文已修改");
            await this.app.fileManager.processFrontMatter(item.file,(fm:Record<string,unknown>)=>{
              if(fm.type!=="concept" || fm.knowledge_card===true)throw new Error("笔记类型或卡片状态已变化");
              addCardProperties(fm,{type:"concept",domain:d,knowledge_card:true,card_version:1,card_id:"card-"+crypto.randomUUID(),card_group:g,card_summary:item.summary.trim(),card_order:Date.now(),card_relations:[]});
            });
            saved++;
          }catch(error){errors.push(item.title+"："+String(error));}
        }
        if(this.closed){new Notice("批量登记已停止，已保存 "+saved+" 张");return;}
        status.setText("提交成功 "+saved+" / "+this.drafts.length+" 张。"+(errors.length?" 未完成："+errors.join("；"):" 图谱将自动刷新。"));
        new Notice("批量登记完成："+saved+" 张");
      })();
    });
  }
  onClose():void { this.closed=true;this.contentEl.empty(); }
}
