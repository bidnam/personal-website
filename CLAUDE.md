# CLAUDE.md - Bidnam Lee Portfolio Website

## Project Overview

Personal portfolio website featuring an interactive 3D terrain navigation. Built with Three.js, the terrain uses Roger Martin's "rugged landscapes" strategy metaphor as a literal navigation interface.

## Tech Stack

- **HTML/CSS/JS** - Static site, no build tools
- **Three.js r178** (ES module via importmap, jsdelivr CDN). `THREE.ColorManagement.enabled = false` keeps the shader colors as written.
- **Custom GLSL** in `js/range-layers.js` - the land as a drawn world: flat color, hard shadows, ink lines

## File Structure

```
bidnam-website/
├── index.html, work.html, about.html, explorations.html, contact.html
├── css/      style.css (base), pages.css (shared by the four inner pages), home.css, and one file per page
├── js/       main.js (homepage), range-layers.js (the land), transitions.js (travel between pages), why.js, menu.js,
│             one file per page, and shared parts (motion, rise, land, emblem, forms, mountains, theirs)
├── assets/   terrain/ (the land's maps), terrain-small/, terrain-theirs/ (Contact's far land), pictures, explorations/ (clips and faces)
└── scripts/  build_range.py, make_small_maps.py, build_theirs.py: write the three sets of maps; each has --check
```

## How It Works

- **One land, many pages.** The homepage draws the land and loads the four inner pages behind it in frames, one after another. Choosing a mountain, a name or a menu item moves the land to where that page wants it, while the address changes with `history.pushState`. Every page also works opened on its own. Links are real addresses; `transitions.js` and `menu.js` take over only links to the site's own pages, so email and outside links are left to the browser.
- **The land** comes from maps in `assets/terrain/`. Change its shape in `scripts/build_range.py`, then run all three scripts; never edit the maps. Summits must stay on `mainPeaks` in `js/main.js`.
- **First visit.** The land cannot be drawn until three.js and its maps (about 1.1 MB) are in. `index.html` asks for them as soon as the words have their fonts and hands the maps to `range-layers.js` through `window.landEarly`; the pages behind the homepage wait for the land. The maps are lossless WebP, because their bytes are data. Judge loading on a cold cache at about 5 Mbps: a local server hides it.
- **Opening.** Hovering a mountain parts it along its layers; scrolling opens the whole land.
- **Work rows.** An open project sits on a flat band in that client's color, set per `data-brand` in `css/work.css`. Its mountain stays the site's green land and is never recolored: client color on the cut faces read as cake, and in the grass as a splash.
- **On a phone** (under 480px wide) the land is seen from lower than on a desk, 21 degrees above level against about 29, so its summits and their names stand in open paper and the land can be larger in the same room. `updateCameraTargetForViewport()` in `js/main.js` works its place out from the same projection `view()` in `js/range-layers.js` uses, makes it as large as the room between the headline and the arrows allows, and fits the opened view separately. The land's reach in that code (`REST`, `OPEN`) was measured; after changing the land's shape, measure again with `work-page-studies/small-screens/camera/measure.mjs`. "Why a terrain?" sits at the foot there, under the hint line; the arrows stay (they are the phone's stand-in for hover). A phone's browser can move its bars after reporting its size, so the frame loop rechecks the room and refits.
- **Names** stay fixed above their mountains. When two would collide, the farther one fades. They never push each other.
- **Turning.** 5.5 degrees a second on arrival, 3 after a drag or while "Why a terrain?" is open. Time-based, so it is the same on every screen.
- **The sun follows the visitor's local time** and stays put while the land turns under it. Dev overrides on the homepage: `?sun=14.5` (hours), `?rot=0.85` (radians), `?open=1`.
- **Shadows** are the costly part of a frame. While the land turns by itself, a new shadow is worked out every fourth frame and the picture glides between them; while pieces move fast enough to see, every frame gets its own. A threshold that waits for a set amount of movement makes them step.
- **Reduced motion**: time stands still and nothing turns by itself; everything still works.
- **No 3D** (no WebGL, or the maps fail): the homepage shows `assets/home-land.webp` and links behave as ordinary links.
- **Analytics** loads only when a page is the one in the window (`parent === self`), never in the frames behind the homepage, or each visit would count five pages. Analytics counts address changes by itself. Block googletagmanager in any test.
- **Caching.** GitHub Pages caches files for ten minutes. When a script that already exists changes in a way older pages cannot use, raise its `?v=` in the page.

## Content Resources

Career content lives in a separate repository. Reference these files when building out pages:

### Career Strategy Documentation
- `/Users/bidnamlee/career-strategy/career-work-experience-analysis.md` - Comprehensive strategic analysis, positioning frameworks
- `/Users/bidnamlee/career-strategy/career-snapshot.md` - Professional profile overview
- `/Users/bidnamlee/career-strategy/voice-and-tone-guide.md` - Writing voice guidelines (for narrative content, not resumes)

### Work Experience Details
- `/Users/bidnamlee/career-strategy/work-experience/` - 22 markdown files documenting specific consulting engagements across COLLINS, Ogilvy Consulting, R/GA

## Design Direction

Calibrated with Bidnam 2026-07-10 — **treat as current, not permanent; recalibrate if his direction shifts.**

- **Temperament bar**: the balance of "high-altitude calm" and "evening salon" — composed, spacious, assured; warm, literate, host-like. The reference standard is the "Why a terrain?" write-up on the homepage (enthusiasm held with restraint, scholarly without ceremony, quiet conviction). Judge design choices against it.
- **Restyling goal is de-genericization, not departure** — the temperament was never wrong; the "tasteful-AI" default look is a mass imitation of exactly this register, so the fix is specificity.
- **Run design rounds as: calibrate sensibility → confirm the reading in a sentence → build one thing.** Bidnam's design feedback is often conceptual orientation, not a build spec. Never map the theme to literal symbols (cartography vocabulary and fog-as-status were both rejected as "theme park"); the theme lives in behavior and feel. When he critiques from a screenshot, reproduce his viewing angle first (`?rot=`/`?sun=` overrides).

## Design Tokens

```css
--bg-primary: #F8F6F1;      /* Warm cream background */
--accent: #4A5D4A;          /* Green accent */
--accent-warm: #B8956B;     /* Terracotta for hover */
--text-primary: #1A1A1A;
--text-secondary: #4A4A4A;
--text-muted: #7A7A7A;
```

## Development

A local HTTP server is REQUIRED (ES modules don't load over `file://`):
```bash
python3 -m http.server 8000
# or
npx serve
```
No build step. Every page uses modules, so all of them need the server.

## Deployment

Static files - deploy anywhere:
- GitHub Pages
- Netlify (drag & drop)
- Vercel
- Any static host
