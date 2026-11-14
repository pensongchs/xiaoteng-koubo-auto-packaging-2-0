import React from "react";
import {AbsoluteFill, Audio, Easing, Img, Html5Video, Sequence, cancelRender, continueRender, delayRender, getInputProps, getRemotionEnvironment, interpolate, interpolateColors, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import {buildPresenterTimeline,fullWindow,samplePresenter,WindowState} from "./presenterTimeline";

const fonts=new Map<string,Promise<void>>();
function useLocalFont(url:string){
  const [handle]=React.useState(()=>delayRender("加载本地中文字体"));
  React.useEffect(()=>{
    if(!fonts.has(url))fonts.set(url,new FontFace("Puhui", `url(${url})`, {weight:"100 900"}).load().then(font=>{document.fonts.add(font);}));
    fonts.get(url)!.then(()=>continueRender(handle)).catch(cancelRender);
    return()=>continueRender(handle);
  },[url,handle]);
}
const INK="#F7F1E5", GOLD="#EDC17E", BG="#090F19";
const CLAMP={extrapolateLeft:"clamp",extrapolateRight:"clamp"} as const;
export type Placement={x:number;y:number;scale:number};
type Item={text:string;at:number;assetId?:string;image?:string;crop?:string;sourceText:string};
export type EditorialScene={from:number;to:number;kind:"type"|"cards"|"sticker"|"band"|"compare"|"focus";title?:string;accent?:string;sourceText:string;pip:"circle"|"rect"|"hidden";overlay?:boolean;assetId?:string;image?:string;video?:string;videoStart?:number;crop?:string;items:Item[];summary?:Item;placement?:Placement;presenter?:{x:number;y:number}};
export type EditorialPlan={meta:{title?:string;fps:number;duration:number;font?:string;subtitle?:{x:number;y:number;width:number}};background?:string;scenes:EditorialScene[];captions:{start:number;end:number;text:string}[];music?:{file:string;volume:number};sfx?:{at:number;file:string;volume:number}[]};
export function createEditorialRenderer(plan:EditorialPlan, sourceUrl="http://127.0.0.1:4342/source.mp4", assetBase?:string){
const mediaFile=(file:string)=>assetBase?`${assetBase}/${file.split("/").map(encodeURIComponent).join("/")}`:staticFile(file);
const SOURCE=sourceUrl;
const scenes=plan.scenes;
const inAt=(t:number,at:number,duration=.36)=>interpolate(t,[at,at+duration],[0,1],{...CLAMP,easing:Easing.out(Easing.cubic)});
const exitAt=(t:number,end:number)=>interpolate(t,[end-.22,end],[1,0],CLAMP);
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
const contentStart=(scene:EditorialScene)=>{
  const change=presenterChanges.find(change=>Math.abs(change.at-scene.from)<.001&&change.morph&&change.from.kind==="full");
  return change?change.end+.02:scene.from;
};
const Backdrop=()=> <AbsoluteFill style={{background:BG}}>
  {plan.background&&<Img src={mediaFile(plan.background)} style={{width:"100%",height:"100%",objectFit:"cover",filter:"brightness(.56) saturate(.68)"}}/>}
  <AbsoluteFill style={{background:"linear-gradient(90deg,#080e1880,transparent 65%),linear-gradient(#080e1866,#080e180a 55%,#080e18d9)"}}/>
  <div style={{position:"absolute",left:64,top:550,width:808,height:1,background:"linear-gradient(90deg,#edc17e66,transparent 75%)"}}/>
</AbsoluteFill>;
const Photo:React.FC<{image:string;crop?:string;scale?:number}>=({image,crop,scale=1})=> <Img src={mediaFile(image)} style={{width:"100%",height:"100%",objectFit:"cover",objectPosition:crop||"50% 50%",transform:`scale(${scale})`}}/>;
function frameSource(asset:string,time:number){
  if(!getRemotionEnvironment().isRendering)return null;
  const base=getInputProps<{sourceFrameBase?:string}>().sourceFrameBase;
  return base?`${base}?asset=${encodeURIComponent(asset)}&frame=${Math.max(0,Math.round(time*plan.meta.fps))}`:null;
}
const Heading:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=> <div data-layout="heading" style={{position:"absolute",left:64,top:330,width:530,color:INK,opacity:inAt(t,scene.from),transform:`translateY(${(1-inAt(t,scene.from))*28}px)`}}>
  <div style={{fontSize:84,fontWeight:900,lineHeight:1.12,letterSpacing:-2,textShadow:"0 3px 0 #060b1299,0 12px 28px #0008"}}>{scene.title}</div>
  {scene.accent&&<div style={{fontSize:58,lineHeight:1.2,marginTop:14,color:GOLD}}>{scene.accent}</div>}
</div>;
const ImageCards:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=>{
  return <><Heading scene={scene} t={t}/>
    <div style={{position:"absolute",left:64,top:610,width:808,display:"flex",gap:20}}>
      {scene.items.map((item,i)=>{
        if(t<item.at)return null;
        const p=inAt(t,item.at,.46),next=scene.items[i+1],focus=next?1-inAt(t,next.at,.38):1,lift=inAt(t,item.at,.36)*focus*26;
        return <div key={item.text} data-layout="photo-card" style={{position:"absolute",left:i*278,width:248,height:606,borderRadius:22,boxSizing:"border-box",background:"linear-gradient(150deg,#354354,#0c131e)",border:`2px solid ${interpolateColors(focus,[0,1],["#71809666","#edc17ecc"])}`,boxShadow:`0 ${24+focus*10}px ${52+focus*18}px #0009,inset 0 1px #fff3`,opacity:p,transform:`translate3d(0,${(1-p)*40-lift}px,0) scale(${.97+p*.03})`,transformOrigin:"50% 100%"}}>
          <div style={{position:"absolute",inset:"10px -6px -9px 8px",border:"1px solid #9badbd40",borderRadius:22,background:"#111b28",zIndex:-1}}/>
          <div style={{position:"absolute",inset:"10px 10px 112px",borderRadius:14,overflow:"hidden",filter:`brightness(${.62+focus*.38}) saturate(${.55+focus*.25})`}}><Photo image={item.image!} crop={item.crop} scale={1+inAt(t,item.at,4)*.035}/><div style={{position:"absolute",inset:0,background:"linear-gradient(transparent 60%,#10192588)"}}/></div>
          <div style={{position:"absolute",left:26,top:30,fontSize:28,color:INK,textShadow:"0 2px 12px #000",opacity:.85}}>{String(i+1).padStart(2,"0")}</div>
          <div style={{position:"absolute",left:24,bottom:30,fontSize:item.text.length>3?48:62,lineHeight:1.15,color:interpolateColors(focus,[0,1],[INK,GOLD]),textShadow:"0 3px 16px #000"}}>{item.text}</div>
          <div style={{position:"absolute",left:24,bottom:14,height:3,width:36+focus*42,borderRadius:5,background:interpolateColors(focus,[0,1],["#526075",GOLD])}}/>
        </div>;
      })}
    </div>
    {scene.summary&&t>=scene.summary.at&&<div data-layout="verdict" style={{position:"absolute",left:64,top:1260,color:GOLD,fontSize:54,opacity:inAt(t,scene.summary.at)}}>{scene.summary.text}</div>}
  </>;
};
const TypeScene:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=> <>
  <Heading scene={scene} t={t}/>
  <div data-layout="type" style={{position:"absolute",left:64,top:scene.overlay?1050:650,width:820}}>
    {scene.items.map((item,i)=>{
      if(t<item.at)return null;
      const p=inAt(t,item.at);
      const gold=i===scene.items.length-1;
      return <div key={item.text} style={{overflow:"hidden",padding:"14px 0"}}><div style={{position:"relative",display:"inline-block",fontSize:item.text.length>7?78:106,lineHeight:1.22,letterSpacing:-2,color:gold?GOLD:INK,textShadow:gold?"0 3px 0 #62432188,0 14px 35px #0009":"0 3px 0 #273348,0 14px 35px #000a",opacity:p,transform:`translateY(${(1-p)*110}px)`}}>{item.text}{gold&&<div style={{position:"absolute",left:2,bottom:-3,width:`${p*100}%`,height:4,background:"linear-gradient(90deg,#edc17e,#edc17e10)"}}/>}</div></div>;
    })}
  </div>
</>;
const Stickers:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=> <>
  {!scene.overlay&&<Heading scene={scene} t={t}/>}
  <div data-layout="stickers" style={{position:"absolute",left:64,top:scene.overlay?1000:650,width:820,display:"flex",flexWrap:"wrap",gap:40,alignItems:"center"}}>
    {scene.items.map((item,i)=>{
      if(t<item.at)return null;
      const p=inAt(t,item.at),paper=i%2===0;
      return <div key={item.text} style={{position:"relative",padding:"28px 38px",borderRadius:paper?8:20,background:paper?"linear-gradient(130deg,#fffaf0,#ded6c7)":"linear-gradient(140deg,#35465a,#142234)",color:paper?"#142031":GOLD,border:paper?"2px solid #fff7e8":"2px solid #edc17e99",boxShadow:"0 16px 36px #0009,5px 7px 0 #080e1877,inset 0 1px #fff5",fontSize:item.text.length>7?64:84,lineHeight:1.16,letterSpacing:-2,opacity:p,transform:`translateY(${(1-p)*56}px) rotate(${(1-p)*(i%2?7:-7)+(i%2?1:-1)}deg) scale(${.85+p*.15})`}}><div style={{position:"absolute",left:15,top:16,bottom:16,width:3,background:paper?"#9a805855":"#edc17e88"}}/>{item.text}</div>;
    })}
  </div>
</>;
const Compare:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=> <><Heading scene={scene} t={t}/>
  {scene.items.map((item,i)=>t>=item.at&&<div key={item.text} data-layout="compare" style={{position:"absolute",left:64,top:640+i*300,width:820,boxSizing:"border-box",padding:"30px 34px",borderRadius:22,background:i===0?"linear-gradient(135deg,#28394ce8,#111e2ef2)":"linear-gradient(130deg,#f0d09a,#d3a96c)",border:i===0?"2px solid #95aac344":"2px solid #ffebc3bb",boxShadow:"0 20px 45px #0008,inset 0 1px #fff3",color:i===0?INK:"#111b28",opacity:inAt(t,item.at),transform:`translateX(${(1-inAt(t,item.at))*(i===0?-90:90)}px)`}}>
    <div style={{fontSize:44,marginBottom:12,opacity:.75}}>{i===0?"以前":"现在"}</div><div style={{fontSize:72,lineHeight:1.18}}>{item.text}</div>
  </div>)}
</>;
const Broll:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=> <>
  <Heading scene={scene} t={t}/>
  <div style={{position:"absolute",left:88,top:624,width:784,height:456,borderRadius:28,background:"#25354b",border:"1px solid #9db3c566",transform:"rotate(2deg)",boxShadow:"0 28px 60px #0007"}}/>
  <div data-layout="broll" style={{position:"absolute",left:64,top:584,width:808,height:456,borderRadius:22,overflow:"hidden",border:"2px solid #aebcc466",boxSizing:"border-box",boxShadow:"0 28px 80px #000a",clipPath:`inset(0 ${(1-inAt(t,scene.from,.62))*100}% 0 0 round 22px)`,transform:`translate3d(0,${(1-inAt(t,scene.from,.62))*20}px,0)`}}>
    {scene.video?(frameSource(scene.video,Math.max(0,t-scene.from)+(scene.videoStart||0))?<Img src={frameSource(scene.video,Math.max(0,t-scene.from)+(scene.videoStart||0))!} style={{width:"100%",height:"100%",objectFit:"cover"}}/>:<Sequence from={Math.round(scene.from*plan.meta.fps)} premountFor={plan.meta.fps} style={{width:"100%",height:"100%"}}><Html5Video muted pauseWhenBuffering src={mediaFile(scene.video)} trimBefore={Math.round((scene.videoStart||0)*plan.meta.fps)} style={{width:"100%",height:"100%",objectFit:"cover"}}/></Sequence>):<Photo image={scene.image!} crop={scene.crop} scale={1.02+inAt(t,scene.from,scene.to-scene.from)*.045}/>}
    <div style={{position:"absolute",inset:0,border:"10px solid #070d1722",borderRadius:22,pointerEvents:"none"}}/>
    {scene.video&&<div style={{position:"absolute",left:22,bottom:22,color:INK,fontSize:24,padding:"8px 14px",borderRadius:8,background:"#080e18a6"}}>素材示意</div>}
  </div>
  {scene.items.map(item=>t>=item.at&&<div key={item.text} data-layout="broll-caption" style={{position:"absolute",left:64,top:1220,fontSize:74,color:GOLD,opacity:inAt(t,item.at)}}>{item.text}</div>)}
</>;
const Focus:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=> <>
  <Heading scene={scene} t={t}/>
  <div data-layout="focus-card" style={{position:"absolute",left:64,top:1120,width:760,display:"flex",gap:18,flexWrap:"wrap"}}>{scene.items.filter(item=>t>=item.at).slice(-1).map(item=><div key={item.text} style={{fontSize:66,padding:"20px 28px",background:INK,color:"#121e2c",borderRadius:12,opacity:inAt(t,item.at),transform:`translateY(${(1-inAt(t,item.at))*44}px)`}}>{item.text}</div>)}</div>
</>;
const SceneBackdrop:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=><AbsoluteFill style={{opacity:inAt(t,scene.from-.22,.54)*interpolate(t,[scene.to,scene.to+.38],[1,0],CLAMP)}}>
  <AbsoluteFill style={scene.kind==="band"?{filter:"blur(36px) brightness(.26)",transform:"scale(1.2)"}:{overflow:"hidden"}}><Photo image={scene.image!} crop={scene.crop} scale={1.04+inAt(t,scene.from,scene.to-scene.from)*.045}/></AbsoluteFill>
  <AbsoluteFill style={{background:scene.kind==="band"?"linear-gradient(#0b142180,transparent 55%,#060a11)":"linear-gradient(#070d17e6,transparent 38%,#070d1740 55%,#070d17 80%)"}}/>
</AbsoluteFill>;
const SceneContent:React.FC<{scene:EditorialScene;t:number}>=({scene,t})=> <AbsoluteFill data-layout="scene-group" style={{transform:scene.placement?`translate(${scene.placement.x}px,${scene.placement.y}px) scale(${scene.placement.scale})`:undefined,transformOrigin:"0 0",opacity:inAt(t,contentStart(scene),.32)*exitAt(t,scene.to)}}>
  {scene.kind==="cards"?<ImageCards scene={scene} t={t}/>:scene.kind==="sticker"?<Stickers scene={scene} t={t}/>:scene.kind==="band"?<Broll scene={scene} t={t}/>:scene.kind==="compare"?<Compare scene={scene} t={t}/>:scene.kind==="focus"?<Focus scene={scene} t={t}/>:<TypeScene scene={scene} t={t}/>}
</AbsoluteFill>;
const Presenter:React.FC<{t:number}>=({t})=>{
  const state=samplePresenter(presenterChanges,t);
  const [left,top,width,height,radius]=state.box;
  const ring=interpolate(width,[230,1080],[1,0],CLAMP);
  const scale=Math.max(width/1080,height/1920);
  const videoX=(width-1080*scale)*.5,videoY=(height-1920*scale)*.42;
  const layout=width<500&&height<700?"presenter":"presenter-transition";
  const videoStyle:React.CSSProperties={position:"absolute",left:0,top:0,width:1080,height:1920,transformOrigin:"0 0",transform:`translate3d(${videoX}px,${videoY}px,0) scale(${scale})`,willChange:"transform",backfaceVisibility:"hidden"};
  const stillSource=frameSource("source",t);
  return <div data-layout={layout} data-window-state={state.kind} style={{position:"absolute",left:0,top:0,width,height,transform:`translate3d(${left}px,${top}px,0)`,opacity:state.opacity,borderRadius:radius,boxShadow:`0 0 ${32*ring}px #9bd7f159,0 0 ${58*ring}px #edc17e42`,willChange:"transform,opacity"}}>
    <div style={{position:"absolute",inset:-5*ring,borderRadius:radius+5,opacity:ring,background:`conic-gradient(from ${125+t*15}deg,#edc17e,#fff6d6 14%,#9bd7f1 31%,#476c92 48%,#edc17e 68%,#fff8e5 79%,#9bd7f1)`,filter:"blur(.6px)"}}/>
    <div style={{position:"absolute",inset:-12*ring,borderRadius:radius+12,opacity:ring*.65,border:"2px solid #edc17e88",boxShadow:"inset 0 0 12px #9bd7f166,0 0 18px #9bd7f155"}}/>
    <div style={{position:"absolute",inset:0,borderRadius:radius,overflow:"hidden"}}>{stillSource?(state.opacity>.001&&<Img src={stillSource} style={videoStyle}/>):<Html5Video data-source-video muted pauseWhenBuffering acceptableTimeShiftInSeconds={.25} src={SOURCE} style={videoStyle}/>}</div>
  </div>;
};
// 保留全部文字；长句拆段，源时间区间保持不变。
const captions=plan.captions.flatMap(c=>{
  const parts=c.text.match(/.{1,13}/gu)||[];let cursor=c.start;
  return parts.map((text,i)=>{const start=cursor,end=i===parts.length-1?c.end:cursor+(c.end-c.start)*text.length/c.text.length;cursor=end;return {text,start,end};});
});
const Caption:React.FC<{t:number;opacity:number}>=({t,opacity})=>{
  const cue=captions.find(c=>t>=c.start&&t<c.end);if(!cue)return null;
  return <div data-layout="subtitle" style={{position:"absolute",left:plan.meta.subtitle?.x??180,top:plan.meta.subtitle?.y??1410,width:plan.meta.subtitle?.width??720,display:"flex",justifyContent:"center",opacity:inAt(t,cue.start,.1)*opacity}}><div style={{position:"relative",fontSize:48,lineHeight:1.3,color:INK,whiteSpace:"nowrap",padding:"15px 27px 16px",background:"linear-gradient(115deg,#172433ed,#080e18ee)",border:"1px solid #d9e2e238",boxShadow:"0 12px 30px #0008,inset 0 1px #ffffff16",borderRadius:14,fontFamily:plan.meta.font?'"Puhui",sans-serif':'"PingFang SC",sans-serif',fontWeight:600,textAlign:"center",textShadow:"0 2px 5px #000"}}><div style={{position:"absolute",left:0,top:18,bottom:18,width:3,borderRadius:4,background:GOLD}}/>{cue.text}</div></div>;
};
const Video:React.FC=()=>{
  useLocalFont(mediaFile(plan.meta.font||"fonts/AlibabaPuHuiTi-Black.woff2"));
  const frame=useCurrentFrame(),{fps}=useVideoConfig(),t=frame/fps;
  const state=samplePresenter(presenterChanges,t);
  const morph=state.active?.morph?state.active:undefined;
  const p=morph?(t-morph.start)/(morph.end-morph.start):0;
  const captionOpacity=morph?Math.max(interpolate(p,[0,.16],[1,0],CLAMP),interpolate(p,[.82,1],[0,1],CLAMP)):1;
  const visibleScenes=scenes.filter(scene=>t>=scene.from-1&&t<scene.to);
  return <AbsoluteFill data-review-canvas style={{background:BG,fontFamily:'"Puhui","PingFang SC",sans-serif',fontWeight:900}}>
    <Backdrop/>
    {scenes.filter(scene=>(scene.kind==="band"||scene.kind==="focus")&&t>=scene.from-1&&t<scene.to+.38).map(scene=><SceneBackdrop key={scene.from} scene={scene} t={t}/>)}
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
</AbsoluteFill>;

return {Video,SafeVideo};
}
