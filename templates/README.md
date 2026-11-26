# 共用导演渲染器

生产流程见根目录SKILL.md。renderer/EditorialRenderer.tsx、renderer/presenterTimeline.ts与renderer/design.ts（色板、字号、材质、缓动的唯一来源），以及 layout.ts（两种画幅的坐标）、semantics.ts（语义选用图标/序号/数字）、ornaments.tsx（环境层、图标、进度、描边、计数等辅助元素）是唯一公共导演实现。单期只改shotPlan.json与素材登记，不复制渲染器。

renderer/index.tsx接收单期方案和本机只读媒体地址；scripts/studio.mjs与scripts/render-episode.mjs使用同一套组件。画幅由 plan.meta.aspect 决定：竖屏 1080×1920 或横屏 1920×1080。
