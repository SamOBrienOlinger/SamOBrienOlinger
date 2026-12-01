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
| Browser discovery | After the separate desktop theme-preference coverage was added, `TEST_BASE_URL=http://127.0.0.1:4173 npx playwright test --list` discovered **343 cases** across the configured projects. Discovery is not a passing browser run; some matrix entries are intentionally skipped when coverage is handled by one representative project per engine. |
| Whitespace | `git diff --check` passed after the test edits. |

## Local browser-run limitation

The normal Playwright browser download returned HTTP 403 from its CDN in this workspace. An npm-distributed Chromium 158 binary was installed outside the repository and launched successfully for a local attempt. This optional executable override is not used by CI, which installs the browser revision associated with the locked Playwright version.

The managed preview was available to the browser review surface, but `exec_command`'s browser process could not reach either `http://127.0.0.1:4173/` or the reported relay at `http://127.0.0.1:3000/`. The test process returned `ERR_CONNECTION_REFUSED` before reaching an application assertion. The focused seven-case desktop quality run stopped after three navigation failures, leaving four unrun. These are environment failures, not evidence that the application passed or failed its intended checks. No second preview server was started.

The available local evidence does **not** establish WCAG conformance, measured performance, or passing Chromium, Firefox and WebKit results. The first hosted run and the subsequent fixes are recorded below; consult the [branch's Actions runs](https://github.com/SamOBrienOlinger/SamOBrienOlinger/actions/workflows/responsive.yml?query=branch%3Apro-time) for the status of later revisions.

## First hosted run and follow-up

The first complete hosted run was [Responsive device checks, run 46182506635](https://github.com/SamOBrienOlinger/SamOBrienOlinger/actions/runs/46182506635), against commit [`e4bfa61ab21fcda7c66b3e6a57741212d119e84b`](https://github.com/SamOBrienOlinger/SamOBrienOlinger/commit/e4bfa61ab21fcda7c66b3e6a57741212d119e84b). All three jobs installed the pinned browser versions successfully. The separate interaction-logic job passed all seven Node tests.

| Browser job | Passed | Failed | Intentionally skipped |
| --- | ---: | ---: | ---: |
| Chromium, two mobile profiles and desktop | 78 | 15 | 57 |
| Firefox, desktop and representative layout checks | 32 | 7 | 1 |
| WebKit, two mobile profiles and desktop | 77 | 15 | 58 |
| **Total browser cases** | **187** | **37** | **116** |

The skipped entries avoid repeating representative-engine width, text-size and certificate matrices in every viewport profile; the native CDP touch-gesture check runs only in its Chromium mobile profile. The run failed overall. Its passing cases do not make the full revision release-ready.

The failures led to the following changes prepared for a fresh hosted run:

- **Application fixes:** All same-page section links now move keyboard focus to their destination, including the hero CTA. The expanded People panel's LinkedIn link was white on a pale teal background in dark mode, producing an axe contrast result of **1.59:1**; it now uses the panel's readable text styling. The visible email link now has a 44-pixel minimum target height and explicit width containment.
- **Updated test assumptions:** Catalogue assertions use its descriptive accessible name and distinguish live and source links. The stalled-font test keeps requests blocked until the actual fallback settles, then retains its no-shift assertion. Contact geometry checks retain the size and containment requirements and now report the failing dimensions directly.
- **Firefox test compatibility:** The missing-clipboard test explicitly supplies a null clipboard object because Firefox constructs a usable object by default. No-JavaScript layout tests poll synchronous font status instead of waiting on an in-page promise that did not settle with scripting disabled. Their geometric and visibility assertions remain.
- **Certificate execution event:** One Firefox certificate test initially reported `Page crashed` while evaluating its control count. Counting visible, enabled controls through a normal Playwright locator allowed the test to pass, with all existing Tab, Shift+Tab, focus containment, image-click, backdrop and focus-restoration assertions retained. A later Firefox crash occurs at a different step, recorded below.

### Latest completed hosted diagnostic

[Run 46184574674](https://github.com/SamOBrienOlinger/SamOBrienOlinger/actions/runs/46184574674) tested exact head [`8f696cff87232096d88215596afc32b7f8a40990`](https://github.com/SamOBrienOlinger/SamOBrienOlinger/commit/8f696cff87232096d88215596afc32b7f8a40990). This run still contained 340 browser cases; the later theme-preference change is pending verification.

| Browser job | Passed | Failed | Intentionally skipped |
| --- | ---: | ---: | ---: |
| Chromium | 93 | 0 | 57 |
| Firefox | 38 | 1 | 1 |
| WebKit | 92 | 0 | 58 |
| **Total browser cases** | **223** | **1** | **116** |

The seven Node interaction tests also passed. The remaining failure is a native Firefox content-process crash, with stderr reporting **signal 11**, immediately after runtime dark-theme media emulation in the homepage accessibility test. That sequence follows a light-theme axe audit and opening all three supplementary panels. It is a process failure before the dark-state assertion, not a reported axe violation. All certificate focus and containment checks passed in this run.

Earlier stderr also contained Playwright `frameSnapshotStreamer` timeouts. A diagnostic run disabled DOM snapshots while keeping action traces, screenshots and source evidence; the snapshot-streamer warnings disappeared, but the crash remained. Serial execution also did not resolve it. Removing decorative certificate backdrop blur likewise did not establish a fix.

### Upstream diagnosis and prepared revision

[Playwright issue #43967](https://github.com/microsoft/playwright/issues/43967) documents a matching Firefox native crash when ARIA label reflection is read from the main and utility execution worlds, including sequences involving named role locators and axe. It identifies **1.64.1** as the last good Playwright version and 1.65.0 as the first affected version. [Issue #44135](https://github.com/microsoft/playwright/issues/44135) reports the regression with 1.65.1. [Mozilla issue 2090055](https://bugzilla.mozilla.org/show_bug.cgi?id=2090055) tracks the underlying Firefox problem; [Playwright PR #43982](https://github.com/microsoft/playwright/pull/43982) carries the Firefox fix.

The prepared revision pins `@playwright/test` exactly to **1.64.1** and regenerates the lockfile. Its installed browser manifest specifies **Chromium 156.0.8078.4 / build 1248**, **Firefox 157.0 / build 1555** and **WebKit 27.2 / build 2370**. This is a runner compatibility pin to the upstream last-good release, not a claim that Firefox's native defect is patched. It restores full `retain-on-failure` traces and removes temporary browser debug logging. Firefox retains one CI worker. Semantic ARIA relationships and all accessibility, geometry and keyboard assertions remain in place. Upgrade the exact pin after a stable Playwright release includes the fix, then verify the complete browser matrix.

The axe journey also uses the actual accessible theme button while keeping all dark-state, menu, dialog and accessibility assertions. The existing system-preference test has moved into an all-project spec, with explicit unsaved light-to-dark changes before axe instrumentation. This preserves the four mobile cases and adds desktop Chromium, Firefox and WebKit coverage, bringing discovery to 343. **The compatibility revision subsequently passed:** [run 46185282821](https://github.com/SamOBrienOlinger/SamOBrienOlinger/actions/runs/46185282821) tested exact commit `b8afee2601e21f51dd120b78679fcd5bf48d0675`, with 227 browser cases passed, zero failed and 116 intentionally skipped, plus all seven Node interaction tests. This is the baseline before the editorial visual pass below. Check the [branch's Actions runs](https://github.com/SamOBrienOlinger/SamOBrienOlinger/actions/workflows/responsive.yml?query=branch%3Apro-time) and use the exact intended main SHA for a release decision.

## Manual browser review

The `pro-time` working tree was also reviewed in a desktop browser on 28 November 2026. The reviewer confirmed the homepage, selected-project navigation, local case-study navigation and Copy email success. Section navigation kept the supplementary catalogue collapsed. The supporting Venn diagram rendered at approximately 512 pixels wide with all four label boxes contained.

At **300% browser zoom**, approximately **454 CSS pixels** of viewport width, the reviewer checked the open/close menu, navigation focus and anchor clearance, selected-work navigation, the Stopped: Both Sides case study, dark theme and the certificate viewer using Enter and Escape. No document-wide horizontal overflow was observed. The browser was then restored to 100% zoom and the light theme.

These observations describe this desktop browser review. They are not physical-phone testing, a screen-reader evaluation, a user study, a performance measurement or an accessibility-conformance claim.

## Editorial visual pass — 28 November 2026

The subsequent visual pass implements the supplied styling brief on the same branch:

- A single-row desktop header with text navigation and an active-section rule; native mobile navigation remains available.
- A larger three-line opening, a wider complete whale photograph, and neutral off-white/deep-navy/teal light and dark palettes.
- A prominent Stopped: Both Sides feature, followed by two substantial supporting projects, with corrected responsive image sizes and quieter case-study/live/code links.
- A publication collection with larger covers and an aligned collaborative-research index; a People section arranged as a narrative with evidence links and fine dividers.
- Quiet native disclosures, short control feedback and optional same-origin image transitions between the selected-work preview and case study. Reduced motion removes nonessential movement, and native links remain the fallback.
- Case studies with a substantial introductory image, a comfortable reading measure and a sticky contents column on wide screens.

Manual browser review of the homepage covered the opening in light and dark themes, the flagship project composition, publication collection, disclosure operation and People layout. At 400% browser zoom (approximately 340 CSS pixels wide), the menu operated and no document-wide horizontal overflow was observed; project and whale images retained their complete proportions. Zoom was restored to 100%. These are desktop-browser reflow observations, not physical-device testing.

The first hosted visual-pass run ([46196847311](https://github.com/SamOBrienOlinger/SamOBrienOlinger/actions/runs/46196847311), commit `3ed792b01b9dd58cf5dc8827a20e0a6ee286e6de`) completed with 204 browser cases passed, 27 failed and 122 intentionally skipped. All automated axe checks passed. The run exposed project metadata overflow at 200% text and a small publication-cover sizing change on image decode, plus obsolete inline-size and easing assertions. Metadata now wraps by available space, and cover frames use an outline that does not affect layout; tests measure actual text fragments and finite/reduced motion. The certificate trace showed its reported movement occurred during Playwright’s pre-click hit-target retry after changing a mobile-emulated viewport; the page remained still once the modal opened. Its test now establishes the baseline after actionability and frame stability, while preserving every one-pixel open/close scroll assertion. Those fixes require the later exact-head result linked in the PR rather than inheriting the earlier pass status.

The second hosted visual-pass run ([46197628983](https://github.com/SamOBrienOlinger/SamOBrienOlinger/actions/runs/46197628983), commit `8a66549dce91263ce051513800daf328e2daa6e5`) cleared those issues: 225 browser cases passed, six failed and 122 were intentionally skipped, with all seven Node tests passing. The six failures came from two assertions per engine reporting the same nine-pixel overflow at 1024px with 200% text. The Background grid now stacks according to the space its enlarged content needs, keeping any required diagram scrolling inside its frame. The later exact-head result is recorded in the PR.

The seven Node interaction tests and profile-layout checker passed locally. Header tests now assert the new single-row desktop geometry while retaining containment, overlap, minimum-target and enlarged-text checks. Additional browser checks cover the flagship composition, image proportions, narrow-screen reading order and content visibility while fonts are stalled. The exact result for this visual revision is recorded in [draft PR #22](https://github.com/SamOBrienOlinger/SamOBrienOlinger/pull/22) and its linked Actions run; the earlier baseline results do not certify later revisions.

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
