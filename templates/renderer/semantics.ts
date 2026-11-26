// 按台词语义自动选用辅助元素：图标、序号徽章、数字计数与比例环。只读文字，不改原文、不编造数据。
export type IconName="transit"|"school"|"hospital"|"shop"|"building"|"tree"|"clock"|"up"|"down"|"home"|"doc"|"family"|"pin"|"car";
const ICONS:[RegExp,IconName][]=[
  [/地铁|通勤|轨道|公交|交通|站/,"transit"],[/学校|学区|教育|上学|幼儿园/,"school"],[/医院|医疗/,"hospital"],
  [/商场|超市|配套|商业|买菜|生活圈/,"shop"],[/物业|电梯|楼道|大堂|楼栋|楼层/,"building"],[/公园|绿化|小区环境|绿地|景观/,"tree"],
  [/早晚|时间|分钟|小时|周期|多久/,"clock"],[/涨|上升|升值|上调/,"up"],[/跌|下降|降价|贬值|下调/,"down"],
  [/居住|住|户型|房子|装修|面积|朝向/,"home"],[/合同|政策|贷款|手续|规划|产权|税/,"doc"],[/家人|孩子|老人|家庭/,"family"],
  [/地段|位置|片区|实地|小区|板块/,"pin"],[/停车|车位|开车/,"car"],
];
export const iconFor=(...texts:(string|undefined)[]):IconName|undefined=>{const s=texts.filter(Boolean).join(" ");return ICONS.find(([re])=>re.test(s))?.[1];};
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
