// Draws the install figure that sits under "Installation" in both READMEs.
// Three steps on a hand-drawn card row, with the icons from
// static/icons/koboyo/. Text lives in COPY below so the two languages stay in
// one place. Needs a local Chrome, same as screenshots.mjs.
//
//   node scripts/install-figure.mjs
//   CHROME_PATH=/path/to/chrome node scripts/install-figure.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const iconDir = join(root, 'static/icons/koboyo');
const outDir = join(root, 'docs/images');
const chrome = process.env.CHROME_PATH
  ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const WIDTH = 1280;
const HEIGHT = 344;

const icon = (name) => {
  const svg = readFileSync(join(iconDir, `${name}.svg`), 'utf8');
  return svg
    .replace(/<\?xml[^>]*>/, '')
    .replace('<svg', '<svg preserveAspectRatio="xMidYMid meet"');
};

// The three steps mirror the README list; keep them in step if that changes.
const COPY = {
  en: {
    lang: 'en',
    face: '"Bradley Hand", "Chalkboard SE", "Marker Felt", system-ui, sans-serif',
    h1Size: '25px',
    h1Weight: '600',
    colsTop: '94px',
    h1: 'Installing Marklet',
    sub: 'Not on the store — loading it unpacked takes about a minute.',
    steps: [
      ['01', 'download', 'Unzip the release', 'Put the folder somewhere permanent. That folder is the extension.'],
      ['02', 'settings', 'Open the extensions page', 'chrome://extensions, then switch Developer mode on.'],
      ['03', 'pointer', 'Load unpacked', 'Pick the unzipped folder. Pin the icon to the toolbar.'],
    ],
    hint: 'Chrome or Edge 116 or newer. A welcome page opens once, with three sample cards.',
  },
  zh: {
    lang: 'zh-CN',
    face: '"PingFang SC", "Hiragino Sans GB", system-ui, sans-serif',
    h1Size: '22px',
    h1Weight: '500',
    colsTop: '100px',
    h1: '装上 Marklet',
    sub: '还没有上架，加载已解压的扩展大概一分钟。',
    steps: [
      ['01', 'download', '解压下载的包', '放到一个不会删的位置。那个文件夹就是扩展本体。'],
      ['02', 'settings', '打开扩展页', 'chrome://extensions，把右上角的开发者模式打开。'],
      ['03', 'pointer', '加载已解压的扩展程序', '选中刚才那个文件夹，再把图标固定到工具栏。'],
    ],
    hint: 'Chrome 或 Edge 116 以上。装好后会自动打开一次欢迎页，里面有三张示例卡。',
  },
};

const page = (c) => `<!doctype html><meta charset="utf-8">
<style>
  html,body{margin:0;background:#FDFBF6;width:${WIDTH}px;height:${HEIGHT}px}
  .paper{position:relative;width:${WIDTH}px;height:${HEIGHT}px;color:#201C17;
    font-family:${c.face}}
  h1{position:absolute;left:56px;top:24px;margin:0;font-size:${c.h1Size};font-weight:${c.h1Weight};z-index:2}
  .sub{position:absolute;left:57px;top:66px;font-size:14.5px;color:#8a8073;z-index:2}
  .u{position:absolute;inset:0;z-index:1;pointer-events:none}
  .cols{position:absolute;left:56px;top:${c.colsTop};display:flex;gap:24px}
  .card{position:relative;width:368px;height:178px}
  .card .num{position:absolute;left:1px;top:-5px;font-size:14.5px;color:#C98A2B}
  .ic{position:absolute;left:30px;top:20px;height:52px;width:52px;display:flex;align-items:center;justify-content:center}
  .ic svg{height:52px;width:auto;max-width:52px}
  .t{position:absolute;left:30px;right:14px;top:86px;font-size:16.5px;line-height:1.3}
  .d{position:absolute;left:30px;right:12px;top:116px;font-size:13px;line-height:1.5;color:#7d7466}
  .frame{position:absolute;inset:0;overflow:visible}
  .hint{position:absolute;left:56px;bottom:22px;font-size:12.5px;color:#9a9083}
</style>
<div class="paper">
  <h1>${c.h1}</h1>
  <div class="sub">${c.sub}</div>
  <div class="cols">
    ${c.steps.map(([n, ic, t, d]) => `<div class="card">
      <svg class="frame" viewBox="0 0 368 178" preserveAspectRatio="none" fill="none"
           stroke="#DFD4BF" stroke-width="1.6" stroke-linecap="round">
        <path d="M16 11 C96 7 208 8 350 11 C356 11 358 15 358 22 C360 76 359 124 357 166
                 C357 174 353 176 345 176 C230 179 108 178 20 176 C12 176 9 172 9 164
                 C7 108 8 50 10 19 C11 12 11 11 16 11 Z"/>
      </svg>
      <div class="num">${n}</div>
      <div class="ic">${icon(ic)}</div>
      <div class="t">${t}</div>
      <div class="d">${d}</div>
    </div>`).join('')}
  </div>
  <div class="hint">${c.hint}</div>
  <svg class="u"></svg>
  <script>
    // A highlighter swipe under the title, measured from the real text width so
    // it fits either language without hand-tuned coordinates.
    const h = document.querySelector('h1');
    const r = h.getBoundingClientRect();
    const x1 = r.left - 3, x2 = r.left + r.width + 5, y = r.bottom - 7;
    const k = (x2 - x1);
    document.querySelector('.u').outerHTML =
      '<svg class="u" viewBox="0 0 ${WIDTH} ${HEIGHT}"><path d="M' + x1 + ' ' + y +
      ' C' + (x1 + k * 0.3) + ' ' + (y - 5) + ' ' + (x1 + k * 0.7) + ' ' + (y + 4) + ' ' + x2 + ' ' + (y - 2) +
      '" fill="none" stroke="#F5B942" stroke-width="8" stroke-linecap="round" opacity="0.5"/></svg>';
  </script>
  <svg class="frame" viewBox="0 0 ${WIDTH} ${HEIGHT}" fill="none" stroke="#201C17" stroke-linecap="round">
  </svg>
</div>`;

mkdirSync(outDir, { recursive: true });
const work = mkdtempSync(join(tmpdir(), 'marklet-install-'));

for (const [key, file] of [['en', 'install-en.png'], ['zh', 'install-zh.png']]) {
  const html = join(work, `${key}.html`);
  writeFileSync(html, page(COPY[key]));
  execFileSync(chrome, [
    '--headless',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=2',
    `--window-size=${WIDTH},${HEIGHT}`,
    `--screenshot=${join(outDir, file)}`,
    pathToFileURL(html).href,
  ], { stdio: 'ignore' });
  console.log(`${file}  ${WIDTH}×${HEIGHT} @2x`);
}
