import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {loadEpisode,mediaInfo,validateEpisode} from './episode-lib.mjs';
const ep=await loadEpisode(process.argv[2]||'');
validateEpisode(ep,mediaInfo(ep.source),await readFile(path.join(ep.dir,'文案.md'),'utf8'));
console.log(`校验通过：${ep.plan.scenes.length}段镜头，${ep.plan.captions.length}条字幕，${ep.assetPaths.size}个媒体文件。`);
