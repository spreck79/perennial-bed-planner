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

## How it looks
One theme for every page: the colours, text sizes, corners and shadows are variables at the top of `site/styles.css`. Scripts never type colours in; `site/theme.js` reads the same variables (plant colours come from each plant's own folder). Headings use Fraunces, hosted in `site/fonts/` with its licence beside it.

## Run it on your computer
`node build/serve.js` serves `site/` at http://localhost:8321 and opens it. To use another port: set `PORT` first (PowerShell: `$env:PORT=8322; node build/serve.js`).

## What it does
A first-time visitor chooses how to begin: **Start with plants I love**, **Start with my bed**, or **See an example** (a finished border designed by hand, with something in bloom every month). Four stages run across the top, and any of them can be opened at any time:

1. **Plants.** Tap the heart on any photo to pick it, with filters for sun, color, bloom time and height. No bed is needed yet. Beside the photos: what kind of garden (Michigan natives and/or garden favorites, and kinds of plants), and plants to watch out for (toxic, deer-eaten, needing winter care here, or in the daisy family).
2. **Bed.** Name the garden, then three tabs:
   - *Shape and size*: pick a shape from pictures (rectangle, round, corner, curved, along a fence or house, more shapes, or draw your own) and drag the round dots on the bed to size it, or type the feet. Choose where the bed is seen from; plants run short to tall away from those edges.
   - *Sun and shade*: full sun (6+ hours of direct sun a day), part shade (3 to 6) or shade (under 3), and paint sunny and shady spots right on the bed plan when one part is different.
   - *Things in the bed*: drag paths, stepping stones, rocks, a birdbath, shrubs, a hedge or trees onto the bed. Plants are laid out around them.
3. **Arrange.** **Suggest a planting** fills the bed, starting with your picks, and says which picks it left out and why. Or add plants yourself from the list beside the plan. Suggestions aim for a bed that's about 100% full once the plants are grown, with something in bloom every month from April to October.
4. **Finish.** The shopping list, **Create PDF guide** and **Save plan**.

On the bed plan:
- Click any plant for a card with its photo, name, height, bloom months and light, and buttons to remove it, swap it or read more. Nothing needs a right-click (it still works as a shortcut).
- **Things to check** explains problems in plain sentences ("Little Bluestem needs full sun. It's sitting in shade."), rings the plant in gold, and offers a button that fixes it or "Leave it".
- **Through the year**: slide through the months to see which plants are in bloom.
- Drag to rearrange; Ctrl-click to work on several plants at once, or Shift-click to pick every plant of that kind. Undo and redo any change.
- Zoom with Ctrl + scroll or the buttons in the corner.
- Works on phones and tablets: tap for the cards, press and hold for the menus, pinch to zoom.
- A legend under the plan explains the colors and markings.
- Early-dormant plants (marked "dormant" in their plant files, plus the spring bulbs) may share space with later plants.

Under the bed plan, the Garden Timeline shows when everything blooms, grouped by sun area when the bed has more than one; drag a plant into another sun area and it moves to that section.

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

Not covered by the MIT License: the spreck79 name, logos, icons, banners and lettering (all rights reserved). Photos keep their own licenses (see the Sources and photo credits page); jsPDF is MIT licensed; PDF.js (used for the preview on phones and tablets) is Apache 2.0; the DejaVu fonts (PDF) and the Fraunces font (headings, `site/fonts/`, SIL Open Font License) have their own free licenses. Details in `LICENSE.txt`.
