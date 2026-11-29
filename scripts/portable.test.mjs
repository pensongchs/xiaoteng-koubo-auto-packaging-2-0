import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {parseSrt,logicalPath,validateEpisode,removeSilentCaptions,lintDesign,chooseAspect,LAYOUT_CHECK} from './episode-lib.mjs';
import {layoutFor,sceneBoxes} from '../templates/renderer/layout.ts';
import {carouselIndex} from '../templates/renderer/design.ts';

import {MG_LIBRARY,iconFor,mgFor,mgPicks,numberOf,ordinalOf} from '../templates/renderer/semantics.ts';
import {slotsFor} from './footage-slots.mjs';
import {createMediaServer} from './media-server.mjs';
import {planTiming,samplePresenter} from '../templates/renderer/rules.mjs';

test('字幕保留视频绝对时间与空隙',()=>{
 const result=parseSrt('1\n00:00:02,250 --> 00:00:03,500\n先看生活品质\n\n2\n00:00:05,100 --> 00:00:06,200\n再看公共空间\n');
 assert.deepEqual(result.map(c=>[c.start,c.end]),[[2.25,3.5],[5.1,6.2]]);
 assert.throws(()=>logicalPath('../私人文件'));
 assert.throws(()=>logicalPath('file:///私人文件'));
});
test('导出阻止缩短原片和编造原文',()=>{
 const ep={plan:{meta:{duration:10,fps:30},captions:[{start:1,end:3,text:'先看生活品质'}],scenes:[]},registry:{assets:[]}};
 const info={duration:10,fps:30,hasAudio:true};
 validateEpisode(ep,info,'先看生活品质');
 assert.throws(()=>validateEpisode(ep,{...info,duration:12},'先看生活品质'),/完整原片/);
 assert.throws(()=>validateEpisode(ep,info,'其他内容'),/原文/);
 // 卡片文字可以提炼换说法，但出处 sourceText 必须回溯原文，数字不能编造
 const card=t=>({plan:{...ep.plan,scenes:[{from:1,to:3,kind:'type',sourceText:'先看生活品质',pip:'circle',items:[{text:t,at:1.5,sourceText:'生活品质'}]}]},registry:{assets:[]}});
 validateEpisode(card('住得舒心'),info,'先看生活品质');
 assert.throws(()=>validateEpisode(card('品质提升30%'),info,'先看生活品质'),/编造数据/);
});
test('字幕驱动分镜：保护前5秒，并限制人物小窗使用同段的动态B-roll',()=>{
 const captions=[{start:0,end:4.95,text:'这是看房开场',key:'开场'},{start:5,end:9.8,text:'到现场看住宅布局',key:'现场'}];
 const plan={meta:{duration:12,fps:30,editorial:'guided'},captions,scenes:[]};
 const asset={id:'tour',file:'img/tour.jpg',videoFile:'video/tour.mp4',source:'测试',license:'测试',nature:'实拍'};
 const scene={from:5,to:9.8,kind:'focus',visual:'footage',camera:'push',pip:'circle',sourceText:captions[1].text,items:[{text:'纵深走访',sourceText:captions[1].text,at:5.4}],assetId:asset.id,image:asset.file,video:asset.videoFile,matchReason:{object:'户型',action:'走访',environment:'住宅',mood:'中性'}};
 const check=shot=>validateEpisode({plan:{...plan,scenes:[shot]},registry:{assets:[asset]}},{duration:12,fps:30,hasAudio:true},captions.map(c=>c.text).join(''));
 assert.doesNotThrow(()=>check(scene));
 assert.throws(()=>check({...scene,from:4.9}),/开场前5秒/);
 assert.throws(()=>check({...scene,video:undefined}),/动态 B-roll/);
 assert.throws(()=>check({...scene,sourceText:captions[0].text}),/不在本镜字幕时间/);
 const timing=planTiming({...plan,scenes:[scene]});
 assert.equal(timing.changes[0].start,5);
 assert.equal(samplePresenter(timing.changes,4.99,timing.canvas).kind,'full');
});
test('实际静音中的识别幻听不进入字幕，语音时间不前移',()=>{
 const cues=[{start:1,end:2,text:'生活品质'},{start:4.8,end:6,text:'幻听文字'},{start:7,end:8,text:'公共空间'}];
 assert.deepEqual(removeSilentCaptions(cues,[[2,7]]),[cues[0],cues[2]]);
});
test('本地服务按范围只读登记文件，不暴露目录',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'koubo-media-test-')),file=path.join(dir,'source.mp4');
 await writeFile(file,Buffer.from('0123456789'));
 const media=await createMediaServer({source:file,plan:{meta:{fps:30},scenes:[]},assetPaths:new Map([['fixture.mp4',file]])});
 try{
  const response=await fetch(`${media.base}/assets/fixture.mp4`,{headers:{Range:'bytes=2-5'}});
  assert.equal(response.status,206);assert.equal(await response.text(),'2345');assert.equal(response.headers.get('cache-control'),'no-store');
  assert.equal((await fetch(`${media.base}/assets/private.txt`)).status,404);
  assert.equal((await fetch(`${media.base}/source.mp4`)).status,404);
  assert.equal((await fetch(`${media.base}/assets/fixture.mp4`,{headers:{Range:'bytes=99-100'}})).status,416);
 }finally{await media.close();await rm(dir,{recursive:true,force:true});}
});
test('设计检查：字幕无标点带重点词，包装不复述字幕，不堆字、不压脸、不引导关注',()=>{
 const base=()=>({plan:{meta:{duration:10,fps:30},captions:[{start:0,end:3,text:'先看生活品质',key:'生活品质'}],scenes:[{from:0,to:3,kind:'type',title:'安居底线',sourceText:'先看生活品质',pip:'circle',items:[{text:'住得舒心',at:1,sourceText:'品质'}]}]},registry:{assets:[]}});
 assert.deepEqual(lintDesign(base()).errors,[]);
 const punct=base();punct.plan.captions[0].text='先看，生活品质';assert.match(lintDesign(punct).errors.join(),/标点/);
 const nokey=base();delete nokey.plan.captions[0].key;assert.match(lintDesign(nokey).errors.join(),/重点词/);
 const dup=base();dup.plan.scenes[0].items[0].text='先看生活品质';assert.match(lintDesign(dup).errors.join(),/复述字幕/);
 const crowd=base();crowd.plan.scenes[0].items=['生活品质很重要','公共空间也重要','维护水平看细节'].map((text,i)=>({text,at:i,sourceText:text}));assert.match(lintDesign(crowd).errors.join(),/超过20字/);
 const face=base();Object.assign(face.plan.scenes[0],{overlay:true,placement:{x:0,y:-500,scale:1}});assert.match(lintDesign(face).errors.join(),/人脸/);
 const cta=base();cta.plan.scenes[0].title='记得关注';assert.match(lintDesign(cta).errors.join(),/关注点赞/);
});
test('设计检查：素材审核标记与音效授权、音量、峰值对位',()=>{
 const ep={plan:{meta:{duration:10,fps:30},captions:[],scenes:[{from:2,to:5,kind:'focus',sourceText:'x',pip:'rect',assetId:'a',image:'img/a.jpg',items:[{text:'物业',at:3,sourceText:'x'}]}],sfx:[{at:2.9,file:'audio/pop.wav',volume:.2}]},registry:{assets:[{id:'a',file:'img/a.jpg'},{id:'s',file:'audio/pop.wav',license:'CC0 1.0'}]},assetPaths:new Map([['audio/pop.wav','pop']])};
 assert.match(lintDesign(ep,{peak:()=>.1}).errors.join(),/审核标记/);
 ep.registry.assets[0].review={foreigners:false,rmb:false,flags:false,religious:false,textInImage:false};
 assert.deepEqual(lintDesign(ep,{peak:()=>.1}).errors,[]);
 assert.match(lintDesign(ep,{peak:()=>.5}).errors.join(),/峰值/);
 ep.plan.sfx[0].volume=.6;assert.match(lintDesign(ep,{peak:()=>.1}).errors.join(),/音量/);
 ep.plan.sfx[0].volume=.2;ep.registry.assets[1].license='未知';assert.match(lintDesign(ep,{peak:()=>.1}).errors.join(),/CC0/);
});
test('画幅：按原片方向自动选择，可手动指定，非法值报错',()=>{
 assert.equal(chooseAspect('auto',{width:1080,height:1920}),'9:16');
 assert.equal(chooseAspect(undefined,{width:1920,height:1080}),'16:9');
 assert.equal(chooseAspect('9:16',{width:1920,height:1080}),'9:16');
 assert.throws(()=>chooseAspect('4:3',{width:1,height:1}),/画幅/);
});
test('两种画幅：检查用常量与渲染排版一致，图文占用框都在画布与安全区内、不压人物窗',()=>{
 for(const aspect of ['9:16','16:9']){
  const L=layoutFor(aspect),G=LAYOUT_CHECK[aspect];
  assert.deepEqual(L.faceBox,G.faceBox);assert.deepEqual(L.overlayBox,G.overlayBox);assert.equal(L.subtitle.maxChars,G.maxChars);
  assert.deepEqual(L.hero,G.hero);assert.deepEqual([L.heading.x,L.heading.y,L.heading.w],G.heading.slice(0,3));assert.deepEqual(L.platform,G.platform);assert.deepEqual([L.subtitle.x,L.subtitle.y,L.subtitle.width],G.subtitle.slice(0,3));
  for(const k of ['circle','rect'])assert.deepEqual(L.dock[k].slice(0,4),G.dock[k]);
  const sub=[L.subtitle.x,L.subtitle.y,L.subtitle.width,90];
  for(const kind of ['type','cards','sticker','band','compare','focus']){
   for(const [x,y,w,h] of sceneBoxes(L,{kind})){
    assert.ok(x>=0&&y>=0&&x+w<=L.W&&y+h<=L.H,`${aspect} ${kind} 越界`);
    assert.ok(y+h+24<=sub[1],`${aspect} ${kind} 压字幕`);
    for(const [px,py,pw,ph] of L.platform)assert.ok(!(x<px+pw&&x+w>px&&y<py+ph&&y+h>py),`${aspect} ${kind} 进入平台占用区`);
    {const [dx,dy,dw,dh]=L.dock.circle;assert.ok(x+w+24<=dx||y>=dy+dh+24||y+h+24<=dy,`${aspect} ${kind} 动画包络与圆形人物窗冲突`);}
   }
  }
  const [ox,oy,ow,oh]=L.overlayBox,[fx,fy,fw,fh]=L.faceBox;assert.ok(!(ox<fx+fw&&ox+ow>fx&&oy<fy+fh&&oy+oh>fy),`${aspect} 真人包装压脸`);
 }
});
test('横屏设计检查：真人包装避脸框按横屏计算',()=>{
 const ep={plan:{meta:{duration:10,fps:30,aspect:'16:9'},captions:[{start:0,end:3,text:'先看生活品质',key:'品质'}],scenes:[{from:0,to:3,kind:'sticker',overlay:true,sourceText:'先看生活品质',pip:'hidden',items:[{text:'住得舒心',at:1,sourceText:'品质'}]}]},registry:{assets:[]}};
 assert.deepEqual(lintDesign(ep).errors,[]);
 ep.plan.scenes[0].placement={x:700,y:-400,scale:1};assert.match(lintDesign(ep).errors.join(),/人脸/);
});
test('语义辅助元素：图标、序号、数字只从原文识别',()=>{
 assert.equal(iconFor('通勤'),'transit');assert.equal(iconFor('物业水平'),'building');assert.equal(iconFor('随便说说'),undefined);
 assert.equal(ordinalOf('第二看配套'),2);assert.equal(ordinalOf('先看生活品质'),undefined);
 assert.equal(numberOf('准备三成').ratio,.3);assert.equal(numberOf('40分钟内').value,40);assert.equal(numberOf('40分钟内').ratio,undefined);assert.equal(numberOf('看居住'),undefined);
});
test('语义：否定语境不配图标，MG 按原文自动选用',()=>{
 assert.equal(iconFor('不是用来赌','不是用来赌涨跌的'),undefined);assert.equal(iconFor('看涨幅','以前买房看涨幅'),'up');assert.equal(iconFor('通勤控制在40分钟内'),'transit');
 const sticker=mgFor({kind:'sticker',sourceText:'房子是用来住的',items:[{text:'用来住的',sourceText:'房子是用来住的'},{text:'不是用来赌',sourceText:'不是用来赌涨跌的'}]});assert.deepEqual(sticker.marks,[true,false]);
 const ids=(...t)=>mgPicks(t,3).map(d=>d.id);
 assert.ok(MG_LIBRARY.length>=40);assert.equal(new Set(MG_LIBRARY.map(d=>d.id)).size,MG_LIBRARY.length);
 assert.deepEqual(ids('准备三成','首付至少准备三成'),['down-payment']);
 assert.equal(ids('40分钟内','去小区实地走一走')[0],'minutes');assert.ok(ids('通勤控制在40分钟内').includes('commute'));
 assert.ok(ids('物业水平','最能看出物业水平').includes('property'));assert.ok(ids('楼道和电梯').includes('elevator'));
 assert.ok(ids('月供','每个月还款').includes('monthly'));assert.ok(ids('契税').includes('tax'));assert.ok(ids('朝南的户型').includes('orient'));
 assert.ok(ids('新房还是二手').includes('new-vs-old'));assert.ok(ids('网签过户流程').includes('process'));assert.ok(ids('别踩坑').includes('pitfall'));
 assert.deepEqual(ids('不是用来赌'),[]);
 assert.ok(mgFor({kind:'compare',items:[{text:'看涨幅',sourceText:'以前买房看涨幅'},{text:'看居住',sourceText:'现在买房看居住'}]}).balance);
});
test('实景槽位与充实度检查：每镜列出实景位置，实景不足、铺底偏蓝在规划阶段报出',()=>{
 const plan={meta:{duration:10,fps:30},captions:[{start:0,end:3,text:'先看生活品质',key:'品质'}],scenes:[{from:0,to:3,kind:'type',title:'安居底线',sourceText:'先看生活品质',pip:'circle',items:[{text:'住得舒心',at:1,sourceText:'品质'}]},{from:3,to:6,kind:'cards',sourceText:'第一看通勤',pip:'rect',items:[{text:'通勤',at:3.5,sourceText:'第一看通勤'}]},{from:6,to:9,kind:'focus',sourceText:'楼道和电梯',pip:'rect',items:[]}]};
 const slots=slotsFor(plan);assert.deepEqual(slots.map(s=>s.slot.slice(0,4)),['铺底实景','数据大卡','轮播/大','媒体大卡']);assert.ok(slots.every(s=>!s.filled));
 const ep={plan,registry:{assets:[{id:'bg',file:'img/bg.jpg',review:{foreigners:false,rmb:false,flags:false,religious:false,textInImage:false}}]},assetPaths:new Map([['img/bg.jpg','/x.jpg']])};
 assert.match(lintDesign(ep).warnings.join(),/实景镜头只占0%/);assert.match(lintDesign(ep).warnings.join(),/铺底实景/);
 plan.background='img/bg.jpg';assert.match(lintDesign(ep,{blue:()=>.6}).errors.join(),/偏蓝/);assert.deepEqual(lintDesign(ep,{blue:()=>.1}).errors,[]);
});
test('画面无装饰线条：网格、细框、角标、水印数字、进度点线已移除',async()=>{
 const {readFile}=await import('node:fs/promises');
 for(const f of ['ornaments.tsx','EditorialRenderer.tsx','mg.tsx','cards.tsx']){const s=await readFile(new URL(`../templates/renderer/${f}`,import.meta.url),'utf8');
  assert.doesNotMatch(s,/Watermark|StrokeFrame|CornerTicks|Progress|repeating-linear-gradient|data-layout="(grid|frame|ticks)"/,f);}
});

test('大卡片占主体，轮播下标平滑推进',()=>{
 for(const aspect of ['9:16','16:9']){
  const L=layoutFor(aspect),[x,y,w,h]=L.hero;
  assert.ok(w>=L.W*.7&&h>=(aspect==='9:16'?700:500),`${aspect} 大卡不够大`);
  assert.ok(L.carousel.w>400&&L.carousel.h>400);
 }
 assert.equal(carouselIndex([0,2,4],0),0);
 assert.equal(carouselIndex([0,2,4],2),1);
 assert.equal(carouselIndex([0,2,4],4),2);
 assert.ok(carouselIndex([0,2,4],1.65)>0&&carouselIndex([0,2,4],1.65)<1);
});

test('大卡片碰撞检测在规划阶段生效：压字幕、进平台区报错，压人物窗提示',()=>{
 for(const aspect of ['9:16','16:9']){
  const mk=placement=>({plan:{meta:{duration:10,fps:30,aspect},captions:[{start:0,end:3,text:'先看生活品质',key:'品质'}],scenes:[{from:0,to:3,kind:'type',sourceText:'先看生活品质',pip:'circle',placement,items:[{text:'品质',at:1,sourceText:'品质'}]}]},registry:{assets:[]}});
  const base=lintDesign(mk()).errors.filter(e=>/大卡片|标题/.test(e));assert.deepEqual(base,[],aspect);
  assert.match(lintDesign(mk({x:0,y:300,scale:1})).errors.join(),/字幕区|平台/);
  assert.match(lintDesign(mk({x:0,y:-200,scale:1})).warnings.join()+lintDesign(mk({x:0,y:-200,scale:1})).errors.join(),/人物窗|平台|画布/);
 }
});

import * as R from '../templates/renderer/rules.mjs';
import {planSfx,lintPresenter} from './episode-lib.mjs';
const demoPlan=(aspect='9:16')=>({meta:{duration:24,fps:30,aspect},captions:[
 {start:0,end:3,text:'首付至少准备三成',key:'三成'},{start:3,end:6,text:'第一看通勤',key:'通勤'},{start:6,end:9,text:'第二看配套',key:'配套'},
 {start:9,end:12,text:'房子是用来住的',key:'住'},{start:12,end:15,text:'以前买房看涨幅',key:'涨幅'},{start:15,end:18,text:'现在买房看居住',key:'居住'},{start:18,end:24,text:'楼道和电梯最能看出物业',key:'物业'}],
 scenes:[
  {from:0,to:3,kind:'type',title:'先想清楚',sourceText:'首付至少准备三成',pip:'circle',items:[{text:'准备三成',at:1,sourceText:'首付至少准备三成'}]},
  {from:3,to:9,kind:'cards',title:'三件事',sourceText:'第一看通勤',pip:'circle',items:[{text:'通勤',at:3.3,sourceText:'第一看通勤',image:'img/a.jpg'},{text:'配套',at:6.2,sourceText:'第二看配套',image:'img/b.jpg'}]},
  {from:9,to:12,kind:'sticker',overlay:true,sourceText:'房子是用来住的',pip:'hidden',items:[{text:'用来住的',at:9.4,sourceText:'房子是用来住的'}]},
  {from:12,to:18,kind:'compare',title:'买房',sourceText:'以前买房看涨幅',pip:'circle',items:[{text:'看涨幅',at:12.5,sourceText:'以前买房看涨幅',image:'img/c.jpg'},{text:'看居住',at:15.2,sourceText:'现在买房看居住',image:'img/d.jpg'}]},
  {from:18,to:24,kind:'focus',title:'电梯',sourceText:'楼道和电梯',pip:'circle',image:'img/e.jpg',items:[{text:'物业水平',at:19,sourceText:'最能看出物业'}]}]});
test('卡片内文字比例：标题8–12%、大字18–25%、标签4–6%、不低于最小字号、不溢出可用区（两种画幅）',()=>{
 for(const aspect of ['9:16','16:9']){
  const T=R.planTiming(demoPlan(aspect));
  for(const s of T.scenes){const l=R.sceneLayout(T.g,s,T);
   for(const x of (l.slides||[l])){const W=x.w??l.box[2],H=x.h??l.box[3];
    for(const p of x.parts.filter(p=>p.fit)){
     assert.ok(p.fit.ok,`${aspect} 镜头${s.i+1} ${p.id} 放不下`);
     assert.ok(p.size>=T.g.minFont,`${aspect} ${p.id} 低于最小字号`);
     if(p.size>T.g.minFont)assert.ok(p.fit.ratio>=p.fit.lo-.002&&p.fit.ratio<=p.fit.hi+.002,`${aspect} 镜头${s.i+1} ${p.id} 比例 ${p.fit.ratio}`);
     assert.ok(p.box[0]>=R.GAP-1&&p.box[0]+p.box[2]<=W-R.GAP+1&&p.box[1]+p.box[3]<=H,`${aspect} 镜头${s.i+1} ${p.id} 溢出`);
    }}}
  assert.ok(R.padOf(820)>=820*.06&&R.padOf(300)===24);
 }
 const f=R.fitType('big','一二三四五六七八九十',740,400,28);assert.equal(f.ok,false);
});
test('碰撞（动画全程）：轮播相邻卡投影间距≥24px，接力顺序交接不同时出现，内容避开人物窗缩放',()=>{
 for(const aspect of ['9:16','16:9']){
  const g=R.geomFor(aspect);assert.ok(R.carouselMinGap(g.carousel,g.carousel.step)>=R.GAP);
  const T=R.planTiming(demoPlan(aspect));
  for(let i=1;i<T.scenes.length;i++){const a=T.scenes[i-1],b=T.scenes[i];assert.ok(b.start>=a.end-1e-6,`${aspect} 镜头${i}/${i+1} 同时出现`);}
  for(const s of T.scenes){if(s.scene.overlay)continue;for(let t=s.start;t<s.end;t+=1/30){const p=R.samplePresenter(T.changes,t,T.canvas);if(p.opacity>.02)assert.ok(!s.env.some(e=>R.overlaps(e.box,p.box,R.GAP)),`${aspect} ${t} 人物窗压图文`);}}
  const sub=[g.subtitle.x,g.subtitle.y,g.subtitle.width,g.subtitle.h];
  for(const s of T.scenes)for(const e of s.env)assert.ok(!R.overlaps(e.box,sub,R.GAP),`${aspect} ${e.name} 压字幕`);
 }
 const p=demoPlan();p.scenes[0].placement={x:0,y:150,scale:1};assert.match(lintDesign({plan:p,registry:{assets:[]}}).errors.join(),/字幕区/);
});
test('人物窗规则：全屏只给观点镜头，句中不切，相邻镜头不来回跳，缩放连续',()=>{
 const ok=demoPlan(),errs=[],warns=[];lintPresenter(ok,R.planTiming(ok),errs,warns);assert.deepEqual(errs,[]);
 const bad=demoPlan();bad.scenes[1].overlay=true;let e=[];lintPresenter(bad,R.planTiming(bad),e,[]);assert.match(e.join(),/全屏只用于观点/);
 const mid=demoPlan();mid.captions[3]={start:8.5,end:10,text:'房子是用来住的',key:'住'};mid.captions[2].end=8.5;e=[];lintPresenter(mid,R.planTiming(mid),e,[]);assert.match(e.join(),/句中/);
 const jump=demoPlan();jump.scenes[3].from=12;jump.scenes[3].to=13;jump.scenes[3].items.forEach(i=>i.at=12.3);jump.scenes.splice(4,0,{from:13,to:16,kind:'sticker',overlay:true,sourceText:'以前买房看涨幅',pip:'hidden',items:[{text:'看涨幅',at:13.3,sourceText:'以前买房看涨幅'}]});
 jump.captions=jump.captions.map(c=>c);e=[];lintPresenter(jump,R.planTiming(jump),e,[]);assert.match(e.join(),/只保持/);
});
test('多色板：按语义轮换，单一色调过多报错',()=>{
 assert.equal(R.toneOfText('首付至少准备三成'),'ember');assert.equal(R.toneOfText('通勤控制在40分钟内'),'ice');assert.equal(R.toneOfText('物业水平'),'teal');assert.equal(R.toneOfText('朝南的户型'),'violet');
 const T=R.planTiming(demoPlan()),sh=R.toneShares(T);assert.ok(Object.keys(sh).length>=3&&Object.values(sh)[0]<=.6);
 const mono=demoPlan();mono.scenes.forEach(s=>s.tone='ice');assert.match(lintDesign({plan:mono,registry:{assets:[]}}).errors.join(),/冰蓝.*单一/);
 assert.deepEqual(R.slideTones({},[{text:'配套'},{text:'绿化'},{text:'物业'}],'ice'),['teal','violet','teal']);
});
test('音效自动编排：峰值对齐画面动作±0.12秒，音量≤0.35，关键转场有音效',()=>{
 const plan=demoPlan(),reg={assets:['whoosh','depth','swell','slide','pop','count','check','strike','shimmer'].map(c=>({id:'sfx-'+c,type:'audio',file:`audio/sfx_${c}.wav`,tags:['sfx:'+c],license:'CC0 1.0',source:'test'}))};
 const sfx=planSfx(plan,reg,()=>.1);assert.ok(sfx.length>=5);
 const ev=R.motionEvents(R.planTiming(plan)).map(e=>e.t);
 for(const s of sfx){assert.ok(s.volume<=.35);assert.ok(ev.some(t=>Math.abs(t-(s.at+.1))<=.12));}
 assert.ok(sfx.some(s=>s.kind==='swell')&&sfx.some(s=>s.kind==='slide'||s.kind==='whoosh'));
 plan.sfx=sfx;const ep={plan,registry:reg,assetPaths:new Map(reg.assets.map(a=>[a.file,'/x.wav']))};
 assert.deepEqual(lintDesign(ep,{peak:()=>.1}).errors.filter(x=>/音效/.test(x)),[]);
 plan.sfx[0].at=22.8;assert.match(lintDesign(ep,{peak:()=>.1}).errors.join(),/峰值/);
});

test('人物窗：片头直接以目标状态开场、片尾不起新缩放，15fps 隐藏淡入淡出不跳帧',async()=>{
  const R=await import('../templates/renderer/rules.mjs');
  const plan={meta:{aspect:'9:16',fps:15,duration:9},captions:[],scenes:[{from:0,to:3,kind:'type',pip:'circle',items:[]},{from:3,to:6,kind:'cards',pip:'hidden',items:[]},{from:6,to:9,kind:'sticker',pip:'circle',items:[]}]};
  const T=R.planTiming(plan);
  assert.ok(T.changes.every(c=>c.at<8.95),'片尾不应再有缩放');
  const first=T.changes[0];assert.ok(first.end<=0,'片头第一镜应直接开场');
  for(let t=0;t<9;t+=1/15){const a=R.samplePresenter(T.changes,t,T.canvas),b=R.samplePresenter(T.changes,t+1/15,T.canvas);assert.ok(Math.abs(a.opacity-b.opacity)<=.4,`透明度跳变 ${t}`);}
});

test('数字跳动：退场前0.3s落定、之后每帧精确等于原文、绝不超过终值；可用时间不足直接显示终值',async()=>{
  const R=await import('../templates/renderer/rules.mjs');const {lintCount}=await import('./episode-lib.mjs');
  for(const [text,target] of [['40分钟内','40'],['首付3.5成','3.5'],['涨了120%','120'],['准备三成','三成']]){
    for(const deadline of [Infinity,3.2,1.0,0.5]){
      const at=0,w=R.countWindow(at,deadline);
      assert.ok(w.end<=Math.max(at,deadline-R.COUNT.settle)+1e-9);
      let prev=-1;
      for(let t=0;t<=Math.min(deadline,3);t+=1/30){
        const s=R.countText(text,t,at,deadline);
        if(t>=w.end)assert.equal(s,text,`${text} ${deadline} ${t}`);
        const n=R.numberOf(s);if(n&&!n.chinese){assert.ok(n.value<=Number(target)+1e-9);assert.ok(n.value>=prev-1e-9);prev=n.value;}
      }
      if(Number.isFinite(deadline))assert.equal(R.countText(text,Math.max(at,deadline-R.COUNT.settle),at,deadline),text,'退场前0.3s必须已是终值');
    }
  }
  assert.equal(R.countText('40分钟内',.2,0,.6),'40分钟内','可用时间不足时直接终值');
  // 分镜数据检查：轮播最后一张数字离换场太近要报错；正常期限不报错
  const plan={meta:{aspect:'9:16',fps:30,duration:12},captions:[],scenes:[{from:0,to:6,kind:'type',pip:'circle',items:[{text:'准备3成',at:.5,sourceText:'准备3成'}]},{from:6,to:12,kind:'band',pip:'circle',items:[],slides:[{image:'a.jpg',text:'走一走',at:6.4},{image:'b.jpg',text:'40分钟内',at:11.4}]}]};
  const T=R.planTiming(plan),e1=[],w1=[];lintCount(plan,T,e1,w1);
  assert.ok(e1.some(x=>x.includes('40分钟内')),'临近退场的数字应报错');
  assert.ok(!e1.some(x=>x.includes('准备3成')),e1.join());
});

test('轮播舞台（含切换中的侧卡）不进入平台按钮区、不越出画布',async()=>{
  const R=await import('../templates/renderer/rules.mjs');
  for(const a of ['9:16','16:9']){const g=R.geomFor(a),[x,y,w,h]=g.carousel.stage;
    assert.ok(x>=0&&y>=0&&x+w<=g.W&&y+h<=g.H);
    for(const z of g.platform)assert.ok(!R.overlaps(z,g.carousel.stage),`${a} 舞台压到平台区 ${z}`);
    const c=R.carouselBox(g).card;assert.ok(c[0]-x>=g.carousel.fade[0]&&x+w-(c[0]+c[2])>=g.carousel.fade[1],'焦点卡不被渐隐');
    if(x>0)assert.ok(g.carousel.fade[0]>=R.CAROUSEL_FADE_MIN,`${a} 左缘硬裁切`);if(x+w<g.W)assert.ok(g.carousel.fade[1]>=R.CAROUSEL_FADE_MIN,`${a} 右缘硬裁切`);
    assert.ok(c[2]/g.W>=.78||a==='16:9','竖屏焦点卡约占画宽80%');}
});

test('金句卡：首句与卡片几乎同时出现（空白≤0.08s），首句晚时卡片推迟对齐；对错标记晚于文字',async()=>{
  const R=await import('../templates/renderer/rules.mjs');const {lintQuoteAndStage}=await import('./episode-lib.mjs');
  for(const lateAt of [0,2.5,4.2])for(const aspect of ['9:16','16:9']){
    const plan={meta:{aspect,fps:30,duration:12},captions:[],scenes:[{from:0,to:4,kind:'type',pip:'circle',items:[{text:'先想清楚',at:.3}]},{from:4,to:9,kind:'sticker',pip:'hidden',overlay:true,items:[{text:'用来住的',at:4+lateAt},{text:'不是用来赌',at:8}]},{from:9,to:12,kind:'type',pip:'circle',items:[{text:'出手',at:9.3}]}]};
    const T=R.planTiming(plan),q=T.scenes[1];
    assert.ok(q.items[0]-q.start<=R.QUOTE.maxBlank+1e-9,`${aspect} 延迟${lateAt} 空白${q.items[0]-q.start}`);
    assert.ok(q.items[0]>=plan.scenes[1].items[0].at-1e-9||q.items[0]>=q.start,'不早于原文节点');
    const e=[];lintQuoteAndStage(plan,T,e);assert.deepEqual(e,[]);
  }
  assert.ok(R.QUOTE.markDelay>=.3,'对错标记晚于文字出现');
});

test('画幅自动适配：横屏、竖屏、带旋转元数据（rotate 标记与 displaymatrix）、接近正方形需确认',async()=>{
  const {orientationOf,chooseAspect,mediaInfo}=await import('./episode-lib.mjs');
  const pick=v=>chooseAspect('auto',orientationOf(v));
  assert.equal(pick({width:1920,height:1080}),'16:9');
  assert.equal(pick({width:1080,height:1920}),'9:16');
  assert.equal(pick({width:1920,height:1080,tags:{rotate:'90'}}),'9:16','旧式 rotate 标记');
  assert.equal(pick({width:1920,height:1080,side_data_list:[{side_data_type:'Display Matrix',rotation:-90}]}),'9:16','displaymatrix -90');
  assert.equal(pick({width:1080,height:1920,side_data_list:[{rotation:270}]}),'16:9');
  assert.equal(pick({width:1920,height:1080,side_data_list:[{rotation:180}]}),'16:9');
  assert.throws(()=>pick({width:1080,height:1040}),e=>e.code==='ASPECT_CONFIRM');
  assert.equal(chooseAspect('16:9',{width:1080,height:1040}),'16:9','用户确认后可手动指定');
  // 真实文件：ffmpeg 生成横屏、竖屏、横向编码+显示旋转90°三种原片，走 mediaInfo（ffprobe）
  try{execFileSync('ffmpeg',['-version'],{stdio:'ignore'});}catch{return;}
  const dir=await mkdtemp(path.join(tmpdir(),'aspect-'));
  try{
    const mk=(name,size,rot)=>{const f=path.join(dir,name),raw=path.join(dir,'raw_'+name);
      execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i',`color=c=black:size=${size}:rate=15:duration=1`,'-c:v','libx264','-pix_fmt','yuv420p',rot?raw:f]);
      if(rot)execFileSync('ffmpeg',['-v','error','-y','-display_rotation',String(rot),'-i',raw,'-c','copy',f]);return f;};
    assert.equal(chooseAspect('auto',mediaInfo(mk('land.mp4','64x36'))),'16:9');
    assert.equal(chooseAspect('auto',mediaInfo(mk('port.mp4','36x64'))),'9:16');
    const rot=mediaInfo(mk('rot.mp4','64x36',90));assert.equal(rot.rotation%180,90);assert.equal(chooseAspect('auto',rot),'9:16');
  }finally{await rm(dir,{recursive:true,force:true});}
});

test('人声压低：同一混音图 duckGraph 下，人声段内音效比人声低 ≥6dB，且比无人声时明显被压低',async()=>{
  try{execFileSync('ffmpeg',['-version'],{stdio:'ignore'});}catch{return;}
  const R=await import('../templates/renderer/rules.mjs');const fs=await import('node:fs');
  const dir=await mkdtemp(path.join(tmpdir(),'duck-'));
  try{
    const SR=48000,dur=3;
    // 测试人声：220Hz 基频按 4Hz 音节起伏（类语音包络），只用于测试；音效：1.2s 处 0.4s 噪声扫过，音量取模板上限 0.35
    const voice="aevalsrc='0.35*sin(2*PI*220*t)*(0.55+0.45*sin(2*PI*4*t))':s=48000:d=3",fx="anoisesrc=d=0.4:c=pink:a=0.8:r=48000,afade=t=in:d=0.05,afade=t=out:st=0.25:d=0.15";
    const run=(v,f,name)=>{const out=path.join(dir,name);execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i',voice,'-f','lavfi','-i',fx,'-filter_complex',
      [`[0:a]aformat=channel_layouts=mono,volume=${v}[voice]`,`[1:a]aformat=channel_layouts=mono,volume=${f*.35},adelay=1200:all=1[e0]`,...R.duckGraph(['[e0]'],dur)].join(';'),'-map','[aout]','-f','f32le','-ac','1','-ar',String(SR),out]);
      const b=fs.readFileSync(out);return new Float32Array(b.buffer,b.byteOffset,b.length/4);};
    const A=run(1,1,'a'),C=run(1,0,'c'),B=run(0,1,'b');
    const a=Math.round(1.25*SR),z=Math.round(1.55*SR),rms=f=>{let s=0;for(let i=a;i<z;i++){const x=f(i);s+=x*x;}return Math.sqrt(s/(z-a));};
    const db=x=>20*Math.log10(Math.max(x,1e-9));
    const sfxIn=db(rms(i=>A[i]-C[i])),voiceIn=db(rms(i=>C[i])),sfxAlone=db(rms(i=>B[i]));
    assert.ok(voiceIn-sfxIn>=R.DUCK.minMarginDb,`音效盖过人声：人声${voiceIn.toFixed(1)}dB 音效${sfxIn.toFixed(1)}dB`);
    assert.ok(sfxAlone-sfxIn>=4,`说话时音效未被压低：${(sfxAlone-sfxIn).toFixed(1)}dB`);
  }finally{await rm(dir,{recursive:true,force:true});}
});

test('包装不复述字幕：连续≥ECHO.minRun字相同或整体是字幕子串即报错，含前后相邻一句；纯数据标签白名单',async()=>{
  const R=await import('../templates/renderer/rules.mjs');
  assert.equal(R.ECHO.minRun,4);
  assert.match(R.echoReason('用来住的','房子是用来住的'),/子串/,'金句卡复述原句');
  assert.match(R.echoReason('通勤','第一看通勤'),/子串/,'短关键词照抄也算');
  assert.match(R.echoReason('看出物业好坏','最能看出物业水平'),/连续4字/);
  assert.equal(R.echoReason('物业好坏','最能看出物业水平'),null,'只有2字相同不算');
  assert.equal(R.echoReason('服务成色','最能看出物业水平'),null);
  assert.equal(R.echoReason('房子，是用来住','房子是 用来住的！'),'整体是字幕的子串','去掉空格标点后比较');
  for(const d of ['40分钟内','三成','120㎡','约3万','5号线'])assert.equal(R.echoReason(d,`通勤控制在${d}`),null,`${d} 是纯数据标签`);
  assert.match(R.echoReason('准备三成','首付至少准备三成'),/子串/,'数据带其他字不在白名单');
  // 时间窗口：显示期间的字幕 + 前后各一句，隔两句不算
  const captions=[{start:0,end:2,text:'买房之前先想清楚'},{start:2,end:4,text:'首付至少准备三成'},{start:4,end:6,text:'第一看通勤'},{start:6,end:8,text:'房子是用来住的'}];
  const plan=t=>({captions,scenes:[{from:4,to:6,kind:'sticker',items:[{text:t,at:4.2}]}]});
  assert.equal(R.echoIssues(plan('时间成本')).length,0);
  assert.equal(R.echoIssues(plan('至少准备')).length,1,'前一句');
  assert.equal(R.echoIssues(plan('用来住的')).length,1,'后一句');
  assert.equal(R.echoIssues(plan('先想清楚')).length,0,'隔两句不查');
  const slides={captions,scenes:[{from:4,to:6,kind:'band',title:'眼见为实',items:[],slides:[{text:'通勤',at:4.5},{text:'40分钟内',at:5}]}]};
  assert.deepEqual(R.echoIssues(slides).map(e=>e.where),['轮播第1张']);
  // 对照卡默认角标「以前/现在」也算卡片文字；字幕说了就要用 items[i].label 换说法
  const cmp=lab=>({captions:[{start:0,end:2,text:'以前买房看涨幅'},{start:2,end:4,text:'现在买房看居住'}],scenes:[{from:0,to:4,kind:'compare',title:'逻辑变了',items:[{text:'博升值',at:.2,label:lab?.[0]},{text:'住得舒心',at:2.2,label:lab?.[1]}]}]});
  assert.deepEqual(R.echoIssues(cmp()).map(e=>e.text),R.COMPARE_LABELS);
  assert.equal(R.echoIssues(cmp(['旧思路','新思路'])).length,0);
  // check:episode 同一函数
  const ep={plan:{meta:{duration:8,fps:30},captions:captions.map(c=>({...c,key:c.text.slice(-2)})),scenes:[{from:6,to:8,kind:'sticker',sourceText:'房子是用来住的',pip:'hidden',overlay:true,items:[{text:'用来住的',at:6.2,sourceText:'房子是用来住的'}]}]},registry:{assets:[]}};
  assert.match(lintDesign(ep).errors.join(),/复述字幕「房子是用来住的」/);
  ep.plan.scenes[0].items[0].text='回归居住本身';assert.doesNotMatch(lintDesign(ep).errors.join(),/复述/);
});

test('2.0 多锚点空间系统与全屏画布：左右交替/split双侧/肩侧/board画布在横竖屏均零碰撞',()=>{
  const R2=R;
  for(const aspect of ['16:9','9:16']){
    const g=R2.geomFor(aspect),sub=[g.subtitle.x,g.subtitle.y,g.subtitle.width,g.subtitle.h];
    const cases=[
      {from:0.5,to:4,kind:'type',visual:'parallel',anchor:'split',overlay:true,pip:'circle',sourceText:'跟中介还是自己去',items:[{text:'经纪带看',at:0.8,sourceText:'跟中介'},{text:'自访案场',at:2.2,sourceText:'自己去'}]},
      {from:6,to:10,kind:'type',visual:'kinetic',anchor:'right',overlay:true,pip:'circle',sourceText:'价格一样',items:[{text:'同盘同价',at:6.2,sourceText:'价格一样'}]},
      {from:11,to:15,kind:'type',visual:'stamp',anchor:'shoulder-right',overlay:true,pip:'circle',sourceText:'不可能',items:[{text:'并非加价',at:11.3,sourceText:'不可能'}]},
      {from:16,to:20,kind:'type',visual:'callout',anchor:'shoulder-left',overlay:true,pip:'circle',sourceText:'免费军师',items:[{text:'多手参考',at:16.3,sourceText:'免费军师'}]},
      {from:21,to:27,kind:'type',visual:'board',boardTheme:'paper',overlay:false,pip:'circle',sourceText:'流程',items:[{text:'寻找买家',at:21.5,sourceText:'流程'},{text:'完成签约',at:23.5,sourceText:'流程'},{text:'按单结算',at:25.2,sourceText:'流程'}]},
    ];
    for(const sc of cases){
      const envs=R2.sceneEnvelope(g,sc);
      assert.equal(envs.length,sc.anchor==='split'?2:1,`${aspect} ${sc.visual}`);
      for(const e of envs){
        assert.ok(e.box[0]>=0&&e.box[1]>=0&&e.box[0]+e.box[2]<=g.W&&e.box[1]+e.box[3]<=g.H,`${aspect} ${sc.visual} 越界`);
        assert.ok(!R2.overlaps(e.box,sub,R2.GAP),`${aspect} ${sc.visual} 压字幕`);
        if(sc.overlay)assert.ok(!R2.overlaps(e.box,g.faceBox),`${aspect} ${sc.visual} 压脸`);
        else assert.ok(!R2.overlaps(e.box,g.dock.circle,R2.GAP),`${aspect} ${sc.visual} 压人物圆窗`);
      }
    }
  }
});
