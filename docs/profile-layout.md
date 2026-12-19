# Maintaining the GitHub profile

[Profile README](../README.md) · [Portfolio and credits](repository-guide.md)

The README follows the [homepage](https://www.socialfabricsoftware.com/#top). Keep the three selected projects in homepage order. Each has a direct link and a case study. The seven project summaries use native GitHub disclosures. Interactive examples open on the portfolio using the sample element IDs.

The wordmarks and project thumbnails are shared with the website. The six linked SVG buttons live in `assets/profile/home`. Edit their labels, titles and README alt text together. The earlier profile generators write to other directories.

The two JPEG introductions are static captures of the homepage hero at viewport widths of 1150 and 390 CSS pixels in light mode with reduced motion. To refresh them, hide `.hero-project-actions` during capture, set 24px vertical padding on `.hero`, remove vertical padding from `.hero-layout` and capture just `.hero` after fonts and the whale photo load. Keep the actions as separate links in the README and synchronize the introduction's alt text. The narrow version is selected through 760px.

Run `python3 scripts/check-profile-layout.py` from the repository root. Check the rendered profile at desktop and phone widths, in light and dark modes. Verify that the three selected project links remain visible and that each sample opens its corresponding panel on the website.
