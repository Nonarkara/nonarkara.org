# STYLE.md: deliberate choices. Do not strip.

Owner: Dr Non Arkara. Last checked: 2026-12-09. Filled by Claude on the owner's instruction ("Decide for me", 9 Dec 2026), from rules he had already written in the workspace CLAUDE.md; he may strike any line.

Everything here was chosen on purpose. Agents and reviewers read this before any design review, never remove or "fix" what it lists, and ask the owner if a choice seems to cause a real problem (contrast, legibility, a broken layout). This file beats every generic rule, including Non-Slop's.

## Type
- Display and labels: Josefin Sans, the house display face for this site. Body labels and data: JetBrains Mono.
- Thai: IBM Plex Sans Thai (non-looped, workspace §0), never letter-spaced. Chinese: Noto Sans SC.

## Colour
- Dark room: ground near-black, ink #e6edf3, one accent amber #f59e0b (workspace §14 rule 1, the equals key on the Braun ET66).
- Light theme and the 404 page: paper #f5f5f0, ink #1a1a1a, the same single accent darkened to #ad5626 so it passes contrast on paper. One accent, two exposures; not a second colour.

## Devices
- Tracked all-caps micro labels in JetBrains Mono for ticks, eyebrows that carry a real status, and HUD text: workspace §14 rule 5 ("all caps tracked out for labels"). Never on Thai or Chinese.
- The cup on the drawer's hidden "· · ·" item and the Sabai Sabai modal is an easter egg, not an icon system. It renders in text presentation (U+FE0E).

## Layout
- The site is a 3D room first; the drawer, HUD and overlays sit at its edges.

## Voice
- EN: plain, dry, first person. TH: modern professional, ผม. ZH: Simplified.

## Protected voice

## Allow
- rule cream-terracotta: the light theme's paper and darkened amber are the house colours (see Colour)
- colour #f5f5f0: light-theme paper
- colour #ad5626: the house amber darkened for paper
- rule eyebrow-caps: tracked mono caps for labels are house rule §14.5 (see Devices)
- rule emoji-icons in app.js: the cup is the owner's easter egg, one glyph, text presentation

## Not allowed, still queued
- type-scale in styles.css: four sizes since v4.75 (11, 14, 22, 32) plus the clock faces, against the workspace three-size law (§11.7). 22 carries glyphs, numerals and small titles; folding it into 14 or 32 is still open.
