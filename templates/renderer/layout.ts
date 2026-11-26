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
  // 大字镜头的配图区：竖屏在文字下方补实景条，横屏在右侧补实景框；文字区宽度相应收窄。
  typeSide:Box;typeTextW:number;watermark:{right:number;top:number;size:number};
  type:Box;sticker:{x:number;y:number};overlaySticker:{x:number;y:number};
  compare:{dir:"col"|"row";a:Box;b:Box;arrow:[number,number,number]};
  band:Box;bandCaption:{x:number;y:number};focus:{x:number;y:number};
  boxes:Record<Kind,Box[]>;
};
const portrait:Layout={
  aspect:"9:16",W:1080,H:1920,fontScale:1,typeScale:1,
  heading:{x:64,y:330,w:530},progress:{x:64,y:244,w:520},
  dock:{circle:[656,238,220,220,110],rect:[630,205,230,286,28]},
  platform:[[0,0,1080,180],[900,520,180,1080],[0,1550,1080,370]],faceBox:[300,380,480,560],safe:[64,190,836,1320],
  subtitle:{x:180,y:1410,width:720,font:48,maxChars:13},
  overlayBox:[64,1050,820,280],
  cards:{x:64,y:590,w:820,h:660,hFull:760,gap:26,summaryY:1272},
  typeSide:[64,1000,820,340],typeTextW:820,watermark:{right:190,top:880,size:440},
  type:[64,600,820,740],sticker:{x:64,y:660},overlaySticker:{x:64,y:1060},
  compare:{dir:"col",a:[64,640,820,250],b:[64,980,820,330],arrow:[110,904,0]},
  band:[64,600,816,540],bandCaption:{x:64,y:1186},focus:{x:64,y:1150},
  boxes:{cards:[[64,580,820,680],[64,1262,820,96]],band:[[64,590,820,560],[64,1166,820,170]],compare:[[64,620,820,700]],type:[[64,600,820,740]],sticker:[[64,600,820,740]],focus:[[64,600,820,740]]},
};
const landscape:Layout={
  aspect:"16:9",W:1920,H:1080,fontScale:.9,typeScale:1.32,
  heading:{x:96,y:116,w:900},progress:{x:96,y:72,w:620},
  dock:{circle:[1580,110,240,240,120],rect:[1556,92,280,350,28]},
  platform:[[0,0,1920,60],[0,1010,1920,70]],faceBox:[640,90,640,640],safe:[96,60,1364,950],
  subtitle:{x:360,y:930,width:1200,font:48,maxChars:22},
  overlayBox:[96,560,520,320],
  cards:{x:96,y:296,w:1360,h:500,hFull:590,gap:32,summaryY:822},
  typeSide:[1000,290,456,580],typeTextW:880,watermark:{right:420,top:470,size:400},
  type:[96,290,1360,580],sticker:{x:96,y:320},overlaySticker:{x:96,y:580},
  compare:{dir:"row",a:[96,340,620,380],b:[812,310,644,440],arrow:[730,530,-90]},
  band:[96,280,960,540],bandCaption:{x:1100,y:700},focus:{x:96,y:700},
  boxes:{cards:[[96,286,1360,520],[96,814,1360,90]],band:[[96,270,960,560],[1090,290,370,180],[1090,660,370,150]],compare:[[96,300,1360,460]],type:[[96,290,1360,580]],sticker:[[96,290,1360,580]],focus:[[96,496,1000,384]]},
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
