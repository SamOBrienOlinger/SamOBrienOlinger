# Project preview sources

The Stopped: Both Sides and SpoodleSpace images are screenshots of the public project interfaces captured on **28 November 2026**. The current Saggart & Citywest Together image is a user-supplied homepage screenshot, described below. These are not mockups or generated versions of the interfaces.

## Capture record

| Asset base name | Exact source URL | Visible state |
| --- | --- | --- |
| `stopped-both-sides` | <https://samobrienolinger.github.io/stopped-both-sides/> | Public landing page, with the public/Garda perspective choices and the beginning of the learning guide. Captured after the entrance animation settled. |
| Original `saggart-citywest` capture (superseded) | <https://samobrienolinger.github.io/saggart-and-citywest-together/> | Community homepage, with the area illustration, navigation and service links. |
| `spoodlespace` | <https://samobrienolinger.github.io/spoodle-space-pp5/> | Public design preview, with the preview notice, navigation, dog photograph and introduction. Optional local storage was rejected through the privacy prompt before capture. |

Each source is an unmodified **1348 × 926 pixel JPEG** returned by the browser screenshot API. The captures show the initial viewport at the top of the page, rather than the entire document. The screenshots were captured in dedicated tabs; no viewport or zoom changes were applied to existing tabs.

All three source images and their canonical WebP derivatives were visually inspected. The exact original screenshot bytes were retained in the capture workspace for verification; only the delivery variants are included here.

## Delivery files

All files are in [`assets/images/case-studies/`](../assets/images/case-studies/).

| File | Dimensions | Size in bytes |
| --- | --- | ---: |
| `stopped-both-sides.webp` | 1200 × 824 | 118,792 |
| `stopped-both-sides-960.webp` | 960 × 659 | 88,596 |
| `stopped-both-sides-640.webp` | 640 × 440 | 50,208 |
| `saggart-citywest.webp` | 839 × 910 | 601,648 |
| `saggart-citywest-640.webp` | 640 × 694 | 391,736 |
| `spoodlespace.webp` | 1200 × 824 | 72,816 |
| `spoodlespace-960.webp` | 960 × 659 | 53,416 |
| `spoodlespace-640.webp` | 640 × 440 | 30,474 |

The original browser captures were converted using Pillow's standard WebP encoder at quality 90, method 6, with Lanczos downsampling. Their widths are 1200, 960 and 640 pixels; height is calculated from the original ratio and rounded to the nearest whole pixel. There is no crop, retouching, text replacement or generative modification.

Set `width="1200"` and `height="824"` on the original-capture delivery images. For the current Saggart image, use `width="839"`, `height="910"` and the 640/839px sources. Render with proportional height so each screenshot remains visible in full. The one-pixel rounding differences between variants are expected.

### Current Saggart & Citywest Together image

The supplied `Halloween event landingpage.jpg` is 839 × 910 pixels and shows the homepage artwork, navigation and a community Halloween event photograph. Its SHA-256 is `1b71abed063e97a493bda13693a73d1dc93d5d42fc2995e03f7204e9fee74515`.

The canonical WebP uses lossless encoding; decoded RGB pixels were verified against the supplied JPEG. A 640px-wide version uses proportional Lanczos downsampling without cropping or upscaling. The obsolete 960px variant is removed. The project-list thumbnail contains the complete image within a 384 × 240 canvas, retaining the existing card proportions.

## Preview scope and captions

- **Stopped: Both Sides:** A screenshot of the current landing interface, not evidence of measured learning outcomes or an accessibility-conformance assessment. Suggested alt text: “Stopped: Both Sides homepage with public and Garda perspective choices and a four-step learning guide.”
- **Saggart & Citywest Together:** The user-supplied community homepage screenshot. Alt text: “Saggart and Citywest Together homepage with local navigation and a community Halloween event photograph.”
- **SpoodleSpace:** The source explicitly identifies itself as a **design preview** using sample content and local drafting; **accounts and live activity are unavailable**. This matches the preview scope described in the portfolio README. Keep that qualification in the project caption and link text. Suggested alt text: “SpoodleSpace design preview showing its sample-content notice, navigation and dog-community welcome panel.”

These screenshots do not demonstrate account functionality, backend operation, user adoption or project impact. They preserve the state visible at capture; linked applications may subsequently change.

## Original-capture checksums

SHA-256 checksums of the exact browser-returned JPEGs:

| Capture | SHA-256 |
| --- | --- |
| `stopped-both-sides-20261128.jpg` | `655841e9b34fc3e8bfc5ac55c92f2cce6d8ecfb05bfb779413be560c2322bf6f` |
| `saggart-citywest-20261128.jpg` | `ff449fbb88b27ade93be6473292782231a948736e5d275bf47a0e8513c6889b7` |
| `spoodlespace-20261128.jpg` | `b7121931e7159850893e514d12a2cd629c0591e2f24db270bbddbe91f38c44fa` |

The underlying artwork, photographs, fonts and interfaces retain their existing project credits and rights. Screenshot conversion adds no new rights to the source material.

## Project list thumbnails

On 1 December 2026, the original seven project thumbnails were captured from the top of the public landing pages linked in the Projects section. Each capture used a 1280 × 800 desktop viewport and was resized to a 384 × 240 WebP. The Saggart thumbnail has since been replaced with the contained user-supplied screenshot described above. The filenames in [the thumbnail directory](../assets/images/project-thumbnails/) match the project disclosure IDs after the `featured-` prefix and before the `-panel` suffix.
