#!/usr/bin/env node
// 规划阶段自动生成音效轨：node scripts/sfx-plan.mjs "episodes/期名" [--dry]
// 读本期 shotPlan.json，按画面动作（人物窗缩放、接力转场、卡片入场、轮播切换、纵深推进、数字计数、打勾/划掉、金句卡）
// 找到本期已登记的 CC0 音效（assets/index.json 中 tags: sfx:<类别>，用 scripts/fetch-sfx.mjs 现搜下载），
// 起播时间 = 动作时间 − 音效峰值偏移，写回 plan.sfx。之后运行 check:episode 校验对位与授权。
import path from 'node:path';
import {writeFile} from 'node:fs/promises';
import {loadEpisode,planSfx,peakOf,SFX_CATS,json} from './episode-lib.mjs';
const [dir,...flags]=process.argv.slice(2);
if(!dir){console.error('用法：node scripts/sfx-plan.mjs "episodes/期名" [--dry]');process.exit(1);}
const base=path.resolve(dir),plan=await json(path.join(base,'shotPlan.json')),registry=await json(path.join(base,'assets/index.json'));
const ep=await loadEpisode(base).catch(()=>null);
const resolve=file=>ep?.assetPaths.get(file)||path.join(base,'public',file);
const cache=new Map(),peak=file=>{if(!cache.has(file))cache.set(file,peakOf(resolve(file)));return cache.get(file);};
const sfx=planSfx(plan,registry,peak);
if(!sfx.length){console.error('没有可用音效：先运行 node scripts/fetch-sfx.mjs 下载本期 CC0 音效');process.exit(1);}
for(const s of sfx)console.log(`${s.hit.toFixed(2)}s  ${SFX_CATS[s.kind].zh.padEnd(8,'　')} ${s.label}  起播${s.at.toFixed(2)}s 音量${s.volume}`);
if(flags.includes('--dry'))process.exit(0);
plan.sfx=sfx.map(({at,file,volume,kind,event,label})=>({at,file,volume,kind,event,label}));
await writeFile(path.join(base,'shotPlan.json'),JSON.stringify(plan,null,1));
console.log(`已写入 ${sfx.length} 条音效 → shotPlan.json（plan.sfx）`);
