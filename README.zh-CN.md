# Marklet 中文说明

[English](README.md) · **简体中文**

Chrome / Edge 上的本地优先网页剪藏：存下的句子会在原页面上保持高亮，卡片库断网也能搜；同步写的是你自己的 WebDAV 文件夹，不经过 Marklet 的服务器。

不需要账号，没有 Marklet 的服务器，也没有埋点，内容都存在浏览器的 IndexedDB 里。

![卡片库：最上方是置顶分组，中间是多选后的批量操作栏，下面是一张正文命中可回原文的页面卡](docs/images/library.png)

*置顶卡单独成组；选择栏可以一次加标签、加入集、置顶；页面卡的正文命中点一下回到原文那一句。图中内容为示意。*

## 它做什么

- **先存，后注。** 点浮出的引号就落卡，笔记和标签可以之后再补，不挡保存。
- **回访时高亮还在。** 锚点存原文加上下文字，刷新、换路由、布局位移之后那一句仍然会被画出来。
- **中文能搜。** 本地倒排索引 + CJK 双字分词，不联网、不用向量，一万张卡片在笔记本上约 140 毫秒。
- **同步可审查。** 一个 JSON 包放在你自己的 WebDAV 目录里，带冲突审查、每日快照和一步撤销。

![同一批卡片在卡片墙视图下，其中一张悬停后展开操作按钮](docs/images/card-wall.png)

*卡片墙把置顶卡排在最前；鼠标停在卡上才显示操作按钮。*

## 它不做什么

以下能力目前不支持，先列出来免得装错：

- **只支持 Chrome 和 Edge。** MV3，`minimum_chrome_version: 116`，没有 Firefox / Safari 版本。
- **不做 PDF 和 ePub 标注。** 目前只有网页。
- **没有移动端。**
- **没有 AI。** 不摘要、不向量化、不聊天。
- **同步不是实时的。** 单文件 + 逐条后写覆盖 + 人工冲突队列，不是 CRDT；两台设备都离线改过，冲突得你自己审。
- **没有找回密码，因为没有账号。** 浏览器配置丢了、又没导出也没同步过，卡片就没了。导出只要一次点击，请用。
- **加密只管落盘。** WebDAV 密码用 AES-GCM 加密存储，密钥来自扩展运行时 id 和一个本地盐，能把明文挡在存储、DevTools 和备份之外，但挡不住浏览器配置本身被拿走。
- **锚点是尽力而为。** 页面被大改之后高亮可能丢，卡片不会丢。
- **只有中英两种界面。**

完整英文说明见 [README.md](README.md#limitations)。

## 安装

Marklet 还没上 Chrome 应用商店和 Edge 加载项，目前只有「加载已解压的扩展」这一条路：

1. 从 [Releases](https://github.com/tianjinhan/marklet/releases/latest) 下载 `marklet-<版本>.zip`。
2. 解压到一个不会删的位置——那个文件夹就是扩展本体。
3. 打开 `chrome://extensions`（或 `edge://extensions`），打开**开发者模式**。
4. 点**加载已解压的扩展程序**，选刚解压的文件夹。
5. 把 Marklet 固定到工具栏。欢迎页会开一次，里面有三张示例卡。

从源码构建：

```bash
git clone https://github.com/tianjinhan/marklet.git
cd marklet
npm install
npm run build      # esbuild 输出到 dist/
```

然后把 `dist/` 作为已解压扩展加载。改完源码重新 `npm run build`，再到扩展页点一次刷新。

## 日常用法

| 动作 | 结果 |
| --- | --- |
| 选中文字 → 点浮出的引号 | 立刻落卡，页面上的提示条可加笔记、标签、撤销、进库 |
| `Alt+Shift+M` | 同上，纯键盘 |
| 右键 →「剪藏本页」 | 正文抽取，存成一张可搜的卡片 |
| 右键图片 →「保存图片」 | 图片卡，带 alt 文本和来源页 |
| `Alt+Shift+L` | 打开卡片库 |
| 地址栏输入 `mk` 加空格 | 直接搜卡片，回车进库，选建议开原页 |
| `/` 或 `Ctrl/⌘+F` | 库里聚焦搜索 |
| 搜索命中页面正文 | 卡片上显示命中句和前后文，点这段文字回原文，靠 Text Fragment 落在同一句上 |
| `Esc` | 退一层：浮层 → 选区 → 查询 → 筛选 |
| 扩展弹窗 →「今日回想」 | 三张旧卡，按日期确定，按你的复习历史间隔；置顶卡优先占位 |
| 卡片库 → 选中一张 →「导出 Markdown」 | 一个带 YAML front matter 的 `.md`，直接落进笔记库；选中多张仍导成一个按日期分组的文件 |
| 设置 →「集」 | 每个集显示在库里的卡片数，可按卡片数或名称排序，「查看」直接跳到该集；删除集时卡片留在库里 |
| 设置 →「导入书签 HTML」 | 读浏览器导出的书签文件：每个链接一张页面卡，最内层文件夹变成集，库里已有的链接会跳过 |
| 卡片 →「置顶」 | 卡片固定在工作台最上方和卡片墙前排，并优先进入今日回想 |
| 卡片 →「复制为 Markdown」 | 与单卡导出相同的带 front matter 文本，直接进剪贴板 |
| 设置 →「导出为卡片文件夹 (ZIP)」 | 每张卡各自一个带同样 front matter 的 `.md`，打包成一个压缩包 |

卡片库有两种视图：按天分组的**工作台**时间线和**卡片墙**。都能叠加筛选（集、标签、来源，以及全部 / 无笔记 / 近 7 天 / 重复），也支持多选后一次加标签、加入集、置顶、导出或删除。删除先进回收站，30 天后才真正清除。

## 搜索

搜索框、地址栏 `mk` 入口和弹窗都接受限定词，可以和普通词一起用：

| 写法 | 命中 |
| --- | --- |
| `tag:设计` | 带这个标签的卡片；含空格用引号 `tag:"内容设计"` |
| `site:news.ycombinator.com` | 来自该域名（含子域）的卡片；写站点名也行 `site:"少数派"` |
| `is:untagged` | 还没打标签的卡片 |

限定词之间可以叠加，也能和文本组合：`tag:设计 删减 site:douban.com` 返回带该标签、来自豆瓣、并且含这段文字的卡片。只写限定词时，按时间倒序列出。`is:` 后面写不认识的值会当作普通文字搜索，不会把结果静默清空。

## 可选的 WebDAV 同步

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

- **同一时间只跑一次。** Web Locks 互斥，第二次触发直接返回 `busy`，不会互相抢。
- **冲突排队，不覆盖。** 两台设备改了同一张卡（或同一个集），你选保留本地 / 保留云端 / 两个都要。
- **墓碑，删了就是删了。** 你清掉的卡不会被另一台设备拉回来。
- **每日快照带预览。** 恢复前显示增 / 改 / 删 / 不变的差异和样例，先写检查点，恢复完还能一步撤销。
- **凭据不外流。** 密码加密存储，任何导出里都不含它。

合并规则、锁语义、失败码这些完整契约见 [docs/sync.md](docs/sync.md)（英文）。

## 隐私

卡片、笔记、标签、集在 IndexedDB；设置和同步状态在 `chrome.storage.local`。除非你导出备份或者打开 WebDAV 同步，否则什么都不会离开这台设备，同步也只跟你配的那台服务器说话。

备份包是纯 JSON，请当作敏感文件，别贴进公共 gist。关掉同步不会删掉服务器上已有的东西，那得你自己清。发现漏洞请按 [SECURITY.md](SECURITY.md) 走私密报告，不要开公开 issue。完整政策：[docs/privacy.md](docs/privacy.md)（英文）。

## 开发

需要 Node.js 20 或更高。

| 命令 | 作用 |
| --- | --- |
| `npm run build` | 打包 `src/` 并复制 `static/` 到 `dist/` |
| `npm run typecheck` | `tsc --noEmit`，strict |
| `npm test` | Vitest 套件，90 个测试：core 47 / sync 28 / duplicates 10 / snapshots 5 |
| `npm run verify` | typecheck + test + build，提交前必跑 |

架构说明和「动代码前该知道的设计决定」见 [README.md](README.md#development)（英文）：content script 不碰 IndexedDB、高亮走 CSS Custom Highlight API 不改 DOM、锚点是 `exact + prefix + suffix + offset`。

锚点怎么存、怎么找回来——文本图、三级采集候选、上下文打分、常数、以及哪些情况本来就救不回来，见 [docs/anchoring.md](docs/anchoring.md)（英文）。

## 一起做

`main` 是受保护的：包括维护者在内，所有人都要走 PR，CI 绿 + 一人批准才能合。流程看 [CONTRIBUTING.md](CONTRIBUTING.md)，行为准则看 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。

想从小的开始，找标了 [`good first issue`](https://github.com/tianjinhan/marklet/labels/good%20first%20issue) 的。

## 许可

[MIT](LICENSE) © 2026 tianjinhan
