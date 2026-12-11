# Tools

The website needs nothing from this folder: it reads the plant folders (`../site/data/plants/<id>/`) by itself every time
a page opens (see `../site/plant-data.js` and `../docs/plant-files.md`). Nothing is built or generated.
The look (colours, type, corners, shadows) is one block of variables at the top of `../site/styles.css`; `../site/theme.js` hands the same colours to the scripts.

| File | What it's for |
|---|---|
| `serve.js` | The site on your computer at http://localhost:8321. It starts by itself with Windows (hidden), serves the site from this folder and tells it which plant folders there are, so adding, deleting or editing a folder shows in the open page within a few seconds. |
| `check.js` | Optional: `node build/check.js` checks every plant folder against the rules in `../docs/plant-files.md` and lists anything to fix. |
| `validate.js`, `common.js` | The rules `check.js` uses. |
