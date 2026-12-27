# Contributors

Marklet is made by two people, not a company. This file is the canonical list: it does not depend on GitHub's contributor graph, which lags behind the actual history.

## Maintainers

| Account | Role | Covers |
| --- | --- | --- |
| [@tianjinhan](https://github.com/tianjinhan) | Owner, release manager | Capture, anchors, search, sync, snapshots, packaging and releases |
| [@carrot2333](https://github.com/carrot2333) | Maintainer | Documentation and store listing, keeping the English and Chinese READMEs in agreement, WebDAV compatibility testing, pull request review |

Both accounts have write access. `main` is protected for both of us: every change, including our own, lands as a pull request with green CI and one approval from the other.

## Everyone else

Every merged pull request gets its author credited in the release notes it ships in. If you reported a bug that we could reproduce from your steps, you are named there too.

## Becoming a maintainer

There is no ceremony. It usually happens when someone has either:

- landed changes across at least one release cycle, or
- taken ownership of a specific area (for example sync, or the store listing) and kept it current.

At that point the account is added to this file and to [`.github/CODEOWNERS`](.github/CODEOWNERS), and the review rule stays the same: no self-approval, one approval from the other maintainer.
