# Pro-time verification record

This record covers the portfolio changes prepared on `pro-time` on 28 November 2026. It distinguishes completed local checks from configured browser coverage and publication steps. The branch has not been released by the changes described here.

## Completed local checks

| Check | Result |
| --- | --- |
| `npm run test:venn` | **7 passed, 0 failed.** Existing interaction-logic checks cover one-time Venn entrance, reduced motion, restored history and keeping settled content visible. |
| `python3 scripts/check-profile-layout.py` | **Passed.** Nine profile project site/code links, explicit anchors, local assets, 19 self-contained SVG components and five navigation destinations were checked. The script now checks the opening proposition and preview limitations without requiring obsolete marketing sentences. |
| JavaScript syntax | All browser spec files and `playwright.config.js` passed `node --check`. |
| Workflow syntax | Both workflow YAML files parsed; the manual release workflow's embedded JavaScript parsed as an async function. No release API calls were executed. |
| Python syntax | The preview server and profile checker parsed successfully. |
| Lockfile | The exact development dependency entries in `package-lock.json` match `package.json`. |
| Browser discovery | `TEST_BASE_URL=http://127.0.0.1:4173 npx playwright test --list` discovered **340 cases** across the configured projects. Discovery is not a passing browser run; some matrix entries are intentionally skipped when coverage is handled by one representative project per engine. |
| Whitespace | `git diff --check` passed after the test edits. |

## Local browser-run limitation

The normal Playwright browser download returned HTTP 403 from its CDN in this workspace. An npm-distributed Chromium 158 binary was installed outside the repository and launched successfully for a local attempt. This optional executable override is not used by CI, which installs the browser revision associated with the locked Playwright version.

The managed preview was available to the browser review surface, but `exec_command`'s browser process could not reach either `http://127.0.0.1:4173/` or the reported relay at `http://127.0.0.1:3000/`. The test process returned `ERR_CONNECTION_REFUSED` before reaching an application assertion. The focused seven-case desktop quality run stopped after three navigation failures, leaving four unrun. These are environment failures, not evidence that the application passed or failed its intended checks. No second preview server was started.

Hosted browser results must be added using the exact pushed commit and its Actions run. The available local evidence does **not** establish WCAG conformance, measured performance, or passing Chromium, Firefox and WebKit results.

## Reproducible browser coverage

```sh
npm ci
npx playwright install --with-deps chromium firefox webkit
npm test
```

For an already running, reachable preview, supply its address. Playwright then reuses that server instead of starting another listener:

```sh
TEST_BASE_URL=http://127.0.0.1:4173 npm test
```

`BASE_URL` is also accepted. A path prefix is preserved. Without an external URL, Playwright starts the repository's Python standard-library server on `PORT` (default `4173`). `npm run dev -- --host 127.0.0.1 --port 4173 --strictPort` uses the same server and fails if the port is occupied.

The configured projects retain four mobile Chromium/WebKit viewports and add desktop Chromium, Firefox and WebKit at 1440 × 1000. Existing representative-engine checks exercise further widths, enlarged text, native disclosure controls, Venn text containment and overlap, motion preferences, font delays, certificate containment, keyboard focus, clipboard behaviour and navigation.

The new quality checks cover:

- Always-visible selected projects, clear identity, structured headings, four readable credentials and a visible email address.
- All three local case-study journeys, responsive screenshot loading, page metadata, return navigation and script errors.
- Keyboard activation of Copy email, announced success, and a useful fallback when clipboard permission is denied.
- Automated axe checks of the homepage in light and dark themes, expanded panels, an open mobile menu, the certificate dialog and each case-study page.
- Essential project, credential and contact access with JavaScript disabled.

Stale tests for autoplay, hidden entrance content, an arbitrary vertical start coordinate, the old sidebar position and the old prose were changed to match the intended interface. Geometric containment, positive spacing, text visibility, focus and overflow assertions remain. The carousel is explicitly checked to stay still after waiting and to move only after a request.

## CI and release gates

`Responsive device checks` runs on pushes and pull requests involving `main`, `portfolio-redesign` and `pro-time`, and on manual dispatch. It uses `npm ci`, runs the Node interaction checks, then checks Chromium, Firefox and WebKit in separate jobs. Reports and failure evidence are retained as workflow artifacts for 14 days.

`Release tested main to Pages` is a separate, manual workflow. Its required `main_commit` input is the full 40-character SHA of the current `main` head. It:

1. Refuses execution from a feature branch or for a different main revision.
2. Requires the latest `responsive.yml` push run for that exact SHA to have completed successfully.
3. Checks that Pages already uses the root of `portfolio-redesign`.
4. Requires a fast-forward relationship and rechecks both branch heads before changing the publishing reference.
5. Updates the publishing branch without force, confirms its SHA, then explicitly requests the Pages build.

The workflow has not been dispatched as part of this work. A successful build request is not publication verification: after an authorized release, confirm that the subsequent Pages build/deployment records the approved SHA and review the live site before calling it published. A push to `pro-time` invokes checks only.
