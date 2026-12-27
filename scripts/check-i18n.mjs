import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { transform } from 'esbuild';

export function missingKeys(left, right) {
  return Object.keys(left).filter((key) => !Object.hasOwn(right, key)).sort();
}

export async function checkLocales() {
  const loadJson = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
  const en = await loadJson('../static/_locales/en/messages.json');
  const zh = await loadJson('../static/_locales/zh_CN/messages.json');
  const source = await readFile(new URL('../src/lib/i18n.ts', import.meta.url), 'utf8');
  const { code: javascript } = await transform(source, { loader: 'ts', format: 'esm' });
  const { dict } = await import(`data:text/javascript;base64,${Buffer.from(javascript).toString('base64')}`);
  const pairs = [['extension', en, zh], ['in-app', dict('en'), dict('zh')]];
  const errors = [];
  for (const [label, english, chinese] of pairs) {
    for (const [locale, missing] of [['en', missingKeys(chinese, english)], ['zh_CN', missingKeys(english, chinese)]]) {
      if (missing.length) errors.push(`${label} ${locale} missing: ${missing.join(', ')}`);
    }
  }
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const errors = await checkLocales();
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
  } else console.log('Locale keys match.');
}
