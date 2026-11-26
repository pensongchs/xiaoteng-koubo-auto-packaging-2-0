import React from "react";
import {interpolate} from "remotion";
import {C,CLAMP,EASE,GOLD_TEXT,enter,mix} from "./design";
import {Glyph,IconName,numberOf} from "./semantics";
import {GlyphIcon} from "./mg";

// 确定性伪随机：同一期每帧位置一致。
const rand=(i:number)=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);};

// 光影层（背景）：不用网格与装饰线，只靠体积光束、顶部光晕、干净柔光圆与漂浮光点营造景深；光线缓慢漂移、明暗呼吸。
export const Ambient:React.FC<{t:number;W:number;H:number;amount:number}>=({t,W,H,amount})=>{
  const land=W>H,breath=.85+.15*Math.sin(t*.35);
  return <div style={{position:"absolute",inset:0,opacity:amount,pointerEvents:"none",overflow:"hidden"}}>
    <div style={{position:"absolute",left:land?-W*.1:-W*.3,top:-H*.25,width:land?W*.7:W*1.2,height:H*.75,background:"radial-gradient(closest-side,rgba(255,214,150,.30),rgba(232,170,90,.10) 55%,transparent)",opacity:breath,transform:`translate3d(${Math.sin(t*.12)*30}px,${Math.cos(t*.1)*16}px,0)`}}/>
    {[0,1,2].map(i=>{const ang=(land?24:18)+i*7+Math.sin(t*.15+i)*2.5,w=(land?180:150)+i*90,x=(land?.12:.04)+i*(land?.14:.18);
      return <div key={i} style={{position:"absolute",left:x*W,top:-H*.2,width:w,height:H*1.5,transformOrigin:"50% 0",transform:`rotate(${-ang}deg)`,background:`linear-gradient(180deg,rgba(255,226,170,${.16-i*.035}) 0%,rgba(255,214,150,${.07-i*.015}) 45%,transparent 85%)`,filter:"blur(26px)",opacity:.75+.25*Math.sin(t*.4+i*1.3)}}/>;})}
    <div style={{position:"absolute",right:-W*.2,bottom:-H*.15,width:W*.8,height:H*.5,background:"radial-gradient(closest-side,rgba(200,140,70,.16),transparent)"}}/>
    {Array.from({length:6},(_,i)=>{const r=(land?90:110)+rand(i)*150,x=(.08+rand(i+11)*.84)*W,y=(.1+rand(i+23)*.8)*H,ice=i===4;
      return <div key={i} style={{position:"absolute",left:x-r/2+Math.sin(t*.22+i)*26,top:y-r/2+Math.cos(t*.18+i*1.7)*20,width:r,height:r,borderRadius:"50%",background:ice?"radial-gradient(circle,rgba(220,234,255,.10) 0%,rgba(156,196,240,.05) 58%,transparent 70%)":"radial-gradient(circle,rgba(255,240,205,.14) 0%,rgba(232,194,122,.08) 56%,rgba(232,194,122,.03) 68%,transparent 71%)"}}/>;})}
    {Array.from({length:22},(_,i)=>{const life=9+rand(i+40)*6,ph=((t+rand(i+50)*life)%life)/life,x=rand(i+60)*W+Math.sin(t*.6+i)*14,y=H*(1.02-ph*1.1),o=Math.sin(ph*Math.PI)*.75;
      return <div key={"m"+i} style={{position:"absolute",left:x,top:y,width:i%4?3:5,height:i%4?3:5,borderRadius:"50%",background:i%7===3?"#DCEAFF":C.goldHi,opacity:o,boxShadow:`0 0 8px ${i%7===3?C.ice:C.gold}`}}/>;})}
  </div>;
};
// 前景光：画面边缘的大号失焦光圆、前景微粒、斜向漏光。不画线框。只在人物缩成小窗时出现。
export const Foreground:React.FC<{t:number;W:number;H:number;amount:number}>=({t,W,H,amount})=>{
  if(amount<.01)return null;
  const land=W>H;
  const orbs:[number,number,number][]=land?[[-.04,.92,300],[1.02,.06,260]]:[[-.08,.86,340],[1.06,.2,300]];
  return <div style={{position:"absolute",inset:0,pointerEvents:"none",opacity:amount,overflow:"hidden"}}>
    {orbs.map(([x,y,r],i)=><div key={i} style={{position:"absolute",left:x*W-r/2+Math.sin(t*.3+i)*18,top:y*H-r/2+Math.cos(t*.25+i)*14,width:r,height:r,borderRadius:"50%",background:"radial-gradient(circle,rgba(255,236,196,.22) 0%,rgba(232,194,122,.12) 50%,rgba(232,194,122,.04) 66%,transparent 70%)"}}/>)}
    <div style={{position:"absolute",right:-W*.15,top:-H*.1,width:W*.5,height:H*.45,background:"radial-gradient(closest-side,rgba(255,200,130,.14),transparent)",transform:`translate3d(${Math.sin(t*.2)*20}px,0,0)`}}/>
    {Array.from({length:9},(_,i)=>{const life=6+rand(i+90)*5,ph=((t+rand(i+70)*life)%life)/life,edge=i%2?rand(i+80)*.22:.78+rand(i+80)*.22,x=edge*W+Math.sin(t*.5+i)*20,y=H*(1.05-ph*1.15),o=Math.sin(ph*Math.PI)*.9,s=i%3?5:8;
      return <div key={i} style={{position:"absolute",left:x,top:y,width:s,height:s,borderRadius:"50%",background:C.goldHi,opacity:o,boxShadow:`0 0 12px ${C.gold},0 0 3px #fff`}}/>;})}
  </div>;
};
// 图标：实心徽标（不再用线描），弹入出现。
const ICON_GLYPH:Record<IconName,Glyph>={transit:"metro",school:"school",hospital:"hospital",shop:"bag",building:"building",tree:"tree",clock:"clock",up:"up",down:"down",home:"house",doc:"doc",family:"family",pin:"pin",car:"car"};
export const Icon:React.FC<{name:IconName;t:number;at:number;size:number;color?:string;style?:React.CSSProperties}>=({name,t,at,size,color=C.gold,style})=>{
  const p=enter(t,at,.5,EASE.back);
  return <span style={{display:"inline-flex",opacity:Math.min(1,p*2),transform:`scale(${mix(.5,1,p)})`,...style}}><GlyphIcon name={ICON_GLYPH[name]} size={size} color={color}/></span>;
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
export {GOLD_TEXT};
