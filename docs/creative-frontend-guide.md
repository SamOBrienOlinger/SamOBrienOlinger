> **Historical concept:** The extended creative playground from 29 November 2026 is retained in `creative-preview.html` for comparison and is not the primary portfolio page. The primary `index.html` returns to a restrained presentation with one optional perspective-switch demonstration. The notes below describe that earlier concept and its implementation.

# Creative frontend portfolio: components and maintenance

The `pro-time` redesign makes the portfolio itself a place to try frontend work. It keeps static HTML, CSS and JavaScript: there is no application build step or added framework. The navigation is **Work · Experiments · About · Contact**, with earlier section anchors retained where useful.

The work starts from commit `120f5926323cbe958978b7bd2df77288350a20b8`. It continues the existing branch and [draft PR #22](https://github.com/SamOBrienOlinger/SamOBrienOlinger/pull/22). The production `main` and `portfolio-redesign` branches are outside this implementation's release scope.

[Branch preview](https://raw.githack.com/SamOBrienOlinger/SamOBrienOlinger/pro-time/index.html#top) · [Source branch](https://github.com/SamOBrienOlinger/SamOBrienOlinger/tree/pro-time) · [Verification record](pro-time-verification.md)

Branch previews can be cached. Use the immutable commit preview recorded in the final review delivery when checking a particular revision. Verification of the redesigned components is pending the completed-revision checks; earlier passing results do not describe this new implementation.

## Opening and selected work

The introduction uses “Frontend development for learning, play and exploration.” The whale photograph and “Curiosity. Creativity. Purpose.” remain a supporting signature. Featured project presentations explain the interaction and link to the full resource, code and case study. Research, publications, credentials and community contributions provide context in About.

| Component | Entry point | Main files | Behaviour |
| --- | --- | --- | --- |
| Sample interactive encounter | `#sample-encounter` | `index.html`, `showcase-demos.js`, `showcase-demos.css` | Select a role and response, open an explanation, compare the same moment, return or reset. |
| Community discovery adaptation | `#community-demo` | `index.html`, `showcase-demos.js`, `showcase-demos.css` | Select a source-derived topic, inspect a concise preview and continue to the complete resource. Reset restores the first topic. |
| Local composer adaptation | `#draft-demo` | `index.html`, `showcase-demos.js`, `showcase-demos.css` | Write a title and text, preview, return to retained editing or reset. Nothing is published. |
| Visual system | Homepage and case studies | `creative.css`, `pro-time.css`, `case-studies.css` | Shared light/dark tokens, readable type, responsive composition, visible focus and restrained state transitions. |

`showcase-demos.js` initialises components independently and guards against duplicate initialisation. It writes visitor text through `textContent`. The new demonstrations do not fetch data, call external APIs, introduce analytics or track visits. Drafts and encounter choices live only in page memory; reload clears them. Existing theme or site preference behaviour is separate from those demonstration states.

### Encounter state model

The source-derived sample uses the `public-street` / `street-start` moment. Both roles share the same scene: Alex is walking home after a late shift and a Garda asks where Alex is going. No suspected offence or requirement to remain has been explained. It is labelled a sample interactive encounter and educational material, not legal advice.

| State | Visitor action | Result |
| --- | --- | --- |
| Choose | Select Member of the public or Garda | Present that role's prompt and available responses. |
| Decide | Select a response | Retain the response and show its specific feedback. |
| Feedback | Open the explanation | Reveal the role-specific learning point and references. |
| Explain | Compare perspectives | Open the other role at the same moment and retain the original response for context. |
| Compare | Decide, explain or return | Explore the second role or return to the retained first answer. |
| Any state | Reset | Clear both answers and return focus to the first role control. |

The state stores the active role, first role, comparison flag, selected response for each role and whether each explanation is open. It does not score the learner. Role-specific powers and obligations remain distinct. Controls expose pressed states; status messages announce changes, and explicit focus handling follows disclosure, comparison and reset.

### Source provenance

The miniature experiences are selected adaptations, not embedded production services. Source links are pinned below so the content and claims can be reviewed independently of future upstream changes.

| Project and reviewed revision | Source | What it supports |
| --- | --- | --- |
| Stopped: Both Sides — `ddb0b31d0340841190449f648267b9fcb960cab5` | [Public scenarios and feedback](https://github.com/SamOBrienOlinger/stopped-both-sides/blob/ddb0b31d0340841190449f648267b9fcb960cab5/data.mjs) · [Shared scene and Garda counterparts](https://github.com/SamOBrienOlinger/stopped-both-sides/blob/ddb0b31d0340841190449f648267b9fcb960cab5/encounters/counterparts.mjs) | The exact shared street-start moment, public and Garda prompts, response labels, feedback and learning points. |
| Stopped: Both Sides — same revision | [Perspective styles](https://github.com/SamOBrienOlinger/stopped-both-sides/blob/ddb0b31d0340841190449f648267b9fcb960cab5/accessibility/perspectives.css) · [Public visual](https://github.com/SamOBrienOlinger/stopped-both-sides/blob/ddb0b31d0340841190449f648267b9fcb960cab5/assets/brand/public-perspective.webp) · [Garda visual](https://github.com/SamOBrienOlinger/stopped-both-sides/blob/ddb0b31d0340841190449f648267b9fcb960cab5/assets/brand/garda-perspective.webp) | Source role identity, colours and visual assets, without inventing a character's attributes. |
| Saggart & Citywest Together — `0c391d7ddab4381360ef4ff1c63bc7749a1d3df8` | [Explore navigation](https://github.com/SamOBrienOlinger/saggart-and-citywest-together/blob/0c391d7ddab4381360ef4ff1c63bc7749a1d3df8/assets/js/explore.js) · [Content records](https://github.com/SamOBrienOlinger/saggart-and-citywest-together/blob/0c391d7ddab4381360ef4ff1c63bc7749a1d3df8/assets/data/content.js) · [Learning page](https://github.com/SamOBrienOlinger/saggart-and-citywest-together/blob/0c391d7ddab4381360ef4ff1c63bc7749a1d3df8/learn.html) | Topic-based discovery and local information. The full site uses normal fragment links and current-location indication. The portfolio changes a local preview panel; it does not reproduce translation or claim a source filtering feature. |
| SpoodleSpace — `79a0fe98dbcaebe2d8be59c8b54d1aecf1bff90c` | [Preview composer](https://github.com/SamOBrienOlinger/spoodle-space-pp5/blob/79a0fe98dbcaebe2d8be59c8b54d1aecf1bff90c/src/pages/posts/PostForm.js) · [Draft hook](https://github.com/SamOBrienOlinger/spoodle-space-pp5/blob/79a0fe98dbcaebe2d8be59c8b54d1aecf1bff90c/src/hooks/useDraft.js) · [Deployment scope](https://github.com/SamOBrienOlinger/spoodle-space-pp5/blob/79a0fe98dbcaebe2d8be59c8b54d1aecf1bff90c/src/config/deployment.js) · [Preview pages](https://github.com/SamOBrienOlinger/spoodle-space-pp5/blob/79a0fe98dbcaebe2d8be59c8b54d1aecf1bff90c/src/pages/preview/PreviewPages.js) | Local composing/preview states and explicit separation from accounts and live API activity. The portfolio uses a smaller in-memory adaptation, not the source project's optional consent-scoped draft persistence. |

The Stopped source cites [Citizens Information's questioning guidance](https://www.citizensinformation.ie/en/justice/arrests/questioning-and-surveillance/) and the [Garda Code of Ethics](https://www.garda.ie/en/about-us/publications/policy-documents/code-of-ethics-2020.pdf). The source text, limits and references should be reviewed together before changing any legal explanation. Direct source retrieval was restricted during review (403/502 responses); this work does not claim independent legal approval.

## The three original experiments

The authored markup is maintained in `experiments.html` and included in `index.html`. Keep both copies aligned when editing the experiment structure. Behaviour is in `experiments.js`; presentation is in `experiments.css`. Each experiment links to its relevant implementation file.

| Experiment | Controls and reset | Techniques and accessibility |
| --- | --- | --- |
| Responsive Composition Lab, `#composition-lab` | Width range from 280 to 1000 px; 320, 768 and 1000 px presets; reset to 720 px. Requested and actual rendered widths remain visible. | Real Grid/Flexbox composition with container queries and fluid type. The frame fits the available screen width instead of scaling a screenshot. The base layout stacks without container-query support. |
| Motion and Interaction Studio, `#motion-studio` | Duration from 200 to 2000 ms; easing selector; replay; pause/resume; reset to 900 ms and ease-out. | Two transform-only Web Animations API tracks compare linear and selected timing. Changing settings cancels the previous run. A real track-width change resets playing, paused or completed motion; replay measures the new space. Reduced motion shows destinations without travel; preference changes cancel active movement. Nothing autoplays. |
| Interactive SVG Scene, `#svg-scene` | Choose the whale, garden or diving bell; reset to the overview. | Original layered SVG paths respond to ordinary labelled HTML buttons, with pressed state and a textual explanation. Keyboard and touch use the same controls. Reduced-motion styles remove nonessential transitions. |

Without JavaScript, core project descriptions, source links, contact options and static previews remain available. Interactive controls start disabled and are enabled by successful initialisation. Their fallback text explains why the demonstrations need JavaScript.

## Reference principles and original adaptation

These references informed interaction priorities. They were reviewed on 29 November 2026; no visual design, artwork or component code was copied.

- [Hakim El Hattab](https://hakim.se/) places usable applications, browser experiments and playful controls together, making the work itself evidence. The portfolio applies that principle through a short encounter and immediately available experiments, while retaining a separate project catalogue.
- [Rauno Freiberg's Craft](https://rauno.me/craft) gives individual interface details their own space and makes changes in state the subject of the work. Here, a preserved encounter, a draft-to-preview transition and paired easing tracks focus attention on continuity and feedback.
- [Josh W. Comeau](https://www.joshwcomeau.com/) connects accessible technical explanation with playful exploration. Each local experiment couples a small action with a concise explanation of its CSS, JavaScript or SVG mechanism and a source link.

The portfolio's original composition uses navy, teal and warm light surfaces, restrained display type, a supporting whale signature and a small SVG ocean. Its subject matter and interactions come from Sam's own projects and interests.

## Maintenance and verification

1. Change source-derived text only after reviewing the pinned project content and references. Record a new upstream SHA if the source is refreshed.
2. Keep HTML controls semantic. Preserve focus handling, status messages, reset paths and no-script links when changing states.
3. Keep `experiments.html` and its homepage copy in sync. Add no autoplay, remote API requests, analytics or persistent draft storage as an incidental part of an experiment change.
4. Run `npm test` with the repository's pinned dependencies and configured browser profiles. New interaction checks live in the showcase and experiment test files; existing navigation, theme, no-JavaScript, responsive, 200% text and case-study checks remain relevant.
5. Review narrow and wide layouts, both themes, enlarged text, keyboard/touch input and reduced motion. Measure accessibility or performance results against a named revision and environment. Automated accessibility checks are not proof of WCAG conformance.
6. Record actual results and remaining limits in the verification document and PR. Keep release separate: this branch is for review and is not authorisation to merge or publish.

Case-study pages retain their earlier anchors and source/authorship records. Their seven primary sections now follow the challenge, interaction, implementation, design decisions, demonstration, accessibility/responsiveness and outcome/next steps.
