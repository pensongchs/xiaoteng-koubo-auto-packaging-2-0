import { SceneMode, SurfaceVariant } from './analyzer';
import { PackagingType, Tone } from './templates';

export type Ratio = '16:9' | '9:16';

export type DesignPattern =
  | 'highlight-type'
  | 'sticker-card'
  | 'broll-band'
  | 'kinetic-type'
  | 'corner-index'
  | 'object-callout'
  | 'edge-stack'
  | 'split-evidence'
  | 'number-lockup'
  | 'quote-lockup'
  | 'chapter-band'
  | 'comparison-axis'
  | 'process-flow'
  | 'chapter-rail'
  | 'editorial-canvas'
  | 'metric-story'
  | 'photo-stack'
  | 'floorplan-spotlight'
  | 'bar-chart'
  | 'line-chart'
  | 'mortgage-gauge'
  | 'location-radar'
  | 'amenity-orbit';

export type DesignPatternPreset = {
  pattern: DesignPattern;
  label: string;
  hint: string;
  type: PackagingType;
  eyebrow: string;
  text: string;
  subtext: string;
  details: string[];
  tone: Tone;
  animation: 'rise' | 'slide' | 'scale' | 'draw' | 'reveal' | 'trace';
  sceneMode: SceneMode;
  surface: SurfaceVariant;
};

export type ShotContext = {
  facePosition?: 'left' | 'center' | 'right' | 'none';
  shotSize?: 'close' | 'medium' | 'wide' | 'detail';
  motion?: 'static' | 'push' | 'pan-left' | 'pan-right' | 'handheld';
  negativeSpace?: 'left' | 'right' | 'top' | 'mixed' | 'none';
  gestureSide?: 'left' | 'right' | 'center' | 'none';
  visualDensity?: 'low' | 'medium' | 'high';
};

export type PackagingPlanItem = {
  type: PackagingType;
  name?: string;
  eyebrow?: string;
  text: string;
  accent?: string;
  subtext?: string;
  details?: string[];
  start: number;
  end: number;
  x?: number;
  y?: number;
  width?: number;
  scale?: number;
  tone?: Tone;
  animation?: 'rise' | 'slide' | 'scale' | 'draw' | 'reveal' | 'trace';
  priority?: number;
  sceneMode?: SceneMode;
  surface?: SurfaceVariant;
  pattern?: DesignPattern;
  sourceText?: string;
  designNote?: string;
  safetyNote?: string;
  shotContext?: ShotContext;
  assetName?: string;
};

export type PackagingPlan = {
  schemaVersion: 3;
  title: string;
  ratio: Ratio;
  duration?: number;
  videoName?: string;
  transcriptName?: string;
  copy?: string;
  timedSegments?: Array<{ text: string; start?: number; end?: number }>;
  subtitleEnabled?: boolean;
  planningSummary?: string;
  items: PackagingPlanItem[];
};

export const DESIGN_PATTERN_LABELS: Record<DesignPattern, string> = {
  'highlight-type': '色块重点',
  'sticker-card': '文字贴纸',
  'broll-band': '横屏素材带',
  'kinetic-type': '动势大字',
  'corner-index': '角标索引',
  'object-callout': '对象引线',
  'edge-stack': '边缘信息栈',
  'split-evidence': '证据分屏',
  'number-lockup': '数字锁定',
  'quote-lockup': '观点定格',
  'chapter-band': '章节带',
  'comparison-axis': '对比轴',
  'process-flow': '流程节点',
  'chapter-rail': '章节进度轨',
  'editorial-canvas': '全屏解释画布',
  'metric-story': '叙事数字图表',
  'photo-stack': '实景双层图片',
  'floorplan-spotlight': '户型图聚焦',
  'bar-chart': '柱状数据',
  'line-chart': '折线趋势',
  'mortgage-gauge': '房贷仪表',
  'location-radar': '区位雷达',
  'amenity-orbit': '配套环绕',
};

export const DESIGN_PATTERNS = Object.keys(DESIGN_PATTERN_LABELS) as DesignPattern[];

export const DESIGN_PATTERN_PRESETS: DesignPatternPreset[] = [
  { pattern: 'highlight-type', label: '色块重点', hint: '大字与重点色块', type: 'headline', eyebrow: '', text: '先看生活品质', subtext: '', details: [], tone: 'yellow', animation: 'reveal', sceneMode: 'type-aroll', surface: 'bare' },
  { pattern: 'sticker-card', label: '文字贴纸', hint: '纸片落下与短句强调', type: 'headline', eyebrow: '', text: '看一眼就有判断', subtext: '', details: [], tone: 'yellow', animation: 'scale', sceneMode: 'type-aroll', surface: 'paper' },
  { pattern: 'broll-band', label: '横屏素材带', hint: '保留原比例，上下虚化', type: 'evidence', eyebrow: '', text: '先看公共空间', subtext: '', details: [], tone: 'yellow', animation: 'rise', sceneMode: 'full-evidence', surface: 'media' },
  { pattern: 'kinetic-type', label: '动势大字', hint: '钩子与核心判断', type: 'headline', eyebrow: 'KEY FINDING', text: '真正稀缺的是采光', subtext: '一次只强调一个判断', details: [], tone: 'blue', animation: 'reveal', sceneMode: 'type-aroll', surface: 'bare' },
  { pattern: 'corner-index', label: '角标索引', hint: '低干扰章节提示', type: 'stamp', eyebrow: 'BUYER NOTE', text: '看房提醒', subtext: '先核对噪音和采光', details: [], tone: 'red', animation: 'trace', sceneMode: 'type-aroll', surface: 'outline' },
  { pattern: 'object-callout', label: '空间引线', hint: '客厅卧室与细节', type: 'marker', eyebrow: 'SPACE NOTE', text: '客厅开间', subtext: '现场尺度', details: [], tone: 'green', animation: 'trace', sceneMode: 'type-aroll', surface: 'bare' },
  { pattern: 'edge-stack', label: '贴边参数栈', hint: '面积户型与朝向', type: 'pill', eyebrow: 'QUICK FACTS', text: '户型速览', subtext: '', details: ['98㎡', '三房两卫', '南北通透'], tone: 'yellow', animation: 'draw', sceneMode: 'structured-aroll', surface: 'bare' },
  { pattern: 'split-evidence', label: '证据分屏', hint: '人物与真实素材并置', type: 'evidence', eyebrow: 'ON SITE', text: '现场采光', subtext: '选择真实图片或视频', details: [], tone: 'blue', animation: 'scale', sceneMode: 'evidence-split', surface: 'media' },
  { pattern: 'number-lockup', label: '巨幅数字', hint: '总价首付月供面积', type: 'stat', eyebrow: 'BUDGET', text: '35 万', subtext: '参考首付', details: [], tone: 'green', animation: 'scale', sceneMode: 'type-aroll', surface: 'bare' },
  { pattern: 'quote-lockup', label: '观点定格', hint: '一句购房判断', type: 'quote', eyebrow: 'POINT OF VIEW', text: '买房先看五年后的生活', subtext: '购房判断', details: [], tone: 'blue', animation: 'rise', sceneMode: 'structured-aroll', surface: 'paper' },
  { pattern: 'chapter-band', label: '章节带', hint: '空间或话题切换', type: 'chapter', eyebrow: 'PART 02', text: '再看居住动线', subtext: '本段重点', details: [], tone: 'blue', animation: 'slide', sceneMode: 'chapter-reset', surface: 'bare' },
  { pattern: 'comparison-axis', label: '取舍对比轴', hint: '优点与代价同屏', type: 'compare', eyebrow: 'TRADE OFF', text: '怎么选', subtext: '把选择代价说清楚', details: ['通勤更近', '面积更大'], tone: 'yellow', animation: 'reveal', sceneMode: 'structured-aroll', surface: 'outline' },
  { pattern: 'process-flow', label: '看房流程', hint: '节点依次点亮', type: 'list', eyebrow: 'CHECK ROUTE', text: '看房顺序', subtext: '先外部再室内', details: ['小区环境', '楼道物业', '户型采光'], tone: 'green', animation: 'draw', sceneMode: 'structured-aroll', surface: 'bare' },
  { pattern: 'chapter-rail', label: '章节进度轨', hint: '长口播结构定位', type: 'chapter', eyebrow: 'CHAPTER', text: '五个价值信号', subtext: '', details: ['环境', '人群', '底商', '物业', '停车'], tone: 'yellow', animation: 'reveal', sceneMode: 'chapter-reset', surface: 'glass' },
  { pattern: 'editorial-canvas', label: '全屏蓝图', hint: '复杂因果与空间解释', type: 'list', eyebrow: 'VALUE SIGNAL', text: '居住品质如何变化', subtext: '从人群和秩序开始', details: ['自住减少', '租住上升', '维护乏力'], tone: 'yellow', animation: 'scale', sceneMode: 'visual-explainer', surface: 'paper' },
  { pattern: 'metric-story', label: '叙事数字', hint: '数字与递增关系', type: 'stat', eyebrow: 'SIGNAL COUNT', text: '5 个信号', subtext: '两三个同时出现就要注意', details: ['从生活细节开始'], tone: 'yellow', animation: 'scale', sceneMode: 'structured-aroll', surface: 'bare' },
  { pattern: 'photo-stack', label: '实景双层图片', hint: '主图与局部细节同屏', type: 'evidence', eyebrow: 'ROOM DETAIL', text: '客厅采光', subtext: '主画面 + 细节特写', details: [], tone: 'blue', animation: 'scale', sceneMode: 'full-evidence', surface: 'media' },
  { pattern: 'floorplan-spotlight', label: '户型图聚焦', hint: '房间与动线高亮', type: 'evidence', eyebrow: 'FLOOR PLAN', text: '动静分区', subtext: '高亮当前讲解空间', details: ['客厅', '主卧', '厨房'], tone: 'green', animation: 'trace', sceneMode: 'full-evidence', surface: 'media' },
  { pattern: 'bar-chart', label: '柱状图', hint: '面积价格配套对比', type: 'stat', eyebrow: 'COMMUNITY DATA', text: '配套完整度', subtext: '数据仅用于本期对比', details: ['交通', '教育', '商业', '医疗'], tone: 'blue', animation: 'draw', sceneMode: 'visual-explainer', surface: 'glass' },
  { pattern: 'line-chart', label: '折线趋势', hint: '成交价或供需变化', type: 'stat', eyebrow: 'PRICE TREND', text: '近期价格趋势', subtext: '关注方向，不只看单点', details: ['Q1', 'Q2', 'Q3', 'Q4'], tone: 'green', animation: 'trace', sceneMode: 'visual-explainer', surface: 'glass' },
  { pattern: 'mortgage-gauge', label: '房贷仪表', hint: '月供与收入压力', type: 'stat', eyebrow: 'PAYMENT RATIO', text: '32%', subtext: '月供占收入比', details: ['建议留出应急空间'], tone: 'yellow', animation: 'scale', sceneMode: 'visual-explainer', surface: 'glass' },
  { pattern: 'location-radar', label: '区位雷达', hint: '通勤与城市节点', type: 'marker', eyebrow: 'LOCATION', text: '通勤半径', subtext: '30 分钟生活圈', details: ['地铁', '商圈', '学校'], tone: 'blue', animation: 'scale', sceneMode: 'visual-explainer', surface: 'glass' },
  { pattern: 'amenity-orbit', label: '配套环绕', hint: '小区周边配套关系', type: 'pill', eyebrow: 'LIFE NETWORK', text: '生活配套', subtext: '日常需求是否闭环', details: ['地铁', '学校', '公园', '商场'], tone: 'green', animation: 'draw', sceneMode: 'visual-explainer', surface: 'bare' },
];

export function defaultPatternForType(type: PackagingType): DesignPattern {
  if (type === 'chapter') return 'chapter-band';
  if (type === 'marker') return 'object-callout';
  if (type === 'stat') return 'number-lockup';
  if (type === 'list') return 'process-flow';
  if (type === 'pill') return 'edge-stack';
  if (type === 'compare') return 'comparison-axis';
  if (type === 'quote') return 'quote-lockup';
  if (type === 'evidence') return 'split-evidence';
  if (type === 'stamp') return 'corner-index';
  return 'kinetic-type';
}

const packagingTypes = new Set<PackagingType>([
  'chapter', 'keyword', 'marker', 'headline', 'stat', 'list', 'pill', 'compare', 'quote', 'stamp', 'evidence',
]);

export function parsePackagingPlan(source: string): PackagingPlan {
  const value = JSON.parse(source) as Partial<PackagingPlan>;
  if (!value || typeof value !== 'object' || !Array.isArray(value.items)) {
    throw new Error('方案文件缺少 items 列表');
  }
  if (value.ratio !== '16:9' && value.ratio !== '9:16') {
    throw new Error('方案比例必须是 16:9 或 9:16');
  }
  if (!value.items.length) throw new Error('方案中没有包装效果');
  value.items.forEach((item, index) => {
    if (!item || !packagingTypes.has(item.type)) throw new Error(`第 ${index + 1} 个包装类型无效`);
    if (!item.text?.trim()) throw new Error(`第 ${index + 1} 个包装缺少主文字`);
    if (!Number.isFinite(item.start) || !Number.isFinite(item.end) || item.end <= item.start) {
      throw new Error(`第 ${index + 1} 个包装时间无效`);
    }
  });
  return {
    schemaVersion: 3,
    title: value.title?.trim() || '本期房地产口播包装方案',
    ratio: value.ratio,
    duration: value.duration,
    videoName: value.videoName,
    transcriptName: value.transcriptName,
    copy: value.copy,
    timedSegments: value.timedSegments,
    subtitleEnabled: value.subtitleEnabled,
    planningSummary: value.planningSummary,
    items: value.items,
  };
}
