import React from "react";
import {AbsoluteFill, Audio, Img, Html5Video, Sequence, cancelRender, continueRender, delayRender, getInputProps, getRemotionEnvironment, interpolate, interpolateColors, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import {buildPresenterTimeline,fullWindow,samplePresenter,WindowState} from "./presenterTimeline";
import {C,CLAMP,DUR,EASE,GOLD_TEXT,GRAIN,INK_TEXT,R,SMOOTH,SURFACE,T,TEXTURE_BG,UI_FONT,enter,mix} from "./design";
import {Layout,layoutFor,sceneBoxes} from "./layout";
import {iconFor,mgFor,numberOf,ordinalOf} from "./semantics";
import {Ambient,Badge,CornerTicks,CountText,Foreground,Icon,Progress,Ring,StrokeFrame,Watermark} from "./ornaments";
import {ArrowGuide,Balance,CircleMark,Dial,FloorSection,MapPin,Mark,MiniBars,MiniLine,PriceTag,Steps} from "./mg";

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
type Item={text:string;at:number;label?:string;assetId?:string;image?:string;video?:string;videoStart?:number;crop?:string;sourceText:string};
export type EditorialScene={from:number;to:number;kind:"type"|"cards"|"sticker"|"band"|"compare"|"focus";title?:string;accent?:string;sourceText:string;pip:"circle"|"rect"|"hidden";overlay?:boolean;assetId?:string;image?:string;video?:string;videoStart?:number;crop?:string;items:Item[];summary?:Item;placement?:Placement;presenter?:{x:number;y:number}};
export type EditorialPlan={meta:{title?:string;fps:number;duration:number;font?:string;aspect?:"9:16"|"16:9";backdrop?:"auto"|"scene"|"texture"|"blur"|"gradient"|"image";subtitle?:{x:number;y:number;width:number};faceBox?:number[]};background?:string;scenes:EditorialScene[];captions:{start:number;end:number;text:string;key?:string}[];music?:{file:string;volume:number};sfx?:{at:number;file:string;volume:number}[]};
export {layoutFor,sceneBoxes};
export function createEditorialRenderer(plan:EditorialPlan, sourceUrl="http://127.0.0.1:4342/source.mp4", assetBase?:string){
const L:Layout=layoutFor(plan.meta.aspect),W=L.W,H=L.H,fs=(n:number)=>Math.round(n*L.fontScale),CANVAS:[number,number]=[W,H];
const mediaFile=(file:string)=>assetBase?`${assetBase}/${file.split("/").map(encodeURIComponent).join("/")}`:staticFile(file);
const SOURCE=sourceUrl;
const scenes=plan.scenes;
const overlaps=(a:readonly number[],b:readonly number[],gap=24)=>a[0]<b[0]+b[2]+gap&&a[0]+a[2]+gap>b[0]&&a[1]<b[1]+b[3]+gap&&a[1]+a[3]+gap>b[1];
const dock=L.dock;

// 人物窗与画面元素共用占用矩形；无空位时隐藏人物。
function safePip(scene:EditorialScene){
  if(scene.pip==="hidden"||scene.overlay)return "hidden";
  const [dx,dy,w,h]=dock[scene.pip],x=scene.presenter?.x??dx,y=scene.presenter?.y??dy,box=[x-12,y-12,w+24,h+24];
  return sceneBoxes(L,scene).some(content=>overlaps(content,box))||L.platform.some(zone=>overlaps(zone,box,0))?"hidden":scene.pip;
}
const boundaries=[...new Set(scenes.flatMap(scene=>[scene.from,scene.to]))].sort((a,b)=>a-b);
const presenterChanges=buildPresenterTimeline(boundaries.map(at=>{
  const scene=scenes.find(scene=>at+.0001>=scene.from&&at+.0001<scene.to);
  if(!scene||scene.overlay)return {at,target:fullWindow(W,H)};
  const shape=safePip(scene);
  const target:WindowState=shape==="hidden"?{kind:"hidden",box:[0,0,W,H,0],opacity:0}:{kind:shape,box:[scene.presenter?.x??dock[shape][0],scene.presenter?.y??dock[shape][1],...dock[shape].slice(2)] as WindowState["box"],opacity:1};
  return {at,target};
}),CANVAS);
const morphAt=(time:number)=>presenterChanges.find(change=>Math.abs(change.at-time)<.001&&change.morph);

// 转场规划：相邻且人物窗不缩放的两个镜头做「接力」，同一期只用推移/纵深两种，相邻交替不重复；
// 交接帧在两镜分界点（中点），统一 SMOOTH 缓动。人物窗放大前内容「穿越」淡出，人物窗缩小后内容再升起。
type Relay={style:"push"|"depth";at:number};
const relayIn=new Map<EditorialScene,Relay>(),relayOut=new Map<EditorialScene,Relay>();
{let last:"push"|"depth"="depth";
 for(let i=1;i<scenes.length;i++){const a=scenes[i-1],b=scenes[i];
  if(Math.abs(a.to-b.from)<.05&&!a.overlay&&!b.overlay&&!morphAt(b.from)){last=last==="push"?"depth":"push";const r={style:last,at:b.from};relayOut.set(a,r);relayIn.set(b,r);}}}
const HALF=DUR.handoff/2;
const contentStart=(scene:EditorialScene)=>{
  if(relayIn.has(scene))return scene.from-.1;
  const change=morphAt(scene.from);
  // 人物窗缩小让位：内容在缩放中点开始升起，被让出的空间正好接住内容。
  if(change&&!scene.overlay&&change.to.kind!=="full")return (change.start+change.end)/2;
  return change?change.end-.12:scene.from;
};
// 退场在人物窗开始变化之前完成。
const contentEnd=(scene:EditorialScene)=>{
  if(relayOut.has(scene))return scene.to+HALF;
  const change=morphAt(scene.to);
  // 人物窗放大：内容在窗后向前穿越淡出，窗口扩张盖过内容，交接在缩放中点。
  if(change&&!scene.overlay&&change.to.kind==="full")return (change.start+change.end)/2;
  return change?Math.min(scene.to,change.start+.06):scene.to;
};
const itemAt=(scene:EditorialScene,i:number)=>Math.max(scene.items[i].at,contentStart(scene)+.12+i*.12);
function frameSource(asset:string,time:number){
  if(!getRemotionEnvironment().isRendering)return null;
  const base=getInputProps<{sourceFrameBase?:string}>().sourceFrameBase;
  return base?`${base}?asset=${encodeURIComponent(asset)}&frame=${Math.max(0,Math.round(time*plan.meta.fps))}`:null;
}
const gradientText=(fill:string):React.CSSProperties=>({backgroundImage:fill,WebkitBackgroundClip:"text",backgroundClip:"text",color:"transparent",WebkitTextFillColor:"transparent"});

const Reveal:React.FC<{text:string;t:number;at:number;fill?:string;style?:React.CSSProperties;rise?:number}>=({text,t,at,fill=INK_TEXT,style,rise=.55})=> <span style={{display:"inline-block",whiteSpace:"nowrap",...style}}>
  {[...text].map((ch,i)=>{const p=enter(t,at+i*DUR.stagger,DUR.enter);return <span key={i} style={{display:"inline-block",...gradientText(fill),opacity:p,transform:`translate3d(0,${(1-p)*rise}em,0)`,filter:p<.999?`blur(${(1-p)*7}px)`:undefined,paddingBottom:".06em"}}>{ch===" "?"\u00a0":ch}</span>;})}
</span>;
// 含数字的文字：整体揭示 + 数字计数；否则逐字揭示。
const Words:React.FC<{text:string;t:number;at:number;fill?:string}>=({text,t,at,fill=INK_TEXT})=>numberOf(text)&&!(numberOf(text) as {chinese?:boolean}).chinese?<span style={{display:"inline-block",whiteSpace:"nowrap",opacity:enter(t,at,.3),transform:`translateY(${(1-enter(t,at))*.4}em)`}}><CountText text={text} t={t} at={at} fill={fill}/></span>:<Reveal text={text} t={t} at={at} fill={fill}/>;
const Glint:React.FC<{t:number;at:number;radius?:number}>=({t,at,radius=R.card})=>{
  const p=interpolate(t,[at,at+DUR.glint],[0,1],{...CLAMP,easing:EASE.move});
  if(p<=0||p>=1)return null;
  return <div style={{position:"absolute",inset:0,borderRadius:radius,overflow:"hidden",pointerEvents:"none",mixBlendMode:"screen"}}><div style={{position:"absolute",top:-40,bottom:-40,width:"46%",left:`${mix(-60,130,p)}%`,transform:"skewX(-18deg)",background:"linear-gradient(90deg,transparent,rgba(255,244,214,.34) 50%,transparent)"}}/></div>;
};
const Photo:React.FC<{image:string;crop?:string;scale?:number;dy?:number;style?:React.CSSProperties}>=({image,crop,scale=1,dy=0,style})=> <Img src={mediaFile(image)} style={{width:"100%",height:"100%",objectFit:"cover",objectPosition:crop||"50% 50%",transform:`translate3d(0,${dy}px,0) scale(${scale})`,...style}}/>;
// 实景媒体：有视频用视频（渲染时逐帧取画面），否则用图片；视频从镜头开始播放。
const Media:React.FC<{image?:string;video?:string;from:number;videoStart?:number;t:number;crop?:string;scale?:number;dy?:number}>=({image,video,from,videoStart=0,t,crop,scale=1,dy=0})=>{
  if(!video)return <Photo image={image!} crop={crop} scale={scale} dy={dy}/>;
  const st:React.CSSProperties={width:"100%",height:"100%",objectFit:"cover",objectPosition:crop||"50% 50%",transform:`translate3d(0,${dy}px,0) scale(${scale})`};
  const still=frameSource(video,Math.max(0,t-from)+videoStart);
  return still?<Img src={still} style={st}/>:<Sequence from={Math.round(from*plan.meta.fps)} premountFor={plan.meta.fps} style={{width:"100%",height:"100%",overflow:"hidden"}}><Html5Video muted pauseWhenBuffering src={mediaFile(video)} trimBefore={Math.round(videoStart*plan.meta.fps)} style={st}/></Sequence>;
};
const Chip:React.FC<{children:React.ReactNode;tone?:"gold"|"dim";style?:React.CSSProperties}>=({children,tone="dim",style})=> <div style={{display:"inline-flex",alignItems:"center",gap:10,padding:"7px 16px 8px",borderRadius:R.pill,fontFamily:UI_FONT,fontWeight:700,fontSize:fs(T.label),letterSpacing:2,color:tone==="gold"?C.gold:C.inkDim,background:tone==="gold"?"rgba(232,194,122,.12)":"rgba(255,255,255,.06)",border:`1px solid ${tone==="gold"?"rgba(232,194,122,.42)":"rgba(255,255,255,.14)"}`,...style}}>{children}</div>;
const IconDisc:React.FC<{name:ReturnType<typeof iconFor>;t:number;at:number;size?:number;style?:React.CSSProperties}>=({name,t,at,size=64,style})=>name?<div style={{width:size,height:size,borderRadius:size/2,display:"grid",placeItems:"center",background:"rgba(18,15,12,.55)",border:"1.5px solid rgba(232,194,122,.45)",boxShadow:"0 10px 24px rgba(0,0,0,.4)",opacity:enter(t,at,.3),transform:`scale(${mix(.6,1,enter(t,at,.55,EASE.back))})`,flexShrink:0,...style}}><Icon name={name} t={t} at={at+.05} size={size*.56}/></div>:null;

// 标题：相邻接力时金色短条常驻不动，旧标题向上滚出、新标题从下滚入，交接在分界点。
const Heading:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=>{
  if(!scene.title&&!scene.accent)return null;
  const rin=relayIn.get(scene),rout=relayOut.get(scene),at=contentStart(scene);
  const bar=rin?1:enter(t,at,.5);
  const inP=rin?SMOOTH((t-(rin.at-HALF))/DUR.handoff):1,outP=rout?SMOOTH((t-(rout.at-HALF))/DUR.handoff):0;
  const barVisible=!(rout&&t>=rout.at);
  const size=fs(T.title(scene.title?.length||0));
  return <div data-layout="heading" style={{position:"absolute",left:L.heading.x,top:L.heading.y,width:L.heading.w}}>
    <div style={{width:56*bar,height:6,borderRadius:6,background:`linear-gradient(90deg,${C.gold},${C.goldHi})`,boxShadow:"0 0 14px rgba(232,194,122,.45)",marginBottom:22,opacity:barVisible?bar:0}}/>
    <div style={{overflow:"hidden",paddingBottom:8,marginBottom:-8}}>
      <div style={{transform:`translateY(${(1-inP)*110-outP*110}%)`,opacity:Math.min(inP,1-outP)}}>
        {scene.title&&<div style={{fontSize:size,fontWeight:900,lineHeight:1.12,letterSpacing:-1,filter:"drop-shadow(0 10px 22px rgba(0,0,0,.45))"}}>{rin?<span style={gradientText(INK_TEXT)}>{scene.title}</span>:<Reveal text={scene.title} t={t} at={at+.06}/>}</div>}
        {scene.accent&&<div style={{fontSize:fs(52),lineHeight:1.2,marginTop:12}}><Reveal text={scene.accent} t={t} at={at+.2} fill={GOLD_TEXT}/></div>}
      </div>
    </div>
  </div>;
};
const ImageCards:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=>{
  const n=scene.items.length,{x,y,w:cw,gap}=L.cards,h=scene.summary?L.cards.h:L.cards.hFull,w=(cw-gap*(n-1))/n,mg=mgFor(scene);
  return <>
    {mg.steps&&<div style={{position:"absolute",left:x,top:y-40}}><Steps t={t} w={cw} xs={scene.items.map((_,i)=>i*(w+gap)+w/2)} ats={scene.items.map((_,i)=>itemAt(scene,i))}/></div>}
    <div style={{position:"absolute",left:x,top:y,width:cw,height:h,perspective:1600}}>
      {scene.items.map((item,i)=>{
        const at=itemAt(scene,i);if(t<at)return null;
        const p=enter(t,at,.62,EASE.back),o=enter(t,at,.32),next=scene.items[i+1],focus=next?1-enter(t,itemAt(scene,i+1),DUR.focus,EASE.move):1;
        const end=contentEnd(scene),ex=relayOut.has(scene)?0:interpolate(t,[end-.44+i*.06,end-.1+i*.06],[0,1],{...CLAMP,easing:EASE.exit});
        const lift=focus*18-ex*46,scale=mix(.965,1.02,focus)*mix(.9,1,p)*(1-ex*.06),icon=iconFor(item.text,item.sourceText);
        return <div key={i} data-layout="photo-card" style={{position:"absolute",left:i*(w+gap),top:0,width:w,height:h,borderRadius:R.card,overflow:"hidden",...SURFACE.glass,border:`2px solid ${interpolateColors(focus,[0,1],["rgba(196,216,246,.16)","rgba(232,194,122,.85)"])}`,boxShadow:`${SURFACE.glass.boxShadow},0 0 ${focus*42}px rgba(232,194,122,${.22*focus})`,opacity:o,transform:`translate3d(0,${(1-p)*90-lift}px,0) rotateX(${(1-p)*16}deg) scale(${scale})`,transformOrigin:"50% 100%"}}>
          <div style={{position:"absolute",inset:-30,filter:`brightness(${mix(.7,1,focus)}) saturate(${mix(.65,1,focus)})`}}><Media image={item.image} video={item.video} videoStart={item.videoStart} from={scene.from} t={t} crop={item.crop} scale={1.1-enter(t,at,5,EASE.move)*.06} dy={(1-p)*-60+focus*-10}/></div>
          <div style={{position:"absolute",inset:0,background:"linear-gradient(180deg,rgba(14,11,8,.28) 0%,rgba(14,11,8,0) 22%,rgba(14,11,8,0) 46%,rgba(14,11,8,.6) 72%,rgba(14,11,8,.94) 100%)"}}/>
          <div style={{position:"absolute",left:20,top:20}}><Badge n={ordinalOf(item.sourceText)||i+1} t={t} at={at+.1} size={fs(52)}/></div>
          {item.video&&<div style={{position:"absolute",right:18,bottom:18,display:"flex",gap:4,alignItems:"flex-end",opacity:.85}}>{[0,1,2].map(k=><div key={k} style={{width:4,height:8+6*Math.abs(Math.sin(t*5+k*1.3)),borderRadius:2,background:C.goldHi}}/>)}</div>}
          {icon&&<IconDisc name={icon} t={t} at={at+.25} size={fs(60)} style={{position:"absolute",right:18,top:16}}/>}
          <div style={{position:"absolute",left:24,right:16,bottom:40,fontSize:fs(T.card(item.text.length)),lineHeight:1.1}}><Words text={item.text} t={t} at={at+.12} fill={focus>.5?GOLD_TEXT:INK_TEXT}/></div>
          <div style={{position:"absolute",left:24,bottom:24,height:4,width:mix(28,72,focus)*enter(t,at+.2,.5),borderRadius:4,background:focus>.5?C.gold:"rgba(255,255,255,.35)"}}/>
        </div>;
      })}
    </div>
    {scene.summary&&t>=scene.summary.at&&<div data-layout="verdict" style={{position:"absolute",left:x,top:L.cards.summaryY,display:"flex",alignItems:"center",gap:18,padding:"12px 28px 14px 22px",borderRadius:R.chip,...SURFACE.glass,opacity:enter(t,scene.summary.at,.3),transform:`translateY(${(1-enter(t,scene.summary.at))*24}px)`}}><div style={{width:5,height:42,borderRadius:4,background:C.gold}}/><div style={{fontSize:fs(46)}}><Words text={scene.summary.text} t={t} at={scene.summary.at+.05} fill={GOLD_TEXT}/></div></div>}
  </>;
};
const TypeSide:React.FC<{scene:EditorialScene;t:number;box:number[];image?:string;video?:string}>=({scene,t,box:[x,y,w,h],image,video})=>{
  const at=contentStart(scene)+.25,p=enter(t,at,.8,EASE.move),mg=mgFor(scene),num=scene.items.map(i=>numberOf(i.text)).find(Boolean),icon=iconFor(scene.title,scene.sourceText);
  return <div data-layout="type-side" style={{position:"absolute",left:x,top:y,width:w,height:h}}>
    <div style={{position:"absolute",left:16,top:16,width:w,height:h,borderRadius:R.card+2,border:"1.5px solid rgba(232,194,122,.3)",opacity:p,transform:`translate3d(${(1-p)*-14}px,${(1-p)*-14}px,0)`}}/>
    <div style={{position:"absolute",inset:0,borderRadius:R.card,overflow:"hidden",boxShadow:SURFACE.glass.boxShadow,clipPath:`inset(0 0 ${(1-p)*100}% 0 round ${R.card}px)`}}>
      <div style={{position:"absolute",inset:-24,transform:`scale(${mix(1.12,1.02,enter(t,at,scene.to-scene.from,EASE.move))})`,filter:"saturate(.85) sepia(.12)"}}><Media image={image} video={video} videoStart={scene.videoStart} from={scene.from} t={t} crop={scene.crop}/></div>
      <div style={{position:"absolute",inset:0,background:"linear-gradient(180deg,rgba(14,11,8,0) 40%,rgba(14,11,8,.75) 100%)"}}/>
      <CornerTicks t={t} at={at+.4} w={w} h={h}/>
    </div>
    <StrokeFrame t={t} at={at+.3} w={w} h={h} r={R.card}/>
    <div style={{position:"absolute",right:24,bottom:22,display:"flex",alignItems:"flex-end",gap:18}}>
      {mg.price&&<PriceTag t={t} at={at+.6} size={fs(86)}>{num?.ratio?<Ring ratio={num.ratio} t={t} at={at+.7} size={fs(54)}/>:null}</PriceTag>}
      {mg.bars&&<MiniBars t={t} at={at+.6} w={fs(150)} h={fs(90)}/>}
      {!mg.price&&!mg.bars&&<MiniBars t={t} at={at+.6} w={fs(130)} h={fs(70)} n={scene.items.length+2}/>}
      {icon&&<IconDisc name={icon} t={t} at={at+.5} size={fs(70)}/>}
    </div>
  </div>;
};
const TypeScene:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=>{
  const [bx,by,bw,bh]=scene.overlay?L.overlayBox:L.type;
  const sizes=scene.items.map(item=>Math.round(fs(T.display(item.text.length))*(scene.overlay?1:L.typeScale)));
  const blockH=sizes.reduce((s,v)=>s+v*1.24+20,0),land=L.aspect==="16:9";
  // 配图区：竖屏文字靠上、下方补实景条；横屏文字在左、右侧补实景框。素材取本镜 image/video，没有则用全片铺底实景。
  const sideImg=scene.image||plan.background,sideVid=scene.video,[sx,sy,sw,sh]=L.typeSide;
  const stripTop=land?sy:Math.max(sy,by+40+blockH+30),stripH=land?sh:by+bh-stripTop,side=!scene.overlay&&!!(sideImg||sideVid)&&stripH>=200;
  const top=scene.overlay?by:side&&!land?by+40:by+Math.max(0,(bh-blockH)*.42);
  return <>{side&&<TypeSide scene={scene} t={t} box={[sx,stripTop,sw,stripH]} image={sideImg} video={sideVid}/>}<div data-layout="type" style={{position:"absolute",left:bx,top,width:side&&land?L.typeTextW:bw}}>
    {scene.items.map((item,i)=>{
      const at=itemAt(scene,i);if(t<at)return null;
      const last=i===scene.items.length-1,next=scene.items[i+1],dim=next?enter(t,itemAt(scene,i+1),DUR.focus,EASE.move):0,size=sizes[i];
      const mark=enter(t,at+.28,.55,EASE.move),ord=ordinalOf(item.sourceText),num=numberOf(item.text),icon=last?iconFor(item.text,item.sourceText):undefined;
      return <div key={i} style={{position:"relative",display:"flex",alignItems:"center",gap:22,marginBottom:20,transformOrigin:"0 50%",transform:`scale(${mix(1,.86,dim)})`,opacity:mix(1,.5,dim),height:size*1.24*mix(1,.86,dim)}}>
        {ord&&<Badge n={ord} t={t} at={at-.05} size={fs(64)}/>}
        <div style={{position:"relative",display:"inline-block",fontSize:size,lineHeight:1.2,letterSpacing:-2,filter:"drop-shadow(0 12px 26px rgba(0,0,0,.5))"}}>
          {last&&<div style={{position:"absolute",left:-10,right:-10,bottom:"8%",height:"34%",borderRadius:10,background:"linear-gradient(90deg,rgba(232,194,122,.34),rgba(232,194,122,.12))",transformOrigin:"0 50%",transform:`scaleX(${mark})`}}/>}
          <div style={{position:"relative"}}><Words text={item.text} t={t} at={at} fill={last?GOLD_TEXT:INK_TEXT}/></div>
          {last&&<Glint t={t} at={at+.45} radius={10}/>}
        </div>
        {num?.ratio&&<Ring ratio={num.ratio} t={t} at={at} size={Math.round(size*1.05)}/>}
        {!num?.ratio&&icon&&<IconDisc name={icon} t={t} at={at+.3} size={fs(76)}/>}
      </div>;
    })}
  </div></>;
};
const Stickers:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=>{
  const pos=scene.overlay?L.overlaySticker:L.sticker;
  return <div data-layout="stickers" style={{position:"absolute",left:pos.x,top:pos.y,width:scene.overlay?L.overlayBox[2]:L.type[2]}}>
    {scene.items.map((item,i)=>{
      const at=itemAt(scene,i);if(t<at)return null;
      const p=enter(t,at,.6,EASE.back),o=enter(t,at,.24),paper=i%2===0,tilt=(i%2?1.6:-1.6),size=fs(item.text.length>5?60:72),icon=iconFor(item.text,item.sourceText),mark=mgFor(scene).marks?.[i];
      return <div key={i} style={{display:"block",marginLeft:i*72*L.fontScale,marginBottom:22,width:"fit-content",opacity:o,transform:`translate3d(${(1-p)*(i%2?40:-40)}px,${(1-p)*30}px,0) rotate(${mix(tilt*4,tilt,p)}deg) scale(${mix(.72,1,p)})`,transformOrigin:i%2?"0 100%":"100% 100%"}}>
        <div style={{position:"relative",display:"flex",alignItems:"center",gap:18,padding:"22px 38px 26px",borderRadius:R.chip+4,...(paper?SURFACE.paper:SURFACE.gold),fontSize:size,lineHeight:1.12,letterSpacing:-1}}>
          <div style={{position:"absolute",left:18,top:-10,width:64,height:20,borderRadius:4,background:paper?"rgba(232,194,122,.55)":"rgba(246,242,234,.28)",transform:"rotate(-4deg)"}}/>
          {mark!==undefined?<Mark t={t} at={at+.15} ok={mark} size={Math.round(size*.9)}/>:icon&&<Icon name={icon} t={t} at={at+.15} size={Math.round(size*.8)} color={paper?C.goldDeep:C.gold}/>}
          {paper?<span style={{color:C.paperInk}}>{item.text}</span>:<Words text={item.text} t={t} at={at+.04} fill={GOLD_TEXT}/>}
        </div>
      </div>;
    })}
  </div>;
};
const Compare:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=>{
  const [a,b]=scene.items,aAt=itemAt(scene,0),bAt=b?itemAt(scene,1):Infinity,G=L.compare,row=G.dir==="row";
  const pa=enter(t,aAt,.6,EASE.back),pb=enter(t,bAt,.62,EASE.back),strike=enter(t,bAt+.18,.42,EASE.move),arrow=enter(t,bAt-.06,.36,EASE.move),dim=enter(t,bAt,DUR.focus,EASE.move);
  const ia=a&&iconFor(a.text,a.sourceText),ib=b&&iconFor(b.text,b.sourceText),mg=mgFor(scene);
  return <>
    {a&&t>=aAt&&<div data-layout="compare" style={{position:"absolute",left:G.a[0],top:G.a[1],width:G.a[2],height:G.a[3],boxSizing:"border-box",padding:"26px 36px",borderRadius:R.card,...SURFACE.glass,opacity:enter(t,aAt,.3)*mix(1,.62,dim),transform:`translate3d(${(1-pa)*-60}px,0,0) scale(${mix(1,.96,dim)})`,transformOrigin:row?"100% 50%":"0 50%",display:"flex",flexDirection:"column",justifyContent:row?"center":"flex-start"}}>
      {a.image&&<div style={{position:"absolute",inset:0,borderRadius:R.card,overflow:"hidden",opacity:.32,filter:"grayscale(.7)",WebkitMaskImage:"linear-gradient(90deg,transparent 30%,#000 80%)",maskImage:"linear-gradient(90deg,transparent 30%,#000 80%)"}}><Media image={a.image} video={a.video} from={scene.from} t={t} crop={a.crop}/></div>}
      {mg.line&&<div style={{position:"absolute",right:30,bottom:24,opacity:mix(1,.6,dim)}}><MiniLine t={t} at={aAt+.3} w={fs(row?230:260)} h={fs(row?110:100)} dir={mg.line}/></div>}
      <div style={{position:"relative",display:"flex",alignItems:"center",justifyContent:"space-between"}}><Chip>{a.label||"以前"}</Chip><div style={{display:"flex",gap:12,alignItems:"center"}}>{ia&&<Icon name={ia} t={t} at={aAt+.2} size={fs(54)} color={C.ice}/>}{mg.marks&&<Mark t={t} at={bAt+.2} ok={false} size={fs(56)}/>}</div></div>
      <div style={{position:"relative",display:"inline-block",alignSelf:"flex-start",marginTop:14,fontSize:fs(76),lineHeight:1.1,letterSpacing:-1}}><Words text={a.text} t={t} at={aAt+.08}/>
        <div style={{position:"absolute",left:-6,right:-6,top:"54%",height:6,borderRadius:6,background:C.wine,transformOrigin:"0 50%",transform:`scaleX(${strike})`,boxShadow:"0 0 12px rgba(217,120,140,.5)"}}/></div>
    </div>}
    {mg.balance&&b&&<div style={{position:"absolute",left:row?G.arrow[0]-40:G.a[0]+G.a[2]-fs(190),top:row?G.b[1]+G.b[3]+20:G.a[1]+G.a[3]+(G.b[1]-G.a[1]-G.a[3])/2-fs(52),opacity:row?1:.95}}><Balance t={t} aAt={aAt} bAt={bAt} w={fs(row?150:170)}/></div>}
    {b&&<svg width={60} height={70} style={{position:"absolute",left:G.arrow[0],top:G.arrow[1],overflow:"visible",opacity:arrow,transform:`rotate(${G.arrow[2]}deg)`}}><path d="M30 0 V56 M14 42 L30 58 L46 42" fill="none" stroke={C.gold} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1-arrow}/></svg>}
    {b&&t>=bAt&&<div data-layout="compare" style={{position:"absolute",left:G.b[0],top:G.b[1],width:G.b[2],height:G.b[3],boxSizing:"border-box",padding:"28px 36px",borderRadius:R.card,...SURFACE.gold,opacity:enter(t,bAt,.28),transform:`translate3d(0,${(1-pb)*70}px,0) scale(${mix(.92,1,pb)})`,transformOrigin:"50% 0",display:"flex",flexDirection:"column",justifyContent:row?"center":"flex-start"}}>
      {b.image&&<div style={{position:"absolute",inset:0,borderRadius:R.card,overflow:"hidden",opacity:.55,WebkitMaskImage:"linear-gradient(90deg,transparent 28%,#000 75%)",maskImage:"linear-gradient(90deg,transparent 28%,#000 75%)"}}><Media image={b.image} video={b.video} from={scene.from} t={t} crop={b.crop} scale={1.08-enter(t,bAt,4,EASE.move)*.06}/></div>}
      <StrokeFrame t={t} at={bAt+.15} w={G.b[2]} h={G.b[3]} r={R.card}/>
      <div style={{position:"relative",display:"flex",alignItems:"center",justifyContent:"space-between"}}><Chip tone="gold">{b.label||"现在"}</Chip><div style={{display:"flex",gap:12,alignItems:"center"}}>{ib&&<IconDisc name={ib} t={t} at={bAt+.3} size={fs(72)}/>}{mg.marks&&<Mark t={t} at={bAt+.45} ok size={fs(60)}/>}</div></div>
      <div style={{position:"relative",marginTop:16,fontSize:fs(96),lineHeight:1.1,letterSpacing:-2}}><Words text={b.text} t={t} at={bAt+.1} fill={GOLD_TEXT}/></div>
      <Glint t={t} at={bAt+.5}/>
    </div>}
  </>;
};
const Broll:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=>{
  const at=contentStart(scene),wipe=enter(t,at,.75,EASE.move),plate=enter(t,at+.5,.6),[x,y,w,h]=L.band,pinIcon=iconFor(scene.sourceText)||"pin";
  return <>
    <div style={{position:"absolute",left:x+18,top:y+18,width:w,height:h,borderRadius:R.card+2,border:"1.5px solid rgba(232,194,122,.38)",background:"rgba(255,255,255,.03)",opacity:plate,transform:`translate3d(${(1-plate)*-18}px,${(1-plate)*-18}px,0)`}}/>
    <div data-layout="broll" style={{position:"absolute",left:x,top:y,width:w,height:h,borderRadius:R.card,overflow:"hidden",boxShadow:SURFACE.glass.boxShadow,clipPath:`inset(0 ${(1-wipe)*100}% 0 0 round ${R.card}px)`}}>
      <div style={{position:"absolute",inset:-20,transform:`scale(${mix(1.08,1,wipe)})`}}><Media image={scene.image} video={scene.video} videoStart={scene.videoStart} from={scene.from} t={t} crop={scene.crop} scale={1.12-enter(t,contentStart(scene),scene.to-scene.from,EASE.move)*.08} dy={(1-wipe)*24}/></div>
      <div style={{position:"absolute",inset:0,borderRadius:R.card,boxShadow:"inset 0 0 0 1.5px rgba(255,255,255,.18),inset 0 -80px 90px -40px rgba(8,6,4,.6)"}}/>
      <CornerTicks t={t} at={at+.55} w={w} h={h}/>
      {mgFor(scene).pin?<div style={{position:"absolute",left:w*.42,top:h*.26}}><MapPin t={t} at={at+.7} size={fs(76)}/></div>:<IconDisc name={pinIcon} t={t} at={at+.7} size={fs(58)} style={{position:"absolute",left:40,top:40}}/>}
      <Glint t={t} at={at+.55}/>
    </div>
    {scene.items.map((item,i)=>{const a=itemAt(scene,i);return t>=a&&<div key={i} data-layout="broll-caption" style={{position:"absolute",left:L.bandCaption.x,top:L.bandCaption.y,display:"flex",alignItems:"center",gap:20}}>
      <div style={{width:14,height:14,borderRadius:7,background:C.gold,boxShadow:`0 0 0 ${8*enter(t,a,.6)}px rgba(232,194,122,${.25*(1-enter(t,a+.3,.6))}),0 0 16px rgba(232,194,122,.7)`,opacity:enter(t,a,.2),flexShrink:0}}/>
      <div style={{fontSize:fs(72),letterSpacing:-1}}><Words text={item.text} t={t} at={a+.04} fill={GOLD_TEXT}/></div>
      {mgFor(scene).dial!==undefined?<Dial t={t} at={a+.1} size={fs(92)} ratio={mgFor(scene).dial!}/>:iconFor(item.text,item.sourceText)&&<Icon name={iconFor(item.text,item.sourceText)!} t={t} at={a+.25} size={fs(56)}/>}</div>;})}
    {mgFor(scene).arrow&&scene.items[0]&&t>=itemAt(scene,0)-.2&&<div style={{position:"absolute",left:L.aspect==="16:9"?x+w-60:x+w-230,top:L.aspect==="16:9"?y+h-40:y+h-30,opacity:.9}}><ArrowGuide t={t} at={itemAt(scene,0)-.2} w={fs(L.aspect==="16:9"?140:170)} h={fs(L.aspect==="16:9"?90:60)} flip={L.aspect!=="16:9"}/></div>}
  </>;
};
const Focus:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=> <div data-layout="focus-card" style={{position:"absolute",left:L.focus.x,top:L.focus.y,width:L.type[2]}}>{scene.items.map((item,i)=>({item,at:itemAt(scene,i)})).filter(x=>t>=x.at).slice(-1).map(({item,at})=>{
    const zoom=enter(t,at,.7,EASE.out),corners=enter(t,at+.1,.55,EASE.back),size=fs(item.text.length>5?76:92),num=numberOf(item.text),icon=iconFor(item.text,item.sourceText);
    return <div key={at} style={{position:"relative",display:"inline-flex",alignItems:"center",gap:24,padding:"22px 40px 28px",borderRadius:R.chip+4,background:"rgba(18,15,12,.5)",backdropFilter:"blur(14px)",boxShadow:"0 24px 50px -18px rgba(0,0,0,.7)",opacity:enter(t,at,.24)}}>
      {[[0,0],[1,0],[0,1],[1,1]].map(([x,y],k)=><div key={k} style={{position:"absolute",[x?"right":"left"]:mix(30,-8,corners),[y?"bottom":"top"]:mix(30,-8,corners),width:30,height:30,[`border${y?"Bottom":"Top"}`]:`4px solid ${C.gold}`,[`border${x?"Right":"Left"}`]:`4px solid ${C.gold}`,borderRadius:4,opacity:corners} as React.CSSProperties}/>)}
      {num?.ratio?<Ring ratio={num.ratio} t={t} at={at} size={Math.round(size*1.1)}/>:icon&&<Icon name={icon} t={t} at={at+.15} size={Math.round(size*.9)}/>}
      <div style={{fontSize:size,lineHeight:1.1,letterSpacing:-2,transform:`scale(${mix(1.22,1,zoom)})`,transformOrigin:"0 60%",filter:zoom<.999?`blur(${(1-zoom)*10}px)`:undefined}}><CountText text={item.text} t={t} at={at} fill={GOLD_TEXT}/></div>
      <Glint t={t} at={at+.5} radius={R.chip+4}/>
      {mgFor(scene).circle&&<div style={{position:"absolute",left:-18,top:-14,right:-18,bottom:-14}}><CircleMark t={t} at={at+.45} w={(num?.ratio||icon?size+24:0)+[...item.text].length*size*.96+116} h={size*1.1+78}/></div>}
    </div>;})}{mgFor(scene).floor&&<div style={{position:"absolute",left:L.aspect==="16:9"?1100-L.focus.x:L.type[2]-fs(200),top:L.aspect==="16:9"?-300:-fs(470),opacity:enter(t,contentStart(scene)+.3,.5)}}><FloorSection t={t} at={contentStart(scene)+.3} w={fs(180)} h={fs(L.aspect==="16:9"?280:400)}/></div>}</div>;
const SceneBackdrop:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=>{
  const i=SMOOTH((t-(scene.from-HALF))/DUR.handoff),o=SMOOTH((t-(scene.to-HALF))/DUR.handoff);
  return <AbsoluteFill style={{opacity:i*(1-o)}}>
    <AbsoluteFill style={scene.kind==="band"?{filter:"blur(30px) brightness(.55) saturate(.8) sepia(.25)",transform:"scale(1.2)"}:{overflow:"hidden",transform:`scale(${mix(1.08,1,i)*mix(1,1.05,o)})`}}><Media image={scene.image} video={scene.kind==="focus"?scene.video:undefined} videoStart={scene.videoStart} from={scene.from} t={t} crop={scene.crop} scale={1.1-enter(t,scene.from,scene.to-scene.from+.4,EASE.move)*.06}/></AbsoluteFill>
    <AbsoluteFill style={{background:scene.kind==="band"?"linear-gradient(180deg,rgba(16,13,10,.55),rgba(16,13,10,.2) 45%,rgba(8,6,4,.92))":L.aspect==="16:9"?"linear-gradient(90deg,rgba(12,10,8,.9) 0%,rgba(12,10,8,.45) 45%,rgba(12,10,8,.1) 70%),linear-gradient(180deg,rgba(12,10,8,.5),transparent 30%,transparent 70%,rgba(12,10,8,.8))":"linear-gradient(180deg,rgba(12,10,8,.82) 0%,rgba(12,10,8,.18) 34%,rgba(12,10,8,.12) 50%,rgba(12,10,8,.78) 74%,rgba(12,10,8,.94) 100%)"}}/>
  </AbsoluteFill>;
};
// 镜头内容：标题与主体分开运动。主体在接力时推移或纵深交接；人物窗放大前做「穿越」淡出。
const SceneContent:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=>{
  const rin=relayIn.get(scene),rout=relayOut.get(scene),end=contentEnd(scene),zoomOut=!rout&&!scene.overlay&&!!morphAt(scene.to)&&morphAt(scene.to)!.to.kind==="full";
  let tf="",op=1,blur=0,inOp=1,exitOp=1,exitBlur=0;
  if(rin){const r=SMOOTH((t-(rin.at-HALF))/DUR.handoff);op*=r;if(rin.style==="push")tf+=`translate3d(0,${(1-r)*80}px,0) `;else{tf+=`scale(${mix(1.08,1,r)}) `;blur+=(1-r)*8;}}
  else{inOp=enter(t,contentStart(scene)-.04,.24);op*=inOp;}
  if(rout){const q=SMOOTH((t-(rout.at-HALF))/DUR.handoff);op*=1-q;if(rout.style==="push")tf+=`translate3d(0,${-q*80}px,0) `;else{tf+=`scale(${mix(1,.92,q)}) `;blur+=q*8;}}
  else{const q=interpolate(t,zoomOut?[scene.to-.24,end]:[end-DUR.exit,end],[0,1],{...CLAMP,easing:zoomOut?SMOOTH:EASE.exit});exitOp=1-q;exitBlur=q*6;op*=1-q;if(zoomOut){tf+=`scale(${mix(1,1.07,q)}) `;blur+=q*8;}else{tf+=`translate3d(0,${-q*22}px,0) `;blur+=q*6;}}
  const place=scene.placement?`translate(${scene.placement.x}px,${scene.placement.y}px) scale(${scene.placement.scale})`:"";
  const headOp=inOp*exitOp;
  const [cx,cy]=scene.overlay?[L.overlayBox[0]+L.overlayBox[2]/2,L.overlayBox[1]+L.overlayBox[3]/2]:[W*.4,H*.55];
  return <AbsoluteFill data-layout="scene-group" style={{transform:place||undefined,transformOrigin:"0 0"}}>
    {!scene.overlay&&<AbsoluteFill style={{opacity:headOp*op,filter:exitBlur>.01?`blur(${exitBlur}px)`:undefined}}><Watermark n={chapterScenes.indexOf(scene)+1} t={t} at={contentStart(scene)} right={L.watermark.right} top={L.watermark.top} size={L.watermark.size}/></AbsoluteFill>}
    {!scene.overlay&&<AbsoluteFill style={{opacity:headOp,filter:exitBlur>.01?`blur(${exitBlur}px)`:undefined}}><Heading scene={scene} t={t}/></AbsoluteFill>}
    <AbsoluteFill style={{opacity:op,transform:tf||undefined,transformOrigin:`${cx}px ${cy}px`,filter:blur>.01?`blur(${blur}px)`:undefined}}>
      {scene.kind==="cards"?<ImageCards scene={scene} t={t}/>:scene.kind==="sticker"?<Stickers scene={scene} t={t}/>:scene.kind==="band"?<Broll scene={scene} t={t}/>:scene.kind==="compare"?<Compare scene={scene} t={t}/>:scene.kind==="focus"?<Focus scene={scene} t={t}/>:<TypeScene scene={scene} t={t}/>}
    </AbsoluteFill>
  </AbsoluteFill>;
};
const SourceLayer:React.FC<{t:number;style:React.CSSProperties;show:boolean}>=({t,style,show})=>{
  const still=frameSource("source",t);
  return still?(show?<Img src={still} style={style}/>:null):<Html5Video muted pauseWhenBuffering acceptableTimeShiftInSeconds={.25} src={SOURCE} style={style}/>;
};
// 底板（meta.backdrop）：auto 默认——有 plan.background（每期按文案上网找的实景）就虚化压暗、暖调铺底；没有就退回暖黑质感底。
// scene 强制实景铺底；texture 暖黑炭灰+金色柔光+颗粒；blur 原片极度模糊只留色调。旧值 gradient=texture、image=scene。
const mode=(()=>{const m=plan.meta.backdrop||"auto";if(m==="gradient")return "texture";if(m==="image")return "scene";if(m==="auto")return plan.background?"scene":"texture";if(m==="scene"&&!plan.background)return "texture";return m;})();
const Backdrop:React.FC<{t:number;amount:number}>=({t,amount})=> <AbsoluteFill style={{background:C.bg}}>
  <AbsoluteFill style={{background:TEXTURE_BG}}/>
  {mode==="scene"&&<AbsoluteFill style={{overflow:"hidden"}}><Img src={mediaFile(plan.background!)} style={{width:"100%",height:"100%",objectFit:"cover",filter:"blur(10px) sepia(.5) saturate(.62) brightness(.5) contrast(1.06)",transform:`scale(${1.14+t/plan.meta.duration*.08}) translate3d(${Math.sin(t*.05)*14}px,${-t*.8}px,0)`}}/>
    <AbsoluteFill style={{background:"linear-gradient(180deg,rgba(20,14,8,.52) 0%,rgba(16,12,8,.22) 38%,rgba(14,10,6,.4) 64%,rgba(10,8,6,.9) 100%),radial-gradient(900px 700px at 18% 10%,rgba(232,170,90,.18),transparent 65%)"}}/>
    <AbsoluteFill style={{background:"rgba(120,80,30,.16)",mixBlendMode:"color"}}/></AbsoluteFill>}
  {mode==="blur"&&<AbsoluteFill style={{opacity:amount,filter:"blur(110px) brightness(.62) saturate(.6) sepia(.35)",transform:"scale(2.6)"}}><SourceLayer t={t} show={amount>.001} style={{width:"100%",height:"100%",objectFit:"cover"}}/></AbsoluteFill>}
  <Ambient t={t} W={W} H={H} amount={amount}/>
  <AbsoluteFill style={{backgroundImage:GRAIN,backgroundSize:"260px 260px",backgroundPosition:`${(Math.floor(t*12)%5)*53}px ${(Math.floor(t*12)%7)*37}px`,opacity:.11}}/>
  <AbsoluteFill style={{backgroundImage:"repeating-linear-gradient(115deg,rgba(255,240,210,.018) 0 2px,transparent 2px 9px)"}}/>
  <AbsoluteFill style={{boxShadow:`inset 0 0 ${Math.round(Math.min(W,H)*.24)}px rgba(0,0,0,.55)`}}/>
</AbsoluteFill>;
const Presenter:React.FC<{t:number}>=({t})=>{
  const state=samplePresenter(presenterChanges,t,CANVAS);
  const [left,top,width,height,radius]=state.box;
  const ring=interpolate(width,[Math.min(dock.circle[2],dock.rect[2]),W],[1,0],CLAMP);
  const scale=Math.max(width/W,height/H);
  const videoX=(width-W*scale)*.5,videoY=(height-H*scale)*.42;
  const layout=width<W*.5&&height<H*.5?"presenter":"presenter-transition";
  const videoStyle:React.CSSProperties={position:"absolute",left:0,top:0,width:W,height:H,objectFit:"cover",transformOrigin:"0 0",transform:`translate3d(${videoX}px,${videoY}px,0) scale(${scale})`,willChange:"transform",backfaceVisibility:"hidden"};
  return <div data-layout={layout} data-window-state={state.kind} style={{position:"absolute",left:0,top:0,width,height,transform:`translate3d(${left}px,${top}px,0)`,opacity:state.opacity,borderRadius:radius,boxShadow:`0 ${26*ring}px ${54*ring}px rgba(0,0,0,${.5*ring}),0 0 ${30*ring}px rgba(156,196,240,.12),0 0 ${56*ring}px rgba(232,194,122,.22)`,willChange:"transform,opacity"}}>
    <div style={{position:"absolute",inset:-4*ring,borderRadius:radius+4,opacity:ring,background:`conic-gradient(from ${125+t*18}deg,${C.gold},#FFF4D6 14%,${C.goldDeep} 32%,#5A4626 46%,${C.gold} 62%,#FFF8E5 76%,${C.ice} 84%,${C.gold})`}}/>
    <div style={{position:"absolute",inset:-12*ring,borderRadius:radius+12,opacity:ring*.5,border:"1.5px solid rgba(232,194,122,.6)"}}/>
    <div style={{position:"absolute",inset:0,borderRadius:radius,overflow:"hidden",background:C.bg}}><SourceLayer t={t} show={state.opacity>.001} style={videoStyle}/>
      <div style={{position:"absolute",inset:0,borderRadius:radius,boxShadow:`inset 0 1px 0 rgba(255,255,255,${.25*ring})`}}/></div>
  </div>;
};
const clean=(s:string)=>s.replace(/[\p{P}\p{S}]+/gu," ").replace(/\s+/g," ").trim();
const chunk=new RegExp(`.{1,${L.subtitle.maxChars}}`,"gu");
const captions=plan.captions.flatMap(c=>{
  const text=clean(c.text),parts=text.match(chunk)||[];let cursor=c.start;
  return parts.map((part,i)=>{const start=cursor,end=i===parts.length-1?c.end:cursor+(c.end-c.start)*part.length/text.length;cursor=end;return {text:part.trim(),start,end,key:c.key&&part.includes(c.key)?c.key:undefined};});
});
const Caption:React.FC<{t:number;opacity:number}>=({t,opacity})=>{
  const cue=captions.find(c=>t>=c.start&&t<c.end);if(!cue)return null;
  const p=enter(t,cue.start,.16),k=cue.key?cue.text.indexOf(cue.key):-1,sub=plan.meta.subtitle||L.subtitle;
  return <div data-layout="subtitle" style={{position:"absolute",left:sub.x,top:sub.y,width:sub.width,display:"flex",justifyContent:"center",opacity:p*opacity,transform:`translateY(${(1-p)*8}px)`}}>
    <div style={{fontSize:L.subtitle.font,lineHeight:1.3,whiteSpace:"nowrap",padding:"12px 30px 14px",borderRadius:R.chip,background:"rgba(14,11,8,.56)",backdropFilter:"blur(10px)",border:"1px solid rgba(255,255,255,.08)",boxShadow:"0 14px 30px -10px rgba(0,0,0,.6)",fontFamily:plan.meta.font?'"Puhui",sans-serif':UI_FONT,fontWeight:800,color:C.ink,textShadow:"0 2px 6px rgba(0,0,0,.55)"}}>
      {k<0?cue.text:<>{cue.text.slice(0,k)}<span style={{color:C.gold}}>{cue.key}</span>{cue.text.slice(k+cue.key!.length)}</>}
    </div>
  </div>;
};
const chapterScenes=scenes.filter(s=>!s.overlay);
const Video:React.FC=()=>{
  useLocalFont(mediaFile(plan.meta.font||"fonts/AlibabaPuHuiTi-Black.woff2"));
  const frame=useCurrentFrame(),{fps}=useVideoConfig(),t=frame/fps;
  const state=samplePresenter(presenterChanges,t,CANVAS);
  const morph=state.active?.morph?state.active:undefined;
  const p=morph?(t-morph.start)/(morph.end-morph.start):0;
  const captionOpacity=morph?Math.max(interpolate(p,[0,.16],[1,0],CLAMP),interpolate(p,[.82,1],[0,1],CLAMP)):1;
  const ambient=Math.max(interpolate(state.box[2],[Math.min(dock.circle[2],dock.rect[2]),W],[1,0],CLAMP),1-state.opacity);
  const visibleScenes=scenes.filter(scene=>t>=scene.from-1&&t<contentEnd(scene)+.05);
  const inChapter=chapterScenes.some(s=>t>=s.from-HALF&&t<contentEnd(s));
  return <AbsoluteFill data-review-canvas style={{background:C.bg,fontFamily:'"Puhui","PingFang SC",sans-serif',fontWeight:900,color:C.ink}}>
    <Backdrop t={t} amount={ambient}/>
    {scenes.filter(scene=>(scene.kind==="band"||scene.kind==="focus")&&t>=scene.from-1&&t<scene.to+HALF+.05).map(scene=><SceneBackdrop key={scene.from} scene={scene} t={t}/>)}
    {!getRemotionEnvironment().isRendering&&<Audio src={SOURCE}/>}
    <Progress t={t} x={L.progress.x} y={L.progress.y} w={L.progress.w} scenes={chapterScenes} opacity={inChapter?ambient*.9:0}/>
    {visibleScenes.filter(scene=>!scene.overlay).map(scene=><SceneContent key={scene.from} scene={scene} t={t}/>)}
    <Foreground t={t} W={W} H={H} amount={ambient}/>
    <Presenter t={t}/>
    {visibleScenes.filter(scene=>scene.overlay).map(scene=><SceneContent key={scene.from} scene={scene} t={t}/>)}
    <Caption t={t} opacity={captionOpacity}/>
    {!getRemotionEnvironment().isRendering&&plan.music&&<Audio src={mediaFile(plan.music.file)} volume={plan.music.volume*.45}/>}
    {!getRemotionEnvironment().isRendering&&plan.sfx?.map((effect,i)=><Sequence key={i} from={Math.round(effect.at*fps)} durationInFrames={fps} layout="none"><Audio src={mediaFile(effect.file)} volume={effect.volume}/></Sequence>)}
  </AbsoluteFill>;
};
const SafeVideo:React.FC=()=>{const face=plan.meta.faceBox||L.faceBox;return <AbsoluteFill><Video/>
  {L.platform.map(([x,y,w,h],i)=><div key={i} style={{position:"absolute",left:x,top:y,width:w,height:h,background:"#ed756444"}}/>)}
  <div style={{position:"absolute",left:L.safe[0],top:L.safe[1],width:L.safe[2],height:L.safe[3],border:"2px dashed #8ee0b4"}}/>
  <div style={{position:"absolute",left:face[0],top:face[1],width:face[2],height:face[3],border:"2px dashed #f2c14e"}}/>
</AbsoluteFill>;};

return {Video,SafeVideo,layout:L};
}
