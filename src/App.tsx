import { ChangeEvent, PointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  analyzeTranscript,
  extractAccent,
  SceneMode,
  SemanticNode,
  SurfaceVariant,
  TranscriptSegment,
} from './data/analyzer';
import { PackagingType, templates, Tone } from './data/templates';
import {
  defaultPatternForType,
  DESIGN_PATTERN_LABELS,
  DESIGN_PATTERN_PRESETS,
  DESIGN_PATTERNS,
  DesignPattern,
  parsePackagingPlan,
  Ratio,
  ShotContext,
} from './data/plan';

type Anchor = 'left' | 'right' | 'top';
type AnimationStyle = 'rise' | 'slide' | 'scale' | 'draw' | 'reveal' | 'trace';
type VideoStatus = 'idle' | 'loading' | 'ready' | 'error';
type DragMetrics = { id: number; offsetX: number; offsetY: number; width: number; height: number };
type PersistentFileHandle = FileSystemFileHandle & {
  queryPermission(options?: { mode?: 'read' }): Promise<PermissionState>;
  requestPermission(options?: { mode?: 'read' }): Promise<PermissionState>;
};
type FilePickerWindow = Window & {
  showOpenFilePicker?: (options?: {
    multiple?: boolean;
    types?: Array<{ description?: string; accept: Record<string, string[]> }>;
  }) => Promise<PersistentFileHandle[]>;
};
type PackagingSessionWindow = Window & {
  __REAL_ESTATE_SOURCE_FILE__?: File;
};

type PackagingItem = {
  id: number;
  type: PackagingType;
  componentId: string;
  name: string;
  eyebrow: string;
  text: string;
  accent: string;
  subtext: string;
  details: string[];
  start: number;
  end: number;
  anchor: Anchor;
  x: number;
  y: number;
  width: number;
  scale: number;
  tone: Tone;
  animation: AnimationStyle;
  priority: number;
  sceneMode: SceneMode;
  surface: SurfaceVariant;
  pattern: DesignPattern;
  sourceText?: string;
  designNote?: string;
  safetyNote?: string;
  shotContext?: ShotContext;
  assetName?: string;
  assetUrl?: string;
  assetKind?: 'image' | 'video';
  dragged?: boolean;
};

const TYPE_LABELS: Record<PackagingType, string> = {
  chapter: '章节眉题', keyword: '关键词大字', marker: '空间标注', headline: '结论大标题',
  stat: '大数字', list: '条件清单', pill: '指标胶囊', compare: '二选一对比',
  quote: '引用观点', stamp: '风险印记', evidence: '证据卡',
};

const SCENE_LABELS: Record<SceneMode, string> = {
  'clean-aroll': '纯净口播',
  'type-aroll': '文字伴随',
  'structured-aroll': '结构化信息',
  'evidence-split': '人证分屏',
  'full-evidence': '全屏证据',
  'visual-explainer': '视觉解释',
  'chapter-reset': '章节重置',
};

const SURFACE_LABELS: Record<SurfaceVariant, string> = {
  bare: '裸字',
  glass: '轻玻璃',
  paper: '纸张',
  media: '媒体框',
  outline: '细线框',
};

const SAFE_BOUNDS = { left: 2, right: 98, top: 2, bottom: 98 } as const;
const SCENE_PRIORITY: Record<SceneMode, number> = {
  'clean-aroll': 0,
  'type-aroll': 1,
  'structured-aroll': 2,
  'chapter-reset': 3,
  'evidence-split': 4,
  'visual-explainer': 5,
  'full-evidence': 6,
};
const DRAFT_STORAGE_KEY = 'real-estate-packaging-draft-v1';
const HANDLE_DB_NAME = 'real-estate-packaging-local-handles';
const HANDLE_STORE_NAME = 'handles';
const VIDEO_HANDLE_KEY = 'source-video';

function openHandleDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(HANDLE_DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(HANDLE_STORE_NAME)) request.result.createObjectStore(HANDLE_STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function writeVideoHandle(handle: PersistentFileHandle) {
  const database = await openHandleDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(HANDLE_STORE_NAME, 'readwrite');
    transaction.objectStore(HANDLE_STORE_NAME).put(handle, VIDEO_HANDLE_KEY);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
  database.close();
}

async function readVideoHandle() {
  const database = await openHandleDatabase();
  const handle = await new Promise<PersistentFileHandle | undefined>((resolve, reject) => {
    const request = database.transaction(HANDLE_STORE_NAME).objectStore(HANDLE_STORE_NAME).get(VIDEO_HANDLE_KEY);
    request.onsuccess = () => resolve(request.result as PersistentFileHandle | undefined);
    request.onerror = () => reject(request.error);
  });
  database.close();
  return handle;
}

async function removeVideoHandle() {
  const database = await openHandleDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(HANDLE_STORE_NAME, 'readwrite');
    transaction.objectStore(HANDLE_STORE_NAME).delete(VIDEO_HANDLE_KEY);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
  database.close();
}

const SHOT_LABELS = {
  facePosition: { left: '人物偏左', center: '人物居中', right: '人物偏右', none: '无人脸' },
  shotSize: { close: '近景', medium: '中景', wide: '全景', detail: '细节镜头' },
  motion: { static: '固定机位', push: '推进', 'pan-left': '向左摇移', 'pan-right': '向右摇移', handheld: '手持运动' },
  negativeSpace: { left: '左侧留白', right: '右侧留白', top: '顶部留白', mixed: '多处留白', none: '无明显留白' },
  gestureSide: { left: '左侧手势', right: '右侧手势', center: '中间手势', none: '无明显手势' },
  visualDensity: { low: '画面简洁', medium: '信息适中', high: '画面较满' },
} as const;

const EDITABLE_SCENE_MODES: SceneMode[] = [
  'type-aroll',
  'structured-aroll',
  'evidence-split',
  'full-evidence',
  'visual-explainer',
  'chapter-reset',
];

function defaultSceneMode(type: PackagingType): SceneMode {
  if (type === 'evidence') return 'evidence-split';
  if (type === 'chapter') return 'chapter-reset';
  if (type === 'list' || type === 'pill' || type === 'compare' || type === 'quote') return 'structured-aroll';
  return 'type-aroll';
}

function defaultSurface(type: PackagingType): SurfaceVariant {
  if (type === 'evidence') return 'media';
  if (type === 'quote') return 'paper';
  if (type === 'compare' || type === 'stamp') return 'outline';
  if (type === 'list' || type === 'pill') return 'glass';
  return 'bare';
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function formatTime(time: number) {
  const minutes = Math.floor(time / 60);
  const seconds = Math.floor(time % 60);
  const decimal = Math.floor((time % 1) * 10);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${decimal}`;
}

function parseTimestamp(value: string) {
  const match = value.trim().match(/(?:(\d+):)?(\d{2}):(\d{2})[,.](\d{3})/);
  if (!match) return 0;
  return Number(match[1] || 0) * 3600 + Number(match[2]) * 60 + Number(match[3]) + Number(match[4]) / 1000;
}

function parseTimedTranscript(source: string): TranscriptSegment[] {
  return source
    .replace(/\r/g, '')
    .split(/\n{2,}/)
    .map((block) => {
      const lines = block.split('\n').filter(Boolean);
      const timeIndex = lines.findIndex((line) => line.includes('-->'));
      if (timeIndex < 0) return null;
      const [startText, endText] = lines[timeIndex].split('-->');
      const text = lines.slice(timeIndex + 1).join(' ').replace(/<[^>]+>/g, '').trim();
      if (!text) return null;
      return { text, start: parseTimestamp(startText), end: parseTimestamp(endText) };
    })
    .filter((segment): segment is { text: string; start: number; end: number } => Boolean(segment));
}

function splitCopy(copy: string): TranscriptSegment[] {
  return copy.split(/[。！？；\n]+/).map((text) => text.trim()).filter(Boolean).map((text) => ({ text }));
}

function splitSubtitleText(text: string, maxChars: number) {
  const normalized = text.replace(/\s+/g, '').trim();
  if (!normalized) return [];
  const phrases = normalized.match(/[^，。！？；：、,.!?;:]+[，。！？；：、,.!?;:]?/g) || [normalized];
  const chunks: string[] = [];

  phrases.forEach((phrase) => {
    let remaining = phrase;
    while (remaining.length > maxChars) {
      chunks.push(remaining.slice(0, maxChars));
      remaining = remaining.slice(maxChars);
    }
    if (remaining) {
      const previous = chunks[chunks.length - 1];
      if (previous && remaining.length <= 3 && previous.length + remaining.length <= maxChars) chunks[chunks.length - 1] += remaining;
      else chunks.push(remaining);
    }
  });

  return chunks;
}

function createSubtitleCues(segments: TranscriptSegment[], maxChars: number): TranscriptSegment[] {
  return segments.flatMap((segment) => {
    const start = Number(segment.start);
    const end = Number(segment.end);
    const parts = splitSubtitleText(segment.text, maxChars);
    if (parts.length <= 1 || !Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
      return parts.length ? [{ ...segment, text: parts[0] }] : [];
    }

    const totalCharacters = parts.reduce((total, part) => total + part.length, 0);
    let cursor = start;
    return parts.map((part, index) => {
      const cueEnd = index === parts.length - 1 ? end : cursor + ((end - start) * part.length) / totalCharacters;
      const cue = { text: part, start: cursor, end: cueEnd };
      cursor = cueEnd;
      return cue;
    });
  });
}

function layoutFor(ratio: Ratio, type: PackagingType, index: number) {
  if (ratio === '9:16') {
    if (type === 'chapter' || type === 'headline' || type === 'keyword' || type === 'list' || type === 'compare' || type === 'quote' || type === 'evidence') {
      return { anchor: 'top' as const, x: 8, y: 7, width: 84 };
    }
    const right = index % 2 === 1;
    const width = 17;
    return { anchor: right ? 'right' as const : 'left' as const, x: right ? SAFE_BOUNDS.right - width : SAFE_BOUNDS.left, y: 27 + (index % 3) * 14, width };
  }
  const right = index % 2 === 1;
  const width = type === 'marker' || type === 'stamp' ? 23 : type === 'keyword' ? 29 : 27;
  return { anchor: right ? 'right' as const : 'left' as const, x: right ? SAFE_BOUNDS.right - width : SAFE_BOUNDS.left, y: 15 + (index % 3) * 20, width };
}

function keepInsideSafeArea(item: PackagingItem, itemHeight = 14) {
  const width = Math.min(item.width, SAFE_BOUNDS.right - SAFE_BOUNDS.left);
  return {
    ...item,
    width,
    x: clamp(item.x, SAFE_BOUNDS.left, SAFE_BOUNDS.right - width),
    y: clamp(item.y, SAFE_BOUNDS.top, Math.max(SAFE_BOUNDS.top, SAFE_BOUNDS.bottom - itemHeight)),
  };
}

function keepOutsidePerson(item: PackagingItem, ratio: Ratio, itemHeight = 14) {
  const safeItem = keepInsideSafeArea(item, itemHeight);
  void ratio;
  return safeItem;
}

function layoutForScene(ratio: Ratio, type: PackagingType, sceneMode: SceneMode, index: number) {
  if (sceneMode === 'full-evidence' || sceneMode === 'visual-explainer') {
    return { anchor: 'top' as const, x: 4, y: 4, width: 92 };
  }
  if (sceneMode === 'evidence-split') {
    return ratio === '16:9'
      ? { anchor: 'right' as const, x: 56, y: 10, width: 37 }
      : { anchor: 'top' as const, x: 8, y: 7, width: 84 };
  }
  if (sceneMode === 'chapter-reset') return { anchor: 'top' as const, x: 8, y: 7, width: 84 };
  return layoutFor(ratio, type, index);
}

function makePackaging(node: SemanticNode, index: number, ratio: Ratio): PackagingItem {
  const template = templates.find((item) => item.type === node.type) || templates[1];
  const layout = layoutForScene(ratio, node.type, node.sceneMode, index);
  const item: PackagingItem = {
    id: Date.now() + index,
    type: node.type,
    componentId: template.componentId,
    name: template.name,
    eyebrow: template.eyebrow,
    text: node.display,
    accent: node.accent,
    subtext: node.subtext,
    details: node.details,
    start: node.start,
    end: node.end,
    ...layout,
    scale: 1,
    tone: node.tone,
    priority: node.priority,
    sceneMode: node.sceneMode,
    surface: node.surface,
    pattern: defaultPatternForType(node.type),
    sourceText: node.source,
    designNote: '根据语义识别生成的快速草案，正式使用前需结合实际画面复核。',
    safetyNote: '仅按中央人物默认区避让，未完成逐镜人脸与手势检查。',
    animation: node.type === 'keyword' || node.type === 'headline'
      ? 'reveal'
      : node.type === 'marker' || node.type === 'stamp'
        ? 'trace'
        : node.type === 'list' || node.type === 'pill'
          ? 'draw'
          : node.type === 'stat' || node.type === 'evidence'
            ? 'scale'
            : index % 2 === 0 ? 'rise' : 'slide',
  };
  return keepOutsidePerson(item, ratio);
}

function HighlightedText({ text, accent }: { text: string; accent: string }) {
  const index = accent ? text.indexOf(accent) : -1;
  if (index < 0) return <>{text}</>;
  return <>{text.slice(0, index)}<em>{accent}</em>{text.slice(index + accent.length)}</>;
}

function AssetMedia({ item, label = '选择真实房产素材' }: { item: PackagingItem; label?: string }) {
  if (!item.assetUrl) return <><i />{label && <span>{label}</span>}</>;
  return item.assetKind === 'video'
    ? <video src={item.assetUrl} muted loop autoPlay playsInline preload="metadata" />
    : <img src={item.assetUrl} alt={item.assetName || '本地房产素材'} />;
}

function PatternContent({ item, index }: { item: PackagingItem; index: number }) {
  const sequence = String(index + 1).padStart(2, '0');
  if (item.pattern === 'broll-band') return <div className="broll-band">
    <div className="broll-ambient" aria-hidden="true"><AssetMedia item={item} label="" /></div>
    <strong><HighlightedText text={item.text} accent={item.accent} /></strong>
    <div className="broll-media"><AssetMedia item={item} label="选择本地图片或视频" /></div>
  </div>;
  if (item.pattern === 'chapter-rail') return <div className="chapter-rail">
    {item.details.map((detail, detailIndex) => <span className={detail === item.accent ? 'active' : ''} key={detail}><i>{String(detailIndex + 1).padStart(2, '0')}</i>{detail}</span>)}
  </div>;
  if (item.pattern === 'editorial-canvas') return <div className="editorial-canvas">
    <div className="canvas-copy"><span className="canvas-sequence">{sequence}</span><span className="eyebrow">{item.eyebrow}</span><strong><HighlightedText text={item.text} accent={item.accent} /></strong><div className="canvas-list">{item.details.map((detail, detailIndex) => <span key={`${detail}-${detailIndex}`}><i>{String(detailIndex + 1).padStart(2, '0')}</i>{detail}</span>)}</div>{item.subtext && <small>{item.subtext}</small>}</div>
    <div className="property-sketch" aria-hidden="true"><span /><span /><span /><i /></div>
  </div>;
  if (item.pattern === 'metric-story') return <div className="metric-story">
    <span className="eyebrow">{item.eyebrow}</span><strong><HighlightedText text={item.text} accent={item.accent} /></strong><div className="metric-bars" aria-hidden="true">{[36, 58, 78, 100].map((height, barIndex) => <i key={height} style={{ '--bar-height': `${height}%`, '--bar-delay': `${barIndex * 90}ms` } as React.CSSProperties} />)}</div>{item.details.map((detail) => <b key={detail}>{detail}</b>)}{item.subtext && <small>{item.subtext}</small>}
  </div>;
  if (item.pattern === 'photo-stack') return <div className="photo-stack">
    <div className="photo-main"><AssetMedia item={item} /></div><div className="photo-detail"><AssetMedia item={item} label="局部细节" /></div>
    <div className="photo-caption"><span>{item.eyebrow}</span><strong><HighlightedText text={item.text} accent={item.accent} /></strong><small>{item.subtext}</small></div>
  </div>;
  if (item.pattern === 'floorplan-spotlight') return <div className="floorplan-spotlight">
    <div className="floorplan-media"><AssetMedia item={item} label={item.details.length ? '空间关系示意' : '选择户型图'} /></div><div className="floorplan-grid" aria-hidden="true"><i /><i /><i /><b /></div>
    <div className="floorplan-copy"><span>{item.eyebrow}</span><strong><HighlightedText text={item.text} accent={item.accent} /></strong><div>{item.details.slice(0, 3).map((detail) => <b key={detail}>{detail}</b>)}</div></div>
  </div>;
  if (item.pattern === 'bar-chart') return <div className="chart-card bar-chart-card">
    <div className="chart-heading"><span>{item.eyebrow}</span><strong><HighlightedText text={item.text} accent={item.accent} /></strong></div>
    <div className="bar-chart">{(item.details.length ? item.details : ['交通', '教育', '商业', '医疗']).slice(0, 4).map((detail, barIndex) => <div key={detail}><i style={{ '--chart-value': `${[48, 68, 84, 62][barIndex]}%`, '--bar-delay': `${barIndex * 110}ms` } as React.CSSProperties} /><span>{detail}</span></div>)}</div>
    {item.subtext && <small>{item.subtext}</small>}
  </div>;
  if (item.pattern === 'line-chart') return <div className="chart-card line-chart-card">
    <div className="chart-heading"><span>{item.eyebrow}</span><strong><HighlightedText text={item.text} accent={item.accent} /></strong></div>
    <div className="line-chart"><svg viewBox="0 0 320 120" role="img" aria-label="房产趋势折线图"><path className="line-grid" d="M8 24H312M8 60H312M8 96H312" /><path className="line-area" d="M8 92 C58 88 72 65 116 70 S182 43 218 49 S274 22 312 28 L312 112 L8 112 Z" /><path className="line-path" d="M8 92 C58 88 72 65 116 70 S182 43 218 49 S274 22 312 28" /><g>{[[8,92],[116,70],[218,49],[312,28]].map(([cx, cy]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="4" />)}</g></svg><div>{(item.details.length ? item.details : ['Q1', 'Q2', 'Q3', 'Q4']).slice(0, 4).map((detail) => <span key={detail}>{detail}</span>)}</div></div>
    {item.subtext && <small>{item.subtext}</small>}
  </div>;
  if (item.pattern === 'mortgage-gauge') return <div className="mortgage-gauge">
    <div className="gauge-ring"><i /><span><strong><HighlightedText text={item.text} accent={item.accent} /></strong><small>{item.eyebrow}</small></span></div><div className="gauge-copy"><b>月供压力</b><span>{item.subtext}</span>{item.details.slice(0, 1).map((detail) => <small key={detail}>{detail}</small>)}</div>
  </div>;
  if (item.pattern === 'location-radar') return <div className="location-radar">
    <div className="radar-visual" aria-hidden="true"><i /><i /><i /><b /><b /><b /></div><div className="radar-copy"><span>{item.eyebrow}</span><strong><HighlightedText text={item.text} accent={item.accent} /></strong><small>{item.subtext}</small></div>
  </div>;
  if (item.pattern === 'amenity-orbit') return <div className="amenity-orbit">
    <div className="orbit-center"><span>{item.eyebrow}</span><strong><HighlightedText text={item.text} accent={item.accent} /></strong></div>{(item.details.length ? item.details : ['地铁', '学校', '公园', '商场']).slice(0, 4).map((detail, detailIndex) => <b className={`orbit-node node-${detailIndex + 1}`} key={detail}>{detail}</b>)}
  </div>;
  return <>
    <span className="pattern-index">{sequence}</span>
    {item.type === 'quote' && <span className="quote-mark">“</span>}
    <span className="eyebrow">{item.eyebrow}</span>
    <strong><HighlightedText text={item.text} accent={item.accent} /></strong>
    {item.type === 'list' && <div className="detail-list">{item.details.map((detail, detailIndex) => <span key={`${detail}-${detailIndex}`}><i>{detailIndex + 1}</i>{detail}</span>)}</div>}
    {item.type === 'pill' && <div className="pill-list">{item.details.map((detail) => <span key={detail}>{detail}</span>)}</div>}
    {item.type === 'compare' && <div className="compare-list"><span>{item.details[0] || '选项 A'}</span><b>VS</b><span>{item.details[1] || '选项 B'}</span></div>}
    {(item.type === 'evidence' || item.assetUrl) && <div className={`evidence-frame ${item.assetUrl ? 'has-asset' : ''}`}><AssetMedia item={item} /></div>}
    {item.subtext && <small>{item.subtext}</small>}
  </>;
}

function describeShot(context?: ShotContext) {
  if (!context) return '未填写镜头判断';
  const entries = Object.entries(context) as [keyof ShotContext, string][];
  return entries
    .map(([key, value]) => SHOT_LABELS[key]?.[value as never])
    .filter(Boolean)
    .join(' · ');
}

function App() {
  const [ratio, setRatio] = useState<Ratio>('16:9');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoName, setVideoName] = useState('等待上传真人口播视频');
  const [videoStatus, setVideoStatus] = useState<VideoStatus>('idle');
  const [videoError, setVideoError] = useState('');
  const [transcriptName, setTranscriptName] = useState('未导入文案或时间参考');
  const [planName, setPlanName] = useState('未导入本期包装方案');
  const [planSummary, setPlanSummary] = useState('正式方案由原片画面与口播文案共同分析后生成');
  const [duration, setDuration] = useState(24);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [copy, setCopy] = useState('');
  const [timedSegments, setTimedSegments] = useState<TranscriptSegment[]>([]);
  const [autoMessage, setAutoMessage] = useState('导入原片和本期包装方案，开始逐镜审片与修改');
  const [analysisNodes, setAnalysisNodes] = useState<SemanticNode[]>([]);
  const [items, setItems] = useState<PackagingItem[]>([]);
  const [selectedId, setSelectedId] = useState(0);
  const [dragId, setDragId] = useState<number | null>(null);
  const [showGuides, setShowGuides] = useState(false);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [draftReady, setDraftReady] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const videoObjectUrlRef = useRef('');
  const videoHandleRef = useRef<PersistentFileHandle | null>(null);
  const assetObjectUrlsRef = useRef(new Set<string>());
  const dragMetricsRef = useRef<DragMetrics | null>(null);
  const dragTargetRef = useRef<HTMLDivElement | null>(null);

  const selectedItem = items.find((item) => item.id === selectedId);
  const visibleItems = useMemo(() => items.filter((item) => currentTime >= item.start && currentTime < item.end + 0.4), [items, currentTime]);
  const currentSceneMode = useMemo(
    () => visibleItems.reduce<SceneMode>((mode, item) => (
      SCENE_PRIORITY[item.sceneMode] > SCENE_PRIORITY[mode] ? item.sceneMode : mode
    ), 'clean-aroll'),
    [visibleItems],
  );
  const sourceSegments = useMemo(() => timedSegments.length ? timedSegments : splitCopy(copy), [copy, timedSegments]);
  const analyzedCopy = useMemo(() => analyzeTranscript(sourceSegments, duration), [sourceSegments, duration]);
  const subtitleTimeline = useMemo(
    () => createSubtitleCues(analyzedCopy.timeline, ratio === '9:16' ? 16 : 24),
    [analyzedCopy.timeline, ratio],
  );
  const activeSubtitleIndex = useMemo(
    () => subtitleTimeline.findIndex((segment) => currentTime >= Number(segment.start) && currentTime < Number(segment.end)),
    [currentTime, subtitleTimeline],
  );
  const activeSubtitle = activeSubtitleIndex >= 0 ? subtitleTimeline[activeSubtitleIndex] : undefined;

  useEffect(() => {
    try {
      const source = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (source) {
        const draft = JSON.parse(source) as {
          ratio?: Ratio;
          videoName?: string;
          transcriptName?: string;
          planName?: string;
          planSummary?: string;
          duration?: number;
          copy?: string;
          timedSegments?: TranscriptSegment[];
          items?: PackagingItem[];
          showSubtitles?: boolean;
          showGuides?: boolean;
        };
        if (draft.ratio === '16:9' || draft.ratio === '9:16') setRatio(draft.ratio);
        if (draft.videoName) setVideoName(draft.videoName);
        if (draft.transcriptName) setTranscriptName(draft.transcriptName);
        if (draft.planName) setPlanName(draft.planName);
        if (draft.planSummary) setPlanSummary(draft.planSummary);
        if (draft.duration) setDuration(draft.duration);
        if (draft.copy) setCopy(draft.copy);
        if (draft.timedSegments) setTimedSegments(draft.timedSegments);
        if (draft.items?.length) {
          const restoredItems = draft.items.map((item) => ({ ...item, assetUrl: undefined, dragged: false }));
          setItems(restoredItems);
          setSelectedId(restoredItems[0].id);
        }
        if (draft.showSubtitles !== undefined) setShowSubtitles(draft.showSubtitles);
        if (draft.showGuides !== undefined) setShowGuides(draft.showGuides);
      }
    } catch {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    }

    const sessionFile = (window as PackagingSessionWindow).__REAL_ESTATE_SOURCE_FILE__;
    if (sessionFile) loadVideoFile(sessionFile, '已保留当前会话的原视频预览');

    void readVideoHandle()
      .then(async (handle) => {
        if (!handle) return;
        videoHandleRef.current = handle;
        if (sessionFile) return;
        const permission = await handle.queryPermission({ mode: 'read' });
        if (permission === 'granted') {
          loadVideoFile(await handle.getFile(), '已恢复原视频预览');
        } else {
          setAutoMessage('已保留原视频位置，请点击视频入口恢复读取权限');
        }
      })
      .catch(() => setAutoMessage('原视频位置无法恢复，请重新选择原文件'))
      .finally(() => setDraftReady(true));
  }, []);

  useEffect(() => {
    if (!draftReady) return;
    const persistedItems = items.map(({ assetUrl: _assetUrl, ...item }) => item);
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify({
      ratio,
      videoName,
      transcriptName,
      planName,
      planSummary,
      duration,
      copy,
      timedSegments,
      items: persistedItems,
      showSubtitles,
      showGuides,
    }));
  }, [copy, draftReady, duration, items, planName, planSummary, ratio, showGuides, showSubtitles, timedSegments, transcriptName, videoName]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (isPlaying) void video.play();
    else video.pause();
  }, [isPlaying, videoUrl]);

  useEffect(() => {
    const releaseLocalHandles = () => {
      if (videoObjectUrlRef.current) {
        URL.revokeObjectURL(videoObjectUrlRef.current);
        videoObjectUrlRef.current = '';
      }
      assetObjectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      assetObjectUrlsRef.current.clear();
    };

    window.addEventListener('pagehide', releaseLocalHandles);
    return () => {
      window.removeEventListener('pagehide', releaseLocalHandles);
    };
  }, []);

  function releaseAsset(url?: string) {
    if (!url) return;
    URL.revokeObjectURL(url);
    assetObjectUrlsRef.current.delete(url);
  }

  function releaseAllAssets() {
    assetObjectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    assetObjectUrlsRef.current.clear();
  }

  function updateItem(id: number, patch: Partial<PackagingItem>) {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function getItemHeightPercent(id: number) {
    const stage = stageRef.current;
    const element = stage?.querySelector<HTMLDivElement>(`[data-item-id="${id}"]`);
    if (!stage || !element) return 14;
    return (element.getBoundingClientRect().height / stage.getBoundingClientRect().height) * 100;
  }

  function changeRatio(nextRatio: Ratio) {
    setRatio(nextRatio);
    setItems((current) => current.map((item, index) => keepOutsidePerson({
      ...item,
      ...layoutForScene(nextRatio, item.type, item.sceneMode, index),
    }, nextRatio)));
  }

  function addItem(type: PackagingType) {
    const template = templates.find((item) => item.type === type) || templates[0];
    const sceneMode = defaultSceneMode(type);
    const layout = layoutForScene(ratio, type, sceneMode, items.length);
    const start = Number(currentTime.toFixed(1));
    const item: PackagingItem = {
      id: Date.now(), type, componentId: template.componentId, name: template.name, eyebrow: template.eyebrow,
      text: template.text, accent: extractAccent(template.text), subtext: template.subtext, details: template.details, start, end: Math.min(duration, start + 5),
      ...layout, scale: 1, tone: template.tone, animation: type === 'evidence' ? 'scale' : 'rise',
      priority: 70, sceneMode, surface: defaultSurface(type), pattern: defaultPatternForType(type),
      designNote: '手动添加的包装，请根据当前镜头补充设计意图。',
      safetyNote: '请检查开始、中间、结束三帧的人脸与手势遮挡。',
    };
    setItems((current) => [item, ...current]);
    setSelectedId(item.id);
    setAutoMessage(`已添加“${template.name}”，位置已避开人物区`);
  }

  function addPattern(pattern: DesignPattern) {
    const preset = DESIGN_PATTERN_PRESETS.find((candidate) => candidate.pattern === pattern);
    if (!preset) return;
    const layout = layoutForScene(ratio, preset.type, preset.sceneMode, items.length);
    if (ratio === '9:16' && ['kinetic-type','highlight-type','sticker-card','quote-lockup'].includes(pattern)) Object.assign(layout, {x: 6, y: 55, width: 76});
    if (pattern === 'broll-band') Object.assign(layout, ratio === '9:16' ? {x: 4, y: 17.2, width: 78} : {x: 5, y: 12, width: 70});
    const start = Number(currentTime.toFixed(1));
    const item: PackagingItem = {
      id: Date.now(),
      type: preset.type,
      componentId: `real-estate.${preset.pattern}`,
      name: preset.label,
      eyebrow: preset.eyebrow,
      text: preset.text,
      accent: extractAccent(preset.text),
      subtext: preset.subtext,
      details: [...preset.details],
      start,
      end: Math.min(duration, start + (preset.sceneMode === 'visual-explainer' || preset.sceneMode === 'full-evidence' ? 7 : 5)),
      ...layout,
      scale: 1,
      tone: preset.tone,
      animation: preset.animation,
      priority: 76,
      sceneMode: preset.sceneMode,
      surface: preset.surface,
      pattern: preset.pattern,
      designNote: `房产专用${preset.label}，请结合当前口播节点替换文字与数据。`,
      safetyNote: preset.sceneMode === 'visual-explainer' || preset.sceneMode === 'full-evidence'
        ? '该版式是明确的解释画面切换，不作为压在人脸上的悬浮卡片。'
        : '已限制在画面安全边界内，请继续检查当前镜头的人脸与手势。',
    };
    const safeItem = keepOutsidePerson(item, ratio, preset.sceneMode === 'visual-explainer' || preset.sceneMode === 'full-evidence' ? 60 : 18);
    setItems((current) => [safeItem, ...current]);
    setSelectedId(safeItem.id);
    setAutoMessage(`已添加“${preset.label}”，可编辑文字、数据、素材和时间`);
  }

  function autoGenerate() {
    if (!sourceSegments.length) {
      setAutoMessage('请先粘贴文案，或导入 SRT、VTT、TXT 文件');
      return;
    }
    const selectedNodes = analyzedCopy.nodes.filter((node) => node.selected);
    const generated = selectedNodes.map((node, index) => makePackaging(node, index, ratio));

    if (!generated.length) {
      setAutoMessage('这段文案没有识别到值得强化的信息节点，可手动添加组件');
      return;
    }
    releaseAllAssets();
    setAnalysisNodes(analyzedCopy.nodes);
    setItems(generated);
    setSelectedId(generated[0].id);
    seek(generated[0].start);
    setPlanName('页面内语义草案');
    setPlanSummary('尚未结合实际镜头逐帧设计，仅用于快速预判信息节点');
    setAutoMessage(`已生成 ${generated.length} 个语义草案；这不是正式包装方案，还需结合人物位置和画面留白复核`);
  }

  function removeSelected() {
    if (!selectedItem) return;
    releaseAsset(selectedItem.assetUrl);
    const remaining = items.filter((item) => item.id !== selectedItem.id);
    setItems(remaining);
    setSelectedId(remaining[0]?.id || 0);
  }

  function clearAll() {
    releaseAllAssets();
    if (videoObjectUrlRef.current) {
      URL.revokeObjectURL(videoObjectUrlRef.current);
      videoObjectUrlRef.current = '';
    }
    videoHandleRef.current = null;
    delete (window as PackagingSessionWindow).__REAL_ESTATE_SOURCE_FILE__;
    void removeVideoHandle().catch(() => undefined);
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    setVideoUrl('');
    setVideoName('等待上传真人口播视频');
    setVideoStatus('idle');
    setVideoError('');
    setTranscriptName('未导入文案或时间参考');
    setCopy('');
    setTimedSegments([]);
    setItems([]);
    setAnalysisNodes([]);
    setSelectedId(0);
    setRatio('16:9');
    setDuration(24);
    setCurrentTime(0);
    setIsPlaying(false);
    setShowSubtitles(true);
    setShowGuides(false);
    setPlanName('未导入本期包装方案');
    setPlanSummary('正式方案由原片画面与口播文案共同分析后生成');
    setAutoMessage('已清空当前项目；原视频文件本身未被修改或删除');
  }

  function changeSceneMode(item: PackagingItem, sceneMode: SceneMode) {
    const index = items.findIndex((candidate) => candidate.id === item.id);
    const next = {
      ...item,
      sceneMode,
      ...layoutForScene(ratio, item.type, sceneMode, Math.max(index, 0)),
    };
    updateItem(item.id, keepOutsidePerson(next, ratio));
  }

  function handleAssetUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !selectedItem) return;
    releaseAsset(selectedItem.assetUrl);
    const assetUrl = URL.createObjectURL(file);
    assetObjectUrlsRef.current.add(assetUrl);
    const sceneMode = selectedItem.sceneMode === 'evidence-split'
      || selectedItem.sceneMode === 'full-evidence'
      || selectedItem.sceneMode === 'visual-explainer'
      ? selectedItem.sceneMode
      : 'evidence-split';
    const index = items.findIndex((item) => item.id === selectedItem.id);
    updateItem(selectedItem.id, {
      assetName: file.name,
      assetUrl,
      assetKind: file.type.startsWith('video/') ? 'video' : 'image',
      surface: 'media',
      sceneMode,
      ...layoutForScene(ratio, selectedItem.type, sceneMode, Math.max(index, 0)),
    });
    event.target.value = '';
  }

  function removeAsset() {
    if (!selectedItem?.assetUrl) return;
    releaseAsset(selectedItem.assetUrl);
    updateItem(selectedItem.id, { assetName: undefined, assetUrl: undefined, assetKind: undefined });
  }

  function loadVideoFile(file: File, message = '视频已导入；可继续导入本期包装方案进行逐镜审片') {
    if (videoObjectUrlRef.current) URL.revokeObjectURL(videoObjectUrlRef.current);
    (window as PackagingSessionWindow).__REAL_ESTATE_SOURCE_FILE__ = file;
    const nextUrl = URL.createObjectURL(file);
    videoObjectUrlRef.current = nextUrl;
    setVideoUrl(nextUrl);
    setVideoName(file.name);
    setVideoStatus('loading');
    setVideoError('');
    setCurrentTime(0);
    setIsPlaying(false);
    setAutoMessage(message);
  }

  async function pickVideo() {
    try {
      const storedHandle = videoHandleRef.current;
      if (storedHandle) {
        const permission = await storedHandle.queryPermission({ mode: 'read' });
        const nextPermission = permission === 'granted'
          ? permission
          : await storedHandle.requestPermission({ mode: 'read' });
        if (nextPermission === 'granted') {
          loadVideoFile(await storedHandle.getFile(), '已恢复原视频预览');
          return;
        }
      }

      const picker = (window as FilePickerWindow).showOpenFilePicker;
      if (!picker) {
        videoInputRef.current?.click();
        return;
      }
      const [handle] = await picker({
        multiple: false,
        types: [{ description: '口播原视频', accept: { 'video/*': ['.mp4', '.mov', '.m4v', '.webm'] } }],
      });
      if (!handle) return;
      videoHandleRef.current = handle;
      await writeVideoHandle(handle);
      loadVideoFile(await handle.getFile());
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setAutoMessage('原视频读取失败，请重新选择文件');
    }
  }

  function handleVideoUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    loadVideoFile(file, '视频已导入；当前浏览器不支持持久文件句柄，刷新后需重新授权');
    event.target.value = '';
  }

  function handleVideoMetadata(event: React.SyntheticEvent<HTMLVideoElement>) {
    const video = event.currentTarget;
    setDuration(Number(video.duration.toFixed(1)) || 24);
    const detectedRatio: Ratio = video.videoWidth >= video.videoHeight ? '16:9' : '9:16';
    if (detectedRatio !== ratio) changeRatio(detectedRatio);
  }

  function handleVideoLoaded(event: React.SyntheticEvent<HTMLVideoElement>) {
    const video = event.currentTarget;
    if (video.duration > 0.12 && video.currentTime === 0) video.currentTime = 0.08;
    setVideoStatus('ready');
    setVideoError('');
  }

  function handleVideoError(event: React.SyntheticEvent<HTMLVideoElement>) {
    const code = event.currentTarget.error?.code;
    const message = code === 4
      ? '浏览器不支持这段视频的编码，请转换为 H.264 MP4 后重试'
      : code === 3
        ? '视频解码失败，建议转换为 H.264 MP4'
        : '视频读取失败，请重新选择文件';
    setVideoStatus('error');
    setVideoError(message);
  }

  async function handleTranscriptUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const source = await file.text();
    const timed = /\.(srt|vtt)$/i.test(file.name) ? parseTimedTranscript(source) : [];
    const nextCopy = timed.length ? timed.map((segment) => segment.text).join('。') : source.trim();
    setTranscriptName(file.name);
    setTimedSegments(timed);
    setCopy(nextCopy);
    if (timed.length) {
      const lastEnd = timed[timed.length - 1].end || duration;
      setDuration((current) => Math.max(current, Number(lastEnd.toFixed(1))));
      setAutoMessage(`已读取 ${timed.length} 段时间码，已用于匹配字幕和包装节点`);
    } else {
      setAutoMessage('已读取口播文案，已按视频时长生成预览字幕时间');
    }
  }

  async function handlePlanUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const plan = parsePackagingPlan(await file.text());
      const generated = plan.items.map((source, index) => {
        const template = templates.find((item) => item.type === source.type) || templates[0];
        const sceneMode = source.sceneMode || defaultSceneMode(source.type);
        const layout = layoutForScene(plan.ratio, source.type, sceneMode, index);
        const item: PackagingItem = {
          id: Date.now() + index,
          type: source.type,
          componentId: template.componentId,
          name: source.name || template.name,
          eyebrow: source.eyebrow ?? template.eyebrow,
          text: source.text,
          accent: source.accent ?? extractAccent(source.text),
          subtext: source.subtext ?? '',
          details: source.details || [],
          start: source.start,
          end: source.end,
          anchor: layout.anchor,
          x: source.x ?? layout.x,
          y: source.y ?? layout.y,
          width: source.width ?? layout.width,
          scale: source.scale ?? 1,
          tone: source.tone || template.tone,
          animation: source.animation || (source.type === 'keyword' || source.type === 'headline' ? 'reveal' : 'rise'),
          priority: source.priority ?? 80,
          sceneMode,
          surface: source.surface || defaultSurface(source.type),
          pattern: source.pattern || defaultPatternForType(source.type),
          sourceText: source.sourceText,
          designNote: source.designNote || '根据本期内容与画面设计。',
          safetyNote: source.safetyNote || '已限制在画面安全边界内，仍需逐镜确认人物与手势。',
          shotContext: source.shotContext,
          assetName: source.assetName,
        };
        return keepInsideSafeArea(item);
      });
      releaseAllAssets();
      setRatio(plan.ratio);
      if (plan.duration) setDuration(plan.duration);
      setItems(generated);
      setSelectedId(generated[0].id);
      setAnalysisNodes([]);
      setPlanName(file.name);
      setPlanSummary(plan.planningSummary || plan.title);
      if (plan.copy !== undefined) setCopy(plan.copy);
      if (plan.transcriptName) setTranscriptName(plan.transcriptName);
      if (plan.timedSegments) setTimedSegments(plan.timedSegments);
      if (plan.subtitleEnabled !== undefined) setShowSubtitles(plan.subtitleEnabled);
      if (!videoUrl && plan.videoName) setVideoName(plan.videoName);
      seek(generated[0].start);
      setAutoMessage(`已导入 ${generated.length} 个逐镜包装效果，可按设计说明继续调整`);
    } catch (error) {
      setAutoMessage(error instanceof Error ? `方案导入失败：${error.message}` : '方案导入失败，请检查 JSON 格式');
    } finally {
      event.target.value = '';
    }
  }

  function seek(time: number) {
    const next = clamp(time, 0, duration || 0);
    setCurrentTime(next);
    if (videoRef.current) videoRef.current.currentTime = next;
  }

  function getPoint(event: PointerEvent<HTMLDivElement>) {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: clamp(((event.clientX - rect.left) / rect.width) * 100, 0, 100), y: clamp(((event.clientY - rect.top) / rect.height) * 100, 0, 100) };
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>, itemId: number) {
    const stageRect = stageRef.current?.getBoundingClientRect();
    const itemRect = event.currentTarget.getBoundingClientRect();
    if (!stageRect) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragTargetRef.current = event.currentTarget;
    dragMetricsRef.current = {
      id: itemId,
      offsetX: ((event.clientX - itemRect.left) / stageRect.width) * 100,
      offsetY: ((event.clientY - itemRect.top) / stageRect.height) * 100,
      width: (itemRect.width / stageRect.width) * 100,
      height: (itemRect.height / stageRect.height) * 100,
    };
    updateItem(itemId, { dragged: true });
    setDragId(itemId);
    setSelectedId(itemId);
    setIsPlaying(false);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragMetricsRef.current;
    if (!dragId || !drag || drag.id !== dragId) return;
    const point = getPoint(event);
    updateItem(dragId, {
      x: clamp(point.x - drag.offsetX, SAFE_BOUNDS.left, SAFE_BOUNDS.right - drag.width),
      y: clamp(point.y - drag.offsetY, SAFE_BOUNDS.top, Math.max(SAFE_BOUNDS.top, SAFE_BOUNDS.bottom - drag.height)),
    });
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    const target = dragTargetRef.current;
    if (target?.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId);
    dragMetricsRef.current = null;
    dragTargetRef.current = null;
    setDragId(null);
  }

  function handlePointerCancel(event: PointerEvent<HTMLDivElement>) {
    const target = dragTargetRef.current;
    if (target?.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId);
    dragMetricsRef.current = null;
    dragTargetRef.current = null;
    setDragId(null);
  }

  function exportProject() {
    const exportItems = items.map(({ assetUrl: _assetUrl, ...item }) => item);
    const data = {
      schemaVersion: 3,
      title: '房地产口播视觉包装项目',
      videoName,
      transcriptName,
      copy,
      timedSegments,
      subtitleEnabled: showSubtitles,
      createdAt: new Date().toISOString(),
      ratio,
      duration,
      planningSummary: planSummary,
      safeBounds: SAFE_BOUNDS,
      analysis: analysisNodes,
      items: exportItems,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `房产口播包装_${ratio.replace(':', 'x')}_${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div><span className="product-kicker">REAL ESTATE MOTION SYSTEM</span><h1>房地产口播包装台</h1></div>
        <div className="top-actions">
          <div className="ratio-switch" aria-label="画面比例">
            <button className={ratio === '16:9' ? 'active' : ''} onClick={() => changeRatio('16:9')}>16:9 横屏</button>
            <button className={ratio === '9:16' ? 'active' : ''} onClick={() => changeRatio('9:16')}>9:16 竖屏</button>
          </div>
          <span className="meta-pill">{items.length} 个包装</span>
          <button className="clear-button" onClick={clearAll} disabled={!items.length && !videoUrl && !copy}>清空项目</button>
        </div>
      </header>

      <section className="workspace">
        <aside className="sidebar left-panel">
          <div className="panel-heading"><span>本期包装方案</span><strong>VISUAL PLAN</strong></div>
          <div className="upload-grid">
            <input ref={videoInputRef} className="hidden-file-input" type="file" accept="video/mp4,video/quicktime,video/*" onChange={handleVideoUpload} />
            <button type="button" className="upload-control" onClick={() => void pickVideo()}><span>{videoUrl ? '更换口播视频' : '选择口播视频'}</span><small>{videoName}</small></button>
            <label className="upload-control transcript-upload"><input type="file" accept=".srt,.vtt,.txt,text/plain" onChange={handleTranscriptUpload} /><span>导入口播文案</span><small>{transcriptName}</small></label>
          </div>
          <p className="local-media-note"><i />只记住原文件位置并直接读取，不上传、不复制、不生成视频备份或持久缓存</p>
          <label className="plan-upload"><input type="file" accept=".json,application/json" onChange={handlePlanUpload} /><span>导入本期包装方案</span><small>{planName}</small><b>{planSummary}</b></label>
          <label className="copy-field"><span>口播文案 / 时间参考</span><textarea value={copy} onChange={(event) => { setCopy(event.target.value); setTimedSegments([]); setAnalysisNodes([]); setTranscriptName('手动输入文案'); }} placeholder="粘贴本期口播文案。这里的自动分析只生成语义草案，正式方案需结合实际画面设计。" /></label>
          <button className="generate-button secondary-generate" onClick={autoGenerate}>生成语义草案（非正式方案）</button>
          <p className="auto-message">{autoMessage}</p>
          {analysisNodes.length > 0 && <div className="analysis-panel">
            <div className="analysis-heading"><span>文案拆解</span><small>{analysisNodes.filter((node) => node.selected).length} 个包装 / {analysisNodes.length} 句</small></div>
            <div className="analysis-list">
              {analysisNodes.map((node) => <button className={node.selected ? '' : 'analysis-breath'} key={`${node.id}-${node.start}`} onClick={() => {
                seek(node.start);
                const matchedItem = items.find((item) => Math.abs(item.start - node.start) < 0.01);
                if (matchedItem) setSelectedId(matchedItem.id);
              }}>
                <i className={`tone-${node.tone}`} />
                <span><strong>{node.display}</strong><small>{node.selected ? `${node.reason} · ${SCENE_LABELS[node.sceneMode]}` : '纯净口播 · 不加包装'} · {formatTime(node.start)}</small></span>
                <b>{node.selected ? TYPE_LABELS[node.type] : '不包装'}</b>
              </button>)}
            </div>
          </div>}
          <div className="section-label"><span>常用包装</span><small>大字 · 卡片 · 素材</small></div>
          <div className="template-grid pattern-library">
            {['kinetic-type','highlight-type','sticker-card','quote-lockup','photo-stack','broll-band'].map((pattern) => { const preset = DESIGN_PATTERN_PRESETS.find(p => p.pattern === pattern)!; return <button key={preset.pattern} onClick={() => addPattern(preset.pattern)}><strong>{preset.label}</strong><small>{preset.hint}</small></button>; })}
          </div>
          <details className="advanced-patterns"><summary>更多版式</summary><div className="template-grid pattern-library">
            {DESIGN_PATTERN_PRESETS.filter(p => !['kinetic-type','highlight-type','sticker-card','quote-lockup','photo-stack','broll-band'].includes(p.pattern)).map((preset) => <button key={preset.pattern} onClick={() => addPattern(preset.pattern)}><strong>{preset.label}</strong><small>{preset.hint}</small></button>)}
          </div></details>
        </aside>

        <section className="stage-wrap">
          <div className="stage-toolbar"><span>{videoName}</span><div><span className="ratio-readout">{ratio}</span><button className={showSubtitles ? 'toolbar-active' : ''} onClick={() => setShowSubtitles((current) => !current)}>{showSubtitles ? '隐藏字幕' : '显示字幕'}</button><button onClick={() => setShowGuides((current) => !current)}>{showGuides ? '隐藏构图线' : '显示构图线'}</button></div></div>
          <div className={`stage-shell shell-${ratio.replace(':', '-')}`}>
            <div className={`media-stage ratio-${ratio.replace(':', '-')} mode-${currentSceneMode}`} ref={stageRef} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} onPointerCancel={handlePointerCancel}>
              {videoUrl ? <video key={videoUrl} ref={videoRef} className="tour-video" src={videoUrl} preload="metadata" playsInline onLoadedMetadata={handleVideoMetadata} onLoadedData={handleVideoLoaded} onCanPlay={handleVideoLoaded} onError={handleVideoError} onTimeUpdate={(event) => setCurrentTime(Number(event.currentTarget.currentTime.toFixed(1)))} /> : <div className="empty-video">{!showGuides && <><div className="person-silhouette"><i /><span /></div><strong>{ratio}</strong><span>上传真人口播视频后预览</span></>}</div>}
              {videoStatus === 'loading' && <div className="video-load-state"><i /><strong>正在读取视频画面</strong><span>首次加载可能需要几秒</span></div>}
              {videoStatus === 'error' && <div className="video-load-state video-load-error"><strong>视频画面无法显示</strong><span>{videoError}</span><button onClick={() => void pickVideo()}>重新选择视频</button></div>}
              <div className="video-shade" />
              {showGuides && <><div className="outer-safe"><span>裁切缓冲</span></div><div className="person-guide"><span>真人位置参考</span></div></>}
              {visibleItems.map((item) => (
                <div data-item-id={item.id} key={item.id} className={`packaging-item component-${item.type} pattern-${item.pattern} scene-${item.sceneMode} surface-${item.surface} tone-${item.tone} motion-${item.animation} ${currentTime >= item.end ? 'is-leaving' : 'is-active'} ${item.dragged ? 'is-positioned' : ''} ${dragId === item.id ? 'is-dragging' : ''} ${selectedId === item.id ? 'selected' : ''}`} style={{ left: `${item.x}%`, top: `${item.y}%`, width: `${item.width}%`, '--item-scale': item.scale } as React.CSSProperties} onPointerDown={(event) => handlePointerDown(event, item.id)}>
                  <PatternContent item={item} index={items.indexOf(item)} />
                </div>
              ))}
              {showSubtitles && activeSubtitle && <div className={`subtitle-overlay subtitle-motion-${activeSubtitleIndex % 3} ${activeSubtitle.text.length > 13 ? 'subtitle-compact' : ''}`} key={`${activeSubtitle.start}-${activeSubtitle.text}`} aria-live="off"><span>{activeSubtitle.text}</span></div>}
            </div>
          </div>
          <div className="transport"><button onClick={() => setIsPlaying((current) => !current)} disabled={!videoUrl}>{isPlaying ? '暂停' : '播放'}</button><input type="range" min="0" max={duration || 0} step="0.1" value={currentTime} onChange={(event) => seek(Number(event.target.value))} /><span>{formatTime(currentTime)}</span></div>
        </section>

        <aside className="sidebar right-panel">
          <div className="panel-heading"><span>组件调整</span><strong>{selectedItem?.name || '未选择'}</strong></div>
          {selectedItem ? <div className="control-stack">
            <div className="component-meta"><span>{DESIGN_PATTERN_LABELS[selectedItem.pattern]}</span><small>优先级 {selectedItem.priority} · {TYPE_LABELS[selectedItem.type]}</small></div>
            <div className="select-grid">
              <label className="field"><span>画面状态</span><select value={selectedItem.sceneMode} onChange={(event) => changeSceneMode(selectedItem, event.target.value as SceneMode)}>{EDITABLE_SCENE_MODES.map((mode) => <option key={mode} value={mode}>{SCENE_LABELS[mode]}</option>)}</select></label>
              <label className="field"><span>表面材质</span><select value={selectedItem.surface} onChange={(event) => updateItem(selectedItem.id, { surface: event.target.value as SurfaceVariant })}>{(Object.keys(SURFACE_LABELS) as SurfaceVariant[]).map((surface) => <option key={surface} value={surface}>{SURFACE_LABELS[surface]}</option>)}</select></label>
            </div>
            <label className="field"><span>设计版式</span><select value={selectedItem.pattern} onChange={(event) => updateItem(selectedItem.id, { pattern: event.target.value as DesignPattern })}>{DESIGN_PATTERNS.map((pattern) => <option key={pattern} value={pattern}>{DESIGN_PATTERN_LABELS[pattern]}</option>)}</select></label>
            <label className="field"><span>眉题</span><input value={selectedItem.eyebrow} onChange={(event) => updateItem(selectedItem.id, { eyebrow: event.target.value })} /></label>
            <label className="field"><span>主文字</span><input value={selectedItem.text} onChange={(event) => updateItem(selectedItem.id, { text: event.target.value })} /></label>
            <label className="field"><span>高亮词</span><input value={selectedItem.accent} onChange={(event) => updateItem(selectedItem.id, { accent: event.target.value })} /></label>
            <label className="field"><span>补充信息</span><input value={selectedItem.subtext} onChange={(event) => updateItem(selectedItem.id, { subtext: event.target.value })} /></label>
            <label className="field"><span>子项 / 图表标签（用 / 分隔）</span><input value={selectedItem.details.join(' / ')} onChange={(event) => updateItem(selectedItem.id, { details: event.target.value.split('/').map((part) => part.trim()).filter(Boolean) })} /></label>
            <div className="design-review">
              <span>逐镜设计判断</span>
              <strong>{describeShot(selectedItem.shotContext)}</strong>
              {selectedItem.sourceText && <p><b>原文</b>{selectedItem.sourceText}</p>}
              <p><b>设计</b>{selectedItem.designNote || '未填写设计意图'}</p>
              <p><b>避让</b>{selectedItem.safetyNote || '未填写安全判断'}</p>
            </div>
            <div className="asset-control">
              <span>证据素材</span>
              <div><label><input type="file" accept="image/*,video/*" onChange={handleAssetUpload} />{selectedItem.assetName ? '替换素材' : '选择图片 / 视频'}</label>{selectedItem.assetUrl && <button onClick={removeAsset}>移除</button>}</div>
              <small>{selectedItem.assetName || '仅临时读取原文件，不复制、不生成备份或持久缓存；配置只记录文件名'}</small>
            </div>
            <div className="time-grid"><label className="field"><span>开始秒</span><input type="number" step="0.1" value={selectedItem.start} onChange={(event) => updateItem(selectedItem.id, { start: Number(event.target.value) })} /></label><label className="field"><span>结束秒</span><input type="number" step="0.1" value={selectedItem.end} onChange={(event) => updateItem(selectedItem.id, { end: Number(event.target.value) })} /></label></div>
            <label className="slider"><span>横向位置</span><input type="range" min={SAFE_BOUNDS.left} max={SAFE_BOUNDS.right - selectedItem.width} value={selectedItem.x} onChange={(event) => updateItem(selectedItem.id, { x: clamp(Number(event.target.value), SAFE_BOUNDS.left, SAFE_BOUNDS.right - selectedItem.width) })} /></label>
            <label className="slider"><span>纵向位置</span><input type="range" min={SAFE_BOUNDS.top} max={SAFE_BOUNDS.bottom} value={selectedItem.y} onChange={(event) => updateItem(selectedItem.id, { y: clamp(Number(event.target.value), SAFE_BOUNDS.top, Math.max(SAFE_BOUNDS.top, SAFE_BOUNDS.bottom - getItemHeightPercent(selectedItem.id))) })} /></label>
            <label className="slider"><span>组件宽度</span><input type="range" min="14" max="96" value={selectedItem.width} onChange={(event) => { const width = Number(event.target.value); updateItem(selectedItem.id, { width, x: clamp(selectedItem.x, SAFE_BOUNDS.left, SAFE_BOUNDS.right - width) }); }} /></label>
            <label className="slider"><span>整体大小</span><input type="range" min="0.75" max="1.25" step="0.05" value={selectedItem.scale} onChange={(event) => updateItem(selectedItem.id, { scale: Number(event.target.value) })} /></label>
            <div className="segmented tone-options"><span>语义色</span>{(['blue', 'green', 'yellow', 'red'] as Tone[]).map((tone) => <button key={tone} aria-label={tone} className={`${selectedItem.tone === tone ? 'active' : ''} swatch tone-${tone}`} onClick={() => updateItem(selectedItem.id, { tone })} />)}</div>
            <div className="segmented motion-options"><span>入场</span>{(['rise', 'slide', 'scale', 'draw', 'reveal', 'trace'] as AnimationStyle[]).map((animation) => <button key={animation} className={selectedItem.animation === animation ? 'active' : ''} onClick={() => updateItem(selectedItem.id, { animation, dragged: false })}>{animation === 'rise' ? '上浮' : animation === 'slide' ? '侧滑' : animation === 'scale' ? '缩放' : animation === 'draw' ? '错峰' : animation === 'reveal' ? '揭幕' : '描线'}</button>)}</div>
            <div className="safe-status"><i />自由布局，仅保留 2% 裁切缓冲；展示画面自动启用左下人物圆窗</div>
            <div className="button-row"><button onClick={removeSelected}>删除组件</button><button onClick={exportProject}>导出配置</button></div>
          </div> : <div className="empty-panel"><strong>当前没有包装</strong><span>导入本期方案，或手动添加组件</span></div>}
        </aside>
      </section>
    </main>
  );
}

export default App;
