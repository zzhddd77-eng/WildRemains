# 在 GitHub Pages 上运行

[试玩游戏](https://zzhddd77-eng.github.io/WildRemains/)　·　[实机演示](https://zzhddd77-eng.github.io/WildRemains/demo/)　·　[首次部署验证](https://github.com/zzhddd77-eng/WildRemains/actions/runs/51543053392)

主站使用单个 `dist/index.html`，游戏代码、样式、图标与必要声明都在文件内。它不需要后端、账号或服务器端存档。根目录的 `index.html` 是从本地进入 `dist/` 的快捷入口，不能单独作为站点上传。

[站点打包脚本](../scripts/pages.mjs)只复制六个文件到 `artifacts/pages/`。首页与离线游戏逐字节相同。独立的 `demo/` 目录只放播放页、封面、MP4 和两份 WebVTT 字幕。游戏不会请求这些视频文件。工作流不上传源码、个人存档或测试报告。

## 在本机检查

```sh
pnpm install --frozen-lockfile
pnpm run verify
pnpm run test:pages
pnpm run test:film
```

后两步使用本机 Edge。游戏测试服务器只监听 127.0.0.1 的临时端口，提供 `/wild-remains/` 和 `/wild-remains/index.html`。测试比较响应与构建文件，检查 WebGL 2、新建世界、按键移动、背包拖放、保存、重新打开，以及 localStorage 镜像和 IndexedDB 主存档。它还会把测试世界从网页导出到独立的断网浏览器环境，使用本地 HTML 导入，再导回网页，核对种子、背包、位置与新世界标识。访问其他路径或外部资源将导致失败。

`test:film` 使用 Vite 的本地预览服务器运行 [播放页测试](../tests/film.cjs)。检查字幕、分段播放、窄屏布局以及返回游戏的链接。它不创建游戏世界。

## 部署设置

1. 确认可公开的文件范围，将审核后的版本提交到目标仓库。工作流不创建仓库或 Release。
2. 在仓库的 **Settings → Pages → Build and deployment** 将来源选为 **GitHub Actions**。检查环境 `github-pages` 的发布限制，只允许受信任的主分支。
3. 在 **Settings → Secrets and variables → Actions → Variables** 设置普通仓库变量 `ENABLE_PAGES`，值为 `true`。它不是密钥。默认未配置时，部署任务会跳过。
4. 在 `main` 手工运行 [Verify game and deploy Pages](../.github/workflows/pages.yml)，或在授权后将变更合并到 `main`。拉取请求只运行构建验证。仅部署任务获得 Pages 写入与 OIDC 权限，上传目录限定为 `artifacts/pages/`。
5. 以工作流返回的实际地址为准。用全新浏览器配置打开，确认资源、鼠标锁定、创建世界、保存后重开、导入和导出均正常。成功后再把实测入口加入两份 README。

### 验证已部署的构建

两个测试都需要显式传入 `--live` 和末尾带斜杠的 GitHub Pages 项目网址才会访问线上地址。先在同一提交上执行 `pnpm run verify`。以下命令针对本项目，复刻仓库请替换账号和项目名。

```sh
pnpm run test:pages --live https://zzhddd77-eng.github.io/WildRemains/
pnpm run test:film --live https://zzhddd77-eng.github.io/WildRemains/
```

测试在新配置中运行，两个网页响应都必须与本地构建的 HTML 逐字节相同。测试只使用临时生成的世界，记录锁定鼠标或拖动转向的实际状态。网页结果单独存入 `pages-live.json`，回环服务器结果为 `pages.json`。

工作流配置参考 [GitHub Pages 自定义工作流说明](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)。仓库变量关闭只阻止之后的自动部署，已上线内容需要单独管理。

## 存档边界

同一站点下的页面可能共享浏览器存储。游戏使用 `wr.island.` 前缀和 `WildRemains_Offline` 数据库，不将存档发送到服务器。浏览器配置、站点地址和本地文件环境变化都可能使旧进度无法直接访问。切换前导出 JSON，再到目标版本导入。请勿把个人存档加入仓库或 Pages 构建产物。
