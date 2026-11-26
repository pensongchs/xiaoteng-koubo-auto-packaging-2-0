# 共用导演渲染器

生产流程见根目录SKILL.md。renderer/EditorialRenderer.tsx、renderer/presenterTimeline.ts与renderer/design.ts（色板、字号、材质、缓动的唯一来源）是唯一公共导演实现。单期只改shotPlan.json与素材登记，不复制渲染器。

renderer/index.tsx接收单期方案和本机只读媒体地址；scripts/studio.mjs与scripts/render-episode.mjs使用同一套组件。当前导演为1080×1920竖屏。
