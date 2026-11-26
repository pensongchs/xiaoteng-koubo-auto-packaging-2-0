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
  // 手机竖拍常以横向编码加旋转标记，按显示方向计算宽高。
  const rotation=Math.abs(Number(video.tags?.rotate ?? video.side_data_list?.find(s=>s.rotation!==undefined)?.rotation ?? 0))%180;
  const [width,height]=rotation===90?[video.height,video.width]:[video.width,video.height];
  return {fps,duration,width,height,hasAudio:data.streams.some(s=>s.codec_type==='audio')};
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
// 画幅：9:16 竖屏 1080×1920 或 16:9 横屏 1920×1080。未指定时按原片显示方向：竖片竖屏、横片横屏。
export const ASPECTS={'9:16':[1080,1920],'16:9':[1920,1080]};
export function chooseAspect(requested,info){
  if(requested&&requested!=='auto'){if(!ASPECTS[requested])throw Error('画幅只支持 9:16 或 16:9');return requested;}
  return info.width>info.height?'16:9':'9:16';
}
// 与 templates/renderer/layout.ts 保持一致（portable.test.mjs 核对）。
// 与 templates/renderer/layout.ts 一致（测试核对）：大卡片主体框、标题框、人物窗停靠、平台占用区、字幕区。
export const LAYOUT_CHECK={
 '9:16':{W:1080,H:1920,faceBox:[300,380,480,560],overlayBox:[64,1050,820,280],maxChars:13,hero:[64,540,820,800],heading:[64,330,530,190],dock:{circle:[656,238,220,220],rect:[630,205,230,286]},platform:[[0,0,1080,180],[900,520,180,1080],[0,1550,1080,370]],subtitle:[180,1410,720,90]},
 '16:9':{W:1920,H:1080,faceBox:[640,90,640,640],overlayBox:[96,560,520,320],maxChars:22,hero:[96,260,1360,640],heading:[96,116,900,150],dock:{circle:[1580,110,240,240],rect:[1556,92,280,350]},platform:[[0,0,1920,60],[0,1010,1920,70]],subtitle:[360,930,1200,90]}};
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
  const files=new Set([plan.meta.font||'fonts/AlibabaPuHuiTi-Black.woff2', plan.background,plan.music?.file,...(plan.sfx||[]).map(s=>s.file),...(plan.scenes||[]).flatMap(s=>[s.image,s.video,...(s.items||[]).flatMap(i=>[i.image,i.video]),...(s.slides||[]).flatMap(i=>[i.image,i.video])])].filter(Boolean));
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
  if(plan.meta.aspect!==undefined&&!ASPECTS[plan.meta.aspect])fail('meta.aspect 只支持 9:16 或 16:9');
  if(plan.meta.backdrop!==undefined&&!['auto','scene','texture','blur','gradient','image'].includes(plan.meta.backdrop))fail('meta.backdrop 只支持 auto、scene、texture、blur（旧值 gradient、image 仍可用）');
  if(plan.background&&!registry.assets.some(a=>a.file===plan.background))fail(`铺底实景未登记：${plan.background}`);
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

// 音效峰值偏移：10ms RMS 包络、30ms 平滑后的最大值时刻（秒）。起播时间 + 峰值 应落在画面动作上。
export function peakOf(file) {
  const SR=8000,WIN=SR/100,SMOOTH=3;
  const buf=execFileSync('ffmpeg',['-v','error','-i',file,'-ac','1','-ar',String(SR),'-f','f32le','-'],{maxBuffer:1<<28});
  const x=new Float32Array(buf.buffer,buf.byteOffset,Math.floor(buf.length/4)),n=Math.floor(x.length/WIN),env=new Float64Array(n);
  for(let w=0;w<n;w++){let s=0;for(let k=w*WIN;k<(w+1)*WIN;k++)s+=x[k]*x[k];env[w]=Math.sqrt(s/WIN);}
  let best=-1,at=0;
  for(let w=0;w<n;w++){let s=0,c=0;for(let k=Math.max(0,w-SMOOTH+1);k<=Math.min(n-1,w+SMOOTH-1);k++){s+=env[k];c++;}if(s/c>best){best=s/c;at=w;}}
  return (at*WIN+WIN/2)/SR;
}
// 背景色调：把图片缩到 48×48 统计「偏蓝像素」占比（蓝通道明显高于红、绿且不太暗）。
export function blueRatio(file) {
  const buf=execFileSync('ffmpeg',['-v','error','-i',file,'-vf','scale=48:48','-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','-'],{maxBuffer:1<<22});
  let blue=0;const n=buf.length/3;
  for(let i=0;i<buf.length;i+=3){const r=buf[i],g=buf[i+1],b=buf[i+2];if(b>r+28&&b>=g&&b>60)blue++;}
  return blue/n;
}
// 实景统计：实景镜头（本镜或子项带图片/视频）时长占比、视频槽位数、MG 组件数。规划阶段即可算出。
export function footageStats(plan) {
  const scenes=plan.scenes||[],total=Math.max(.001,(plan.meta?.duration)||scenes.reduce((s,x)=>Math.max(s,x.to),0));
  const real=scenes.filter(s=>!s.overlay&&(s.image||s.video||(s.items||[]).some(i=>i.image||i.video)));
  const videos=scenes.reduce((n,s)=>n+(s.video?1:0)+(s.items||[]).filter(i=>i.video).length,0);
  return {realScenes:real.length,scenes:scenes.length,realRatio:real.reduce((s,x)=>s+x.to-x.from,0)/total,videos,background:!!plan.background};
}
const REVIEW_KEYS=['foreigners','rmb','flags','religious','textInImage'];
const CTA=/关注|点赞|三连|转发|收藏|评论区|一键/;
// 分镜阶段的设计静态检查：渲染前发现问题，不靠先渲染再看。返回 errors（阻止导出）与 warnings。
export function lintDesign(ep, {peak=peakOf,blue=blueRatio}={}) {
  const {plan,registry}=ep, errors=[], warnings=[], n=normalize;
  const G=LAYOUT_CHECK[plan.meta?.aspect||'9:16']||LAYOUT_CHECK['9:16'];
  const faceBox=plan.meta?.faceBox||G.faceBox;
  for(const [i,c] of (plan.captions||[]).entries()) {
    const label=`字幕${i+1}「${c.text}」`;
    if(/[\p{P}\p{S}]/u.test(c.text))errors.push(`${label}含标点；字幕不用标点，用空格分隔`);
    if(!c.key)errors.push(`${label}缺少重点词 key`);
    else if(!c.text.includes(c.key))errors.push(`${label}的重点词「${c.key}」不在字幕里`);
    if(n(c.text).length>G.maxChars)warnings.push(`${label}超过${G.maxChars}字，导出时会拆成两段单行`);
  }
  const overlap=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
  const events=[];
  for(const [i,s] of (plan.scenes||[]).entries()) {
    const label=`镜头${i+1}`, nodes=[...(s.items||[]),...(s.summary?[s.summary]:[])];
    events.push(s.from,s.to,...nodes.map(x=>x.at));
    const texts=[s.title,s.accent,...nodes.map(x=>x.text)].filter(Boolean);
    const total=texts.reduce((sum,x)=>sum+n(x).length,0);
    if(total>20)errors.push(`${label}一屏文字${total}字，超过20字；删减到关键词`);
    for(const text of texts){if(n(text).length>10)errors.push(`${label}「${text}」过长，组件文字不超过10字`);else if(n(text).length>8)warnings.push(`${label}「${text}」偏长，建议8字以内`);}
    for(const text of texts)if(CTA.test(text))errors.push(`${label}「${text}」是引导关注点赞类文字，包装里不放`);
    for(const x of [{text:s.title,at:s.from},{text:s.accent,at:s.from},...nodes]) {
      if(!x.text)continue;
      for(const c of plan.captions||[]) {
        if(c.end<=x.at||c.start>=s.to)continue;
        const a=n(x.text),b=n(c.text);
        if(b.includes(a)&&a.length/b.length>=.8)errors.push(`${label}「${x.text}」与同屏字幕「${c.text}」重复；包装只摘关键词`);
      }
    }
    const p=s.placement||{x:0,y:0,scale:1},move=([x,y,w,h])=>[x*p.scale+p.x,y*p.scale+p.y,w*p.scale,h*p.scale];
    if(s.overlay) {
      const box=move(G.overlayBox);
      if(overlap(box,faceBox))errors.push(`${label}真人上的包装压到人脸区，向下移或改小`);
    } else {
      // 大卡片碰撞检测（规划阶段）：不出画布、不压字幕区与平台占用区；与人物窗相交时人物窗会被隐藏，给出提示。
      const sub=plan.meta?.subtitle?[plan.meta.subtitle.x,plan.meta.subtitle.y,plan.meta.subtitle.width,90]:G.subtitle;
      for(const [name,box] of [['大卡片',move(G.hero)],['标题',move(G.heading)]]){
        if(box[0]<0||box[1]<0||box[0]+box[2]>G.W||box[1]+box[3]>G.H)errors.push(`${label}${name}超出画布`);
        if(overlap(box,[sub[0],sub[1]-24,sub[2],sub[3]+24]))errors.push(`${label}${name}压到字幕区`);
        if(G.platform.some(z=>overlap(box,z)))errors.push(`${label}${name}进入平台占用区（顶部/右侧按钮/底部文案）`);
        if(s.pip==='circle'||s.pip==='rect'){const [dx,dy,dw,dh]=G.dock[s.pip],x=s.presenter?.x??dx,y=s.presenter?.y??dy;
          if(overlap(box,[x-36,y-36,dw+72,dh+72]))warnings.push(`${label}${name}与人物窗相交，导出时人物窗会隐藏；挪开图文或人物窗`);}
      }
    }
  }
  const assets=new Map((registry.assets||[]).map(a=>[a.id,a])), byFile=new Map((registry.assets||[]).map(a=>[a.file,a]));
  const used=new Set([...(plan.scenes||[]).flatMap(s=>[s.assetId,...(s.items||[]).map(i=>i.assetId),...(s.slides||[]).map(i=>i.assetId)]),byFile.get(plan.background)?.id].filter(Boolean));
  // 画面充实度与色调（规划阶段）：实景镜头占比、铺底实景是否偏蓝、没有实景的纯文字镜头。
  const stats=footageStats(plan);
  if(!plan.background&&!['texture','gradient','blur'].includes(plan.meta?.backdrop))warnings.push('没有铺底实景（plan.background），背景会退回暖黑质感底；建议按文案找一张城市/楼盘实景');
  if(stats.realRatio<.5)warnings.push(`实景镜头只占${Math.round(stats.realRatio*100)}%，画面偏空；给更多镜头安排实景图片或视频（scripts/footage-slots.mjs 可列出槽位）`);
  const bgFile=plan.background&&ep.assetPaths?.get(plan.background);
  if(bgFile){const r=blue(bgFile);if(r>.45)errors.push(`铺底实景偏蓝（蓝色像素${Math.round(r*100)}%），换暖调或黄昏/室内实景`);else if(r>.25)warnings.push(`铺底实景蓝色像素${Math.round(r*100)}%，偏冷；渲染会压暖，最好换暖调素材`);}
  for(const id of used){const a=assets.get(id);if(!a)continue;
    if(!a.review||REVIEW_KEYS.some(k=>a.review[k]!==false))errors.push(`素材${id}缺少审核标记或未通过：review 需写明 ${REVIEW_KEYS.join('/')} 均为 false（无外国人、无人民币、无国旗国徽、无宗教建筑、图片不带字）`);}
  const peaks=new Map();
  for(const [i,s] of (plan.sfx||[]).entries()) {
    const label=`音效${i+1}（${s.file}）`, a=byFile.get(s.file);
    if(!a||!/CC0|自录|自制/i.test(a.license||''))errors.push(`${label}需登记来源，授权须为 CC0 或自录`);
    if(s.volume>.35)errors.push(`${label}音量${s.volume}过高，压在人声下（≤0.35）`);
    const file=ep.assetPaths?.get(s.file);if(!file)continue;
    if(!peaks.has(file))peaks.set(file,peak(file));
    const hit=s.at+peaks.get(file),near=Math.min(...events.map(e=>Math.abs(e-hit)));
    if(!(near<=.12))errors.push(`${label}峰值落在${hit.toFixed(2)}秒，离最近的画面动作${near.toFixed(2)}秒；起播时间 = 动作时间 − 峰值偏移${peaks.get(file).toFixed(2)}秒`);
  }
  return {errors,warnings};
}
