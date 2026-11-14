import {lstat,mkdir,realpath,symlink} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {root} from './episode-lib.mjs';
const {values}=parseArgs({options:{target:{type:'string',default:'codex'},path:{type:'string'}}});
const parents={codex:'.codex/skills',claude:'.claude/skills',cursor:'.cursor/skills',agents:'.agents/skills'};
if(!values.path&&!parents[values.target])throw Error('target 可选 codex、claude、cursor、agents；其他软件用 --path 指定它的 skills 目录');
const parent=values.path?path.resolve(values.path):path.join(os.homedir(),parents[values.target]),destination=path.join(parent,'xiaoteng-koubo-video-self-edit-skill');
await mkdir(parent,{recursive:true});
const current=await lstat(destination).catch(()=>null);
if(current){if(await realpath(destination)===await realpath(root)){console.log('Skill 已安装。');process.exit();}throw Error('目标存在其他版本。请将仓库更新到该目录，或指定另一个 skills 目录；不会覆盖现有内容');}
await symlink(await realpath(root),destination,process.platform==='win32'?'junction':'dir');
console.log(`Skill 已连接：${destination}\n重新打开 AI 软件或新建会话后，调用 $xiaoteng-koubo-video-self-edit-skill。`);
