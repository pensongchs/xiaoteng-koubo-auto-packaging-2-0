import React from "react";
import {interpolate} from "remotion";
import {C,CLAMP,DUR,EASE,GOLD_TEXT,R,SMOOTH,SURFACE,carouselIndex,enter,mix} from "./design";
import {Layout} from "./layout";
import {MgDef,numberOf} from "./semantics";
import {Badge} from "./ornaments";
import {Balance,GlyphIcon,Mark,VizArt} from "./mg";

export type Slide={text?:string;image?:string;video?:string;videoStart?:number;crop?:string;at:number;sourceText?:string;label?:string};
export {carouselIndex};
export type MediaFn=React.FC<{image?:string;video?:string;from:number;videoStart?:number;t:number;crop?:string;scale?:number;dy?:number}>;

const Sweep:React.FC<{t:number;at:number;radius?:number}>=({t,at,radius=R.card})=>{
  const p=interpolate(t,[at,at+DUR.glint],[0,1],{...CLAMP,easing:EASE.move});
  if(p<=0||p>=1)return null;
  return <div style={{position:"absolute",inset:0,borderRadius:radius,overflow:"hidden",pointerEvents:"none",mixBlendMode:"screen"}}>
    <div style={{position:"absolute",top:-40,bottom:-40,width:"46%",left:`${mix(-60,130,p)}%`,transform:"skewX(-18deg)",background:"linear-gradient(90deg,transparent,rgba(255,244,214,.34) 50%,transparent)"}}/>
  </div>;
};

// 大卡片壳：黑金玻璃、柔光阴影，无描边框；扫光只上大卡片。
export const GlassShell:React.FC<{w:number;h:number;t:number;at:number;tone?:"glass"|"gold";radius?:number;style?:React.CSSProperties;glint?:boolean;children?:React.ReactNode}>=({w,h,t,at,tone="glass",radius=R.card,style,glint=true,children})=>{
  const p=enter(t,at,.6,EASE.out),o=enter(t,at,.32);
  return <div style={{position:"relative",width:w,height:h,borderRadius:radius,overflow:"hidden",...SURFACE[tone],opacity:o,transform:`translate3d(0,${(1-p)*36}px,0) scale(${mix(.94,1,p)})`,...style}}>
    {children}
    {glint&&<Sweep t={t} at={at+.45} radius={radius}/>}
  </div>;
};

const PhotoWell:React.FC<{Media:MediaFn;slide:Slide;from:number;t:number;at:number;style?:React.CSSProperties;dim?:number}>=({Media,slide,from,t,at,style,dim=0})=>
  <div style={{position:"absolute",overflow:"hidden",...style}}>
    <div style={{position:"absolute",inset:-24,filter:`saturate(${mix(.95,.7,dim)}) brightness(${mix(1,.72,dim)}) sepia(.08)`}}>
      <Media image={slide.image} video={slide.video} videoStart={slide.videoStart} from={from} t={t} crop={slide.crop} scale={1.12-enter(t,at,6,EASE.move)*.08} dy={(1-enter(t,at,.7))*-20}/>
    </div>
  </div>;

const VizMod:React.FC<{def?:MgDef;t:number;at:number;size:number;text?:string;style?:React.CSSProperties}>=({def,t,at,size,text,style})=>{
  if(!def)return null;
  const n=text?numberOf(text):undefined,minutes=text?.match(/(\d+)\s*分钟/),ratio=n?.ratio??(minutes?Math.min(1,Number(minutes[1])/60):undefined);
  const p=enter(t,at,.55,EASE.out);
  return <div style={{width:size,height:size,opacity:p,transform:`scale(${mix(.86,1,p)})`,flexShrink:0,...style}}>
    <VizArt kind={def.viz} t={t} at={at} w={size} h={size} opts={def.opts} ratio={ratio} glyph={def.glyph}/>
  </div>;
};

const gradient=(fill:string):React.CSSProperties=>({backgroundImage:fill,WebkitBackgroundClip:"text",backgroundClip:"text",color:"transparent",WebkitTextFillColor:"transparent"});

// 数据大卡：实景占主体，原文数字/关键词放大，MG 元素作为卡内模块（不再用小方块散落）。
export const DataHero:React.FC<{
  L:Layout;fs:(n:number)=>number;t:number;at:number;from:number;Media:MediaFn;
  media:Slide;items:{text:string;at:number}[];def?:MgDef;Words:React.FC<{text:string;t:number;at:number;fill?:string}>;
}>=({L,fs,t,at,from,Media,media,items,def,Words})=>{
  const [x,y,w,h]=L.hero,land=L.aspect==="16:9",[sx,sy,sw,sh]=L.typeSide;
  const last=items[items.length-1],num=last?numberOf(last.text):undefined;
  const viz=Math.round(fs(land?260:240));
  return <div data-layout="data-hero" style={{position:"absolute",left:x,top:y}}>
    <GlassShell w={w} h={h} t={t} at={at} tone="gold">
      <PhotoWell Media={Media} slide={media} from={from} t={t} at={at} style={{left:sx-x,top:sy-y,width:sw,height:sh,borderRadius:20}}/>
      <div style={{position:"absolute",left:land?28:28,top:land?36:sy-y+sh+16,width:land?L.typeTextW:w-56,bottom:28,display:"flex",flexDirection:"column",justifyContent:land?"center":"flex-start"}}>
        {items.map((item,i)=>{
          const dim=items[i+1]?enter(t,items[i+1].at,DUR.focus,EASE.move):0,main=i===items.length-1;
          if(t<item.at)return null;
          return <div key={i} style={{display:"flex",alignItems:"center",gap:18,marginBottom:main?8:6,opacity:mix(1,.45,dim),transform:`scale(${mix(1,.88,dim)})`,transformOrigin:"0 50%"}}>
            <div style={{fontSize:fs(main? (item.text.length>5?72:96) : 52),lineHeight:1.1,letterSpacing:-2,filter:"drop-shadow(0 12px 26px rgba(0,0,0,.55))"}}>
              <Words text={item.text} t={t} at={item.at} fill={main?GOLD_TEXT:undefined}/>
            </div>
          </div>;
        })}
      </div>
      <VizMod def={def} t={t} at={at+.35} size={viz} text={last?.text} style={{position:"absolute",left:land?28:undefined,right:land?undefined:28,bottom:28}}/>
    </GlassShell>
  </div>;
};

// 对照大卡：一张卡里左右/上下两块实景，不用翻转转场。
export const CompareHero:React.FC<{
  L:Layout;fs:(n:number)=>number;t:number;aAt:number;bAt:number;from:number;Media:MediaFn;
  a:Slide;b?:Slide;balance?:boolean;marks?:boolean[];
  Words:React.FC<{text:string;t:number;at:number;fill?:string}>;
}>=({L,fs,t,aAt,bAt,from,Media,a,b,balance,marks,Words})=>{
  const [x,y,w,h]=L.hero,row=L.compare.dir==="row";
  const pa=enter(t,aAt,.55,EASE.out),pb=enter(t,bAt,.6,EASE.out),strike=enter(t,bAt+.18,.42,EASE.move),dim=enter(t,bAt,DUR.focus,EASE.move);
  const gap=16,aw=row?(w-48-gap)/2:w-48,ah=row?h-48:(h-48-gap)/2;
  const Face:React.FC<{slide:Slide;at:number;left:number;top:number;ww:number;hh:number;now:boolean;label:string;ok?:boolean}>=({slide,at,left,top,ww,hh,now,label,ok})=>
    <div style={{position:"absolute",left,top,width:ww,height:hh,borderRadius:22,overflow:"hidden",opacity:enter(t,at,.3)}}>
      <PhotoWell Media={Media} slide={slide} from={from} t={t} at={at} dim={now?0:dim*.8} style={{inset:0}}/>
      <div style={{position:"absolute",inset:0,background:now?"linear-gradient(180deg,rgba(14,11,8,.15),rgba(14,11,8,.15) 40%,rgba(14,11,8,.82))":"linear-gradient(180deg,rgba(14,11,8,.2),rgba(14,11,8,.75))"}}/>
      <div style={{position:"absolute",left:22,top:18,padding:"6px 14px",borderRadius:999,background:now?"rgba(232,194,122,.2)":"rgba(255,255,255,.08)",color:now?C.gold:C.inkDim,fontSize:fs(24),fontWeight:700}}>{label}</div>
      {ok!==undefined&&<div style={{position:"absolute",right:18,top:16}}><Mark t={t} at={at+.2} ok={ok} size={fs(52)}/></div>}
      <div style={{position:"absolute",left:22,right:22,bottom:22,fontSize:fs(now?72:56),lineHeight:1.1}}>
        <div style={{position:"relative",display:"inline-block"}}>
          <Words text={slide.text||""} t={t} at={at+.08} fill={now?GOLD_TEXT:undefined}/>
          {!now&&<div style={{position:"absolute",left:-4,right:-4,top:"54%",height:5,borderRadius:5,background:C.wine,transformOrigin:"0 50%",transform:`scaleX(${strike})`}}/>}
        </div>
      </div>
    </div>;
  return <div data-layout="compare-hero" style={{position:"absolute",left:x,top:y}}>
    <GlassShell w={w} h={h} t={t} at={aAt}>
      {t>=aAt&&<Face slide={a} at={aAt} left={24} top={24} ww={aw} hh={ah} now={false} label={a.label||"以前"} ok={marks?false:undefined}/>}
      {b&&t>=bAt&&<Face slide={b} at={bAt} left={row?24+aw+gap:24} top={row?24:24+ah+gap} ww={row?w-48-aw-gap:aw} hh={ah} now label={b.label||"现在"} ok={marks?true:undefined}/>}
      {balance&&b&&<div style={{position:"absolute",left:(w/2)-fs(80),top:row?h-fs(110): (h/2)-fs(40),zIndex:2}}><Balance t={t} aAt={aAt} bAt={bAt} w={fs(160)}/></div>}
    </GlassShell>
  </div>;
};

// 实景重点大卡：视频/图片铺满卡片，底部关键词，可附一块大号信息图形。
export const MediaHero:React.FC<{
  L:Layout;fs:(n:number)=>number;t:number;at:number;from:number;Media:MediaFn;
  media:Slide;text?:string;def?:MgDef;Words:React.FC<{text:string;t:number;at:number;fill?:string}>;
}>=({L,fs,t,at,from,Media,media,text,def,Words})=>{
  const [x,y,w,h]=L.hero,zoom=enter(t,at,.7,EASE.out);
  return <div data-layout="media-hero" style={{position:"absolute",left:x,top:y}}>
    <GlassShell w={w} h={h} t={t} at={at}>
      <PhotoWell Media={Media} slide={media} from={from} t={t} at={at} style={{inset:0}}/>
      <div style={{position:"absolute",inset:0,background:L.aspect==="16:9"?"linear-gradient(90deg,rgba(12,10,8,.55),rgba(12,10,8,.05) 50%,rgba(12,10,8,.4)),linear-gradient(180deg,rgba(12,10,8,.2),transparent 30%,rgba(12,10,8,.78))":"linear-gradient(180deg,rgba(12,10,8,.2),transparent 36%,rgba(12,10,8,.82))"}}/>
      {text&&<div style={{position:"absolute",left:36,right:36,bottom:32,display:"flex",alignItems:"center",gap:20}}>
        <div style={{fontSize:fs(text.length>5?72:92),lineHeight:1.1,letterSpacing:-2,transform:`scale(${mix(1.16,1,zoom)})`,transformOrigin:"0 60%",filter:"drop-shadow(0 10px 24px rgba(0,0,0,.6))"}}>
          <Words text={text} t={t} at={at} fill={GOLD_TEXT}/>
        </div>
        <VizMod def={def} t={t} at={at+.3} size={fs(200)} text={text}/>
      </div>}
    </GlassShell>
  </div>;
};

const SlideFace:React.FC<{slide:Slide;t:number;at:number;from:number;Media:MediaFn;fs:(n:number)=>number;i:number;active:boolean;Words:React.FC<{text:string;t:number;at:number;fill?:string}>;def?:MgDef}>=({slide,t,at,from,Media,fs,i,active,Words,def})=>
  <>
    <PhotoWell Media={Media} slide={slide} from={from} t={t} at={at} dim={active?0:.45} style={{inset:0}}/>
    <div style={{position:"absolute",inset:0,background:"linear-gradient(180deg,rgba(14,11,8,.12),transparent 30%,rgba(14,11,8,.88))"}}/>
    <div style={{position:"absolute",left:20,top:20}}><Badge n={i+1} t={t} at={at} size={fs(48)}/></div>
    {slide.text&&<div style={{position:"absolute",left:24,right:24,bottom:28,display:"flex",alignItems:"flex-end",justifyContent:"space-between",gap:12}}>
      <div style={{fontSize:fs(active?64:48),lineHeight:1.1,filter:"drop-shadow(0 8px 18px rgba(0,0,0,.6))"}}><Words text={slide.text} t={t} at={at+.08} fill={active?GOLD_TEXT:undefined}/></div>
      {active&&def&&<VizMod def={def} t={t} at={at+.25} size={fs(140)} text={slide.text}/>}
    </div>}
  </>;

// 图片卡片轮播：透视、近大远小、远处虚化变暗，焦点卡居中放大，SMOOTH 推移。
export const ImageCarousel:React.FC<{
  L:Layout;fs:(n:number)=>number;t:number;from:number;Media:MediaFn;slides:Slide[];
  Words:React.FC<{text:string;t:number;at:number;fill?:string}>;defFor?:(s:Slide)=>MgDef|undefined;
}>=({L,fs,t,from,Media,slides,Words,defFor})=>{
  const [x,y,w,h]=L.hero,{w:cw,h:ch,step,side}=L.carousel;
  const ats=slides.map(s=>s.at),k=carouselIndex(ats,t),cx=w/2,cy=h/2;
  const vis=slides.map((d,i)=>({d,i,pos:i-k})).filter(c=>Math.abs(c.pos)<1.95).sort((a,b)=>Math.abs(b.pos)-Math.abs(a.pos));
  const enterAt=slides[0]?.at??from;
  return <div data-layout="carousel" style={{position:"absolute",left:x,top:y,width:w,height:h,perspective:1800,perspectiveOrigin:"50% 50%"}}>
    {vis.map(({d,i,pos})=>{
      const a=Math.abs(pos),sg=Math.sign(pos)||1,a1=Math.min(a,1);
      const dx=sg*(step*a1+Math.max(0,a-1)*step*.5);
      const rot=-sg*(a1*34+Math.sin(Math.PI*a1)*22);
      const sc=1-(1-side)*a1,z=-a1*260,o=enter(t,enterAt,.4)*(a<=1?1:Math.max(0,1-(a-1)/.9));
      const blur=a1*5,bright=1-.5*a1;
      return <div key={i} style={{position:"absolute",left:cx-cw/2,top:cy-ch/2,width:cw,height:ch,zIndex:20-Math.round(a*10),opacity:o,
        transform:`translateX(${dx}px) translateZ(${z}px) rotateY(${rot}deg) scale(${sc})`,
        filter:`brightness(${bright}) saturate(${1-.28*a1}) blur(${blur}px)`,transformStyle:"preserve-3d",
        borderRadius:R.card,overflow:"hidden",boxShadow:SURFACE.gold.boxShadow}}>
        <div style={{position:"absolute",inset:0,...(i===Math.round(k)?SURFACE.gold:SURFACE.glass),borderRadius:R.card}}/>
        <SlideFace slide={d} t={t} at={d.at} from={from} Media={Media} fs={fs} i={i} active={a<.35} Words={Words} def={defFor?.(d)}/>
        {a<.2&&<Sweep t={t} at={d.at+.4}/>}
      </div>;
    })}
  </div>;
};

// 纵深隧道：后方卡片缩小虚化，焦点卡推向镜头后由下一张接住。
export const DepthTunnel:React.FC<{
  L:Layout;fs:(n:number)=>number;t:number;from:number;Media:MediaFn;slides:Slide[];
  Words:React.FC<{text:string;t:number;at:number;fill?:string}>;defFor?:(s:Slide)=>MgDef|undefined;
}>=({L,fs,t,from,Media,slides,Words,defFor})=>{
  const [x,y,w,h]=L.hero,cw=w*0.86,ch=h*0.78,ox=(w-cw)/2,oy0=(h-ch)/2+40;
  const ats=slides.map(s=>s.at),k=carouselIndex(ats,t,.75),enterAt=slides[0]?.at??from;
  const vis=slides.map((d,i)=>({d,i,pos:i-k})).filter(c=>c.pos>-0.25&&c.pos<2.4).sort((a,b)=>b.pos-a.pos);
  return <div data-layout="tunnel" style={{position:"absolute",left:x,top:y,width:w,height:h,perspective:1400,transformStyle:"preserve-3d"}}>
    {vis.map(({d,i,pos})=>{
      const a=Math.max(0,pos),sc=1-a*.24,oy=-a*150,o=enter(t,enterAt,.4)*Math.max(0,1-a*.18);
      const passing=pos<0,out=passing?SMOOTH(-pos/.8):0;
      return <div key={i} style={{position:"absolute",left:ox,top:oy0,width:cw,height:ch,zIndex:20-i,opacity:o*(1-out),
        transform:`translateY(${oy+out*80}px) scale(${sc*(1-out*.06)})`,
        borderRadius:R.card,overflow:"hidden",boxShadow:SURFACE.gold.boxShadow}}>
        <div style={{position:"absolute",inset:0,...SURFACE.glass}}/>
        <SlideFace slide={d} t={t} at={d.at} from={from} Media={Media} fs={fs} i={i} active={Math.abs(pos)<.35} Words={Words} def={defFor?.(d)}/>
        {a>.05&&<div style={{position:"absolute",inset:0,background:`rgba(8,6,4,${.25+a*.25})`,pointerEvents:"none"}}/>}
        {Math.abs(pos)<.2&&<Sweep t={t} at={d.at+.4}/>}
      </div>;
    })}
  </div>;
};

// 真人包装用的宽金句卡（落在 overlay 区，不压脸）。
export const QuoteBar:React.FC<{
  box:number[];fs:(n:number)=>number;t:number;items:{text:string;at:number;ok?:boolean}[];
  Words:React.FC<{text:string;t:number;at:number;fill?:string}>;
}>=({box:[x,y,w,h],fs,t,items,Words})=>{
  const at=items[0]?.at??0;
  return <div data-layout="quote-bar" style={{position:"absolute",left:x,top:y}}>
    <GlassShell w={w} h={h} t={t} at={at} tone="gold" radius={R.card}>
      <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"space-evenly",padding:"10px 24px"}}>
        {items.map((item,i)=>t>=item.at&&<div key={i} style={{display:"flex",alignItems:"center",gap:16,opacity:enter(t,item.at,.3),transform:`translateY(${(1-enter(t,item.at,.55,EASE.back))*20}px)`}}>
          {item.ok!==undefined&&<Mark t={t} at={item.at+.1} ok={item.ok} size={fs(56)}/>}
          <div style={{fontSize:fs(item.text.length>5?48:60),lineHeight:1.1}}><Words text={item.text} t={t} at={item.at+.04} fill={item.ok===false?undefined:GOLD_TEXT}/></div>
        </div>)}
      </div>
    </GlassShell>
  </div>;
};
