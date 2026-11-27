# 小滕口播视频自己剪辑skill 当前状态

更新：2026-11-26（design-refresh-preview 分支，未合入 main）。

## 当前实现

- 引导用户提供自己的口播原片，城市/自摄素材可选，按台词或时间点安排；无补充时走默认完整生产流程。
- 仓库可独立部署，所有服务运行在使用者电脑的127.0.0.1；不依赖作者网页或私人期号。
- create-episode建立单期；transcribe进行按需安装的本地转写；studio打开真实导演画面；render读取同一方案导出原声成片。
- 网页可拖动图文整体、人物窗、全片字幕，修改标题、重点文字、镜头时间与子项时间，保存到本期shotPlan.json。
- 公共导演渲染器保留六类包装、人物连续变换与金蓝光环；原片和证据素材通过本机服务只读，不放进渲染包。
- 设计系统集中在 templates/renderer/design.ts：暖黑/金色板（冰蓝点缀）、玻璃/黑金/纸三种材质、字号阶梯、统一缓动。六类包装已按它重做：逐字揭示、焦点交接、错峰退场、只给大卡扫光。
- 第二轮：语义辅助元素（环境层、章节进度、图标、序号、计数与比例环、金线描边、角标、视差）与统一接力转场（标题接力、推移/纵深交替、人物窗联动、背景推拉），统一 SMOOTH。默认底板改为无人形的渐变底。
- 第三轮：去蓝（暖黑/黑金质感底，铺底默认用每期现找的实景虚化暖调，冰蓝只作点缀）；三层景深（背景实景+网格柔光、中景内容+章节水印、前景光圆微粒细线框）；竖屏三卡铺满到字幕上方，大字镜补实景配图区；MG 组件库 11 种按语义自动选用；实景视频可进卡片、配图区、对照卡、素材带、全屏插段；新增 scripts/footage-slots.mjs（实景槽位）与 scripts/fetch-footage.mjs（检索下载登记）；图标否定语境判断；check:episode 新增铺底偏蓝与实景占比检查。
- 第四轮：去掉画面装饰线条（背景网格、细线框、四角刻度、装饰线段、描边水印数字、章节进度点线、金线描边、步骤条），背景只靠实景虚化 + 暖黑金渐变 + 光影（顶部柔光晕、三道漂移体积光、暖光、柔光圆、微粒）；MG 元素库扩到 44 个（房价资金/户型楼层朝向/区位通勤学区配套/物业小区车位/对比避坑/交易流程六类），mg.tsx 全部实心图形，按原文自动组合成每镜 1—3 块 MG；测试新增 MG 库匹配与「无装饰线条」检查（17 项）。
- 第五轮：去掉图标大小的小 MG 方块作为主要表达；参考 6.0 做成占画面主体的大卡片（数据卡、对照卡、媒体卡、金句卡），44 个元素改为卡内大号模块；新增 3D 图片卡片轮播（透视、近大远小、远处虚化、焦点放大）与纵深隧道变体；每镜尽量配实景，shotPlan.slides 补轮播静帧，fetch-footage 支持 slides 槽位与生成图导入。扫光只上大卡片。check:episode 新增大卡片碰撞检测（字幕区、平台区、画布、人物窗）。测试 19 项。
- check:episode 增加分镜阶段设计检查（字幕重点词与无标点、包装不复述字幕、一屏字数、真人包装避脸、素材审核标记、音效授权/音量/峰值对位），导出前同样执行。

## 使用限制

- 导演流程支持竖屏 1080×1920 与横屏 1920×1080（meta.aspect）。画幅自动适配：create-episode 用 ffprobe 读宽高与旋转（tags.rotate / displaymatrix rotation，含 ±90/270），按显示方向宽>高→16:9、高>宽→9:16，长短边比<1.1 接近正方形时退出码 2 并提示向用户确认后用 --aspect 指定；实现见 scripts/episode-lib.mjs 的 orientationOf / chooseAspect / NEAR_SQUARE，meta 记录 aspectSource/orientation/sourceSize/sourceRotation，smoke 不传 --aspect 走自动判断；包装台标题显示“按原片自动”。
- 开始一期先问用户有无本地素材（现场实拍、楼盘图片、视频等）：有则截图或告知路径，按路径只读使用并优先排入对应镜头，仍守素材禁忌；没有直接上网找。见 SKILL.md 开头。
原有方案编辑器的schemaVersion 3不直接用于导演导出。
- 横屏人物窗、真人包装的避脸框按「人在画面中间」设定；人站在一侧的横屏原片需调整 meta.faceBox 或拖动包装。
- 镜头内部的图片更换、复杂布局由AI更新方案或组件；图文拖动作用于当前镜头整体。
- 关键元素安全仍需静帧和运动检查；任意布局下的全片自动防碰撞尚未覆盖。
- 自动转写依赖本机编译工具和模型，识别结果需要核对专名、数字与真实时间码。
- 生图、检索依赖目标AI工具能力；缺失时明确使用原片与图形文字完成。

## 验证

独立仓库目录的TypeScript/Vite构建通过；31项自动检查通过（npm test，含包装不复述字幕、含两种画幅的排版占用、避脸、人物窗连续性、语义识别、数字跳动、轮播舞台渐隐、金句卡空白、画幅自动适配与人声压低）。smoke 竖屏、横屏各导出一次并完整解码通过。2026-11-26 在 Linux 上用生成的中国男性主播占位图与通用房产文案做了六类包装静帧、关键动效序列与3秒小样，包装台拖动与保存实测可用；smoke 演示导出通过。9秒演示视频导出并完整解码通过；网页拖动保存、刷新恢复与调整进入渲染已实测。本地模型转写测试通过，已过滤完全静音内的识别幻听；专名、数字仍需核对。独立环境验证运行于macOS与Linux；Windows尚未实机验证。演示使用程序人物与测试音，不包含用户原片。

## 第六轮（design-refresh-preview 本地分支）

- 新增 `templates/renderer/rules.mjs`（单一规则来源）：五色调、人物窗时间线、图文包络、卡内文字比例、轮播透视间距。
- check:episode 新增 lintLayout（防重叠/文字比例，错误级）、lintPresenter、lintTone、音效对位检查。
- 新增 `scripts/fetch-sfx.mjs`（CC0 音效检索/自制兜底）与 `scripts/sfx-plan.mjs`（按动作自动排音效）；渲染混音加人声侧链压缩。
- 金句卡在人物放大停稳后进场、缩小前退场；对照卡划掉与打勾错开 0.35 秒；原片无人声时音效按 -20dB 归一（fetch-sfx --renorm 可只重归一）。
- 纵深推进改为固定卡位换画面；对照卡 B 出现前用虚化预告占位；重点卡壳先入场、关键词按口播节点出现。
- 回退：tag round2-a5a5d0c / round4-4c75177 / round5-f657ce4，分支 backup-round2。

## 第七轮（design-refresh-preview 本地分支）

- 轮播改用独立舞台 `carousel.stage/cx`（rules.mjs）：竖屏焦点卡 864×700（画宽80%，避开右侧平台区）；横屏舞台放宽到 1508px、侧卡缩放 .84、倾角12°、压暗14%。碰撞包络按焦点卡+侧卡透视投影的可见范围计算。
- 金句卡首句在卡片入场后半段（+0.2s）出现，金句音效提前到 +0.1s，与打勾音效仍错开≥0.3s。
- 回退：tag round6-4fcbafb。

## 第十轮（design-refresh-preview 本地分支，未推送）

- 包装不复述字幕收紧为通用错误级规则：rules.mjs 新增 ECHO（minRun=4、adjacent=1、dataLabel 白名单）与 longestRun/echoReason/captionsAround/echoIssues；episode-lib lintDesign 改用 echoIssues（替换旧的「≥80%子串」判断）。
- validateEpisode：卡片文字不再要求逐字摘自原文（允许提炼/升华），改为检查其中数字必须出现在原文；sourceText 仍必须回溯原文。
- ep3、ep3h 两期 18 处卡片文字改写（金句卡「用来住的」→「回归居住本身」、「不是用来赌」→「别当投机筹码」等），写法与正反例见 SKILL.md「卡片文字怎么写」。
- 对照卡默认角标「以前/现在」（COMPARE_LABELS）也纳入检查，两期对照卡角标改为 items[].label「旧思路/新思路」。
- smoke 演示方案的卡片文字同步改写；npm test 新增复述规则测试与「数字不能编造」断言，共 31 项。

## 第九轮（已合并 main 并推送）

- 轮播边缘柔化：carousel.fade 渐隐遮罩（竖屏24px/横屏40px，CAROUSEL_FADE_MIN=24），竖屏焦点卡 852×700、中心 x450，舞台仍止于 x900。
- 金句卡入场空白 ≤0.08s（QUOTE.lead=.05/maxBlank=.08/markDelay=.35），首句晚时卡片顺延；去掉 TextPart +0.04 偏移与 end-.8 上限。
- 人声压低：rules.mjs 新增 DUCK 与 duckGraph，render-episode 改用它；新增 scripts/verify-ducking.mjs（flite 测试人声，仅测试）。ep3/ep3h 全片说话时音效比测试人声最少低 8.9dB；真实导出链路（测试人声原片 8.4–12.4s）每 0.25s 窗口音效残差比人声低 ≥22dB。
- 检查：episode-lib 新增 lintQuoteAndStage；npm test 新增金句空白、渐隐宽度、画幅自动适配（含旋转元数据与真实 ffprobe）、人声压低四项。
- 启动流程：SKILL.md 开头先问本地素材；画幅按原片自动判断（orientationOf/chooseAspect/NEAR_SQUARE），smoke 改为不传 --aspect。
- 回退：旧 main 打 tag pre-refresh-main-7828c48。

## 第八轮（正式版，design-refresh-preview 本地分支）

- 数字跳动通用规则：rules.mjs 新增 numberOf/COUNT/countWindow/countText，planTiming 给出每镜与每张轮播卡的 countDeadline；CountText 经 CountCtx 取期限；episode-lib 新增 lintCount（check:episode 必跑）；npm test 新增数字跳动与轮播舞台两项。
- 通勤卡「40分钟内」：原因是预览帧（24.4s）截在跳动中途（1.1s 指数缓出尾巴长，24.4s 显示39），并非没跳完或被镜头切断；改用三次缓出 + 终值硬钳制，24.88s 精确落定为40，比换场（25.55s）早0.67s。
- 竖屏轮播舞台右缘收到 x900，切换中的侧卡不再扫进平台按钮区；横屏「配套」暗色树林视频换成明亮的 AI 社区公园图（两期同步，已登记审核）。
- （第九轮已替换 docs/预览/模板画面.png 并推送。）
