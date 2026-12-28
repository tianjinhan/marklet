// Renders the README previews with the extension's own stylesheet, so the
// pictures show the real layout instead of a redrawn mock. Two languages, two
// views, four files. Needs a local Chrome.
//
//   node scripts/screenshots.mjs
//   CHROME_PATH=/path/to/chrome node scripts/screenshots.mjs
//
// Sample content is illustrative; nothing here reads the user's library.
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
const HEIGHT = 800;

// Interface strings mirror src/lib/i18n.ts; the sample cards are made up.
const COPY = {
  zh: {
    htmlLang: 'zh-CN',
    search: 'tag:设计 删减',
    tabs: ['工作台', '卡片墙', '回收站', '设置'],
    presets: ['全部', '无批注', '最近 7 天', '重复项 · 1'],
    selectToggle: '取消',
    selectMode: '选择',
    duplicateCards: '重复卡片',
    selected: '2 张已选',
    selectAll: '全选',
    exportMd: '导出 Markdown',
    exportJson: '导出 JSON',
    tagPlaceholder: '加标签，回车确认',
    tagApply: '加标签',
    moveTo: '加入集…',
    pin: '置顶',
    bulkDelete: '删除所选',
    filters: ['全部集合', '全部标签', '全部来源'],
    cardsCount: '18 张卡片',
    stats: [['18', '卡片'], ['11', '有批注'], ['61%', '批注率'], ['3', '今日新增'], ['1', '重复组']],
    pinnedGroup: '置顶',
    dateHeading: '12 月 28 日 星期一',
    dateHeading2: '12 月 27 日 星期日',
    pinned: '已置顶',
    pageBadge: '整页剪藏',
    showContent: '展开正文',
    actions: { edit: '编辑', copy: '复制为 Markdown', pin: '置顶', moveTo: '归入集合…', delete: '删除' },
    collections: ['设计观察', '写作素材'],
    cards: {
      pinned: {
        quote: '完美不是再没有什么可以加，而是再没有什么可以去掉。',
        note: '删减比添加难：添加是表达欲，删减是判断力。',
        site: '圣埃克苏佩里', time: '12-28 09:12', tags: ['设计', '写作'],
      },
      page: {
        title: '为什么删减比添加更难',
        before: '会上有人提议再加一节，',
        hit: '删减',
        after: '不是删除，是把注意力还给主线；每加一段，读者就多一次分岔',
        snippetNote: '正文命中 3 处 ↗',
        site: '写作与编辑笔记', time: '12-28 08:40', tags: ['设计', '阅读'],
      },
      slow: {
        quote: '慢下来不是为了少做事，是为了把事做对。',
        note: '在排期里留出「不安排」的半天，比塞满一天更能推进关键决策。',
        site: '产品沉思录', time: '12-27 21:05', tags: ['设计'],
      },
      wall: [
        { quote: '工具的价值不在于它能做多少事，而在于它让你少做多少不必要的事。', site: 'Notion 团队博客', time: '12-27 18:22', tags: ['设计'] },
        { quote: '好的检索不是给你更多结果，而是让你更快认出哪一条是真的相关。', site: '搜索设计笔记', time: '12-26 10:31', tags: ['阅读'] },
        { quote: '写作是把想清楚的东西排好队。', site: '写作与编辑笔记', time: '12-25 15:08', tags: ['写作'] },
        { quote: '排版的第一原则是让读者不必回头。', note: '一行太长，眼睛就要多走一趟；多出来的那趟就是读者替你付的成本。', site: '字体与版式', time: '12-24 16:40', tags: ['设计', '写作'] },
        { quote: '把书签当收藏夹用，等于把图书馆当储物间。', site: '写作与编辑笔记', time: '12-24 09:02', tags: ['阅读'] },
        { quote: '归档不是收藏，是给未来的自己留一条回去的路。', site: '写作与编辑笔记', time: '12-22 19:40', tags: ['阅读'] },
        { quote: '一个好的默认值，胜过十个可配置项。', site: '产品沉思录', time: '12-22 10:12', tags: ['设计'] },
        { quote: '界面里的每个字，都在替用户做一次决定。', site: '字体与版式', time: '12-21 14:05', tags: ['设计', '写作'] },
      ],
    },
  },
  en: {
    htmlLang: 'en',
    search: 'tag:design cutting',
    tabs: ['Workbench', 'Card wall', 'Trash', 'Settings'],
    presets: ['All', 'No note', 'Last 7 days', 'Duplicates · 1'],
    selectToggle: 'Cancel',
    selectMode: 'Select',
    duplicateCards: 'Duplicate cards',
    selected: '2 selected',
    selectAll: 'Select all',
    exportMd: 'Export Markdown',
    exportJson: 'Export JSON',
    tagPlaceholder: 'Add tags, Enter to apply',
    tagApply: 'Add tags',
    moveTo: 'Add to collection…',
    pin: 'Pin',
    bulkDelete: 'Delete selected',
    filters: ['All collections', 'All tags', 'All sources'],
    cardsCount: '18 cards',
    stats: [['18', 'Cards'], ['11', 'With notes'], ['61%', 'Note rate'], ['3', 'Added today'], ['1', 'Duplicate groups']],
    pinnedGroup: 'Pinned',
    dateHeading: 'Monday, 28 December',
    dateHeading2: 'Sunday, 27 December',
    pinned: 'Pinned',
    pageBadge: 'Page clip',
    showContent: 'Show content',
    actions: { edit: 'Edit', copy: 'Copy as Markdown', pin: 'Pin', moveTo: 'Move to…', delete: 'Delete' },
    collections: ['Design notes', 'Writing material'],
    cards: {
      pinned: {
        quote: 'Perfection is achieved not when there is nothing more to add, but when there is nothing left to take away.',
        note: 'Cutting is harder than adding: adding is expression, cutting is judgement.',
        site: 'Antoine de Saint-Exupéry', time: '12-28 09:12', tags: ['Design', 'Writing'],
      },
      page: {
        title: 'Why cutting is harder than adding',
        before: 'someone proposes one more section; ',
        hit: 'cutting',
        after: ' is not deletion, it hands the attention back to the spine, and every added paragraph is one more fork',
        snippetNote: '3 matches in the body ↗',
        site: 'Writing & editing notes', time: '12-28 08:40', tags: ['Design', 'Reading'],
      },
      slow: {
        quote: 'Slow is not doing less. It is doing the right thing.',
        note: 'Leave half a day unbooked; it moves a decision further than a full calendar does.',
        site: 'Product notes', time: '12-27 21:05', tags: ['Design'],
      },
      wall: [
        { quote: 'A tool is worth what it lets you skip, not what it lets you do.', site: 'Notion team blog', time: '12-27 18:22', tags: ['Design'] },
        { quote: 'Good retrieval does not give you more results, it helps you recognise the one that matters.', site: 'Search design notes', time: '12-26 10:31', tags: ['Reading'] },
        { quote: 'Writing is putting the things you have thought through into a queue.', site: 'Writing & editing notes', time: '12-25 15:08', tags: ['Writing'] },
        { quote: 'The first rule of typesetting is that the reader should never have to go back.', note: 'A line that runs too long costs the reader one extra trip, and that trip is a cost they pay for you.', site: 'Type & layout', time: '12-24 16:40', tags: ['Design', 'Writing'] },
        { quote: 'Using bookmarks as a shoebox turns a library into a storeroom.', site: 'Writing & editing notes', time: '12-24 09:02', tags: ['Reading'] },
        { quote: 'Archiving is not collecting, it is leaving your future self a way back.', site: 'Writing & editing notes', time: '12-22 19:40', tags: ['Reading'] },
        { quote: 'One good default beats ten options.', site: 'Product notes', time: '12-22 10:12', tags: ['Design'] },
        { quote: 'Every word in an interface makes a decision on the reader’s behalf.', site: 'Type & layout', time: '12-21 14:05', tags: ['Design', 'Writing'] },
      ],
    },
  },
};

const shell = (body, lang) => `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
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

const topBar = (c, active) => `
<div class="lib-top">
  <div class="lib-logo">Mark<em>let</em></div>
  <div class="lib-search-wrap">
    <input class="input lib-search" value="${active === 1 ? '' : c.search}" aria-label="search">
    ${active === 1 ? '<span class="search-kbd">/</span>' : ''}
  </div>
  <div class="lib-tabs">
    ${c.tabs.map((label, i) => `<button class="lib-tab ${i === active ? 'active' : ''}">${label}</button>`).join('')}
  </div>
</div>`;

const actionRow = (c) => `<div class="card-actions">
  <button class="btn btn-sm">${c.actions.edit}</button>
  <button class="btn btn-sm">${c.actions.copy}</button>
  <button class="btn btn-sm">${c.actions.pin}</button>
  <select class="btn btn-sm"><option>${c.actions.moveTo}</option><option>${c.collections[0]}</option><option>${c.collections[1]}</option></select>
  <button class="btn btn-sm btn-danger">${c.actions.delete}</button>
</div>`;

const tags = (list) => list.map((tag) => `<span class="tag-chip">${tag}</span>`).join('');
const pinnedChip = (c) => `<div class="clip-meta"><span class="tag-chip active">${c.pinned}</span></div>`;

const quoteCard = (c, { quote, note, site, time, tags: tagList, pinned, selecting, selected, hover }) => `
<div class="card${selecting ? ' selecting' : ''}${selected ? ' selected' : ''}${hover ? ' demo-hover' : ''}">
  ${selecting ? `<label class="select-box"><input type="checkbox" ${selected ? 'checked' : ''}></label>` : ''}
  <div class="clip-quote">${quote}</div>
  ${note ? `<div class="clip-note">${note}</div>` : ''}
  <div class="clip-meta"><a href="#">${site}</a><span>${time}</span>${tags(tagList)}</div>
  ${pinned ? pinnedChip(c) : ''}
  ${hover ? actionRow(c) : ''}
</div>`;

const pageCard = (c, { title, before, hit, after, snippetNote, site, time, tags: tagList, pinned, selecting, selected, hover }) => `
<div class="card${selecting ? ' selecting' : ''}${selected ? ' selected' : ''}${hover ? ' demo-hover' : ''}">
  ${selecting ? `<label class="select-box"><input type="checkbox" ${selected ? 'checked' : ''}></label>` : ''}
  <div class="clip-quote"><span class="kind-badge">${c.pageBadge}</span>${title}</div>
  <div class="page-content-wrap">
    <a class="page-snippet" href="#">
      <span>…${before}<mark class="hit">${hit}</mark>${after}…</span>
      <span class="page-snippet-go">${snippetNote}</span>
    </a>
    ${selecting ? '' : `<button class="btn btn-sm">${c.showContent}</button>`}
  </div>
  <div class="clip-meta"><a href="#">${site}</a><span>${time}</span>${tags(tagList)}</div>
  ${pinned ? pinnedChip(c) : ''}
  ${hover ? actionRow(c) : ''}
</div>`;

const presetRow = (c, selecting) => `
<div class="preset-row">
  ${c.presets.map((label, i) => `<button class="preset-chip ${i === 0 ? 'active' : ''}">${label}</button>`).join('')}
  <span class="preset-spacer"></span>
  <button class="btn btn-sm">${selecting ? c.selectToggle : c.selectMode}</button>
  <button class="btn btn-sm">${c.duplicateCards}</button>
</div>`;

const selectionBar = (c) => `
<div class="selection-bar">
  <strong>${c.selected}</strong>
  <button class="btn btn-sm">${c.selectAll}</button>
  <button class="btn btn-sm">${c.exportMd}</button>
  <button class="btn btn-sm">${c.exportJson}</button>
  <input class="input" placeholder="${c.tagPlaceholder}">
  <button class="btn btn-sm">${c.tagApply}</button>
  <select class="btn btn-sm"><option>${c.moveTo}</option><option>${c.collections[0]}</option></select>
  <button class="btn btn-sm">${c.pin}</button>
  <button class="btn btn-sm btn-danger">${c.bulkDelete}</button>
</div>`;

const filterRow = (c) => `
<div class="lib-filters">
  ${c.filters.map((label) => `<select class="input" style="width:auto"><option>${label}</option></select>`).join('')}
  <span class="lib-count">${c.cardsCount}</span>
</div>
<div class="lib-stats">
  ${c.stats.map(([n, label]) => `<span><strong>${n}</strong> ${label}</span>`).join('')}
</div>`;

const workbench = (c) => shell(`<div class="lib">
  ${topBar(c, 0)}
  <div class="lib-body">
    ${presetRow(c, true)}
    ${selectionBar(c)}
    ${filterRow(c)}
    <div class="workbench-list">
      <div>
        <div class="date-divider">${c.pinnedGroup}</div>
        <div style="margin-top:10px">
          ${quoteCard(c, { ...c.cards.pinned, pinned: true, selecting: true, selected: true })}
        </div>
      </div>
      <div>
        <div class="date-divider">${c.dateHeading}</div>
        <div style="margin-top:10px">
          ${pageCard(c, { ...c.cards.page, selecting: true, selected: true })}
        </div>
      </div>
    </div>
  </div>
</div>`, c.htmlLang);

const wall = (c) => shell(`<div class="lib">
  ${topBar(c, 1)}
  <div class="lib-body">
    ${presetRow(c, false)}
    ${filterRow(c)}
    <div class="wall">
      ${pageCard(c, { ...c.cards.page, pinned: true, hover: true })}
      ${quoteCard(c, c.cards.pinned)}
      ${c.cards.wall.map((card) => quoteCard(c, card)).join('')}
    </div>
  </div>
</div>`, c.htmlLang);

mkdirSync(outDir, { recursive: true });
const work = mkdtempSync(join(tmpdir(), 'marklet-shots-'));
const outputs = [
  ['library', 'zh', workbench],
  ['card-wall', 'zh', wall],
  ['library-en', 'en', workbench],
  ['card-wall-en', 'en', wall],
];
for (const [name, lang, build] of outputs) {
  const file = join(work, `${name}.html`);
  writeFileSync(file, build(COPY[lang]), 'utf8');
  execFileSync(chrome, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars',
    '--force-device-scale-factor=2',
    `--window-size=${WIDTH},${HEIGHT}`,
    `--screenshot=${join(outDir, `${name}.png`)}`,
    `file://${file}`,
  ], { stdio: 'ignore' });
  console.log(`wrote docs/images/${name}.png`);
}
