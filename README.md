# Perennial Bed Planner (beta)

> **Beta version.** This is an early test release. Plant lists, pairings and safety notes are still being checked, and things may change or break. Please double-check anything important before you buy or plant.

Plan a perennial flower bed for Michigan (zone 6B): pick a bed shape, choose Michigan natives and garden favorites, and get a bed plan, bloom chart, shopping list and printable PDF guide.

**Open the planner:** https://pbp.spreck79.com/

**Type:** website, plain HTML/CSS/JS (no build tool). Everything that gets published is in `site/`.

## Folders
| Folder | What's in it |
|---|---|
| `site/` | The website: pages, scripts, styles, `img/`, `lib/` and `data/plants/` (one folder per plant). Only this folder is published. |
| `build/` | Tools: check the plant folders, test the site, run it locally, make the published copy, check links. |
| `docs/` | How plant files work (`plant-files.md`, `plant.schema.json`). |
| `.github/workflows/` | Publishing and the weekly link check. |

## Run it on your computer
`node build/serve.js` serves `site/` at http://localhost:8321 and opens it. To use another port: set `PORT` first (PowerShell: `$env:PORT=8322; node build/serve.js`).

## What it does
A guided tour walks first-time visitors through six steps and the plant list, lighting up one at a time. Each finished step folds down to a one-line summary and can be opened again to change it. Or load the example garden to see a finished plan right away.

1. **Name your garden.** The PDF guide is saved as the date and name, like "26-10-28 Backyard Garden.pdf".
2. **What kind of garden?** Michigan natives and/or garden favorites, and kinds of plants (including spring bulbs).
3. **Plants to watch out for.** Whether to leave out plants that are toxic, that deer eat, that need winter care here, or in the daisy family (ragweed allergies).
4. **Your bed.** A rectangle, a round island, or draw your own: drag the dots, click a dot to switch between a sharp corner and a curve (crisp corners against a house, a curved front), and drag inside to move the shape (a drawn bed can be changed any time with "Edit the outline"). Choose where the bed is seen from, one side or several or all the way around: those edges are outlined in green and plants run short to tall away from them.
5. **Add objects.** Paths, stepping stones, rocks, a birdbath, shrubs, a hedge or trees, placed before the plants so they're laid out around them. Paths and stepping stones show footprints, and a path where people walk and look counts as a viewing edge too, so plants beside it stay low.
6. **How much sun?** Full sun (6+ hours of direct sun a day), part shade (3 to 6) or shade (under 3), and map sunny and shady spots right on the bed plan.

Then **pick plants** from the Plants list beside the bed plan, or let **Suggest a planting** choose plants that suit each part of the bed and go well together. Suggestions and Re-arrange aim for a bed that's about 100% full once the plants are grown.

On the bed plan:
- Right-click any plant, object or empty spot for a menu; click one for a card with what it is, its sun needs and plants that go well with it (each pairing from a published source).
- Drag to rearrange; Ctrl-click to work on several plants at once, or Shift-click to pick every plant of that kind (also "Select all" in the right-click menu). Undo and redo any change.
- Zoom with Ctrl + scroll or the buttons in the corner.
- Works on phones and tablets: press and hold for the menus, pinch to zoom, and "Select more plants" to pick several.
- Small icons show sun needs, native, garden favorite, daisy family, toxic and deer-eaten plants; hover one for what it means.
- A legend under the plan explains the colors and markings.
- Early-dormant plants (marked "dormant" in their plant files, plus the spring bulbs) may share space with later plants.

The Garden Timeline shows when everything blooms, grouped by sun area when the bed has more than one; drag a plant into another sun area and it moves to that section.

Then create a PDF guide: it opens in a full-screen preview where you can look it over, with **Download**, **Print** and **Back to edit** along the top, so nothing is saved until you choose. The guide has a bloom calendar, care through the year, plant profiles, a side view with spacing, the bed plan and a shopping list. Save and open plans as files; your work is also remembered in your own browser, and nothing is sent anywhere.

## Safety
Plants are believed non-toxic to people, dogs and cats unless marked Toxic. Please check the [ASPCA plant list](https://www.aspca.org/pet-care/animal-poison-control/toxic-and-non-toxic-plants) before buying. For a person who has eaten a plant, call Poison Control at 1-800-222-1222 ([poisonhelp.org](https://poisonhelp.org/)).

## Sources
Photo credits, companion-plant sources and native/garden status sources are on the [Sources and photo credits](https://pbp.spreck79.com/credits.html) page. Each plant lives in its own folder in `site/data/plants` (facts, photos, sources, care and good neighbors; see `docs/plant-files.md`), and nothing about a plant is kept anywhere else. The site reads the folders every time a page opens: add a folder and the plant is on the site, delete it and it's gone, edit it and the change shows. On your own computer it runs at http://localhost:8321 (see `build/serve.js`).

## Checking the source links
`node build/links.js` opens every source link in the plant folders and pages and lists the dead ones. GitHub runs it every Monday (`.github/workflows/links.yml`) and emails the owner when a link has died; the list is on that run's Summary page.

## Publishing
Every push to `main` publishes the site (`.github/workflows/publish.yml`; the repository's Settings > Pages > Source must say "GitHub Actions"). The workflow runs `build/site.js`, which copies the site and adds two things made fresh each time: `site/data/plants.all.json` (every plant folder in one file, so a visitor's browser asks once instead of once per plant) and a version stamp on every script and stylesheet (so a browser never mixes files from two versions). Nobody edits either by hand, and neither is kept in the repository. If the site is published straight from the branch instead, it still works: it asks GitHub for the plant folders and reads them one by one.

Before pushing: `node build/check.js` checks every plant folder, and `node build/smoke.js` opens the site in a hidden browser (from the folders and as published) and checks the planner, the PDF guide and each page.

## License
Everything is © 2026 spreck79 and open source under the [MIT License](LICENSE.txt): the code and the planner's own text, plant notes and research.

Not covered by the MIT License: the spreck79 name, logos, icons, banners and lettering (all rights reserved). Photos keep their own licenses (see the Sources and photo credits page); jsPDF is MIT licensed; PDF.js (used for the preview on phones and tablets) is Apache 2.0; the DejaVu fonts have their own free license. Details in `LICENSE.txt`.
