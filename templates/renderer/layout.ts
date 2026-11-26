// 画幅排版：竖屏 9:16（1080×1920）与横屏 16:9（1920×1080）各自独立排版，不拉伸。
// 渲染器、包装台网页、check:episode 都从这里取坐标；scripts/episode-lib.mjs 内的同名常量由测试核对一致。
export type Aspect="9:16"|"16:9";
export type Box=[number,number,number,number];
export type Kind="type"|"cards"|"sticker"|"band"|"compare"|"focus";
export type Layout={
  aspect:Aspect;W:number;H:number;fontScale:number;typeScale:number;
  heading:{x:number;y:number;w:number};progress:{x:number;y:number;w:number};
  dock:{circle:[number,number,number,number,number];rect:[number,number,number,number,number]};
  platform:Box[];faceBox:Box;safe:Box;
  subtitle:{x:number;y:number;width:number;font:number;maxChars:number};
  overlayBox:Box;
  cards:{x:number;y:number;w:number;h:number;hFull:number;gap:number;summaryY:number};
  // 大卡片内的实景区：竖屏在卡的上半，横屏在卡的右侧。
  typeSide:Box;typeTextW:number;watermark:{right:number;top:number;size:number};
  type:Box;sticker:{x:number;y:number};overlaySticker:{x:number;y:number};
  compare:{dir:"col"|"row";a:Box;b:Box;arrow:[number,number,number]};
  band:Box;bandCaption:{x:number;y:number};focus:{x:number;y:number};
  hero:Box;carousel:{w:number;h:number;step:number;side:number};
  boxes:Record<Kind,Box[]>;
};
const P_HERO:Box=[64,540,820,800];
const L_HERO:Box=[96,260,1360,640];
const portrait:Layout={
  aspect:"9:16",W:1080,H:1920,fontScale:1,typeScale:1,
  heading:{x:64,y:330,w:530},progress:{x:64,y:244,w:520},
  dock:{circle:[656,238,220,220,110],rect:[630,205,230,286,28]},
  platform:[[0,0,1080,180],[900,520,180,1080],[0,1550,1080,370]],faceBox:[300,380,480,560],safe:[64,190,836,1320],
  subtitle:{x:180,y:1410,width:720,font:48,maxChars:13},
  overlayBox:[64,1050,820,280],
  cards:{x:64,y:540,w:820,h:800,hFull:800,gap:20,summaryY:1260},
  typeSide:[92,564,764,400],typeTextW:764,watermark:{right:190,top:880,size:440},
  type:P_HERO,sticker:{x:64,y:540},overlaySticker:{x:64,y:1060},
  compare:{dir:"col",a:[92,564,764,360],b:[92,940,764,376],arrow:[110,904,0]},
  band:P_HERO,bandCaption:{x:92,y:1260},focus:{x:64,y:540},
  hero:P_HERO,carousel:{w:720,h:760,step:430,side:.74},
  boxes:{cards:[P_HERO],band:[P_HERO],compare:[P_HERO],type:[P_HERO],sticker:[P_HERO],focus:[P_HERO]},
};
const landscape:Layout={
  aspect:"16:9",W:1920,H:1080,fontScale:.9,typeScale:1.32,
  heading:{x:96,y:116,w:900},progress:{x:96,y:72,w:620},
  dock:{circle:[1580,110,240,240,120],rect:[1556,92,280,350,28]},
  platform:[[0,0,1920,60],[0,1010,1920,70]],faceBox:[640,90,640,640],safe:[96,60,1364,950],
  subtitle:{x:360,y:930,width:1200,font:48,maxChars:22},
  overlayBox:[96,560,520,320],
  cards:{x:96,y:260,w:1360,h:640,hFull:640,gap:24,summaryY:820},
  typeSide:[760,284,672,592],typeTextW:620,watermark:{right:420,top:470,size:400},
  type:L_HERO,sticker:{x:96,y:260},overlaySticker:{x:96,y:580},
  compare:{dir:"row",a:[120,284,640,592],b:[776,284,656,592],arrow:[730,530,-90]},
  band:L_HERO,bandCaption:{x:120,y:780},focus:{x:96,y:260},
  hero:L_HERO,carousel:{w:700,h:600,step:560,side:.74},
  boxes:{cards:[L_HERO],band:[L_HERO],compare:[L_HERO],type:[L_HERO],sticker:[L_HERO],focus:[L_HERO]},
};
export const layoutFor=(aspect?:string):Layout=>aspect==="16:9"?landscape:portrait;
export const headingBox=(L:Layout):Box=>[L.heading.x,L.heading.y,L.heading.w,L.aspect==="16:9"?150:190];
// 当前镜头图文的占用矩形（含图文整体拖动后的位移与缩放）。
export function sceneBoxes(L:Layout,scene:{kind:Kind;overlay?:boolean;placement?:{x:number;y:number;scale:number}}):Box[]{
  const boxes:Box[]=scene.overlay?[L.overlayBox]:[headingBox(L),...L.boxes[scene.kind]];
  const p=scene.placement;
  return p?boxes.map(([x,y,w,h])=>[x*p.scale+p.x,y*p.scale+p.y,w*p.scale,h*p.scale] as Box):boxes;
}
export const unionBox=(boxes:Box[]):Box=>{const x=Math.min(...boxes.map(b=>b[0])),y=Math.min(...boxes.map(b=>b[1]));return [x,y,Math.max(...boxes.map(b=>b[0]+b[2]))-x,Math.max(...boxes.map(b=>b[1]+b[3]))-y];};
