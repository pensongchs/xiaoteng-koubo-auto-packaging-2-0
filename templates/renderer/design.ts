import {Easing,interpolate} from "remotion";
// 口播包装统一设计系统：色板、字号、材质、缓动。所有组件只从这里取值，不写散值。
export const C={
  ink:"#F6F2EA",inkDim:"rgba(232,236,244,.62)",gold:"#E8C27A",goldHi:"#F7E3B5",goldDeep:"#A97F3E",
  ice:"#9CC4F0",iceHi:"#DCEAFF",wine:"#D9788C",bg:"#0A121E",paper:"#FBF6EC",paperInk:"#16202E",
};
export const GOLD_TEXT="linear-gradient(180deg,#FFF7E3 0%,#F4DDAA 42%,#DDB672 74%,#A98048 100%)";
export const INK_TEXT="linear-gradient(180deg,#FFFFFF 0%,#F1F4F9 55%,#C9D4E3 100%)";
// 卡片材质：深色玻璃（墨蓝）、黑金、暖白纸。只在描边、数字和小面积提亮。
export const SURFACE={
  glass:{background:"linear-gradient(158deg,rgba(48,66,96,.86) 0%,rgba(22,33,52,.9) 55%,rgba(13,21,35,.93) 100%)",border:"1.5px solid rgba(196,216,246,.16)",boxShadow:"0 30px 60px -18px rgba(2,6,14,.7),0 10px 22px rgba(2,6,14,.35),inset 0 1px 0 rgba(236,244,255,.16)"},
  gold:{background:"linear-gradient(158deg,rgba(78,66,46,.94) 0%,rgba(38,33,25,.96) 55%,rgba(20,18,14,.97) 100%)",border:"1.5px solid rgba(232,194,122,.55)",boxShadow:"0 30px 60px -18px rgba(2,6,14,.7),0 0 36px rgba(232,194,122,.16),inset 0 1px 0 rgba(255,240,205,.28)"},
  paper:{background:"linear-gradient(150deg,#FFFCF5 0%,#F3EBDC 60%,#E4D8C2 100%)",border:"1.5px solid rgba(255,255,255,.9)",boxShadow:"0 26px 50px -16px rgba(2,6,14,.6),0 8px 18px rgba(2,6,14,.28),inset 0 -2px 0 rgba(120,96,60,.12)"},
} as const;
export const R={card:26,chip:16,pill:999};
// 1080×1920 字号阶梯：展示 112/96/76，标题 80/68，卡片 54，标签 28，字幕 48。
export const T={display:(n:number)=>n<=4?112:n<=7?96:76,title:(n:number)=>n<=6?80:68,card:(n:number)=>n<=3?56:46,label:28,caption:48};
export const UI_FONT='"PingFang SC","Noto Sans CJK SC","Noto Sans SC",sans-serif';
export const CLAMP={extrapolateLeft:"clamp",extrapolateRight:"clamp"} as const;
// 统一缓动：入场快进慢停，强调轻微回弹，位移两端缓，退场先慢后快。
// SMOOTH：转场统一缓动（easeInOutCubic），两端速度为0，中点最快，交接帧落在中点。
export const SMOOTH=(x:number)=>{const t=Math.max(0,Math.min(1,x));return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;};
export const EASE={out:Easing.bezier(.16,1,.3,1),back:Easing.bezier(.3,1.38,.55,1),move:Easing.bezier(.65,0,.35,1),exit:Easing.bezier(.55,0,.8,.3)};
export const DUR={enter:.56,stagger:.045,focus:.42,exit:.34,glint:.8,handoff:.5};
export const enter=(t:number,at:number,d=DUR.enter,ease=EASE.out)=>interpolate(t,[at,at+d],[0,1],{...CLAMP,easing:ease});
export const mix=(a:number,b:number,p:number)=>a+(b-a)*p;
