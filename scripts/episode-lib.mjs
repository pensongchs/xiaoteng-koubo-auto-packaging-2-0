import {readFile, stat} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const json = async file => JSON.parse(await readFile(file, 'utf8'));
export function probe(file) {
  return JSON.parse(execFileSync('ffprobe', ['-v','error','-show_streams','-show_format','-of','json',file], {encoding:'utf8'}));
}
export function mediaInfo(file) {
  const data=probe(file), video=data.streams.find(s=>s.codec_type==='video');
  if(!video)throw Error('原片中没有视频流');
  const [a,b]=String(video.avg_frame_rate || video.r_frame_rate).split('/').map(Number);
  const fps=a/b;
  const duration=Number(video.duration || data.format.duration);
  if(!(fps>0&&fps<=120&&duration>0))throw Error('无法确认原片帧率或时长');
  return {fps,duration,width:video.width,height:video.height,hasAudio:data.streams.some(s=>s.codec_type==='audio')};
}
export function parseSrt(text) {
  const time=s=>{const [h,m,sec]=s.replace(',', '.').split(':').map(Number);return h*3600+m*60+sec;};
  const captions=[];
  for(const block of text.replace(/^\uFEFF/,'').replace(/\r/g,'').trim().split(/\n\s*\n/)) {
    const lines=block.split('\n'), i=lines.findIndex(s=>s.includes('-->'));
    if(i<0)continue;
    const match=lines[i].match(/(\d{2}:\d{2}:\d{2}[,.]\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}[,.]\d{3})/);
    if(!match)throw Error('字幕时间码格式不正确');
    captions.push({start:time(match[1]),end:time(match[2]),text:lines.slice(i+1).join('').replace(/<[^>]*>/g,'').trim()});
  }
  if(!captions.length)throw Error('没有读取到 SRT 字幕');
  return captions;
}
export const normalize=s=>String(s||'').replace(/[\p{P}\p{Z}\s]/gu,'').toLowerCase();
export function removeSilentCaptions(captions, intervals) {
  return captions.filter(c=>{
    const quiet=intervals.reduce((sum,[a,b])=>sum+Math.max(0,Math.min(b,c.end)-Math.max(a,c.start)),0);
    return c.end-c.start-quiet>=Math.min(.12,(c.end-c.start)*.3);
  });
}
export function logicalPath(file) {
  if(typeof file!=='string'||!file||file.includes('\\')||file.startsWith('/')||file.split('/').some(p=>p==='..'||p==='')||/^[a-z]+:/i.test(file))throw Error(`素材逻辑路径不合法：${file}`);
  return file;
}
export async function loadEpisode(directory) {
  const dir=path.resolve(directory), local=await json(path.join(dir,'inputs.local.json'));
  const plan=await json(path.join(dir,'shotPlan.json'));
  const registry=await json(path.join(dir,'assets/index.json'));
  const assetPaths=new Map();
  for(const [file,value] of Object.entries(local.assets||{}))assetPaths.set(logicalPath(file),path.resolve(dir,value));
  const files=new Set([plan.meta.font||'fonts/AlibabaPuHuiTi-Black.woff2', plan.background,plan.music?.file,...(plan.sfx||[]).map(s=>s.file),...(plan.scenes||[]).flatMap(s=>[s.image,s.video,...(s.items||[]).map(i=>i.image)])].filter(Boolean));
  for(const file of files) {
    logicalPath(file);
    if(!assetPaths.has(file))assetPaths.set(file,path.join(dir,'public',file));
    if(!(await stat(assetPaths.get(file))).isFile())throw Error(`素材不可读：${file}`);
  }
  return {dir,local,plan,registry,assetPaths,source:path.resolve(dir,local.source)};
}
export function validateEpisode(ep, info, transcript) {
  const {plan,registry}=ep, {fps,duration}=plan.meta;
  const fail=message=>{throw Error(message);};
  if(!Number.isFinite(fps)||fps<=0||!Number.isFinite(duration)||duration<=0)fail('方案缺少有效帧率和时长');
  if(Math.abs(duration-info.duration)>1/fps+.02)fail('方案时长必须与完整原片一致');
  if(Math.abs(fps-info.fps)>.01)fail('方案帧率必须沿用原片帧率');
  if(!info.hasAudio)fail('原片没有音轨，请提供含原声的口播视频');
  if(!Array.isArray(plan.captions)||!plan.captions.length)fail('请先转写或导入真实时间码字幕');
  if(!normalize(transcript))fail('缺少完整口播文案');
  const body=normalize(transcript), quote=(text,label)=>{if(!text||!body.includes(normalize(text)))fail(`${label}无法回溯完整原文：${text||'空'}`);};
  let last=-1;
  for(const cue of plan.captions){if(!(cue.start>=last&&cue.end>cue.start&&cue.end<=duration+.05))fail('字幕越界或重叠');last=cue.end;quote(cue.text,'字幕');}
  const assets=new Map(registry.assets.map(a=>[a.id,a]));
  last=-1;
  for(const [i,s] of plan.scenes.entries()) {
    if(!(Number.isFinite(s.from)&&Number.isFinite(s.to)&&s.from>=last&&s.to>s.from&&s.to<=duration))fail(`镜头${i+1}越界或与上一镜头重叠`);
    last=s.to;
    if(!['type','cards','sticker','band','compare','focus'].includes(s.kind)||!['circle','rect','hidden'].includes(s.pip))fail(`镜头${i+1}类型不支持`);
    quote(s.sourceText,'镜头原文');
    if(s.placement&&!([s.placement.x,s.placement.y,s.placement.scale].every(Number.isFinite)&&s.placement.scale>=.5&&s.placement.scale<=1.2))fail('图文位置或缩放值不合法');
    if(s.presenter&&![s.presenter.x,s.presenter.y].every(Number.isFinite))fail('人物窗位置不合法');
    for(const key of ['title','accent'])if(s[key])quote(s[key],key);
    if(!Array.isArray(s.items)||s.items.length>3)fail('每个镜头最多三个子项');
    if(s.kind==='compare'&&s.items.length!==2)fail('对照镜头需要两个子项');
    if(['band','focus'].includes(s.kind)&&!s.image)fail('素材镜头需要背景图；视频可另配一张代表图');
    if(s.kind==='cards'&&s.items.some(item=>!item.image))fail('实景卡片需要图片');
    for(const n of [s,...s.items,...(s.summary?[s.summary]:[])]) {
      if(n!==s){quote(n.text,'重点文字');quote(n.sourceText,'子项原文');if(!(Number.isFinite(n.at)&&n.at>=s.from&&n.at<s.to))fail('子项出场时间必须位于镜头内');}
      if(n.image||n.video) {
        const a=assets.get(n.assetId);
        if(!a||a.file!==n.image||(n.video&&a.videoFile!==n.video))fail(`素材登记与镜头引用不一致：${n.assetId}`);
        if(!a.source||!a.license||!a.nature)fail('素材登记需要来源、授权和性质（自摄/授权图库/生成示意）');
        if(!['object','action','environment','mood'].every(k=>n.matchReason?.[k]))fail('媒体节点需要四项语义匹配说明');
      }
    }
  }
  for(const s of plan.sfx||[])if(!(s.at>=0&&s.at<duration&&s.volume>=0&&s.volume<=1))fail('音效时间或音量不合法');
  if(plan.music&&!(plan.music.volume>=0&&plan.music.volume<=1))fail('背景音乐音量不合法');
}
