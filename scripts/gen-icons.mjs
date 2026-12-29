// Renders the four extension icons from the SVGs in scripts/icons/.
// Three drawings rather than one scaled down, because a drawn face survives
// 128 px and turns to mush at 16: the full one covers 48 and 128, the small one
// 32, the micro one 16. Needs a local Chrome, same as screenshots.mjs.
//
//   node scripts/gen-icons.mjs
//   CHROME_PATH=/path/to/chrome node scripts/gen-icons.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = join(root, 'scripts/icons');
const outDir = join(root, 'static/icons');
const chrome = process.env.CHROME_PATH
  ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const PLAN = [
  ['marklet-micro', 16],
  ['marklet-small', 32],
  ['marklet-small', 48],
  ['marklet', 128],
];

mkdirSync(outDir, { recursive: true });
const work = mkdtempSync(join(tmpdir(), 'marklet-icons-'));

for (const [drawing, size] of PLAN) {
  // One page per size: the SVG at exactly the target size, no margin, no
  // scrollbars, transparent where the rounded square does not cover.
  const page = join(work, `${drawing}-${size}.html`);
  writeFileSync(
    page,
    `<!doctype html><meta charset="utf-8"><style>
      html,body{margin:0;padding:0;overflow:hidden;background:transparent}
      img{display:block;width:${size}px;height:${size}px}
    </style><img src="${pathToFileURL(join(srcDir, `${drawing}.svg`)).href}">`,
  );

  const out = join(outDir, `icon${size}.png`);
  execFileSync(chrome, [
    '--headless',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--default-background-color=00000000',
    `--window-size=${size},${size}`,
    `--screenshot=${out}`,
    pathToFileURL(page).href,
  ], { stdio: 'ignore' });

  console.log(`icon${size}.png  <- ${drawing}.svg`);
}
