import React from "react";
import {interpolate} from "remotion";
import {C,CLAMP,EASE,GOLD_TEXT,enter,mix} from "./design";
import {IconName,numberOf} from "./semantics";

// 确定性伪随机：同一期每帧位置一致。
const rand=(i:number)=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);};

// 环境层：细网格 + 光斑景深 + 漂浮光点。全部低透明度，只做空间感，不抢主体。
export const Ambient:React.FC<{t:number;W:number;H:number;amount:number}>=({t,W,H,amount})=>{
  const cell=W>H?80:72,shift=(t*6)%cell;
  return <div style={{position:"absolute",inset:0,opacity:amount,pointerEvents:"none"}}>
    <div style={{position:"absolute",inset:-cell,backgroundImage:`linear-gradient(rgba(220,232,250,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(220,232,250,.05) 1px,transparent 1px)`,backgroundSize:`${cell}px ${cell}px`,transform:`translate3d(${-shift}px,${-shift*.5}px,0)`,WebkitMaskImage:"radial-gradient(70% 60% at 40% 45%,#000 0%,transparent 100%)",maskImage:"radial-gradient(70% 60% at 40% 45%,#000 0%,transparent 100%)"}}/>
    {Array.from({length:7},(_,i)=>{const r=(W>H?180:200)+rand(i)*220,x=rand(i+11)*W,y=rand(i+23)*H,g=i%3===0;
      return <div key={i} style={{position:"absolute",left:x-r/2+Math.sin(t*.25+i)*40,top:y-r/2+Math.cos(t*.2+i*1.7)*30,width:r,height:r,borderRadius:"50%",background:g?"radial-gradient(circle,rgba(232,194,122,.22),transparent 70%)":"radial-gradient(circle,rgba(140,180,236,.2),transparent 70%)",filter:"blur(18px)"}}/>;})}
    {Array.from({length:16},(_,i)=>{const life=9+rand(i+40)*6,ph=((t+rand(i+50)*life)%life)/life,x=rand(i+60)*W+Math.sin(t*.6+i)*14,y=H*(1.02-ph*1.1),o=Math.sin(ph*Math.PI)*.5;
      return <div key={"m"+i} style={{position:"absolute",left:x,top:y,width:i%4?3:5,height:i%4?3:5,borderRadius:"50%",background:i%3?C.goldHi:"#cfe2ff",opacity:o,boxShadow:`0 0 8px ${i%3?C.gold:C.ice}`}}/>;})}
  </div>;
};

// 线性图标：描线入场（stroke-dashoffset），金色细线。
const PATHS:Record<IconName,string[]>={
  transit:["M7 3h10a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z","M4 10h16","M8 14h.01M16 14h.01","M8 17l-2 4M16 17l2 4"],
  school:["M2 9l10-5 10 5-10 5z","M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5","M22 9v6"],
  hospital:["M4 4h16v16H4z","M12 8v8M8 12h8"],
  shop:["M5 8h14l-1 12H6z","M9 8V6a3 3 0 0 1 6 0v2"],
  building:["M6 21V4h12v17","M10 8h1M13 8h1M10 12h1M13 12h1M10 16h1M13 16h1","M4 21h16"],
  tree:["M12 21v-6","M12 3a6 6 0 0 1 4 10.5H8A6 6 0 0 1 12 3z"],
  clock:["M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z","M12 7v5l3 2"],
  up:["M3 17l6-6 4 4 8-8","M15 7h6v6"],
  down:["M3 7l6 6 4-4 8 8","M15 17h6v-6"],
  home:["M3 11l9-7 9 7","M5 10v10h14V10","M10 20v-6h4v6"],
  doc:["M6 3h8l4 4v14H6z","M14 3v4h4","M9 12h6M9 16h6"],
  family:["M8 7a2.5 2.5 0 1 0 0-.01","M16 8a2 2 0 1 0 0-.01","M3 20c0-3 2.5-5 5-5s5 2 5 5","M13 20c0-2.5 1.5-4 3-4s3 1.5 3 4"],
  pin:["M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z","M12 9.5a2 2 0 1 0 0-.01"],
  car:["M4 16v-4l2-5h12l2 5v4","M4 16h16v3H4z","M7 19v1M17 19v1","M7 13h.01M17 13h.01"],
};
export const Icon:React.FC<{name:IconName;t:number;at:number;size:number;color?:string;style?:React.CSSProperties}>=({name,t,at,size,color=C.gold,style})=>{
  const p=enter(t,at,.7,EASE.move);
  return <svg width={size} height={size} viewBox="0 0 24 24" style={{overflow:"visible",opacity:Math.min(1,p*3),filter:`drop-shadow(0 0 6px ${color}66)`,...style}}>
    {PATHS[name].map((d,i)=><path key={i} d={d} fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1-Math.min(1,Math.max(0,p*1.3-i*.12))}/>)}
  </svg>;
};

// 金线描边：沿大卡外框画一圈，画完后保留淡淡细线。
export const StrokeFrame:React.FC<{t:number;at:number;w:number;h:number;r:number;color?:string}>=({t,at,w,h,r,color=C.gold})=>{
  const p=enter(t,at,.9,EASE.move),fade=interpolate(t,[at+.9,at+1.5],[1,.45],CLAMP);
  return <svg width={w+4} height={h+4} style={{position:"absolute",left:-2,top:-2,overflow:"visible",pointerEvents:"none",opacity:fade}}>
    <rect x={2} y={2} width={w} height={h} rx={r} fill="none" stroke={color} strokeWidth={2.5} pathLength={1} strokeDasharray={1} strokeDashoffset={1-p} style={{filter:`drop-shadow(0 0 6px ${color})`}}/>
  </svg>;
};
// 角标：四角短线，框住实拍画面。
export const CornerTicks:React.FC<{t:number;at:number;w:number;h:number;inset?:number}>=({t,at,w,h,inset=18})=>{
  const p=enter(t,at,.6,EASE.back);
  return <>{[[0,0],[1,0],[0,1],[1,1]].map(([x,y],k)=><div key={k} style={{position:"absolute",left:x?w-inset-26:inset,top:y?h-inset-26:inset,width:26,height:26,borderTop:y?undefined:`3px solid ${C.goldHi}`,borderBottom:y?`3px solid ${C.goldHi}`:undefined,borderLeft:x?undefined:`3px solid ${C.goldHi}`,borderRight:x?`3px solid ${C.goldHi}`:undefined,opacity:p*.9,transform:`translate(${(x?1:-1)*(1-p)*14}px,${(y?1:-1)*(1-p)*14}px)`}}/>)}</>;
};
// 序号徽章：台词里有「第一/首先/其次/最后」时出现。
export const Badge:React.FC<{n:number;t:number;at:number;size?:number}>=({n,t,at,size=56})=>{
  const p=enter(t,at,.55,EASE.back);
  return <div style={{width:size,height:size,borderRadius:size/2,display:"grid",placeItems:"center",background:`linear-gradient(150deg,${C.goldHi},${C.gold} 55%,${C.goldDeep})`,color:C.paperInk,fontSize:size*.52,fontWeight:900,boxShadow:"0 8px 20px rgba(0,0,0,.45),0 0 18px rgba(232,194,122,.35)",transform:`scale(${mix(.4,1,p)}) rotate(${(1-p)*-40}deg)`,opacity:Math.min(1,p*2),flexShrink:0}}>{n}</div>;
};
// 数字计数：文字里的数字从0滚到实际值，其余字不变；比例类（%、成、折）旁边配一个比例环。
export const CountText:React.FC<{text:string;t:number;at:number;fill:string}>=({text,t,at,fill})=>{
  const n=numberOf(text);
  const style:React.CSSProperties={backgroundImage:fill,WebkitBackgroundClip:"text",backgroundClip:"text",color:"transparent",WebkitTextFillColor:"transparent"};
  if(!n||(n as {chinese?:boolean}).chinese)return <span style={style}>{text}</span>;
  const p=enter(t,at,1.1,EASE.out),v=(n.value*p).toFixed(n.decimals);
  return <span style={{...style,fontVariantNumeric:"tabular-nums"}}>{text.slice(0,n.start)}{v}{text.slice(n.start+n.len)}</span>;
};
export const Ring:React.FC<{ratio:number;t:number;at:number;size:number}>=({ratio,t,at,size})=>{
  const p=enter(t,at+.1,1.1,EASE.out),r=size/2-7;
  return <svg width={size} height={size} style={{flexShrink:0,filter:"drop-shadow(0 0 8px rgba(232,194,122,.35))"}}>
    <circle cx={size/2} cy={size/2} r={r} fill="rgba(10,16,26,.4)" stroke="rgba(255,255,255,.12)" strokeWidth={8}/>
    <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="url(#ringGold)" strokeWidth={8} strokeLinecap="round" pathLength={1} strokeDasharray={`${ratio*p} 1`} transform={`rotate(-90 ${size/2} ${size/2})`}/>
    <defs><linearGradient id="ringGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={C.goldHi}/><stop offset="1" stopColor={C.goldDeep}/></linearGradient></defs>
  </svg>;
};
// 章节进度：圆点 + 金线，按镜头推进，转场时金点沿线平滑移动。
export const Progress:React.FC<{t:number;x:number;y:number;w:number;scenes:{from:number;to:number}[];opacity:number}>=({t,x,y,w,scenes,opacity})=>{
  const n=scenes.length;if(n<2||opacity<.01)return null;
  const step=Math.min(56,w/(n-1));
  let pos=0;for(let i=0;i<n;i++){if(t>=scenes[i].from-.3)pos=i-1+interpolate(t,[scenes[i].from-.3,scenes[i].from+.3],[0,1],{...CLAMP,easing:EASE.move});}
  pos=Math.max(0,pos);
  return <div style={{position:"absolute",left:x,top:y,height:16,width:step*(n-1)+16,opacity}}>
    <div style={{position:"absolute",left:8,right:8,top:7,height:2,background:"rgba(255,255,255,.14)",borderRadius:2}}/>
    <div style={{position:"absolute",left:8,top:7,height:2,width:pos*step,background:`linear-gradient(90deg,${C.goldDeep},${C.gold})`,borderRadius:2,boxShadow:`0 0 8px ${C.gold}`}}/>
    {scenes.map((_,i)=><div key={i} style={{position:"absolute",left:i*step+4,top:3,width:10,height:10,borderRadius:5,background:i<=pos+.01?C.gold:"rgba(255,255,255,.22)"}}/>)}
    <div style={{position:"absolute",left:pos*step,top:-1,width:18,height:18,borderRadius:9,border:`2px solid ${C.goldHi}`,boxShadow:`0 0 12px ${C.gold}`}}/>
  </div>;
};
export {GOLD_TEXT};
