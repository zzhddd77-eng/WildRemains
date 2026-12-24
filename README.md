<p align="center"><b>简体中文</b>　·　<a href="README_EN.md">English</a></p>
<h1 align="center">WILD REMAINS　荒野余生</h1>
<p align="center">在这款第一人称海岛生存游戏里，从海滩上捡起第一根树枝，赶在暴雨前生火过夜，再向北峰的废弃电台进发。</p>

<p align="center"><strong><a href="https://zzhddd77-eng.github.io/WildRemains/">在线试玩</a>　 · 　<a href="https://github.com/zzhddd77-eng/WildRemains/releases/download/v0.1.0/WildRemains-v0.1.0-Windows.zip">下载 Windows 离线版</a>　 · 　<a href="https://github.com/zzhddd77-eng/WildRemains/releases/tag/v0.1.0">v0.1.0 发行页</a></strong></p>

[![林鹿归来。傍晚的木屋、篝火和林边的鹿，游戏内拍摄](screenshots/44-林鹿归来.png)](https://zzhddd77-eng.github.io/WildRemains/demo/)

<p align="center">
  <a href="https://zzhddd77-eng.github.io/WildRemains/demo/"><b>观看《白帆湾的第一天》</b></a>　·　53.7 秒实机节选　·　游戏原声　·　中英字幕
  <br>
  <a href="screenshots/README.md">45 张实机图</a>　·　<a href="examples/README.md">三个可玩营地</a>　·　<a href="docs/releases/v0.1.0.md">v0.1.0 版本说明</a>　·　<a href="TESTS.md">测试记录</a>
</p>

## 快速开始

游戏为单人模式，界面使用简体中文。准备一台支持 **WebGL 2** 的桌面电脑、键盘和鼠标。

- **在线试玩**　[直接进入海岛](https://zzhddd77-eng.github.io/WildRemains/)。浏览器会把进度保存在本机，切换到离线版前请导出 JSON。
- **拿到玩家包**　完整解压 `WildRemains-v0.1.0-Windows.zip`，双击 **启动游戏.cmd**。也可用桌面版 Edge 或 Chrome 直接打开 `dist/index.html`。无需联网和安装游戏引擎。
- **拿到源码**　按下方的[本地构建](#本地构建)生成游戏。源码仓库不包含 `dist/`。
- **想直接进营地**　主菜单打开「存档管理 → 导入存档」，从 `examples/` 选一个 JSON。白帆湾可以做饭和储物，松风小楼有外楼梯和卧室，白石溪农庄有成熟的麦田和胡萝卜。导入会创建独立副本。

> 换浏览器、移动目录或升级前，按 **Esc → 导出当前存档**。浏览器保存的进度与配置和访问位置有关。内部版 1.0 和 1.0.1 仍使用相同的格式 1 存档。

## 在岛上做什么

<table>
<tr>
<td width="50%"><img alt="在松风小楼前举起石斧" src="screenshots/17-松风小楼.jpg"><br><b>把第一间木屋盖成两层</b><br>对齐地基、墙面与楼梯。把材料存进箱子，在床上过夜，醒来查看屋顶和炉火。</td>
<td width="50%"><img alt="淡水河边，浮漂下沉提示收线" src="screenshots/22-鱼咬钩.jpg"><br><b>沿河寻找补给</b><br>等浮漂下沉再收线。把鱼带回营地烤熟，给农田浇水，或等下一场雨。</td>
</tr>
<tr>
<td width="50%"><img alt="水下找回之前遗落的物资" src="screenshots/23-海底寻物.jpg"><br><b>在风雨中活下来</b><br>注意体温、氧气与食物保鲜。遇袭时可后撤或用斧头打断。倒地后，按地图上的失物标记回去找装备。</td>
<td width="50%"><img alt="白帆号残骸与海滩上的鹿" src="screenshots/26-白帆号残骸.jpg"><br><b>沿着六篇手记找电台</b><br>搜寻沉船、瞭望塔和岩洞里的线索，带零件去北峰修复中继台，调谐发报。发出信号后仍可留在岛上。</td>
</tr>
</table>

岛上有 7 种天气、6 种动物、42 种物品、28 条配方和 19 种可建造的构件与设施。详见[功能清单](FEATURES.md)。

## 第一个夜晚

1. 点「创建新世界」，填写名称，种子选 **7124**。允许浏览器锁定鼠标。低头对准树枝和地面的小石头按 **E**。
2. 按 **Tab**，用两根树枝和两块石头做一把石斧。在快捷栏选中它，靠近树干按住左键。矿石需要镐。
3. 再留两根树枝和两块石头。按 **B** 选择篝火，等预览变绿后点右键。靠近火堆可以烹饪，按 **G** 添柴。沿溪流补水，海水不能直接饮用。
4. 找片平地搭地基、墙和屋顶，记得留门。做床需要两份木材和三份纤维，睡过后才能在这里重生。

**失温时**，先上岸，按 **F** 点燃火把。换到斧头也能继续取暖。体温回到 33°C 才会停止因失温掉血。暴雨或高海拔时尽快避雨、靠近篝火。潜入水下会熄灭火把。

**遇到狼或野猪时**，看预警方向，后撤、关门或用斧头命中打断。被击中的动物会短暂泛红并向后退。斧头旁显示的是耐久，实际受伤原因在画面左下角。

## 操作

| 按键 | 动作 | 按键 | 动作 |
| --- | --- | --- | --- |
| WASD · Shift | 移动、冲刺 | 鼠标 · 方向键 | 转向 |
| 空格 · C | 跳跃或上浮、蹲伏或下潜 | E | 拾取、饮水、开门、使用 |
| 左键 · 右键 | 使用工具或物品、放置或交互 | 数字 1–9 · 滚轮 | 切换快捷栏 |
| Tab | 行囊与制作，右键拆半组 | B · R | 建造目录、旋转 |
| X · G | 管理构件、给火添柴 | M · H | 地图与手记、切换引导 |
| F · F2 | 点燃或收起火把、下载风景照 | Esc | 收起预览、返回、暂停与存档 |

没有锁定鼠标时可以按住左键拖动转向。玩家包中的 `玩家手册.html` 可离线查配方、计算建材，并读取你主动选择的存档来核对库存。

## 本地构建

推荐 Node.js 24 和 pnpm 11.25.0。用 Git 克隆仓库，或解压源码包并进入包含 `package.json` 的目录。

```sh
git clone https://github.com/zzhddd77-eng/WildRemains.git
cd WildRemains
```

在项目根目录执行以下命令。首次安装需要访问 npm，已有对应版本的 pnpm 时可跳过第一行。

```sh
npm install --global pnpm@11.25.0
pnpm install --frozen-lockfile
pnpm run dev
```

开发时打开终端打印的本地地址。停止开发服务器后，可执行以下命令完成检查并打包。

```sh
pnpm run verify
pnpm run package:player
```

`verify` 运行类型检查和逻辑测试，生成游戏、玩家手册与测试图表，检查交付文件并将静态站点输出到 `artifacts/pages/`。`package:player` 将可直接玩的 ZIP 和 SHA-256 校验文件写入 `artifacts/`。仅生成独立游戏可执行 `pnpm run build`。浏览器实测与长测另见[测试方法](TESTS.md)。

## 技术与目录

Three.js 与 WebGL 2 在浏览器里绘制海岛，Web Audio 合成环境音效。TypeScript 负责游戏逻辑，Vite 将静态资源和第三方声明嵌入单个 HTML。进度写入 IndexedDB 和本地镜像。

| 位置 | 用途 |
| --- | --- |
| [src/](src/) | 地形、动物、碰撞、建造、生存、存储、渲染和界面 |
| [guide/](guide/) · [examples/](examples/) | 离线手册、测试图表模板与格式 1 示例存档 |
| [tests/](tests/) · [scripts/](scripts/) | 逻辑测试、浏览器验收、发行打包 |
| [screenshots/](screenshots/) · [docs/](docs/) | 实机截图、演示视频、发行说明和基准数据 |
| [vite.config.js](vite.config.js) · [Pages 工作流](.github/workflows/pages.yml) | 单文件构建与受控的静态站点部署 |

[工程架构](ARCHITECTURE.md)　·　[参与贡献](CONTRIBUTING.md)　·　[Pages 部署与存档](docs/PAGES.md)　·　[版本变化](CHANGELOG.md)

## 使用边界与计划

目前面向桌面键鼠，存档只保存在本机。密林、高分辨率和集中建造可能增加卡顿。可先降低视距与阴影。浏览器清理数据会影响两个本地副本，重要进度请另存 JSON。

接下来优先补充低配置设备与更多浏览器的实测，继续改善复杂地形脱困和存档提示。详见[已知问题与排障](KNOWN_ISSUES.md)和[开发路线](ROADMAP.md)。

## 制作

| 职责 | 署名 |
| --- | --- |
| 制作人 | 赵子涵 |
| AI 辅助开发 | OpenAI Codex |
| 创意讨论与技术顾问 | ChatGPT |

OpenAI Codex 辅助实现程序、程序化美术、测试与发布文档，ChatGPT 参与创意讨论和技术咨询。本版公开源码，原创部分保留权利，暂不授予开源许可。第三方权利与素材来源见[授权说明](docs/LICENSING.md)和 [Three.js 声明](THIRD_PARTY_NOTICES.txt)。
