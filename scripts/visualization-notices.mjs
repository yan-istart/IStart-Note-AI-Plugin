import { readFileSync, readdirSync, existsSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const seen = new Set();
const output = ["Third-party visualization packages bundled locally by IStart Note AI.\n"];
function locate(name, parent) {
  let dir=parent;
  while(true){
    const candidate=join(dir,"node_modules",name);
    if(existsSync(join(candidate,"package.json")))return candidate;
    const next=dirname(dir);if(next===dir)return null;dir=next;
  }
}
function visit(name,parent){
  const folder=locate(name,parent);if(!folder||seen.has(folder))return;seen.add(folder);
  const pkg=JSON.parse(readFileSync(join(folder,"package.json"),"utf8"));
  output.push("\n--- "+pkg.name+" "+pkg.version+" ---\nLicense: "+(pkg.license??"see package notice")+"\nSource: "+(pkg.repository?.url??pkg.homepage??"npm/"+name));
  const files=readdirSync(folder).filter(f=>/^(licen[cs]e|notice|copying)(\..*)?$/i.test(f));
  for(const file of files){const full=join(folder,file);if(statSync(full).isFile())output.push("\n"+file+"\n"+readFileSync(full,"utf8"));}
  const licenses=join(folder,"licenses");if(existsSync(licenses)&&statSync(licenses).isDirectory())for(const file of readdirSync(licenses)){const full=join(licenses,file);if(statSync(full).isFile())output.push("\nlicenses/"+file+"\n"+readFileSync(full,"utf8"));}
  for(const dep of Object.keys(pkg.dependencies??{}))visit(dep,folder);
}
export function writeVisualizationNotices(){
  visit("@antv/g6",resolve("."));visit("echarts",resolve("."));
  writeFileSync("dist/THIRD_PARTY_VISUALIZATION_NOTICES.txt",output.join("\n"));
}
