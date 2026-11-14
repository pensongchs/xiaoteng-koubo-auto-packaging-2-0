import { PackagingType, Tone } from './templates';

export type SceneMode = 'clean-aroll' | 'type-aroll' | 'structured-aroll' | 'evidence-split' | 'full-evidence' | 'visual-explainer' | 'chapter-reset';
export type SurfaceVariant = 'bare' | 'glass' | 'paper' | 'media' | 'outline';

export type TranscriptSegment = {
  text: string;
  start?: number;
  end?: number;
};

export type ScheduledSegment = {
  text: string;
  start: number;
  end: number;
};

export type SemanticNode = {
  id: number;
  source: string;
  display: string;
  subtext: string;
  details: string[];
  accent: string;
  reason: string;
  type: PackagingType;
  tone: Tone;
  priority: number;
  selected: boolean;
  sceneMode: SceneMode;
  surface: SurfaceVariant;
  start: number;
  end: number;
};

const PROPERTY_WORDS = [
  '客厅', '主卧', '次卧', '卧室', '厨房', '餐厅', '卫生间', '阳台', '玄关', '书房',
  '采光', '通风', '收纳', '开间', '进深', '层高', '动线', '朝向', '南向', '北向',
  '地铁', '学校', '商业', '公园', '车位', '楼层', '户型', '面积', '首付', '月供',
];

const RISK_WORDS = ['风险', '注意', '缺点', '问题', '不要', '不能', '慎重', '噪音', '临街', '遮挡', '代价', '硬伤', '潮湿', '漏水'];
const TURN_WORDS = ['但是', '不过', '可问题是', '真正的问题', '反过来', '相比', '二选一', '取舍'];
const CONCLUSION_WORDS = ['真正', '核心', '重点', '结论', '值得', '适合', '不适合', '稀缺', '关键', '最重要'];
const CHAPTER_WORDS = ['先看', '接下来', '再看', '最后', '第一点', '第二点', '第三点'];

function clean(text: string) {
  return text.replace(/\s+/g, '').replace(/^[，,。；;：:]+|[，,。；;：:]+$/g, '');
}

function shorten(text: string, max = 12) {
  const cleaned = clean(text).replace(/^(其实|所以|然后|我们可以看到|我觉得|这个房子|这套房)/, '');
  return cleaned.length > max ? `${cleaned.slice(0, max)}…` : cleaned;
}

export function extractDetails(text: string, max = 4) {
  return text
    .replace(/[。！？]/g, '')
    .split(/[、，；]|以及|还有|分别是|包括|和(?=.{2,})/)
    .map((part) => clean(part)
      .replace(/^(但是|不过|相比|一边|另一边|它有|有|三个优点[:：]?|四个优点[:：]?|优点[:：]?)/, '')
      .replace(/(比较|相对|更加|更|很|也能看出来|能看出来|可以看出)/g, ''))
    .filter((part) => part.length >= 2)
    .map((part) => part.slice(0, 6))
    .slice(0, max);
}

export function extractAccent(text: string) {
  const number = text.match(/\d+(?:\.\d+)?\s*(?:万|元|㎡|平|%|年|层|套|房|室|厅|卫|公里|分钟|个月)?/)?.[0];
  if (number) return number.trim();
  const phrase = text.match(/(临街噪音|客厅采光|南向阳台|南北通透|动静分区|干湿分离|三房两卫|近地铁|学区配套|低楼层|高楼层|大开间|短进深)/)?.[0];
  if (phrase) return phrase;
  const risk = RISK_WORDS.find((word) => word !== '注意' && text.includes(word));
  if (risk) return risk;
  const propertyMatches = PROPERTY_WORDS.filter((word) => text.includes(word));
  if (propertyMatches.length) return propertyMatches.slice(0, 2).join('').slice(0, 8);
  const conclusion = CONCLUSION_WORDS.find((word) => text.includes(word));
  if (conclusion) return conclusion;
  return clean(text)
    .replace(/^(其实|所以|然后|但是|不过|我们可以看到|我觉得|这个房子|这套房|先看|接下来|再看|最后)/, '')
    .slice(0, 8);
}

export function buildTimeline(segments: TranscriptSegment[], duration: number): ScheduledSegment[] {
  if (!segments.length) return [];
  const hasCompleteTimecode = segments.every((segment) => segment.start !== undefined && segment.end !== undefined);
  if (hasCompleteTimecode) {
    return segments.map((segment) => ({
      text: segment.text,
      start: segment.start || 0,
      end: segment.end || (segment.start || 0) + 2,
    }));
  }

  const totalWeight = segments.reduce((sum, segment) => sum + Math.max(6, clean(segment.text).length), 0);
  let cursor = 0;
  return segments.map((segment, index) => {
    const weight = Math.max(6, clean(segment.text).length);
    const start = (cursor / totalWeight) * duration;
    cursor += weight;
    const end = index === segments.length - 1 ? duration : (cursor / totalWeight) * duration;
    return { text: segment.text, start: Number(start.toFixed(2)), end: Number(end.toFixed(2)) };
  });
}

function groupTimedTimeline(timeline: ScheduledSegment[]) {
  const grouped: ScheduledSegment[] = [];
  let current: ScheduledSegment | null = null;

  timeline.forEach((segment, index) => {
    current = current
      ? { ...current, text: `${current.text}${segment.text}`, end: segment.end }
      : { ...segment };

    const span = current.end - current.start;
    const next = timeline[index + 1];
    const sentenceEnds = /[。！？!?]$/.test(segment.text.trim());
    const nextHasGap = next ? next.start - segment.end > 0.55 : true;
    if (sentenceEnds || span >= 4.8 || (span >= 2.4 && nextHasGap) || !next) {
      grouped.push(current);
      current = null;
    }
  });

  return grouped;
}

function classify(text: string, index: number) {
  const number = text.match(/\d+(?:\.\d+)?\s*(?:万|元|㎡|平|%|年|层|套|房|室|厅|卫|公里|分钟|个月)?/)?.[0];
  const hasRisk = RISK_WORDS.filter((word) => word !== '注意').some((word) => text.includes(word))
    || /(需要注意|要注意|注意风险|提醒|避坑)/.test(text);
  const roomWord = PROPERTY_WORDS.find((word) => text.includes(word));
  if (/(户型图|合同|规划|截图|数据|地图|现场|楼栋|样板间|实拍)/.test(text)) return { type: 'evidence' as const, tone: hasRisk ? 'red' as const : 'blue' as const, reason: '真实证据片段' };
  if (hasRisk) return { type: 'stamp' as const, tone: 'red' as const, reason: '风险与限制' };
  if (TURN_WORDS.some((word) => text.includes(word)) || /(一边|另一边|同时满足|还是)/.test(text)) return { type: 'compare' as const, tone: hasRisk ? 'red' as const : 'yellow' as const, reason: '选择与取舍' };
  if (number) return { type: 'stat' as const, tone: hasRisk ? 'red' as const : 'green' as const, reason: '数字信息' };
  if (/(有人说|很多人说|常听到|观点|认为|原话|提醒一句)/.test(text)) return { type: 'quote' as const, tone: 'blue' as const, reason: '观点或原话' };
  if (/(第一|第二|第三|三个|四个|优点|条件|分别|包括)/.test(text) || (text.match(/[、，]/g)?.length || 0) >= 2) return { type: 'list' as const, tone: 'blue' as const, reason: '并列信息' };
  if (CHAPTER_WORDS.some((word) => text.includes(word)) && index % 4 === 0) return { type: 'chapter' as const, tone: 'blue' as const, reason: '段落切换' };
  if (CONCLUSION_WORDS.some((word) => text.includes(word))) return { type: 'headline' as const, tone: 'blue' as const, reason: '核心判断' };
  if (roomWord) return { type: 'marker' as const, tone: /采光|通风|南向|公园/.test(text) ? 'green' as const : 'blue' as const, reason: '空间与卖点标注' };
  if (/(面积|户型|朝向|楼层|地铁|学校|交付|入住)/.test(text)) return { type: 'pill' as const, tone: 'yellow' as const, reason: '房产指标' };
  return { type: 'keyword' as const, tone: index % 3 === 2 ? 'yellow' as const : 'blue' as const, reason: '重点短语' };
}

function displayFor(text: string, type: PackagingType, accent: string) {
  if (type === 'stat') return text.match(/\d+(?:\.\d+)?\s*(?:万|元|㎡|平|%|年|层|套|房|室|厅|卫|公里|分钟|个月)?/)?.[0] || accent;
  if (type === 'marker') {
    const room = PROPERTY_WORDS.find((word) => text.includes(word));
    const detail = text.match(/(南向|北向|通透|大开间|动静分区|采光|通风|收纳|动线)/)?.[0];
    return [room, detail].filter((value, index, values) => value && values.indexOf(value) === index).join(' · ').slice(0, 8) || accent;
  }
  if (type === 'chapter') return accent.replace(/^(先看|再看|最后)/, '').slice(0, 8) || '本句重点';
  if (type === 'compare') return '选择与取舍';
  if (type === 'list') return text.match(/[三四五六七八九十\d]+(?:个|项)(?:优点|条件|重点|标准|亮点)/)?.[0]?.slice(0, 8) || '核心亮点';
  if (type === 'evidence') return text.match(/(户型图|合同|规划图|截图|数据|地图|现场实拍|样板间|楼栋)/)?.[0] || '现场证据';
  if (type === 'quote') return accent || '关键观点';
  if (type === 'stamp') return accent || '风险提醒';
  if (type === 'pill') return accent || '房源指标';
  return (accent || shorten(text, 8)).slice(0, 8);
}

function priorityFor(type: PackagingType, text: string) {
  const base: Record<PackagingType, number> = {
    evidence: 100,
    stat: 92,
    compare: 88,
    stamp: 84,
    list: 82,
    quote: 78,
    headline: 76,
    chapter: 74,
    pill: 64,
    marker: 58,
    keyword: 40,
  };
  const decisive = /(必须|一定|千万|最重要|真正|核心|结论|关键|只有|不能)/.test(text) ? 5 : 0;
  const filler = /^(其实|然后|所以|也就是说|换句话说|我们再来看)/.test(clean(text)) ? 12 : 0;
  return Math.max(0, Math.min(100, base[type] + decisive - filler));
}

function sceneModeFor(type: PackagingType): SceneMode {
  if (type === 'evidence') return 'evidence-split';
  if (type === 'chapter') return 'chapter-reset';
  if (type === 'list' || type === 'pill' || type === 'compare' || type === 'quote') return 'structured-aroll';
  return 'type-aroll';
}

function surfaceFor(type: PackagingType): SurfaceVariant {
  if (type === 'evidence') return 'media';
  if (type === 'quote') return 'paper';
  if (type === 'compare' || type === 'stamp') return 'outline';
  if (type === 'list' || type === 'pill') return 'glass';
  return 'bare';
}

function scheduleVisualBeats(nodes: SemanticNode[], duration: number) {
  const selectedIndices: number[] = [];
  let lastSelectedStart = -Infinity;
  let heavyStreak = 0;

  nodes.forEach((node, index) => {
    const gap = node.start - lastSelectedStart;
    const requiredGap = node.priority >= 88 ? 3.2 : node.priority >= 74 ? 4.5 : 6;
    const forceBreath = heavyStreak >= 2 && node.priority < 95;
    const selected = node.priority >= 58 && gap >= requiredGap && !forceBreath;

    if (selected) {
      selectedIndices.push(index);
      lastSelectedStart = node.start;
      heavyStreak += 1;
    } else {
      heavyStreak = 0;
    }
  });

  if (!selectedIndices.length && nodes.length) {
    const strongestIndex = nodes.reduce((best, node, index) => node.priority > nodes[best].priority ? index : best, 0);
    selectedIndices.push(strongestIndex);
  }

  return nodes.map((node, index) => {
    const selectedPosition = selectedIndices.indexOf(index);
    if (selectedPosition < 0) return { ...node, selected: false, sceneMode: 'clean-aroll' as const };
    const nextSelected = nodes[selectedIndices[selectedPosition + 1]];
    const stableEnd = Math.min(duration, nextSelected?.start ?? duration, Math.max(node.end, node.start + 3.5, Math.min(node.start + 7, duration)));
    return { ...node, selected: true, end: Number(stableEnd.toFixed(2)) };
  });
}

export function analyzeTranscript(segments: TranscriptSegment[], duration: number): { timeline: ScheduledSegment[]; nodes: SemanticNode[] } {
  const rawTimeline = buildTimeline(segments, duration);
  const hasTimecode = segments.every((segment) => segment.start !== undefined && segment.end !== undefined);
  const timeline = hasTimecode ? groupTimedTimeline(rawTimeline) : rawTimeline;
  const candidates = timeline.map((segment, index) => {
    let classification = classify(segment.text, index);
    const accent = extractAccent(segment.text);
    let details = extractDetails(segment.text, classification.type === 'compare' ? 2 : 4);
    if (classification.type === 'compare' && details.length < 2) {
      classification = { type: 'keyword' as const, tone: 'yellow' as const, reason: '重点短语' };
      details = [];
    }
    return {
      id: index,
      source: segment.text,
      display: displayFor(segment.text, classification.type, accent),
      subtext: '',
      details,
      accent,
      reason: classification.reason,
      type: classification.type,
      tone: classification.tone,
      priority: priorityFor(classification.type, segment.text),
      selected: false,
      sceneMode: sceneModeFor(classification.type),
      surface: surfaceFor(classification.type),
      start: Number(segment.start.toFixed(2)),
      end: Number(segment.end.toFixed(2)),
    } satisfies SemanticNode;
  });

  return { timeline, nodes: scheduleVisualBeats(candidates, duration) };
}
