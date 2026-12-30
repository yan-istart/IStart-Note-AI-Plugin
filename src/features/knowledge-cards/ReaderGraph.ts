import type { Graph as G6Graph, GraphOptions, GraphData } from "@antv/g6";

export interface ReaderGraphNode { id:string; title:string; detail?:string; selected?:boolean }
export interface ReaderGraphEdge { from:string; to:string; label?:string }

/** 小图节点使用短标题，完整名称始终保留在可访问的同页关联列表中。 */
export function compactGraphTitle(title:string):string{
  const bilingual=/^([^\u3400-\u9fff]+?)\s+([\u3400-\u9fff].*)$/.exec(title);
  if(bilingual && bilingual[2].length>=4 && !/^[与和]/.test(bilingual[2]))return bilingual[2];
  if(bilingual)return bilingual[1].split(" ").slice(-2).join(" ")+"\n"+bilingual[2].replace(/^[与和]/,"");
  const comparison=title.split(/\s+vs\s+/i);
  if(comparison.length===2){
    const left=comparison[0].split(" "),right=comparison[1].split(" ");
    if(left.length>1&&right.length>1&&left[left.length-1]===right[right.length-1])return left.slice(0,-1).join(" ")+" / "+right.slice(0,-1).join(" ")+"\n"+left[left.length-1];
  }
  return title;
}

/** 图谱引擎与业务投影隔离；G6 自行布局，不写 Canvas 文件。 */
export function mountReaderGraph(root:HTMLElement,nodes:ReaderGraphNode[],edges:ReaderGraphEdge[],onSelect:(id:string)=>void,compact=false):()=>void {
  let graph:G6Graph|undefined, observer:ResizeObserver|undefined, disposed=false;
  let failed=false;
  const fallback=()=>{
    if(disposed||failed)return; failed=true;
    root.addClass("kr-graph-fallback");
    root.createDiv({text:"图谱暂不可用，请使用下方可点击的知识列表。",cls:"kr-muted"});
  };
  void (async()=>{
    const {Graph,NodeEvent}=await import("@antv/g6");
    if(disposed||!root.isConnected)return;
    const computed=getComputedStyle(root);
    const color=(name:string,value:string)=>computed.getPropertyValue(name).trim()||value;
    const text=color("--kr-text","#202b32"), surface=color("--kr-paper","#ffffff"),border=color("--kr-line","#dce4dc");
    const accent=color("--kr-accent","#087d72"), soft=color("--kr-soft","#e6f2eb");
    const muted=color("--kr-muted","#60746b");
    const data:GraphData={nodes:nodes.map(n=>({id:n.id,style:{
      size:compact?[106,58]:[180,76],radius:compact?9:13,fill:n.selected?soft:surface,stroke:n.selected?accent:border,lineWidth:n.selected?2:1.3,
      labelText:compact?compactGraphTitle(n.title):n.title+(!n.detail?"":"\n"+n.detail),labelFill:text,labelFontSize:compact?13:15,labelFontWeight:n.selected?650:500,labelPlacement:"center",labelWordWrap:true,labelMaxLines:3,labelMaxWidth:compact?96:166,
    }})),edges:edges.map((e,i)=>({id:"edge-"+i,source:e.from,target:e.to,style:{labelText:compact?"":e.label??"",labelFill:muted,labelFontSize:10,endArrow:true,stroke:"#8aae9e",lineWidth:1.5,labelBackground:true,labelBackgroundFill:surface,labelBackgroundRadius:4}}))};
    const focused = compact && nodes.length <= 4 && nodes[0]?.selected;
    const focusIndex=new Map(nodes.map((n,i)=>[n.id,i]));
    const layout:GraphOptions["layout"]=focused?{
      type:"grid",cols:3,rows:2,preventOverlap:true,condense:true,nodeSize:[106,58],position:node=>{
        const index=focusIndex.get(String(node?.id??""))??0;
        return index===0?{row:0,col:1}:{row:1,col:index-1};
      }
    }:edges.length?{type:"antv-dagre",rankdir:"TB",nodesep:compact?13:42,ranksep:compact?28:38,nodeSize:compact?[106,58]:[180,76],controlPoints:true}:{type:"grid",cols:compact?2:3,preventOverlap:true};
    const options:GraphOptions={container:root,width:Math.max(240,root.clientWidth),height:Math.max(compact?145:340,root.clientHeight),data,animation:false,padding:compact?10:22,
      autoFit:"view",node:{type:"rect"},edge:{type:"polyline"},layout,
      behaviors:compact?[]:["drag-canvas","zoom-canvas"] };
    const instance=new Graph(options); graph=instance;
    instance.on(NodeEvent.CLICK,event=>{const target="target" in event?event.target:null;const id=target&&"id" in target&&typeof target.id==="string"?target.id:"";if(nodes.some(n=>n.id===id))onSelect(id);});
    await instance.render();
    if(disposed){return;}
    root.setAttribute("data-engine","g6");
    if(typeof ResizeObserver!=="undefined"){
      observer=new ResizeObserver(entries=>{
        if(disposed||!graph||!entries[0])return;
        const {width,height}=entries[0].contentRect;
        if(width>0&&height>0){graph.setSize(Math.floor(width),Math.floor(height));void graph.fitView().catch(()=>{});}
      });
      observer.observe(root);
    }
  })().catch(()=>{if(!disposed){try{graph?.destroy();}catch{/* 引擎初始化失败 */}graph=undefined;fallback();}});
  return ()=>{
    disposed=true;observer?.disconnect();
    if(graph){try{graph.destroy();}catch{/* 已销毁 */}graph=undefined;}
  };
}
