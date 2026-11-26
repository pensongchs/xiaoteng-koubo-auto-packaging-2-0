import React from "react";
import {AbsoluteFill, Audio, Img, Html5Video, Sequence, cancelRender, continueRender, delayRender, getInputProps, getRemotionEnvironment, interpolate, interpolateColors, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import {buildPresenterTimeline,fullWindow,samplePresenter,WindowState} from "./presenterTimeline";
import {C,CLAMP,DUR,EASE,GOLD_TEXT,GRAIN,INK_TEXT,R,SMOOTH,SURFACE,T,TEXTURE_BG,UI_FONT,enter,mix} from "./design";
import {Layout,layoutFor,sceneBoxes} from "./layout";
import {MgDef,iconFor,mgFor,mgPicks,numberOf,ordinalOf} from "./semantics";
import {Ambient,Badge,CountText,Foreground,Icon,Ring} from "./ornaments";
import {CompareHero,DataHero,DepthTunnel,ImageCarousel,MediaHero,QuoteBar,Slide,carouselIndex} from "./cards";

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
export type EditorialScene={from:number;to:number;kind:"type"|"cards"|"sticker"|"band"|"compare"|"focus";title?:string;accent?:string;sourceText:string;pip:"circle"|"rect"|"hidden";overlay?:boolean;assetId?:string;image?:string;video?:string;videoStart?:number;crop?:string;items:Item[];summary?:Item;placement?:Placement;presenter?:{x:number;y:number};slides?:Slide[]};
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
const Photo:React.FC<{image?:string;crop?:string;scale?:number;dy?:number;style?:React.CSSProperties}>=({image,crop,scale=1,dy=0,style})=> image?<Img src={mediaFile(image)} style={{width:"100%",height:"100%",objectFit:"cover",objectPosition:crop||"50% 50%",transform:`translate3d(0,${dy}px,0) scale(${scale})`,...style}}/>:<div style={{width:"100%",height:"100%",background:TEXTURE_BG,...style}}/>;
// 实景媒体：有视频用视频（渲染时逐帧取画面），否则用图片；视频从镜头开始播放。
const Media:React.FC<{image?:string;video?:string;from:number;videoStart?:number;t:number;crop?:string;scale?:number;dy?:number}>=({image,video,from,videoStart=0,t,crop,scale=1,dy=0})=>{
  if(!video)return <Photo image={image} crop={crop} scale={scale} dy={dy}/>;
  const st:React.CSSProperties={width:"100%",height:"100%",objectFit:"cover",objectPosition:crop||"50% 50%",transform:`translate3d(0,${dy}px,0) scale(${scale})`};
  const still=frameSource(video,Math.max(0,t-from)+videoStart);
  return still?<Img src={still} style={st}/>:<Sequence from={Math.round(from*plan.meta.fps)} premountFor={plan.meta.fps} style={{width:"100%",height:"100%",overflow:"hidden"}}><Html5Video muted pauseWhenBuffering src={mediaFile(video)} trimBefore={Math.round(videoStart*plan.meta.fps)} style={st}/></Sequence>;
};
const Chip:React.FC<{children:React.ReactNode;tone?:"gold"|"dim";style?:React.CSSProperties}>=({children,tone="dim",style})=> <div style={{display:"inline-flex",alignItems:"center",gap:10,padding:"7px 16px 8px",borderRadius:R.pill,fontFamily:UI_FONT,fontWeight:700,fontSize:fs(T.label),letterSpacing:2,color:tone==="gold"?C.gold:C.inkDim,background:tone==="gold"?"rgba(232,194,122,.16)":"rgba(255,255,255,.08)",...style}}>{children}</div>;
const IconDisc:React.FC<{name:ReturnType<typeof iconFor>;t:number;at:number;size?:number;style?:React.CSSProperties}>=({name,t,at,size=64,style})=>name?<div style={{width:size,height:size,borderRadius:size/2,display:"grid",placeItems:"center",background:"rgba(18,15,12,.55)",boxShadow:"0 10px 24px rgba(0,0,0,.4)",opacity:enter(t,at,.3),transform:`scale(${mix(.6,1,enter(t,at,.55,EASE.back))})`,flexShrink:0,...style}}><Icon name={name} t={t} at={at+.05} size={size*.56}/></div>:null;

// MG 信息块组：按本镜文字自动挑选（semantics.ts MG_LIBRARY），错峰弹入；不加字，数值只读原文。
const picksOf=(texts:(string|undefined)[],max:number,skip:string[]=[])=>mgPicks(texts,max,skip);
const sceneTexts=(scene:EditorialScene)=>[...scene.items.map(i=>i.text),scene.title,...scene.items.map(i=>i.sourceText),scene.sourceText];
const asSlide=(x:{text?:string;image?:string;video?:string;videoStart?:number;crop?:string;at?:number;sourceText?:string;label?:string},at:number):Slide=>({text:x.text,image:x.image,video:x.video,videoStart:x.videoStart,crop:x.crop,at,sourceText:x.sourceText,label:x.label});
const sceneMedia=(scene:EditorialScene):Slide=>({image:scene.image||plan.background,video:scene.video,videoStart:scene.videoStart,crop:scene.crop,at:contentStart(scene),text:scene.items.at(-1)?.text});
// 轮播片：子项有实景的用子项；否则用镜头级实景。额外 slides 按时间均匀插在本镜内。
const carouselSlides=(scene:EditorialScene)=>{
  const start=contentStart(scene),out:Slide[]=[],seen=new Set<string>();
  const add=(s:Slide)=>{const k=s.video||s.image;if(!k||seen.has(k))return;seen.add(k);out.push({...s,at:s.at??start+.25});};
  scene.items.filter(it=>it.image||it.video).forEach(it=>add(asSlide(it,itemAt(scene,scene.items.indexOf(it)))));
  (scene.slides||[]).filter(s=>s.image||s.video).forEach(s=>add(asSlide(s,s.at??start+.25)));
  if(!out.length)add(sceneMedia(scene));
  return out.sort((a,b)=>a.at-b.at);
};
// 标题：相邻接力时金色短条常驻不动，旧标题向上滚出、新标题从下滚入，交接在分界点。
const Heading:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=>{
  if(!scene.title&&!scene.accent)return null;
  const rin=relayIn.get(scene),rout=relayOut.get(scene),at=contentStart(scene);
  const inP=rin?SMOOTH((t-(rin.at-HALF))/DUR.handoff):1,outP=rout?SMOOTH((t-(rout.at-HALF))/DUR.handoff):0;
  const size=fs(T.title(scene.title?.length||0));
  return <div data-layout="heading" style={{position:"absolute",left:L.heading.x,top:L.heading.y,width:L.heading.w}}>
    <div style={{overflow:"hidden",paddingBottom:8,marginBottom:-8}}>
      <div style={{transform:`translateY(${(1-inP)*110-outP*110}%)`,opacity:Math.min(inP,1-outP)}}>
        {scene.title&&<div style={{fontSize:size,fontWeight:900,lineHeight:1.12,letterSpacing:-1,filter:"drop-shadow(0 10px 22px rgba(0,0,0,.45))"}}>{rin?<span style={gradientText(INK_TEXT)}>{scene.title}</span>:<Reveal text={scene.title} t={t} at={at+.06}/>}</div>}
        {scene.accent&&<div style={{fontSize:fs(52),lineHeight:1.2,marginTop:12}}><Reveal text={scene.accent} t={t} at={at+.2} fill={GOLD_TEXT}/></div>}
      </div>
    </div>
  </div>;
};
const ImageCards:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=>{
  const slides=carouselSlides(scene),defFor=(sl:Slide)=>picksOf([sl.text,sl.sourceText],1,["podium"])[0];
  if(slides.filter(s=>s.image||s.video).length>=2)return <ImageCarousel L={L} fs={fs} t={t} from={scene.from} Media={Media} slides={slides} Words={Words} defFor={defFor}/>;
  // 只有一张实景时退回一张媒体大卡，避免再摊成小方块。
  const last=scene.items.at(-1);
  return <MediaHero L={L} fs={fs} t={t} at={contentStart(scene)} from={scene.from} Media={Media} media={sceneMedia(scene)} text={last?.text} def={picksOf(sceneTexts(scene),1)[0]} Words={Words}/>;
};
const TypeScene:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=>{
  const at=contentStart(scene),items=scene.items.map((it,i)=>({text:it.text,at:itemAt(scene,i)}));
  const media=asSlide({image:scene.image||plan.background,video:scene.video,videoStart:scene.videoStart,crop:scene.crop},at);
  const def=picksOf([scene.items.at(-1)?.text,scene.items.at(-1)?.sourceText,...sceneTexts(scene)],1)[0];
  if(scene.overlay){
    const [bx,by,bw,bh]=L.overlayBox;
    return <QuoteBar box={[bx,by,bw,bh]} fs={fs} t={t} items={items} Words={Words}/>;
  }
  return <DataHero L={L} fs={fs} t={t} at={at} from={scene.from} Media={Media} media={media} items={items} def={def} Words={Words}/>;
};
const Stickers:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=>{
  const box=scene.overlay?L.overlayBox:L.hero,marks=mgFor(scene).marks;
  const items=scene.items.map((it,i)=>({text:it.text,at:itemAt(scene,i),ok:marks?.[i]}));
  return <QuoteBar box={box} fs={fs} t={t} items={items} Words={Words}/>;
};
const Compare:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=>{
  const [a,b]=scene.items,aAt=itemAt(scene,0),bAt=b?itemAt(scene,1):aAt+1,mg=mgFor(scene);
  if(!a)return null;
  return <CompareHero L={L} fs={fs} t={t} aAt={aAt} bAt={bAt} from={scene.from} Media={Media} a={asSlide(a,aAt)} b={b?asSlide(b,bAt):undefined} balance={mg.balance} marks={mg.marks} Words={Words}/>;
};
const Broll:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=>{
  const slides=carouselSlides(scene),defFor=(sl:Slide)=>picksOf([sl.text,sl.sourceText,scene.sourceText],1)[0];
  if(slides.filter(s=>s.image||s.video).length>=2)return <DepthTunnel L={L} fs={fs} t={t} from={scene.from} Media={Media} slides={slides} Words={Words} defFor={defFor}/>;
  return <MediaHero L={L} fs={fs} t={t} at={contentStart(scene)} from={scene.from} Media={Media} media={sceneMedia(scene)} text={scene.items[0]?.text} def={picksOf(sceneTexts(scene),1)[0]} Words={Words}/>;
};
const Focus:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=>{
  const item=scene.items.filter((_,i)=>t>=itemAt(scene,i)).at(-1)??scene.items[0];
  const at=item?itemAt(scene,scene.items.indexOf(item)):contentStart(scene);
  const def=picksOf([item?.text,item?.sourceText,scene.sourceText],1)[0];
  return <MediaHero L={L} fs={fs} t={t} at={at} from={scene.from} Media={Media} media={sceneMedia(scene)} text={item?.text} def={def} Words={Words}/>;
};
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
