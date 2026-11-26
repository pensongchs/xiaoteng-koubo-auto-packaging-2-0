export type WindowKind="full"|"circle"|"rect"|"hidden";
export type WindowState={kind:WindowKind;box:number[];opacity:number};
export type WindowChange={at:number;start:number;end:number;from:WindowState;to:WindowState;morph:boolean};
export const fullWindow=(W=1080,H=1920):WindowState=>({kind:"full",box:[0,0,W,H,0],opacity:1});
// 与 design.ts 的 SMOOTH 相同（easeInOutCubic），人物窗缩放与图文转场共用一条缓动。
const smooth=(x:number)=>{const t=Math.max(0,Math.min(1,x));return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;};

export function samplePresenter(changes:WindowChange[],t:number,canvas:[number,number]=[1080,1920]){
  let state=fullWindow(...canvas);let active:WindowChange|undefined;
  for(const change of changes){
    if(t<change.start)break;
    if(t>=change.end){state=change.to;continue;}
    const p=smooth((t-change.start)/(change.end-change.start));
    state={kind:change.to.kind,box:change.from.box.map((value,i)=>value+(change.to.box[i]-value)*p),opacity:change.from.opacity+(change.to.opacity-change.from.opacity)*p};
    active=change;
  }
  return {...state,active};
}

// 始终从当前实际矩形开始，只改变一个持续播放的视频层。
export function buildPresenterTimeline(requests:{at:number;target:WindowState}[],canvas:[number,number]=[1080,1920]):WindowChange[]{
  const changes:WindowChange[]=[];let previous=fullWindow(...canvas);
  for(const request of requests){
    const next=request.target;
    if(next.kind===previous.kind)continue;
    const toDock=next.kind==="circle"||next.kind==="rect";
    const fromDock=previous.kind==="circle"||previous.kind==="rect";
    const morph=(previous.kind==="full"&&toDock)||(fromDock&&next.kind==="full");
    const start=request.at-(previous.kind==="full"&&toDock?.55:next.kind==="full"?0:.1);
    const end=request.at+(next.kind==="full"?(fromDock?.66:.38):next.kind==="hidden"?.28:previous.kind==="full"?.16:.5);
    let from:WindowState=samplePresenter(changes,start,canvas);
    let to={...next,box:[...next.box]};
    if(next.kind==="hidden")to={...to,box:[...from.box]};
    if(from.opacity<.001)from={...from,box:[...to.box]};
    changes.push({at:request.at,start,end,from,to,morph});previous=to;
  }
  return changes;
}
