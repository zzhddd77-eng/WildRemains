# 授权状态与素材来源

**Wild Remains 公开源码，原创部分保留权利。** 制作人赵子涵决定暂不授予项目级开源许可。游戏原创代码、字标、画面、视频、文档与示例内容均未按 MIT 或其他开放许可证发布。根目录不附项目级 `LICENSE`，`package.json` 保持 `private: true` 和 `UNLICENSED`。

欢迎下载官方玩家包游玩，通过 GitHub Issues 反馈问题。需要在其他项目中使用原创内容、制作衍生版本或重新分发时，请先与制作人确认授权范围。GitHub 服务条款及适用法律允许的使用不受本说明限制。可参阅 [GitHub 仓库许可说明](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)。

第三方组件按各自许可使用。下列 MIT 等声明只对应列出的组件。

## 发行内容

| 内容 | 来源与处理 |
| --- | --- |
| Three.js 0.180.0 | 唯一运行时 npm 依赖，采用 MIT。构建器将 [Three.js r180 的完整声明](https://github.com/mrdoob/three.js/blob/r180/LICENSE) 写进 `dist/index.html`，玩家包还附带 [THIRD_PARTY_NOTICES.txt](../THIRD_PARTY_NOTICES.txt)。 |
| 地形、植物、动物与器具 | 仓库中的 [地貌](../src/land.ts)、[植物](../src/flora.ts)、[动物](../src/life.ts)、[手持模型](../src/hands.ts)、[建筑](../src/structures.ts)、[材质](../src/timber.ts) 等代码生成。未发现单独引入的第三方模型或纹理包。 |
| 图标与文字 | [界面图标](../src/icons.ts) 和 [WILD REMAINS 字形](../src/wordmark.ts) 由项目绘制，字形使用固定的矢量轮廓与磨损遮罩。正文选择用户系统已有字体，不附带字体文件。 |
| 环境与操作音 | [audio.ts](../src/audio.ts) 通过 Web Audio 合成。演示使用游戏原声，未加入外部歌曲。 |
| [图集](../screenshots/README.md) 与 [演示](media/white-sail-bay.mp4) | 主菜单图和视频开头在 v0.1.0 离线版录制。其余素材来自本项目开发期间的实机画面。视频按游戏步骤剪辑并附中英字幕，时长不等于完成这些操作所需的实时时长。播放页使用同一段视频及对应的[中文](media/white-sail-bay.zh.vtt)与[英文](media/white-sail-bay.en.vtt)字幕。 |
| [受击](media/wolf-hit.jpg) 与 [取暖](media/torch-warmth.jpg) | 本次测试截图。前者在测试版安排野兽位置，后者用预设的低温存档进入发行版。 |
| [存档示例](../examples/README.md) | 项目测试世界通过游戏内导出得到。包含世界 ID 与游戏数据，不依赖玩家账号。 |

OpenAI Codex 辅助开发和制作程序化内容，ChatGPT 参与创意与技术讨论。清单记录本项目中的文件来源及检查范围，不能替代创作者对其权利链的最终确认。

## 开发与测试依赖

以下组件用于开发、类型检查、构建、测试或生成 ZIP。它们的工具二进制和安装目录均不随玩家包或源码包分发。具体解析版本及完整依赖关系见 [pnpm-lock.yaml](../pnpm-lock.yaml)。

| 工具及直接依赖 | 包声明许可 | 用途 |
| --- | --- | --- |
| Vite 6.4.6 | MIT | 本地服务器和静态构建 |
| TypeScript 5.9.3 | Apache-2.0 | 类型检查 |
| @types/three 0.180.0 | MIT | Three.js 类型定义 |
| esbuild 0.28.2 | MIT | 逻辑测试和手册构建，Vite 另按其依赖范围解析 0.25.12 |
| Playwright 1.62.1 | Apache-2.0 | 自动化浏览器测试，使用机器上已安装的 Edge |
| fflate 0.8.4 | MIT | 在本地生成和复核 ZIP |

2026 年 12 月 23 日按包名和版本读取 npm 官方注册表元数据，核对锁文件内全部 104 个条目，包括其他操作系统的可选原生包。104 个版本的 `dist.integrity` 均与锁文件一致。23 日和 24 日分别执行 `pnpm audit`，两次均未报告已知漏洞。后续新增的安全公告不在本次结果内。

| 顶层许可声明 | 条目数 | 范围 |
| --- | ---: | --- |
| MIT | 97 | Three.js、Vite、fflate 等 19 个条目，以及 52 个 `@esbuild/*` 平台版本和 26 个 `@rollup/*` 平台版本 |
| Apache-2.0 | 4 | `@dimforge/rapier3d-compat`、Playwright、playwright-core、TypeScript |
| BSD-3-Clause | 2 | `@webgpu/types`、source-map-js |
| ISC | 1 | picocolors |

本机安装的包还核对了本地许可声明。Windows 原生 Rollup 包另附自身捆绑组件的许可证清单。此计数按锁定的包和版本统计，同名不同版本分开计数，不能当作游戏内附带的库数量。其他平台的原生二进制未逐个解包审查。

pnpm、Node.js、Git、Edge、用于视频转码的 FFmpeg 与校验工作流的 actionlint 均为本地工具，未复制进发行文件。将来如需捆绑这些工具、外部字体、音乐或模型，应先重新核对相关授权与随附声明。

## English

The source is public. The producer, 赵子涵, reserves the rights to original project content. No project-level open-source license is granted. You are welcome to play the official build and report issues. Please contact the producer before reusing or redistributing original content outside the rights already provided by applicable law and GitHub’s terms. Third-party components retain their own licenses. Three.js is the only runtime npm dependency. Its MIT notice is included in the built HTML and the player ZIP.
