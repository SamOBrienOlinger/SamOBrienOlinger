# Creative frontend portfolio: verification record

## Scope and baseline

Development continues on the existing `pro-time` branch and draft [PR #22](https://github.com/SamOBrienOlinger/SamOBrienOlinger/pull/22). Starting revision: `120f5926323cbe958978b7bd2df77288350a20b8`. No history is replaced. The release workflow and publishing branch are outside this change.

At the start of this work, `main` was `758ba4038c04d0731f3ee3a885bf581cbd20d6f1` and `portfolio-redesign` was `2c059d0c8ce0546d2894aebed8c8b74479a0d80d`. Neither branch is a target of the implementation.

The baseline Node interaction tests passed: **7 passed, 0 failed, 0 skipped**. PR #22 also records the earlier exact-head browser result for the starting revision; that historical result is not a result for this redesign.

## Existing behaviour preserved

- HTML/CSS/JavaScript architecture without an application build step.
- System-aware, user-controlled light/dark themes and accessible mobile navigation.
- Public project and source links, seven-project manual carousel, three case studies and broader nine-project GitHub profile collection.
- `#top`, `#work`, `#about`, `#research`, `#people`, `#software-panel`, `#research-panel`, `#people-panel`, `#career-background` and `#contact` entry points.
- Publication attribution, qualifications, certificate dialog, copy-email fallback and source provenance.
- Image dimensions, responsive sources, no-JavaScript core content, reduced motion, keyboard and enlarged-text regression coverage.

## Added verification

`tests/showcase-demos.spec.js` exercises the encounter state transitions and remembered decisions, keyboard reset, topic explorer, in-memory composer, literal user-input rendering and no-JavaScript links. `tests/experiments.spec.js` exercises actual container reflow, motion state, SVG discovery, reduced motion and all seven requested widths with 200% text. `tests/creative-portfolio.spec.js` checks the new navigation, old anchors, control containment and touch targets.

Existing assertions were changed where the design intentionally changed: the hero photograph supports the introduction; the encounter occupies the second desktop column; all featured projects now have their own full-width composition; Research and People sit inside About. Overflow, image proportions, text reflow, focus, no-script content and disclosure regression checks remain.

The configured suite runs in Chromium, Firefox and WebKit using the repository's pinned Playwright `1.64.1` and axe `4.14.1`. Mobile profiles simulate viewports and touch; they do not represent physical devices. The representative layout matrix covers 320, 375, 390, 768, 1024, 1440 and 1920 CSS pixels, including enlarged text.

## Environment and interpretation

Local baseline Node version was `20.10.0`. Pinned browser dependencies could not install: the registry hostname was unavailable and the offline cache lacked `playwright-core@1.64.1`. No dependency pins were lowered. GitHub Actions uses Node 24 and installs the pinned browsers.

Additional local diagnostic review uses the existing Playwright Core 1.52 driver and installed system Chrome, with the static server and browser in the same process. Those checks and screenshots are supplementary; they are not reported as execution of the pinned test suite.

That diagnostic completed **8 groups with 0 failures** on Chrome `158.0.8127.37`: image/navigation integrity; both encounter role journeys; topic selection and safe local drafting; real container/SVG/reduced-motion behaviour; seven widths with 100%/200% text; no-JavaScript fallback; and absence of runtime errors. Visual review covered the opening in both themes at 390 and 1440 pixels, Work, all experiments, About, Contact and all three case-study openings. The mobile review prompted moving role selection into the first phone screen; a touch-target check prompted a 44-pixel minimum height on the easing selector.

The final exact-head workflow URL, passing/failing/skipped counts and visual-review findings are recorded in PR #22 and the delivery message. A successful automated axe run is limited evidence, not a claim of full WCAG 2.2 AA conformance. No Lighthouse score, formal screen-reader certification, physical-device result or measured user-impact claim is inferred.

## Preview and release

Review the immutable full-commit raw.githack URL in PR #22. All stylesheet, script and asset references remain relative so the preview uses the same revision. Check the preview is available before sharing; a cached branch URL can show an earlier version.

This change does not merge to `main`, advance `portfolio-redesign`, trigger the manual production release workflow or modify GitHub Pages settings.
