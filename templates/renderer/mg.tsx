import React from "react";
import {interpolate} from "remotion";
import {C,CLAMP,EASE,SMOOTH,enter,mix} from "./design";
// MG 组件库：按台词语义自动选用（semantics.ts 的 mgFor）。全部为无字图形或只用原文数字，不增加一屏文字量，不复述字幕。
// 风格统一：金色细线描绘 + 小面积冰蓝点缀；不做卡片飞行、翻面、拼图、形状擦除、连线点亮。
const draw=(p:number)=>({pathLength:1,strokeDasharray:1,strokeDashoffset:1-Math.max(0,Math.min(1,p))});
const S={fill:"none",strokeLinecap:"round" as const,strokeLinejoin:"round" as const};

// 折线小图：涨=先抬后升，跌=下行，平=横盘。末端圆点呼吸。
export const MiniLine:React.FC<{t:number;at:number;w:number;h:number;dir?:"up"|"down"|"flat";color?:string}>=({t,at,w,h,dir="up",color=C.gold})=>{
  const p=enter(t,at,1.1,EASE.move),ys=dir==="up"?[.82,.7,.76,.5,.56,.22,.12]:dir==="down"?[.16,.3,.24,.52,.46,.74,.86]:[.5,.42,.56,.46,.54,.44,.5];
  const pts=ys.map((y,i)=>[8+i*(w-16)/(ys.length-1),8+y*(h-16)]),d="M"+pts.map(q=>q.join(" ")).join(" L"),last=pts[pts.length-1],pulse=.5+.5*Math.sin(t*4);
  return <svg width={w} height={h} style={{overflow:"visible"}}>
    <defs><linearGradient id="mlA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".28"/><stop offset="1" stopColor={color} stopOpacity="0"/></linearGradient></defs>
    {[.25,.5,.75].map(g=><line key={g} x1={0} x2={w} y1={h*g} y2={h*g} stroke="rgba(255,240,210,.08)" strokeWidth={1}/>)}
    <path d={`${d} L${last[0]} ${h} L8 ${h} Z`} fill="url(#mlA)" opacity={interpolate(p,[.6,1],[0,1],CLAMP)}/>
    <path d={d} {...S} stroke={color} strokeWidth={3.2} {...draw(p)} style={{filter:`drop-shadow(0 0 6px ${color})`}}/>
    {p>.97&&<circle cx={last[0]} cy={last[1]} r={5+pulse*3} fill={color} opacity={.9}/>}
  </svg>;
};
// 柱状小图：柱子错峰升起，最后一根金色高亮。
export const MiniBars:React.FC<{t:number;at:number;w:number;h:number;n?:number;values?:number[]}>=({t,at,w,h,n=4,values})=>{
  const v=values||Array.from({length:n},(_,i)=>.35+i*.6/(n-1)),bw=(w-(v.length-1)*12)/v.length;
  return <svg width={w} height={h}>{v.map((x,i)=>{const p=enter(t,at+i*.09,.7,EASE.back),bh=Math.max(0,x*(h-6)*p),last=i===v.length-1;
    return <rect key={i} x={i*(bw+12)} y={h-bh} width={bw} height={bh} rx={5} fill={last?"url(#mbG)":"rgba(255,240,210,.16)"} stroke={last?C.goldHi:"rgba(255,240,210,.28)"} strokeWidth={1.2}/>;})}
    <defs><linearGradient id="mbG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.goldHi}/><stop offset="1" stopColor={C.goldDeep}/></linearGradient></defs>
    <line x1={0} x2={w} y1={h-.5} y2={h-.5} stroke="rgba(255,240,210,.3)"/>
  </svg>;
};
// 对比天平：先偏向旧观点，后一项出现时平滑倒向新观点。
export const Balance:React.FC<{t:number;aAt:number;bAt:number;w:number}>=({t,aAt,bAt,w})=>{
  const p=enter(t,aAt,.5),tilt=mix(-9,11,SMOOTH((t-bAt)/.7)),h=w*.62,cx=w/2,beam=w*.44,r=(tilt*Math.PI)/180;
  const ends=[-1,1].map(s=>[cx+s*beam*Math.cos(r),h*.3+s*beam*Math.sin(r)]);
  return <svg width={w} height={h} style={{overflow:"visible",opacity:p}}>
    <path d={`M${cx} ${h*.3} V${h*.92} M${cx-w*.16} ${h*.94} H${cx+w*.16}`} {...S} stroke="rgba(255,240,210,.55)" strokeWidth={3}/>
    <line x1={ends[0][0]} y1={ends[0][1]} x2={ends[1][0]} y2={ends[1][1]} stroke={C.gold} strokeWidth={4} strokeLinecap="round"/>
    <circle cx={cx} cy={h*.3} r={7} fill={C.goldHi}/>
    {ends.map(([x,y],i)=><g key={i}><path d={`M${x} ${y} L${x-w*.11} ${y+h*.3} M${x} ${y} L${x+w*.11} ${y+h*.3}`} stroke="rgba(255,240,210,.4)" strokeWidth={1.5}/>
      <path d={`M${x-w*.14} ${y+h*.3} Q${x} ${y+h*.46} ${x+w*.14} ${y+h*.3} Z`} fill={i?"rgba(232,194,122,.35)":"rgba(255,255,255,.08)"} stroke={i?C.goldHi:"rgba(255,240,210,.4)"} strokeWidth={2}/></g>)}
  </svg>;
};
// 步骤条：节点对齐各子项，随子项出场依次点亮，金线平滑推进。
export const Steps:React.FC<{t:number;xs:number[];ats:number[];w:number}>=({t,xs,ats,w})=>{
  let pos=0;ats.forEach((a,i)=>{if(i>0)pos+=SMOOTH((t-a+.25)/.5);});
  const x0=xs[0],step=xs.length>1?xs[1]-xs[0]:0,o=enter(t,ats[0]-.1,.4);
  return <svg width={w} height={28} style={{overflow:"visible",opacity:o}}>
    <line x1={x0} x2={xs[xs.length-1]} y1={14} y2={14} stroke="rgba(255,240,210,.18)" strokeWidth={2} strokeDasharray="2 8" strokeLinecap="round"/>
    <line x1={x0} x2={x0+pos*step} y1={14} y2={14} stroke={C.gold} strokeWidth={3} strokeLinecap="round" style={{filter:`drop-shadow(0 0 6px ${C.gold})`}}/>
    {xs.map((x,i)=>{const on=enter(t,ats[i],.4,EASE.back);return <g key={i}><circle cx={x} cy={14} r={11} fill="rgba(20,16,12,.9)" stroke={on>.5?C.goldHi:"rgba(255,240,210,.3)"} strokeWidth={2}/><circle cx={x} cy={14} r={5*on} fill={C.gold}/></g>;})}
  </svg>;
};
// 楼层剖面：楼体分层，电梯轿厢在井道里上行，经过的楼层逐层亮起。
export const FloorSection:React.FC<{t:number;at:number;w:number;h:number;floors?:number}>=({t,at,w,h,floors=8})=>{
  const p=enter(t,at,.8,EASE.move),ride=SMOOTH((t-at-.4)/2.2),fh=(h-30)/floors,sx=w*.62,sw=w*.2,carY=h-fh-ride*(floors-1)*fh;
  return <svg width={w} height={h} style={{overflow:"visible"}}>
    <path d={`M8 ${h} V22 L${w/2} 4 L${w-8} 22 V${h} Z`} {...S} stroke={C.gold} strokeWidth={2.2} {...draw(p)}/>
    {Array.from({length:floors-1},(_,i)=>{const y=h-(i+1)*fh,lit=ride*(floors-1)>=i+.5;return <g key={i} opacity={p}><line x1={8} x2={w-8} y1={y} y2={y} stroke="rgba(255,240,210,.22)"/>{[.14,.3,.44].map(x=><rect key={x} x={w*x} y={y+fh*.3} width={w*.1} height={fh*.4} rx={2} fill={lit?"rgba(247,227,181,.75)":"rgba(255,240,210,.1)"}/>)}</g>;})}
    <rect x={sx} y={22} width={sw} height={h-22} fill="rgba(156,196,240,.06)" stroke="rgba(156,196,240,.45)" strokeWidth={1.4} opacity={p}/>
    <rect x={sx+3} y={carY+4} width={sw-6} height={fh-8} rx={3} fill={C.gold} opacity={p} style={{filter:`drop-shadow(0 0 8px ${C.gold})`}}/>
  </svg>;
};
// 地图定位针：针从上落下回弹，落点扩散两圈雷达波，虚线路线描出。
export const MapPin:React.FC<{t:number;at:number;size:number;route?:boolean}>=({t,at,size,route=true})=>{
  const drop=enter(t,at,.6,EASE.back),line=enter(t,at+.4,1,EASE.move),s=size;
  return <svg width={s*3} height={s*1.6} style={{overflow:"visible"}}>
    {route&&<path d={`M${s*.5} ${s*1.38} C${s*1.2} ${s*1.6},${s*1.6} ${s*.9},${s*2.8} ${s*1.1}`} {...S} stroke={C.goldHi} strokeWidth={3} strokeDasharray="1 10" opacity={line}/>}
    {route&&<circle cx={s*2.8} cy={s*1.1} r={6*line} fill={C.ice}/>}
    {[0,1].map(k=>{const q=((t-at-.5+k*.8)%1.6)/1.6;return t>at+.5&&<circle key={k} cx={s*.5} cy={s*1.38} r={6+q*s*.6} fill="none" stroke={C.gold} strokeWidth={2} opacity={(1-q)*.8}/>;})}
    <g transform={`translate(0 ${(1-drop)*-s})`} opacity={Math.min(1,drop*2)}>
      <path d={`M${s*.5} ${s*1.36} C${s*.5} ${s*1.36},${s*.12} ${s*.84},${s*.12} ${s*.5} A${s*.38} ${s*.38} 0 1 1 ${s*.88} ${s*.5} C${s*.88} ${s*.84},${s*.5} ${s*1.36},${s*.5} ${s*1.36} Z`} fill="url(#pinG)" stroke={C.goldHi} strokeWidth={2}/>
      <circle cx={s*.5} cy={s*.5} r={s*.14} fill="#1C1813"/>
    </g>
    <defs><linearGradient id="pinG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.goldHi}/><stop offset="1" stopColor={C.goldDeep}/></linearGradient></defs>
  </svg>;
};
// 勾叉：肯定项画勾（金），否定项画叉（酒红）。
export const Mark:React.FC<{t:number;at:number;ok:boolean;size:number}>=({t,at,ok,size})=>{
  const p=enter(t,at,.55,EASE.move),ring=enter(t,at,.4,EASE.back),c=ok?C.gold:C.wine;
  return <svg width={size} height={size} viewBox="0 0 48 48" style={{flexShrink:0,overflow:"visible"}}>
    <circle cx={24} cy={24} r={21*ring} fill={ok?"rgba(232,194,122,.16)":"rgba(217,120,140,.16)"} stroke={c} strokeWidth={2.2}/>
    {ok?<path d="M14 25 L21 32 L35 17" {...S} stroke={c} strokeWidth={4.5} {...draw(p)}/>:<path d="M16 16 L32 32 M32 16 L16 32" {...S} stroke={c} strokeWidth={4.5} {...draw(p)}/>}
  </svg>;
};
// 价签：挂绳轻摆的价签轮廓（不画任何货币符号），内嵌比例环位。
export const PriceTag:React.FC<{t:number;at:number;size:number;children?:React.ReactNode}>=({t,at,size,children})=>{
  const p=enter(t,at,.6,EASE.back),swing=Math.sin((t-at)*2.4)*6*Math.exp(-Math.max(0,t-at)*.8);
  return <div style={{position:"relative",width:size,height:size*1.25,transformOrigin:"50% 0",transform:`rotate(${swing+(1-p)*-20}deg)`,opacity:Math.min(1,p*2)}}>
    <svg width={size} height={size*1.25} viewBox="0 0 80 100" style={{position:"absolute",inset:0,overflow:"visible"}}>
      <path d="M40 0 V14" stroke="rgba(255,240,210,.6)" strokeWidth={1.6}/>
      <path d="M22 26 L40 12 L58 26 V92 H22 Z" fill="rgba(232,194,122,.14)" stroke={C.gold} strokeWidth={2.2} strokeLinejoin="round" {...draw(p*1.2)}/>
      <circle cx={40} cy={24} r={4} fill="none" stroke={C.goldHi} strokeWidth={2}/>
    </svg>
    <div style={{position:"absolute",left:0,right:0,top:size*.42,display:"grid",placeItems:"center"}}>{children}</div>
  </div>;
};
// 画圈标注：手绘感椭圆圈住重点（略过冲），一笔画完。
export const CircleMark:React.FC<{t:number;at:number;w:number;h:number}>=({t,at,w,h})=>{
  const p=enter(t,at,.6,EASE.move);
  return <svg width={w} height={h} style={{position:"absolute",left:0,top:0,overflow:"visible",pointerEvents:"none"}}>
    <path d={`M${w*.62} ${h*.04} C${w*1.02} ${h*.02},${w*1.04} ${h*.96},${w*.5} ${h*.98} C${w*-.02} ${h*1.0},${w*-.04} ${h*.08},${w*.48} ${h*.03} L${w*.7} ${h*.1}`} {...S} stroke={C.goldHi} strokeWidth={3.5} {...draw(p)} style={{filter:`drop-shadow(0 0 6px ${C.gold})`}}/>
  </svg>;
};
// 箭头指引：弧形虚线箭头指向重点，描线后箭头出现。
export const ArrowGuide:React.FC<{t:number;at:number;w:number;h:number;flip?:boolean}>=({t,at,w,h,flip})=>{
  const p=enter(t,at,.7,EASE.move),head=enter(t,at+.55,.3,EASE.back);
  return <svg width={w} height={h} style={{overflow:"visible",transform:flip?"scaleX(-1)":undefined}}>
    <path d={`M4 ${h-4} Q${w*.1} ${h*.2} ${w-14} ${h*.2}`} {...S} stroke={C.gold} strokeWidth={3} {...draw(p)}/>
    <path d={`M${w-28} ${h*.2-12} L${w-10} ${h*.2} L${w-28} ${h*.2+12}`} {...S} stroke={C.goldHi} strokeWidth={3.5} opacity={head} transform={`translate(${(1-head)*-10} 0)`}/>
  </svg>;
};
// 表盘：时间类数字（分钟/小时）用弧线走到对应刻度，刻度一圈。
export const Dial:React.FC<{t:number;at:number;size:number;ratio:number}>=({t,at,size,ratio})=>{
  const p=enter(t,at+.1,1.1,EASE.out),r=size/2-8,c=size/2,a=-Math.PI/2+p*ratio*2*Math.PI;
  return <svg width={size} height={size} style={{flexShrink:0,overflow:"visible"}}>
    <circle cx={c} cy={c} r={r} fill="rgba(20,16,12,.55)" stroke="rgba(255,240,210,.14)" strokeWidth={2}/>
    {Array.from({length:12},(_,i)=>{const q=i/12*2*Math.PI;return <line key={i} x1={c+Math.cos(q)*(r-4)} y1={c+Math.sin(q)*(r-4)} x2={c+Math.cos(q)*(r-(i%3?9:14))} y2={c+Math.sin(q)*(r-(i%3?9:14))} stroke="rgba(255,240,210,.45)" strokeWidth={i%3?1.5:2.5}/>;})}
    <circle cx={c} cy={c} r={r-20} fill="none" stroke={C.gold} strokeWidth={7} strokeLinecap="round" pathLength={1} strokeDasharray={`${ratio*p} 1`} transform={`rotate(-90 ${c} ${c})`}/>
    <line x1={c} y1={c} x2={c+Math.cos(a)*(r-26)} y2={c+Math.sin(a)*(r-26)} stroke={C.ice} strokeWidth={3} strokeLinecap="round"/>
    <circle cx={c} cy={c} r={5} fill={C.goldHi}/>
  </svg>;
};
export const MG_COMPONENTS=["MiniLine","MiniBars","Balance","Steps","FloorSection","MapPin","Mark","PriceTag","CircleMark","ArrowGuide","Dial"] as const;
