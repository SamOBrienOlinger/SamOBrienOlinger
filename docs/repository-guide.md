# Repository setup and credits

[Back to my profile](../README.md)

This repository contains two presentations: the README displayed on my GitHub profile, and a portfolio website authored in HTML, CSS and JavaScript. The profile keeps a nine-project collection. The website presents seven selected projects together, four with dedicated case studies. Each project uses a native, independently expandable accordion.

## Repository map

| Path | Purpose |
| --- | --- |
| [README.md](../README.md) | GitHub profile introduction, nine-project collection, research and contact links |
| [index.html](../index.html) | Portfolio identity, seven selected projects, research and background |
| [case-studies/](../case-studies/) | Separate pages explaining the problem, contribution and design decisions for four selected projects |
| [styles.css](../styles.css) and [case-studies.css](../case-studies.css) | Shared portfolio styling and case-study layouts |
| [script.js](../script.js) | Progressive enhancements for navigation and themes; native HTML disclosures handle project expansion |
| [assets/images/case-studies/](../assets/images/case-studies/) | Responsive screenshots of the three public project interfaces |
| [assets/profile/](../assets/profile/) | Artwork and previews for the separate GitHub profile |
| [assets/profile/ui/](../assets/profile/ui/) and [assets/profile/ux/](../assets/profile/ux/) | Profile hero, headings, buttons and preview frames |
| [tests/](../tests/) | Interaction tests and configured browser checks |
| [scripts/dev-server.py](../scripts/dev-server.py) | Local static server used by the development command |

Content is authored in HTML. Native details and summary elements allow independent project expansion, including without JavaScript. The project group does not generate project cards from a separate database or automatically rotate them.

## Run locally

Use Git, Node.js 24 with npm, Python 3 and a browser. The website has no application build step.

```bash
git clone https://github.com/SamOBrienOlinger/SamOBrienOlinger.git
cd SamOBrienOlinger
npm ci
npm run dev -- --host 127.0.0.1 --port 4173
```

Open <http://127.0.0.1:4173/>. To review an unmerged branch, check out that branch before installing dependencies and starting the server. The server uses the requested port and fails if it is occupied; it does not silently switch ports. A managed preview can pass its own `--host`, `--port` and `--strictPort` options through the same command.

### Run the existing checks

```bash
npx playwright install --with-deps chromium firefox webkit
npm test
```

`npm test` runs the Node interaction tests and then Playwright. `npm run test:venn` runs only the Node tests; `npm run test:browser` runs only the browser checks. The configuration includes mobile Chromium/WebKit and desktop Chromium/Firefox/WebKit profiles. These are configured test targets, not a claim that every device or assistive-technology combination has been tested.

Playwright is pinned to **1.64.1** because [upstream issue #43967](https://github.com/microsoft/playwright/issues/43967) identifies it as the last good version before a Firefox crash involving ARIA reflection, named role locators and axe. [Issue #44135](https://github.com/microsoft/playwright/issues/44135) reports the same regression with 1.65.1. Keep the lockfile and install its matching browsers; do not remove accessible names or skip checks to avoid the bug. When a stable Playwright release includes the Firefox fix, update the exact version and lockfile and verify all three engines before adopting it. Full failure traces remain enabled; Firefox runs one CI worker.

Playwright normally starts a local server. To test an already running preview, set `TEST_BASE_URL` to its actual URL before running `npm test`; that mode does not start a second server. Browser-engine installation and system dependencies must be available for browser tests to execute. A blocked installation is not a passing test result.

The [Responsive device checks workflow](../.github/workflows/responsive.yml) runs for pushes and pull requests involving `main`, `portfolio-redesign` and `pro-time`, and can also be started manually. Its browser jobs retain reports and failure evidence. Review the run for the exact commit being assessed and keep automated results separate from manual review.

## Review and release to GitHub Pages

`main` is the reviewed source branch. The release workflow expects GitHub Pages to publish the repository root of `portfolio-redesign`. Feature-branch work, including `pro-time`, must be reviewed and merged into `main` before it is eligible for release.

Publication uses the manually dispatched [Release tested main to Pages workflow](../.github/workflows/release-pages.yml). A push to a feature branch does not invoke this release workflow.

1. Review the merged `main` revision and copy its full 40-character commit SHA.
2. Wait for the latest **push-triggered Responsive device checks** run for that exact `main` SHA to complete successfully. A passing feature-branch, pull-request or earlier-commit run does not meet the release gate.
3. In GitHub Actions, open **Release tested main to Pages**, choose **Run workflow**, select `main` and paste the SHA into `main_commit`.
4. The workflow rechecks the current `main` head, the matching successful check run and the existing Pages source. It allows only an identical or fast-forward update of `portfolio-redesign`; it rechecks both branch heads before updating and never force-pushes.
5. After confirming the publishing branch matches the requested revision, the workflow explicitly requests a Pages build. Its success message means **build requested**, not publication verified.
6. Inspect the subsequent Pages build/deployment and confirm its commit matches the requested SHA. Compare the served page and relevant assets with that revision, and open the homepage and all four case studies before recording the release as published.

If a branch changes, checks are incomplete, the Pages source differs or the histories diverge, resolve that condition through normal review. Do not bypass the gate or substitute a manual force-push. The workflow does not change Pages settings.

## Case-study maintenance

| Selected project | Page source |
| --- | --- |
| Stopped: Both Sides | [case-studies/stopped-both-sides.html](../case-studies/stopped-both-sides.html) |
| Saggart & Citywest Together | [case-studies/saggart-citywest.html](../case-studies/saggart-citywest.html) |
| SpoodleSpace | [case-studies/spoodlespace.html](../case-studies/spoodlespace.html) |

Each page explains the intended audience, my contribution, design decisions, implementation, evidence and next steps. The [content evidence record](pro-time-content-evidence.md) identifies the repository revisions reviewed for those claims. Keep source links tied to the version actually reviewed and distinguish implemented capabilities from measured outcomes.

When updating a case study:

- Check the public project, relevant source and attribution before changing the description. Keep project names consistent; the migration project is **Journeys to Ireland**, with repository `Journeys-to-Ireland` and canonical URL `https://journeystoireland.socialfabricsoftware.com/`.
- Maintain the distinction between SpoodleSpace’s public **UI preview** and its full application source. The preview uses sample content and local drafting; accounts and live API activity are disabled there.
- Update the selected-work card, case-study page and corresponding README entry together when a material fact changes. The profile’s nine-project collection and the website’s seven-project group are deliberately separate; their count and order need not match.
- Preserve meaningful screenshot alt text, intrinsic dimensions, responsive variants and captions. Check narrow and wide layouts, native links, keyboard navigation, reduced-motion behaviour and theme presentation after an interface change.
- Record new test results with their date, revision and scope. Keep source-review dates distinct from test dates and avoid turning community activity figures into claims of website impact.

### Preview provenance

Three of the featured case-study previews are actual public-interface screenshots captured on **28 November 2026**. Journeys to Ireland uses its existing illustrated project artwork, as on its case-study page. Their canonical WebP dimensions are **1200 × 824**, with **960 × 659** and **640 × 440** variants. They preserve the complete captured viewport without retouching or compositing. [Preview sources](pro-time-preview-sources.md) records the exact URLs, capture scope, conversion settings and original checksums.

The older [project image source record](../PROJECT-IMAGE-SOURCES.md) documents earlier hero artwork and remains part of the asset history. It is not the provenance record for the new case-study screenshots.

## GitHub profile artwork

The GitHub profile retains its existing hero, project images, SVG navigation and source links. It is maintained separately from the website. GitHub controls the surrounding README appearance; a README does not run the portfolio’s JavaScript or arbitrary page CSS.

Rebuild the existing profile assets only when those assets need changing:

```bash
python3 scripts/build-profile-assets.py
python3 scripts/build-profile-layout.py
python3 scripts/check-profile-layout.py
```

The first generator writes `assets/profile/ui/*.svg`; the second writes the components in `assets/profile/ux/`. Check the generated diff, original artwork and actual GitHub-rendered README before publishing. [Profile maintenance](profile-layout.md) describes the existing asset system and its earlier design work. These generators do not create or update the case-study screenshots.

The profile’s whale hero keeps its existing reveal and reduced-motion alternative. The source photograph is embedded in the SVG rather than obtained through an external animation service. Earlier descriptions and collaboration notes remain in [README history](https://github.com/SamOBrienOlinger/SamOBrienOlinger/commits/main/README.md) and the [original profile record](https://github.com/SamOBrienOlinger/SamOBrienOlinger/blob/e913e4a3696655da181c6bb3ccbe584e8880d786/README.md).

## Credits and reuse

Together Sans is hosted locally; its licence and derivation notes are in [assets/fonts/together-sans/](../assets/fonts/together-sans/). The earlier whale photograph attribution remains [How do whales sleep? — Special Tours](https://specialtours.is/blog/how-do-whales-sleep/).

The existing profile includes earlier captures of Saggart & Citywest Together, SpoodleSpace’s design preview, Journeys to Ireland and Stopped: Both Sides. Project artwork and third-party media retain the credits and terms in their respective repositories. The newer case-study captures have their own dated provenance record above.

No repository-level licence is added by these documentation changes. Linked projects, publications, photographs and third-party assets retain their own ownership and reuse terms.

### Homepage section hierarchy

The Work and The Approach start collapsed. The Work contains the project disclosures; The Approach contains separate Research and The People disclosures. Native `details` elements remain usable without JavaScript. Fragment navigation reveals the requested section and its ancestors. Project and supplementary panels retain their independent open state while their parent is temporarily closed.
