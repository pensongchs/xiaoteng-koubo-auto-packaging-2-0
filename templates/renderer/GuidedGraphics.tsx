import React from "react";
import {AbsoluteFill,Img,interpolate} from "remotion";
import {C,CLAMP,DUR,EASE,GOLD_TEXT,INK_TEXT,SMOOTH,enter,mix,rgba} from "./design";
import {GlyphIcon,Mark,ToneCtx,VizArt} from "./mg";
import {CountText} from "./ornaments";
import {negative,numberOf,textWidth} from "./rules.mjs";
import type {Box,Tone} from "./rules.mjs";
import type {Glyph,Viz} from "./semantics";

export type GuidedVisual="flow"|"merge"|"parallel"|"note"|"device"|"footage"|"kinetic"|"callout"|"stat"|"stamp"|"ledger"|"board";
export type GuidedAnchor="left"|"right"|"split"|"shoulder-left"|"shoulder-right"|"board";
export type BoardTheme="gold"|"paper";
export type FootageCamera="push"|"pull"|"track";

type Cue={text:string;at:number;glyph?:Glyph;label?:string;sourceText?:string};
type Props={
  visual:GuidedVisual;
  anchor?:GuidedAnchor;
  boardTheme?:BoardTheme;
  title?:string;
  image?:string;
  boxes:Box[];
  t:number;
  start:number;
  end:number;
  tone:Tone;
  cues:Cue[];
};

const fit=(text:string,max:number,width:number)=>Math.max(20,Math.min(max,Math.floor(width/Math.max(textWidth(text,1),1))));
const gradText=(fill:string):React.CSSProperties=>({backgroundImage:fill,WebkitBackgroundClip:"text",backgroundClip:"text",color:"transparent",WebkitTextFillColor:"transparent"});

const GLYPH_VIZ:Partial<Record<Glyph,Viz>>={
  doc:"checklist",
  bank:"donut",
  receipt:"bars",
  stamp:"stamp",
  search:"radius",
  building:"floors",
  house:"plan",
  clock:"hourglass",
  calendar:"calendar",
  up:"area",
  down:"area",
  car:"distance",
  pin:"radius",
  stairs:"steps",
  family:"split",
  star:"stars",
};

const SweepBeam:React.FC<{t:number;at:number;tone:Tone;radius?:number}>=({t,at,tone,radius=24})=>{
  const p=interpolate(t,[at,at+DUR.glint*1.05],[0,1],{...CLAMP,easing:EASE.move});
  if(p<=0||p>=1)return null;
  const hi=tone.glow.map(v=>Math.round(v+(255-v)*.68));
  return <div style={{position:"absolute",inset:0,borderRadius:radius,overflow:"hidden",pointerEvents:"none",mixBlendMode:"screen"}}>
    <div style={{position:"absolute",top:-50,bottom:-50,width:"42%",left:`${mix(-58,132,p)}%`,transform:"skewX(-20deg)",background:`linear-gradient(90deg,transparent,${rgba(hi,.32)} 48%,${rgba([255,255,255],.18)} 52%,transparent)`}}/>
  </div>;
};

const SmartText:React.FC<{text:string;t:number;at:number;fill:string;style?:React.CSSProperties}>=({text,t,at,fill,style})=>{
  const n=numberOf(text);
  if(n&&!(n as {chinese?:boolean}).chinese){
    return <span style={{display:"inline-block",whiteSpace:"nowrap",...style}}><CountText text={text} t={t} at={at} fill={fill}/></span>;
  }
  return <span style={{display:"inline-block",whiteSpace:"nowrap",...gradText(fill),...style}}>{text}</span>;
};

const IconBadge:React.FC<{glyph?:Glyph;size:number;color:string;glow:readonly number[];active?:boolean;t:number;light?:boolean}>=({glyph,size,color,glow,active=true,t,light=false})=>{
  const pulse=active?1+Math.sin(t*3.2)*.035:1;
  const box=Math.round(size*1.65);
  return <div style={{
    width:box,height:box,borderRadius:Math.round(box*.3),display:"grid",placeItems:"center",flexShrink:0,position:"relative",
    background:light
      ?`linear-gradient(145deg,${rgba(glow,active?.26:.14)},rgba(248,243,234,.96))`
      :`linear-gradient(145deg,${rgba(glow,active?.34:.18)},rgba(22,18,14,.78) 68%,rgba(12,10,8,.92))`,
    boxShadow:light
      ?`0 10px 22px -8px rgba(40,30,16,.18),inset 0 1px 0 rgba(255,255,255,.9)`
      :active
        ?`0 10px 24px -8px rgba(0,0,0,.65),0 0 22px ${rgba(glow,.3)},inset 0 1px 0 ${rgba(glow,.55)}`
        :`0 6px 14px -6px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.16)`,
    border:`1px solid ${rgba(glow,active?.52:.22)}`,
    transform:`scale(${pulse})`,
  }}>
    {glyph
      ?<GlyphIcon name={glyph} size={size} color={color} style={{filter:light?undefined:`drop-shadow(0 0 8px ${rgba(glow,.55)})`}}/>
      :<div style={{width:size*.42,height:size*.42,borderRadius:"50%",background:color,boxShadow:`0 0 12px ${color}`}}/>}
  </div>;
};

const CardShell:React.FC<{
  tone:Tone;t:number;start:number;radius?:number;footage?:boolean;autoHeight?:boolean;padding?:string;style?:React.CSSProperties;children:React.ReactNode;
}>=({tone,t,start,radius=24,footage=false,autoHeight=false,padding="24px 26px",style,children})=>{
  const glow=tone.glow;
  const breath=.86+.14*Math.sin((t-start)*1.7);
  return <div style={{
    position:"relative",width:"100%",height:autoHeight?"auto":"100%",borderRadius:radius,boxSizing:"border-box",padding,overflow:"hidden",
    background:footage
      ?`linear-gradient(148deg,rgba(24,20,16,.88) 0%,rgba(15,13,11,.93) 62%,rgba(10,9,8,.96) 100%)`
      :`linear-gradient(152deg,${tone.card[0]} 0%,${tone.card[1]} 54%,${tone.card[2]} 100%)`,
    border:`1px solid ${rgba(glow,footage?.26:.32)}`,
    boxShadow:`0 28px 60px -18px rgba(0,0,0,.74),0 10px 24px -8px rgba(0,0,0,.48),0 0 38px ${rgba(glow,footage?.14:.18)},inset 0 1px 0 ${rgba(glow,.42)}`,
    ...style,
  }}>
    <div style={{position:"absolute",left:-60,top:-70,width:280,height:240,borderRadius:"50%",background:`radial-gradient(circle,${rgba(glow,.22*breath)},transparent 70%)`,pointerEvents:"none"}}/>
    <div style={{position:"absolute",right:-70,bottom:-80,width:260,height:220,borderRadius:"50%",background:`radial-gradient(circle,${rgba(glow,.14*breath)},transparent 72%)`,pointerEvents:"none"}}/>
    <div style={{position:"absolute",left:28,right:28,top:0,height:2,background:`linear-gradient(90deg,transparent,${rgba(glow,.72)} 35%,${rgba([255,255,255],.65)} 50%,${rgba(glow,.55)} 65%,transparent)`,pointerEvents:"none"}}/>
    {children}
    <SweepBeam t={t} at={start+.32} tone={tone} radius={radius}/>
  </div>;
};

const CardHeader:React.FC<{title?:string;tone:Tone;t:number;start:number;maxWidth:number;compact?:boolean}>=({title,tone,t,start,maxWidth,compact=false})=>{
  if(!title)return null;
  const p=enter(t,start+.05,.46,EASE.out);
  const dotPulse=.7+.3*Math.sin((t-start)*4);
  const size=fit(title,compact?27:31,maxWidth-48);
  return <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:compact?12:18,opacity:p,transform:`translate3d(0,${(1-p)*10}px,0)`}}>
    <div style={{width:10,height:10,borderRadius:"50%",background:tone.hi,boxShadow:`0 0 ${10+6*dotPulse}px ${tone.a}`,flexShrink:0}}/>
    <div style={{width:Math.max(18,28*p),height:3,borderRadius:99,background:`linear-gradient(90deg,${tone.hi},${rgba(tone.glow,.25)})`,flexShrink:0}}/>
    <div style={{fontSize:size,fontWeight:900,letterSpacing:1.2,lineHeight:1.15,...gradText(tone.text),filter:"drop-shadow(0 4px 12px rgba(0,0,0,.45))"}}>{title}</div>
  </div>;
};

// 全屏 MG 解释画布（跳出客厅背景，支持暖黑金 & 暖米白纸感双主题，内容严格落在安全区内、人物缩右上圆窗）
export const GuidedBoard:React.FC<{
  theme?:BoardTheme;title?:string;box:Box;t:number;from:number;to:number;start:number;end:number;tone:Tone;cues:Cue[];
}>=({theme="gold",title,box:[bx,by,bw,bh],t,from,to,start,end,tone,cues})=>{
  const inP=SMOOTH((t-from+.18)/.44);
  const outP=1-SMOOTH((t-to+.06)/.54);
  const vis=inP*outP;
  if(vis<=.001)return null;

  const paper=theme==="paper";
  const clipPct=Math.round(mix(100,0,inP));
  const breath=.88+.12*Math.sin((t-from)*1.4);
  const iceGlow=[120,172,236] as const;
  const inkMain=paper?"#1C1712":C.ink;
  const inkSub=paper?"rgba(48,38,26,.72)":"rgba(246,242,234,.72)";
  const accentCol=paper?"#B46B22":tone.hi;
  const accentGlow=paper?([196,124,46] as const):tone.glow;
  const count=Math.max(1,cues.length);
  let activeIdx=0;
  cues.forEach((c,i)=>{if(t>=c.at)activeIdx=i;});

  const headP=enter(t,start+.04,.46,EASE.out);
  const flashP=interpolate(t,[from-.1,from+.38],[0,1],{...CLAMP,easing:EASE.move});
  const flashOp=Math.sin(flashP*Math.PI)*.36;

  // 横向宽幅步骤卡片布局
  const gap=count===3?34:42;
  const cardW=Math.floor((bw-gap*(count-1))/count);
  const stageTop=title?148:40;
  const cardH=Math.min(460,bh-stageTop-36);
  const lineY=by+stageTop+Math.round(cardH*.44);

  return <ToneCtx.Provider value={tone}><AbsoluteFill style={{
    opacity:vis,overflow:"hidden",
    clipPath:inP<.99?`polygon(0 0, ${100-clipPct}% 0, ${Math.max(0,108-clipPct)}% 100%, 0 100%)`:undefined,
    background:paper
      ?"radial-gradient(1200px 800px at 18% 12%,rgba(232,190,126,.22),transparent 62%),radial-gradient(900px 700px at 85% 88%,rgba(156,196,240,.14),transparent 64%),linear-gradient(160deg,#FAF6EE 0%,#F2EADF 56%,#E9DFD0 100%)"
      :`radial-gradient(1100px 760px at 18% 12%,${rgba(tone.glow,.22*breath)},transparent 62%),radial-gradient(960px 820px at 84% 88%,rgba(120,172,236,.12),transparent 62%),linear-gradient(160deg,#1E1A15 0%,#13100D 55%,#0C0A08 100%)`,
  }}>
    {/* 柔和大光球装饰背景，纯径向渐变零卡顿 */}
    <div style={{position:"absolute",left:-140,top:-160,width:680,height:680,borderRadius:"50%",background:`radial-gradient(circle,${rgba(accentGlow,paper?.14:.18)},transparent 68%)`,transform:`translate3d(${Math.sin(t*.3)*24}px,${Math.cos(t*.25)*16}px,0)`}}/>
    <div style={{position:"absolute",right:-120,bottom:-180,width:620,height:620,borderRadius:"50%",background:`radial-gradient(circle,${rgba(iceGlow,paper?.12:.14)},transparent 68%)`,transform:`translate3d(${Math.cos(t*.25)*20}px,${Math.sin(t*.2)*14}px,0)`}}/>

    {/* 主安全内容区（完全避开右上角人物圆窗与底部字幕） */}
    <div style={{position:"absolute",left:bx,top:by,width:bw,height:bh}}>
      {/* 顶部画布大标题 */}
      {title&&<div style={{opacity:headP,transform:`translate3d(0,${(1-headP)*22}px,0)`}}>
        <div style={{display:"inline-flex",alignItems:"center",gap:10,padding:"6px 16px",borderRadius:99,marginBottom:14,background:rgba(accentGlow,paper?.14:.2),border:`1px solid ${rgba(accentGlow,.38)}`,color:accentCol,fontSize:20,fontWeight:800,letterSpacing:1.6}}>
          <span style={{width:8,height:8,borderRadius:"50%",background:accentCol}}/>
          核心逻辑拆解
        </div>
        <div style={{fontSize:fit(title,66,bw-40),fontWeight:900,lineHeight:1.12,letterSpacing:-.5,color:inkMain,...(paper?{}:gradText(INK_TEXT)),filter:paper?"none":"drop-shadow(0 8px 20px rgba(0,0,0,.5))"}}>
          {title}
        </div>
        <div style={{marginTop:12,width:Math.round(140*headP),height:5,borderRadius:99,background:`linear-gradient(90deg,${accentCol},${rgba(accentGlow,.15)})`}}/>
      </div>}

      {/* 节点间动态连接流光线 + 实时脉冲光球 */}
      {count>1&&<svg width={bw} height={bh} style={{position:"absolute",inset:0,pointerEvents:"none",overflow:"visible"}}>
        {cues.slice(1).map((cue,idx)=>{
          const draw=enter(t,cue.at-.08,.48,EASE.out);
          const x1=(idx+1)*cardW+idx*gap+2;
          const x2=x1+gap-4;
          const y=stageTop+Math.round(cardH*.48);
          const ph=((t-cue.at)*1.5)%1;
          const px=mix(x1,x2,ph<0?0:ph);
          return <g key={idx} opacity={draw}>
            <line x1={x1} y1={y} x2={x2} y2={y} stroke={rgba(accentGlow,.28)} strokeWidth={6} strokeLinecap="round"/>
            <line x1={x1} y1={y} x2={mix(x1,x2,draw)} y2={y} stroke={accentCol} strokeWidth={3} strokeLinecap="round"/>
            {draw>.8&&<circle cx={px} cy={y} r={5} fill={paper?accentCol:"#fff"}/>}
          </g>;
        })}
      </svg>}

      {/* 横向排开的动态信息节点大卡 */}
      {cues.map((cue,i)=>{
        const p=enter(t,cue.at,.52,EASE.back);
        const soft=enter(t,cue.at,.38,EASE.out);
        const isLast=i===count-1;
        const isCur=activeIdx===i;
        const cx=i*(cardW+gap);
        const vizKind:Viz=GLYPH_VIZ[cue.glyph||"doc"]||(i===0?"radius":i===1?"checklist":"bars");
        const vizSize=Math.min(168,Math.round(cardW*.42));
        const gl=i===1&&!isLast?iceGlow:accentGlow;
        const col=i===1&&!isLast?(paper?"#2F639D":C.iceHi):accentCol;
        const cardBg=paper
          ?isLast&&isCur
            ?"linear-gradient(155deg,#FFFDF9 0%,#F8EFE0 100%)"
            :"linear-gradient(155deg,#FFFFFF 0%,#F7F2E9 100%)"
          :isLast&&isCur
            ?`linear-gradient(152deg,${rgba(tone.glow,.34)} 0%,rgba(34,27,18,.95) 60%,rgba(18,14,10,.98) 100%)`
            :`linear-gradient(152deg,${rgba(gl,isCur?.24:.12)} 0%,rgba(26,22,18,.9) 58%,rgba(14,12,10,.95) 100%)`;

        return <div key={i} style={{
          position:"absolute",left:cx,top:stageTop,width:cardW,height:cardH,borderRadius:28,padding:"26px 26px 28px",boxSizing:"border-box",overflow:"hidden",
          display:"flex",flexDirection:"column",justifyContent:"space-between",
          background:cardBg,
          border:`1.5px solid ${rgba(gl,isCur?(paper?.62:.6):(paper?.24:.2))}`,
          boxShadow:paper
            ?isCur?`0 24px 48px -16px rgba(60,42,18,.22),0 0 0 1px ${rgba(gl,.2)}`:"0 14px 32px -14px rgba(60,42,18,.12)"
            :isCur?`0 28px 56px -16px rgba(0,0,0,.78),0 0 36px ${rgba(gl,.24)},inset 0 1px 0 ${rgba(gl,.5)}`:"0 16px 34px -14px rgba(0,0,0,.6)",
          opacity:soft*(isCur?1:.8),
          transform:`translate3d(0,${(1-p)*36+(isCur?-8:0)}px,0) scale(${mix(.92,isCur?1.02:1,p)})`,
        }}>
          {/* 顶部序号 + 徽标 */}
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
            <div style={{padding:"6px 14px",borderRadius:99,background:rgba(gl,paper?.16:.22),color:col,fontSize:20,fontWeight:900,letterSpacing:1}}>0{i+1}</div>
            <IconBadge glyph={cue.glyph} size={26} color={col} glow={gl} active={isCur} t={t} light={paper}/>
          </div>

          {/* 中央实时矢量信息图形（米白纸感底配深暖炭高对比图标井，让矢量动画清晰锐利） */}
          <div style={{display:"grid",placeItems:"center",height:vizSize+12}}>
            <div style={{
              width:vizSize,height:vizSize,borderRadius:24,display:"grid",placeItems:"center",padding:16,boxSizing:"border-box",
              background:paper
                ?`radial-gradient(120% 100% at 30% 10%,rgba(54,44,34,.95),rgba(24,20,16,.98) 76%)`
                :`radial-gradient(circle,${rgba(gl,.22)},rgba(14,12,10,.72))`,
              border:`1.5px solid ${rgba(gl,paper?.45:.26)}`,
              boxShadow:paper?`0 14px 28px -10px rgba(42,30,14,.32),inset 0 1px 0 rgba(255,244,225,.2)`:undefined,
            }}>
              <VizArt kind={vizKind} t={t} at={cue.at} w={vizSize-32} h={vizSize-32} ratio={numberOf(cue.text)?.ratio} glyph={cue.glyph||"doc"}/>
            </div>
          </div>

          {/* 底部核心文字结论 */}
          <div>
            <div style={{fontSize:fit(cue.text,48,cardW-52),fontWeight:900,lineHeight:1.15,textAlign:"center",color:inkMain}}>
              {paper
                ?<span>{cue.text}</span>
                :<SmartText text={cue.text} t={t} at={cue.at} fill={isLast?GOLD_TEXT:INK_TEXT}/>}
            </div>
            <div style={{marginTop:14,height:5,borderRadius:99,background:paper?"rgba(28,23,18,.08)":"rgba(255,255,255,.08)",overflow:"hidden"}}>
              <div style={{width:`${mix(20,100,enter(t,cue.at+.1,.65,EASE.out))}%`,height:"100%",borderRadius:99,background:`linear-gradient(90deg,${rgba(gl,.45)},${col})`}}/>
            </div>
          </div>

          {!paper&&<SweepBeam t={t} at={cue.at+.14} tone={tone} radius={28}/>}
        </div>;
      })}
    </div>

    {/* 切入暖金掠光 */}
    {flashOp>.01&&<AbsoluteFill style={{pointerEvents:"none",mixBlendMode:paper?"soft-light":"screen",opacity:flashOp}}>
      <div style={{position:"absolute",top:-120,bottom:-120,width:"38%",left:`${mix(-45,125,flashP)}%`,transform:"skewX(-18deg)",background:`linear-gradient(90deg,transparent,${rgba(accentGlow,.55)} 48%,rgba(255,250,235,.5) 52%,transparent)`}}/>
    </AbsoluteFill>}
  </AbsoluteFill></ToneCtx.Provider>;
};

export const GuidedGraphic:React.FC<Props>=({visual,anchor="left",title,image,boxes,t,start,end,tone,cues})=>{
  // board 由 GuidedBoard 单独在背景层级渲染
  if(visual==="board")return null;
  const primaryBox=boxes[0];
  if(!primaryBox)return null;
  const [x,y,w,h]=primaryBox;
  const incoming=enter(t,start,.46,EASE.out);
  const leaving=1-interpolate(t,[end-.34,end],[0,1],{...CLAMP,easing:EASE.exit});
  const visibility=incoming*leaving;
  if(visibility<=.001)return null;

  const exitDy=(1-leaving)*-18;
  const enterScale=mix(.94,1,incoming)*mix(.97,1,leaving);
  const floatY=Math.sin((t-start)*1.4)*2.5*incoming;
  const localTimes=cues.map(c=>enter(t,c.at,.48,EASE.back));
  const localSoft=cues.map(c=>enter(t,c.at,.38,EASE.out));
  let activeIdx=0;
  cues.forEach((c,i)=>{if(t>=c.at)activeIdx=i;});

  const isRightSide=anchor==="right"||anchor==="shoulder-right";
  const slideDir=isRightSide?1:-1;
  const outer:React.CSSProperties={
    position:"absolute",left:x,top:y,width:w,height:h,opacity:visibility,
    transform:`translate3d(0,${(1-incoming)*24+exitDy+floatY}px,0) scale(${enterScale})`,
    transformOrigin:"50% 55%",
    fontWeight:800,
  };
  const iceGlow=[120,172,236] as const;

  // =========================================================================
  // 轻量级非卡片样式 A：kinetic（无框动态大字 / 金句爆字 + 荧光笔流光下划线）
  // =========================================================================
  if(visual==="kinetic"){
    const align=isRightSide?"flex-end":"flex-start";
    const textAlign=isRightSide?"right":"left";
    return <ToneCtx.Provider value={tone}><div style={{
      ...outer,
      display:"flex",flexDirection:"column",justifyContent:"center",alignItems:align,gap:16,
    }}>
      {title&&<div style={{
        position:"relative",display:"inline-flex",alignItems:"center",gap:10,padding:"6px 16px",borderRadius:99,
        background:`linear-gradient(135deg,${rgba(tone.glow,.28)},rgba(16,13,10,.78))`,
        border:`1px solid ${rgba(tone.glow,.48)}`,
        color:tone.hi,fontSize:22,fontWeight:900,letterSpacing:1.6,
        boxShadow:`0 8px 22px rgba(0,0,0,.45),0 0 20px ${rgba(tone.glow,.24)}`,
        opacity:enter(t,start,.35,EASE.out),
        transform:`translate3d(${(1-incoming)*slideDir*24}px,0,0)`,
      }}>
        <span style={{width:8,height:8,borderRadius:"50%",background:tone.hi,boxShadow:`0 0 10px ${tone.a}`}}/>
        {title}
      </div>}
      {cues.map((cue,i)=>{
        const p=localTimes[i],soft=localSoft[i];
        const lineP=enter(t,cue.at+.14,.55,EASE.out);
        const isMain=i===0;
        const size=fit(cue.text,isMain?82:54,w-12);
        return <div key={i} style={{
          position:"relative",textAlign,opacity:soft,
          transform:`translate3d(${(1-p)*slideDir*34}px,${(1-p)*14}px,0) scale(${mix(.86,1,p)})`,
          transformOrigin:isRightSide?"100% 50%":"0% 50%",
        }}>
          <div style={{
            fontSize:size,fontWeight:900,lineHeight:1.12,letterSpacing:-1,
            filter:`drop-shadow(0 4px 12px rgba(0,0,0,.92)) drop-shadow(0 14px 28px rgba(0,0,0,.65))`,
          }}>
            <SmartText text={cue.text} t={t} at={cue.at} fill={isMain?GOLD_TEXT:tone.text}/>
          </div>
          {/* 金色荧光笔流光下划带 */}
          {isMain&&<div style={{
            marginTop:8,height:8,borderRadius:99,marginLeft:isRightSide?"auto":0,
            width:`${Math.round(lineP*100)}%`,
            background:`linear-gradient(90deg,${tone.hi},${tone.a} 65%,${rgba(tone.glow,.2)})`,
            boxShadow:`0 0 18px ${rgba(tone.glow,.72)},0 4px 12px rgba(0,0,0,.55)`,
          }}/>}
        </div>;
      })}
    </div></ToneCtx.Provider>;
  }

  // =========================================================================
  // 轻量级非卡片样式 B：callout（无框悬浮大号立体动态图标 + 极简短标）
  // =========================================================================
  if(visual==="callout"){
    const mainCue=cues[0];
    const p=localTimes[0]??incoming;
    const soft=localSoft[0]??incoming;
    const ringPhase=((t-(mainCue?.at??start))*0.65)%1;
    const bob=Math.sin((t-start)*2.8)*6;
    const orbSize=116;
    return <ToneCtx.Provider value={tone}><div style={{
      ...outer,
      display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:14,
    }}>
      {/* 悬浮立体发光大图标 + 同心波纹 */}
      <div style={{position:"relative",width:orbSize,height:orbSize,display:"grid",placeItems:"center",transform:`translate3d(0,${bob}px,0) scale(${mix(.62,1,p)})`,opacity:soft}}>
        {[0,1].map(k=>{
          const ph=(ringPhase+k*.5)%1;
          return <div key={k} style={{
            position:"absolute",inset:-ph*36,borderRadius:"50%",
            border:`2px solid ${rgba(tone.glow,(1-ph)*.48)}`,
            opacity:1-ph,pointerEvents:"none",
          }}/>;
        })}
        <div style={{
          width:orbSize,height:orbSize,borderRadius:"50%",display:"grid",placeItems:"center",
          background:`radial-gradient(110% 100% at 30% 18%,${rgba(tone.glow,.55)},rgba(34,27,19,.92) 64%,rgba(14,12,10,.96) 100%)`,
          border:`2px solid ${rgba(tone.glow,.72)}`,
          boxShadow:`0 22px 44px -10px rgba(0,0,0,.8),0 0 36px ${rgba(tone.glow,.42)},inset 0 2px 0 rgba(255,250,235,.55)`,
        }}>
          <GlyphIcon name={mainCue?.glyph||"search"} size={56} color={tone.hi} style={{filter:`drop-shadow(0 0 12px ${rgba(tone.glow,.7)})`}}/>
        </div>
      </div>

      {/* 无框简洁短标 */}
      {title&&<div style={{position:"relative",fontSize:22,fontWeight:800,letterSpacing:2,color:tone.hi,textShadow:"0 3px 10px rgba(0,0,0,.9)",opacity:soft}}>{title}</div>}
      {cues.map((cue,i)=>{
        const cp=localTimes[i],cs=localSoft[i];
        return <div key={i} style={{
          position:"relative",fontSize:fit(cue.text,i===0?56:36,w-16),fontWeight:900,lineHeight:1.12,textAlign:"center",
          opacity:cs,transform:`translate3d(0,${(1-cp)*18}px,0)`,
          filter:"drop-shadow(0 4px 12px rgba(0,0,0,.95)) drop-shadow(0 12px 24px rgba(0,0,0,.65))",
        }}>
          <SmartText text={cue.text} t={t} at={cue.at} fill={i===0?GOLD_TEXT:INK_TEXT}/>
        </div>;
      })}
    </div></ToneCtx.Provider>;
  }

  // =========================================================================
  // 轻量级非卡片样式 C：stat（超大数字跳动指标 + 迷你动态图形，无笨重卡片壳）
  // =========================================================================
  if(visual==="stat"){
    const align=isRightSide?"flex-end":"flex-start";
    const textAlign=isRightSide?"right":"left";
    const mainCue=cues[0];
    const vizKind:Viz=GLYPH_VIZ[mainCue?.glyph||"bank"]||"donut";
    const ratio=mainCue?numberOf(mainCue.text)?.ratio:undefined;
    return <ToneCtx.Provider value={tone}><div style={{
      ...outer,
      display:"flex",flexDirection:"column",justifyContent:"center",alignItems:align,gap:12,
    }}>
      {title&&<div style={{position:"relative",display:"flex",alignItems:"center",gap:10,fontSize:24,fontWeight:900,letterSpacing:1.6,color:tone.hi,textShadow:"0 3px 12px rgba(0,0,0,.9)",opacity:incoming}}>
        <span style={{width:24,height:4,borderRadius:99,background:tone.hi,boxShadow:`0 0 12px ${tone.a}`}}/>
        {title}
      </div>}
      <div style={{position:"relative",display:"flex",alignItems:"center",gap:20,flexDirection:isRightSide?"row-reverse":"row"}}>
        <div style={{display:"flex",flexDirection:"column",alignItems:align,gap:10}}>
          {cues.map((cue,i)=>{
            const p=localTimes[i],soft=localSoft[i];
            const isMain=i===0;
            const maxW=w-(cues.length===1?132:20);
            const size=fit(cue.text,isMain?88:56,maxW);
            return <div key={i} style={{
              textAlign,opacity:soft,
              transform:`translate3d(${(1-p)*slideDir*26}px,0,0) scale(${mix(.84,1,p)})`,
              transformOrigin:isRightSide?"100% 50%":"0% 50%",
              filter:"drop-shadow(0 5px 14px rgba(0,0,0,.95)) drop-shadow(0 16px 32px rgba(0,0,0,.65))",
            }}>
              <div style={{fontSize:size,fontWeight:900,lineHeight:1.08,letterSpacing:-1.5}}>
                <SmartText text={cue.text} t={t} at={cue.at} fill={isMain?GOLD_TEXT:tone.text}/>
              </div>
            </div>;
          })}
        </div>
        {cues.length===1&&<div style={{
          width:112,height:112,borderRadius:"50%",display:"grid",placeItems:"center",flexShrink:0,
          background:`radial-gradient(circle,${rgba(tone.glow,.24)},rgba(12,10,8,.76) 72%)`,
          border:`1.5px solid ${rgba(tone.glow,.42)}`,
          boxShadow:`0 16px 34px rgba(0,0,0,.65),0 0 28px ${rgba(tone.glow,.25)}`,
          opacity:localSoft[0],transform:`scale(${mix(.72,1,localTimes[0])})`,
        }}>
          <VizArt kind={vizKind} t={t} at={mainCue?.at??start} w={84} h={84} ratio={ratio} glyph={mainCue?.glyph||"bank"}/>
        </div>}
      </div>
    </div></ToneCtx.Provider>;
  }

  // =========================================================================
  // 轻量级非卡片样式 D：stamp（实心观点印章 / 判定勾叉，惯性砸落 + 波纹扩散）
  // =========================================================================
  if(visual==="stamp"){
    const mainCue=cues[0];
    const at=mainCue?.at??start;
    const isNeg=negative(mainCue?.text||mainCue?.sourceText||title);
    const slam=interpolate(t,[at,at+.18,at+.32],[1.78,.93,1],{...CLAMP,easing:EASE.out});
    const op=enter(t,at,.14,EASE.out);
    const rot=interpolate(t,[at,at+.22],[-14,-5],{...CLAMP,easing:EASE.out});
    const wave=enter(t,at+.14,.62,EASE.out);
    const stampCol=isNeg?C.wine:tone.hi;
    const stampGlow=isNeg?([217,120,140] as const):tone.glow;

    return <ToneCtx.Provider value={tone}><div style={{
      ...outer,
      display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:14,
    }}>
      {/* 冲击扩散波纹 */}
      {wave>0&&wave<.99&&<div style={{
        position:"absolute",width:260+wave*160,height:120+wave*90,borderRadius:28,
        border:`3px solid ${rgba(stampGlow,(1-wave)*.65)}`,opacity:1-wave,pointerEvents:"none",
        transform:`rotate(${rot}deg)`,
      }}/>}
      {title&&<div style={{fontSize:22,fontWeight:900,letterSpacing:1.6,color:C.ink,textShadow:"0 3px 12px rgba(0,0,0,.95)",opacity:enter(t,start,.28)}}>{title}</div>}
      {/* 实体压印章本体 */}
      <div style={{
        position:"relative",padding:"18px 28px",borderRadius:22,
        display:"flex",alignItems:"center",gap:16,
        background:isNeg
          ?"linear-gradient(145deg,rgba(128,36,54,.94),rgba(58,18,26,.96))"
          :`linear-gradient(145deg,${rgba(tone.glow,.42)},rgba(34,26,16,.96) 62%)`,
        border:`3px solid ${stampCol}`,
        boxShadow:`0 24px 50px -12px rgba(0,0,0,.85),0 0 36px ${rgba(stampGlow,.42)},inset 0 0 0 4px ${rgba(stampGlow,.22)}`,
        opacity:op,
        transform:`scale(${slam}) rotate(${rot}deg)`,
      }}>
        <Mark t={t} at={at+.06} ok={!isNeg} size={46}/>
        <div style={{fontSize:fit(mainCue?.text||"",52,w-140),fontWeight:900,letterSpacing:1.5,color:"#FFF9EE",textShadow:"0 3px 10px rgba(0,0,0,.65)"}}>
          {mainCue?.text}
        </div>
        <SweepBeam t={t} at={at+.2} tone={tone} radius={22}/>
      </div>
      {cues[1]&&<div style={{
        fontSize:fit(cues[1].text,34,w-24),fontWeight:900,color:C.ink,textShadow:"0 3px 12px rgba(0,0,0,.95)",
        opacity:localSoft[1],transform:`translate3d(0,${(1-localTimes[1])*14}px,0)`,
      }}>{cues[1].text}</div>}
    </div></ToneCtx.Provider>;
  }

  // =========================================================================
  // 中量级样式 E：ledger（动态能量柱分账 / 数值直观差距对比）
  // =========================================================================
  if(visual==="ledger"){
    const innerW=w-52;
    const nums=cues.map(c=>{
      const n=numberOf(c.text);
      if(n)return n.value;
      const cn=c.text.match(/[一二两三四五六七八九十]/);
      const map:Record<string,number>={一:1,二:2,两:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9,十:10};
      return cn?map[cn[0]]:undefined;
    });
    const maxVal=Math.max(...nums.filter((v):v is number=>!!v),1);
    return <ToneCtx.Provider value={tone}><div style={{...outer,display:"flex",alignItems:"center"}}>
      <CardShell tone={tone} t={t} start={start} radius={26} autoHeight padding="24px 26px 26px">
        <CardHeader title={title} tone={tone} t={t} start={start} maxWidth={innerW}/>
        <div style={{display:"flex",flexDirection:"column",gap:20,marginTop:10}}>
          {cues.map((cue,i)=>{
            const p=localTimes[i],soft=localSoft[i];
            const barP=enter(t,cue.at+.1,.72,EASE.out);
            const isCur=activeIdx===i;
            const col=i===0?tone.hi:C.iceHi;
            const gl=i===0?tone.glow:iceGlow;
            const ratio=nums[i]?Math.max(.28,Math.min(1,nums[i]!/maxVal)):(i===0?.92:.52);
            const pct=Math.round(ratio*barP*100);
            return <div key={i} style={{
              padding:"16px 18px",borderRadius:18,
              background:isCur?`linear-gradient(135deg,${rgba(gl,.22)},rgba(18,15,12,.82))`:"rgba(255,255,255,.04)",
              border:`1px solid ${rgba(gl,isCur?.5:.16)}`,
              opacity:soft*(isCur?1:.8),
              transform:`translate3d(${(1-p)*slideDir*20}px,0,0)`,
            }}>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,marginBottom:12}}>
                <div style={{display:"flex",alignItems:"center",gap:12}}>
                  <IconBadge glyph={cue.glyph} size={22} color={col} glow={gl} active={isCur} t={t}/>
                  <div style={{fontSize:fit(cue.text,38,innerW-116),fontWeight:900,lineHeight:1.12}}>
                    <SmartText text={cue.text} t={t} at={cue.at} fill={i===0?GOLD_TEXT:INK_TEXT}/>
                  </div>
                </div>
                {cue.label&&<div style={{fontSize:18,fontWeight:800,padding:"4px 12px",borderRadius:99,background:rgba(gl,.2),color:col,flexShrink:0}}>{cue.label}</div>}
              </div>
              <div style={{position:"relative",height:16,borderRadius:99,background:"rgba(255,255,255,.08)",overflow:"hidden"}}>
                <div style={{
                  width:`${pct}%`,height:"100%",borderRadius:99,position:"relative",
                  background:`linear-gradient(90deg,${rgba(gl,.5)},${col})`,
                  boxShadow:`0 0 18px ${rgba(gl,.65)}`,
                }}>
                  <div style={{position:"absolute",right:3,top:3,bottom:3,width:10,borderRadius:99,background:"#fff",opacity:.85}}/>
                </div>
              </div>
            </div>;
          })}
        </div>
      </CardShell>
    </div></ToneCtx.Provider>;
  }

  // =========================================================================
  // 中量级样式 F：parallel + anchor="split"（左右夹击双侧构图，主播居中拆解！）
  // =========================================================================
  if(visual==="parallel"&&anchor==="split"&&boxes.length>=2){
    const [leftBox,rightBox]=boxes;
    return <ToneCtx.Provider value={tone}>
      {cues.slice(0,2).map((cue,i)=>{
        const b=i===0?leftBox:rightBox;
        const p=localTimes[i],soft=localSoft[i];
        const sideVis=soft*leaving;
        if(sideVis<=.001)return null;
        const isCur=activeIdx===i;
        const col=i===0?C.iceHi:tone.hi;
        const gl=i===0?iceGlow:tone.glow;
        const fill=i===0?"linear-gradient(180deg,#FFFFFF 0%,#DCEAFF 48%,#9CC4F0 100%)":GOLD_TEXT;
        const barW=mix(26,100,enter(t,cue.at+.15,.7,EASE.out));
        const dx=(1-p)*(i===0?-38:38);
        return <div key={i} style={{
          position:"absolute",left:b[0],top:b[1],width:b[2],height:b[3],
          display:"flex",alignItems:"center",
          opacity:sideVis*(isCur?1:.82),
          transform:`translate3d(${dx}px,${exitDy+floatY+(isCur?-6:0)}px,0) scale(${mix(.92,isCur?1.025:1,p)*mix(.97,1,leaving)})`,
          fontWeight:800,
        }}>
          <CardShell tone={tone} t={t} start={cue.at} radius={26} autoHeight padding="24px 26px 26px" style={{
            background:`linear-gradient(155deg,${rgba(gl,isCur?.32:.16)} 0%,rgba(24,20,16,.92) 58%,rgba(12,10,8,.96) 100%)`,
            border:`1.5px solid ${rgba(gl,isCur?.62:.28)}`,
          }}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:20}}>
              <div style={{display:"inline-flex",alignItems:"center",gap:8,padding:"5px 14px",borderRadius:99,background:rgba(gl,.22),color:col,fontSize:18,fontWeight:900,letterSpacing:1.2,border:`1px solid ${rgba(gl,.38)}`}}>
                {cue.label||(i===0?"路径 01":"路径 02")}
              </div>
              <IconBadge glyph={cue.glyph} size={30} color={col} glow={gl} active={isCur} t={t}/>
            </div>
            {title&&i===0&&<div style={{fontSize:22,fontWeight:800,color:rgba(gl,.9),marginBottom:8,letterSpacing:1}}>{title}</div>}
            <div style={{
              marginTop:4,marginBottom:24,
              fontSize:fit(cue.text,62,b[2]-52),fontWeight:900,lineHeight:1.15,
              filter:"drop-shadow(0 8px 18px rgba(0,0,0,.55))",
            }}>
              <SmartText text={cue.text} t={t} at={cue.at} fill={fill}/>
            </div>
            <div style={{height:6,borderRadius:99,background:"rgba(255,255,255,.08)",overflow:"hidden"}}>
              <div style={{width:`${barW}%`,height:"100%",borderRadius:99,background:`linear-gradient(90deg,${rgba(gl,.45)},${col})`,boxShadow:`0 0 14px ${col}`}}/>
            </div>
          </CardShell>
        </div>;
      })}
    </ToneCtx.Provider>;
  }

  // 1. 手机/App 交互界面图解
  if(visual==="device"){
    const scrollAt=cues[1]?.at??start+1.4;
    const scroll=SMOOTH((t-scrollAt)/.78);
    const phoneW=Math.min(204,Math.round(w*.37));
    const phoneH=Math.min(h-16,Math.round(phoneW*1.82));
    const phoneTop=Math.max(8,Math.round((h-phoneH)/2));
    const panelLeft=phoneW+24;
    const panelW=w-panelLeft;
    const tilt=mix(-8,-2.5,incoming)+Math.sin((t-start)*1.2)*.6;
    return <ToneCtx.Provider value={tone}><div style={outer}>
      <div style={{
        position:"absolute",left:4,top:phoneTop,width:phoneW,height:phoneH,borderRadius:30,padding:8,boxSizing:"border-box",
        background:"linear-gradient(155deg,#4d463c 0%,#1f1c18 40%,#0e0c0a 100%)",
        border:`1.5px solid ${rgba(tone.glow,.5)}`,
        boxShadow:`0 28px 56px -14px rgba(0,0,0,.8),0 0 36px ${rgba(tone.glow,.22)},inset 0 1px 0 rgba(255,255,255,.35)`,
        transform:`translate3d(0,${(1-incoming)*26}px,0) rotate(${tilt}deg)`,
      }}>
        <div style={{position:"absolute",top:14,left:"50%",transform:"translateX(-50%)",width:52,height:11,borderRadius:99,background:"#0a0908",zIndex:5,boxShadow:"0 1px 2px rgba(255,255,255,.12)"}}/>
        <div style={{position:"relative",height:"100%",borderRadius:22,overflow:"hidden",background:"linear-gradient(180deg,#1a1714 0%,#12100d 100%)",padding:"30px 10px 12px",boxSizing:"border-box"}}>
          <div style={{display:"flex",alignItems:"center",gap:7,height:24,padding:"0 9px",borderRadius:99,background:"rgba(255,255,255,.09)",border:"1px solid rgba(255,255,255,.1)",marginBottom:10}}>
            <GlyphIcon name="search" size={12} color={tone.hi}/>
            <div style={{width:"58%",height:5,borderRadius:99,background:"rgba(255,255,255,.35)"}}/>
            <div style={{marginLeft:"auto",width:16,height:5,borderRadius:99,background:tone.a}}/>
          </div>
          <div style={{transform:`translate3d(0,${scroll*-66}px,0)`}}>
            {image&&<div style={{position:"relative",width:"100%",height:92,borderRadius:12,overflow:"hidden",marginBottom:10,boxShadow:"0 8px 18px rgba(0,0,0,.45)"}}>
              <Img src={image} style={{width:"100%",height:"100%",objectFit:"cover",transform:`scale(${mix(1.02,1.12,SMOOTH((t-start)/Math.max(1,end-start)))})`}}/>
              <div style={{position:"absolute",inset:0,background:"linear-gradient(180deg,transparent 40%,rgba(12,10,8,.72))"}}/>
              <div style={{position:"absolute",left:7,top:7,padding:"2px 7px",borderRadius:99,background:rgba(tone.glow,.85),color:"#1a140c",fontSize:9,fontWeight:900}}>优选新盘</div>
              <div style={{position:"absolute",left:8,bottom:7,right:8,display:"flex",alignItems:"center",justifyContent:"space-between"}}>
                <div style={{width:52,height:5,borderRadius:99,background:"rgba(255,255,255,.85)"}}/>
                <div style={{width:26,height:7,borderRadius:99,background:tone.hi}}/>
              </div>
            </div>}
            {[0,1,2,3].map(i=>{
              const hi=i===1&&scroll>.45;
              return <div key={i} style={{
                display:"flex",gap:8,alignItems:"center",height:44,padding:"6px 7px",marginBottom:7,borderRadius:10,boxSizing:"border-box",
                background:hi?`linear-gradient(120deg,${rgba(tone.glow,.28)},rgba(255,255,255,.06))`:"rgba(255,255,255,.045)",
                border:`1px solid ${hi?rgba(tone.glow,.65):"rgba(255,255,255,.07)"}`,
                boxShadow:hi?`0 0 16px ${rgba(tone.glow,.28)}`:undefined,
              }}>
                <div style={{width:36,height:30,borderRadius:7,flexShrink:0,background:i===1?`linear-gradient(135deg,${tone.hi},${tone.deep})`:i===0?"linear-gradient(135deg,#6f9fd6,#314b70)":"linear-gradient(135deg,#5ba89b,#29554e)"}}/>
                <div style={{flex:1,display:"flex",flexDirection:"column",gap:5}}>
                  <div style={{width:i%2?"78%":"64%",height:5,borderRadius:99,background:hi?"#fff":"rgba(255,255,255,.55)"}}/>
                  <div style={{display:"flex",gap:4,alignItems:"center"}}>
                    <div style={{width:22,height:4,borderRadius:99,background:rgba(tone.glow,.6)}}/>
                    <div style={{width:30,height:4,borderRadius:99,background:"rgba(255,255,255,.22)"}}/>
                  </div>
                </div>
              </div>;
            })}
          </div>
          <div style={{position:"absolute",inset:0,background:"linear-gradient(122deg,rgba(255,255,255,.11) 0%,transparent 36%,transparent 72%,rgba(255,255,255,.04) 100%)",pointerEvents:"none"}}/>
          <SweepBeam t={t} at={scrollAt+.05} tone={tone} radius={22}/>
        </div>
      </div>

      <div style={{position:"absolute",left:panelLeft,top:0,width:panelW,height:h,display:"flex",alignItems:"center"}}>
        <CardShell tone={tone} t={t} start={start} radius={22} autoHeight padding="22px 22px">
          <CardHeader title={title} tone={tone} t={t} start={start} maxWidth={panelW-44} compact/>
          <div style={{display:"flex",flexDirection:"column",gap:14,marginTop:8}}>
            {cues.map((cue,i)=>{
              const p=localTimes[i],soft=localSoft[i];
              const isActive=i===activeIdx;
              const col=i===0?tone.hi:C.iceHi;
              const gl=i===0?tone.glow:iceGlow;
              return <div key={i} style={{
                display:"flex",alignItems:"center",gap:14,padding:"13px 14px",borderRadius:16,
                background:isActive?`linear-gradient(135deg,${rgba(gl,.24)},rgba(255,255,255,.04))`:"rgba(255,255,255,.035)",
                border:`1px solid ${rgba(gl,isActive?.45:.14)}`,
                opacity:soft*(isActive?1:.76),
                transform:`translate3d(${(1-p)*18}px,0,0) scale(${isActive?1.02:1})`,
              }}>
                <IconBadge glyph={cue.glyph} size={24} color={col} glow={gl} active={isActive} t={t}/>
                <div style={{fontSize:fit(cue.text,38,panelW-130),fontWeight:900,lineHeight:1.15,filter:"drop-shadow(0 4px 10px rgba(0,0,0,.45))"}}>
                  <SmartText text={cue.text} t={t} at={cue.at} fill={isActive?(i===0?tone.text:INK_TEXT):INK_TEXT}/>
                </div>
              </div>;
            })}
          </div>
        </CardShell>
      </div>
    </div></ToneCtx.Provider>;
  }

  // 2. 双源汇合结论图
  if(visual==="merge"&&cues.length===3){
    const draw=enter(t,cues[2].at,.55,EASE.out);
    const concludePop=localTimes[2];
    const innerW=w-52;
    const colW=Math.floor((innerW-20)/2);
    const leftCx=26+colW/2,rightCx=26+colW+20+colW/2,midCx=w/2;
    const branchTop=title?76:26;
    const branchH=124;
    const svgTop=branchTop+branchH;
    const svgH=62;
    const bottomTop=svgTop+svgH;
    const bottomH=Math.max(96,h-bottomTop-24);
    const flowPhase=((t-cues[2].at)*1.25)%1;

    return <ToneCtx.Provider value={tone}><div style={outer}>
      <CardShell tone={tone} t={t} start={start} radius={26} padding="24px 26px">
        <CardHeader title={title} tone={tone} t={t} start={start} maxWidth={innerW}/>
        {cues.slice(0,2).map((cue,i)=>{
          const p=localTimes[i],soft=localSoft[i];
          const isCur=activeIdx===i;
          const col=i===0?tone.hi:C.iceHi;
          const gl=i===0?tone.glow:iceGlow;
          const cx=i===0?26:26+colW+20;
          return <div key={i} style={{
            position:"absolute",left:cx,top:branchTop,width:colW,height:branchH,borderRadius:18,padding:"14px 16px",boxSizing:"border-box",
            display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:10,
            background:`linear-gradient(155deg,${rgba(gl,isCur?.28:.16)},rgba(16,13,10,.76))`,
            border:`1px solid ${rgba(gl,isCur?.5:.24)}`,
            boxShadow:isCur?`0 14px 30px -10px rgba(0,0,0,.65),0 0 24px ${rgba(gl,.22)}`:"0 10px 22px -10px rgba(0,0,0,.5)",
            opacity:soft*(activeIdx===2?.84:1),
            transform:`translate3d(0,${(1-p)*22+(isCur?-3:0)}px,0) scale(${mix(.92,isCur?1.02:1,p)})`,
          }}>
            <IconBadge glyph={cue.glyph} size={26} color={col} glow={gl} active={isCur||activeIdx===2} t={t}/>
            <div style={{fontSize:fit(cue.text,34,colW-28),fontWeight:900,lineHeight:1.15,textAlign:"center"}}>
              <SmartText text={cue.text} t={t} at={cue.at} fill={INK_TEXT}/>
            </div>
          </div>;
        })}

        <svg width={w} height={h} style={{position:"absolute",inset:0,pointerEvents:"none",overflow:"visible"}}>
          {[leftCx,rightCx].map((bx,i)=>{
            const col=i===0?tone.hi:C.ice;
            const y0=svgTop+2,yMid=svgTop+svgH*.52,yEnd=bottomTop-2;
            const d=`M ${bx} ${y0} C ${bx} ${yMid} ${midCx} ${yMid-10} ${midCx} ${yEnd}`;
            const u=flowPhase<0?0:flowPhase;
            const px=Math.pow(1-u,3)*bx+3*Math.pow(1-u,2)*u*bx+3*(1-u)*u*u*midCx+u*u*u*midCx;
            const py=Math.pow(1-u,3)*y0+3*Math.pow(1-u,2)*u*yMid+3*(1-u)*u*u*(yMid-10)+u*u*u*yEnd;
            return <g key={i} opacity={draw}>
              <path d={d} fill="none" stroke={rgba(i===0?tone.glow:iceGlow,.25)} strokeWidth={6} strokeLinecap="round" pathLength={1} strokeDasharray={`${draw} 1`}/>
              <path d={d} fill="none" stroke={col} strokeWidth={2.6} strokeLinecap="round" pathLength={1} strokeDasharray={`${draw} 1`}/>
              {draw>.85&&<circle cx={px} cy={py} r={4.5} fill="#fff" style={{filter:`drop-shadow(0 0 8px ${col})`}}/>}
            </g>;
          })}
          {draw>.5&&<g opacity={draw}>
            <circle cx={midCx} cy={bottomTop-2} r={8+Math.sin((t-cues[2].at)*5)*2} fill={rgba(tone.glow,.35)}/>
            <circle cx={midCx} cy={bottomTop-2} r={4.5} fill={tone.hi}/>
          </g>}
        </svg>

        <div style={{
          position:"absolute",left:26,right:26,top:bottomTop,height:bottomH,borderRadius:20,overflow:"hidden",
          display:"flex",alignItems:"center",justifyContent:"center",gap:18,padding:"0 22px",boxSizing:"border-box",
          background:`linear-gradient(135deg,${rgba(tone.glow,.36)} 0%,rgba(44,34,20,.92) 55%,rgba(22,18,12,.96) 100%)`,
          border:`1.5px solid ${rgba(tone.glow,.68)}`,
          boxShadow:`0 18px 40px -12px rgba(0,0,0,.75),0 0 34px ${rgba(tone.glow,.3)},inset 0 1px 0 ${rgba([255,248,225],.55)}`,
          opacity:draw,
          transform:`translate3d(0,${(1-concludePop)*22}px,0) scale(${mix(.9,1,concludePop)})`,
        }}>
          <IconBadge glyph={cues[2].glyph} size={32} color={tone.hi} glow={tone.glow} active t={t}/>
          <div style={{fontSize:fit(cues[2].text,54,innerW-120),fontWeight:900,letterSpacing:1,lineHeight:1.1,filter:"drop-shadow(0 6px 16px rgba(0,0,0,.55))"}}>
            <SmartText text={cues[2].text} t={t} at={cues[2].at} fill={GOLD_TEXT}/>
          </div>
          <SweepBeam t={t} at={cues[2].at+.16} tone={tone} radius={20}/>
        </div>
      </CardShell>
    </div></ToneCtx.Provider>;
  }

  // 3. 单侧双栏卡片（parallel 非 split 时）
  if(visual==="parallel"){
    const innerW=w-52;
    const gap=22;
    const colW=Math.floor((innerW-gap)/2);
    const bodyTop=title?84:28;
    const cardH=Math.max(190,h-bodyTop-28);
    const vsReveal=cues[1]?enter(t,cues[1].at+.05,.45,EASE.back):0;

    return <ToneCtx.Provider value={tone}><div style={outer}>
      <CardShell tone={tone} t={t} start={start} radius={26} padding="24px 26px">
        <CardHeader title={title} tone={tone} t={t} start={start} maxWidth={innerW}/>
        {cues.slice(0,2).map((cue,i)=>{
          const p=localTimes[i],soft=localSoft[i];
          const isCur=activeIdx===i;
          const col=i===0?C.iceHi:tone.hi;
          const gl=i===0?iceGlow:tone.glow;
          const fill=i===0?"linear-gradient(180deg,#FFFFFF 0%,#DCEAFF 48%,#9CC4F0 100%)":tone.text;
          const barW=mix(26,100,enter(t,cue.at+.15,.7,EASE.out));
          return <div key={i} style={{
            position:"absolute",left:26+i*(colW+gap),top:bodyTop+(i===1?12:0),width:colW,height:cardH-12,borderRadius:20,
            padding:"20px 18px",boxSizing:"border-box",overflow:"hidden",
            display:"flex",flexDirection:"column",justifyContent:"space-between",
            background:`linear-gradient(160deg,${rgba(gl,isCur?.28:.14)} 0%,rgba(20,17,14,.78) 65%,rgba(12,10,8,.88) 100%)`,
            border:`1px solid ${rgba(gl,isCur?.56:.22)}`,
            boxShadow:isCur?`0 18px 36px -12px rgba(0,0,0,.7),0 0 28px ${rgba(gl,.24)},inset 0 1px 0 ${rgba(gl,.48)}`:"0 10px 24px -10px rgba(0,0,0,.5)",
            opacity:soft*(isCur?1:.78),
            transform:`translate3d(0,${(1-p)*26+(isCur?-5:0)}px,0) scale(${mix(.92,isCur?1.025:1,p)})`,
          }}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
              <IconBadge glyph={cue.glyph} size={28} color={col} glow={gl} active={isCur} t={t}/>
              <div style={{fontSize:14,fontWeight:800,padding:"4px 10px",borderRadius:99,background:rgba(gl,.2),color:col,border:`1px solid ${rgba(gl,.35)}`,letterSpacing:1}}>0{i+1}</div>
            </div>
            <div style={{fontSize:fit(cue.text,46,colW-36),fontWeight:900,lineHeight:1.18,filter:"drop-shadow(0 6px 14px rgba(0,0,0,.5))"}}>
              <SmartText text={cue.text} t={t} at={cue.at} fill={fill}/>
            </div>
            <div style={{height:5,borderRadius:99,background:"rgba(255,255,255,.08)",overflow:"hidden"}}>
              <div style={{width:`${barW}%`,height:"100%",borderRadius:99,background:`linear-gradient(90deg,${rgba(gl,.45)},${col})`,boxShadow:`0 0 12px ${col}`}}/>
            </div>
            <SweepBeam t={t} at={cue.at+.14} tone={tone} radius={20}/>
          </div>;
        })}
        {vsReveal>.01&&(()=>{
          const isCompare=/方式|两种|对比|分开|两笔|区别|差异/.test(`${title||""} ${cues.map(c=>c.text).join(" ")}`);
          return <div style={{
            position:"absolute",left:w/2-20,top:bodyTop+cardH/2-20,width:40,height:40,borderRadius:"50%",zIndex:4,
            display:"grid",placeItems:"center",
            background:`linear-gradient(145deg,${tone.hi},${tone.deep})`,
            color:"#1c150c",fontSize:isCompare?14:20,fontWeight:900,letterSpacing:.5,
            boxShadow:`0 8px 22px rgba(0,0,0,.65),0 0 24px ${rgba(tone.glow,.55)}`,
            opacity:vsReveal,transform:`scale(${mix(.4,1,vsReveal)})`,
          }}>{isCompare?"VS":"+"}</div>;
        })()}
      </CardShell>
    </div></ToneCtx.Provider>;
  }

  // 4. 递进步骤流程图
  if(visual==="flow"){
    const innerW=w-52;
    const topY=title?80:26;
    const count=Math.max(1,cues.length);
    const availH=h-topY-24;
    const rowGap=14;
    const rowH=Math.min(92,Math.floor((availH-rowGap*(count-1))/count));
    const railX=48;
    let stepsDone=0;
    cues.forEach((c,i)=>{if(i>0)stepsDone+=SMOOTH((t-(c.at-.12))/.42);});
    const firstCy=topY+rowH/2;
    const stepSpan=rowH+rowGap;
    const maxRailH=Math.max(0,(count-1)*stepSpan);
    const activeRailH=count>1?Math.min(maxRailH,stepsDone*stepSpan):0;

    return <ToneCtx.Provider value={tone}><div style={outer}>
      <CardShell tone={tone} t={t} start={start} radius={26} padding="24px 26px">
        <CardHeader title={title} tone={tone} t={t} start={start} maxWidth={innerW}/>
        {count>1&&<>
          <div style={{position:"absolute",left:railX-2,top:firstCy,width:4,height:maxRailH,borderRadius:99,background:"rgba(255,255,255,.1)"}}/>
          <div style={{position:"absolute",left:railX-2,top:firstCy,width:4,height:activeRailH,borderRadius:99,background:`linear-gradient(180deg,${tone.hi},${C.iceHi} 55%,${tone.a})`,boxShadow:`0 0 14px ${rgba(tone.glow,.7)}`}}/>
        </>}
        {cues.map((cue,i)=>{
          const p=localTimes[i],soft=localSoft[i];
          const isLast=i===count-1;
          const isCur=activeIdx===i;
          const rowY=topY+i*stepSpan;
          const col=isLast?tone.hi:i===1?C.iceHi:tone.hi;
          const gl=i===1&&!isLast?iceGlow:tone.glow;
          const cardX=84,cardW=w-cardX-26;
          return <React.Fragment key={i}>
            <div style={{
              position:"absolute",left:railX-18,top:rowY+rowH/2-18,width:36,height:36,borderRadius:"50%",zIndex:3,
              display:"grid",placeItems:"center",fontSize:15,fontWeight:900,
              background:soft>.4?`linear-gradient(145deg,${col},${i===1&&!isLast?"#426ea0":tone.deep})`:"rgba(255,255,255,.12)",
              color:soft>.4?"#1a140d":"rgba(255,255,255,.45)",
              boxShadow:isCur?`0 0 0 5px ${rgba(gl,.24)},0 0 20px ${rgba(gl,.6)}`:undefined,
              opacity:Math.max(.25,soft),
              transform:`scale(${mix(.65,isCur?1.08:1,p)})`,
            }}>0{i+1}</div>

            <div style={{
              position:"absolute",left:cardX,top:rowY,width:cardW,height:rowH,borderRadius:18,padding:"0 18px",boxSizing:"border-box",overflow:"hidden",
              display:"flex",alignItems:"center",gap:16,
              background:isLast&&isCur
                ?`linear-gradient(135deg,${rgba(tone.glow,.34)},rgba(32,26,18,.92) 70%)`
                :isCur
                  ?`linear-gradient(135deg,${rgba(gl,.24)},rgba(24,20,16,.84) 75%)`
                  :"rgba(255,255,255,.045)",
              border:`1px solid ${rgba(gl,isCur?.56:.16)}`,
              boxShadow:isCur?`0 14px 28px -10px rgba(0,0,0,.65),0 0 22px ${rgba(gl,.22)}`:undefined,
              opacity:soft*(isCur?1:.76),
              transform:`translate3d(${(1-p)*22+(isCur?4:0)}px,0,0)`,
            }}>
              <IconBadge glyph={cue.glyph} size={24} color={col} glow={gl} active={isCur} t={t}/>
              <div style={{fontSize:fit(cue.text,isLast?44:38,cardW-100),fontWeight:900,lineHeight:1.15,filter:"drop-shadow(0 4px 10px rgba(0,0,0,.45))"}}>
                <SmartText text={cue.text} t={t} at={cue.at} fill={isLast?GOLD_TEXT:INK_TEXT}/>
              </div>
              {isLast&&<SweepBeam t={t} at={cue.at+.14} tone={tone} radius={18}/>}
            </div>
          </React.Fragment>;
        })}
      </CardShell>
    </div></ToneCtx.Provider>;
  }

  // 5. B-roll 实拍上的自适应紧凑浮卡
  if(visual==="footage"){
    const firstAt=cues[0]?.at??start;
    const effStart=Math.max(start,firstAt-.28);
    const fIn=enter(t,effStart,.42,EASE.out);
    const fVis=fIn*leaving;
    if(fVis<=.001)return null;
    const innerW=w-48;
    const count=Math.max(1,cues.length);
    return <ToneCtx.Provider value={tone}><div style={{
      ...outer,
      opacity:fVis,
      display:"flex",alignItems:"flex-end",
      transform:`translate3d(0,${(1-fIn)*20+exitDy+floatY}px,0) scale(${mix(.95,1,fIn)*mix(.97,1,leaving)})`,
    }}>
      <CardShell tone={tone} t={t} start={effStart} radius={22} footage autoHeight padding="18px 22px 20px">
        <div style={{position:"absolute",left:0,top:18,bottom:18,width:4,borderRadius:"0 4px 4px 0",background:`linear-gradient(180deg,${tone.hi},${tone.a},${rgba(tone.glow,.25)})`,boxShadow:`0 0 14px ${tone.a}`}}/>
        <CardHeader title={title} tone={tone} t={t} start={effStart} maxWidth={innerW} compact/>
        <div style={{display:"flex",flexDirection:"column",gap:10}}>
          {cues.map((cue,i)=>{
            const p=localTimes[i],soft=localSoft[i];
            const isCur=activeIdx===i;
            const col=i===0?tone.hi:C.iceHi;
            const gl=i===0?tone.glow:iceGlow;
            return <div key={i} style={{
              display:"flex",alignItems:"center",gap:14,padding:count===1?"12px 14px":"9px 12px",borderRadius:14,
              background:isCur?`linear-gradient(90deg,${rgba(gl,.22)},rgba(255,255,255,.03))`:"rgba(255,255,255,.025)",
              border:`1px solid ${rgba(gl,isCur?.42:.12)}`,
              opacity:soft*(isCur?1:.76),
              transform:`translate3d(${(1-p)*18}px,0,0)`,
            }}>
              <IconBadge glyph={cue.glyph} size={count===1?26:22} color={col} glow={gl} active={isCur} t={t}/>
              <div style={{fontSize:fit(cue.text,count===1?46:38,innerW-96),fontWeight:900,lineHeight:1.15,filter:"drop-shadow(0 4px 12px rgba(0,0,0,.6))"}}>
                <SmartText text={cue.text} t={t} at={cue.at} fill={isCur?tone.text:INK_TEXT}/>
              </div>
            </div>;
          })}
        </div>
      </CardShell>
    </div></ToneCtx.Provider>;
  }

  // 6. 观点金句卡（note）
  const mainCue=cues[0];
  const vizKind:Viz=GLYPH_VIZ[mainCue?.glyph||"doc"]||"donut";
  const vizSize=Math.min(138,Math.round(Math.min(h-90,w*.28)));
  const innerW=w-52;
  const textAreaW=innerW-vizSize-24;
  const mainAt=mainCue?.at??start+.1;
  const mainPop=localTimes[0]??incoming;

  return <ToneCtx.Provider value={tone}><div style={outer}>
    <CardShell tone={tone} t={t} start={start} radius={26} padding="26px 28px">
      <div style={{position:"absolute",left:0,top:28,bottom:28,width:5,borderRadius:"0 6px 6px 0",background:`linear-gradient(180deg,${tone.hi},${tone.a},${rgba(tone.glow,.2)})`,boxShadow:`0 0 18px ${rgba(tone.glow,.7)}`}}/>
      <CardHeader title={title} tone={tone} t={t} start={start} maxWidth={innerW}/>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:20,height:h-(title?118:56)}}>
        <div style={{flex:1,display:"flex",flexDirection:"column",justifyContent:"center",gap:16}}>
          {cues.map((cue,i)=>{
            const p=localTimes[i],soft=localSoft[i];
            const isMain=i===0;
            return <div key={i} style={{
              display:"flex",alignItems:"center",gap:16,opacity:soft,
              transform:`translate3d(${(1-p)*18}px,0,0) scale(${mix(.94,1,p)})`,
              transformOrigin:"0 50%",
            }}>
              <IconBadge glyph={cue.glyph} size={isMain?30:24} color={isMain?tone.hi:C.iceHi} glow={isMain?tone.glow:iceGlow} active t={t}/>
              <div style={{fontSize:fit(cue.text,isMain?54:38,textAreaW-74),fontWeight:900,lineHeight:1.16,filter:"drop-shadow(0 8px 18px rgba(0,0,0,.55))"}}>
                <SmartText text={cue.text} t={t} at={cue.at} fill={isMain?GOLD_TEXT:INK_TEXT}/>
              </div>
            </div>;
          })}
          <div style={{height:4,width:"82%",borderRadius:99,background:"rgba(255,255,255,.08)",overflow:"hidden",marginTop:4}}>
            <div style={{width:`${mix(18,100,SMOOTH((t-mainAt)/Math.max(.8,end-mainAt-.3)))}%`,height:"100%",borderRadius:99,background:`linear-gradient(90deg,${rgba(tone.glow,.35)},${tone.hi})`,boxShadow:`0 0 12px ${tone.a}`}}/>
          </div>
        </div>
        <div style={{
          width:vizSize,height:vizSize,borderRadius:22,flexShrink:0,
          display:"grid",placeItems:"center",padding:16,boxSizing:"border-box",
          background:`radial-gradient(110% 100% at 30% 10%,${rgba(tone.glow,.2)},rgba(16,13,10,.76) 75%)`,
          border:`1px solid ${rgba(tone.glow,.28)}`,
          boxShadow:`inset 0 1px 0 ${rgba(tone.glow,.35)},0 14px 28px -10px rgba(0,0,0,.6)`,
          opacity:enter(t,mainAt+.08,.45,EASE.out),
          transform:`scale(${mix(.84,1,mainPop)})`,
        }}>
          <VizArt kind={vizKind} t={t} at={mainAt} w={vizSize-32} h={vizSize-32} ratio={mainCue?numberOf(mainCue.text)?.ratio:undefined} glyph={mainCue?.glyph||"doc"}/>
        </div>
      </div>
    </CardShell>
  </div></ToneCtx.Provider>;
};

export function footageTransform(camera:FootageCamera|undefined,progress:number){
  const phase=SMOOTH(progress);
  const punch=1-Math.pow(1-Math.min(1,progress*3.2),3);
  if(camera==="pull"){
    const s=mix(1.22,1.04,phase)*mix(1.03,1,punch);
    const dy=mix(-2.0,1.0,phase);
    const rot=mix(.45,-.25,phase);
    return `translate3d(0%,${dy.toFixed(2)}%,0) scale(${s.toFixed(4)}) rotate(${rot.toFixed(2)}deg)`;
  }
  if(camera==="track"){
    const dx=mix(-4.0,3.6,phase);
    const dy=mix(1.1,-1.0,phase);
    const s=mix(1.11,1.155,phase)*mix(1.025,1,punch);
    return `translate3d(${dx.toFixed(2)}%,${dy.toFixed(2)}%,0) scale(${s.toFixed(4)})`;
  }
  const dx=mix(2.0,-1.8,phase);
  const dy=mix(1.2,-1.6,phase);
  const s=mix(1.03,1.19,phase)*mix(1.03,1,punch);
  const rot=mix(-.35,.35,phase);
  return `translate3d(${dx.toFixed(2)}%,${dy.toFixed(2)}%,0) scale(${s.toFixed(4)}) rotate(${rot.toFixed(2)}deg)`;
}
