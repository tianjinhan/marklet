// Renders the two README previews with the extension's own stylesheet, so the
// pictures show the real layout instead of a redrawn mock. Needs a local Chrome.
//
//   node scripts/screenshots.mjs            # both pictures
//   CHROME_PATH=/path/to/chrome node ...
//
// The sample content is illustrative; nothing here reads the user's library.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const css = readFileSync(join(root, 'static/style.css'), 'utf8');
const outDir = join(root, 'docs/images');
const chrome = process.env.CHROME_PATH
  ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const WIDTH = 1280;
const HEIGHT = 900;

const shell = (body) => `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<title>Marklet preview</title>
<style>
${css}
/* Screenshot-only bits: the action row usually appears on hover, and a hover
   state is what a person sees when they reach for a button. An explicit html
   background keeps the rounded bottom edge from falling back to black. */
html { background: var(--bg); }
body { min-height: 100vh; }
.card.demo-hover .card-actions { opacity: 1; }
</style></head><body>${body}</body></html>`;

const topbar = (active) => `
<div class="lib-top">
  <div class="lib-logo">Mark<em>let</em></div>
  <div class="lib-search-wrap">
    <input class="input lib-search" value="${active === 'wall' ? '' : 'tag:设计 删减'}" aria-label="搜索卡片">
    ${active === 'wall' ? '<span class="search-kbd">/</span>' : ''}
  </div>
  <div class="lib-tabs">
    ${[['workbench', '工作台'], ['wall', '卡片墙'], ['trash', '回收站'], ['settings', '设置']]
      .map(([key, label]) => `<button class="lib-tab ${key === active ? 'active' : ''}">${label}</button>`)
      .join('')}
  </div>
</div>`;

const TAGS = ['设计', '写作'];

const quoteCard = ({ quote, note, site, time, tags, pinned, selecting, selected, hover }) => `
<div class="card${selecting ? ' selecting' : ''}${selected ? ' selected' : ''}${hover ? ' demo-hover' : ''}">
  ${selecting ? `<label class="select-box"><input type="checkbox" ${selected ? 'checked' : ''}></label>` : ''}
  <div class="clip-quote">${quote}</div>
  ${note ? `<div class="clip-note">${note}</div>` : ''}
  <div class="clip-meta">
    <a href="#">${site}</a><span>${time}</span>
    ${tags.map((tag) => `<span class="tag-chip">${tag}</span>`).join('')}
  </div>
  ${pinned ? '<div class="clip-meta"><span class="tag-chip active">已置顶</span></div>' : ''}
  ${hover ? ACTION_ROW : ''}
</div>`;

const pageCard = ({ title, snippet, snippetNote, site, time, tags, selecting, selected, hover, pinned }) => `
<div class="card${selecting ? ' selecting' : ''}${selected ? ' selected' : ''}${hover ? ' demo-hover' : ''}">
  ${selecting ? `<label class="select-box"><input type="checkbox" ${selected ? 'checked' : ''}></label>` : ''}
  <div class="clip-quote"><span class="kind-badge">整页剪藏</span>${title}</div>
  ${snippet ? `<div class="page-content-wrap">
    <a class="page-snippet" href="#"><span>${snippet}</span><span class="page-snippet-go">${snippetNote}</span></a>
    ${selecting ? '' : '<button class="btn btn-sm">展开正文</button>'}
  </div>` : selecting ? '' : '<div class="page-content-wrap"><button class="btn btn-sm">展开正文</button></div>'}
  <div class="clip-meta">
    <a href="#">${site}</a><span>${time}</span>
    ${tags.map((tag) => `<span class="tag-chip">${tag}</span>`).join('')}
  </div>
  ${pinned ? '<div class="clip-meta"><span class="tag-chip active">已置顶</span></div>' : ''}
  ${hover ? ACTION_ROW : ''}
</div>`;

const ACTION_ROW = `<div class="card-actions">
  <button class="btn btn-sm">编辑</button>
  <button class="btn btn-sm">复制为 Markdown</button>
  <button class="btn btn-sm">置顶</button>
  <select class="btn btn-sm"><option>归入集合…</option><option>设计观察</option><option>写作素材</option></select>
  <button class="btn btn-sm btn-danger">删除</button>
</div>`;

const selectionBar = `
<div class="selection-bar">
  <strong>2 张已选</strong>
  <button class="btn btn-sm">全选</button>
  <button class="btn btn-sm">导出 Markdown</button>
  <button class="btn btn-sm">导出 JSON</button>
  <input class="input" placeholder="加标签，回车确认">
  <button class="btn btn-sm">加标签</button>
  <select class="btn btn-sm"><option>加入集…</option><option>设计观察</option><option>未归入集合</option></select>
  <button class="btn btn-sm">置顶</button>
  <button class="btn btn-sm btn-danger">删除所选</button>
</div>`;

const filters = `
<div class="lib-filters">
  <select class="input" style="width:auto"><option>全部集合</option></select>
  <select class="input" style="width:auto"><option>全部标签</option></select>
  <select class="input" style="width:auto"><option>全部来源</option></select>
  <span class="lib-count">18 张卡片</span>
</div>
<div class="lib-stats">
  <span><strong>18</strong> 卡片</span>
  <span><strong>11</strong> 有批注</span>
  <span><strong>61%</strong> 批注率</span>
  <span><strong>3</strong> 今日新增</span>
  <span><strong>1</strong> 重复组</span>
</div>`;

const presets = (selecting) => `
<div class="preset-row">
  <button class="preset-chip active">全部</button>
  <button class="preset-chip">无批注</button>
  <button class="preset-chip">最近 7 天</button>
  <button class="preset-chip">重复项 · 1</button>
  <span class="preset-spacer"></span>
  <button class="btn btn-sm">${selecting ? '取消' : '选择'}</button>
  <button class="btn btn-sm">重复卡片</button>
</div>`;

const workbench = shell(`<div class="lib">
  ${topbar('workbench')}
  <div class="lib-body">
    ${presets(true)}
    ${selectionBar}
    ${filters}
    <div class="workbench-list">
      <div>
        <div class="date-divider">置顶</div>
        <div style="margin-top:10px">
          ${quoteCard({
            quote: '完美不是再没有什么可以加，而是再没有什么可以去掉。',
            note: '删减比添加难：添加是表达欲，删减是判断力。',
            site: '圣埃克苏佩里', time: '12-28 09:12', tags: TAGS,
            pinned: true, selecting: true, selected: true,
          })}
        </div>
      </div>
      <div>
        <div class="date-divider">12 月 28 日 星期一</div>
        <div style="margin-top:10px">
          ${pageCard({
            title: '为什么删减比添加更难',
            snippet: '…会上有人提议再加一节，<mark class="hit">删减</mark>不是删除，是把注意力还给主线；每加一段，读者就多一次分岔…',
            snippetNote: '正文命中 3 处 ↗',
            site: '写作与编辑笔记', time: '12-28 08:40', tags: ['设计', '阅读'], selecting: true,
          })}
        </div>
        <div style="margin-top:10px">
          ${quoteCard({
            quote: '慢下来不是为了少做事，是为了把事做对。',
            note: '在排期里留出「不安排」的半天，比塞满一天更能推进关键决策。',
            site: '产品沉思录', time: '12-27 21:05', tags: ['设计'], selecting: true,
          })}
        </div>
      </div>
    </div>
  </div>
</div>`);

const wall = shell(`<div class="lib">
  ${topbar('wall')}
  <div class="lib-body">
    ${presets(false)}
    ${filters}
    <div class="wall">
      ${pageCard({
        title: '为什么删减比添加更难',
        snippet: '…<mark class="hit">删减</mark>不是删除，是把注意力还给主线…',
        snippetNote: '正文命中 3 处 ↗',
        site: '写作与编辑笔记', time: '12-28 08:40', tags: ['设计', '阅读'],
        hover: true, pinned: true,
      })}
      ${quoteCard({
        quote: '完美不是再没有什么可以加，而是再没有什么可以去掉。',
        note: '删减比添加难：添加是表达欲，删减是判断力。',
        site: '圣埃克苏佩里', time: '12-28 09:12', tags: TAGS,
      })}
      ${quoteCard({
        quote: '工具的价值不在于它能做多少事，而在于它让你少做多少不必要的事。',
        site: 'Notion 团队博客', time: '12-27 18:22', tags: ['设计'],
      })}
      ${quoteCard({
        quote: '慢下来不是为了少做事，是为了把事做对。',
        note: '在排期里留出「不安排」的半天，比塞满一天更能推进关键决策。',
        site: '产品沉思录', time: '12-27 21:05', tags: ['设计'],
      })}
      ${quoteCard({
        quote: '好的检索不是给你更多结果，而是让你更快认出哪一条是真的相关。',
        site: '搜索设计笔记', time: '12-26 10:31', tags: ['阅读'],
      })}
      ${quoteCard({
        quote: '写作是把想清楚的东西排好队。',
        site: '写作与编辑笔记', time: '12-25 15:08', tags: ['写作'],
      })}
      ${quoteCard({
        quote: '排版的第一原则是让读者不必回头。',
        note: '一行太长，眼睛就要多走一趟；多出来的那趟就是读者替你付的成本。',
        site: '字体与版式', time: '12-24 16:40', tags: ['设计', '写作'],
      })}
      ${quoteCard({
        quote: '把书签当收藏夹用，等于把图书馆当储物间。',
        site: '写作与编辑笔记', time: '12-24 09:02', tags: ['阅读'],
      })}
      ${quoteCard({
        quote: '一个功能如果需要三句话才能说清怎么用，那它大概还需要重新设计。',
        site: '产品沉思录', time: '12-23 20:15', tags: ['设计'],
      })}
      ${quoteCard({
        quote: '检索的意义是让人敢把东西放下，因为知道随时找得回来。',
        note: '所以搜索的速度和准确度，直接决定了你敢不敢不整理。',
        site: '搜索设计笔记', time: '12-23 11:26', tags: ['阅读', '设计'],
      })}
    </div>
  </div>
</div>`);

mkdirSync(outDir, { recursive: true });
const work = mkdtempSync(join(tmpdir(), 'marklet-shots-'));
for (const [name, html] of [['library', workbench], ['card-wall', wall]]) {
  const file = join(work, `${name}.html`);
  writeFileSync(file, html, 'utf8');
  execFileSync(chrome, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars',
    '--force-device-scale-factor=2',
    `--window-size=${WIDTH},${HEIGHT}`,
    `--screenshot=${join(outDir, `${name}.png`)}`,
    `file://${file}`,
  ], { stdio: 'inherit' });
  console.log(`wrote docs/images/${name}.png`);
}
