# Portfolio samples

The home page keeps three project shortcuts above the complete catalogue. Open **All projects**, expand a project, then open its sample. The links to projects and case studies work without scripts. Samples run on this page and do not require accounts, API calls or external media.

## Content and assets

| Project | Portfolio behaviour | Source checked on 14 December 2026 |
| --- | --- | --- |
| Stopped: Both Sides | The original public and Garda choices keep their independent responses. | [Existing perspective sample](../perspective-mini.js) and its [encounter source](https://github.com/SamOBrienOlinger/stopped-both-sides/blob/ddb0b31d0340841190449f648267b9fcb960cab5/encounters/counterparts.mjs) |
| Journeys to Ireland | A shortened version of Kwame Mensah’s fictional first planning decision keeps the three choices and explains the implications. It does not assess eligibility. | [Published journey data](https://journeystoireland.socialfabricsoftware.com/assets/journey-data-2Xu8A2W5.js) for the character named kwame and the first critical route stage. The asset name may change after a release. |
| Saggart & Citywest Together | The topic switch updates the selected link, title, description, announcement and destination together. | [Creative preview](../creative-preview.html), [shared topic logic](../showcase-demos.js) and the [local topic directory](https://saggart-citywest-together.socialfabricsoftware.com/learn.html) with the place, connections and community sections |
| SpoodleSpace | The local composer renders entered text as text. Clear draft removes both inputs and their preview. The form has no named fields and the submit handler prevents submission. | Existing composer in the [creative preview](../creative-preview.html) and [shared script](../showcase-demos.js) |
| Know Yellowknife | The daylight view uses the [existing project illustration](../PROJECT-IMAGE-SOURCES.md). The optional sky layer is the project's own static SVG with an XML namespace added for standalone use. The visitor chooses the sky and can return to daylight. | [Know Yellowknife source](https://github.com/SamOBrienOlinger/know-yellowknife/blob/a02f11284ffd267f21aaf36e269262fd68967d08/index.html) and [local sky layer](../assets/images/demos/yellowknife-sky.svg) |

## Maintenance

Keep each sample inside its native project disclosure. The [sample controls](../assets/demos/project-samples.js) attach close and Escape handling, restore focus to the summary and reveal the sky only on demand. The sky's reserved aspect ratio follows the daytime illustration. If it changes, check the horizon alignment of both layers. The [creative preview](../creative-preview.html) retains its separate encounter, topic directory, composer and experiments.

The shared styles respect reduced motion and system colours. Run `npm test` from the repository root. The [comparison tests](../tests/project-comparison.spec.js) and [sample tests](../tests/project-samples.spec.js) run in all seven configured projects. Keep both names in the desktop file filter in [playwright.config.js](../playwright.config.js).
