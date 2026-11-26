import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {parseSrt,logicalPath,validateEpisode,removeSilentCaptions,lintDesign} from './episode-lib.mjs';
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
