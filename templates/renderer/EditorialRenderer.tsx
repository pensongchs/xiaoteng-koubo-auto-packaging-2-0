import React from "react";
import {AbsoluteFill, Audio, Img, Html5Video, Sequence, cancelRender, continueRender, delayRender, getInputProps, getRemotionEnvironment, interpolate, interpolateColors, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import {buildPresenterTimeline,fullWindow,samplePresenter,WindowState} from "./presenterTimeline";
import {C,CLAMP,DUR,EASE,GOLD_TEXT,INK_TEXT,R,SURFACE,T,UI_FONT,enter,mix} from "./design";

const fonts=new Map<string,Promise<void>>();
function useLocalFont(url:string){
  const [handle]=React.useState(()=>delayRender("加载本地中文字体"));
  React.useEffect(()=>{
    if(!fonts.has(url))fonts.set(url,new FontFace("Puhui", `url(${url})`, {weight:"100 900"}).load().then(font=>{document.fonts.add(font);}));
    fonts.get(url)!.then(()=>continueRender(handle)).catch(cancelRender);
    return()=>continueRender(handle);
  },[url,handle]);
}
export type Placement={x:number;y:number;scale:number};
type Item={text:string;at:number;label?:string;assetId?:string;image?:string;crop?:string;sourceText:string};
export type EditorialScene={from:number;to:number;kind:"type"|"cards"|"sticker"|"band"|"compare"|"focus";title?:string;accent?:string;sourceText:string;pip:"circle"|"rect"|"hidden";overlay?:boolean;assetId?:string;image?:string;video?:string;videoStart?:number;crop?:string;items:Item[];summary?:Item;placement?:Placement;presenter?:{x:number;y:number}};
export type EditorialPlan={meta:{title?:string;fps:number;duration:number;font?:string;subtitle?:{x:number;y:number;width:number};faceBox?:number[]};background?:string;scenes:EditorialScene[];captions:{start:number;end:number;text:string;key?:string}[];music?:{file:string;volume:number};sfx?:{at:number;file:string;volume:number}[]};
export function createEditorialRenderer(plan:EditorialPlan, sourceUrl="http://127.0.0.1:4342/source.mp4", assetBase?:string){
const mediaFile=(file:string)=>assetBase?`${assetBase}/${file.split("/").map(encodeURIComponent).join("/")}`:staticFile(file);
const SOURCE=sourceUrl;
const scenes=plan.scenes;
const overlaps=(a:readonly number[],b:readonly number[],gap=24)=>a[0]<b[0]+b[2]+gap&&a[0]+a[2]+gap>b[0]&&a[1]<b[1]+b[3]+gap&&a[1]+a[3]+gap>b[1];
const dock={circle:[656,238,220,220,110],rect:[630,205,230,286,28]} as const;

// 人物窗与画面元素共用占用矩形；无空位时隐藏人物。
function sceneBoxes(scene:EditorialScene):number[][] {
  if(scene.overlay)return [[64,1050,820,280]];
  const boxes=[[64,330,530,180]];
  if(scene.kind==="cards")boxes.push([64,580,820,650],[64,1260,820,110]);
  else if(scene.kind==="band")boxes.push([64,570,820,610],[64,1220,820,150]);
  else if(scene.kind==="compare")boxes.push([64,610,820,680]);
  else boxes.push([64,640,820,690]);
  const p=scene.placement;
  return p?boxes.map(([x,y,w,h])=>[x*p.scale+p.x,y*p.scale+p.y,w*p.scale,h*p.scale]):boxes;
}
function safePip(scene:EditorialScene){
  if(scene.pip==="hidden"||scene.overlay)return "hidden";
  const [dx,dy,w,h]=dock[scene.pip],x=scene.presenter?.x??dx,y=scene.presenter?.y??dy,box=[x-12,y-12,w+24,h+24];
  const platform=[[0,0,1080,180],[900,520,180,1080],[0,1550,1080,370]];
  return sceneBoxes(scene).some(content=>overlaps(content,box))||platform.some(zone=>overlaps(zone,box,0))?"hidden":scene.pip;
}
const boundaries=[...new Set(scenes.flatMap(scene=>[scene.from,scene.to]))].sort((a,b)=>a-b);
const presenterChanges=buildPresenterTimeline(boundaries.map(at=>{
  const scene=scenes.find(scene=>at+.0001>=scene.from&&at+.0001<scene.to);
  if(!scene||scene.overlay)return {at,target:fullWindow()};
  const shape=safePip(scene);
  const target:WindowState=shape==="hidden"?{kind:"hidden",box:[0,0,1080,1920,0],opacity:0}:{kind:shape,box:[scene.presenter?.x??dock[shape][0],scene.presenter?.y??dock[shape][1],...dock[shape].slice(2)] as WindowState["box"],opacity:1};
  return {at,target};
}));
// 人物缩小让位后内容再进场；子项若早于让位完成，按序错峰补进。
const contentStart=(scene:EditorialScene)=>{
  const change=presenterChanges.find(change=>Math.abs(change.at-scene.from)<.001&&change.morph);
  return change?change.end-.12:scene.from;
};
// 退场在人物窗开始变化之前完成，避免图文漂在正在缩放的人物上。
const contentEnd=(scene:EditorialScene)=>{
  const change=presenterChanges.find(change=>Math.abs(change.at-scene.to)<.001&&change.morph);
  return change?Math.min(scene.to,change.start+.06):scene.to;
};
const itemAt=(scene:EditorialScene,i:number)=>Math.max(scene.items[i].at,contentStart(scene)+.12+i*.12);
function frameSource(asset:string,time:number){
  if(!getRemotionEnvironment().isRendering)return null;
  const base=getInputProps<{sourceFrameBase?:string}>().sourceFrameBase;
  return base?`${base}?asset=${encodeURIComponent(asset)}&frame=${Math.max(0,Math.round(time*plan.meta.fps))}`:null;
}
const gradientText=(fill:string):React.CSSProperties=>({backgroundImage:fill,WebkitBackgroundClip:"text",backgroundClip:"text",color:"transparent",WebkitTextFillColor:"transparent"});

// 逐字错峰揭示：上浮+去模糊，快进慢停。整句仍一次读完，只是落字有层次。
const Reveal:React.FC<{text:string;t:number;at:number;fill?:string;style?:React.CSSProperties;rise?:number}>=({text,t,at,fill=INK_TEXT,style,rise=.55})=> <span style={{display:"inline-block",whiteSpace:"nowrap",...style}}>
  {[...text].map((ch,i)=>{const p=enter(t,at+i*DUR.stagger,DUR.enter);return <span key={i} style={{display:"inline-block",...gradientText(fill),opacity:p,transform:`translate3d(0,${(1-p)*rise}em,0)`,filter:p<.999?`blur(${(1-p)*7}px)`:undefined,paddingBottom:".06em"}}>{ch===" "?"\u00a0":ch}</span>;})}
</span>;
// 扫光只给大卡：一次斜向高光掠过。
const Glint:React.FC<{t:number;at:number;radius?:number}>=({t,at,radius=R.card})=>{
  const p=interpolate(t,[at,at+DUR.glint],[0,1],{...CLAMP,easing:EASE.move});
  if(p<=0||p>=1)return null;
  return <div style={{position:"absolute",inset:0,borderRadius:radius,overflow:"hidden",pointerEvents:"none",mixBlendMode:"screen"}}><div style={{position:"absolute",top:-40,bottom:-40,width:"46%",left:`${mix(-60,130,p)}%`,transform:"skewX(-18deg)",background:"linear-gradient(90deg,transparent,rgba(255,244,214,.34) 50%,transparent)"}}/></div>;
};
const Photo:React.FC<{image:string;crop?:string;scale?:number;style?:React.CSSProperties}>=({image,crop,scale=1,style})=> <Img src={mediaFile(image)} style={{width:"100%",height:"100%",objectFit:"cover",objectPosition:crop||"50% 50%",transform:`scale(${scale})`,...style}}/>;
const Chip:React.FC<{children:React.ReactNode;tone?:"gold"|"dim";style?:React.CSSProperties}>=({children,tone="dim",style})=> <div style={{display:"inline-flex",alignItems:"center",gap:10,padding:"7px 16px 8px",borderRadius:R.pill,fontFamily:UI_FONT,fontWeight:700,fontSize:T.label,letterSpacing:2,color:tone==="gold"?C.gold:C.inkDim,background:tone==="gold"?"rgba(232,194,122,.12)":"rgba(255,255,255,.06)",border:`1px solid ${tone==="gold"?"rgba(232,194,122,.42)":"rgba(255,255,255,.14)"}`,...style}}>{children}</div>;

const Heading:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=>{
  if(!scene.title&&!scene.accent)return null;
  const at=contentStart(scene),bar=enter(t,at,.5);
  return <div data-layout="heading" style={{position:"absolute",left:64,top:330,width:530}}>
    <div style={{width:56*bar,height:6,borderRadius:6,background:`linear-gradient(90deg,${C.gold},${C.goldHi})`,boxShadow:"0 0 14px rgba(232,194,122,.45)",marginBottom:22,opacity:bar}}/>
    {scene.title&&<div style={{fontSize:T.title(scene.title.length),fontWeight:900,lineHeight:1.12,letterSpacing:-1,filter:"drop-shadow(0 10px 22px rgba(0,0,0,.45))"}}><Reveal text={scene.title} t={t} at={at+.06}/></div>}
    {scene.accent&&<div style={{fontSize:52,lineHeight:1.2,marginTop:12}}><Reveal text={scene.accent} t={t} at={at+.2} fill={GOLD_TEXT}/></div>}
  </div>;
};
const ImageCards:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=>{
  const n=scene.items.length,w=(820-26*(n-1))/n;
  return <><Heading scene={scene} t={t}/>
    <div style={{position:"absolute",left:64,top:600,width:820,height:580,perspective:1600}}>
      {scene.items.map((item,i)=>{
        const at=itemAt(scene,i);if(t<at)return null;
        const p=enter(t,at,.62,EASE.back),o=enter(t,at,.32),next=scene.items[i+1],focus=next?1-enter(t,itemAt(scene,i+1),DUR.focus,EASE.move):1;
        const end=contentEnd(scene),ex=interpolate(t,[end-.44+i*.06,end-.1+i*.06],[0,1],{...CLAMP,easing:EASE.exit});
        const lift=focus*18-ex*46,scale=mix(.965,1.02,focus)*mix(.9,1,p)*(1-ex*.06);
        return <div key={i} data-layout="photo-card" style={{position:"absolute",left:i*(w+26),top:0,width:w,height:560,borderRadius:R.card,overflow:"hidden",...SURFACE.glass,border:`2px solid ${interpolateColors(focus,[0,1],["rgba(196,216,246,.16)","rgba(232,194,122,.85)"])}`,boxShadow:`${SURFACE.glass.boxShadow},0 0 ${focus*42}px rgba(232,194,122,${.22*focus})`,opacity:o,transform:`translate3d(0,${(1-p)*90-lift}px,0) rotateX(${(1-p)*16}deg) scale(${scale})`,transformOrigin:"50% 100%"}}>
          <div style={{position:"absolute",inset:0,filter:`brightness(${mix(.7,1,focus)}) saturate(${mix(.65,1,focus)})`}}><Photo image={item.image!} crop={item.crop} scale={1.1-enter(t,at,5,EASE.move)*.06}/></div>
          <div style={{position:"absolute",inset:0,background:"linear-gradient(180deg,rgba(8,13,22,.0) 42%,rgba(8,13,22,.55) 70%,rgba(8,13,22,.92) 100%)"}}/>
          <div style={{position:"absolute",left:22,top:22,fontFamily:UI_FONT,fontWeight:800,fontSize:24,letterSpacing:2,color:focus>.5?C.paperInk:C.ink,background:focus>.5?C.gold:"rgba(10,16,26,.55)",borderRadius:R.pill,padding:"4px 13px"}}>{String(i+1).padStart(2,"0")}</div>
          <div style={{position:"absolute",left:24,right:16,bottom:34,fontSize:T.card(item.text.length),lineHeight:1.1}}><Reveal text={item.text} t={t} at={at+.12} fill={focus>.5?GOLD_TEXT:INK_TEXT}/></div>
          <div style={{position:"absolute",left:24,bottom:20,height:4,width:mix(28,72,focus)*enter(t,at+.2,.5),borderRadius:4,background:focus>.5?C.gold:"rgba(255,255,255,.35)"}}/>
        </div>;
      })}
    </div>
    {scene.summary&&t>=scene.summary.at&&<div data-layout="verdict" style={{position:"absolute",left:64,top:1262,display:"flex",alignItems:"center",gap:18,padding:"14px 28px 16px 22px",borderRadius:R.chip,...SURFACE.glass,opacity:enter(t,scene.summary.at,.3),transform:`translateY(${(1-enter(t,scene.summary.at))*24}px)`}}><div style={{width:5,height:46,borderRadius:4,background:C.gold}}/><div style={{fontSize:50}}><Reveal text={scene.summary.text} t={t} at={scene.summary.at+.05} fill={GOLD_TEXT}/></div></div>}
  </>;
};
const TypeScene:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=> <>
  {!scene.overlay&&<Heading scene={scene} t={t}/>}
  <div data-layout="type" style={{position:"absolute",left:64,top:scene.overlay?1050:650,width:820}}>
    {scene.items.map((item,i)=>{
      const at=itemAt(scene,i);if(t<at)return null;
      const last=i===scene.items.length-1,next=scene.items[i+1],dim=next?enter(t,itemAt(scene,i+1),DUR.focus,EASE.move):0,size=T.display(item.text.length);
      const mark=enter(t,at+.28,.55,EASE.move);
      return <div key={i} style={{position:"relative",marginBottom:20,transformOrigin:"0 50%",transform:`scale(${mix(1,.86,dim)})`,opacity:mix(1,.5,dim),height:size*1.24*mix(1,.86,dim)}}>
        <div style={{position:"relative",display:"inline-block",fontSize:size,lineHeight:1.2,letterSpacing:-2,filter:"drop-shadow(0 12px 26px rgba(0,0,0,.5))"}}>
          {last&&<div style={{position:"absolute",left:-10,right:-10,bottom:"8%",height:"34%",borderRadius:10,background:"linear-gradient(90deg,rgba(232,194,122,.34),rgba(232,194,122,.12))",transformOrigin:"0 50%",transform:`scaleX(${mark})`}}/>}
          <div style={{position:"relative"}}><Reveal text={item.text} t={t} at={at} fill={last?GOLD_TEXT:INK_TEXT}/></div>
          {last&&<Glint t={t} at={at+.45} radius={10}/>}
        </div>
      </div>;
    })}
  </div>
</>;
const Stickers:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=> <>
  {!scene.overlay&&<Heading scene={scene} t={t}/>}
  <div data-layout="stickers" style={{position:"absolute",left:64,top:scene.overlay?1060:660,width:820}}>
    {scene.items.map((item,i)=>{
      const at=itemAt(scene,i);if(t<at)return null;
      const p=enter(t,at,.6,EASE.back),o=enter(t,at,.24),paper=i%2===0,tilt=(i%2?1.6:-1.6),size=item.text.length>5?60:72;
      return <div key={i} style={{display:"block",marginLeft:i*72,marginBottom:22,width:"fit-content",opacity:o,transform:`translate3d(${(1-p)*(i%2?40:-40)}px,${(1-p)*30}px,0) rotate(${mix(tilt*4,tilt,p)}deg) scale(${mix(.72,1,p)})`,transformOrigin:i%2?"0 100%":"100% 100%"}}>
        <div style={{position:"relative",padding:"22px 38px 26px",borderRadius:R.chip+4,...(paper?SURFACE.paper:SURFACE.gold),fontSize:size,lineHeight:1.12,letterSpacing:-1}}>
          <div style={{position:"absolute",left:18,top:-10,width:64,height:20,borderRadius:4,background:paper?"rgba(232,194,122,.55)":"rgba(246,242,234,.28)",transform:"rotate(-4deg)"}}/>
          {paper?<span style={{color:C.paperInk}}>{item.text}</span>:<Reveal text={item.text} t={t} at={at+.04} fill={GOLD_TEXT}/>}
        </div>
      </div>;
    })}
  </div>
</>;
const Compare:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=>{
  const [a,b]=scene.items,aAt=itemAt(scene,0),bAt=b?itemAt(scene,1):Infinity;
  const pa=enter(t,aAt,.6,EASE.back),pb=enter(t,bAt,.62,EASE.back),strike=enter(t,bAt+.18,.42,EASE.move),arrow=enter(t,bAt-.06,.36,EASE.move),dim=enter(t,bAt,DUR.focus,EASE.move);
  return <><Heading scene={scene} t={t}/>
    {a&&t>=aAt&&<div data-layout="compare" style={{position:"absolute",left:64,top:650,width:820,height:220,boxSizing:"border-box",padding:"26px 36px",borderRadius:R.card,...SURFACE.glass,opacity:enter(t,aAt,.3)*mix(1,.62,dim),transform:`translate3d(${(1-pa)*-60}px,0,0) scale(${mix(1,.96,dim)})`,transformOrigin:"0 50%"}}>
      <div><Chip>{a.label||"以前"}</Chip></div>
      <div style={{position:"relative",display:"inline-block",marginTop:14,fontSize:76,lineHeight:1.1,letterSpacing:-1}}><Reveal text={a.text} t={t} at={aAt+.08}/>
        <div style={{position:"absolute",left:-6,right:-6,top:"54%",height:6,borderRadius:6,background:C.wine,transformOrigin:"0 50%",transform:`scaleX(${strike})`,boxShadow:"0 0 12px rgba(217,120,140,.5)"}}/></div>
    </div>}
    {b&&<svg width={60} height={70} style={{position:"absolute",left:110,top:884,overflow:"visible",opacity:arrow}}><path d="M30 0 V56 M14 42 L30 58 L46 42" fill="none" stroke={C.gold} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1-arrow}/></svg>}
    {b&&t>=bAt&&<div data-layout="compare" style={{position:"absolute",left:64,top:968,width:820,height:270,boxSizing:"border-box",padding:"28px 36px",borderRadius:R.card,...SURFACE.gold,opacity:enter(t,bAt,.28),transform:`translate3d(0,${(1-pb)*70}px,0) scale(${mix(.92,1,pb)})`,transformOrigin:"50% 0"}}>
      <div><Chip tone="gold">{b.label||"现在"}</Chip></div>
      <div style={{marginTop:16,fontSize:96,lineHeight:1.1,letterSpacing:-2}}><Reveal text={b.text} t={t} at={bAt+.1} fill={GOLD_TEXT}/></div>
      <Glint t={t} at={bAt+.5}/>
    </div>}
  </>;
};
const BandMedia:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=>{
  const local=Math.max(0,t-scene.from)+(scene.videoStart||0);
  if(!scene.video)return <Photo image={scene.image!} crop={scene.crop} scale={1.12-enter(t,contentStart(scene),scene.to-scene.from,EASE.move)*.08}/>;
  const still=frameSource(scene.video,local);
  return still?<Img src={still} style={{width:"100%",height:"100%",objectFit:"cover"}}/>:<Sequence from={Math.round(scene.from*plan.meta.fps)} premountFor={plan.meta.fps} style={{width:"100%",height:"100%"}}><Html5Video muted pauseWhenBuffering src={mediaFile(scene.video)} trimBefore={Math.round((scene.videoStart||0)*plan.meta.fps)} style={{width:"100%",height:"100%",objectFit:"cover"}}/></Sequence>;
};
const Broll:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=>{
  const at=contentStart(scene),wipe=enter(t,at,.75,EASE.move),plate=enter(t,at+.5,.6);
  return <><Heading scene={scene} t={t}/>
    <div style={{position:"absolute",left:82,top:618,width:816,height:460,borderRadius:R.card+2,border:"1.5px solid rgba(232,194,122,.38)",background:"rgba(255,255,255,.03)",opacity:plate,transform:`translate3d(${(1-plate)*-18}px,${(1-plate)*-18}px,0)`}}/>
    <div data-layout="broll" style={{position:"absolute",left:64,top:600,width:816,height:460,borderRadius:R.card,overflow:"hidden",boxShadow:SURFACE.glass.boxShadow,clipPath:`inset(0 ${(1-wipe)*100}% 0 0 round ${R.card}px)`}}>
      <div style={{position:"absolute",inset:0,transform:`scale(${mix(1.08,1,wipe)})`}}><BandMedia scene={scene} t={t}/></div>
      <div style={{position:"absolute",inset:0,borderRadius:R.card,boxShadow:"inset 0 0 0 1.5px rgba(255,255,255,.18),inset 0 -80px 90px -40px rgba(6,10,18,.6)"}}/>
      <Glint t={t} at={at+.55}/>
    </div>
    {scene.items.map((item,i)=>{const a=itemAt(scene,i);return t>=a&&<div key={i} data-layout="broll-caption" style={{position:"absolute",left:64,top:1108,display:"flex",alignItems:"center",gap:20}}>
      <div style={{width:14,height:14,borderRadius:7,background:C.gold,boxShadow:`0 0 0 ${8*enter(t,a,.6)}px rgba(232,194,122,${.25*(1-enter(t,a+.3,.6))}),0 0 16px rgba(232,194,122,.7)`,opacity:enter(t,a,.2)}}/>
      <div style={{fontSize:72,letterSpacing:-1}}><Reveal text={item.text} t={t} at={a+.04} fill={GOLD_TEXT}/></div></div>;})}
  </>;
};
const Focus:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=> <>
  <Heading scene={scene} t={t}/>
  <div data-layout="focus-card" style={{position:"absolute",left:64,top:1100,width:820}}>{scene.items.map((item,i)=>({item,at:itemAt(scene,i)})).filter(x=>t>=x.at).slice(-1).map(({item,at})=>{
    const zoom=enter(t,at,.7,EASE.out),corners=enter(t,at+.1,.55,EASE.back),size=item.text.length>5?76:92;
    return <div key={at} style={{position:"relative",display:"inline-block",padding:"22px 40px 28px",borderRadius:R.chip+4,background:"rgba(10,16,26,.5)",backdropFilter:"blur(14px)",boxShadow:"0 24px 50px -18px rgba(0,0,0,.7)",opacity:enter(t,at,.24)}}>
      {[[0,0],[1,0],[0,1],[1,1]].map(([x,y],k)=><div key={k} style={{position:"absolute",[x?"right":"left"]:mix(30,-8,corners),[y?"bottom":"top"]:mix(30,-8,corners),width:30,height:30,[`border${y?"Bottom":"Top"}`]:`4px solid ${C.gold}`,[`border${x?"Right":"Left"}`]:`4px solid ${C.gold}`,borderRadius:4,opacity:corners} as React.CSSProperties}/>)}
      <div style={{fontSize:size,lineHeight:1.1,letterSpacing:-2,transform:`scale(${mix(1.22,1,zoom)})`,transformOrigin:"0 60%",filter:zoom<.999?`blur(${(1-zoom)*10}px)`:undefined}}><span style={gradientText(GOLD_TEXT)}>{item.text}</span></div>
      <Glint t={t} at={at+.5} radius={R.chip+4}/>
    </div>;})}</div>
</>;
const SceneBackdrop:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=>{
  const o=enter(t,scene.from-.22,.6,EASE.move)*interpolate(t,[scene.to,scene.to+.4],[1,0],{...CLAMP,easing:EASE.move});
  return <AbsoluteFill style={{opacity:o}}>
    <AbsoluteFill style={scene.kind==="band"?{filter:"blur(38px) brightness(.4) saturate(.8)",transform:"scale(1.2)"}:{overflow:"hidden"}}><Photo image={scene.image!} crop={scene.crop} scale={1.1-enter(t,scene.from,scene.to-scene.from+.4,EASE.move)*.06}/></AbsoluteFill>
    <AbsoluteFill style={{background:scene.kind==="band"?"linear-gradient(180deg,rgba(10,18,30,.55),rgba(10,18,30,.2) 45%,rgba(6,10,17,.92))":"linear-gradient(180deg,rgba(7,12,21,.82) 0%,rgba(7,12,21,.18) 34%,rgba(7,12,21,.12) 50%,rgba(7,12,21,.78) 74%,rgba(7,12,21,.94) 100%)"}}/>
  </AbsoluteFill>;
};
const SceneContent:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=>{
  const end=contentEnd(scene),out=interpolate(t,[end-DUR.exit,end],[0,1],{...CLAMP,easing:EASE.exit});
  return <AbsoluteFill data-layout="scene-group" style={{transform:`${scene.placement?`translate(${scene.placement.x}px,${scene.placement.y}px) scale(${scene.placement.scale}) `:""}translate3d(0,${-out*22}px,0)`,transformOrigin:"0 0",opacity:enter(t,contentStart(scene)-.04,.24)*(1-out),filter:out>.001?`blur(${out*6}px)`:undefined}}>
    {scene.kind==="cards"?<ImageCards scene={scene} t={t}/>:scene.kind==="sticker"?<Stickers scene={scene} t={t}/>:scene.kind==="band"?<Broll scene={scene} t={t}/>:scene.kind==="compare"?<Compare scene={scene} t={t}/>:scene.kind==="focus"?<Focus scene={scene} t={t}/>:<TypeScene scene={scene} t={t}/>}
  </AbsoluteFill>;
};
const SourceLayer:React.FC<{t:number;style:React.CSSProperties;show:boolean}>=({t,style,show})=>{
  const still=frameSource("source",t);
  return still?(show?<Img src={still} style={style}/>:null):<Html5Video muted pauseWhenBuffering acceptableTimeShiftInSeconds={.25} src={SOURCE} style={style}/>;
};
// 底板：人物缩小后，原片同源大模糊做环境层，叠墨蓝渐变与金/冰蓝柔光，不再是一块死黑。
const Backdrop:React.FC<{t:number;amount:number}>=({t,amount})=> <AbsoluteFill style={{background:C.bg}}>
  {plan.background?<Img src={mediaFile(plan.background)} style={{width:"100%",height:"100%",objectFit:"cover",filter:"blur(24px) brightness(.5) saturate(.75)",transform:"scale(1.1)"}}/>:
    <AbsoluteFill style={{opacity:amount,filter:"blur(64px) brightness(.66) saturate(.85)",transform:"scale(1.32)"}}><SourceLayer t={t} show={amount>.001} style={{width:"100%",height:"100%",objectFit:"cover"}}/></AbsoluteFill>}
  <AbsoluteFill style={{background:"radial-gradient(900px 700px at 12% 8%,rgba(232,194,122,.13),transparent 62%),radial-gradient(1000px 900px at 95% 82%,rgba(120,168,226,.16),transparent 60%),linear-gradient(180deg,rgba(14,24,40,.58) 0%,rgba(10,18,30,.5) 50%,rgba(7,12,20,.86) 100%)"}}/>
  <AbsoluteFill style={{boxShadow:"inset 0 0 240px rgba(0,0,0,.45)"}}/>
</AbsoluteFill>;
const Presenter:React.FC<{t:number}>=({t})=>{
  const state=samplePresenter(presenterChanges,t);
  const [left,top,width,height,radius]=state.box;
  const ring=interpolate(width,[230,1080],[1,0],CLAMP);
  const scale=Math.max(width/1080,height/1920);
  const videoX=(width-1080*scale)*.5,videoY=(height-1920*scale)*.42;
  const layout=width<500&&height<700?"presenter":"presenter-transition";
  const videoStyle:React.CSSProperties={position:"absolute",left:0,top:0,width:1080,height:1920,transformOrigin:"0 0",transform:`translate3d(${videoX}px,${videoY}px,0) scale(${scale})`,willChange:"transform",backfaceVisibility:"hidden"};
  return <div data-layout={layout} data-window-state={state.kind} style={{position:"absolute",left:0,top:0,width,height,transform:`translate3d(${left}px,${top}px,0)`,opacity:state.opacity,borderRadius:radius,boxShadow:`0 ${26*ring}px ${54*ring}px rgba(0,0,0,${.5*ring}),0 0 ${30*ring}px rgba(156,196,240,.32),0 0 ${56*ring}px rgba(232,194,122,.22)`,willChange:"transform,opacity"}}>
    <div style={{position:"absolute",inset:-4*ring,borderRadius:radius+4,opacity:ring,background:`conic-gradient(from ${125+t*18}deg,${C.gold},#FFF4D6 14%,${C.ice} 31%,#3F5F86 48%,${C.gold} 66%,#FFF8E5 80%,${C.ice})`}}/>
    <div style={{position:"absolute",inset:-12*ring,borderRadius:radius+12,opacity:ring*.5,border:"1.5px solid rgba(232,194,122,.6)"}}/>
    <div style={{position:"absolute",inset:0,borderRadius:radius,overflow:"hidden",background:C.bg}}><SourceLayer t={t} show={state.opacity>.001} style={videoStyle}/>
      <div style={{position:"absolute",inset:0,borderRadius:radius,boxShadow:`inset 0 1px 0 rgba(255,255,255,${.25*ring})`}}/></div>
  </div>;
};
// 字幕：单行、去标点（以空格代替）、整句一次出现，每句一个金色重点词。
const clean=(s:string)=>s.replace(/[\p{P}\p{S}]+/gu," ").replace(/\s+/g," ").trim();
const captions=plan.captions.flatMap(c=>{
  const text=clean(c.text),parts=text.match(/.{1,13}/gu)||[];let cursor=c.start;
  return parts.map((part,i)=>{const start=cursor,end=i===parts.length-1?c.end:cursor+(c.end-c.start)*part.length/text.length;cursor=end;return {text:part.trim(),start,end,key:c.key&&part.includes(c.key)?c.key:undefined};});
});
const Caption:React.FC<{t:number;opacity:number}>=({t,opacity})=>{
  const cue=captions.find(c=>t>=c.start&&t<c.end);if(!cue)return null;
  const p=enter(t,cue.start,.16),k=cue.key?cue.text.indexOf(cue.key):-1;
  return <div data-layout="subtitle" style={{position:"absolute",left:plan.meta.subtitle?.x??180,top:plan.meta.subtitle?.y??1410,width:plan.meta.subtitle?.width??720,display:"flex",justifyContent:"center",opacity:p*opacity,transform:`translateY(${(1-p)*8}px)`}}>
    <div style={{fontSize:T.caption,lineHeight:1.3,whiteSpace:"nowrap",padding:"12px 30px 14px",borderRadius:R.chip,background:"rgba(8,13,22,.56)",backdropFilter:"blur(10px)",border:"1px solid rgba(255,255,255,.08)",boxShadow:"0 14px 30px -10px rgba(0,0,0,.6)",fontFamily:plan.meta.font?'"Puhui",sans-serif':UI_FONT,fontWeight:800,color:C.ink,textShadow:"0 2px 6px rgba(0,0,0,.55)"}}>
      {k<0?cue.text:<>{cue.text.slice(0,k)}<span style={{color:C.gold}}>{cue.key}</span>{cue.text.slice(k+cue.key!.length)}</>}
    </div>
  </div>;
};
const Video:React.FC=()=>{
  useLocalFont(mediaFile(plan.meta.font||"fonts/AlibabaPuHuiTi-Black.woff2"));
  const frame=useCurrentFrame(),{fps}=useVideoConfig(),t=frame/fps;
  const state=samplePresenter(presenterChanges,t);
  const morph=state.active?.morph?state.active:undefined;
  const p=morph?(t-morph.start)/(morph.end-morph.start):0;
  const captionOpacity=morph?Math.max(interpolate(p,[0,.16],[1,0],CLAMP),interpolate(p,[.82,1],[0,1],CLAMP)):1;
  const ambient=Math.max(interpolate(state.box[2],[230,1080],[1,0],CLAMP),1-state.opacity);
  const visibleScenes=scenes.filter(scene=>t>=scene.from-1&&t<scene.to);
  return <AbsoluteFill data-review-canvas style={{background:C.bg,fontFamily:'"Puhui","PingFang SC",sans-serif',fontWeight:900,color:C.ink}}>
    <Backdrop t={t} amount={ambient}/>
    {scenes.filter(scene=>(scene.kind==="band"||scene.kind==="focus")&&t>=scene.from-1&&t<scene.to+.4).map(scene=><SceneBackdrop key={scene.from} scene={scene} t={t}/>)}
    {!getRemotionEnvironment().isRendering&&<Audio src={SOURCE}/>}
    {visibleScenes.filter(scene=>!scene.overlay).map(scene=><SceneContent key={scene.from} scene={scene} t={t}/>)}
    <Presenter t={t}/>
    {visibleScenes.filter(scene=>scene.overlay).map(scene=><SceneContent key={scene.from} scene={scene} t={t}/>)}
    <Caption t={t} opacity={captionOpacity}/>
    {!getRemotionEnvironment().isRendering&&plan.music&&<Audio src={mediaFile(plan.music.file)} volume={plan.music.volume*.45}/>}
    {!getRemotionEnvironment().isRendering&&plan.sfx?.map((effect,i)=><Sequence key={i} from={Math.round(effect.at*fps)} durationInFrames={fps} layout="none"><Audio src={mediaFile(effect.file)} volume={effect.volume}/></Sequence>)}
  </AbsoluteFill>;
};
const SafeVideo:React.FC=()=> <AbsoluteFill><Video/>
  <div style={{position:"absolute",inset:"0 0 auto",height:180,background:"#ed756433"}}/>
  <div style={{position:"absolute",left:900,top:520,width:180,height:1080,background:"#ed756444"}}/>
  <div style={{position:"absolute",left:0,top:1550,width:1080,height:370,background:"#ed756444"}}/>
  <div style={{position:"absolute",left:64,top:190,width:836,height:1320,border:"2px dashed #8ee0b4"}}/>
  {plan.meta.faceBox&&<div style={{position:"absolute",left:plan.meta.faceBox[0],top:plan.meta.faceBox[1],width:plan.meta.faceBox[2],height:plan.meta.faceBox[3],border:"2px dashed #f2c14e"}}/>}
</AbsoluteFill>;

return {Video,SafeVideo};
}
