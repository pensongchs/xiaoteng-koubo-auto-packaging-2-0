import http from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import path from 'node:path';

export async function createMediaServer(ep) {
 const token=randomUUID(),children=new Set();
 const videos=new Map([['source',ep.source],...ep.plan.scenes.flatMap(s=>[s,...(s.items||[]),...(s.slides||[])]).filter(s=>s.video).map(s=>[s.video,ep.assetPaths.get(s.video)])]);
 const mime={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ttf':'font/ttf','.woff2':'font/woff2','.mp4':'video/mp4','.mov':'video/quicktime','.mp3':'audio/mpeg','.wav':'audio/wav','.m4a':'audio/mp4'};
 const server=http.createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://127.0.0.1');
   if(!url.pathname.startsWith(`/${token}/`)||!['GET','HEAD'].includes(req.method)){res.writeHead(404);res.end();return;}
   const origin=req.headers.origin;
   if(origin&&/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin))res.setHeader('Access-Control-Allow-Origin',origin);
   res.setHeader('Cache-Control','no-store');
   const route=decodeURIComponent(url.pathname.slice(token.length+2));
   if(route==='frame.jpg'){
    const asset=url.searchParams.get('asset'),file=videos.get(asset),frame=Number(url.searchParams.get('frame'));
    if(!file||!Number.isSafeInteger(frame)||frame<0)throw Error('无效画面请求');
    const rawSec=frame/ep.plan.meta.fps;
    const sec=asset==='source'&&ep.plan.meta.duration?Math.min(rawSec,Math.max(0,ep.plan.meta.duration-.06)):rawSec;
    const child=spawn('ffmpeg',['-v','error','-threads','1','-ss',String(sec),'-i',file,'-an','-frames:v','1','-threads','1','-c:v','mjpeg','-q:v','2','-f','image2pipe','pipe:1']);
    children.add(child);
    const chunks=[];child.stdout.on('data',c=>chunks.push(c));child.stderr.resume();
    child.on('error',()=>{if(!res.headersSent)res.writeHead(500);res.end();});
    child.on('close',code=>{children.delete(child);const bytes=Buffer.concat(chunks);if(code||!bytes.length){if(!res.headersSent)res.writeHead(500);res.end();return;}if(!res.destroyed){res.writeHead(200,{'Content-Type':'image/jpeg','Content-Length':bytes.length});res.end(bytes);}});
    res.on('close',()=>{if(child.exitCode===null)child.kill();});return;
   }
   const file=route.startsWith('assets/')?ep.assetPaths.get(route.slice(7)):null;
   if(!file){res.writeHead(404);res.end();return;}
   const {size}=await stat(file);let start=0,end=size-1,status=200;
   const headers={'Content-Type':mime[path.extname(file).toLowerCase()]||'application/octet-stream','Accept-Ranges':'bytes'};
   if(req.headers.range){
    const m=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
    if(!m||(!m[1]&&!m[2])){res.writeHead(416);res.end();return;}
    start=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]));end=m[1]&&m[2]?Math.min(size-1,Number(m[2])):size-1;
    if(start>end||start>=size){res.writeHead(416,{'Content-Range':`bytes */${size}`});res.end();return;}
    status=206;headers['Content-Range']=`bytes ${start}-${end}/${size}`;
   }
   res.writeHead(status,{...headers,'Content-Length':end-start+1});
   if(req.method==='HEAD'){res.end();return;}
   const stream=createReadStream(file,{start,end});stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
  }catch(error){if(!res.headersSent)res.writeHead(500);res.end('本地媒体读取失败');}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const base=`http://127.0.0.1:${server.address().port}/${token}`;
 return {base,async close(){for(const child of children)child.kill();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}};
}
