# 小滕口播视频自己剪辑skill

把自己录好的口播交给 AI：按台词添加图片、视频、大字与动效，再到自己电脑的包装台网页拖动调整，导出含原声的完整成片。

![本机包装台](docs/预览/本机包装台.jpg)

## 两种使用方式

- **按默认来：**只提供口播原视频。AI完成本地转写、按台词生图或检索授权视频、镜头编排、检查和导出。
- **加入自己的素材：**提供城市实拍、自己拍摄的图片或视频，可指定“哪句台词/哪个时间点出现”，也可以让 AI 安排。

有生图、检索能力时按模板补齐素材；能力缺失时使用原片与图形文字完成，不伪造下载或生成结果。具体城市或楼盘的真实证据使用经过核实的素材。

## 安装并开始

适合能访问本地文件、执行终端命令并支持 Skill 的 AI 软件。

```bash
git clone https://github.com/pensongchs/xiaoteng-koubo-video-self-edit-skill.git
cd xiaoteng-koubo-video-self-edit-skill
node scripts/install-skill.mjs --target codex
```

Claude Code 将末尾改为 `--target claude`；Cursor 改为 `--target cursor`；其他软件可指定 `--path "自己的skills目录"`。也可下载仓库ZIP，解压后将本目录交给AI读取SKILL.md部署。

第一次告诉 AI：

> 读取这个仓库的 SKILL.md，在我的电脑部署小滕口播视频自己剪辑skill。原片是「本地完整路径」。没有额外要求，按默认流程直接做成片。

软件环境为 Node.js 22.12+、FFmpeg。初始化运行 `node scripts/setup.mjs`，依赖、浏览器、字体在使用者电脑准备；自动转写还需本地编译工具与按需下载的模型。已有SRT无需模型。无需作者的网页、电脑或账户。

## 网页手动调整

AI建好本期后：

```bash
npm run studio -- "episodes/本期主题"
```

打开终端显示的本机网址。选镜头→拖动图文、人物窗或字幕→改字、大小和出场时间→点**保存修改**。导演预览和最终导出共用同一份方案。

```bash
npm run render -- "episodes/本期主题"
```

输出在本期 `out/成片.mp4`。网页预览与导出都读自己的原视频，保留原声；原片和用户证据素材不上传、不复制到仓库。

## 预览与教程

![模板画面](docs/预览/模板画面.png)

- [完整使用教程](references/部署与生产.md)：下载安装、环境准备、建单期、转写、本机调整与导出。
- [素材引导](references/引导流程.md)：城市/自摄素材怎么给、怎么指定出场点。
- [导演方案字段](references/导演方案字段.md)：AI编排与维护所需的数据格式。
- [Skill执行入口](SKILL.md)。

导演流程支持竖屏 9:16（1080×1920）和横屏 16:9（1920×1080），建单期时用 `--aspect` 选择，不选按原片方向自动判断；两种画幅各自排版。帧率和时长沿用原片。图文拖动为镜头整体调整，需要更细的内部改图或换素材时直接告诉AI。

字体、模型、浏览器、node_modules、用户原片与私有单期均不随仓库分发。第三方软件和素材遵守各自许可；Remotion按其[当前许可](https://www.remotion.dev/license)使用。
