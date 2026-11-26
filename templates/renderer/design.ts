import type React from "react";
import {Easing,interpolate} from "remotion";
import {SMOOTH as SMOOTH_RULE,DUR as DUR_RULE,TONES,carouselIndexOf} from "./rules.mjs";
import type {Tone,ToneName} from "./rules.mjs";
export {TONES};
export type {Tone,ToneName};
// 口播包装统一设计系统：色板、字号、材质、缓动。所有组件只从这里取值，不写散值。
export const C={
  ink:"#F6F2EA",inkDim:"rgba(240,232,218,.62)",gold:"#E8C27A",goldHi:"#F7E3B5",goldDeep:"#A97F3E",
  ice:"#9CC4F0",iceHi:"#DCEAFF",wine:"#D9788C",bg:"#0E0C0A",paper:"#FBF6EC",paperInk:"#1C1813",
  char:"#17130F",charHi:"#2A241D",
};
export const GOLD_TEXT="linear-gradient(180deg,#FFF7E3 0%,#F4DDAA 42%,#DDB672 74%,#A98048 100%)";
export const INK_TEXT="linear-gradient(180deg,#FFFFFF 0%,#F7F2E9 55%,#DCCFB8 100%)";
// 质感底：暖黑炭灰 + 金色柔光；冰蓝只留极小面积点缀。颗粒为确定性 SVG 噪点。
export const TEXTURE_BG="radial-gradient(1000px 760px at 14% 8%,rgba(232,194,122,.2),transparent 62%),radial-gradient(900px 900px at 92% 90%,rgba(196,140,70,.14),transparent 60%),radial-gradient(380px 380px at 86% 16%,rgba(156,196,240,.05),transparent 70%),linear-gradient(165deg,#241E18 0%,#18140F 45%,#120F0C 75%,#0C0A08 100%)";
export const GRAIN=`url("data:image/svg+xml;utf8,${encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='260' height='260'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 .94 0 0 0 0 .82 0 0 0 .9 -.25'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>")}")`;
// 卡片材质：烟熏暖玻璃、黑金、暖白纸。只在描边、数字和小面积提亮。
export const SURFACE={
  glass:{background:"linear-gradient(158deg,rgba(66,58,48,.86) 0%,rgba(34,30,25,.9) 55%,rgba(20,17,14,.93) 100%)",boxShadow:"0 30px 60px -18px rgba(0,0,0,.7),0 10px 22px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,244,225,.18)"},
  gold:{background:"linear-gradient(158deg,rgba(78,66,46,.94) 0%,rgba(38,33,25,.96) 55%,rgba(20,18,14,.97) 100%)",boxShadow:"0 30px 60px -18px rgba(0,0,0,.7),0 0 36px rgba(232,194,122,.16),inset 0 1px 0 rgba(255,240,205,.28)"},
  paper:{background:"linear-gradient(150deg,#FFFCF5 0%,#F3EBDC 60%,#E4D8C2 100%)",boxShadow:"0 26px 50px -16px rgba(0,0,0,.6),0 8px 18px rgba(0,0,0,.28),inset 0 1px 0 rgba(255,255,255,.7),inset 0 -2px 0 rgba(120,96,60,.12)"},
} as const;
export const R={card:26,chip:16,pill:999};
// 1080×1920 字号阶梯：展示 112/96/76，标题 80/68，卡片 54，标签 28，字幕 48。
export const T={display:(n:number)=>n<=4?112:n<=7?96:76,title:(n:number)=>n<=6?80:68,card:(n:number)=>n<=3?56:46,label:28,caption:48};
export const UI_FONT='"PingFang SC","Noto Sans CJK SC","Noto Sans SC",sans-serif';
export const CLAMP={extrapolateLeft:"clamp",extrapolateRight:"clamp"} as const;
// 统一缓动：入场快进慢停，强调轻微回弹，位移两端缓，退场先慢后快。
// SMOOTH：转场统一缓动（easeInOutCubic），两端速度为0，中点最快，交接帧落在中点。
export const SMOOTH=SMOOTH_RULE;
export const EASE={out:Easing.bezier(.16,1,.3,1),back:Easing.bezier(.3,1.38,.55,1),move:Easing.bezier(.65,0,.35,1),exit:Easing.bezier(.55,0,.8,.3)};
export const DUR=DUR_RULE;
export const enter=(t:number,at:number,d=DUR.enter,ease=EASE.out)=>interpolate(t,[at,at+d],[0,1],{...CLAMP,easing:ease});
export const mix=(a:number,b:number,p:number)=>a+(b-a)*p;
// 轮播焦点下标：随各张出场点用 SMOOTH 推进，两端速度为 0。
export const carouselIndex=(ats:number[],t:number,dur=DUR_RULE.carousel)=>carouselIndexOf(ats,t,dur);


// 多色板：黑金为底，冰蓝/青绿/暖橙/淡紫按卡片语义轮换（规则见 rules.mjs sceneTone/slideTones）。
export const toneOf=(name?:string):Tone=>TONES[name as ToneName]||TONES.gold;
export const rgba=(c:readonly number[],a:number)=>`rgba(${c[0]},${c[1]},${c[2]},${a})`;
// 卡片材质随色调：深色渐变玻璃（不平涂），色调只出现在柔光阴影与顶部高光。
export const toneSurface=(t:Tone,strong=false):React.CSSProperties=>({background:`linear-gradient(158deg,${t.card[0]} 0%,${t.card[1]} 55%,${t.card[2]} 100%)`,boxShadow:`0 30px 60px -18px rgba(0,0,0,.7),0 10px 22px rgba(0,0,0,.35),0 0 ${strong?42:28}px ${rgba(t.glow,strong?.2:.12)},inset 0 1px 0 ${rgba(t.glow,.32)}`});
