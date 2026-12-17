# The Block

A night-time street you walk down, where each shop window opens one of seven small concept websites for Houston businesses.

**Live:** https://flamingairplane.github.io/the-block/

> **Unofficial concepts.** None of the businesses commissioned this work or is affiliated with it. Pages are marked DEMO DRAFT, anything tagged DRAFT is unconfirmed, the forms send nothing, and search engines are asked not to list the pages.

## The seven sites (walking order)
1. Cut and Pride Barbershop (1 page)
2. Golden Edge Barbershop (1 page)
3. Sparkles House Cleaning Services (1 page)
4. Red Eye Gallery Tattoo Studio (5 pages)
5. Unlimited Auto Services (5 pages)
6. Humble Nation Barbershop (1 page)
7. Jay's Barbershop & Shave Parlor (1 page)

The walk ends at an empty lit shop, "Your window could be next".

## Using it
Scroll to walk the street. Click a window twice, or press **Step inside**, to open that page. **All 7** jumps to a plain list.

| Add to the address | Effect |
|---|---|
| `?nogl=1` | Plain version with screenshots (what you get without WebGL, the browser's 3D drawing) |
| `?still` | Motion off (also automatic for "reduce motion" settings and very slow machines) |
| `?keepmotion=1` | Never switch motion off automatically |

## What is inside
- `index.html`, `css/`, `js/`: the street. Plain HTML, CSS and WebGL, no libraries and no build step.
- `js/assets-models.js`, `js/assets-tex.js`: ready-made 3D objects, textures and sky, stored as text so the page also works from a folder.
- `sites/`: the seven demo sites.
- `shots/`: screenshots shown in the windows. `js/tex-d.js` and `js/tex-p.js` hold the same pictures for the 3D view.
- `tools/`: the two small scripts below.
- `CREDITS.txt`, `licenses/`, `SOURCES.md`, `TESTING.md`

## Updating it
This repository is the working copy. The live page rebuilds from `main` a minute or two after a push.

1. **Pull:** `git pull --rebase`
2. **Edit.** Use relative links only (the site lives under `/the-block/`), and match upper and lower case in file names exactly. If you changed how a demo's first screen looks, replace its two pictures in `shots/` (`name-d.webp` 1024x1920, `name-p.webp` 764x2400) and run `python3 tools/build_textures.py`.
3. **Check:** `python3 tools/check.py` must print `OK`. To look at it: `python3 -m http.server 8000`, then open `http://127.0.0.1:8000/`.
4. **Commit:** `git add -A && git commit -m "What changed"`
5. **Push:** `git push`, then look at the live page.

Pushing needs write access (a deploy key for this repository only). Without it, use **Add file → Upload files** on GitHub, open the matching folder first so files land in the right place, commit to `main`, then run `git fetch https://github.com/FlamingAirplane/the-block.git main && git reset FETCH_HEAD` to bring your copy back in step.

Keep it public-safe: everything pushed here stays in the history. No review quotes, private notes, contact lists, keys or personal details, and no photo of a real business or person without a known right to use it.
