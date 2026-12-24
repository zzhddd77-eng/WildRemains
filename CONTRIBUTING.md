# 参与 Wild Remains

欢迎用中文或英文提交可复现的问题。本版暂未授予开源许可，请先用文字描述计划中的改动，避免提交没有明确授权的实现或素材。

## 报告问题

可使用[游戏问题模板](.github/ISSUE_TEMPLATE/bug_report.md)，尽量附上以下信息。

- 游戏版本、操作系统、浏览器版本、是否启用硬件加速，以及使用玩家包、开发服务器还是静态站点。
- 种子、地图附近的地标、游戏时间与天气。碰撞问题请注明落脚点、助跑方向、是否跳跃、持有物和附近建筑。
- 最短复现步骤、预期表现、实际表现和重试次数。战斗问题可同时拍到生命条、物品耐久和伤害来源。
- 发生存档问题时，先在本地导出一份 JSON。公开附件只用可分享的最小示例，检查世界名、文件路径、账号和截图中的其他窗口。

## 在本地工作

使用 Node.js 24、pnpm 11.25.0。进入项目目录，运行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm run dev
```

修改 `src/` 内的游戏代码或 `guide/` 下的手册与图表模板。`dist/index.html`、`玩家手册.html`、`测试图表.html` 都是生成文件。遵循现有 TypeScript 风格，提交尽量围绕一个可验证的改变。

```sh
pnpm run verify
pnpm run test:pages
pnpm run package:player
```

第二步需要桌面版 Microsoft Edge。完整离线浏览器验收比较耗时，可在本地选择受影响的组，例如 `pnpm run test:acceptance fight torch landing unstick`。测试使用独立浏览器配置，输出默认写入 `work/`。更多细节见[测试方法](TESTS.md)。

## 修改时注意

1. 保持 `file://` 直开和项目子目录都能运行。新增资源走相对路径，避免外部字体、统计脚本和运行时网络依赖。
2. 存档格式与版本号分开。修改物品 ID、配方顺序、地形种子或结构字段时，添加旧档兼容样例并检查导入、恢复和导出。
3. 复现问题后写能捕获该问题的测试。说明测试使用了真实输入、预设存档或测试专用状态中的哪一种。未经测量的性能变化不写成结论。
4. 添加原创或获准使用的素材，记录来源、作者、许可、修改和署名要求。依赖变化同时更新锁文件与[授权清单](docs/LICENSING.md)。
5. 不提交私人存档、浏览器配置、原始测试日志、密钥、个人路径或发行 ZIP。部署由维护者单独启用。

## For English-speaking contributors

Bug reports in English are welcome. Include the version, launch mode, browser, seed, nearest landmark, steps, expected result and actual result. Remove personal information from screenshots and saves. Discuss code or asset contributions with the producer before contributing. This repository has no project-level open-source license.

Run `pnpm install --frozen-lockfile` and `pnpm run verify`, then test the affected browser scenarios. Keep local file support and save compatibility intact. Document asset provenance and distinguish measured results from estimates.
