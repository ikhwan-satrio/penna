# penna: Design Direction

Status: **agreed direction** (2026-12-17). Chosen by the project owner over "characterful mono" and over having no direction at all.

penna is a local-first Markdown notebook. It ships as a desktop app and an Android APK. It is opened many times a day to write one note and leave. The design's job is to get out of the way.

## Dials

| Dial   | Setting           | Meaning                                                                                             |
| ------ | ----------------- | --------------------------------------------------------------------------------------------------- |
| Energy | **1: restrained** | No hero moments, no decorative motion, no color used for its own sake.                              |
| Rhythm | **1: uniform**    | One row height, one icon size, one radius. Density is even across sidebar, tabs, and settings.      |
| Motion | **1: hover only** | State changes animate on hover and focus. Nothing animates on load, on route change, or on its own. |

## Type

- **Headings and UI copy: system sans.** No webfont request, no network dependency at first paint.
- **Mono is for literal code only**: the editor surface and `<kbd>` chords. Never for headings, never as a personality device.
- Sizes: `text-sm` for rows and controls, `text-xs` for metadata, `text-[11px]` for chords. One step between them, no more.

## Color

- Neutrals only (zinc ramp, oklch, hue ~286) for structure: background, borders, muted text.
- **One accent**: amber, and only to mark _unsaved work_ (dirty tab, dirty title). It is a status, not a brand color.
- Destructive red is reserved for delete and close-window affordances.
- Dark mode is a first-class theme, not an inversion: it gets its own tokens and its own contrast pass.

## Layout

- Fixed chrome (title bar, tab bar), scrolling content. The page itself never scrolls.
- Sidebar is the only navigation. Tabs are the only workspace switcher.
- Every interactive row is at least **44px** tall, because this app is used on touch.

## Accessibility floors

These are requirements, not preferences. Any change that breaks one is a bug.

- Body and muted text ≥ **4.5:1**; focus rings and status marks ≥ **3:1**.
- Every control reachable by keyboard with a visible focus ring; tab strip follows the ARIA tabs pattern.
- `prefers-reduced-motion: reduce` disables transitions and animations.
- All copy in English. No em dashes, no buzzwords, no emoji.

## Out of scope

Gradients, glows, glassmorphism, background images, illustrations, badges, stats, testimonials, and any claim the product cannot prove. If a feature needs one of these to look finished, the feature is not finished.
