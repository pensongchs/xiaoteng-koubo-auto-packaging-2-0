import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {parseSrt,logicalPath,validateEpisode,removeSilentCaptions,lintDesign,chooseAspect,LAYOUT_CHECK} from './episode-lib.mjs';
import {layoutFor,sceneBoxes} from '../templates/renderer/layout.ts';
import {carouselIndex} from '../templates/renderer/design.ts';

import {MG_LIBRARY,iconFor,mgFor,mgPicks,numberOf,ordinalOf} from '../templates/renderer/semantics.ts';
import {slotsFor} from './footage-slots.mjs';
import {createMediaServer} from './media-server.mjs';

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
});
test('实际静音中的识别幻听不进入字幕，语音时间不前移',()=>{
 const cues=[{start:1,end:2,text:'生活品质'},{start:4.8,end:6,text:'幻听文字'},{start:7,end:8,text:'公共空间'}];
 assert.deepEqual(removeSilentCaptions(cues,[[2,7]]),[cues[0],cues[2]]);
});
test('本地服务按范围只读登记文件，不暴露目录',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'koubo-media-test-')),file=path.join(dir,'source.mp4');
 await writeFile(file,Buffer.from('0123456789'));
 const media=await createMediaServer({source:file,plan:{meta:{fps:30},scenes:[]},assetPaths:new Map()});
 try{
  const response=await fetch(`${media.base}/source.mp4`,{headers:{Range:'bytes=2-5'}});
  assert.equal(response.status,206);assert.equal(await response.text(),'2345');assert.equal(response.headers.get('cache-control'),'no-store');
  assert.equal((await fetch(`${media.base}/assets/private.txt`)).status,404);
  assert.equal((await fetch(`${media.base}/source.mp4`,{headers:{Range:'bytes=99-100'}})).status,416);
 }finally{await media.close();await rm(dir,{recursive:true,force:true});}
});
test('设计检查：字幕无标点带重点词，包装不复述字幕，不堆字、不压脸、不引导关注',()=>{
 const base=()=>({plan:{meta:{duration:10,fps:30},captions:[{start:0,end:3,text:'先看生活品质',key:'生活品质'}],scenes:[{from:0,to:3,kind:'type',title:'生活',sourceText:'先看生活品质',pip:'circle',items:[{text:'品质',at:1,sourceText:'品质'}]}]},registry:{assets:[]}});
 assert.deepEqual(lintDesign(base()).errors,[]);
 const punct=base();punct.plan.captions[0].text='先看，生活品质';assert.match(lintDesign(punct).errors.join(),/标点/);
 const nokey=base();delete nokey.plan.captions[0].key;assert.match(lintDesign(nokey).errors.join(),/重点词/);
 const dup=base();dup.plan.scenes[0].items[0].text='先看生活品质';assert.match(lintDesign(dup).errors.join(),/重复/);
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
    for(const shape of ['circle','rect']){const [dx,dy,dw,dh]=L.dock[shape];assert.ok(x+w+24<=dx-12||y>=dy+dh+12+24||y+h+24<=dy-12,`${aspect} ${kind} 与${shape}人物窗冲突`);}
   }
  }
  const [tx,ty,tw,th]=L.typeSide,[ux,uy,uw,uh]=sceneBoxes(L,{kind:'type'})[1];assert.ok(tx>=ux&&ty>=uy&&tx+tw<=ux+uw&&ty+th<=uy+uh,`${aspect} 大字配图区超出占用框`);
  assert.ok(L.cards.y+L.cards.hFull+24<=L.subtitle.y,`${aspect} 铺满的卡片压字幕`);
  const [ox,oy,ow,oh]=L.overlayBox,[fx,fy,fw,fh]=L.faceBox;assert.ok(!(ox<fx+fw&&ox+ow>fx&&oy<fy+fh&&oy+oh>fy),`${aspect} 真人包装压脸`);
 }
});
test('横屏设计检查：真人包装避脸框按横屏计算',()=>{
 const ep={plan:{meta:{duration:10,fps:30,aspect:'16:9'},captions:[{start:0,end:3,text:'先看生活品质',key:'品质'}],scenes:[{from:0,to:3,kind:'sticker',overlay:true,sourceText:'先看生活品质',pip:'hidden',items:[{text:'品质',at:1,sourceText:'品质'}]}]},registry:{assets:[]}};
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
 const plan={meta:{duration:10,fps:30},captions:[{start:0,end:3,text:'先看生活品质',key:'品质'}],scenes:[{from:0,to:3,kind:'type',title:'品质',sourceText:'先看生活品质',pip:'circle',items:[{text:'品质',at:1,sourceText:'品质'}]},{from:3,to:6,kind:'cards',sourceText:'第一看通勤',pip:'rect',items:[{text:'通勤',at:3.5,sourceText:'第一看通勤'}]},{from:6,to:9,kind:'focus',sourceText:'楼道和电梯',pip:'rect',items:[]}]};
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
  assert.deepEqual(L.boxes.type[0],L.hero);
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
