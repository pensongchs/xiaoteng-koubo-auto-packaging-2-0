import React,{useEffect,useMemo,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Player,PlayerRef} from '@remotion/player';
import {createEditorialRenderer,EditorialPlan,EditorialScene,layoutFor,sceneBoxes} from '../templates/renderer/EditorialRenderer';
import {unionBox} from '../templates/renderer/layout';
import './director.css';
type Session={plan:EditorialPlan;sourceUrl:string;assetBase:string};
const labels:Record<string,string>={type:'动势大字',sticker:'文字贴纸',cards:'三张实景卡',compare:'前后对照',band:'横屏素材带',focus:'实景重点词'};
function Studio(){
 const [session,setSession]=useState<Session|null>(null),[index,setIndex]=useState(0),[frame,setFrame]=useState(0),[target,setTarget]=useState('content'),[status,setStatus]=useState(''),[dirty,setDirty]=useState(false),[guide,setGuide]=useState(true);
 const player=useRef<PlayerRef>(null),stage=useRef<HTMLDivElement>(null);
 useEffect(()=>{fetch('/api/episode').then(r=>r.json()).then(setSession).catch(()=>setStatus('请用 npm run studio 启动本期包装台'));},[]);
 const plan=session?.plan,scene=plan?.scenes[index];
 const renderer=useMemo(()=>session?createEditorialRenderer(session.plan,session.sourceUrl,session.assetBase):null,[session]);
 useEffect(()=>{const ref=player.current;if(!ref)return;ref.seekTo(frame);const tick=(e:{detail:{frame:number}})=>setFrame(e.detail.frame);ref.addEventListener('frameupdate',tick);return()=>ref.removeEventListener('frameupdate',tick);},[renderer]);
 if(!session||!plan||!renderer)return <main className="loading">{status||'正在打开本期包装台…'}</main>;
 const update=(fn:(draft:EditorialPlan)=>void)=>{setSession(previous=>{const next=structuredClone(previous!);fn(next.plan);return next;});setDirty(true);setStatus('有未保存修改');};
 const edit=(patch:Partial<EditorialScene>)=>update(d=>Object.assign(d.scenes[index],patch));
 const L=layoutFor(plan.meta.aspect),W=L.W,H=L.H;
 const placement=scene?.placement||{x:0,y:0,scale:1},presenter=scene?.presenter||{x:L.dock[scene?.pip==='rect'?'rect':'circle'][0],y:L.dock[scene?.pip==='rect'?'rect':'circle'][1]},subtitle=plan.meta.subtitle||{x:L.subtitle.x,y:L.subtitle.y,width:L.subtitle.width};
 const drag=(event:React.PointerEvent)=>{
  if(!scene&&target!=='subtitle')return;
  event.preventDefault();player.current?.pause();const el=event.currentTarget as HTMLElement;el.setPointerCapture(event.pointerId);
  const ratio=W/(stage.current?.getBoundingClientRect().width||W),start={x:event.clientX,y:event.clientY},origin=target==='content'?placement:target==='presenter'?presenter:subtitle;
  const move=(e:globalThis.PointerEvent)=>{const x=Math.round(origin.x+(e.clientX-start.x)*ratio),y=Math.round(origin.y+(e.clientY-start.y)*ratio);update(d=>{if(target==='content')d.scenes[index].placement={...placement,x,y};else if(target==='presenter')d.scenes[index].presenter={x,y};else d.meta.subtitle={...subtitle,x,y};});};
  const end=()=>{el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',end);el.removeEventListener('pointercancel',end);};
  el.addEventListener('pointermove',move);el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
 };
 const save=async()=>{setStatus('正在保存…');try{const response=await fetch('/api/episode',{method:'POST',headers:{'Content-Type':'application/json','X-Koubo-Save':'1'},body:JSON.stringify(plan)});const data=await response.json();if(!response.ok)throw Error(data.error);setDirty(false);setStatus('已保存，可导出成片');}catch(e){setStatus((e as Error).message);}};
 const choose=(i:number)=>{setIndex(i);player.current?.seekTo(Math.round((plan.scenes[i].from+.9)*plan.meta.fps));};
 const content=scene?unionBox(sceneBoxes(L,{...scene,placement})):[0,0,W,H],dockBox=L.dock[scene?.pip==='rect'?'rect':'circle'];
 const pct=([x,y,w,h]:number[])=>({left:x/W*100,top:y/H*100,width:w/W*100,height:h/H*100});
 const box=target==='content'?pct(content):target==='presenter'?pct([presenter.x,presenter.y,dockBox[2],dockBox[3]]):pct([subtitle.x,subtitle.y,subtitle.width,100]);
 return <div className="director-shell"><header><div><span className="eyebrow">本机口播工作室 · {L.aspect==='16:9'?'横屏 16:9':'竖屏 9:16'}{plan.meta.aspectSource==='auto'?' · 按原片自动':''}</span><h1>{plan.meta.title||'本期口播包装'}</h1></div><div className="save-actions"><span role="status">{status||'位置与导出共用同一份方案'}</span><button onClick={()=>setGuide(!guide)}>{guide?'隐藏辅助线':'显示辅助线'}</button><button className="primary" onClick={save}>{dirty?'保存修改':'保存方案'}</button></div></header>
 <main className="director-workspace"><nav className="scene-nav"><h2>镜头</h2>{plan.scenes.map((s,i)=><button className={i===index?'selected':''} key={i} onClick={()=>choose(i)}><span>{String(i+1).padStart(2,'0')} · {labels[s.kind]}</span><strong>{s.title||s.items[0]?.text||'纯净口播'}</strong><small>{s.from.toFixed(1)}—{s.to.toFixed(1)} 秒</small></button>)}{!plan.scenes.length&&<p>AI 完成镜头方案后，在这里调整画面。</p>}</nav>
 <section className="director-player"><div ref={stage} className={`player-frame ${L.aspect==='16:9'?'landscape':''}`}><Player ref={player} component={renderer.Video} compositionWidth={W} compositionHeight={H} fps={plan.meta.fps} durationInFrames={Math.ceil(plan.meta.duration*plan.meta.fps)} controls style={{width:'100%'}}/>{guide&&<div className="guide-layer">{L.platform.map((zone,i)=><div key={i} className="unsafe" style={{left:`${pct(zone).left}%`,top:`${pct(zone).top}%`,width:`${pct(zone).width}%`,height:`${pct(zone).height}%`}}/>)}{(scene&&frame/plan.meta.fps>=scene.from&&frame/plan.meta.fps<scene.to||target==='subtitle')&&<div className="drag-box" style={{left:`${box.left}%`,top:`${box.top}%`,width:`${box.width}%`,height:`${box.height}%`}}><button aria-label="拖动所选画面" onPointerDown={drag}>拖动{target==='content'?'图文':target==='presenter'?'人物窗':'字幕'}</button></div>}</div>}</div><p className="time-readout">{(frame/plan.meta.fps).toFixed(2)} / {plan.meta.duration.toFixed(2)} 秒</p></section>
 <aside className="director-properties"><h2>画面调整</h2><label>调整对象<select value={target} onChange={e=>setTarget(e.target.value)}><option value="content">当前镜头图文</option><option value="presenter">当前人物窗</option><option value="subtitle">全片字幕</option></select></label>
 {(['x','y'] as const).map(key=><label key={key}>{key==='x'?'横向位置':'纵向位置'}<input type="number" value={(target==='content'?placement:target==='presenter'?presenter:subtitle)[key]} onChange={e=>{const value=Number(e.target.value);if(target==='content')edit({placement:{...placement,[key]:value}});else if(target==='presenter')edit({presenter:{...presenter,[key]:value}});else update(d=>{d.meta.subtitle={...subtitle,[key]:value};});}}/></label>)}
 {scene&&<><label>图文大小<input type="range" min="0.5" max="1.2" step="0.01" value={placement.scale} onChange={e=>edit({placement:{...placement,scale:Number(e.target.value)}})}/></label><label>人物窗<select value={scene.pip} onChange={e=>edit({pip:e.target.value as EditorialScene['pip']})}><option value="circle">圆形</option><option value="rect">矩形</option><option value="hidden">隐藏</option></select></label><label>标题<input value={scene.title||''} onChange={e=>edit({title:e.target.value})}/></label><div className="time-inputs"><label>开始秒数<input type="number" step="0.1" value={scene.from} onChange={e=>edit({from:Number(e.target.value)})}/></label><label>结束秒数<input type="number" step="0.1" value={scene.to} onChange={e=>edit({to:Number(e.target.value)})}/></label></div>{scene.items.map((item,i)=><div className="item-edit" key={i}><label>重点文字 {i+1}<input value={item.text} onChange={e=>update(d=>{d.scenes[index].items[i].text=e.target.value;})}/></label><label>出场秒数<input type="number" step="0.1" value={item.at} onChange={e=>update(d=>{d.scenes[index].items[i].at=Number(e.target.value);})}/></label></div>)}<button onClick={()=>edit({placement:undefined,presenter:undefined})}>恢复本镜头默认位置</button></>}
 <details><summary>使用提示</summary><p>点击左侧镜头，拖动虚线框上方手柄。红色区域是平台界面占用区。人物窗与图文冲突时会自动隐藏；检查保存后的运动预览。</p><p>图文整体移动，镜头内图片按方案引用。新增素材或重排镜头可直接告诉 AI。</p></details></aside></main></div>;
}
createRoot(document.getElementById('root')!).render(<Studio/>);
