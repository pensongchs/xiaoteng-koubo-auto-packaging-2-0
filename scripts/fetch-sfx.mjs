#!/usr/bin/env node
// 每期现搜音效（模板不内置音效文件）：node scripts/fetch-sfx.mjs "episodes/期名" [--cats whoosh,pop] [--synth] [--force]
// 1 每个类别按搜索词在 Freesound 只搜「Creative Commons 0」许可，按时长范围筛选，下载高质量预览；
// 2 去静音头、限长、尾部淡出，按「最响0.4秒窗口RMS」对齐本期人声平均响度（音量再由 plan.sfx.volume 衰减）→ public/audio/sfx_<类别>.wav；
// 3 登记到 assets/index.json（tags: sfx:<类别>，来源页面、作者、CC0 1.0），并写 assets/音效来源.md。
// 网络不可用或 --synth：用 ffmpeg 合成同类音效（自制，按 CC0 1.0 放弃权利），同样登记。
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {SFX_CATS} from './episode-lib.mjs';
const args=process.argv.slice(2),dir=args.find(a=>!a.startsWith('--'));
const opt=k=>{const i=args.indexOf(k);return i>=0?args[i+1]:undefined;};
if(!dir){console.error('用法：node scripts/fetch-sfx.mjs "episodes/期名" [--cats a,b] [--synth] [--force]');process.exit(1);}
const base=path.resolve(dir),regFile=path.join(base,'assets/index.json'),reg=JSON.parse(fs.readFileSync(regFile,'utf8'));
const local=JSON.parse(fs.readFileSync(path.join(base,'inputs.local.json'),'utf8')),voiceFile=path.resolve(base,local.source);
const cats=(opt('--cats')||Object.keys(SFX_CATS).join(',')).split(',').filter(c=>SFX_CATS[c]);
const out=path.join(base,'public/audio'),raw=path.join(base,'raw/sfx');for(const d of [out,raw])fs.mkdirSync(d,{recursive:true});
const sh=cmd=>execFileSync('bash',['-c',cmd]).toString();
const rmsPeak=f=>{
  const out=sh(`ffmpeg -hide_banner -nostats -i "${f}" -af astats=length=0.4:metadata=0,aformat=channel_layouts=mono -f null - 2>&1 | grep -E "RMS peak dB" | tail -1`);
  const m=out.match(/(-?[\d.]+)\s*$/m);
  return m?+m[1]:NaN;
};
const voiceRms=+sh(`ffmpeg -hide_banner -nostats -i "${voiceFile}" -vn -af volumedetect -f null - 2>&1 | grep mean_volume`).match(/(-?[\d.]+) dB/)[1];
// 原片没有人声（静音/演示片）时不能对齐到 -91dB，否则音效等于没声；改用常见口播平均响度 -20dB。
const target=voiceRms>-45?voiceRms:-20;if(target!==voiceRms)console.warn(`! 原片人声平均响度 ${voiceRms}dB（近乎静音），音效按 -20dB 口播常规响度归一`);
const dur=f=>+execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',f]).toString();
async function search(q){
  const html=await (await fetch(`https://freesound.org/search/?q=${encodeURIComponent(q)}&f=license%3A%22Creative+Commons+0%22&s=Downloads+%28most+first%29`,{headers:{'User-Agent':'Mozilla/5.0'},signal:AbortSignal.timeout(20000)})).text();
  const ids=[...new Set([...html.matchAll(/\/people\/([^/"]+)\/sounds\/(\d+)\//g)].map(m=>`${m[1]}|${m[2]}`))];
  return [...html.matchAll(/data-mp3="(https:\/\/cdn\.freesound\.org\/previews\/\d+\/(\d+)_\d+-lq\.mp3)"[\s\S]{0,400}?data-duration="([\d.]+)"/g)]
    .map(m=>({id:m[2],url:m[1].replace('-lq.mp3','-hq.mp3'),dur:+m[3],user:decodeURIComponent((ids.find(x=>x.endsWith('|'+m[2]))??'?|').split('|')[0])}));
}
// 合成兜底（自制）：多谐波温润音色设计（空气感扫频 whoosh/swell、低频饱满过渡 depth、丝滑界面 slide、温润木质马林巴 pop、温暖五度钟琴 check、晶莹大九和弦 shimmer）。
const SYNTH={
 whoosh:'anoisesrc=d=0.62:c=pink:a=0.75,highpass=f=240,lowpass=f=4200,aecho=0.6:0.45:28:0.22,afade=t=in:d=0.22:curve=exp,afade=t=out:st=0.26:d=0.36:curve=qsin',
 depth:'anoisesrc=d=0.76:c=brown:a=0.9,lowpass=f=980,equalizer=f=140:width_type=q:width=1.2:g=5,aecho=0.55:0.4:38:0.24,afade=t=in:d=0.28:curve=exp,afade=t=out:st=0.34:d=0.42:curve=qsin',
 swell:'anoisesrc=d=0.82:c=pink:a=0.55,bandpass=f=760:w=620,lowpass=f=2600,aecho=0.6:0.5:34:0.25,afade=t=in:d=0.38:curve=qsin,afade=t=out:st=0.42:d=0.40:curve=qsin',
 slide:'anoisesrc=d=0.28:c=pink:a=0.55,bandpass=f=2400:w=1600,afade=t=in:d=0.06:curve=qsin,afade=t=out:st=0.08:d=0.20:curve=exp',
 pop:'aevalsrc=0.72*sin(2*PI*(340+280*exp(-34*t))*t)*exp(-24*t)+0.28*sin(2*PI*680*t)*exp(-36*t):d=0.22:s=44100,lowpass=f=2800,aecho=0.5:0.35:22:0.18',
 count:'aevalsrc=0.55*sin(2*PI*1680*t)*exp(-85*mod(t\\,0.075))*lt(t\\,0.78):d=0.85:s=44100,lowpass=f=3600',
 check:'aevalsrc=0.46*(sin(2*PI*587.33*t)+0.35*sin(2*PI*1174.66*t))*exp(-7.5*t)+0.42*(sin(2*PI*880*t)+0.3*sin(2*PI*1760*t))*exp(-8*max(0\\,t-0.085))*gt(t\\,0.085):d=0.72:s=44100,aecho=0.65:0.5:48:0.28',
 strike:'anoisesrc=d=0.26:c=pink:a=0.6,bandpass=f=1850:w=1200,afade=t=in:d=0.025,afade=t=out:st=0.045:d=0.215:curve=exp',
 shimmer:'aevalsrc=0.24*(sin(2*PI*523.25*t)+0.85*sin(2*PI*659.25*t)+0.75*sin(2*PI*783.99*t)+0.65*sin(2*PI*1174.66*t))*exp(-3.8*t)*(1-exp(-28*t)):d=0.95:s=44100,lowpass=f=4800,aecho=0.68:0.55:56:0.32',
};
const manifest=[];
for(const c of cats){
  const cat=SFX_CATS[c],file=`audio/sfx_${c}.wav`,dest=path.join(out,`sfx_${c}.wav`);
  const have=reg.assets.find(a=>(a.tags||[]).includes(`sfx:${c}`));
  const prev=path.join(raw,`_${c}.wav`);
  if(have&&args.includes('--renorm')&&fs.existsSync(prev)){// 只重新归一已选音效，不重新检索
    execFileSync('ffmpeg',['-v','error','-y','-i',prev,'-af',`volume=${Math.min(30,target-rmsPeak(prev)).toFixed(2)}dB,alimiter=limit=0.89`,path.join(base,'public',have.file)]);console.log(`· ${c} 已重新归一：${have.source}`);manifest.push(have);continue;}
  if(have&&fs.existsSync(path.join(base,'public',have.file))&&!args.includes('--force')){console.log(`· ${c} 已有：${have.source}`);manifest.push(have);continue;}
  let pick;
  if(!args.includes('--synth'))try{
    for(const q of cat.queries){
      for(const r of (await search(q)).slice(0,8)){
        if(manifest.some(m=>m.freesoundId===+r.id)||r.dur<cat.dur[0]||r.dur>cat.dur[1]*2.5)continue;
        const tmp=path.join(raw,`${c}_${r.id}.mp3`);
        try{execFileSync('curl',['-sSL','--fail','--max-time','30','-A','Mozilla/5.0','-o',tmp,r.url]);}catch{continue;}
        pick={freesoundId:+r.id,author:r.user,url:`https://freesound.org/people/${encodeURIComponent(r.user)}/sounds/${r.id}/`,query:q,src:tmp,origDur:+dur(tmp).toFixed(2)};break;
      }
      if(pick)break;
    }
  }catch(e){console.warn(`! ${c} 在线检索失败（${e.message}），改用自制合成`);}
  const tmpw=path.join(raw,`_${c}.wav`);
  if(pick){const lim=Math.min(cat.dur[1],pick.origDur);
    execFileSync('ffmpeg',['-v','error','-y','-i',pick.src,'-af',`silenceremove=start_periods=1:start_threshold=-50dB,atrim=0:${lim.toFixed(3)},afade=t=out:st=${Math.max(0,lim-.15).toFixed(3)}:d=0.15`,'-ar','44100','-ac','2',tmpw]);}
  else execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i',SYNTH[c],'-ar','44100','-ac','2',tmpw]);
  let peakDb=rmsPeak(tmpw);
  if(!Number.isFinite(peakDb)||peakDb<-60){
    console.warn(`! ${c} 候选素材有效响度异常（${peakDb}dB），改用自制高质量合成`);
    pick=null;
    execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i',SYNTH[c],'-ar','44100','-ac','2',tmpw]);
    peakDb=rmsPeak(tmpw);
  }
  const gain=Math.min(30,target-peakDb);
  execFileSync('ffmpeg',['-v','error','-y','-i',tmpw,'-af',`volume=${gain.toFixed(2)}dB,alimiter=limit=0.89`,dest]);
  const asset=pick?{id:`sfx-${c}`,type:'audio',file,tags:[`sfx:${c}`],source:`Freesound #${pick.freesoundId}（${pick.author}）${pick.url}`,license:'CC0 1.0',nature:'CC0 音效（每期现搜）',freesoundId:pick.freesoundId,query:pick.query}
    :{id:`sfx-${c}`,type:'audio',file,tags:[`sfx:${c}`],source:'本期 ffmpeg 合成（自制）',license:'CC0 1.0（自制合成，放弃权利）',nature:'自制音效'};
  reg.assets=reg.assets.filter(a=>a.id!==asset.id&&a.file!==file);reg.assets.push(asset);manifest.push(asset);
  console.log(`✓ ${c}（${cat.zh}）← ${asset.source}  ${asset.license}`);
}
fs.writeFileSync(regFile,JSON.stringify(reg,null,1));
fs.writeFileSync(path.join(base,'assets/音效来源.md'),`# 本期音效来源\n\n只用 CC0（Freesound「Creative Commons 0」）或自制音效；模板不内置音效，每期现搜。人声平均响度 ${voiceRms} dB（归一目标 ${target} dB），音效按最响 0.4 秒窗口对齐后由 plan.sfx.volume 衰减，渲染时再随人声侧链压低。\n\n| 类别 | 用途 | 文件 | 来源 | 授权 |\n|---|---|---|---|---|\n${manifest.map(a=>{const c=a.tags.find(t=>t.startsWith('sfx:')).slice(4);return `| ${c} | ${SFX_CATS[c]?.zh||''} | ${a.file} | ${a.source} | ${a.license} |`;}).join('\n')}\n`);
console.log(`→ ${regFile}\n→ assets/音效来源.md`);
