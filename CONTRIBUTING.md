# Contributing to Marklet

Thanks for taking a look. Marklet is small on purpose — a browser extension that keeps your clips local — and the fastest way to keep it that way is a short, predictable contribution workflow.

## Before you write code

- **Bug?** Open an issue with the bug template. Include browser and version, the extension version from `chrome://extensions`, the exact steps, and what you expected instead.
- **Feature or behaviour change?** Open an issue first and say which problem it solves. Marklet's feature list is deliberately short, and "would be nice" is not enough — explain what you cannot do today.
- **Security issue?** Do **not** open a public issue. Follow [SECURITY.md](SECURITY.md).
- **Usage question?** Ask in Discussions rather than filing an issue.

Small fixes (typos, broken links, a one-line logic bug) can skip the issue; just open the pull request.

## Set up

Requirements: Node.js 20+, npm, and Chrome or Edge 116+.

```bash
git clone https://github.com/tianjinhan/marklet.git
cd marklet
npm install
npm run verify        # typecheck + test + build; must be green before you change anything
```

Load `dist/` as an unpacked extension (`chrome://extensions` → Developer mode → Load unpacked). After editing source, `npm run build` and reload the extension card. After editing `static/manifest.json` or `_locales`, reload the extension; after editing content-script code, reload the page too.

## Code conventions

Read the "Under the hood" section of the [README](README.md) first — it explains the constraints that make the rest of the code make sense.

- **TypeScript, strict.** No `any` in new code unless you are wrapping a browser API that has no types; put the reason in a comment.
- **Content scripts never touch IndexedDB.** All data access goes through the background worker (`src/background.ts`). This is what keeps a single writer and keeps tabs consistent.
- **Do not mutate the page's DOM to draw highlights.** Use the CSS Custom Highlight API path in `src/content/index.ts`; wrapper `<mark>` elements break anchor offsets on the next visit.
- **Every user-facing string goes through `src/lib/i18n.ts`** and must be added in *both* locales (`en` and `zh_CN`). A missing Chinese string renders as an English fallback, which is a bug.
- **No new runtime dependencies without discussing it in an issue first.** The extension ships three (`dexie`, `react`, `react-dom`), and every one of them is attack surface inside a page.
- **No network calls except WebDAV sync.** No analytics, no remote config, no fonts or telemetry endpoints.
- **Tests are pure logic.** Put new logic in `src/lib/` so it can be tested without a browser; a fix that cannot be tested usually means the logic is in the wrong layer.

Keep formatting consistent with the file you are editing (2 spaces, single quotes, semicolons). There is no Prettier run in CI — matching the neighbours beats reformatting them.

## Writing

Documentation and commit messages describe the software, not the discussion behind it.

- **Present tense, about what the code does.** "The anchor stores the quote plus its context", not "we changed the anchor so that it now stores…".
- **Put the reason in the change, not in a name.** A commit message says what was wrong ("a second trigger raced the first"), not who reported it.
- **No first person in repository files.** A README, changelog or roadmap states facts a stranger can verify; "I", "we", "my" belong in conversation.
- **Release notes and review comments are about the code.** They say what changed and what to change; they do not thank anyone or summarise a discussion.

## Commits and branches

Conventional Commits, scoped to the area you touched:

```
feat(sync): queue collection conflicts
fix(anchor): keep hash routes when building text fragments
docs(readme): explain why there is no password reset
chore(release): v1.0.0
```

Common scopes: `capture`, `content`, `library`, `popup`, `sync`, `search`, `anchor`, `cite`, `db`, `i18n`, `ui`, `build`, `docs`.

Branch from `main`, name the branch `type/short-slug` (`fix/omnibox-pinyin`, `feat/pdf-annotation`). Do not commit to `main`: it is protected, and pushes are rejected.

## Pull requests

A pull request should do one thing. If it grows past roughly 400 changed lines or touches more than three unrelated areas, split it.

Before you open it:

```bash
npm run verify
```

Then fill in the template: what changed, `Closes #123`, and how you verified it. "Ran `npm test`" is fine for pure logic; UI changes need a screenshot or a short screen recording, because reviewers cannot run your browser profile.

Review expectations:

- CI must be green and one maintainer must approve. Approval is dismissed automatically when you push again.
- Reviewers comment on correctness, data safety and long-term cost — not on taste. If you disagree with a suggestion, say why in the thread instead of pushing past it.
- The author merges their own pull request after approval, using **Squash and merge**, then deletes the branch. That keeps `main` linear and one commit per change.

### Pull requests from forks

Pull requests from outside forks are welcome, with two rules of their own:

- The first CI run on a fork pull request waits for a maintainer to approve it (GitHub marks it `action_required`). Approve the run, then read the diff.
- A fork pull request that touches `.github/workflows/`, `package.json` scripts or `scripts/` is read line by line by a maintainer before approval. Those files execute code inside CI, so they do not ride in on a docs-sized review.

## Releases

Maintainers only. The flow is:

1. Bump the version in `static/manifest.json`, `package.json`, `package-lock.json` (two places) and the version badge in both READMEs.
2. Rename the `CHANGELOG.md` heading from `Unreleased` to `## X.Y.Z — YYYY-MM-DD`.
3. `npm run verify`, then commit `chore(release): X.Y.Z` and merge it through a pull request like any other change.
4. `git tag -a vX.Y.Z -m "Marklet vX.Y.Z" && git push origin vX.Y.Z`.
5. Build and pack: `npm run build`, then `cd dist && zip -rX ../marklet-vX.Y.Z.zip . -x ".*" -x "__MACOSX/*"`.
6. `gh release create vX.Y.Z marklet-vX.Y.Z.zip --title "vX.Y.Z" --notes "..."` with the install steps, the changes and a compare link. Check the uploaded size against the file on disk.

There is no release workflow: the zip is packed on the maintainer's machine, and whoever packs it checks that it holds the manifest, the bundles, `_locales` and the icons before publishing.

## Preview screenshots

The README pictures are rendered from the extension's own stylesheet, not drawn by hand. Four files: two views in each language.

```bash
node scripts/screenshots.mjs               # docs/images/{library,card-wall,library-en,card-wall-en}.png
CHROME_PATH=/path/to/chrome node scripts/screenshots.mjs
```

The script needs a local Chrome; it loads `static/style.css`, writes the sample markup to a temp file and screenshots it at 1280×800 with a 2× scale factor. `COPY` at the top of the file holds the interface strings for both languages, so a wording change in `src/lib/i18n.ts` belongs there too. If you change a card, the toolbar or the filter row in `style.css`, re-run it so the pictures do not drift from the interface. Sample cards are illustrative — no real library is read.

## Maintainer checklist (when someone new joins)

- Add them as a collaborator with **Write**, never **Admin**.
- Ask them to enable 2FA on their GitHub account.
- Agree on who owns the hot files (`src/lib/sync.ts`, `src/lib/i18n.ts`, `src/library/main.tsx`) before the first shared week, and add them to `.github/CODEOWNERS` if that person is not already listed.
- Point them at the two rules that prevent most conflicts: one owner per hot file at a time, and every change arrives as a pull request.

## License

By contributing you agree your work is released under the [MIT License](LICENSE).
