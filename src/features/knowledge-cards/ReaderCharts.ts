import type { EChartsType } from "echarts/core";
import type { VisualBlock } from "../../core/knowledge/VisualBlocks";

type NumericBlock=Extract<VisualBlock,{type:"line"|"bars"}>;

/** 数值图只接收校验后的数据，ECharts 随包加载，无 CDN、网络和执行表达式。 */
export function mountReaderChart(root:HTMLElement,block:NumericBlock):()=>void{
  let chart:EChartsType|undefined,observer:ResizeObserver|undefined,disposed=false;
  void (async()=>{
    const [core,charts,components,renderers]=await Promise.all([import("echarts/core"),import("echarts/charts"),import("echarts/components"),import("echarts/renderers")]);
    if(disposed||!root.isConnected)return;
    core.use([charts.BarChart,charts.LineChart,components.GridComponent,components.TooltipComponent,renderers.SVGRenderer]);
    const style=getComputedStyle(root);
    const text=style.getPropertyValue("--text-normal").trim()||"#202b32";
    const muted=style.getPropertyValue("--text-muted").trim()||"#66766e";
    const accent=style.getPropertyValue("--interactive-accent").trim()||"#087d72";
    chart=core.init(root,undefined,{renderer:"svg",width:Math.max(220,root.clientWidth),height:240});
    chart.setOption({
      animation:false,backgroundColor:"transparent",textStyle:{color:text,fontFamily:"sans-serif",fontSize:11},
      tooltip:{trigger:"axis",renderMode:"richText"},grid:{left:10,right:14,bottom:28,top:24,containLabel:true},
      xAxis:{type:"category",data:block.values.map(v=>v.label),axisLabel:{color:muted,interval:0,hideOverlap:true,overflow:"truncate",width:70},axisLine:{lineStyle:{color:muted}}},
      yAxis:{type:"value",name:block.unit,axisLabel:{color:muted},splitLine:{lineStyle:{opacity:0.2,color:muted}}},
      series:[{name:block.title,type:block.type==="bars"?"bar":"line",data:block.values.map(v=>v.value),itemStyle:{color:accent},lineStyle:{width:2,color:accent},barMaxWidth:36}]
    });
    root.setAttribute("data-engine","echarts");
    if(typeof ResizeObserver!=="undefined"){observer=new ResizeObserver(()=>{if(!disposed&&chart)chart.resize();});observer.observe(root);}
  })().catch(()=>{if(!disposed){chart?.dispose();chart=undefined;root.addClass("kr-chart-failed");root.setText("图表暂不可用，下方保留完整数值。");}});
  return ()=>{disposed=true;observer?.disconnect();chart?.dispose();chart=undefined;};
}
