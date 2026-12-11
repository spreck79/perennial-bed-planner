// The site's colours, for scripts. Nothing is typed in here: every value is read from the variables at the top
// of styles.css, so the pages and the scripts (bed plan, charts, icons, plant page) can never drift apart.
// To change a colour, change it in styles.css. Loads before every other script on a page.
(function (root) {
  "use strict";
  const cs = getComputedStyle(document.documentElement);
  const v = name => {
    const x = cs.getPropertyValue("--" + name).trim();
    if (!x) console.warn("theme.js: styles.css has no --" + name);
    return x || "#888888";
  };
  const pair = k => [v(k + "-bg"), v(k + "-fg")];
  const T = {
    ink: v("ink"), ink2: v("ink-2"), muted: v("muted"), forest: v("forest"), forestD: v("forest-d"), leaf: v("leaf"), evergreen: v("evergreen"),
    cream: v("cream"), paper: v("paper"), paper2: v("paper-2"), rule: v("rule"), ruleD: v("rule-d"), hair: v("hair"), sage: v("sage"), white: v("white"),
    bark: v("bark"), soil: v("soil"), marigold: v("marigold"), brick: v("brick"), coneflower: v("coneflower"),
    sans: v("sans"),
    // full sun, part shade, shade: the plan's zones, the sun icons, the timeline and the PDF all use these three
    sun: { full: v("sun-full"), part: v("sun-part"), shade: v("sun-shade") },
    // plant markers. soft: pale background + dark mark (lists, tooltips). solid: what the round marks on the bed plan use
    badge: { nat: pair("nat"), gar: pair("gar"), daisy: pair("daisy"), deer: [v("deer-bg"), v("deer")], tox: [v("brick"), v("white")], cold: [v("cold"), v("white")], inv: [v("inv"), v("white")] },
    // the colour a chosen plant lights up in (its last marker), and the darker one for its label
    hl: { inv: v("inv"), cold: v("cold"), tox: v("brick"), deer: v("deer"), daisy: v("daisy"), nat: v("leaf"), gar: v("coneflower") },
    hlText: { inv: v("inv-fg"), cold: v("cold-fg"), tox: v("brick"), deer: v("deer"), daisy: v("daisy-fg"), nat: v("nat-fg"), gar: v("gar-fg") },
    // flower-colour filter dots (Plants list) and the colour dots on a plant's page
    flower: { white: v("fl-white"), yellow: v("fl-yellow"), orange: v("fl-orange"), red: v("fl-red"), pink: v("fl-pink"), purple: v("fl-purple"), blue: v("fl-blue"), green: v("fl-green") },
    care: { prep: v("care-prep"), cut: v("care-cut"), trim: v("care-trim"), lift: v("cold"), replant: v("care-replant"), mulch: v("care-mulch") },
    // the bed plan's season view: three quiet leaf greens for plants out of bloom, and bare ground for ones that have died back
    season: { leaf: [v("season-leaf-1"), v("season-leaf-2"), v("season-leaf-3")], bare: v("season-bare") },
    chart: { leaf: v("chart-leaf"), leafL: v("chart-leaf-l"), leafD: v("chart-leaf-d"), none: v("chart-none") }
  };
  // The letters on a plant's coloured circle: dark ink or white, whichever reads better on that colour
  // (WCAG contrast). This replaces the hand-picked "txt" in each plant.json, so no chip is hard to read.
  const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const lum = hex => { const h = String(hex || "").replace("#", ""), f = h.length === 3 ? h.replace(/./g, "$&$&") : h; return 0.2126 * lin(parseInt(f.slice(0, 2), 16)) + 0.7152 * lin(parseInt(f.slice(2, 4), 16)) + 0.0722 * lin(parseInt(f.slice(4, 6), 16)); };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  T.chipDark = v("chip-dark");
  T.contrast = contrast;
  T.chipText = hex => { if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(hex || ""))) return T.chipDark; return contrast(hex, T.chipDark) >= contrast(hex, T.white) ? T.chipDark : T.white; };
  root.Theme = T;
})(window);
