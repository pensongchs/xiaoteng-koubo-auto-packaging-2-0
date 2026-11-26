import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {loadEpisode,mediaInfo,validateEpisode,lintDesign} from './episode-lib.mjs';
const ep=await loadEpisode(process.argv[2]||'');
validateEpisode(ep,mediaInfo(ep.source),await readFile(path.join(ep.dir,'文案.md'),'utf8'));
const {errors,warnings}=lintDesign(ep);
for(const w of warnings)console.log(`提示：${w}`);
if(errors.length){for(const e of errors)console.error(`✗ ${e}`);console.error(`设计检查未通过：${errors.length}项，先改方案再渲染。`);process.exit(1);}
console.log(`校验通过：${ep.plan.scenes.length}段镜头，${ep.plan.captions.length}条字幕，${ep.assetPaths.size}个媒体文件；设计检查通过${warnings.length?`（${warnings.length}条提示）`:''}。`);
