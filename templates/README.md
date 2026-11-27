# 共用导演渲染器

生产流程见根目录SKILL.md。renderer/EditorialRenderer.tsx、renderer/presenterTimeline.ts与renderer/design.ts（色板、字号、材质、缓动的唯一来源），以及 layout.ts（两种画幅的坐标）、semantics.ts（语义选用图标/序号/数字，MG_LIBRARY 44 个房产语义 MG 元素与 mgPicks 自动选用）、ornaments.tsx（光影底：体积光、柔光圆、漏光、微粒；实心图标、序号、计数、比例环；不画任何装饰线条）、mg.tsx（22 种实心小动画 + 34 个实心图形，作为大卡片内的内容模块）、cards.tsx（数据大卡、对照大卡、媒体大卡、金句卡、3D 图片轮播、纵深隧道；扫光只上大卡片）是唯一公共导演实现。单期只改shotPlan.json与素材登记，不复制渲染器。

renderer/index.tsx接收单期方案和本机只读媒体地址；scripts/studio.mjs与scripts/render-episode.mjs使用同一套组件。画幅由 plan.meta.aspect 决定：竖屏 1080×1920 或横屏 1920×1080。

- `renderer/rules.mjs`：版式几何（含轮播舞台 stage/cx/fade）、动画时长、配色、人物窗时间线、文字比例、防重叠和数字跳动（numberOf/countWindow/countText，终值硬钳制）、金句卡入场（QUOTE）、轮播边缘渐隐（CAROUSEL_FADE_MIN）、人声压低混音图（DUCK/duckGraph）与包装不复述字幕（ECHO/echoIssues）的唯一数值来源；semantics.ts 的 numberOf 也从这里导出；渲染器、编辑页与 check:episode 共同引用，改规则只改这里。
