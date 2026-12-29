# Contributing

Marklet is a small extension on purpose. The workflow here is short so it stays that way.

## Before you write code

- **A bug?** Open an issue with the bug template: browser and version, the extension version from `chrome://extensions`, the exact steps, and what you expected instead.
- **A feature or a behaviour change?** Open an issue first and say which problem it solves. The feature list is deliberately short, so "would be nice" is not enough; describe what you cannot do today.
- **A security problem?** Do not open a public issue. Follow [SECURITY.md](SECURITY.md).
- **A usage question?** Ask in Discussions.

Typos, broken links and one-line logic fixes can skip the issue. Open the pull request.

## Set up

Node.js 20+, npm, and Chrome or Edge 116+.

```bash
git clone https://github.com/tianjinhan/marklet.git
cd marklet
npm install
npm run verify        # typecheck + test + build; green before you change anything
```

Load `dist/` as an unpacked extension (`chrome://extensions` → Developer mode → Load unpacked). After a source change, run `npm run build` and reload the extension card. After editing `static/manifest.json` or `_locales`, reload the extension; after editing content-script code, reload the page too.

## What the code expects

The Development section of the [README](README.md#development) explains the two decisions the rest of the code follows: one writer, and highlights that do not touch the DOM.

- **TypeScript, strict.** `any` only when wrapping a browser API that has no types, with the reason in a comment.
- **Content scripts never touch IndexedDB.** All reads and writes go through the background worker in `src/background.ts`.
- **Highlights do not modify the page.** Use the CSS Custom Highlight API path in `src/content/index.ts`; a wrapper `<mark>` breaks anchor offsets on the next visit.
- **Every user-facing string goes through `src/lib/i18n.ts`**, in both `en` and `zh_CN`. A missing Chinese string falls back to English, which is a bug.
- **Ask before adding a runtime dependency.** The extension ships three (`dexie`, `react`, `react-dom`), and each one is attack surface inside a page.
- **No network calls except WebDAV sync.** No analytics, no remote config, no font or telemetry endpoint.
- **New logic goes in `src/lib/`** so it can be tested without a browser. A fix that cannot be tested usually sits in the wrong layer.
- **Match the file you are editing** (2 spaces, single quotes, semicolons). CI does not run Prettier, so matching the neighbours beats reformatting them.

## Commits and branches

Conventional Commits, scoped to the area you touched:

```
feat(sync): queue collection conflicts
fix(anchor): keep hash routes when building text fragments
docs(readme): explain why there is no password reset
chore(release): v1.0.0
```

Scopes in use: `capture`, `content`, `library`, `popup`, `sync`, `search`, `anchor`, `cite`, `db`, `i18n`, `ui`, `build`, `docs`.

Branch from `main` as `type/short-slug` (`fix/omnibox-pinyin`, `feat/pdf-annotation`). `main` is protected and rejects pushes.

Write the message about the code: what was wrong ("a second trigger raced the first"), not who reported it or what the discussion concluded.

## Pull requests

One pull request, one thing. Past roughly 400 changed lines, or three unrelated areas, split it.

```bash
npm run verify
```

Then fill in the template: what changed, `Closes #123`, and how you checked it. `npm test` is enough for pure logic. A UI change needs a screenshot or a short recording, because a reviewer cannot load your browser profile.

- CI has to be green, and one maintainer has to approve. Pushing again dismisses the approval.
- Reviews are about correctness, data safety and long-term cost. Disagree in the thread rather than pushing past a comment.
- The author merges their own pull request once approved, with rebase, then deletes the branch. `main` stays linear, one commit per change.

### Pull requests from a fork

- The first CI run on a fork waits for a maintainer to approve it (GitHub shows `action_required`). Approve the run, then read the diff.
- A fork pull request that touches `.github/workflows/`, the `package.json` scripts or `scripts/` is read line by line first. Those files execute code inside CI.

## Releases

Maintainers only.

1. Bump the version in `static/manifest.json`, `package.json`, `package-lock.json` (two places) and the version badge in both READMEs.
2. Rename the `CHANGELOG.md` heading from `Unreleased` to `## X.Y.Z — YYYY-MM-DD`.
3. `npm run verify`, then commit `chore(release): X.Y.Z` and merge it through a pull request.
4. `git tag -a vX.Y.Z -m "Marklet vX.Y.Z" && git push origin vX.Y.Z`.
5. `npm run build`, then `cd dist && zip -rX ../marklet-vX.Y.Z.zip . -x ".*" -x "__MACOSX/*"`.
6. `gh release create vX.Y.Z marklet-vX.Y.Z.zip --title "vX.Y.Z" --notes "..."` with the install steps, the changes and a compare link. Check the upload size against the file on disk.

There is no release workflow. The zip is packed on the maintainer's machine, and whoever packs it checks that it holds the manifest, the bundles, `_locales` and the icons.

## Preview screenshots

The README pictures come from the extension's own stylesheet, not from hand.

```bash
node scripts/screenshots.mjs               # docs/images/{library,card-wall,library-en,card-wall-en}.png
CHROME_PATH=/path/to/chrome node scripts/screenshots.mjs
```

The script needs a local Chrome. It loads `static/style.css`, writes the sample markup to a temp file and screenshots it at 1280×800 with a 2× scale factor. `COPY` at the top of the file holds the interface strings for both languages, so a wording change in `src/lib/i18n.ts` belongs there too. After a change to a card, the toolbar or the filter row, re-run it so the pictures do not drift from the interface. The sample cards are illustrative; no real library is read.

`scripts/install-figure.mjs` draws `docs/images/install-en.png` and `install-zh.png` the same way — three cards, one per installation step, with the numbers, the marks and the wording kept in `COPY` at the top.

## When someone new joins

- Add them as a collaborator with **Write**, never **Admin**.
- Ask them to turn on 2FA.
- Agree on who owns the hot files (`src/lib/sync.ts`, `src/lib/i18n.ts`, `src/library/main.tsx`) before the first shared week, and add them to `.github/CODEOWNERS` if they are not listed.
- Two rules prevent most conflicts: one owner per hot file at a time, and every change arrives as a pull request.

## License

By contributing you agree your work is released under the [MIT License](LICENSE).
