// 按台词语义自动选用辅助元素：图标、序号徽章、数字计数与比例环。只读文字，不改原文、不编造数据。
export type IconName="transit"|"school"|"hospital"|"shop"|"building"|"tree"|"clock"|"up"|"down"|"home"|"doc"|"family"|"pin"|"car";
const ICONS:[RegExp,IconName][]=[
  [/地铁|通勤|轨道|公交|交通|站/,"transit"],[/学校|学区|教育|上学|幼儿园/,"school"],[/医院|医疗/,"hospital"],
  [/商场|超市|配套|商业|买菜|生活圈/,"shop"],[/物业|电梯|楼道|大堂|楼栋|楼层/,"building"],[/公园|绿化|小区环境|绿地|景观/,"tree"],
  [/早晚|时间|分钟|小时|周期|多久/,"clock"],[/涨|上升|升值|上调/,"up"],[/跌|下降|降价|贬值|下调/,"down"],
  [/居住|住|户型|房子|装修|面积|朝向/,"home"],[/合同|政策|贷款|手续|规划|产权|税/,"doc"],[/家人|孩子|老人|家庭/,"family"],
  [/地段|位置|片区|实地|小区|板块/,"pin"],[/停车|车位|开车/,"car"],
];
// 先看组件文字本身（整词优先），再看原句；关键词前面紧跟否定（不是/不/别/没/无/并非）时不选；
// 涨跌、升降同时出现属于中性说法，不配上涨/下跌图标。
const NEG=/(不是|并非|不|别|没|无|非)[^\s，。]{0,3}$/;
export const iconFor=(...texts:(string|undefined)[]):IconName|undefined=>{
  for(const s of texts){
    if(!s)continue;
    let best:{at:number;name:IconName}|undefined;
    for(const [re,name] of ICONS){
      const g=new RegExp(re.source,"g");let m:RegExpExecArray|null;
      while((m=g.exec(s))){
        if(NEG.test(s.slice(Math.max(0,m.index-5),m.index)))continue;
        if((name==="up"||name==="down")&&/涨跌|升降|起伏/.test(s)&&!/上涨|大涨|下跌|大跌/.test(s))continue;
        if(!best||m.index<best.at)best={at:m.index,name};break;
      }
    }
    if(best)return best.name;
  }
  return undefined;
};
const CN:Record<string,number>={一:1,二:2,两:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9,十:10};
export const ordinalOf=(s?:string)=>{const m=s?.match(/第([一二三四五六七八九十])|^(首先)|^(其次)|^(最后)/);if(!m)return undefined;return m[1]?CN[m[1]]:m[2]?1:m[3]?2:undefined;};
// 文字里的数字：可计数（阿拉伯数字或「三成」「七折」这类比例）。返回显示前缀/后缀，供计数动画替换数字部分。
export function numberOf(text:string){
  const m=text.match(/(\d+(?:\.\d+)?)\s*(%|成|折|万|年|分钟|小时|倍|平|米|套|天|个)?/);
  if(m){const v=Number(m[1]);const unit=m[2]||"";const ratio=unit==="%"?v/100:unit==="成"?v/10:unit==="折"?v/10:undefined;return {start:m.index!,len:m[0].length-unit.length,value:v,decimals:(m[1].split(".")[1]||"").length,ratio:ratio!==undefined&&ratio>0&&ratio<=1?ratio:undefined};}
  const c=text.match(/([一二三四五六七八九十])(成|折)/);
  if(c)return {start:c.index!,len:1,value:CN[c[1]],decimals:0,ratio:CN[c[1]]/10,chinese:true};
  return undefined;
}
// MG 自动选用：按镜头类型与原文语义挑选图形组件，只看原文，不增加文字。
export type MgPick={line?:"up"|"down"|"flat";bars?:boolean;balance?:boolean;steps?:boolean;floor?:boolean;pin?:boolean;price?:boolean;dial?:number;circle?:boolean;arrow?:boolean;marks?:boolean[]};
export const negative=(s?:string)=>!!s&&/不是|并非|别|不要|不能|没有/.test(s);
export function mgFor(scene:{kind:string;title?:string;sourceText:string;items:{text:string;sourceText:string}[]}):MgPick{
  const all=[scene.title,scene.sourceText,...scene.items.flatMap(i=>[i.text,i.sourceText])].filter(Boolean).join(" "),pick:MgPick={};
  if(/涨跌|走势|行情/.test(all))pick.line="flat";else if(/涨|升值|上涨/.test(all))pick.line="up";else if(/跌|降价|下行/.test(all))pick.line="down";
  if(scene.kind==="compare")pick.balance=true;
  if(scene.kind==="cards"&&scene.items.length>1)pick.steps=true;
  if(/楼道|电梯|楼层|物业|楼栋|户型/.test(all))pick.floor=true;
  if(/地段|实地|位置|小区|片区|走一走|板块/.test(all))pick.pin=true;
  if(/首付|房价|总价|预算|贷款|月供|万/.test(all))pick.price=true;
  const time=all.match(/(\d+)\s*分钟/);if(time)pick.dial=Math.min(1,Number(time[1])/60);
  if(scene.kind==="focus")pick.circle=true;
  if(scene.kind==="band")pick.arrow=true;
  if(scene.kind==="sticker"||scene.kind==="compare")pick.marks=scene.items.map((it,i)=>scene.kind==="compare"?i===1:!negative(it.text||it.sourceText));
  const n=numberOf(scene.items.map(i=>i.text).join(" "));if(n&&!n.ratio&&!time&&scene.kind==="type")pick.bars=true;
  return pick;
}
