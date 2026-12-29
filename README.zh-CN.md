<p align="center">
  <img src="static/icons/icon128.png" alt="Marklet" width="80" />
</p>

<h1 align="center">Marklet</h1>

<p align="center">
  <strong>在网页上选中一句话存下来。下次回到那一页，它还亮在那里。</strong>
</p>

<p align="center">
  <a href="#功能介绍">功能介绍</a> ·
  <a href="#安装">安装</a> ·
  <a href="#日常用法">日常用法</a> ·
  <a href="#搜索">搜索</a> ·
  <a href="#同步">同步</a> ·
  <a href="#隐私">隐私</a> ·
  <a href="#开发">开发</a> ·
  <a href="#许可">许可</a>
</p>

<p align="center">
  <a href="README.md">English</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-0.9.3-2f6f4e" alt="版本" />
  <img src="https://img.shields.io/badge/license-MIT-blue" alt="许可" />
  <a href="https://github.com/tianjinhan/marklet/actions/workflows/ci.yml"><img src="https://github.com/tianjinhan/marklet/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
</p>

---

这个仓库就是扩展本体：一份 MV3 清单、四个页面，以及它们背后的库。没有后端，存下的东西都留在浏览器里。

![卡片库：置顶卡在时间线上方，中间是多选后的操作栏，下面是一张正文命中可回原文的整页剪藏](docs/images/library.png)

## 功能介绍

- **选中就存。** 点浮出的引号，或者按 `Alt+Shift+M`。笔记和标签在提示条里随后补，不影响落卡。
- **回访时还认得那一句。** 刷新、换路由、布局位移之后高亮会重画。锚点存的是原句加上下文字，页面重绘也不会丢。
- **整页、单图都能摘。** 网页走正文抽取，图片带 alt 文本和来源页。
- **断网能搜，中文也能搜。** 一万张卡片在笔记本上约 140 毫秒。搜索命中整页剪藏的正文时，卡片上显示那一句，点一下回到原文同一句。
- **库管得住。** 按天分组的时间线和卡片墙，集、标签、筛选、多选批量处理，回收站留 30 天，每天三张旧卡的回想。
- **能带走。** Markdown（带 front matter）、JSON、GB/T 7714-2015 与 APA 7 引文，或者每张卡一个 `.md` 打成压缩包。
- **同步到自己服务器。** 只支持 WebDAV，默认关闭：冲突审查、每日快照、一步撤销。

![同一批卡片在卡片墙视图下，其中一张悬停后展开操作按钮](docs/images/card-wall.png)

## 安装

> [!NOTE]
> Marklet 还没上 Chrome 应用商店和 Edge 加载项，目前只能加载已解压的扩展。

![三步：解压下载的包、打开扩展页、点加载已解压的扩展程序](docs/images/install-zh.png)

需要 Chrome 或 Edge 116 以上。

### 下载安装包

1. 从 [Releases](https://github.com/tianjinhan/marklet/releases/latest) 下载 `marklet-<版本>.zip`。
2. 解压到一个不会删的位置。那个文件夹就是扩展本体。
3. 打开 `chrome://extensions`（或 `edge://extensions`），打开**开发者模式**，点**加载已解压的扩展程序**，选刚解压的文件夹。

然后把 Marklet 固定到工具栏。欢迎页会开一次，里面有三张示例卡。

### 从源码构建

```bash
git clone https://github.com/tianjinhan/marklet.git
cd marklet
npm install
npm run build      # 输出到 dist/
```

同样把 `dist/` 作为已解压扩展加载。改完源码重新 `npm run build`，再到扩展页点一次刷新。

## 日常用法

最常做的三件事：

1. 选中一句话，点引号，在提示条里写笔记。提示条会自己收起来。
2. 按 `Alt+Shift+L` 打开卡片库，或者在地址栏输入 `mk` 从任意标签页搜。
3. 选中几张卡，一次导出、加标签、加入集或者置顶。

| 快捷键 | 作用 |
| --- | --- |
| `Alt+Shift+M` | 不用鼠标，直接存下当前选区 |
| `Alt+Shift+L` | 打开卡片库 |
| `mk` + 空格 | 地址栏直接搜卡片 |
| `/` 或 `Ctrl/⌘+F` | 库里聚焦搜索 |
| `Esc` | 退一层：浮层 → 选区 → 查询 → 筛选 |

其余入口：

- 右键网页 →「剪藏本页」；右键图片 →「保存图片」。
- 设置 →「导入书签 HTML」：每个链接变一张页面卡，最内层文件夹变成集，库里已有的链接会跳过。
- 卡片 →「复制为 Markdown」；或者设置 →「导出为卡片文件夹 (ZIP)」，每张卡一个 `.md`，打成一个包。

卡片库有两种视图：按天分组的时间线和卡片墙。两边的筛选一样——集、标签、来源，以及全部 / 无笔记 / 近 7 天 / 重复——都支持多选。删掉的卡在回收站里留 30 天。

## 搜索

搜索框、地址栏 `mk` 入口和弹窗都接受限定词：

| 写法 | 命中 |
| --- | --- |
| `tag:设计` | 带这个标签的卡片；含空格用引号 `tag:"内容设计"` |
| `site:news.ycombinator.com` | 来自该域名（含子域）的卡片；写站点名也行 `site:"少数派"` |
| `is:untagged` | 还没打标签的卡片 |

限定词之间能叠加，也能和普通词组合：`tag:设计 删减 site:douban.com` 返回带该标签、来自豆瓣、并且含这段文字的卡片。只写限定词时按时间倒序列出。`is:` 后面写不认识的值会当成普通文字搜，不会把结果静默清空。

## 同步

默认关闭。打开后，Marklet 往你指定的文件夹里写一个包和每日快照：

```
<服务器>/<文件夹>/
├─ marklet-backup.json        # 卡片 + 集
└─ snapshots/
   ├─ 2026-12-04.json
   └─ 2026-12-05.json         # 每天一个，同一天再同步会覆盖
```

以坚果云为例：

1. 坚果云 → 账户 → 安全 → **添加应用密码**。用应用密码，别用登录密码。
2. Marklet → 设置 → 同步（WebDAV）：服务器 `https://dav.jianguoyun.com/dav/`，填账号和那个应用密码。
3. 打开**自动同步**。第一次同步时 Chrome 只会向你要这一个域名的权限。
4. 文件夹可以改，默认 `marklet`。

其他能用的：Nextcloud（`https://host/remote.php/dav/files/<用户名>/`）、群晖、Alist，或者局域网里裸 `http://` 的自建 WebDAV。

同步层的具体行为：

- **同一时间只跑一次。** Web Locks 互斥，第二次触发直接返回 `busy`。
- **冲突排队，不覆盖。** 两台设备改了同一张卡（或同一个集），你选保留本地 / 保留云端 / 两个都要。
- **墓碑，删了就是删了。** 你清掉的卡不会被另一台设备拉回来。
- **恢复可撤销。** 恢复前显示增 / 改 / 删 / 不变的差异和样例，先写检查点，恢复完还能一步撤回。

它不是实时同步：一个 JSON 包，逐条后写覆盖，冲突靠人工审。合并规则、锁语义、失败码在 `src/lib/sync.ts` 和它的测试里。

## 隐私

卡片、笔记、标签、集在 IndexedDB；设置和同步状态在 `chrome.storage.local`。除非你导出备份或者打开同步，否则什么都不会离开这台设备；同步也只跟你配的那台服务器说话。

- 备份包是纯 JSON，请当作敏感文件。
- 关掉同步不会删掉服务器上已有的东西。
- WebDAV 密码用 AES-GCM 加密存储，密钥来自扩展运行时 id 和一个本地盐。明文进不了存储、DevTools 和备份，但浏览器配置整个被拿走就挡不住。
- 没有账号，所以也没有找回密码。配置丢了、又没导出也没同步过，卡片就没了。导出只要一次点击。
- 发现漏洞按 [SECURITY.md](SECURITY.md) 走私密报告，别开公开 issue。

| 权限 | 用途 |
| --- | --- |
| `storage` | 设置、同步状态和历史 |
| `contextMenus` | 右键菜单 |
| `alarms` | 定时同步 |
| `<all_urls>` 内容脚本 | 在剪藏过的页面上画高亮 |
| 可选的主机权限 | 你的 WebDAV 服务器，打开同步时才申请 |

没有分析 SDK，没有远程配置，没有广告代码。

## 开发

**环境要求：** Node.js 20 或更高。

```bash
npm run build      # 打包 src/、复制 static/，输出 dist/
npm run typecheck  # tsc --noEmit，strict
npm test           # vitest：core、sync、duplicates、snapshots、packaging
npm run icons      # 从 scripts/icons/*.svg 重出 PNG 图标（需要本地 Chrome）
npm run verify     # typecheck + test + build，提交前必跑
```

```
src/
├─ background.ts   # MV3 service worker：右键菜单、命令、唯一的数据写入方
├─ content/        # 选区界面与持久高亮
├─ popup/          # 最近的卡、快速搜索、今日回想
├─ library/        # 卡片库与设置页
├─ ui/             # 共享组件、主题、i18n
└─ lib/            # 存储、锚点、抽取、搜索、同步、快照、导出、zip
```

动代码前要知道两件事。content script 从不碰 IndexedDB，所有读写都走后台 service worker，保证只有一个写入方。高亮用 CSS Custom Highlight API，不往 DOM 里包 `<mark>`，所以页面本身没被改，锚点的偏移也不会错位。

测试是纯逻辑加 `chrome.*` 的小假件，`npm test` 很快，出问题先跑它。CI 在每次推 `main` 和每个 PR 上跑同一套 verify。

## 一起做

可以从这些地方开始：

- 用 [issue 模板](https://github.com/tianjinhan/marklet/issues/new/choose) 报 bug 或提功能。
- 用法问题去 [Discussions](https://github.com/tianjinhan/marklet/discussions)。
- 直接开 PR：先读 [CONTRIBUTING.md](CONTRIBUTING.md)，再跑一遍 `npm run verify`。
- 第一次来，可以找标了 [`good first issue`](https://github.com/tianjinhan/marklet/labels/good%20first%20issue) 的。

维护者：[@tianjinhan](https://github.com/tianjinhan)、[@carrot2333](https://github.com/carrot2333)。

## 路线

- **1.0** — 先上 Edge 加载项，再上 Chrome 应用商店，配商店文案和一个固定地址的隐私页。
- **之后** — 自带 key 的 AI 功能、Firefox 版本、PDF 标注、增量搜索索引。

不做：账号体系、托管同步服务、埋点、移动端。

## 许可

[MIT](LICENSE) © 2026 tianjinhan
