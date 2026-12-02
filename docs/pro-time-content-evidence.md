# Case study content evidence

Checked on 28 November 2026. This record supports the three case-study pages added on `pro-time`; it does not report new participant research or end-to-end tests of the linked projects.

## Scope and attribution

- `case-studies/stopped-both-sides.html`: independent project by Sam O’Brien-Olinger, with educational sources and OpenAI-generated illustration credits distinguished from original code and content.
- `case-studies/saggart-citywest.html`: website development credited to Sam O’Brien-Olinger / Social Fabric Software. The community group’s collective work and collaborators are not presented as individual software achievements.
- `case-studies/spoodlespace.html`: frontend and API development credited to Sam O’Brien-Olinger, explicitly building on Code Institute’s Moments learning project and acknowledging the repositories’ mentoring and debugging credits.

The portfolio’s existing `README.md`, `index.html` and `docs/research-and-background.md` supplied the personal brand and research context. The case studies do not assert research participation, measured usage, improved outcomes, endorsements, awards or full accessibility conformance.

## Reviewed repository revisions

| Repository | Revision | Principal evidence |
| --- | --- | --- |
| `SamOBrienOlinger/stopped-both-sides` | `9e6ced214a7fdb5e254b0814844a312d9d1105ac` | `README.md`, `docs/CONTENT-REVIEW.md`, `docs/BROWSER-COMPATIBILITY.md` |
| `SamOBrienOlinger/saggart-and-citywest-together` | `0c391d7ddab4381360ef4ff1c63bc7749a1d3df8` | `README.md`, `index.html`, `about.html`, `TESTING.md` |
| `SamOBrienOlinger/spoodle-space-pp5` | `79a0fe98dbcaebe2d8be59c8b54d1aecf1bff90c` | `README.md`, `src/api/axiosDefaults.js`, `src/config/deployment.js`, `.github/workflows/pages-preview.yml` |
| `SamOBrienOlinger/drf-spoodle-space` | `b3cf4a42d2d91238b197a357f4f5530e225e834c` | `README.md`, `dogprofiles/models.py`, `likes/models.py` |

All four README files were fetched again at the listed commit and their blob SHAs matched the initial default-branch reads. Evidence links in the case-study pages point to those fixed revisions. Primary project/source buttons use the public project or repository entry point so visitors can continue to the current work.

## Stopped Both Sides

Verified claims include shared fictional situations, optional perspective switching with retained answers, the active role determining the next branch, explanations and sources, paired recap, browser storage, reading controls and native JavaScript modules without an application build/backend.

The current README explicitly credits Sam as creator, identifies the resource as an independent educational prototype, lists OpenAI image-generation illustration credits, and states that learning effectiveness has not been validated. It sets WCAG 2.2 AA as a target rather than a certification.

`docs/BROWSER-COMPATIBILITY.md` describes Playwright coverage for Chromium, Firefox and WebKit, multiple viewport sizes, reading settings and complete interaction paths. The page describes that coverage without claiming that a new run passed. The older `docs/CONTENT-REVIEW.md` is labelled as a dated source-review record; its September testing statements are not presented as the latest browser coverage.

## Saggart and Citywest Together

Verified claims include a volunteer-led local group, service signposting, local learning/history, community activity, a sourced ten-question quiz, public source links and translation routes. The source contains Google Translate links; the page does not describe this as professionally translated or independently reviewed content.

The README documents static publication, Vite as a development-only dependency, JavaScript content records, no-repeat quiz selection and primary navigation without JavaScript. `TESTING.md` separates automated checks, dated review findings and remaining manual checks. No historic test count is reused as a result for the current portfolio work.

The About page contains community-event information and a reported attendance figure. The case study intentionally does not treat event attendance as website usage or impact, or attribute the group’s collaborative activities solely to the developer.

## SpoodleSpace

The current frontend README’s primary link is the GitHub Pages UI preview. It explicitly states that accounts and API activity are disabled and describes sample posts, the dog hub, a member profile and local drafting. The preview request interceptor rejects API requests. The page therefore links to the labelled preview, not to a Heroku endpoint as a verified full application.

The full application source and API documentation cover profiles, posts, comments, likes, following and dog records. Account, data-change and media capabilities are described as dependent on a configured backend. `dogprofiles/models.py` uses one-to-one user ownership; `likes/models.py` enforces uniqueness for each owner/post pair.

The front- and backend READMEs retain dated workflow findings, known setup/deployment dependencies and gaps in browser/media verification. These are linked, not relabelled as newly reproduced findings. No claim of active membership or production readiness is made.

## Image and page integration

The screenshot assets are supplied separately under `assets/images/case-studies/`, captured on 28 November 2026. Each canonical image is 1200 × 824 pixels, with 960 × 659 and 640 × 440 variants. The HTML sets intrinsic width/height, uses responsive `srcset`, and describes the actual application view. The SpoodleSpace caption explicitly identifies a preview.

The pages share `../styles.css` and `../case-studies.css`. They use native links, a skip link, one `h1`, labelled sections and descriptive source links. No account, tracking or form workflow is added. `../script.js` supplies the existing theme behaviour; the case-study header has no menu-toggle button, keeping its native portfolio links visible. The shared script returns before menu enhancement when that control is absent.

Classes supplied for the shared case-study stylesheet: `case-study-page`, `case-study-header`, `case-study-nav`, `case-study-main`, `case-study-back`, `case-study-hero`, `case-study-kicker`, `case-study-lede`, `case-study-meta`, `case-study-actions`, `case-study-scope`, `case-study-image`, `case-study-toc`, `case-study-section`, `case-study-grid`, `case-study-evidence`, `case-study-footer`.

## Remaining verification

- Completed a structural/local-reference check of all three pages: one `h1` each, no duplicate IDs, existing section destinations, descriptive image alternatives, intrinsic image dimensions and existing screenshot variants. The only missing local reference at that point was `case-studies.css`, which is being supplied separately for integration.
- Render all three pages after the shared stylesheet is added; review narrow/wide layouts, headings, images, table-of-contents links and footer spacing.
- Check the existing theme script with the native case-study header and keyboard navigation.
- Confirm all local links and screenshot variants exist in the combined change.
- Keep future content updates tied to the then-current repository evidence; the reviewed SHAs above are snapshots, not permanent claims about later deployments.
