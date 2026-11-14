import {createServer} from 'vite';
import {readFile,writeFile,rename} from 'node:fs/promises';
import path from 'node:path';
import {root,loadEpisode,mediaInfo,validateEpisode} from './episode-lib.mjs';
import {createMediaServer} from './media-server.mjs';
if(!process.argv[2])throw Error('用法：npm run studio -- "单期目录"');
const ep=await loadEpisode(process.argv[2]),media=await createMediaServer(ep),info=mediaInfo(ep.source),transcript=await readFile(path.join(ep.dir,'文案.md'),'utf8');
const handleEpisode=async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json; charset=utf-8');
 try{
  if(req.method==='GET'){res.end(JSON.stringify({plan:ep.plan,sourceUrl:`${media.base}/source.mp4`,assetBase:`${media.base}/assets`}));return;}
  if(req.method!=='POST'){res.writeHead(405);res.end('{}');return;}
  if(req.headers['x-koubo-save']!=='1'||(req.headers.origin&&req.headers.origin!==`http://${req.headers.host}`))throw Error('请从本机包装台保存');
  let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>4_000_000)throw Error('方案文件过大');}
  const plan=JSON.parse(raw);validateEpisode({...ep,plan},info,transcript);
  const originalFiles=new Set([...ep.assetPaths.keys()]);
  for(const scene of plan.scenes)for(const file of [scene.image,scene.video,...scene.items.map(i=>i.image)].filter(Boolean))if(!originalFiles.has(file))throw Error('新增素材请先登记并重启本地包装台');
  // 原子保存，只更新本期导演方案；不改原片和素材。
  const target=path.join(ep.dir,'shotPlan.json'),temp=target+'.saving';await writeFile(temp,JSON.stringify(plan,null,2)+'\n');await rename(temp,target);ep.plan=plan;
  res.end('{"saved":true}');
 }catch(error){res.writeHead(400);res.end(JSON.stringify({error:error.message}));}
};
const server=await createServer({root,configFile:path.join(root,'vite.config.ts'),server:{host:'127.0.0.1',port:Number(process.env.PORT||4338)},plugins:[{name:'local-episode',configureServer(server){server.middlewares.use('/api/episode',handleEpisode);}}]});
await server.listen();
console.log(`本期包装台：${server.resolvedUrls.local[0]}director.html\n拖动图文或人物窗，保存后使用 npm run render 导出。原片只读。`);
let closing=false;async function close(){if(closing)return;closing=true;await server.close();await media.close();process.exit();}process.once('SIGINT',close);process.once('SIGTERM',close);
