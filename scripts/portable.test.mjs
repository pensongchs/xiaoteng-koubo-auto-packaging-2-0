import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {parseSrt,logicalPath,validateEpisode,removeSilentCaptions} from './episode-lib.mjs';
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
