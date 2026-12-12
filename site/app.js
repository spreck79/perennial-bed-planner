// Shade Garden Planner: state, library, charts and wiring.
(function () {
  const PL = window.PLANTS, Geo = window.Geo, Ch = window.Charts;
  window.PHOTOS = window.PHOTOS || {};
  const byId = {}; PL.forEach(p => (byId[p.id] = p));
  const $ = s => document.querySelector(s);
  const LS = "shadeGardenPlanner.v1";
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // steps 1 to 4 fold down to a one-line summary once they're done; openSteps holds the ones opened again
  const STEPS_UI = { bed: "#bedPanel", sun: "#sunCard", objects: "#objCard" };   // the three parts of the Bed stage; one is open at a time
  const openSteps = new Set();
  // Full-size photos (full.jpg in each plant's folder) load only when needed: enlarging a photo, making the PDF.
  // Everywhere else uses the quick 240 x 180 previews (preview.jpg).
  const fullWait = {};
  function loadFull(id) {
    if (window.PHOTO_FULL[id]) return Promise.resolve(window.PHOTO_FULL[id]);
    return fullWait[id] || (fullWait[id] = window.loadFullPhoto(id).then(u => { if (!u) delete fullWait[id]; return u; }));
  }
  const TOUCH = window.Plan.touch;   // phone or tablet: "press and hold" in place of right-click
  // on a touch screen, "click" reads "tap" (right-click, Ctrl-click and double-click are left alone)
  const tapWords = t => !TOUCH ? t : t.replace(/(^|[^-\w])([Cc])lick\b/g, (m, a, c) => a + (c === "C" ? "Tap" : "tap"));
  if (TOUCH) $("#toolsHint").textContent = "Tap any plant to see what it is. Pinch to zoom.";
  // How full the bed is once grown. 100% = every plant at its recommended spacing in offset rows (circles as
  // wide as the spacing cover about 90.7% of the ground that way), so fewer plants read lower and plants set
  // closer than recommended read over 100%. Suggest a planting and Re-arrange aim for 100%.
  const FULL_AT = 0.907;
  // the ground there is to plant: the bed minus what paths, stones, birdbaths, shrubs and the like take up
  // (trees only take their trunk). Worked out on a half-foot grid and kept until the bed or objects change.
  let plantKey = "", plantArea = 0;
  function plantableArea() {
    const key = JSON.stringify([bed.poly.length, bed.area, S.objects]);
    if (key !== plantKey) {
      const res = 0.5, bb = bed.bb; let a = 0;
      for (let x = bb.x0 + res / 2; x < bb.x1; x += res) for (let y = bb.y0 + res / 2; y < bb.y1; y += res)
        if (Geo.pip(bed.poly, x, y) && !Geo.objHit(S.objects, x, y, 0.01, 1)) a += res * res;
      plantKey = key; plantArea = a || bed.area;
    }
    return plantArea;
  }
  const fullnessNow = () => Math.round(S.placements.reduce((s, p) => s + Math.PI * Math.pow(byId[p.id].spacing / 24, 2), 0) / (plantableArea() || 1) / FULL_AT * 100);
  const fullGoal = () => 100;   // Suggest a planting and Re-arrange always aim for a full bed
  const imgSrc = id => window.PHOTOS[id] || "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
  // My picks (S.picks): the heart drawn on a plant, and whether it is picked
  const HEART = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 20.5C6.5 16.4 3.5 13.3 3.5 9.6 3.5 7 5.5 5 8 5c1.6 0 3 .8 4 2.2C13 5.8 14.4 5 16 5c2.500 0 4.500 2 4.500 4.600 0 3.700-3 6.800-8.500 10.900z" stroke-linejoin="round"/></svg>';
  const isPick = id => (S.picks || []).includes(id);
  const heartBtn = (p, cls) => '<button type="button" class="heart ' + cls + (isPick(p.id) ? " on" : "") + '" aria-pressed="' + (isPick(p.id) ? "true" : "false") + '" aria-label="' + esc(p.name) + ": one of my picks" + '" title="' + (isPick(p.id) ? "Take out of My picks" : "Add to My picks") + '">' + HEART + '</button>';

  // The example garden ("See an example") is one hand-designed border, kept plant by plant in example-garden.js.

  // little icons with hover labels: sun needs (leading), native leaf, garden favorite, daisy family, toxic
  const deerEats = p => p.deer === "C" || p.deer === "D";
  const DEER = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 11V6.2M6 6.2 3.2 2M4.3 3.7 2 4.2M6 6.2 8.8 2M7.7 3.7 10 4.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/></svg>';
  const deerTip = p => (p.deer === "D" ? "Deer often eat this" : "Deer sometimes eat this") + (p.squirrels ? "; squirrels dig up the bulbs" : "");
  const LEAF = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M10.6 1.4C5.2 1.2 1.6 3.9 1.7 8c0 .9.3 1.7.7 2.3.5-2.6 2.3-4.6 4.9-5.8-2.1 1.5-3.6 3.4-4.2 6 .5.2 1.1.3 1.7.3 4 0 6-3.4 5.8-9.4z" fill="currentColor"/></svg>';
  // sun-needs icon: a white sun glyph on a badge colored (or, for a plant that spans more than one
  // light level, blended left-to-right) by every light level the plant tolerates, full sun to shade.
  const SUNCOL = window.Theme.sun;   // one set of sun colours for the whole site (theme.js)
  window.SUNCOL = SUNCOL;
  const SUNGLYPH = '<svg viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="2.5" fill="currentColor"/><path d="M6 .8V2.4M6 9.6v1.6M.8 6h1.6M9.6 6h1.6M2.3 2.3 3.4 3.4M8.6 8.6l1.1 1.1M2.3 9.7 3.4 8.6M8.6 3.4l1.1-1.1" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>';
  const sunCats = p => ["full", "part", "shade"].filter(k => p.sun && p.sun.includes(k));
  const sunBg = p => { const c = sunCats(p); return c.length <= 1 ? SUNCOL[c[0] || "part"] : "linear-gradient(90deg, " + c.map(k => SUNCOL[k]).join(", ") + ")"; };
  function sunIcon(p) {
    if (!p.sun) return "";
    return '<span class="ic ic-sun" data-k="sun" style="background:' + sunBg(p) + '" data-tip="' + esc(window.Plan.sunTip(p) || "Light needs vary") + '">' + SUNGLYPH + "</span>";
  }
  function icons(p, off) {
    let h = sunIcon(p);
    if (p.native) h += '<span class="ic ic-nat" data-k="nat" data-tip="Michigan native">' + LEAF + "</span>";
    if (p.gfav) h += '<span class="ic ic-gar" data-k="gar" data-tip="' + (p.native ? "Also sold at Michigan garden centers" : "Garden favorite (not native)") + '">◆</span>';
    if (p.fam === "daisy") h += '<span class="ic ic-df" data-k="daisy" data-tip="Daisy family (related to ragweed)">✿</span>';
    if (deerEats(p)) h += '<span class="ic ic-deer" data-k="deer" data-tip="' + esc(deerTip(p)) + '">' + DEER + "</span>";
    if (p.id && window.isTender(p)) h += '<span class="ic ic-cold" data-k="cold" data-tip="Not winter-hardy here: ' + esc(window.winterCare(p).short) + '">❄</span>';
    if (p.toxic && p.toxic.length) h += '<span class="ic ic-tox" data-k="tox" data-tip="' + esc(window.toxLabel(p)) + '">!</span>';
    if (p.invasive) h += '<span class="ic ic-inv" data-k="inv" data-tip="Can escape the garden: ' + esc(p.invasive.note) + '">↔</span>';
    if (off) h += '<span class="ic ic-off" data-k="off" data-tip="Outside your garden choices">–</span>';
    return '<span class="ics">' + h + "</span>";
  }
  const SUNKEY = ["full", "part", "shade"].map(k => '<span class="ic ic-sun" data-k="sun" style="background:' + SUNCOL[k] + '" data-tip="' + window.Plan.ZONE_TIP[k] + '">' + SUNGLYPH + "</span> " + { full: "full sun", part: "part shade", shade: "shade" }[k]).join(" ");
  const KEY = () => '<span class="ickey">' + SUNKEY + " (blended if it takes more than one) " + icons({ native: true }).replace(/<\/?span class="ics">/g, "").replace(/<span class="ic ic-sun".*?<\/span>/, "") + ' Michigan native ' + icons({ gfav: true }).replace(/<\/?span class="ics">/g, "").replace(/<span class="ic ic-sun".*?<\/span>/, "") + ' Garden favorite <span class="ic ic-df" data-k="daisy" data-tip="Daisy family (related to ragweed)">✿</span> Daisy family <span class="ic ic-deer" data-k="deer" data-tip="Deer often or sometimes eat this">' + DEER + '</span> Deer eat it <span class="ic ic-cold" data-k="cold" data-tip="Not winter-hardy here: needs winter care">❄</span> Needs winter care <span class="ic ic-tox" data-k="tox" data-tip="Toxic plant">!</span> Toxic plant <span class="ic ic-inv" data-k="inv" data-tip="Can escape the garden: on a Michigan list of plants that spread into natural areas">↔</span> Can escape the garden</span>';
  window.plannerKey = KEY;
  { const tip = document.createElement("div"); tip.id = "ictip"; document.body.appendChild(tip);
    const SEL = ".ic, .cpill, .sunb, .ztip, .dtip, #plan .pl[data-tip]:not(.sel)";
    const place = (x, y) => { const tw = tip.offsetWidth; tip.style.left = Math.max(6, Math.min(window.innerWidth - tw - 6, x - tw / 2)) + "px"; tip.style.top = Math.max(6, y - tip.offsetHeight - 6) + "px"; };
    const show = (el, e) => { if (!el.dataset.tip) { tip.className = ""; return; } tip.textContent = el.dataset.tip; tip.className = "on k-" + el.dataset.k;
      // a painted sun zone is a big area, so its label sits by the pointer instead of above the whole zone
      if (el.classList.contains("ztip") && e) place(e.clientX, e.clientY - 12); else { const r = el.getBoundingClientRect(); place(r.left + r.width / 2, r.top); } };
    // no tips mid-drag or while painting sun, where they would just get in the way
    const quiet = (el, e) => e.buttons || (el.matches(".sunb, .ztip") && (el.closest("#plan.painting") || document.getElementById("plantMenu")));
    document.addEventListener("mouseover", e => { const el = e.target.closest && e.target.closest(SEL); if (el && !quiet(el, e)) show(el, e); else tip.className = ""; });
    document.addEventListener("mousemove", e => { if (!tip.classList.contains("on")) return; const el = e.target.closest && e.target.closest(".ztip"); if (el && !quiet(el, e)) place(e.clientX, e.clientY - 12); });
    document.addEventListener("touchstart", e => { const el = e.target.closest && e.target.closest(".ic, .cpill, .sunb"); if (el) { show(el); clearTimeout(tip.t); tip.t = setTimeout(() => (tip.className = ""), 2000); } }, { passive: true });
    window.addEventListener("scroll", () => (tip.className = ""), true); }

  const ftHalf = v => { const f = Math.round(v / 6) / 2, w = Math.floor(f); return (w || f === w ? w : "") + (f - w ? "½" : ""); };
  const tallWords = p => p.hHi < 18 ? (p.hLo === p.hHi ? p.hHi + " in" : p.hLo + " to " + p.hHi + " in") : (ftHalf(p.hLo) === ftHalf(p.hHi) ? "about " + ftHalf(p.hHi) + " ft" : (p.hLo < 12 ? p.hLo + " in" : ftHalf(p.hLo)) + " to " + ftHalf(p.hHi) + " ft");
  const MO3 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const bloomWords = p => { if (!p.bloom) return "Grown for its leaves"; const m0 = Math.floor(p.bloom[0]), m1 = Math.floor(p.bloom[1] - 0.001); return m0 === m1 ? MO3[m0 - 1] : MO3[m0 - 1] + " to " + MO3[m1 - 1]; };
  const likesWords = p => ({ full: "Full sun", "full,part": "Sun or part shade", part: "Part shade", "part,shade": "Part shade or shade", shade: "Shade", "full,part,shade": "Sun or shade" })[["full", "part", "shade"].filter(z => p.sun.includes(z)).join(",")] || "Any light";
  const plantTip = pl => pl.name + " · " + tallWords(pl) + " tall · " + bloomWords(pl);
  let S, bed, selIdx = -1, extraSel = [], armed = null, hoverId = null, notice = "", noFit = [], lastUnplaced = {}; noFit = [];
  let objSel = -1, objArmed = null, paint = null, pathDraw = null;   // selected object, object waiting to be placed, sun-paint mode {brush, size}

  // A new garden (first visit, Start over) is an empty rectangle with nothing on it; the steps build it up.
  function freshState() {
    return { shape: "rect", dims: {}, freePoly: null, freeView: "border", placements: [], seed: 7, fill: true, view: "codes",
      filter: { q: "", height: "", sun: "", color: "", group: "none" }, bloomFilter: "sel", bloomSort: "start",
      name: "", prefs: { sun: ["full", "part", "shade"], origin: ["nat", "gar"], kinds: ["clump", "fern", "grass", "mat", "bulb", "annual", "shrub"], toxic: true, daisy: true, deer: true, tender: true, invasive: true, v2: true }, waiting: {}, showGrid: true,
      objects: [], sun: { res: 0.5, cells: {} }, sunBase: null, showSun: true, fillMode: "ground", compSkip: [], freeCtrl: null, freeSmooth: true, done: {}, leave: {}, picks: [] };
  }
  // The example garden: the finished border from example-garden.js, put into the same form a saved plan has.
  // The outline is kept the way the outline editor keeps it: a few handles (on its half-foot grid) smoothed with
  // the editor's own curve, so "Edit the outline" opens with easy-to-drag dots. Full sun is the bed's base light;
  // the part shade and shade squares are painted on top of it.
  function exampleState() {
    const E = window.EXAMPLE_GARDEN, cells = {}, rows = E.light.length;
    E.light.forEach((row, k) => { for (let i = 0; i < row.length; i++) { const z = { p: "part", s: "shade" }[row[i]]; if (z) cells[i + "," + (rows - 1 - k)] = z; } });
    return Object.assign(freshState(), { name: E.name, shape: "free", freeCtrl: E.freeCtrl.map(q => q.slice()),
      freePoly: window.Plan.chaikin(E.freeCtrl, 3).map(q => [Math.round(q[0] * 100) / 100, Math.round(q[1] * 100) / 100]),
      objects: E.objects.map(o => Object.assign({}, o)), sun: { res: 0.5, cells }, sunBase: "full",
      placements: E.plants.filter(q => byId[q[0]]).map(q => ({ id: q[0], x: q[1], y: q[2] })),
      done: { name: true, bed: true, objects: true, sun: true, kind: true, avoid: true } });
  }
  function load() { try { const t = localStorage.getItem(LS); return t ? JSON.parse(t) : null; } catch (e) { return null; } }
  let saveT = 0;
  // the first-time lessons (painting the sun, drawing a bed) play once per browser, not once per garden
  const Seen = { key: "pbp.lessonsSeen", all() { try { return JSON.parse(localStorage.getItem(this.key)) || {}; } catch (e) { return {}; } }, has(k) { return !!this.all()[k]; }, clear() { try { localStorage.removeItem(this.key); } catch (e) {} }, set(k) { const a = this.all(); a[k] = 1; try { localStorage.setItem(this.key, JSON.stringify(a)); } catch (e) {} } };
  // If the browser won't keep anything (private window, strict settings, storage full), the planner still
  // works, but the visitor is told once that this garden won't be remembered, and how to keep it anyway.
  let storageTold = false;
  function storageBlocked() {
    if (storageTold) return; storageTold = true;
    setTimeout(() => toast("This browser isn't letting the planner remember your garden (a private window or a strict setting). You can keep working: use Save plan before you close the page.", 9000), 400);
  }
  function save() { track(); clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) { storageBlocked(); } }, 200); }

  // ---------- undo / redo: every saved change to the bed is a step you can go back to ----------
  const HKEYS = ["shape", "dims", "freePoly", "freeCtrl", "freeSmooth", "freeSharp", "freeView", "front", "placements", "objects", "sun", "sunBase", "waiting", "waitAck", "removed"];
  let hist = [], fut = [], hcur = null;
  const snapState = () => JSON.stringify(HKEYS.map(k => S[k] === undefined ? null : S[k]));
  function track() {
    if (!S) return;
    const s = snapState(); if (hcur === null) { hcur = s; return; } if (s === hcur) return;
    hist.push(hcur); if (hist.length > 80) hist.shift(); fut = []; hcur = s; undoUI();
  }
  function undoUI() { const u = $("#btnUndo"), r = $("#btnRedo"); if (u) u.disabled = !hist.length; if (r) r.disabled = !fut.length; }
  function applySnap(snapStr) {
    const v = JSON.parse(snapStr); HKEYS.forEach((k, i) => { S[k] = v[i]; }); normalizeExtras(); hcur = snapStr;
    bed = Geo.buildBed(S); attachExtras(); clearSel(); objSel = -1; objArmed = null; pathDraw = null; armed = null; optMode = "idle"; notice = ""; noFit = [];
    if (sunActive()) { const have = sunInBed(); S.prefs.sun = ["full", "part", "shade"].filter(k => have.has(k)); }   // which plants fit follows the lights on the bed
    fullRender();
  }
  // Loading the example, opening a saved plan and Start over replace the whole garden (name, choices and all),
  // not just the bed. Each is kept as one step holding the whole earlier garden, so Undo really brings it back.
  function swapGarden(build) {
    track(); const old = JSON.stringify(S), n = hist.length;
    if (season != null || seasonTimer) setSeason(0);     // a different garden starts on the everyday look, not on a month
    hcur = null; build();
    hist.length = Math.min(hist.length, n); hist.push({ full: old }); fut = []; hcur = snapState(); undoUI();
  }
  function putGarden(json) {
    const h = hist, f = fut; S = JSON.parse(json); hcur = null;
    const w = document.getElementById("welcome"); if (w) { const o = w.querySelector("#wcOwn"); if (o) o.click(); }
    init(false); renderSteps(); pickerRefresh();
    hist = h; fut = f; hcur = snapState(); save();
  }
  function undo() {
    track(); if (!hist.length) { toast("Nothing to undo."); return; }
    const e = hist.pop();
    if (e && e.full) { fut.push({ full: JSON.stringify(S) }); putGarden(e.full); undoUI(); toast("Undone: your earlier garden is back. Press Redo (Ctrl+Y) to return to the other one.", 4500); return; }
    fut.push(hcur); applySnap(e); undoUI(); toast("Undone. Press Redo (Ctrl+Y) to put it back.");
  }
  function redo() {
    track(); if (!fut.length) { toast("Nothing to redo."); return; }
    const e = fut.pop();
    if (e && e.full) { hist.push({ full: JSON.stringify(S) }); putGarden(e.full); undoUI(); toast("Redone."); return; }
    hist.push(hcur); applySnap(e); undoUI(); toast("Redone.");
  }

  // objects and sun zones: make sure saved plans have them in a usable shape, and hand them to the layout engine
  function normalizeExtras() {
    if (S.done && S.done.kind && S.done.avoid === undefined) S.done.avoid = true;   // plans saved before "Plants to watch out for" became its own step
    S.objects = Array.isArray(S.objects) ? S.objects.filter(o => o && Geo.OBJ[o.t] && isFinite(o.x) && isFinite(o.y) && o.w > 0).map(o => Object.assign({ t: o.t, x: +o.x, y: +o.y, w: +o.w, h: +(o.h || o.w), rot: +(o.rot || 0) }, Array.isArray(o.pts) && o.pts.length >= 2 && o.pts.every(q => Array.isArray(q) && isFinite(q[0]) && isFinite(q[1])) ? { pts: o.pts.map(q => [+q[0], +q[1]]) } : {})) : [];
    if (!S.sun || typeof S.sun !== "object" || !S.sun.cells) S.sun = { res: 0.5, cells: {} };
    S.sun.res = 0.5;
    if (S.sunBase && !["full", "part", "shade"].includes(S.sunBase)) S.sunBase = null;
    // plans saved when the sun step was a checklist: a narrowed list becomes the bed's main light
    if (!S.sunBase && !Object.keys(S.sun.cells).length && S.prefs && Array.isArray(S.prefs.sun) && S.prefs.sun.length && S.prefs.sun.length < 3) S.sunBase = sunBase();
    if (!Array.isArray(S.compSkip)) S.compSkip = [];
    // plans saved before "Leave it" and "My picks" existed have neither: that is normal
    if (!S.leave || typeof S.leave !== "object" || Array.isArray(S.leave)) S.leave = {};
    S.picks = Array.isArray(S.picks) ? [...new Set(S.picks.filter(id => typeof id === "string" && byId[id]))] : [];
    // bed sizes: whatever a plan file says, each one stays within what the size boxes allow
    const sh = Geo.SHAPES[S.shape] || Geo.SHAPES.rect; if (!Geo.SHAPES[S.shape]) S.shape = "rect";
    if (!S.dims || typeof S.dims !== "object") S.dims = {};
    sh.params.forEach(q => { if (S.dims[q.k] == null) return; const v = +S.dims[q.k]; S.dims[q.k] = isFinite(v) ? Math.max(q.min, Math.min(q.max, v)) : q.def; });
  }
  function sunBase() { if (S.sunBase) return S.sunBase; const s = (S.prefs && S.prefs.sun) || []; return s.length === 1 ? s[0] : s.includes("part") ? "part" : s[0] || "part"; }
  function sunActive() { return !!S.sunBase || Object.keys(S.sun.cells).length > 0; }
  function zoneAt(x, y) { if (!sunActive()) return null; const r = S.sun.res; return S.sun.cells[Math.floor(x / r) + "," + Math.floor(y / r)] || sunBase(); }
  function zonesPresent() { const z = new Set([sunBase()]); Object.keys(S.sun.cells).forEach(k => z.add(S.sun.cells[k])); return z; }
  function attachExtras() { if (!bed) return; bed.objects = S.objects; bed.lightAt = zoneAt; bed.lightZones = () => (sunActive() ? zonesPresent() : null); }
  // plants (by index) standing in light that doesn't suit them
  function lightBadIdx() {
    if (!sunActive()) return [];
    const zs = zonesPresent(), out = [];
    S.placements.forEach((p, i) => { const pl = byId[p.id]; if (p.c || !pl.sun.some(z => zs.has(z))) return; if (!pl.sun.includes(zoneAt(p.x, p.y))) out.push(i); });
    return out;
  }
  // Plants sorted into 2 ft buckets, so "who is near this spot?" looks at a handful of plants instead of the
  // whole bed (which is what made big beds slow). Holds indexes into the list it was built from; move(i)
  // keeps it right when a plant is shifted. Groundcover carpet plants are left out unless asked for.
  function plantGrid(P, withCarpet) {
    const C = 2, cells = new Map(), at = new Array(P.length), key = (x, y) => (Math.floor(x / C) + 2048) * 4096 + Math.floor(y / C) + 2048;
    let maxSp = 0;
    const put = i => { const k = key(P[i].x, P[i].y), c = cells.get(k); at[i] = k; if (c) c.push(i); else cells.set(k, [i]); };
    P.forEach((p, i) => { if (p.c && !withCarpet) return; put(i); const s = Geo.spFt(byId[p.id]); if (s > maxSp) maxSp = s; });
    return {
      maxSp,
      // call fn(index) for every plant in the buckets within `reach` feet of x,y (no particular order)
      each(x, y, reach, fn) {
        const x0 = Math.floor((x - reach) / C), x1 = Math.floor((x + reach) / C), y0 = Math.floor((y - reach) / C), y1 = Math.floor((y + reach) / C);
        for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) { const c = cells.get((cx + 2048) * 4096 + cy + 2048); if (c) for (let i = 0; i < c.length; i++) fn(c[i]); }
      },
      move(i) { const k = key(P[i].x, P[i].y); if (k === at[i] || at[i] === undefined) return; const c = cells.get(at[i]); c.splice(c.indexOf(i), 1); put(i); },
      // indexes of the plants within `reach` feet of x,y (and a few just beyond), lowest first
      near(x, y, reach) {
        const out = [], x0 = Math.floor((x - reach) / C), x1 = Math.floor((x + reach) / C), y0 = Math.floor((y - reach) / C), y1 = Math.floor((y + reach) / C);
        for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) { const c = cells.get((cx + 2048) * 4096 + cy + 2048); if (c) for (let i = 0; i < c.length; i++) out.push(c[i]); }
        return out.sort((a, b) => a - b);
      }
    };
  }
  let dragOrig = null;   // where every plant stood when the current drag on the bed plan began
  // ---------- making room: neighbors step aside for a plant ----------
  // Starting from where every plant was (orig), the plants in `fixed` stay where they are and any plant they
  // crowd steps out of the way, and so on outward, but only as far as needed. Plants that were never crowded
  // stay exactly where they were, so while dragging, neighbors slide back once the plant moves past them.
  // Pushed plants stay inside the bed, off objects and in light that suits them; locked plants never move.
  // Returns the indexes of plants whose spot changed since the last call.
  function makeRoom(fixed, orig) {
    const P = S.placements, before = P.map(p => [p.x, p.y]);
    P.forEach((p, i) => { if (!fixed.has(i) && orig[i]) { p.x = orig[i].x; p.y = orig[i].y; } });
    const blocks = (S.objects || []).map(Geo.objBlock).filter(Boolean), zs = sunActive() ? zonesPresent() : null;
    const spv = P.map(p => Geo.spFt(byId[p.id])), dorm = P.map(p => !!byId[p.id].dormant), sp = i => spv[i];
    const G = plantGrid(P);
    const can = i => !fixed.has(i) && !P[i].lock && !P[i].c;
    const okAt = (i, x, y) => {
      const r = sp(i) / 2, pl = byId[P[i].id];
      if (!Geo.pip(bed.poly, x, y) || Geo.edgeDist(bed.poly, x, y) < r * 0.5) return false;
      for (const b of blocks) if (Geo.objDist(b, x, y) < r * 0.6) return false;
      if (zs && pl.sun && pl.sun.some(z => zs.has(z))) {      // never push a plant out of light it likes
        const was = orig[i] ? zoneAt(orig[i].x, orig[i].y) : null;
        if (pl.sun.includes(was) && !pl.sun.includes(zoneAt(x, y))) return false;
      }
      return true;
    };
    const need = (i, j) => (spv[i] + spv[j]) / 2 * (dorm[i] !== dorm[j] ? 0.3 : 0.85);
    const active = new Set(fixed);
    for (let it = 0; it < 24; it++) {
      let any = false;
      for (const a of [...active]) {
        if (P[a].c) continue;
        // only the plants close enough to crowd a, lowest index first (the same order as going through them all)
        const reachA = (spv[a] + G.maxSp) / 2 * 0.85 + 0.01;
        let list = G.near(P[a].x, P[a].y, reachA), at = 0;
        while (at < list.length) {
          const j = list[at++];
          if (j === a) continue;
          const dx = P[j].x - P[a].x, dy = P[j].y - P[a].y, d = Math.hypot(dx, dy), n = need(a, j);
          if (d >= n - 1e-3) continue;
          const m = can(j) ? j : can(a) ? a : -1; if (m < 0) continue;
          let ux = m === j ? dx : -dx, uy = m === j ? dy : -dy, L = Math.hypot(ux, uy);
          if (L < 1e-6) { ux = 1; uy = 0; L = 1; }
          ux /= L; uy /= L;
          const step = n - d + 0.02;
          for (const rot of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {   // straight away first, then angled, to slip past edges and objects
            const c = Math.cos(rot), s = Math.sin(rot), x = P[m].x + (ux * c - uy * s) * step, y = P[m].y + (ux * s + uy * c) * step;
            if (okAt(m, x, y)) {
              P[m].x = x; P[m].y = y; G.move(m); active.add(m); any = true;
              if (m === a) { list = G.near(P[a].x, P[a].y, reachA).filter(k => k > j); at = 0; }   // a itself stepped aside: look again from where it stands now
              break;
            }
          }
        }
      }
      if (!any) break;
    }
    const out = []; P.forEach((p, i) => { if (p.x !== before[i][0] || p.y !== before[i][1]) out.push(i); });
    return out;
  }
  // the best open spot for plant k inside sun zone z: as little crowding as possible, close to where the plant
  // was, at the right depth for its height
  function bestSpotIn(k, z) {
    const P = S.placements, q = P[k], pl = byId[q.id], r = Geo.spFt(pl) / 2;
    const blocks = (S.objects || []).map(Geo.objBlock).filter(Boolean), t = Geo.depthTargets(selected())[q.id];
    const bb = bed.bb, st = Math.max(0.25, r / 2);
    let best = null, bs = 1e9;
    for (let x = bb.x0 + st / 2; x < bb.x0 + bb.w; x += st) for (let y = bb.y0 + st / 2; y < bb.y0 + bb.h; y += st) {
      if (zoneAt(x, y) !== z || !Geo.pip(bed.poly, x, y) || Geo.edgeDist(bed.poly, x, y) < r * 0.75) continue;
      if (blocks.some(b => Geo.objDist(b, x, y) < r * 0.7)) continue;
      let crowd = 0;
      P.forEach((o, j) => {
        if (j === k || o.c) return;
        const B = byId[o.id], n = (Geo.spFt(pl) + Geo.spFt(B)) / 2 * (!!pl.dormant !== !!B.dormant ? 0.3 : 0.85), d = Math.hypot(o.x - x, o.y - y);
        if (d < n) crowd += (n - d) * (o.lock ? 4 : 1);
      });
      const sc = crowd * 4 + Math.hypot(x - q.x, y - q.y) * 0.15 + (t != null && bed.depth ? Math.abs(bed.depth(x, y) - t) * 2 : 0);
      if (sc < bs) { bs = sc; best = [x, y]; }
    }
    return best;
  }
  const ZONE_WORD = { full: "full sun", part: "part shade", shade: "shade" };
  // a plant's row dragged into another sun section of the Garden Timeline: move those plants into that light on
  // the bed plan, and let their new neighbors step aside
  function moveToZone(id, from, to) {
    const pl = byId[id]; notice = ""; noFit = [];
    S.placements = S.placements.filter(q => !q.c);
    const idxs = S.placements.map((q, i) => i).filter(i => S.placements[i].id === id && zoneAt(S.placements[i].x, S.placements[i].y) === from);
    const locked = idxs.filter(i => S.placements[i].lock).length;
    let moved = 0, failed = 0;
    idxs.filter(i => !S.placements[i].lock).forEach(k => {
      const spot = bestSpotIn(k, to); if (!spot) { failed++; return; }
      const orig = S.placements.map(p => ({ x: p.x, y: p.y }));
      S.placements[k].x = spot[0]; S.placements[k].y = spot[1];
      makeRoom(new Set([k]), orig); moved++;
    });
    recarpet(); refresh();
    const n = moved > 1 ? moved + " " : "";
    let msg = moved ? `Moved ${n}${pl.name} into ${ZONE_WORD[to]}. Nearby plants stepped aside to make room.` : `There's no open spot in ${ZONE_WORD[to]} for ${pl.name}.`;
    if (moved && !pl.sun.includes(to)) msg += ` ${pl.name} doesn't like that light, though.`;
    if (failed && moved) msg += ` ${failed} couldn't fit.`;
    if (locked) msg += ` ${locked} locked ${locked > 1 ? "ones stay" : "one stays"} put.`;
    toast(msg, 4000);
  }
  // dragging a plant's row between the sun sections of the Garden Timeline
  let rowDrag = null, eatRowClick = 0;
  function rowDragDown(e, r, p, zone) {
    if (e.button !== 0 || e.target.closest("button, a")) return;
    rowDrag = { r, p, zone, sx: e.clientX, sy: e.clientY, on: false, id: e.pointerId };
    const move = ev => {
      if (!rowDrag || ev.pointerId !== rowDrag.id) return;
      if (!rowDrag.on) {
        if (Math.hypot(ev.clientX - rowDrag.sx, ev.clientY - rowDrag.sy) < 6) return;
        rowDrag.on = true;
        const gh = document.createElement("div"); gh.className = "rowghost";
        gh.innerHTML = r.querySelector(".lab").innerHTML; document.body.appendChild(gh); rowDrag.gh = gh;
        r.classList.add("dragsrc"); document.body.classList.add("rowdragging");
        document.querySelectorAll("#bloomRows .zone-head").forEach(h => h.classList.toggle("zok", p.sun.includes(h.dataset.zone)));
        $("#bloomRows").classList.add("tl-drag");
      }
      ev.preventDefault();
      rowDrag.gh.style.left = ev.clientX + 12 + "px"; rowDrag.gh.style.top = ev.clientY + 8 + "px";
      const under = document.elementFromPoint(ev.clientX, ev.clientY), hit = under && under.closest("#bloomRows [data-zone]"), z = hit ? hit.dataset.zone : null;
      rowDrag.over = z;
      document.querySelectorAll("#bloomRows [data-zone]").forEach(el => el.classList.toggle("zhover", !!z && el.dataset.zone === z && z !== rowDrag.zone));
    };
    const up = ev => {
      document.removeEventListener("pointermove", move); document.removeEventListener("pointerup", up); document.removeEventListener("pointercancel", up);
      const d = rowDrag; rowDrag = null; if (!d || !d.on) return;
      eatRowClick = Date.now();
      if (d.gh) d.gh.remove();
      document.body.classList.remove("rowdragging"); $("#bloomRows").classList.remove("tl-drag");
      document.querySelectorAll("#bloomRows .zhover, #bloomRows .zok, #bloomRows .dragsrc").forEach(el => el.classList.remove("zhover", "zok", "dragsrc"));
      if (ev.type === "pointerup" && d.over && d.over !== d.zone) moveToZone(d.p.id, d.zone, d.over);
    };
    document.addEventListener("pointermove", move, { passive: false }); document.addEventListener("pointerup", up); document.addEventListener("pointercancel", up);
  }
  // how much of the bed the objects take up (trees only count their trunk)
  const polyLen = P => P.reduce((s, q, i) => s + (i ? Math.hypot(q[0] - P[i - 1][0], q[1] - P[i - 1][1]) : 0), 0);
  function objArea() { return S.objects.reduce((a, o) => a + (o.t === "tree" ? Math.PI * Geo.trunkR(o) ** 2 : o.t === "path" ? (o.pts ? o.w * polyLen(Geo.pathPts(o)) : o.w * o.h) : o.t === "rock" ? Math.PI * o.w * o.h / 4 : Math.PI * o.w * o.w / 4), 0); }
  const plantBed = () => Object.assign({}, bed, { area: Math.max(bed.area * 0.3, bed.area - objArea()) });
  // touch screens: no "click", no keyboard shortcuts, no double-click in messages
  const touchMsg = m => tapWords(String(m).replace(/ \(Ctrl\+[A-Z]\)/g, "").replace(/ \(or double-click\)/g, ""));
  function toast(msg, ms) { if (TOUCH) msg = touchMsg(msg); const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), ms || Math.max(2600, 1200 + msg.length * 45)); }
  $("#toast").addEventListener("click", () => { clearTimeout(toast.t); $("#toast").classList.remove("on"); });
  // people who asked their device for less motion get plain jumps instead of smooth scrolling
  const SMOOTH = () => (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
  // A "do this first" note shown right beside the thing it is about (an element, or a spot { x, y } on screen),
  // and the thing to click next (`light`) flashes. It leaves by itself, or with the next click or key.
  function nudge(msg, at, light, ms) {
    nudgeOff();
    const r = at && at.getBoundingClientRect ? at.getBoundingClientRect() : at ? { left: at.x, right: at.x, top: at.y, bottom: at.y, width: 0 } : null;
    if (!r || (at.getBoundingClientRect && !at.offsetParent)) { toast(msg, ms); return; }
    const n = document.createElement("div"); n.className = "nudge"; n.id = "nudge"; n.setAttribute("role", "status"); n.textContent = msg;
    document.body.appendChild(n);
    const w = n.offsetWidth, h = n.offsetHeight, cx = (r.left + r.right) / 2, below = r.bottom + h + 14 < innerHeight;
    const left = Math.max(8, Math.min(innerWidth - w - 8, cx - Math.min(40, w / 2)));
    n.style.left = Math.round(left) + "px"; n.style.top = Math.round(below ? r.bottom + 10 : r.top - h - 10) + "px";
    n.classList.add(below ? "below" : "above"); n.style.setProperty("--ax", Math.round(Math.max(14, Math.min(w - 14, cx - left))) + "px");
    const lit = light === undefined ? (at.getBoundingClientRect ? at : null) : light;
    if (lit) { lit.classList.add("nudged"); nudge.lit = lit; }
    nudge.t = setTimeout(nudgeOff, ms || 4200);
    setTimeout(() => { if (document.contains(n)) { document.addEventListener("pointerdown", nudgeOff, { once: true, capture: true }); document.addEventListener("keydown", nudgeOff, { once: true, capture: true }); } }, 250);
  }
  // where the last click or tap landed, so a note about it can appear right there
  let lastPt = null;
  document.addEventListener("pointerdown", e => { lastPt = { x: e.clientX, y: e.clientY }; }, true);
  const nudgeHere = msg => nudge(msg, lastPt || undefined, null);
  function nudgeOff() { clearTimeout(nudge.t); const n = document.getElementById("nudge"); if (n) n.remove(); if (nudge.lit) { nudge.lit.classList.remove("nudged"); nudge.lit = null; } document.removeEventListener("pointerdown", nudgeOff, true); document.removeEventListener("keydown", nudgeOff, true); }

  // counts include plants that are chosen but didn't fit in the bed ("waiting"), so they stay on the shopping list
  function counts(real) { const c = {}; S.placements.forEach(p => { if (real && p.c) return; c[p.id] = (c[p.id] || 0) + 1; }); const w = S.waiting || {}; Object.keys(w).forEach(id => { if (byId[id] && w[id] > 0) c[id] = (c[id] || 0) + w[id]; }); return c; }
  // plans saved before spring bulbs and the deer option existed: turn the new choices on
  function migratePrefs(raw) { const pr = S.prefs; if (Array.isArray(pr.kinds) && !pr.v3) { if (!pr.kinds.includes("annual")) pr.kinds.push("annual"); pr.v3 = true; }
    if (Array.isArray(pr.kinds) && !pr.v4) { if (!pr.kinds.includes("shrub")) pr.kinds.push("shrub"); pr.v4 = true; }   // shrubs arrived: on for every saved garden   // annuals arrived: on for every saved garden
    if (!(raw && raw.v2)) { if (Array.isArray(pr.kinds) && !pr.kinds.includes("bulb")) pr.kinds.push("bulb"); if (pr.deer == null) pr.deer = true; pr.v2 = true; } if (pr.tender == null) pr.tender = false; if (pr.invasive == null) pr.invasive = true; }
  function cleanWaiting(w) { const o = {}; if (w && typeof w === "object") Object.keys(w).forEach(k => { const n = Math.floor(+w[k]); if (byId[k] && n > 0 && n < 500) o[k] = n; }); return o; }
  function placedCounts() { const c = {}; S.placements.forEach(p => { c[p.id] = (c[p.id] || 0) + 1; }); return c; }
  const waitTotal = () => Object.keys(S.waiting || {}).reduce((s, k) => s + (S.waiting[k] > 0 ? S.waiting[k] : 0), 0);
  function addWaiting(id, n) { S.waiting = S.waiting || {}; S.waiting[id] = (S.waiting[id] || 0) + n; S.waitAck = false; }
  // the groundcover used for the carpet: the smallest chosen filler plant that is also chosen on purpose
  function fillerId() {
    const rc = counts(true);
    const cand = PL.filter(p => p.filler && rc[p.id] > 0).sort((a, b) => a.spacing - b.spacing)[0];
    return cand ? cand.id : null;
  }
  function recarpet() { /* filler is now added only by the Fill the gaps button */ }
  function isGroundcover(p) { return !!p.c || !!(byId[p.id] && byId[p.id].filler); }
  // every selected plant: the main one plus any added with shift/ctrl
  function selAll() { const out = []; [selIdx].concat(extraSel).forEach(i => { if (i >= 0 && S.placements[i] && !out.includes(i)) out.push(i); }); return out; }
  // "Select more plants" (from a plant's menu) makes every tap add or remove a plant, for touch screens
  // where there's no Ctrl or Shift key. It ends with Done, Esc, or when nothing is selected any more.
  let multiTap = false;
  function clearSel() { selIdx = -1; extraSel = []; multiTap = false; }
  // Shift-click (or "Select all ..." in the menu): add every plant of that kind to what's picked; if they're all
  // picked already, take them all out again
  const sameKind = i => S.placements.map((q, j) => (q.id === S.placements[i].id && !q.c ? j : -1)).filter(j => j >= 0);
  function selectKind(i) {
    if (!S.placements[i]) return;
    const kind = sameKind(i), cur = selAll();
    const next = kind.every(j => cur.includes(j)) ? cur.filter(j => !kind.includes(j)) : cur.concat(kind.filter(j => !cur.includes(j)));
    const first = next.includes(i) ? i : next[next.length - 1];
    selIdx = first === undefined ? -1 : first; extraSel = next.filter(j => j !== selIdx);
    if (selIdx >= 0) optMode = "idle";
  }
  // kinds of plant in the current selection, and selecting every planted one of some kinds
  const selIds = () => { const s = []; selAll().forEach(i => { const id = S.placements[i] && S.placements[i].id; if (id && !s.includes(id)) s.push(id); }); return s; };
  // pick exactly these plants on the bed plan (the "Select them" buttons in the notes under the plan)
  function selectIdx(idx) { idx = idx.filter(i => S.placements[i]); selIdx = idx.length ? idx[0] : -1; extraSel = idx.slice(1); multiTap = false; objSel = -1; if (selIdx >= 0) optMode = "idle"; renderPlan(); }
  function selectIds(ids) {
    const idx = []; S.placements.forEach((p, i) => { if (ids.includes(p.id)) idx.push(i); });
    selIdx = idx.length ? idx[0] : -1; extraSel = idx.slice(1); if (selIdx >= 0) optMode = "idle";
  }
  // click in the bloom chart or Small to big: highlight that plant; Shift or Ctrl adds or removes it from the highlight
  function pickFromChart(id, add) {
    let ids = selIds();
    if (add) ids = ids.includes(id) ? ids.filter(x => x !== id) : ids.concat(id);
    else ids = ids.length === 1 && ids[0] === id ? [] : [id];
    if (ids.length && !S.placements.some(p => ids.includes(p.id))) toast("That plant doesn't fit in the bed yet, so there is nothing to highlight on the plan.");
    selectIds(ids); renderPlan();
  }
  const HLK = ["inv", "tox", "cold", "deer", "daisy", "nat", "gar"];   // a selected row takes the color of the last mark in its pack
  function hlKind(p) { return p.invasive ? "inv" : p.toxic && p.toxic.length ? "tox" : p.id && window.isTender(p) ? "cold" : deerEats(p) ? "deer" : p.fam === "daisy" ? "daisy" : p.native ? "nat" : "gar"; }
  window.plannerHlKind = hlKind;
  function markSel() { const ids = selIds(); document.querySelectorAll(".brow,.ocol,#shop tr[data-id]").forEach(e => { const on = ids.includes(e.dataset.id); e.classList.toggle("sel", on); HLK.forEach(k => e.classList.remove("hl-" + k)); if (on) { const p = PL.find(x => x.id === e.dataset.id); if (p) e.classList.add("hl-" + hlKind(p)); } }); }
  function stripFiller() { S.placements = S.placements.filter(p => !isGroundcover(p)); selIdx = -1; }
  function selected() { const c = counts(); return PL.filter(p => c[p.id] > 0); }

  // ---------- layout actions ----------
  // Above this many plants the bed counts as big: Suggest a planting and Re-arrange then lay the bed out once
  // and finish it plant by plant, instead of laying the whole bed out again for every small change.
  const BIG_BED = 150;
  // Long jobs (Suggest a planting, Re-arrange) run in short turns so the page never locks up. Nothing else can
  // be clicked while one runs; if it takes more than a moment, a progress box says what is happening.
  const Work = {
    on: false, t0: 0, last: 0, shown: false, log: [],   // log: what each turn was and how long the one before it took (for the timing tests)
    start(title, showNow) {
      this.on = true; this.t0 = this.last = this.mark = performance.now(); this.shown = false; this.log = []; this.far = 0;
      $("#busyTitle").textContent = title; $("#busyText").textContent = "Starting"; $("#busyBar").style.width = "3%";
      $("#busy").classList.add("on", "quiet");
      if (showNow) this.show();
    },
    show() { this.shown = true; $("#busy").classList.remove("quiet"); },
    // say how far along the job is and let the page breathe; resolves at once when called again too soon
    step(frac, msg) {
      const now = performance.now();
      this.log.push([Math.round(now - this.mark), msg || ""]); this.mark = now;
      if (msg) $("#busyText").textContent = msg;
      if (frac != null) { this.far = frac = Math.max(this.far || 0, frac); $("#busyBar").style.width = Math.round(Math.max(3, Math.min(100, frac * 100))) + "%"; }   // the bar never runs backwards
      if (!this.shown && now - this.t0 > 350) this.show();
      if (now - this.last < 50) return Promise.resolve();
      return new Promise(res => { let done = false; const go = () => { if (!done) { done = true; this.last = performance.now(); res(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 60); });
    },
    end() { this.on = false; $("#busy").classList.remove("on", "quiet"); }
  };
  // Runs a pausable job (one of the ...Steps functions below) in short turns: whenever about a twentieth of a
  // second has gone by, the progress box is brought up to date and the page gets a moment to breathe.
  async function inTurns(job, frac, msg) {
    let r;
    while (!(r = job.next()).done) { if (performance.now() - Work.last >= 50) await Work.step(frac, msg); }
    return r.value;
  }
  function relayout(seedBump, items, noSort) { const g = relayoutSteps(seedBump, items, noSort); while (!g.next().done); }
  function* relayoutSteps(seedBump, items, noSort) {
    const c = counts(true);
    items = items || PL.filter(p => c[p.id] > 0).map(p => ({ plant: p, n: c[p.id] }));
    if (seedBump) S.seed = (S.seed * 7 + 13) % 100000;
    // locked plants keep their spot; only the rest get laid out again
    S.placements.forEach(p => { if (p.lock && !Geo.pip(bed.poly, p.x, p.y)) delete p.lock; });   // a locked plant left outside a reshaped bed is set free
    const locked = S.placements.filter(p => p.lock && !p.c), lockedCount = {};
    locked.forEach(p => { lockedCount[p.id] = (lockedCount[p.id] || 0) + 1; });
    const avoidPlants = []; const seen = {}; locked.forEach(p => { if (!seen[p.id]) { seen[p.id] = 1; avoidPlants.push(byId[p.id]); } });
    const remaining = items.map(it => ({ plant: it.plant, n: it.n - (lockedCount[it.plant.id] || 0), zones: it.zones })).filter(it => it.n > 0);
    if (!remaining.length) { S.placements = locked; S.waiting = {}; notice = ""; noFit = []; lastUnplaced = {}; selIdx = -1; return; }
    setZoneTargets(remaining.map(it => it.plant).concat(avoidPlants));
    // try several arrangements and keep the one that fits the most plants
    // (a big bed has room to spare for the odd plant, and each try takes longer, so it gets fewer tries)
    const many = remaining.reduce((s, it) => s + it.n, 0), tries = many <= BIG_BED ? 8 : many <= 300 ? 4 : many <= 600 ? 2 : 1;
    let r = null, seed = S.seed;
    for (let t = 0; t < tries; t++) {
      const cand = yield* Geo.autoLayoutSteps(bed, remaining, seed, { fill: false, avoid: locked, avoidPlants }), miss = Object.keys(cand.unplaced).reduce((s, k) => s + cand.unplaced[k], 0);
      if (!r || miss < r.miss) { r = cand; r.miss = miss; r.seed = seed; }
      if (!miss) break;
      seed = (seed * 31 + 17) % 100000;
    }
    S.seed = r.seed;
    S.placements = locked.concat(r.placements); selIdx = -1;
    // painted sun zones: give any plant that still landed in the wrong light one more try somewhere that suits it
    // painted sun zones: any plant still in the wrong light gets one more try somewhere that suits it; if there's
    // no room in its light, it waits on the shopping list instead of going in the wrong spot
    lightBadIdx().map(i => S.placements[i]).forEach(pl => {
      if (pl.lock || moveToLight(pl)) return;
      S.placements.splice(S.placements.indexOf(pl), 1); r.unplaced[pl.id] = (r.unplaced[pl.id] || 0) + 1;
    });
    if (!noSort) heightSort();   // (a big bed sorts by height as its own step, so the page can breathe in between)
    lastUnplaced = r.unplaced;
    const missing = Object.keys(r.unplaced).reduce((s, k) => s + r.unplaced[k], 0);
    const before = waitTotal(); S.waiting = Object.assign({}, r.unplaced); if (missing && missing !== before) S.waitAck = false;
    notice = ""; noFit = [];
  }
  // Where each plant should sit front to back, by sun zone: plants that can grow in a zone are ranked by height
  // among themselves and spread over that zone's own front-to-back range (a shade zone that only covers the
  // back half of the bed still gets its short plants in front and tall ones behind). Without zones, the whole
  // bed is one range. Sets bed.targetAt for the layout engine and for heightSort.
  function setZoneTargets(plants) {
    if (!bed || !bed.depth) return;
    if (!sunActive() || !plants.length) { bed.targetAt = null; return; }
    const zs = zonesPresent(), bb = bed.bb, depths = {};
    for (let x = bb.x0 + 0.25; x < bb.x0 + bb.w; x += 0.5) for (let y = bb.y0 + 0.25; y < bb.y0 + bb.h; y += 0.5) {
      if (!Geo.pip(bed.poly, x, y)) continue; const z = zoneAt(x, y); (depths[z] = depths[z] || []).push(bed.depth(x, y));
    }
    const R = {};
    zs.forEach(z => {
      const d = (depths[z] || []).sort((p, q) => p - q); if (!d.length) return;
      const lo = d[Math.floor(d.length * 0.05)], hi = d[Math.min(d.length - 1, Math.floor(d.length * 0.95))];
      const fits = plants.filter(p => !p.sun || !p.sun.some(s => zs.has(s)) || p.sun.includes(z)), hs = fits.map(Geo.hMean);
      R[z] = { lo, hi, hmin: Math.min(...hs), hmax: Math.max(...hs) };
    });
    bed.targetAt = (id, x, y, fallback) => {
      const r = R[zoneAt(x, y)], p = byId[id]; if (!r || !p || !isFinite(r.hmin)) return fallback;
      const t = r.hmax > r.hmin ? (Geo.hMean(p) - r.hmin) / (r.hmax - r.hmin) : 0.5;
      return r.lo + (r.hi - r.lo) * (0.1 + 0.8 * t);
    };
  }
  function heightWrong() {
    if (!bed || !bed.depth) return 0;
    const P = S.placements.filter(q => !q.c), h = q => Geo.hMean(byId[q.id]), sp = q => Geo.spFt(byId[q.id]);
    let n = 0;
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j];
      if (Math.abs(h(a) - h(b)) < 10 || Math.hypot(a.x - b.x, a.y - b.y) > (sp(a) + sp(b)) / 2 * 1.6) continue;
      const [tl, sh] = h(a) > h(b) ? [a, b] : [b, a];
      if (bed.depth(tl.x, tl.y) - bed.depth(sh.x, sh.y) < -0.05) n++;
    }
    return n;
  }
  // A stronger height pass, run once at the end of Re-arrange and Suggest a planting: for each taller plant that
  // stands in front of a shorter neighbor, swap the two and let the plants around them step aside (the same
  // push as dragging). The swap is kept only if the bed as a whole ends up better ordered by height, with no
  // new crowding and nobody in the wrong light.
  // budget: how many swaps to try this time (a big bed is polished in several short turns). Returns true when
  // the budget ran out before the bed was settled.
  function heightPolish(budget) { const g = heightPolishSteps(budget); let r; while (!(r = g.next()).done); return r.value; }
  function* heightPolishSteps(budget) {
    if (!bed || !bed.depth) return false;
    budget = budget || 400;
    const P = S.placements, t = Geo.depthTargets(selected()), zs = sunActive() ? zonesPresent() : null;
    const h = i => Geo.hMean(byId[P[i].id]), sp = i => Geo.spFt(byId[P[i].id]);
    const want = i => { const f = t[P[i].id] != null ? t[P[i].id] : 0.5; return bed.targetAt ? bed.targetAt(P[i].id, P[i].x, P[i].y, f) : f; };
    const total = () => { let s = 0; P.forEach((q, i) => { if (!q.c) s += Math.abs(bed.depth(q.x, q.y) - want(i)); }); return s; };
    const lightOk = i => { const pl = byId[P[i].id]; return !zs || !pl.sun || !pl.sun.some(z => zs.has(z)) || pl.sun.includes(zoneAt(P[i].x, P[i].y)); };
    const wrongPairs = () => {
      const out = [];
      for (let i = 0; i < P.length; i++) for (let j = 0; j < P.length; j++) {
        if (i === j || P[i].c || P[j].c || P[i].lock || P[j].lock || P[i].id === P[j].id || h(i) - h(j) < 10) continue;
        if (Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y) > (sp(i) + sp(j)) / 2 * 1.8) continue;
        const dd = bed.depth(P[i].x, P[i].y) - bed.depth(P[j].x, P[j].y);   // i is the taller one
        if (dd < -0.04) out.push([i, j, dd]);
      }
      return out.sort((a, b) => a[2] - b[2]);
    };
    let tries = 0, base = total(), baseO = overlapPairs().length;   // how well ordered and how crowded the bed is now; measured again only after a swap is kept
    for (let pass = 0; pass < 6 && tries < budget; pass++) {
      let any = false;
      for (const [i, j] of wrongPairs()) {
        if (++tries > budget) break;
        yield;
        const snap = P.map(q => ({ x: q.x, y: q.y }));
        P[i].x = snap[j].x; P[i].y = snap[j].y; P[j].x = snap[i].x; P[j].y = snap[i].y;
        if (lightOk(i) && lightOk(j)) {
          makeRoom(new Set([i, j]), snap);
          const now = total();
          if (now < base - 0.03) { const nowO = overlapPairs().length; if (nowO <= baseO) { any = true; base = now; baseO = nowO; continue; } }
        }
        P.forEach((q, k) => { q.x = snap[k].x; q.y = snap[k].y; });
      }
      if (!any) return false;
    }
    return tries >= budget;
  }
  // the same polish for a big bed, in short turns
  async function heightPolishBig(f0, f1) {
    for (let r = 0; r < 4; r++) { const f = f0 + (f1 - f0) * r / 4, msg = "Putting short plants in front and tall ones behind"; await Work.step(f, msg); if (!(await inTurns(heightPolishSteps(100), f, msg))) break; }
  }
  // Height order: after a layout, swap pairs of plants whenever that puts the taller one farther back (and the
  // shorter one farther forward), as long as both still sit in light they like, stay inside the bed, off
  // objects and properly spaced. A small pull keeps each plant near others of its kind, so drifts hold together.
  function heightSort() { const g = heightSortSteps(); while (!g.next().done); }
  function* heightSortSteps() {
    if (!bed || !bed.depth) return;
    const P = S.placements, idx = P.map((q, i) => i).filter(i => !P[i].c && !P[i].lock), t = Geo.depthTargets(selected());
    const blocks = (S.objects || []).map(Geo.objBlock).filter(Boolean), zs = sunActive() ? zonesPresent() : null;
    // Swapping never invents a new spot: plants only trade the spots they already stand on. So everything
    // about a spot (how deep it is, its light, how far from the edge and from objects, which spots are near)
    // is worked out once and remembered, and each plant only keeps track of which spot it is on.
    const n = P.length, spv = P.map(q => Geo.spFt(byId[q.id])), dorm = P.map(q => !!byId[q.id].dormant);
    const X = P.map(q => q.x), Y = P.map(q => q.y), spot = P.map((q, i) => i), who = P.map((q, i) => i);   // spot[i]: where plant i stands; who[k]: the plant on spot k
    const memo = fn => { const v = new Array(n); return k => (v[k] === undefined ? (v[k] = fn(k)) : v[k]); };
    const sDepth = memo(k => bed.depth(X[k], Y[k])), sZone = memo(k => zoneAt(X[k], Y[k]));
    const sEdge = memo(k => (Geo.pip(bed.poly, X[k], Y[k]) ? Geo.edgeDist(bed.poly, X[k], Y[k]) : -1));
    const sObj = memo(k => { let m = Infinity; for (const b of blocks) m = Math.min(m, Geo.objDist(b, X[k], Y[k])); return m; });
    const G = plantGrid(P), sNear = memo(k => G.near(X[k], Y[k], (G.maxSp + G.maxSp) / 2 * 0.74 + 0.01));
    // how far each kind of plant is from its right depth on each spot
    const dcBy = {}, dcOf = P.map(q => dcBy[q.id] || (dcBy[q.id] = new Float64Array(n).fill(NaN)));
    const depthCost = (i, k) => {
      let v = dcOf[i][k];
      if (v !== v) { const f = t[P[i].id] != null ? t[P[i].id] : 0.5; v = dcOf[i][k] = Math.abs(sDepth(k) - (bed.targetAt ? bed.targetAt(P[i].id, X[k], Y[k], f) : f)); }
      return v;
    };
    // distance from spot k to the nearest other plant of plant i's kind, beyond a comfortable gap
    const kinOf = {}; P.forEach((q, j) => { if (!q.c) (kinOf[q.id] = kinOf[q.id] || []).push(j); });
    // For each kind and spot, the nearest two plants of that kind are remembered until one of that kind moves
    // (two, so a plant can leave itself out). Many plants ask about the same spots, so this saves most of the work.
    const kver = {}, kc = {};
    const kin = (i, k) => {
      const id = P[i].id, L = kinOf[id];
      if (L.length < 2) return 0;
      const ver = kver[id] || 0; let c = kc[id];
      if (!c) c = kc[id] = { ver, has: new Uint8Array(n), d1: new Float64Array(n), d2: new Float64Array(n), j1: new Int32Array(n) };
      if (c.ver !== ver) { c.ver = ver; c.has.fill(0); }
      if (!c.has[k]) {
        const x = X[k], y = Y[k]; let d1 = Infinity, d2 = Infinity, j1 = -1;
        for (let u = 0; u < L.length; u++) { const j = L[u], d = Math.hypot(P[j].x - x, P[j].y - y); if (d < d1) { d2 = d1; d1 = d; j1 = j; } else if (d < d2) d2 = d; }
        c.has[k] = 1; c.d1[k] = d1; c.d2[k] = d2; c.j1[k] = j1;
      }
      const m = c.j1[k] === i ? c.d2[k] : c.d1[k];
      return m === Infinity ? 0 : Math.max(0, m - spv[i] * 1.5);
    };
    // a plant's "kin" number on its own spot is remembered until a plant of its kind moves
    const ownV = new Array(n), ownAt = new Array(n);
    const own = i => { const ver = kver[P[i].id] || 0; if (ownAt[i] !== ver) { ownV[i] = kin(i, spot[i]); ownAt[i] = ver; } return ownV[i]; };
    const okAt = (i, k, skip) => {
      const pl = byId[P[i].id], r = spv[i] / 2;
      if (sEdge(k) < r * 0.6) return false;
      if (blocks.length && sObj(k) < r * 0.65) return false;
      if (zs && pl.sun && pl.sun.some(z => zs.has(z)) && !pl.sun.includes(sZone(k))) return false;
      const near = sNear(k);
      for (let u = 0; u < near.length; u++) {
        const j = who[near[u]]; if (j === i || j === skip) continue;
        const f = dorm[i] !== dorm[j] ? 0.3 : 0.74;
        if (Math.hypot(P[j].x - X[k], P[j].y - Y[k]) < (spv[i] + spv[j]) / 2 * f) return false;
      }
      return true;
    };
    for (let pass = 0; pass < 8; pass++) {
      let any = false;
      for (let u = 0; u < idx.length; u++) { if (!(u & 15)) yield; for (let v = u + 1; v < idx.length; v++) {
        const a = idx[u], b = idx[v], A = P[a], B = P[b];
        if (A.id === B.id) continue;
        const ka = spot[a], kb = spot[b];
        const dA = depthCost(a, ka), dB = depthCost(b, kb), dAB = depthCost(a, kb), dBA = depthCost(b, ka);
        // staying near its own kind can add at most this much to the gain: skip the pair early when that isn't enough
        if (dA + dB - dAB - dBA + (own(a) + own(b)) * 0.03 < 0.03 - 1e-9) continue;
        const gain = (dA + own(a) * 0.03) + (dB + own(b) * 0.03) - (dAB + kin(a, kb) * 0.03) - (dBA + kin(b, ka) * 0.03);
        if (gain < 0.03) continue;
        if (!okAt(a, kb, b) || !okAt(b, ka, a)) continue;
        A.x = X[kb]; A.y = Y[kb]; B.x = X[ka]; B.y = Y[ka]; spot[a] = kb; spot[b] = ka; who[kb] = a; who[ka] = b; any = true;
        kver[A.id] = (kver[A.id] || 0) + 1; kver[B.id] = (kver[B.id] || 0) + 1;
      } }
      if (!any) break;
    }
  }
  function rebuildBed(keepLayout) {
    bed = Geo.buildBed(S); attachExtras();
    bringObjectsInside();
    if (!keepLayout) relayout(false);
  }
  // Objects are only drawn inside the bed. One whose middle ends up outside (the bed was made smaller or
  // reshaped) moves to the nearest spot inside, keeping clear of the edge when it can.
  function moveInside(o) {
    const bb = bed.bb, want = Math.min(o.w, o.h || o.w) / 2 * 0.6;
    for (const m of [want, 0.05]) {
      let best = null, bd = Infinity;
      for (let x = bb.x0; x <= bb.x1; x += 0.25) for (let y = bb.y0; y <= bb.y1; y += 0.25) {
        if (!Geo.pip(bed.poly, x, y) || Geo.edgeDist(bed.poly, x, y) < m) continue;
        const d = Math.hypot(x - o.x, y - o.y); if (d < bd) { bd = d; best = [x, y]; }
      }
      if (best) { const dx = best[0] - o.x, dy = best[1] - o.y; if (o.pts) o.pts = o.pts.map(q => [q[0] + dx, q[1] + dy]); o.x = best[0]; o.y = best[1]; return true; }
    }
    return false;
  }
  function bringObjectsInside() { let n = 0; (S.objects || []).forEach(o => { if (!Geo.pip(bed.poly, o.x, o.y) && moveInside(o)) n++; }); return n; }
  function addMany(id, n) {
    let added = 0;
    for (let i = 0; i < n; i++) if (addOne(id, true)) added++;
    if (added < n) addWaiting(id, n - added);
    return added;
  }
  function addOne(id, quiet) {
    S.placements = S.placements.filter(q => !q.c);
    const sel = selected(); if (!sel.some(p => p.id === id)) sel.push(byId[id]);
    const t = Geo.depthTargets(sel);
    const p = Geo.placeOne(bed, byId, S.placements, id, t, 0);
    if (p) S.placements.push(p);
    recarpet();
    if (!p) { if (!quiet) addWaiting(id, 1); return false; }
    return true;
  }
  function removeOne(id) {
    if (S.waiting && S.waiting[id] > 0) { S.waiting[id]--; if (!S.waiting[id]) delete S.waiting[id]; return; }
    for (let i = S.placements.length - 1; i >= 0; i--) if (S.placements[i].id === id && !S.placements[i].c) { S.placements.splice(i, 1); selIdx = -1; recarpet(); return; }
  }
  function removePlant(id) { S.placements = S.placements.filter(p => p.id !== id); if (S.waiting) delete S.waiting[id]; selIdx = -1; if (armed === id) armed = null; recarpet(); }
  function togglePlant(id) {
    notice = ""; noFit = [];
    if (S.removed) delete S.removed[id];
    const had = counts()[id] > 0;
    if (had) removePlant(id); else { const ok = addOne(id); window.Stats && Stats.add(id); refresh(); addedNote(id, ok); return; }   // + Add puts in one plant; use + for more
    refresh();
  }
  // A narrow screen: the bed plan is above the Plants list, so a plant added from the list may land out of sight.
  // Say what happened, and nudge the "See the bed plan" button.
  function addedNote(id, ok) {
    if (FLOAT() || planInView()) return;
    const p = byId[id], n = counts()[id] || 0;
    toast(ok ? "Added " + p.name + " to the bed" + (n > 1 ? " (" + n + " now)." : ".") : "No room left for " + p.name + " in light it likes. It's on the shopping list.", ok ? 2200 : 3600);
    const pill = document.getElementById("planPill"); if (pill && ok) { pill.classList.remove("bump"); void pill.offsetWidth; pill.classList.add("bump"); }
  }
  function planInView() { const w = document.getElementById("planWrap"); if (!w) return true; const r = w.getBoundingClientRect(); return r.bottom > 80 && r.top < innerHeight - 60; }
  function setQty(id, d) {
    notice = ""; noFit = [];
    let added = null;
    if (d > 0) { added = addOne(id); window.Stats && Stats.add(id); } else if (counts()[id] > 0) removeOne(id);
    refresh(); if (added !== null) addedNote(id, added);
  }

  // ---------- library ----------
  const KINDS = [["all", "All"], ["clump", "Flowers"], ["fern", "Ferns"], ["grass", "Grasses & sedges"], ["mat", "Groundcovers"], ["bulb", "Spring bulbs"], ["annual", "Annuals"], ["shrub", "Shrubs"]];
  const SHAPE_PIC = { rect: "Rectangle", circle: "Round", lshape: "Corner", curved: "Curved", half: "Along a fence or house", oval: "Oval", wedge: "Corner wedge", free: "Draw my own shape" };
  const SHAPE_WORD = { rect: "rectangle", circle: "round bed", lshape: "corner bed", curved: "curved bed", half: "bed along a fence or house", oval: "oval bed", wedge: "corner wedge" };
  let moreShapes = false;
  function renderShapesPanel() {
    const box = $("#shapes"); box.innerHTML = ""; $("#bedPanel").classList.toggle("isdrawing", window.Plan.isDrawing());
    const cur = window.Plan.isDrawing() ? "free" : S.shape;   // while drawing, Draw my own shape is the pick
    if (cur === "oval" || cur === "wedge") moreShapes = true;
    const tile = k => {
      const sh = Geo.SHAPES[k]; let poly;
      if (k === "free") poly = [[0, 0], [9, 1], [11, 5], [7, 7], [3, 6], [0, 4]];
      else { const d = {}; sh.params.forEach(q => (d[q.k] = q.def)); poly = Geo.buildBed({ shape: k, dims: d }).poly; }
      const bb = Geo.bbox(poly), s = Math.min(48 / bb.w, 26 / bb.h), ox = (60 - bb.w * s) / 2, oy = 5 + (28 - bb.h * s) / 2;
      const pts = poly.map(q => ((ox + (q[0] - bb.x0) * s).toFixed(1)) + "," + ((oy + (bb.y1 - q[1]) * s).toFixed(1))).join(" ");
      // "along a fence or house": the flat side gets a little fence
      const fence = k === "half" ? '<path d="M' + (ox - 3).toFixed(1) + ' ' + (oy - 1).toFixed(1) + 'H' + (ox + bb.w * s + 3).toFixed(1) + '" stroke="' + Theme.ink + '" stroke-width="1.6"/>' + [0, 1, 2, 3, 4].map(i => { const x = ox + bb.w * s * i / 4; return '<path d="M' + x.toFixed(1) + ' ' + (oy - 4).toFixed(1) + 'v6" stroke="' + Theme.ink + '" stroke-width="1.3"/>'; }).join("") : "";
      const b = document.createElement("button");
      b.className = "shape shape-" + k + (cur === k ? " on" : ""); b.type = "button"; b.setAttribute("aria-pressed", cur === k ? "true" : "false");
      b.innerHTML = k === "free" ? '<span>' + SHAPE_PIC[k] + '</span>'
        : '<svg viewBox="0 0 60 38" aria-hidden="true"><polygon points="' + pts + '" fill="' + Theme.soil + '" stroke="' + Theme.bark + '" stroke-width="1.6" stroke-linejoin="round"/>' + fence + '</svg><span>' + SHAPE_PIC[k] + '</span>';
      b.title = k === "free" ? sh.hint : sh.hint; b.onclick = () => { shapeClicked(k); };
      return b;
    };
    ["rect", "circle", "lshape", "curved", "half", "free"].forEach(k => box.appendChild(tile(k)));
    const more = document.createElement("button"); more.type = "button"; more.className = "whybtn shapemore"; more.setAttribute("aria-expanded", moreShapes ? "true" : "false");
    more.textContent = moreShapes ? "Fewer shapes" : "More shapes"; more.onclick = () => { moreShapes = !moreShapes; renderShapesPanel(); const m = $("#shapes .shapemore"); if (m) m.focus({ preventScroll: true }); };
    if (moreShapes) ["oval", "wedge"].forEach(k => box.appendChild(tile(k)));
    box.appendChild(more);
    $("#shapeHint").textContent = tapWords(window.Plan.isDrawing() ? "Reshape your bed on the plan: drag the dots, click a + to add a corner, or drag inside to move it. \"Clear shape\" starts from scratch." : S.shape === "free" ? (S.freePoly ? "Your own outline. " + (TOUCH ? "Tap" : "Click") + " Edit the outline to reshape it on the plan." : "Click points to outline any shape you like.") : Geo.SHAPES[S.shape].hint + (TOUCH ? " Drag a round dot on the bed to change its size." : " Drag a round dot on the bed plan to change its size."));
  }
  // what's on the bed right now, for the shape-change question
  function bedContents() {
    const n = S.placements.filter(p => !p.c).length, m = S.objects.length, parts = [];
    if (n) parts.push(n + " plant" + (n === 1 ? "" : "s"));
    if (m) parts.push(m + " object" + (m === 1 ? "" : "s") + " (like paths and birdbaths)");
    return { any: S.placements.length > 0 || m > 0, one: n + m === 1, text: parts.join(" and ") || "groundcover filler" };
  }
  // empty the bed for a fresh start: plants, objects and painted sun zones all go (Undo brings them back)
  function clearBedAll() {
    S.placements = []; S.waiting = {}; S.objects = []; S.sun = { res: (S.sun && S.sun.res) || 0.5, cells: {} };
    selIdx = -1; extraSel = []; objSel = -1; notice = ""; noFit = [];
  }
  // a rectangle or island sized like the bed you have now, so the plants you keep fit about the same
  function matchedDims(k) {
    const sh = Geo.SHAPES[k], d = {}; sh.params.forEach(q => (d[q.k] = q.def));
    if (!bed || !bed.bb) return d;
    const lim = (q, v) => Math.max(q.min, Math.min(q.max, Math.round(v * 2) / 2));
    if (k === "rect" || k === "oval" || k === "curved" || k === "lshape") { d.w = lim(sh.params[0], bed.bb.w); d.d = lim(sh.params[1], bed.bb.h); }
    if (k === "lshape") { d.cw = lim(sh.params[2], d.w * 0.45); d.cd = lim(sh.params[3], d.d * 0.5); }
    if (k === "circle") d.dia = lim(sh.params[0], 2 * Math.sqrt(bed.area / Math.PI));
    if (k === "half") d.w = lim(sh.params[0], bed.bb.w);
    if (k === "wedge") d.r = lim(sh.params[0], 2 * Math.sqrt(bed.area / Math.PI));
    return d;
  }
  // a pop-up with a short explanation and a few choices (the first is the main one), plus Cancel
  function askChoice(title, lines, choices, opts) {
    openModal(title, ({ top, bottom }) => {
      const d = document.createElement("div"); d.className = "fp-desc"; d.innerHTML = lines.map(l => "<p>" + esc(l) + "</p>").join(""); top.appendChild(d);
      const acts = document.createElement("div"); acts.className = "po-acts";
      const btn = (label, cls, fn) => { const b = document.createElement("button"); b.type = "button"; b.className = cls; b.textContent = label; b.onclick = () => { closeModal(); fn && fn(); }; acts.appendChild(b); };
      choices.forEach(([label, fn], i) => btn(label, i === 0 && !(opts && opts.plain) ? "btn primary" : "btn", fn));
      btn("Cancel", "btn small", null);
      bottom.appendChild(acts);
    }, { fp: true });
  }
  // the shape-change question: keep what's on the bed (re-fit to the new shape) or clear it and start over
  function askShape(title, lines, keepLabel, onKeep, onClear) {
    askChoice(title, lines, (onKeep ? [[keepLabel, onKeep]] : []).concat([["Clear the bed and start over", onClear]]));
  }
  function shapeClicked(k) {
    // picking a shape while the outline editor is open closes it first (as if Cancel was pressed), so the
    // bed you pick is what you see
    if (window.Plan.isDrawing()) window.Plan.cancelDraw();
    clearSel(); objSel = -1;
    const c = bedContents(), label = SHAPE_WORD[k] || Geo.SHAPES[k].label.toLowerCase(), now = `There ${c.one ? "is" : "are"} ${c.text} on the bed now.`;
    if (k === "free") {
      // Draw your own opens the outline editor and keeps what's planted (it's re-arranged to fit on Save).
      // During the tour it starts blank, for drawing a first outline; afterwards it opens the bed you have
      // now, to reshape it ("Clear shape" still gives a blank canvas).
      startDraw(Tour.on ? { blank: true } : {}); return;
    }
    if (S.shape === k) {
      if (!c.any) { toast("That's the shape you have now. Drag a round dot on the bed, or use the size boxes, to change its size."); return; }
      askShape("Start this bed over?", [now, "Clearing removes them, plus any painted sun areas, and leaves an empty bed the same shape and size as now. You can undo this."],
        null, null, () => { clearBedAll(); rebuildBed(); fullRender(); toast("Bed cleared. Ready for new plants."); });
      return;
    }
    if (!c.any) { applyShape(k, true); return; }
    askShape(`Switch to ${/^[aeiou]/.test(label) ? "an" : "a"} ${label}?`, [now,
      `Keep them and the new bed is sized to match the one you have, with your plants re-arranged to fit it.`,
      `Or clear the bed (plants, objects and painted sun areas) and start fresh with an empty one. You can undo either one.`],
      "Keep my plants", () => { applyShape(k, true); toast("Switched the shape and re-arranged your plants to fit."); },
      () => { clearBedAll(); applyShape(k, false); toast("Started over with an empty bed."); });
  }
  function applyShape(k, match) {
    let dims = match ? matchedDims(k) : (() => { const d = {}; Geo.SHAPES[k].params.forEach(q => (d[q.k] = q.def)); return d; })();
    // Switching back to the shape you just came from, with the size untouched in between, gives back the size it had
    // (Rectangle to Round and back used to come out as a square of a different size).
    const dimsNow = {}; (Geo.SHAPES[S.shape].params || []).forEach(q => (dimsNow[q.k] = S.dims && S.dims[q.k] != null ? S.dims[q.k] : q.def));
    const back = S.shapeBack;
    if (match && back && back.shape === k && back.from === S.shape && back.now === JSON.stringify(dimsNow) && back.dims) dims = Object.assign({}, back.dims);
    const prev = S.shape !== "free" && Geo.SHAPES[S.shape] ? { shape: S.shape, dims: dimsNow, from: k } : null;
    S.shape = k; S.dims = dims; delete S.front; S.freeView = "border";
    if (prev) { prev.now = JSON.stringify(dims); S.shapeBack = prev; } else delete S.shapeBack;
    rebuildBed(); fullRender();
  }
  // ---------- step 2: the size of the bed ----------
  // Rectangle and island get plain-language sizes with big - and + buttons; a drawn bed gets its outline
  // button and a plain choice of which side people see it from. A summary line always shows the size.
  const DIMLAB = { w: ["Length", "along the front edge"], d: ["Depth", "front to back"], dia: ["Across", "edge to edge"], cw: ["Notch length", "cut from the back right"], cd: ["Notch depth", "cut from the back right"], r: ["Size", "along each wall"] };
  const DIMLAB_BY = { half: { w: ["Length", "along the fence or house"] } };
  let dimT = 0;
  const dimSaid = {};   // the "that's outside the limits" line under each size box, kept while the step is redrawn
  function forgetDimNotes() { if (!Object.keys(dimSaid).some(k => dimSaid[k])) return; Object.keys(dimSaid).forEach(k => delete dimSaid[k]); document.querySelectorAll("#dims .dimnote").forEach(n => { n.hidden = true; n.textContent = ""; }); }
  function renderDims() {
    const sh = Geo.SHAPES[S.shape], box = $("#dims"); box.innerHTML = ""; box.className = "dims dims-" + S.shape;
    const applySoon = () => { clearTimeout(dimT); dimT = setTimeout(() => { rebuildBed(); refresh(); }, 350); };
    sh.params.forEach(q => {
      const row = document.createElement("div"); row.className = "dimrow";
      const [nm, sub] = (DIMLAB_BY[S.shape] || {})[q.k] || DIMLAB[q.k] || [q.label, ""];
      row.innerHTML = `<div class="dimlab"><b>${nm}</b><span>${sub}</span></div>`;
      const st = document.createElement("div"); st.className = "stepper";
      const mk = (t, title) => { const b = document.createElement("button"); b.type = "button"; b.className = "stbtn"; b.textContent = t; b.title = title; return b; };
      const minus = mk("−", "1 ft smaller"), plus = mk("+", "1 ft bigger");
      const i = document.createElement("input"); i.type = "number"; i.min = q.min; i.max = q.max; i.step = 0.5; i.inputMode = "decimal"; i.setAttribute("aria-label", nm + " in feet");
      const unit = document.createElement("span"); unit.className = "stunit"; unit.textContent = "ft";
      const cur = () => (S.dims[q.k] != null ? S.dims[q.k] : q.def);
      const show = () => { const v = cur(); if (document.activeElement !== i) i.value = v; minus.disabled = v <= q.min; plus.disabled = v >= q.max; };
      const note = document.createElement("p"); note.className = "dimnote"; note.setAttribute("role", "status");
      const say = () => { const t = dimSaid[S.shape + "." + q.k]; note.textContent = t || ""; note.hidden = !t; };
      const set = (v, typing) => {
        if (!isFinite(v)) return;
        const asked = v; v = Math.max(q.min, Math.min(q.max, Math.round(v * 2) / 2));
        // a number outside the limits isn't changed behind the visitor's back: the line under the box says what happened
        dimSaid[S.shape + "." + q.k] = asked > q.max || asked < q.min ? `This can be ${q.min} to ${q.max} ft, so it is set to ${v}.` : "";
        say();
        S.dims[q.k] = v; if (!typing) i.value = v; show(); renderBedSummary(); applySoon();
      };
      minus.onclick = () => set(cur() - 1); plus.onclick = () => set(cur() + 1);
      i.oninput = () => set(parseFloat(i.value), true);
      i.onchange = () => { set(parseFloat(i.value)); i.value = cur(); };
      i.onkeydown = e => { if (e.key === "Enter") i.blur(); };
      st.append(minus, i, unit, plus); row.appendChild(st); box.appendChild(row); box.appendChild(note); say(); show();
    });
    if (S.shape === "free") {
      const draw = document.createElement("button"); draw.type = "button"; draw.className = "btn primary bp-draw"; draw.id = "btnDraw";
      draw.textContent = S.freePoly ? "Edit the outline" : "Draw the outline"; draw.onclick = () => startDraw(); box.appendChild(draw);
    }
    renderFront(box);
    renderBedSummary();
  }
  // Where the bed is seen from: a 3 x 3 pad around a little bed, with arrows pointing in from each edge and
  // corner. Pick one or more: short plants go along every side people look from, getting taller toward the
  // spot farthest from all of them. The middle means seen from all sides (an island), tallest in the middle.
  const FRONT_NAME = { s: "the bottom edge", n: "the top edge", w: "the left side", e: "the right side", sw: "the bottom left corner", se: "the bottom right corner", nw: "the top left corner", ne: "the top right corner" };
  const viewWords = vs => window.Plan.sidesList(vs);   // "bottom edge and left side"
  function renderFront(box) {
    const cur = bed ? (bed.views || [bed.front]) : ["s"];
    const lab = document.createElement("div"); lab.className = "bp-lab"; lab.innerHTML = "Seen from <small>pick one or more sides</small>"; box.appendChild(lab);
    const row = document.createElement("div"); row.className = "frontrow";
    const pad = document.createElement("div"); pad.className = "frontpad"; pad.setAttribute("role", "group"); pad.setAttribute("aria-label", "Where the bed is seen from");
    const ARROW = { nw: "↘", n: "↓", ne: "↙", w: "→", c: "", e: "←", sw: "↗", s: "↑", se: "↖" };   // pointing in toward the bed
    ["nw", "n", "ne", "w", "c", "e", "sw", "s", "se"].forEach(v => {
      const on = cur.includes(v), b = document.createElement("button"); b.type = "button"; b.className = "fp-" + v + (on ? " on" : "");
      b.innerHTML = v === "c" ? "<span>All<br>sides</span>" : ARROW[v];
      b.title = v === "c" ? "Seen from all sides: tallest plants in the middle" : (on ? "Seen from " : "Also seen from ") + FRONT_NAME[v] + (on ? " (click to drop it)" : "");
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.onclick = () => {
        let next;
        if (v === "c") { if (on) return; next = ["c"]; }
        else if (on) { next = cur.filter(x => x !== v); if (!next.length) { nudge("Keep at least one side the bed is seen from.", b, null); return; } }
        else next = cur.filter(x => x !== "c").concat(v);
        S.front = next.length === 1 ? next[0] : next; S.freeView = next[0] === "c" ? "island" : "border";
        rebuildBed(); refresh(); renderDims();
        if (S.placements.some(p => !p.c)) toast("Plants re-arranged short to tall for the new view. Undo takes it back.", 3500);
      };
      pad.appendChild(b);
    });
    const say = document.createElement("p"); say.className = "frontsay";
    say.innerHTML = cur[0] === "c" ? "Short plants around the edge, the tallest in the middle."
      : "Short plants go along the sides it's seen from (green on the plan), the tallest farthest from them.";
    row.append(pad, say); box.appendChild(row);
  }
  // e.g. "22 × 7 ft · 154 sq ft": straight from the numbers for a rectangle or island, so it updates as you click
  function renderBedSummary() {
    const el = $("#bedSummary"); if (!el) return;
    const d = {}, fmt = v => (Math.round(v * 10) / 10).toString();
    (Geo.SHAPES[S.shape].params || []).forEach(q => (d[q.k] = S.dims && S.dims[q.k] != null ? S.dims[q.k] : q.def));
    let size, area;
    if (S.shape === "rect") { size = `${fmt(d.w)} × ${fmt(d.d)} ft`; area = d.w * d.d; }
    else if (bedDrag && bed) { size = `${fmt(bed.bb.w)} × ${fmt(bed.bb.h)} ft`; area = bed.area; }
    else if (S.shape === "circle") { size = `${fmt(d.dia)} ft across`; area = Math.PI * Math.pow(d.dia / 2, 2); }
    else { size = bed ? `About ${fmt(bed.bb.w)} × ${fmt(bed.bb.h)} ft` : ""; area = bed ? bed.area : 0; }
    el.innerHTML = size ? `<b>${size}</b><span>${Math.round(area)} sq ft</span>` : "";
    renderSteps();
  }

  // Round dots on the bed, shown while Your bed is open: drag one and the bed follows on a half-foot grid, with the
  // feet shown as you go. The picture keeps its scale during a drag (the bed has room to grow into), plants stay
  // where they are until you let go, and the whole drag is one step for Undo.
  let bedDrag = null, bedDotsOn = "";   // { frame } while a dot is being dragged
  const dimNow = k => { const q = Geo.SHAPES[S.shape].params.find(x => x.k === k); return q ? (S.dims && S.dims[k] != null ? +S.dims[k] : q.def) : 0; };
  const ftLabel = v => (Math.round(v * 2) / 2).toString().replace(/\.5$/, "½").replace(/^0½/, "½") + " ft";
  function bedHandles() {
    const card = $("#bedPanel");
    if (!card || !card.classList.contains("open") || S.shape === "free" || !Geo.SHAPES[S.shape] || paint || armed || objArmed || pathDraw || window.Plan.isDrawing() || (window.Lesson && window.Lesson.on)) return null;
    const sh = S.shape, w = dimNow("w"), d = dimNow("d"), bb = bed.bb; let dots, labels;
    if (sh === "circle") { const D = dimNow("dia"); dots = [{ h: "dia", x: D, y: D / 2 }, { h: "diay", x: D / 2, y: D }]; labels = [{ side: "top", text: ftLabel(D) + " across" }]; }
    else if (sh === "half") { dots = [{ h: "w", x: w, y: w / 2 }]; labels = [{ side: "top", text: ftLabel(w) }, { side: "left", text: ftLabel(w / 2) }]; }
    else if (sh === "wedge") { const R = dimNow("r"); dots = [{ h: "r", x: R, y: R }]; labels = [{ side: "top", text: ftLabel(R) }, { side: "left", text: ftLabel(R) }]; }
    else {
      dots = [{ h: "w", x: w, y: d / 2 }, { h: "d", x: w / 2, y: d }, { h: "wd", x: w, y: d }];
      if (sh === "lshape") { const cw = Math.min(dimNow("cw"), w - 1.5), cd = Math.min(dimNow("cd"), d - 1.5); dots[0].y = (d - cd) / 2; dots[1].x = (w - cw) / 2; dots.push({ h: "notch", x: w - cw, y: d - cd }); }
      labels = [{ side: "top", text: ftLabel(w) }, { side: "left", text: ftLabel(d) }];
    }
    const pad = v => Math.max(2, Math.min(8, Math.round(v * 0.25)));
    return { dots, labels, active: bedDrag ? bedDrag.h : null, frame: bedDrag ? bedDrag.frame : { w: bb.w + pad(bb.w), h: bb.h + pad(bb.h) } };
  }
  function bedDragStart(h) { clearSel(); objSel = -1; closePlantMenu(); const bh = bedHandles(); if (!bh) return; bedDrag = { h, frame: bh.frame, was: JSON.stringify(S.dims) }; clearTimeout(dimT); }
  function bedDragTo(h, x, y) {
    if (!bedDrag) return;
    const P = {}; Geo.SHAPES[S.shape].params.forEach(q => (P[q.k] = q));
    const F = bedDrag.frame, set = (k, v, cap) => { const q = P[k]; if (!q) return; S.dims[k] = Math.max(q.min, Math.min(q.max, cap == null ? 1e9 : cap, Math.round(v * 2) / 2)); };
    if (h === "w" || h === "wd") set("w", x, Math.floor(F.w * 2) / 2);
    if (h === "d" || h === "wd") set("d", y, Math.floor(F.h * 2) / 2);
    if (h === "dia") set("dia", x, Math.floor(Math.min(F.w, F.h) * 2) / 2);
    if (h === "diay") set("dia", y, Math.floor(Math.min(F.w, F.h) * 2) / 2);
    if (h === "r") set("r", x, Math.floor(Math.min(F.w, F.h) * 2) / 2);
    if (h === "notch") { set("cw", dimNow("w") - x, dimNow("w") - 1.5); set("cd", dimNow("d") - y, dimNow("d") - 1.5); }
    if (S.shape === "half") S.dims.w = Math.min(S.dims.w, Math.floor(F.h * 4) / 2);   // it is half as deep as it is long
    bed = Geo.buildBed(S); attachExtras();
    renderPlanOnly();
    // the number boxes follow
    const ins = document.querySelectorAll("#dims .stepper input"); Geo.SHAPES[S.shape].params.forEach((q, i) => { if (ins[i]) ins[i].value = dimNow(q.k); });
    renderBedSummary();
  }
  function bedDragEnd() {
    if (!bedDrag) return;
    const changed = bedDrag.was !== JSON.stringify(S.dims); bedDrag = null;
    if (!changed) { renderPlan(); return; }
    forgetDimNotes(); const had = S.placements.some(p => !p.c);
    rebuildBed(); refresh(); renderDims();
    toast("The bed is now " + ($("#bedSummary b") ? $("#bedSummary b").textContent.replace(/^About /, "about ") : "resized") + "." + (had ? " Your plants were re-arranged to fit. Undo takes it back." : ""), 3500);
  }
  // Open the outline editor. It starts from the bed you have now (a drawn outline as drawn; a rectangle as
  // its corners; an island as a smooth 8-point loop) unless opts.fresh, which starts blank and clears the bed,
  // or opts.blank, which starts blank and keeps what's planted
  // when the new outline is saved. Nothing changes if the editor is cancelled.
  // Drawing, painting the sun, placing an object or starting over: the page moves to where the steps end, so the
  // bed plan sits right under the top bar. Every one of them stops at the same place.
  // Scrolls the bed plan up under the top bar. On wide screens the plan starts right after the steps. On a narrow
  // one the Plants list comes between them, so there it scrolls to the plan itself (unless told to stay by the steps).
  function toStepsEnd(stay) {
    requestAnimationFrame(() => {
      if (stay || FLOAT()) { if (stay) scrollTo({ top: 0, behavior: SMOOTH() }); return; }
      const pc = document.getElementById("planCard"), bar = document.getElementById("stages"); if (!pc || !pc.offsetParent) return;
      const y = Math.max(0, pc.getBoundingClientRect().top + scrollY - (bar ? bar.offsetHeight : 0) - 6);
      if (Math.abs(y - scrollY) > 4) scrollTo({ top: y, behavior: Math.abs(y - scrollY) > 1500 ? "instant" : SMOOTH() });   // a long way: jump, do not glide
    });
  }
  function startDraw(opts) {
    opts = opts || {};
    armed = null; selIdx = -1; extraSel = []; objSel = -1; objArmed = null; pathDraw = null; paint = null; renderPaintBar();
    toStepsEnd();
    let seed = null, seedSharp = null, smooth = !!S.freeSmooth;
    if (!opts.fresh && !opts.blank) {
      if (S.shape === "free" && S.freePoly) { seed = S.freeCtrl || S.freePoly; if (S.freeCtrl) seedSharp = S.freeSharp; }
      else if (bed && bed.poly) {
        const P = bed.poly;
        if (P.length <= 12) { seed = P; smooth = false; }
        else { seed = []; for (let i = 0; i < 8; i++) seed.push(P[Math.floor(i * P.length / 8)]); smooth = true; }
      }
    } else smooth = false;
    window.Plan.startDraw({
      onDone: out => {
        if (opts.fresh) clearBedAll();
        const bb = Geo.bbox(out.poly), sh = q => [Math.round((q[0] - bb.x0) * 100) / 100, Math.round((q[1] - bb.y0) * 100) / 100];
        S.freePoly = out.poly.map(sh); S.freeCtrl = out.pts.map(sh); S.freeSmooth = !!out.smooth; S.freeSharp = out.sharp || null; S.shape = "free"; S.dims = {};
        rebuildBed(); fullRender();
        toast(opts.fresh ? "Bed shape saved." : S.placements.length ? "Shape saved. Your plants were re-arranged to fit." : "Shape saved.");
      },
      onCancel: () => { if (S.shape === "free" && !S.freePoly) { S.shape = "rect"; S.dims = { w: 16, d: 6 }; rebuildBed(); } fullRender(); }
    }, { pts: seed, smooth, sharp: seedSharp });
    renderShapesPanel();
    if (!Seen.has("draw")) setTimeout(() => window.Plan.drawLesson(), 450);   // the first time: a short lesson on the drawing tools
    // the line under the plan describes the outline being drawn, not the old bed
    $("#stats").innerHTML = "<span><b>Drawing your own outline</b> · Press Save shape when you're done</span>";
    showPlanTools();
    { const nb = $("#notice"); if (nb) nb.style.display = "none"; }
  }

  // natives and/or garden favorites: a native sold at garden centers counts as both
  function originOk(p, origin) { return (p.native && origin.includes("nat")) || (p.gfav && origin.includes("gar")); }
  window.originOk = originOk;

  // does a plant fit the step-2 choices?
  function matchesPrefs(p) {
    const pr = S.prefs;
    if (!p.sun.some(x => pr.sun.includes(x))) return false;
    if (!originOk(p, pr.origin)) return false;
    if (!pr.kinds.includes(p.annual ? "annual" : p.shrub ? "shrub" : p.kind)) return false;   // annuals and shrubs have their own switches, whatever their shape
    if (p.toxic && !pr.toxic) return false;
    if (p.fam === "daisy" && pr.daisy === false) return false;
    if (deerEats(p) && pr.deer === false) return false;
    if (window.isTender(p) && pr.tender === false) return false;
    if (p.invasive && pr.invasive === false) return false;
    return true;
  }
  // why a plant is left out by the garden choices: [{ step, why }], empty when it fits
  function whyLeftOut(p) {
    const pr = S.prefs, out = [], words = { full: "full sun", part: "part shade", shade: "shade" };
    if (!p.sun.some(x => pr.sun.includes(x))) out.push({ step: "sun", why: "it needs " + p.sun.map(x => words[x]).join(" or ") + ", and your bed has none" });
    if (!originOk(p, pr.origin)) out.push({ step: "kind", why: (p.native && !p.gfav ? "Michigan natives" : "garden favorites") + " are switched off" });
    const kd = p.annual ? "annual" : p.shrub ? "shrub" : p.kind;
    if (!pr.kinds.includes(kd)) out.push({ step: "kind", why: ((KINDS.find(x => x[0] === kd) || [0, "that kind of plant"])[1]).toLowerCase() + " are switched off" });
    const av = (key, on) => { if (on && pr[key] === false) out.push({ step: "avoid", why: "you left out " + AVOID.find(a => a.key === key).label.toLowerCase() }); };
    av("toxic", !!p.toxic); av("daisy", p.fam === "daisy"); av("deer", deerEats(p)); av("tender", window.isTender(p)); av("invasive", !!p.invasive);
    return out;
  }
  const STEP_NAME = { name: "Garden name", kind: "What kind of garden?", avoid: "Plants to watch out for", bed: "Shape and size", objects: "Things in the bed", sun: "Sun and shade" };
  function passes(p, anyChoice) {
    const f = S.filter, h = Geo.hMean(p);
    if (!anyChoice && !f.all && !matchesPrefs(p) && !(counts()[p.id] > 0)) return false;
    if (f.sun && !(p.sun && p.sun.includes(f.sun))) return false;   // the light filter: plants that grow in that light
    if (f.height === "low" && !(p.hHi < 12)) return false;
    if (f.height === "mid" && !(h >= 12 && h <= 30)) return false;
    if (f.height === "tall" && !(p.hHi >= 30)) return false;
    if (f.color && !(p.colors || []).includes(f.color)) return false;
    if (f.q) { const q = f.q.toLowerCase(); if (!(p.name + " " + p.latin + " " + p.color + " " + (p.colors || []).join(" ")).toLowerCase().includes(q)) return false; }
    return true;
  }
  const SUNS = [["full", "Full sun (6+ hours)"], ["part", "Part shade (3–6 hours)"], ["shade", "Shade (under 3 hours)"]];
  const ORIGINS = [["nat", "Michigan natives"], ["gar", "Garden favorites ◆"]];
  function prefChanged() {
    renderChips(); renderLibrary(); renderBloom(); renderName(); save(); if (pickerEl) pickerGrid();
    const c = counts(), bad = PL.filter(p => c[p.id] > 0 && !matchesPrefs(p));
    const old = document.getElementById("prefAsk"); if (old) old.remove();
    if (!bad.length) {
      const back = PL.filter(p => S.removed && S.removed[p.id] > 0 && !(c[p.id] > 0) && matchesPrefs(p));
      if (!back.length) return;
      const n = back.reduce((s, p) => s + S.removed[p.id], 0), names = back.map(p => esc(p.name) + " (" + S.removed[p.id] + ")").join(", ");
      const ov2 = document.createElement("div"); ov2.id = "prefAsk"; ov2.className = "modalov";
      ov2.innerHTML = `<div class="modalbox" role="dialog" aria-modal="true"><h3>Put your plants back?</h3><p>You removed ${n === 1 ? "this plant" : "these plants"} when you changed your choices: <b>${names}</b>.</p><p>They match again. Would you like to put ${n === 1 ? "it" : "them"} back in your planner?</p><div class="askbtns"><button class="btn" id="paBack" type="button">Put ${n === 1 ? "it" : "them"} back</button> <button class="btn" id="paNo" type="button">No thanks</button></div></div>`;
      document.body.appendChild(ov2);
      const rel2 = window.Dialog.hold(ov2.querySelector(".modalbox"), { label: "Put your plants back?", initial: "#paBack" });
      $("#paNo").onclick = () => { back.forEach(p => delete S.removed[p.id]); save(); ov2.remove(); rel2(); };
      $("#paBack").onclick = () => { notice = ""; noFit = []; back.forEach(p => { addMany(p.id, S.removed[p.id]); delete S.removed[p.id]; }); ov2.remove(); rel2(); refresh(); save(); toast("Put back " + back.map(p => p.name).join(", ") + "."); };
      return;
    }
    const ov = document.createElement("div"); ov.id = "prefAsk"; ov.className = "modalov";
    const names = bad.map(p => esc(p.name) + " (" + c[p.id] + ")").join(", ");
    ov.innerHTML = `<div class="modalbox" role="dialog" aria-modal="true"><h3>Remove these plants?</h3><p>${bad.length === 1 ? "This plant doesn't" : "These plants don't"} match your new choices: <b>${names}</b>.</p><p>Would you like to remove ${bad.length === 1 ? "it" : "them"} from your planner? If you keep ${bad.length === 1 ? "it" : "them"}, nothing changes.</p><div class="askbtns"><button class="btn" id="paYes" type="button">Remove ${bad.length === 1 ? "it" : "them"}</button> <button class="btn" id="paNo" type="button">Keep ${bad.length === 1 ? "it" : "them"}</button></div></div>`;
    document.body.appendChild(ov);
    const rel = window.Dialog.hold(ov.querySelector(".modalbox"), { label: "Remove these plants?", initial: "#paNo" });
    $("#paNo").onclick = () => { ov.remove(); rel(); };
    $("#paYes").onclick = () => { S.removed = S.removed || {}; bad.forEach(p => { const n = c[p.id]; removePlant(p.id); S.removed[p.id] = n; }); ov.remove(); rel(); refresh(); save(); toast("Removed " + bad.map(p => p.name).join(", ") + "."); };
  }
  // ---------- steps 1 to 4 fold down when done ----------
  function stepSummary(k) {
    const pr = S.prefs, lab = window.Plan.ZONE_LAB;
    if (k === "name") return (S.name || "").trim() ? "<b>" + esc(S.name.trim()) + "</b>" : "No name yet";
    if (k === "bed") { const t = $("#bedSummary"); return "<b>" + esc(Geo.SHAPES[S.shape].label) + "</b>" + (t && t.textContent ? " · " + t.innerHTML.replace(/<\/?b>/g, "").replace("</span>", "").replace("<span>", " · ") : "") + (bed ? " · seen from " + (bed.front === "c" ? "all sides" : viewWords(bed.views || [bed.front])) : ""); }
    if (k === "objects") { const c = {}; S.objects.forEach(o => (c[o.t] = (c[o.t] || 0) + 1)); const l = Object.keys(c).map(t => objPlural(t, c[t])); return l.length ? "<b>" + l.join(", ") + "</b>" : "None"; }
    if (k === "sun") { if (!sunActive()) return "Not set yet"; const o = [...sunInBed()].filter(z => z !== sunBase()).map(z => lab[z].toLowerCase()); return "<b>Mostly " + lab[sunBase()].toLowerCase() + "</b>" + (o.length ? " · some " + o.join(" and ") : ""); }
    const org = pr.origin.length === 2 ? "Natives and garden favorites" : pr.origin[0] === "nat" ? "Michigan natives" : "Garden favorites";
    const nk = pr.kinds.length, kinds = nk === KINDS.length - 1 ? "all kinds" : nk + " kind" + (nk === 1 ? "" : "s");
    if (k === "kind") return "<b>" + org + "</b>, " + kinds;
    const out = AVOID.filter(a => pr[a.key] === false).map(a => ({ toxic: "toxic plants", deer: "deer favorites", tender: "plants needing winter care", daisy: "daisy family", invasive: "plants that can escape" }[a.key]));
    return (out.length ? "Leaving out <b>" + out.join(", ") + "</b>" : "<b>Nothing left out</b>") + " · " + PL.filter(matchesPrefs).length + " plants match";
  }
  // ---------- the four stages: Plants, Bed, Arrange, Finish ----------
  // They are parts of the one page. Only the current stage's parts are shown (each is marked data-st in index.html).
  // Nothing is locked: any stage can be opened at any time, and the browser's Back button returns to the one before.
  const STAGES = ["plants", "bed", "arrange", "finish"], BED_ORDER = ["bed", "sun", "objects"];
  let stage = "arrange";
  const FLOAT = () => !(window.matchMedia && window.matchMedia("(max-width: 899px)").matches);   // wide enough for two columns
  const openKey = () => Object.keys(STEPS_UI).find(n => { const c = $(STEPS_UI[n]); return c && c.classList.contains("open"); });
  // leave one part of the Bed stage tidy: a half-drawn outline is saved, a half-drawn path is finished, painting is saved
  function settleStep(k) {
    if (k === "bed" && !settleBed()) return false;
    if (k === "objects") settleObjects2();
    if (k === "sun") endSunStep();
    if (k === "bed") forgetDimNotes();
    return true;
  }
  // put the open part away
  // open one part by its old step name, from anywhere (notes like "change it in Sun and shade" use this)
  function showStep(k) {
    if (k === "kind" || k === "avoid") { goStage("plants"); const c = $(k === "kind" ? "#prefCard" : "#avoidCard"); setFold(c, true); c.scrollIntoView({ behavior: SMOOTH(), block: "nearest" }); return; }
    if (k === "name") { goStage("bed"); const i = $("#gName"); if (i) i.focus(); return; }
    if (!STEPS_UI[k]) return;
    if (stage !== "bed") { goStage("bed", { step: k }); return; }
    for (const o of [...openSteps]) { if (o !== k && !settleStep(o)) return; }
    openSteps.clear(); openSteps.add(k); renderSteps();
  }
  // the short line under each stage's name
  function stageNotes() {
    const np = (S.picks || []).filter(id => byId[id]).length, n = S.placements.length;
    const sz = $("#bedSummary"), size = sz && sz.querySelector("b") ? sz.querySelector("b").textContent.replace(/^About /, "") : "";
    const lab = window.Plan.ZONE_LAB, mixed = sunActive() && [...sunInBed()].some(z => z !== sunBase());
    const light = sunActive() ? (mixed ? "mostly " : "") + lab[sunBase()].toLowerCase() : "sun not set";
    return {
      plants: np ? np + (np === 1 ? " kind picked" : " kinds picked") : "Pick what you love",
      bed: size ? size + " · " + light : "Shape, size and sun",
      arrange: n ? n + (n === 1 ? " plant placed" : " plants placed") : "Place your plants",
      finish: "Print your guide"
    };
  }
  function renderStages() {
    if (!S || !bed) return;
    const t = stageNotes();
    document.querySelectorAll("#stages .stage").forEach(b => {
      const k = b.dataset.stage, on = k === stage, sum = b.querySelector(".sg-sum");
      if (sum.textContent !== t[k]) sum.textContent = t[k];
      b.classList.toggle("on", on); if (on) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
    });
    const nx = $("#toFinish"), note = $("#arrNextNote");
    if (nx) { const n = S.placements.length; nx.classList.toggle("primary", n > 0); if (note) note.textContent = n ? "Happy with it? The timeline, the shopping list and your PDF guide are next." : ""; }
    syncFinish();
  }
  // the top of the Finish stage: the guide's name, and a way back when the bed has no plants yet
  function syncFinish() {
    const lede = $("#finLede"), nm = $("#finName"); if (!lede) return;
    const n = S.placements.length, name = (S.name || "").trim();
    lede.innerHTML = n ? "Look over the year, the heights and the shopping list below. Then make the PDF guide to print and take outside."
      : 'Your bed has no plants yet, so there is nothing to print. <button type="button" class="whybtn" id="finBack">Go to Arrange</button> and press <b>Suggest a planting</b>.';
    const fb = $("#finBack"); if (fb) fb.onclick = () => goStage("arrange", { focus: true });
    nm.innerHTML = (name ? "The guide is titled <b>" + esc(name) + "</b>. " : "Your garden has no name yet. ") + '<button type="button" class="whybtn" id="finRename">' + (name ? "Change the name" : "Give it a name") + "</button>";
    $("#finRename").onclick = () => showStep("name");
  }
  // Go to a stage. o.step: the part of Bed to open; o.focus: move the keyboard there too (the "Next" buttons);
  // o.pop: the browser's Back or Forward brought us here; o.replace: don't add a step to the browser's history.
  function goStage(s, o) {
    o = o || {}; if (!STAGES.includes(s)) s = "arrange";
    const from = stage, same = document.body.dataset.stage === s;
    if (!same) {
      // put away whatever was going on in the stage being left
      if (window.Plan.isDrawing() && !window.Plan.finishDraw()) window.Plan.cancelDraw();
      settleObjects2();
      if (paint) endSunStep();
      if (armed) armed = null;
      closePlantMenu(); closeAddCard(); if ((selAll().length || objSel >= 0) && !(from === "finish" && s === "arrange" && objSel < 0)) deselect();
      if (from === "arrange" && (season != null || seasonTimer)) setSeason(0);
      if (chkOpen) { chkOpen = false; const cc = $("#checkCard"); cc.hidden = true; cc.innerHTML = ""; const ch = $("#chkChip"); if (ch) { ch.classList.remove("on"); ch.setAttribute("aria-expanded", "false"); ch.hidden = !chk.shown.length; } window.Plan.setRing(null); }
      forgetDimNotes(); openSteps.clear();
    }
    stage = s; document.body.dataset.stage = s;
    try { sessionStorage.setItem("pbp.stage", s); } catch (e) { /* private mode */ }
    if (s === "bed") { if (o.step && STEPS_UI[o.step]) { openSteps.clear(); openSteps.add(o.step); } else if (!openSteps.size) openSteps.add("bed"); }
    if (!o.pop) { try { if (o.replace || same) history.replaceState({ stage: s }, "", "#" + s); else history.pushState({ stage: s }, "", "#" + s); } catch (e) { /* a page opened as a file */ } }
    renderSteps();
    if (same) return true;
    if (s === "plants") pickerRefresh();
    else if (s === "finish") { renderBloom(); renderOrder(); renderShop(); }
    else { renderLibrary(); renderPlan(); }
    scrollTo({ top: 0, behavior: "instant" }); const lc = $(".left"); if (lc) lc.scrollTop = 0;
    if (o.focus) { const t = s === "plants" ? $("#pickCard") : s === "bed" ? $("#bedTabs .bedtab.on") : s === "arrange" ? $("#planCard") : $("#finishCard"); if (t) t.focus({ preventScroll: true }); }
    return true;
  }
  { const hdr = $(".top"), bar = $("#stages"), root = document.documentElement;
    const fit = () => { if (!hdr || !bar) return; if (getComputedStyle(hdr).position === "sticky") root.style.setProperty("--top-h", hdr.offsetHeight + "px"); else root.style.removeProperty("--top-h"); root.style.setProperty("--bar-h", bar.offsetHeight + "px"); };
    fit(); window.addEventListener("resize", fit); if (window.ResizeObserver) new ResizeObserver(fit).observe(hdr); }
  window.addEventListener("popstate", () => { const h = location.hash.slice(1); if (STAGES.includes(h) && h !== stage && !Work.on) goStage(h, { pop: true }); });
  document.querySelectorAll("#stages .stage").forEach(b => b.addEventListener("click", () => { if (Work.on) return; if (b.dataset.stage === stage) scrollTo({ top: 0, behavior: SMOOTH() }); else goStage(b.dataset.stage); }));
  $("#toFinish").addEventListener("click", () => goStage("finish", { focus: true }));
  $("#finPdf").addEventListener("click", () => $("#btnPdf").click());
  $("#finSave").addEventListener("click", () => $("#btnSave").click());
  document.querySelectorAll(".fin-jump [data-to]").forEach(b => b.addEventListener("click", () => { const c = document.getElementById(b.dataset.to); if (c) c.scrollIntoView({ behavior: SMOOTH(), block: "start" }); }));
  $("#skipLink").addEventListener("click", e => { e.preventDefault(); if (stage !== "arrange" && stage !== "bed") goStage("arrange"); $("#planCard").focus(); });
  // "What kind of garden?" and "Plants to watch out for" sit beside the photos; on a narrow screen each folds to one line
  function setFold(card, on) { card.classList.toggle("open", on); const t = card.querySelector(".foldtog"); t.setAttribute("aria-expanded", on ? "true" : "false"); t.textContent = on ? "Close" : "Change"; }
  document.querySelectorAll(".fold").forEach(card => {
    card.querySelector(".foldtog").addEventListener("click", e => { e.stopPropagation(); setFold(card, !card.classList.contains("open")); });
    card.querySelector(".foldhead").addEventListener("click", () => { if (!FLOAT()) setFold(card, !card.classList.contains("open")); });
  });
  function renderSteps() {
    Object.keys(STEPS_UI).forEach(k => {
      const card = $(STEPS_UI[k]); if (!card) return;
      const open = stage === "bed" && openSteps.has(k);
      card.querySelector(".stepsum").innerHTML = stepSummary(k);
      // the header's button is what the keyboard and screen readers use; a click anywhere on a folded part opens it
      const tog = card.querySelector(".steptog"), title = card.querySelector(".stephead h2").textContent.trim();
      tog.textContent = title; tog.setAttribute("aria-expanded", open ? "true" : "false");
      card.classList.toggle("open", open);
      const tb = document.querySelector('#bedTabs [data-step="' + k + '"]'); if (tb) { tb.classList.toggle("on", open); if (open) tb.setAttribute("aria-current", "true"); else tb.removeAttribute("aria-current"); }
    });
    { const on = (document.querySelector("#bedPanel.open, #objCard.open, #sunCard.open") || {}).id || ""; if (on !== bedDotsOn) { bedDotsOn = on; if (bed && S) requestAnimationFrame(() => { if (!bedDrag) renderPlanOnly(); }); } }   // the size dots come and go with Shape and size
    const lib = $("#libCard"); if (lib) lib.hidden = false;
    { const a = $("#prefSum"), b = $("#avoidSum"); if (a) a.innerHTML = stepSummary("kind"); if (b) b.innerHTML = stepSummary("avoid"); }
    renderStages();
  }
  // bring the part of the Bed stage that just opened into view (the left column scrolls by itself on a wide screen)
  function seeOpenStep() {
    requestAnimationFrame(() => {
      const tabs = $("#bedTabs"), lc = $(".left"); if (!tabs || stage !== "bed") return;
      if (FLOAT()) { if (lc) lc.scrollTop = 0; if (scrollY > 0) scrollTo({ top: 0, behavior: SMOOTH() }); return; }
      const bar = $("#stages"), top = tabs.getBoundingClientRect().top, want = (bar ? bar.offsetHeight : 0) + 8;
      if (top < want || top > innerHeight * 0.5) scrollTo({ top: Math.max(0, scrollY + top - want), behavior: SMOOTH() });
    });
  }
  let stepResizeT = null;
  window.addEventListener("resize", () => { clearTimeout(stepResizeT); stepResizeT = setTimeout(() => renderSteps(), 150); });
  // Leaving step 2 while the outline editor is open saves the outline for you (it needs 3 corners);
  // leaving step 3 mid-path finishes the path. Returns false if the step can't be left yet.
  function settleBed() {
    if (!window.Plan.isDrawing()) return true;
    if (window.Plan.finishDraw()) return true;
    toast("Click at least 3 corners on the bed plan to draw your bed, or pick one of the shape pictures.", 4500);
    return false;
  }
  function settleObjects2() {
    if (pathDraw && pathDraw.pts.length >= 2) finishPath();
    if (pathDraw || objArmed) { pathDraw = null; objArmed = null; renderPlan(); }
    return true;
  }
  // "Next" at the foot of a part of the Bed stage: on to the next part, and after the last one on to Arrange
  function completeStep(k, scroll) {
    if (!settleStep(k)) return false;
    S.done = S.done || {}; S.done[k] = true; openSteps.delete(k);
    const after = BED_ORDER[BED_ORDER.indexOf(k) + 1];
    save();
    if (scroll && stage === "bed") {
      if (after) { openSteps.clear(); openSteps.add(after); renderSteps(); seeOpenStep(); }
      else goStage("arrange", { focus: true });
    } else renderSteps();
    return true;
  }
  // The sun step works on the plan. The first time it opens, the painting lesson plays and leaves the palette open;
  // the palette's Done saves what was painted and finishes the step.
  // The sun step asks what light most of the bed gets. The first time someone goes on to paint, a short lesson
  // plays on the plan (sunLesson): it points at each tool on the palette, shows a stroke being painted, then hands over.
  function needSunAsk() { return !Seen.has("sun") && !Object.keys(S.sun.cells).length; }   // the lesson hasn't been seen yet
  // nothing chosen yet: say so right under the three choices (opening the step if it is put away), not far away
  const needBase = () => {
    if (S.sunBase) return false;
    if (!$("#sunCard").classList.contains("open")) showStep("sun");
    const line = $("#sunNeed"); line.hidden = false; line.textContent = "First pick the light most of the bed gets.";
    const box = $("#pSunBase"); box.classList.remove("nudged"); void box.offsetWidth; box.classList.add("nudged"); setTimeout(() => box.classList.remove("nudged"), 2200);
    if (box.scrollIntoView) box.scrollIntoView({ behavior: SMOOTH(), block: "nearest" });
    return true;
  };
  // The three-way question, asked when something needs the bed's light and it was never set (Suggest a planting,
  // painting from the Sun menu). Picking one sets it, marks the step done, and carries on.
  function askSunBase(then, why) {
    const pick = k => () => { setSunBase(k); S.done = S.done || {}; S.done.sun = true; save(); renderSteps(); then && then(); };
    askChoice("How much sun does the bed get?", [why || "Plants are only placed where the light suits them, so the planner needs to know this first.",
      "Count only direct sun that lands on the bed, over a summer day. Pick the light most of the bed gets. You can change it, or paint spots that are different, any time: go to Bed, then Sun and shade."],
      SUNS.map(([k, label]) => [label, pick(k)]), { plain: true });
  }
  function sunLesson(opts) {
    if (window.Lesson.on) return; opts = opts || {};
    if (!S.sunBase) S.sunBase = "full";
    if (!paint) togglePaint(true);
    if (!paint) return;
    const Z = window.Plan.ZONE, L = window.Plan.ZONE_LAB, H = window.Plan.ZONE_HRS, K = ["full", "part", "shade"];
    const bar = () => $("#paintBar"), lights = () => [...bar().querySelectorAll(".pb-btn:not(.pb-size)")];
    const defaultBrush = () => (sunBase() === "shade" ? "part" : "shade");
    let keptCells = null;      // what was painted before a demonstration started
    const restore = () => { if (keptCells !== null) { S.sun.cells = JSON.parse(keptCells); keptCells = null; } if (paint) { paint.size = 2; paint.brush = defaultBrush(); renderPaintBar(); renderPlanOnly(); } };
    // the demonstration: a pointer picks the large brush, picks a light, and paints a patch at one end of the bed
    async function demo(api) {
      const brush = defaultBrush();
      keptCells = JSON.stringify(S.sun.cells);
      const soil = document.querySelector("#plan .soil") || document.querySelector("#plan .bedrim") || $("#plan"), sr = soil.getBoundingClientRect();
      const xs = bed.poly.map(q => q[0]), ys = bed.poly.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const toFt = (sx, sy) => [x0 + (sx - sr.left) / sr.width * (x1 - x0), y1 - (sy - sr.top) / sr.height * (y1 - y0)];
      api.start(sr.left + sr.width * 0.55, sr.top + sr.height * 0.55); await api.wait(500);
      await api.press([...bar().querySelectorAll(".pb-size")].pop(), 700); paint.size = 4; renderPaintBar();
      await api.press(lights()[K.indexOf(brush)], 600); paint.brush = brush; renderPaintBar();
      api.brush(4 * sr.width / (x1 - x0));
      // three passes down one end of the bed
      const pts = []; [0.08, 0.2, 0.3].forEach((fx, n) => { for (let i = 0; i <= 14; i++) { const f = n % 2 ? 1 - i / 14 : i / 14; pts.push([sr.left + sr.width * (fx + 0.03 * Math.sin(f * 5)), sr.top + sr.height * (0.1 + 0.8 * f)]); } });
      await api.to(pts[0][0], pts[0][1], 700); api.hold(true);
      for (const [sx, sy] of pts) { await api.to(sx, sy, 70); const [fx, fy] = toFt(sx, sy); paintAt(fx, fy); renderPlanOnly(); }
      api.hold(false); await api.wait(300);
      await api.to(sr.left + sr.width * 0.6, sr.top + sr.height * 0.5, 600);
    }
    window.Lesson.run({
      kick: "Painting the sun", last: "Start painting", reset: restore,
      steps: [
        { t: "The three lights", target: () => lights().slice(0, 3),
          html: "These are your paints. " + (TOUCH ? "Tap one, then slide a finger" : "Pick one, then drag") + " across the bed to color the spots that get that light.<ul class='sl-lights'>" + K.map(k => "<li><i style='background:" + Z[k] + "'></i><b>" + L[k] + "</b> " + H[k] + " of direct sun a day</li>").join("") + "</ul>" },
        { t: "The eraser", target: () => lights().slice(3, 4), html: "Painted the wrong spot? The <b>Eraser</b> puts it back to the light most of the bed gets (" + L[sunBase()].toLowerCase() + ")." },
        { t: "Brush sizes", target: () => [...bar().querySelectorAll(".pb-size")], html: "Three brush sizes. Use the <b>small</b> one for edges and corners, and the <b>large</b> one to fill a big area fast." },
        { t: "Watch how it's done", target: () => [$("#planWrap")], below: true, demo, html: (TOUCH ? "Tap a brush size, tap a light, then slide a finger across the bed." : "Pick a brush size, pick a light, then drag across the bed.") + " <span class='sl-note'>This is only a demonstration. It's wiped away when you start.</span>" }
      ],
      onClose() {
        Seen.set("sun");
        if (paint) { paint.size = 2; paint.brush = defaultBrush(); if (opts.fromStep) paint.fromStep = true; }
        save(); renderPaintBar(); renderPlan(); syncSunPrefs(); renderChips();
        toast("Your turn. The bed is " + L[sunBase()].toLowerCase() + ": paint any spots that are different, then press Finish painting.", 6000);
      }
    });
  }
  // the light most of the bed gets: the whole bed is that color except where another light is painted
  function setSunBase(k) { S.sunBase = k; $("#sunNeed").hidden = true; save(); renderPaintBar(); renderPlan(); syncSunPrefs(); renderChips(); }
  function endSunStep() {
    if (!paint) return;
    paint = null; save(); renderPaintBar(); renderPlan(); syncSunPrefs();
    toast("Sun zones saved.", 2000);
  }
  // step 3: objects to place before the plants go in
  const objPlural = (t, n) => { const l = Geo.OBJ[t].label.toLowerCase().replace("existing ", ""); return n + " " + (n === 1 ? l : l + "s"); };
  function renderObjStep() {
    const grid = $("#objGrid"); if (!grid) return;
    grid.innerHTML = "";
    Object.keys(Geo.OBJ).forEach(t => {
      const b = document.createElement("button"); b.type = "button"; b.className = "objbtn" + (objArmed === t || (t === "path" && pathDraw) ? " on" : "");
      b.innerHTML = `${objIcon(t)}<b>${esc(Geo.OBJ[t].label.replace(" / shrub row", ""))}</b><span>${objSize(t)}</span>`;
      b.title = Geo.OBJ[t].note || ""; b.addEventListener("pointerdown", e => trayDown(e, t)); b.addEventListener("dragstart", e => e.preventDefault());
      b.onclick = () => { if (eatTrayClick && Date.now() - eatTrayClick < 200) return; if (!Seen.has("objects")) { objLesson(t); if (window.Lesson.on) return; } armObject(t); toStepsEnd();
        toast(t === "path" ? "Click points along the bed for the path, then Finish (or double-click)." : "Now click the bed where the " + Geo.OBJ[t].label.toLowerCase().replace(" / shrub row", "") + " goes.", 3500); };
      grid.appendChild(b);
    });
    const c = {}; S.objects.forEach(o => (c[o.t] = (c[o.t] || 0) + 1));
    const have = Object.keys(c).map(t => objPlural(t, c[t]));
    $("#objList").innerHTML = have.length ? `<b>On your bed:</b> ${have.join(", ")}. ${TOUCH ? "Tap" : "Click"} one on the bed to resize, turn or remove it.` : "Nothing added yet. That's fine if the bed is empty.";
  }
  // Drag an object out of the tray and let go over the bed: it lands right there. With a mouse the drag starts at
  // once; with a finger, press and hold first (a plain swipe still scrolls the page). A path is drawn, not dragged.
  let trayDrag = null, eatTrayClick = 0;
  function trayDown(e, t) {
    if (e.button !== 0 || t === "path" || (window.Lesson && window.Lesson.on) || document.body.classList.contains("touring") || window.Plan.isDrawing()) return;
    const touch = e.pointerType === "touch", def = Geo.OBJ[t], d = { t, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, on: false, id: e.pointerId, ok: false };
    trayDrag = d;
    const start = () => {
      if (d.on || trayDrag !== d) return;
      d.on = true; if (touch && navigator.vibrate) try { navigator.vibrate(10); } catch (_) {}
      if (paint) { paint = null; renderPaintBar(); } armed = null; objArmed = null; pathDraw = null; clearSel(); objSel = -1; closeAddCard(); renderPlan();
      const g = document.createElement("div"); g.className = "objghost"; g.innerHTML = objPic(t) + '<span></span>'; document.body.appendChild(g); d.g = g;
      document.body.classList.add("objdragging"); place();
    };
    const place = () => {
      if (!d.g) return;
      const r = $("#plan").getBoundingClientRect(), over = d.x >= r.left && d.x <= r.right && d.y >= r.top && d.y <= r.bottom, pt = window.Plan.clientToBed(d.x, d.y);
      d.ok = over && Geo.pip(bed.poly, pt.x, pt.y);
      const ppf = window.Plan.pxPerFt(), w = over ? Math.max(26, def.w * ppf) : 46, h = over ? Math.max(26, (def.shape === "circ" ? def.w : def.h) * ppf) : 46;
      d.g.style.width = Math.max(w, h) + "px"; d.g.style.height = Math.max(w, h) + "px"; d.g.style.left = d.x + "px"; d.g.style.top = d.y + "px";
      d.g.classList.toggle("ok", d.ok); d.g.classList.toggle("off", !d.ok);
      d.g.querySelector("span").textContent = d.ok ? "Let go to put it here" : over ? "Not on the bed" : "Drag onto the bed";
    };
    const hold = touch ? setTimeout(start, 350) : null;
    const noScroll = ev => { if (d.on) ev.preventDefault(); };
    const move = ev => {
      if (ev.pointerId !== d.id) return;
      d.x = ev.clientX; d.y = ev.clientY;
      if (!d.on) { const dist = Math.hypot(d.x - d.sx, d.y - d.sy); if (touch) { if (dist > 8) finish(null); return; } if (dist < 6) return; start(); }
      ev.preventDefault(); place();
    };
    const finish = ev => {
      clearTimeout(hold);
      document.removeEventListener("pointermove", move); document.removeEventListener("pointerup", finish); document.removeEventListener("pointercancel", finish); document.removeEventListener("touchmove", noScroll);
      if (trayDrag === d) trayDrag = null;
      if (!d.on) return;
      eatTrayClick = Date.now(); if (d.g) d.g.remove(); document.body.classList.remove("objdragging");
      if (!ev || ev.type !== "pointerup") return;
      if (d.ok) { const pt = window.Plan.clientToBed(d.x, d.y); Seen.set("objects"); addObjectAt(t, pt.x, pt.y); }
      else toast("Let go over the bed to put the " + objWord(t) + " there. Or " + (TOUCH ? "tap" : "click") + " it here, then " + (TOUCH ? "tap" : "click") + " the bed.", 4500);
    };
    document.addEventListener("pointermove", move, { passive: false }); document.addEventListener("pointerup", finish); document.addEventListener("pointercancel", finish);
    document.addEventListener("touchmove", noScroll, { passive: false });
  }
  // A short lesson for this step, played on the plan the first time an object is picked (and from "Show me how"):
  // a pointer puts a birdbath down, moves it, resizes it and lays a path. Nothing it does is kept.
  function objLesson(picked) {
    if (window.Lesson.on || !bed || paint || window.Plan.isDrawing()) return;
    const keep = JSON.stringify(S.objects), tap = TOUCH ? "Tap" : "Click", tapl = tap.toLowerCase();
    const xs = bed.poly.map(q => q[0]), ys = bed.poly.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    // feet on the bed -> a spot on the screen
    const C = (x, y) => { const r = (document.querySelector("#plan .soil") || $("#plan")).getBoundingClientRect(); return [r.left + (x - x0) / (x1 - x0) * r.width, r.top + (y1 - y) / (y1 - y0) * r.height]; };
    // open spots inside the bed, nearest the middle first
    const spots = []; for (let fy = 0.2; fy <= 0.81; fy += 0.1) for (let fx = 0.15; fx <= 0.86; fx += 0.05) { const x = x0 + fx * (x1 - x0), y = y0 + fy * (y1 - y0); if (Geo.pip(bed.poly, x, y) && !Geo.objHit(S.objects, x, y, 1.2, 1)) spots.push([x, y, Math.hypot(fx - 0.5, fy - 0.5)]); }
    spots.sort((a, b) => a[2] - b[2]);
    const A = spots[0] || [(x0 + x1) / 2, (y0 + y1) / 2], B = spots.find(q => Math.abs(q[0] - A[0]) > Math.min(3, (x1 - x0) * 0.25)) || A;
    // the plants step out of view while the lesson plays, so the objects are easy to see; they come back when it ends
    const keepPl = S.placements;
    const restore = step => { const m = document.getElementById("plantMenu"); if (m) m.remove(); S.placements = step ? [] : keepPl; S.objects = JSON.parse(keep); objSel = -1; objArmed = null; pathDraw = null; attachExtras(); renderObjStep(); renderPlanOnly(); renderSelCard(); };
    const btn = t => { const i = Object.keys(Geo.OBJ).indexOf(t), b = $("#objGrid").children[i]; return b && b.offsetParent ? b : $("#mMore"); };
    const put = (x, y) => { S.objects.push({ t: "birdbath", x, y, w: 2, h: 2, rot: 0 }); objSel = S.objects.length - 1; attachExtras(); renderPlanOnly(); return S.objects[objSel]; };
    const sideBySide = () => { const g = $("#objGrid"); return g.offsetParent && g.getBoundingClientRect().right <= $("#planWrap").getBoundingClientRect().left; };
    // beside the plan: the Add objects box stays lit the whole time and the card sits right under it
    const whole = () => [$("#planWrap")], box = () => (sideBySide() ? [$("#objCard")] : []), under = () => (sideBySide() ? $("#objCard") : null);
    async function place(api) {
      api.start(...C(B[0], B[1])); await api.wait(400);
      await api.press(btn("birdbath"), 800);
      await api.to(...C(A[0], A[1]), 900); await api.click(); put(A[0], A[1]); await api.wait(500);
    }
    // drag it somewhere else, then pull a white dot to make it bigger
    async function moveSize(api) {
      const o = put(A[0], A[1]); api.start(...C(A[0], A[1])); await api.wait(500);
      api.note("drag"); api.hold(true);
      await api.glide(...C(B[0], B[1]), 1100, () => { const r = (document.querySelector("#plan .soil") || $("#plan")).getBoundingClientRect(); o.x = x0 + (api.pos.x - r.left) / r.width * (x1 - x0); o.y = y1 - (api.pos.y - r.top) / r.height * (y1 - y0); renderPlanOnly(); });
      api.hold(false); api.note(""); await api.wait(600);
      const h = document.querySelector("#plan .obh"), hr = h ? h.getBoundingClientRect() : null, c = C(o.x, o.y);
      const hx = hr ? hr.left + hr.width / 2 : c[0] + 20, hy = hr ? hr.top + hr.height / 2 : c[1], ux = hx - c[0], uy = hy - c[1];
      await api.to(hx, hy, 600); api.note("drag the dot"); api.hold(true);
      for (const w of [2.4, 2.8, 3.2, 3.6]) { o.w = o.h = w; renderPlanOnly(); await api.to(c[0] + ux * w / 2, c[1] + uy * w / 2, 220); }
      api.hold(false); api.note(""); await api.wait(400);
    }
    async function path(api) {
      const yM = A[1], P = [[x0 + (x1 - x0) * 0.2, yM], [x0 + (x1 - x0) * 0.5, yM + (y1 - y0) * 0.12], [x0 + (x1 - x0) * 0.8, yM]].filter(q => Geo.pip(bed.poly, q[0], q[1]));
      if (P.length < 2) return;
      api.start(...C(A[0], A[1])); await api.wait(300);
      await api.press(btn("path"), 800);
      for (let i = 0; i < P.length; i++) { await api.to(...C(P[i][0], P[i][1]), 700); await api.click(); pathDraw = { pts: P.slice(0, i + 1), w: Geo.OBJ.path.w }; renderPlanOnly(); }
      await api.wait(300); api.note(TOUCH ? "tap Finish" : "double-click"); await api.click(); await api.click(); api.note("");
      pathDraw = null; S.objects.push({ t: "path", x: P[1][0], y: P[1][1], w: Geo.OBJ.path.w, h: Geo.OBJ.path.w, rot: 0, pts: P }); objSel = S.objects.length - 1; attachExtras(); renderPlanOnly(); await api.wait(400);
    }
    // the object's own menu opens, and Duplicate is picked from it
    async function menu(api) {
      put(A[0], A[1]); api.start(...C(B[0], B[1])); const at = C(A[0], A[1]); await api.to(at[0], at[1], 700);
      if (TOUCH) await api.longPress(700); else { api.note("right-click"); await api.click(); api.note(""); }
      openObjMenu(objSel, at[0] + 6, at[1] + 6); await api.wait(900);
      const item = [...document.querySelectorAll("#plantMenu .ctxitem")].find(x => /another|duplicate/i.test(x.textContent));
      if (!item) return;
      await api.press(item, 700); { const m = document.getElementById("plantMenu"); if (m) m.remove(); }   // just the menu goes; no card pops up in its place
      const spot = spots.find(q => Math.hypot(q[0] - A[0], q[1] - A[1]) > 2.4 && Math.hypot(q[0] - A[0], q[1] - A[1]) < 4) || B;
      put(spot[0], spot[1]); await api.wait(500);
    }
    window.Lesson.run({
      kick: "Adding objects", last: "Got it", reset: restore,
      steps: [
        { t: "What's in the bed?", under, target: () => [sideBySide() ? $("#objCard") : $("#objGrid").offsetParent ? $("#objGrid") : $("#mMore")],
          html: "Paths, rocks, a birdbath, shrubs, a tree: add anything that's in the bed or going into it. The plants are then laid out around them." },
        { t: "Put one on the bed", target: whole, lit: box, under, below: true, demo: place, html: tap + " an object, then " + tapl + " the bed where it goes." },
        { t: "Move it, resize it", target: whole, lit: box, under, below: true, demo: moveSize, html: "<b>Drag</b> an object to move it. " + tap + " it and drag a <b>white dot</b> to make it bigger or smaller." },
        { t: "Lay a path", target: whole, lit: box, under, below: true, demo: path, html: "Pick <b>Path</b>, then " + tapl + " points along the bed. " + (TOUCH ? "Tap <b>Finish</b>" : "Double-click (or press <b>Finish</b>)") + " to end it. Drag its white dots to bend it, and the orange dot for width." },
        { t: "Copy, turn or remove", target: whole, lit: box, under, below: true, demo: menu, html: tap + " an object and a small bar shows over it: <b>Resize</b>, <b>Turn</b> and <b>Remove</b>. For a copy, " + (TOUCH ? "press and hold it" : "right-click it") + " and choose <b>Duplicate</b>, as shown here. <span class='sl-note'>This was only a demonstration. Nothing was added to your bed.</span>" }
      ],
      onClose() {
        Seen.set("objects");
        // carry on with the object that was clicked before the lesson started
        if (picked && Geo.OBJ[picked]) { armObject(picked); toStepsEnd(); toast(picked === "path" ? "Your turn. " + tap + " points along the bed for the path, then Finish." : "Your turn. " + tap + " the bed where the " + Geo.OBJ[picked].label.toLowerCase().replace(" / shrub row", "") + " goes.", 5000); }
        else toast("Your turn. " + tap + " an object, then " + tapl + " the bed. Nothing in the bed? Go on to Arrange.", 6000);
      }
    });
  }
  // Keeps the keyboard somewhere useful after "Next": on the tab of the part of the Bed stage that is open now.
  function focusStep(k) {
    if (Tour.on) return;
    const n = openKey() || k, t = n && document.querySelector('#bedTabs [data-step="' + n + '"]');
    if (t && stage === "bed" && !document.getElementById("modalOverlay")) t.focus({ preventScroll: true });
  }
  document.querySelectorAll("#bedTabs .bedtab").forEach(b => b.addEventListener("click", () => { showStep(b.dataset.step); seeOpenStep(); }));
  Object.keys(STEPS_UI).forEach(k => {
    const card = $(STEPS_UI[k]);
    card.querySelector(".stepdone").onclick = () => {
      // the light can't be skipped past with nothing chosen: the line under the three choices says why
      if (k === "sun" && !S.sunBase && !Object.keys(S.sun.cells).length) { needBase(); $("#sunNeed").textContent = "Pick one so plants go in the right light."; return; }
      if (completeStep(k, true)) focusStep(k);
    };
  });
  // the example garden: a finished plan to look around, with every step already done
  function loadExample() {
    const go = () => {
      exampleUsed = true; window.Stats && Stats.use("example");
      if (Tour.on) Tour.end("quiet");
      const had = S.placements.length || S.objects.length;
      growSoon(); swapGarden(() => { S = exampleState(); init(true); });
      goStage("arrange");
      toast("Here's an example garden, the " + S.name + ". Click any plant to see what it is. The four stages at the top change the plants, the bed and the guide." + (had ? " Undo brings your own plan back." : ""), 7000);
    };
    if (S.placements.length || S.objects.length) askChoice("Load the example garden?", ["The example replaces your current plan, including the bed, plants and choices.", "If you want to keep this plan, press Cancel and use Save plan first. (Undo also brings it back, until you close the page.)"], [["Load the example", go]]);
    else go();
  }
  $("#btnExample").addEventListener("click", loadExample);
  $("#gName").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } });
  const tourNext = () => false;   // (the tour no longer takes over these buttons)
  $("#btnPaintSun").addEventListener("click", () => { if (tourNext() || needBase()) return; if (needSunAsk()) { sunLesson({ fromStep: !(S.done && S.done.sun) }); return; } if (!paint) togglePaint(); if (paint && !(S.done && S.done.sun)) paint.fromStep = true; toStepsEnd(); });
  $("#btnObjHow").addEventListener("click", () => objLesson());
  $("#btnSunHow").addEventListener("click", () => { if (!tourNext() && !needBase()) sunLesson({ fromStep: !(S.done && S.done.sun) }); });
  // ---------- steps 4 to 6: how much sun, what kind of garden, and plants to watch out for ----------
  // Sun as three rows in the planner's sun colors, what to include as tiles and chips, and what to leave out as
  // plain switches (with the full explanation one click away). A counter shows how many plants match.
  const AVOID = [
    { key: "toxic", label: "Plants toxic to pets or people", why: "If pets or small children chew on plants", icon: '<span class="ic ic-tox">!</span>', more: th => {
      th.append("Toxic plants are marked with a red ! icon (hover it to see who it is toxic to) and a red Toxic tag in the PDF guide. Keep them away from pets and children who chew on plants. These labels are my own starting point, so check the ");
      const ln = document.createElement("a"); ln.href = "https://www.aspca.org/pet-care/animal-poison-control/toxic-and-non-toxic-plants"; ln.target = "_blank"; ln.rel = "noopener"; ln.textContent = "ASPCA toxic and non-toxic plant list";
      th.append(ln, " before you buy. For a person who has eaten a plant, call Poison Control at 1-800-222-1222 (free, 24 hours; online at ");
      const pl = document.createElement("a"); pl.href = "https://poisonhelp.org/"; pl.target = "_blank"; pl.rel = "noopener"; pl.textContent = "poisonhelp.org";
      th.append(pl, "). If someone is unconscious, having trouble breathing or having a seizure, call 911 first."); } },
    { key: "deer", label: "Plants deer like to eat", why: "If deer visit your yard", icon: () => '<span class="ic ic-deer">' + DEER + "</span>", more: th => th.append("Plants marked with the antler icon are ones deer often or sometimes eat, based on the Rutgers University deer-resistance ratings. No plant is deer-proof: hungry deer eat almost anything, and rabbits nibble many young plants too. If deer visit your yard, leave these out or plan on fencing or repellent.") },
    { key: "tender", label: "Plants that need winter care here", why: "Not hardy in zone 6B: they're dug up in fall, brought indoors, or replanted each year", icon: '<span class="ic ic-cold">❄</span>',
      more: th => th.append("These plants (marked ❄) can't survive a Michigan zone 6B winter in the ground on their own. Each one's card and the Garden Timeline say what it needs: dig up and store it after the first frost and replant in May, bring it indoors in a pot, or plant a new one each year. Plants hardy only to 6B itself get a winter-mulch reminder instead, and aren't left out here.") },
    { key: "invasive", label: "Plants that can escape the garden", why: "Not native, and on a Michigan list of plants that spread into natural areas", icon: '<span class="ic ic-inv">↔</span>',
      more: th => { th.append("These plants (marked ↔) aren't native to Michigan and can seed themselves beyond the garden. None is banned by the State of Michigan: plants on the state's prohibited, restricted or watch lists are never on this site. But a Michigan township, conservation district or invasive species network lists each one as a plant to avoid, usually near woods, wetlands and other natural areas. If you grow one, cut off the spent flowers before they drop seed. Each plant's page says which list it's on. See ");
        const ln = document.createElement("a"); ln.href = "https://www.michigan.gov/invasives"; ln.target = "_blank"; ln.rel = "noopener"; ln.textContent = "Michigan.gov/Invasives"; th.append(ln, " for the state's lists."); } },
    { key: "daisy", label: "Daisy-family plants", why: "If someone has ragweed allergies", icon: '<span class="ic ic-df">✿</span>', more: th => th.append("Daisy-family plants (marked ✿) are related to ragweed. Most are pollinated by insects, so they shed far less pollen than ragweed, but people with ragweed allergies can still react, often to handling them. If allergies are a concern, leave them out or check with a doctor.") }
  ];
  const whyOpen = new Set();
  // the three lights as little pictures: open sky, sun through leaves, under the trees
  const SUN_HRS = { full: "6 or more hours", part: "3 to 6 hours", shade: "under 3 hours" };
  const SUN_PIC = (() => {
    const sun = (x, y, r) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + Theme.sun.full + '"/>' + [0, 45, 90, 135, 180, 225, 270, 315].map(d => { const t = d * Math.PI / 180, c = Math.cos(t), s = Math.sin(t); return '<path d="M' + (x + c * (r + 3)).toFixed(1) + ' ' + (y + s * (r + 3)).toFixed(1) + 'L' + (x + c * (r + 7)).toFixed(1) + ' ' + (y + s * (r + 7)).toFixed(1) + '" stroke="' + Theme.sun.full + '" stroke-width="2.4" stroke-linecap="round"/>'; }).join("");
    const leaf = (pts, fill) => pts.map(q => '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="' + q[2] + '" fill="' + fill + '"/>').join("");
    const wrap = (bg, body) => '<svg class="sunpic" viewBox="0 0 96 48" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="96" height="48" fill="' + bg + '"/>' + body + '</svg>';
    return {
      full: wrap("#FBF0C4", sun(48, 24, 9)),
      part: wrap("#F1ECCB", sun(34, 24, 8) + leaf([[62, 14, 11], [76, 24, 12], [60, 32, 10], [86, 12, 9], [88, 36, 10]], "#5E8F4E")),
      shade: wrap("#DDE4D2", leaf([[14, 12, 13], [34, 8, 12], [56, 14, 14], [80, 10, 13], [22, 32, 12], [46, 36, 13], [70, 34, 12], [90, 30, 11]], "#3F6E44") + leaf([[30, 22, 6], [64, 24, 6]], "#2F5D3A"))
    };
  })();
  function renderChips() {
    const pr = S.prefs;
    // the buttons below are drawn again each time: remember which one has the keyboard, to give it back afterwards
    const fBox = ["#pSunBase", "#pOrigin", "#pKind", "#pAvoid"].map(s => $(s)).find(b => b && b.contains(document.activeElement));
    const fIdx = fBox ? [...fBox.querySelectorAll("button")].indexOf(document.activeElement) : -1;
    const toggleIn = (key, k) => {   // multi-choice lists: at least one has to stay on
      const on = pr[key].includes(k);
      if (on && pr[key].length === 1) { const a = document.activeElement; nudge("Keep at least one choice here.", a && a.tagName === "BUTTON" && a.closest("#prefCard") ? a : lastPt || undefined, null); return; }
      pr[key] = on ? pr[key].filter(x => x !== k) : pr[key].concat(k); prefChanged();
    };
    const n = PL.filter(matchesPrefs).length;
    $("#prefCount").innerHTML = $("#avoidCount").innerHTML = `<b>${n}</b> of ${PL.length} plants match<i style="width:${Math.round(n / PL.length * 100)}%"></i>`;
    // sun: three rows in the sun colors, with hours
    const sunBox = $("#pSunBase"); sunBox.innerHTML = "";
    ["full", "part", "shade"].forEach(k => {
      const on = sunActive() && sunBase() === k, b = document.createElement("button"); b.type = "button"; b.className = "sunopt" + (on ? " on" : ""); b.setAttribute("aria-pressed", on);
      b.innerHTML = SUN_PIC[k] + `<b>${window.Plan.ZONE_LAB[k]}</b><span>${SUN_HRS[k]}</span>`;
      b.onclick = () => setSunBase(k); sunBox.appendChild(b);
    });
    // include: natives / garden favorites
    const oBox = $("#pOrigin"); oBox.innerHTML = "";
    [["nat", "Michigan natives", "grow wild here, feed wildlife", '<span class="ic ic-nat">' + LEAF + "</span>"], ["gar", "Garden favorites", "proven non-natives", '<span class="ic ic-gar">◆</span>']].forEach(([k, t, sub, ic]) => {
      const b = document.createElement("button"); b.type = "button"; b.className = "seg2btn ck" + (pr.origin.includes(k) ? " on" : "");
      b.innerHTML = `<b>${ic} ${t}</b><span>${sub}</span>`; b.onclick = () => toggleIn("origin", k); oBox.appendChild(b);
    });
    // include: kinds of plants
    const kBox = $("#pKind"); kBox.innerHTML = "";
    KINDS.filter(k => k[0] !== "all").forEach(([k, l]) => {
      const on = pr.kinds.includes(k), b = document.createElement("button"); b.type = "button"; b.className = "kchip" + (on ? " on" : ""); b.setAttribute("aria-pressed", on);
      b.innerHTML = `<span class="kck">${on ? "✓" : ""}</span>${esc(l)}`; b.onclick = () => toggleIn("kinds", k); kBox.appendChild(b);
    });
    // plants to watch out for: each row says plainly "Include" or "Leave out", with a one-line reason and the full story behind "Why?"
    const aBox = $("#pAvoid"); aBox.innerHTML = "";
    AVOID.forEach(a => {
      const out = pr[a.key] === false, row = document.createElement("div"); row.className = "avrow" + (out ? " on" : "");
      const txt = document.createElement("div"); txt.className = "avt";
      const ic = typeof a.icon === "function" ? a.icon() : a.icon;
      txt.innerHTML = `<b>${ic}${esc(a.label)}</b><span>${esc(a.why)}. <button type="button" class="whybtn">${whyOpen.has(a.key) ? "Hide" : "Why?"}</button></span>`;
      txt.querySelector(".whybtn").onclick = e => { e.stopPropagation(); if (whyOpen.has(a.key)) whyOpen.delete(a.key); else whyOpen.add(a.key); renderChips(); };
      const seg = document.createElement("div"); seg.className = "inout"; seg.setAttribute("role", "radiogroup"); seg.setAttribute("aria-label", a.label);
      [["in", "Include"], ["out", "Leave out"]].forEach(([v, t]) => {
        const b = document.createElement("button"); b.type = "button"; const sel = (v === "out") === out;
        b.className = "io-" + v + (sel ? " on" : ""); b.textContent = t; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", sel ? "true" : "false");
        b.title = (v === "out" ? "Leave out " : "Include ") + a.label.toLowerCase();
        b.onclick = () => { if (sel) return; pr[a.key] = v === "in"; prefChanged(); };
        seg.appendChild(b);
      });
      row.append(txt, seg);
      if (whyOpen.has(a.key)) { const m = document.createElement("p"); m.className = "avmore"; a.more(m); row.appendChild(m); }
      aBox.appendChild(row);
    });
    renderSteps();
    if (fBox && fIdx >= 0) { const b = fBox.querySelectorAll("button")[fIdx]; if (b) b.focus({ preventScroll: true }); }
  }
  // ---------- dragging a plant in from the Plants list ----------
  // Press and drag a plant (on a phone, press and hold first): the pointer becomes the plant's circle, drawn at
  // its real size over the bed plan, and the sun zones that suit it light up. Let go on the bed plan to plant it
  // right there (neighbors step aside), or on the Garden Timeline to have it placed for you, short to tall.
  let libDrag = null, eatLibClick = 0;
  function libDragDown(e, p) {
    if (e.button !== 0 || e.target.closest("button, .pc-qty")) return;
    const touch = e.pointerType === "touch", d = { p, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, on: false, id: e.pointerId, over: null };
    libDrag = d;
    const start = () => {
      if (d.on || libDrag !== d) return;
      d.on = true;
      const g = document.createElement("div"); g.className = "libghost"; g.textContent = p.code;
      g.style.background = p.hex; g.style.color = p.txt || Theme.ink; document.body.appendChild(g); d.g = g;
      document.body.classList.add("libdragging");
      if (window.Plan.zonesForSun) window.Plan.zonesForSun(p.sun);
      place();
    };
    // while the circle is over the bed, the plants it crowds step aside, and slide back once it moves on
    let pushOrig = null, tmpIdx = -1;
    const pushAt = (bx, by) => {
      if (!pushOrig) { pushOrig = S.placements.map(q => ({ x: q.x, y: q.y })); S.placements.push({ id: p.id, x: bx, y: by, tmp: 1 }); tmpIdx = S.placements.length - 1; pushOrig.push({ x: bx, y: by }); }
      S.placements[tmpIdx].x = bx; S.placements[tmpIdx].y = by; pushOrig[tmpIdx] = { x: bx, y: by };
      makeRoom(new Set([tmpIdx]), pushOrig).forEach(i => { if (i !== tmpIdx) window.Plan.movePl(i); });
    };
    const unpush = () => {
      if (!pushOrig) return;
      S.placements.splice(tmpIdx, 1); pushOrig.pop();
      S.placements.forEach((q, i) => { if (q.x !== pushOrig[i].x || q.y !== pushOrig[i].y) { q.x = pushOrig[i].x; q.y = pushOrig[i].y; window.Plan.movePl(i); } });
      pushOrig = null; tmpIdx = -1;
    };
    const place = () => {
      if (!d.g) return;
      const under = document.elementFromPoint(d.x, d.y);
      d.over = under && under.closest("#planWrap svg") ? "plan" : under && under.closest("#bloomCard") ? "timeline" : null;
      const size = d.over === "plan" ? Math.max(18, Geo.spFt(p) * window.Plan.pxPerFt()) : 42;
      d.g.style.width = d.g.style.height = size + "px"; d.g.style.fontSize = Math.max(9, Math.min(15, size / 3.4)) + "px";
      d.g.style.left = d.x + "px"; d.g.style.top = d.y + "px";
      d.g.classList.toggle("nowhere", !d.over);
      $("#bloomCard").classList.toggle("dropok", d.over === "timeline");
      if (d.over === "plan") { const pt = window.Plan.clientToBed(d.x, d.y); if (Geo.pip(bed.poly, pt.x, pt.y)) pushAt(pt.x, pt.y); else unpush(); }
      else unpush();
    };
    const hold = touch ? setTimeout(start, 350) : null;
    const noScroll = ev => { if (d.on) ev.preventDefault(); };
    const move = ev => {
      if (ev.pointerId !== d.id) return;
      d.x = ev.clientX; d.y = ev.clientY;
      if (!d.on) {
        const dist = Math.hypot(d.x - d.sx, d.y - d.sy);
        if (touch) { if (dist > 8) finish(null); return; }   // a swipe before the hold is a scroll
        if (dist < 6) return;
        start();
      }
      ev.preventDefault(); place();
    };
    const finish = ev => {
      clearTimeout(hold);
      document.removeEventListener("pointermove", move); document.removeEventListener("pointerup", finish); document.removeEventListener("pointercancel", finish);
      document.removeEventListener("touchmove", noScroll);
      if (libDrag === d) libDrag = null;
      if (!d.on) return;
      unpush();   // everyone back where they were; the drop below lays them out the same way for good
      eatLibClick = Date.now();
      if (d.g) d.g.remove();
      document.body.classList.remove("libdragging"); $("#bloomCard").classList.remove("dropok");
      if (window.Plan.zonesOff) window.Plan.zonesOff();
      if (!ev || ev.type !== "pointerup") return;
      if (d.over === "plan") { const pt = window.Plan.clientToBed(d.x, d.y); dropPlantAt(p.id, pt.x, pt.y); }
      else if (d.over === "timeline") dropPlantAuto(p.id);
    };
    document.addEventListener("pointermove", move, { passive: false }); document.addEventListener("pointerup", finish); document.addEventListener("pointercancel", finish);
    document.addEventListener("touchmove", noScroll, { passive: false });
  }
  // dropped on the bed plan: right where it was let go, and the plants around it step aside. Off the bed or on
  // top of an object, it goes to the nearest open spot instead.
  function dropPlantAt(id, x, y) {
    const pl = byId[id], r = Geo.spFt(pl) / 2; notice = ""; noFit = [];
    S.placements = S.placements.filter(q => !q.c);
    const blocks = (S.objects || []).map(Geo.objBlock).filter(Boolean);
    const inside = Geo.pip(bed.poly, x, y) && Geo.edgeDist(bed.poly, x, y) >= r * 0.4 && !blocks.some(b => Geo.objDist(b, x, y) < r * 0.5);
    if (inside) {
      const orig = S.placements.map(q => ({ x: q.x, y: q.y })).concat([{ x, y }]);
      S.placements.push({ id, x, y }); makeRoom(new Set([S.placements.length - 1]), orig);
    } else {
      const q = Geo.placeAt(bed, byId, S.placements, id, x, y);
      if (!q) { toast(`No room for ${pl.name} near there. Try another spot.`); refresh(); return; }
      S.placements.push(q);
    }
    if (S.removed) delete S.removed[id];
    recarpet(); refresh();
    const last = S.placements[S.placements.length - 1], z = zoneAt(last.x, last.y);
    toast(`Added ${pl.name}.` + (z && pl.sun && !pl.sun.includes(z) && pl.sun.some(s => zonesPresent().has(s)) ? ` It doesn't like ${({ full: "full sun", part: "part shade", shade: "shade" })[z]} there, though.` : ""), 2600);
  }
  // dropped on the Garden Timeline: placed for you, short plants in front and tall ones behind, in light it likes
  function dropPlantAuto(id) {
    const pl = byId[id]; notice = ""; noFit = [];
    if (S.removed) delete S.removed[id];
    const ok = addOne(id, true); if (!ok) addWaiting(id, 1); window.Stats && Stats.add(id);
    refresh();
    toast(ok ? `Added ${pl.name}, placed by height in light it likes.` : `No room left for ${pl.name} in light it likes. It's on the shopping list.`, 3000);
  }
  // ---------- the Plants list ----------
  // Two tabs (everything that fits, or just what's in the bed), search, filters and a sort. Each plant shows
  // "+ Add", or a - count + stepper once it's in the bed. Every matching plant is listed; the column scrolls.
  let showKey = false, libSig = null;
  // The list is drawn again after every change. If the keyboard was on a plant's button (+ Add, − or +, Details),
  // it goes back to that plant afterwards: + Add becomes that plant's +, and the last − becomes its + Add.
  function renderLibrary() {
    const a = document.activeElement, row = a && a.closest ? a.closest("#lib .pcard") : null;
    const id = row && row.dataset.id, was = !row ? "" : a.tagName === "A" ? "a" : a.classList.contains("q-") ? "q-" : "add";
    drawLibrary();
    if (!id || (document.activeElement && document.activeElement !== document.body)) return;
    const now = [...document.querySelectorAll("#lib .pcard")].find(r => r.dataset.id === id); if (!now) return;
    const t = was === "a" ? now.querySelector("a") : (was === "q-" && now.querySelector('[class~="q-"]')) || now.querySelector('[class~="q+"]') || now.querySelector(".pc-add");
    if (t) t.focus({ preventScroll: true });
  }
  function drawLibrary() {
    const c = counts(), f = S.filter, tab = f.tab === "bed" ? "bed" : f.tab === "picks" ? "picks" : "all", myPicks = PL.filter(p => isPick(p.id));
    const nMatch = PL.filter(matchesPrefs).length, inBed = PL.filter(p => c[p.id] > 0), outside = inBed.filter(p => !matchesPrefs(p)).length;
    $("#libLede").innerHTML = `${TOUCH ? "Tap" : "Click"} a plant to add it to your bed, and use − and + to change how many. <button type="button" class="whybtn" id="keyBtn">${showKey ? "Hide the icon key" : "What do the icons mean?"}</button>` +
      (outside ? `<span class="liboff"><span class="ic ic-off" data-k="off" data-tip="Outside your garden choices">–</span> ${outside} plant${outside > 1 ? "s" : ""} in your bed ${outside > 1 ? "don't" : "doesn't"} fit your garden choices.</span>` : "");
    $("#keyBtn").onclick = () => { showKey = !showKey; renderLibrary(); };
    const key = $("#libKey"); key.hidden = !showKey; key.innerHTML = showKey ? KEY() : "";
    // tabs
    const tabs = $("#libTabs"); tabs.innerHTML = "";
    [["picks", "My picks", myPicks.length], ["all", "All that fit", nMatch], ["bed", "On the bed", inBed.length]].forEach(([v, t, n]) => {
      const b = document.createElement("button"); b.type = "button"; b.className = "libtab libtab-" + v + (tab === v ? " on" : ""); b.setAttribute("aria-pressed", tab === v ? "true" : "false"); b.innerHTML = `${t} <span>${n}</span>`;
      b.onclick = () => { S.filter.tab = v; renderLibrary(); save(); }; tabs.appendChild(b);
    });
    // which plants, in what order
    let list = tab === "bed" ? inBed.filter(p => passes(p)) : tab === "picks" ? myPicks.filter(p => passes(p, true)) : PL.filter(p => passes(p));   // (not filter(passes): filter's second argument would be read as "ignore the garden choices")
    const sorters = { name: (a, b) => a.name.localeCompare(b.name), height: (a, b) => Geo.hMean(a) - Geo.hMean(b) || a.name.localeCompare(b.name), bloom: (a, b) => (a.bloom ? a.bloom[0] : 99) - (b.bloom ? b.bloom[0] : 99) || a.name.localeCompare(b.name) };
    list.sort(sorters[f.sort] || sorters.name);
    $("#libN").textContent = list.length + (list.length === 1 ? " plant" : " plants");
    $("#fReset").disabled = !(f.q || f.height || f.sun || f.color || f.all || (f.group && f.group !== "none"));
    renderColorDots();
    const box = $("#lib"); box.style.minHeight = box.offsetHeight + "px"; box.innerHTML = "";
    requestAnimationFrame(() => { box.style.minHeight = ""; });
    if (tab === "picks") {   // the way to the photos, and a word about how picks are used
      const row = document.createElement("div"); row.className = "pickrow";
      row.innerHTML = myPicks.length ? '<span>Suggest a planting uses these first.</span>' : '<span><b>No picks yet.</b> ' + (TOUCH ? "Tap" : "Click") + ' the heart on any plant you like, here or in the photos. Suggest a planting then builds the bed around them.</span>';
      const b = document.createElement("button"); b.type = "button"; b.className = "btn small" + (myPicks.length ? "" : " primary"); b.id = "pickOpen"; b.textContent = myPicks.length ? "Pick more from photos" : "Pick from photos"; b.onclick = () => openPicker(); row.appendChild(b);
      box.appendChild(row);
      if (!myPicks.length) return;
    }
    if (!list.length) {
      if (tab === "bed" && !inBed.length) { box.innerHTML = '<div class="empty">Nothing on the bed yet. Switch to <b>All that fit</b> and add some plants, or press <b>Suggest a planting</b>.</div>'; return; }
      // Nothing to show. Say why, and offer the way out: plants that match the search but are left out by a
      // step choice are named with the choice that hides them; otherwise it is the search or the filters.
      const hidden = tab !== "all" ? [] : PL.filter(p => passes(p, true)), d = document.createElement("div"); d.className = "empty why"; d.setAttribute("role", "status");
      const btn = (label, fn, cls) => { const b = document.createElement("button"); b.type = "button"; b.className = "btn small" + (cls ? " " + cls : ""); b.textContent = label; b.onclick = fn; d.appendChild(b); };
      const filtered = f.height || f.sun || f.color;
      if (hidden.length) {
        const steps = [];
        d.innerHTML = `<p><b>${hidden.length === 1 ? esc(hidden[0].name) + " matches, but is" : hidden.length + " plants match, but are"} left out by your garden choices.</b></p><ul>` +
          hidden.slice(0, 4).map(p => { const w = whyLeftOut(p); w.forEach(x => { if (!steps.includes(x.step)) steps.push(x.step); }); return `<li><b>${esc(p.name)}</b>: ${esc(w.map(x => x.why).join("; "))} (${esc([...new Set(w.map(x => STEP_NAME[x.step]))].join(", "))})</li>`; }).join("") +
          (hidden.length > 4 ? `<li>and ${hidden.length - 4} more</li>` : "") + "</ul>";
        btn(hidden.length === 1 ? "Show it anyway" : "Show them anyway", () => { S.filter.all = true; renderLibrary(); save(); }, "primary");
        steps.slice(0, 2).forEach(s => btn("Change " + STEP_NAME[s], () => showStep(s)));
      } else if (f.q && !filtered) {
        d.innerHTML = `<p><b>No plant on the site matches “${esc(f.q)}”.</b> Check the spelling, or try part of the name or a flower color.</p>`;
        btn("Clear the search", () => $("#fReset").click(), "primary");
      } else {
        d.innerHTML = `<p><b>No plants match${f.q ? " “" + esc(f.q) + "” with" : ""} the ${[f.sun && "light", f.height && "height", f.color && "color"].filter(Boolean).join(", ").replace(/, ([^,]*)$/, " and $1") || "search"} filter${[f.sun, f.height, f.color].filter(Boolean).length > 1 ? "s" : ""}${tab === "bed" ? " among the plants in your bed" : ""}.</b></p>`;
        btn("Reset filters", () => $("#fReset").click(), "primary");
      }
      box.appendChild(d);
      return;
    }
    // folding groups by bloom season (or one plain list); a search or a color opens every group with a match
    const gby = GROUPINGS[f.group] ? f.group : "none";   // "Show all" (one A-to-Z list) is the default
    const groups = gby === "none" ? [{ key: "", plants: list }] : GROUPINGS[gby].groups.map(([key, t, sub, test]) => ({ key: gby + ":" + key, t, sub, plants: list.filter(test) })).filter(g => g.plants.length);
    if (!S.libOpen || S.libOpen.spring !== undefined) S.libOpen = {};   // (older saves kept the open groups under bare names)
    // any change to the search, filters, grouping or sort folds every group back up (the page's first draw keeps the saved folds)
    const sig = [f.q, f.height, f.sun, f.color, f.group, f.sort].map(v => v || "").join("|");
    if (libSig !== null && libSig !== sig) S.libOpen = {};
    libSig = sig;
    const open = S.libOpen;
    groups.forEach((g, gi) => {
      if (g.key) {
        const isOpen = !!open[g.key], h = document.createElement("button");
        h.type = "button"; h.className = "lgroup" + (isOpen ? " open" : "");
        h.innerHTML = `<span class="lg-arr">▸</span><span class="lg-t">${g.t}</span>${g.sub ? `<span class="lg-sub">${g.sub}</span>` : ""}<span class="lg-n">${g.plants.length}</span>`;
        h.onclick = () => { open[g.key] = !open[g.key]; renderLibrary(); save(); };
        box.appendChild(h);
        if (!isOpen) return;
      }
      g.plants.forEach(p => box.appendChild(plantCard(p, c)));
    });
  }
  // the Bloom season groups, by the month a plant starts blooming
  const bStart = p => p.bloom ? p.bloom[0] : null;
  const SEASONS = [
    ["spring", "Spring", "March to May", p => bStart(p) !== null && bStart(p) < 6],
    ["early", "Early summer", "June", p => bStart(p) >= 6 && bStart(p) < 7],
    ["mid", "Midsummer", "July and August", p => bStart(p) >= 7 && bStart(p) < 9],
    ["fall", "Fall", "September on", p => bStart(p) >= 9],
    ["leaves", "Grown for leaves", "ferns, grasses, sedges", p => bStart(p) === null]];
  // the other ways to group the list
  const GROUPINGS = {
    season: { label: "Bloom season", groups: SEASONS },
    type: { label: "Plant type", groups: [
      ["clump", "Perennials", "flowers and leafy clumps", p => p.kind === "clump" && !p.annual && !p.shrub],
      ["grass", "Grasses and sedges", "", p => p.kind === "grass" && !p.annual],
      ["fern", "Ferns", "", p => p.kind === "fern" && !p.annual],
      ["mat", "Groundcovers", "low and spreading", p => p.kind === "mat" && !p.annual],
      ["bulb", "Bulbs", "plant in fall", p => p.kind === "bulb" && !p.annual],
      ["annual", "Annuals", "plant every spring", p => p.annual],
      ["shrub", "Shrubs", "woody: prune, don't cut down", p => p.shrub]] },
    origin: { label: "Native status", groups: [
      ["nat", "Michigan natives", "from a native nursery", p => p.native && !p.gfav],
      ["both", "Natives sold at garden centers", "both marks", p => p.native && p.gfav],
      ["gar", "Garden favorites", "not native", p => !p.native]] },
    light: { label: "Light", groups: [
      ["full", "Full sun", "6 or more hours", p => p.sun.includes("full")],
      ["part", "Part shade", "3 to 6 hours", p => p.sun.includes("part")],
      ["shade", "Shade", "under 3 hours", p => p.sun.includes("shade")]] },
    deer: { label: "Deer", groups: [
      ["ok", "Deer seldom eat", "Rutgers A or B", p => p.deer === "A" || p.deer === "B"],
      ["some", "Deer sometimes eat", "Rutgers C", p => p.deer === "C"],
      ["often", "Deer often eat", "Rutgers D", p => p.deer === "D"],
      ["nr", "Not rated", "no Rutgers rating", p => !p.deer]] },
    cleanup: { label: "Fall cleanup", groups: [
      ["stand", "Leave standing for winter", "cut back in spring", p => !inCut(p, "fall") && !inCut(p, "bulb") && !inCut(p, "ephemeral") && !p.annual && !p.shrub],
      ["fall", "Cut back in fall", "after a few hard frosts", p => inCut(p, "fall")],
      ["fades", "Fades away by summer", "bulbs and spring ephemerals", p => inCut(p, "bulb") || inCut(p, "ephemeral")],
      ["annual", "Pull out after frost", "annuals", p => p.annual],
      ["shrub", "Prune, don't cut down", "shrubs", p => p.shrub]] },
  };
  const inCut = (p, g) => !!(window.CARE_DATA && window.CARE_DATA.CUT[g] && window.CARE_DATA.CUT[g].includes(p.id));
  const COLORS = [["white", "White"], ["yellow", "Yellow"], ["orange", "Orange"], ["red", "Red"], ["pink", "Pink"], ["purple", "Purple"], ["blue", "Blue"], ["green", "Green: no flowers, or green flowers"]].map(c => [c[0], c[1], Theme.flower[c[0]]]);   // dot colours: theme.js
  function renderColorDots() {
    const box = $("#fColor"); if (!box) return; box.innerHTML = "";
    COLORS.forEach(([v, t, hex]) => {
      const b = document.createElement("button"); b.type = "button"; b.className = "lc-dot" + (S.filter.color === v ? " on" : "");
      b.style.background = hex; b.title = S.filter.color === v ? t + " (click again to show all colors)" : t; b.setAttribute("aria-label", t);
      b.onclick = () => { S.filter.color = S.filter.color === v ? "" : v; renderLibrary(); save(); };
      box.appendChild(b);
    });
  }
  function plantCard(p, c) {
    {
      const n = c[p.id] || 0, on = n > 0, d = document.createElement("div");
      d.className = "pcard" + (on ? " on" : ""); d.dataset.id = p.id;
      d.innerHTML = `<img src="${imgSrc(p.id)}" alt="" width="72" height="72" loading="lazy" decoding="async">${heartBtn(p, "pc-heart")}<div class="pc-main"><div class="nm">${esc(p.name)}${icons(p, !matchesPrefs(p))}</div><div class="meta">${esc(tallWords(p))} tall · ${esc(bloomWords(p))}${p.annual ? " · annual" : p.shrub ? " · shrub" : ""}</div>${(window.PLANT_PAGES || []).includes(p.id) ? `<a class="pc-info" href="plant.html?id=${encodeURIComponent(p.id)}" aria-label="Details about ${esc(p.name)}" title="Open ${esc(p.name)}'s own page: photo, care, companions, where to buy">Details</a>` : ""}</div>` +
        (on ? `<div class="pc-qty" role="group" aria-label="${esc(p.name)}: ${n} in the bed"><button type="button" class="q-" title="One fewer" aria-label="One fewer ${esc(p.name)}">−</button><b title="${n} in the bed">${n}</b><button type="button" class="q+" title="One more" aria-label="One more ${esc(p.name)}">+</button></div>` : `<button type="button" class="pc-add" title="Add ${esc(p.name)} to the bed" aria-label="Add ${esc(p.name)} to the bed">+ Add</button>`);
      d.querySelector(".pc-heart").onclick = e => { e.stopPropagation(); togglePick(p.id); };
      d.onclick = e => { if (e.target.closest(".pc-qty, .pc-info, .pc-heart")) return; if (eatLibClick && Date.now() - eatLibClick < 400) return; if (!on) togglePlant(p.id); };
      d.addEventListener("pointerdown", e => { if (!e.target.closest(".pc-info")) libDragDown(e, p); }); d.addEventListener("dragstart", e => e.preventDefault());   // no browser image-drag
      if (on) { d.querySelector(".q-").onclick = e => { e.stopPropagation(); setQty(p.id, -1); }; d.querySelector(".q\\+").onclick = e => { e.stopPropagation(); setQty(p.id, 1); }; }
      d.title = on ? `${n} in the bed. Use − and + to change how many.` : `Click to add ${p.name}`;
      // pointing at a plant shades the parts of the bed whose light doesn't suit it
      d.onmouseenter = () => { setHover(p.id); if (!libDrag && window.Plan.zonesForSun) window.Plan.zonesForSun(p.sun, true); };
      d.onmouseleave = () => { setHover(null); if (!libDrag && window.Plan.zonesOff) window.Plan.zonesOff(); };
      return d;
    }
  }
  const refreshLibGroup = bindSelectBtn("libGroup",
    () => [{ value: "none", label: "Show all" }].concat(Object.entries(GROUPINGS).map(([value, g]) => ({ value, label: g.label }))),
    () => S.filter.group || "none",
    v => { S.filter.group = v; renderLibrary(); save(); });
  const refreshLibSort = bindSelectBtn("libSort",
    () => [{ value: "name", label: "A to Z" }, { value: "height", label: "Short to tall" }, { value: "bloom", label: "First to bloom" }],
    () => S.filter.sort || "name",
    v => { S.filter.sort = v; renderLibrary(); save(); });

  // ---------- bloom chart ----------
  // placements of a chosen plant actually sitting in each painted sun zone, e.g. {full: 2, part: 1}
  function plantZoneCounts(id) {
    const m = {}; S.placements.forEach(p => { if (p.id !== id) return; const z = zoneAt(p.x, p.y); if (z) m[z] = (m[z] || 0) + 1; });
    return m;
  }
  function renderBloom() {
    const c = counts();
    $("#monthsHead").innerHTML = Ch.MONTHS.map(m => `<div data-s="${m[0]}">${m}</div>`).join("");
    renderGardenCare();
    let list = PL.slice();
    if (S.bloomFilter === "sel") list = list.filter(p => c[p.id] > 0);
    else list = list.filter(p => matchesPrefs(p) || c[p.id] > 0);
    const sorters = { start: (a, b) => (a.bloom ? a.bloom[0] : 99) - (b.bloom ? b.bloom[0] : 99) || a.name.localeCompare(b.name), name: (a, b) => a.name.localeCompare(b.name), height: (a, b) => Geo.hMean(a) - Geo.hMean(b) };
    list.sort(sorters[S.bloomSort] || sorters.start);
    const box = $("#bloomRows"); box.innerHTML = "";
    if (!list.length) { box.innerHTML = '<div class="empty">Nothing chosen yet. Switch to "All plants" and click + Add on some rows.</div>'; }
    else {
      const badN = {}; lightBadIdx().forEach(i => { const id = S.placements[i].id; badN[id] = (badN[id] || 0) + 1; });
      const row = (p, qty, zone) => {
        const on = c[p.id] > 0, r = document.createElement("div");
        // a plant set in light it doesn't like (the dotted gold edge on the bed plan) is marked here too
        const bad = on && (zone ? qty > 0 && !p.sun.includes(zone) : badN[p.id] > 0), badQ = zone ? qty : badN[p.id];
        r.className = "brow" + (on ? "" : " off") + (bad ? " badlight" : ""); r.dataset.id = p.id;
        let bar;
        if (p.bloom) { const a = Ch.pct(p.bloom[0]), b = Ch.pct(p.bloom[1]); bar = `<div class="bar" style="left:${a}%;width:${b - a}%;background:${p.hex}" title="${esc(Ch.bloomText(p))}: ${esc(p.color)}"></div>`; }
        else bar = `<div class="bar leaf" style="left:2%;width:96%" title="Foliage plant, green all season"></div>`;
        bar += carePills(p);
        r.innerHTML = `<div class="lab"><img src="${imgSrc(p.id)}" alt="" width="44" height="44" loading="lazy" decoding="async"><div class="nm">${esc(p.name)}${icons(p)}<small>${on ? "×" + qty + " · " : ""}${esc(Ch.bloomText(p))}</small>${bad ? `<em class="badl" title="It is planted where the light doesn't suit it. Move it on the bed plan, or use Move it under the plan.">${badQ > 1 ? badQ + " in" : "In"} the wrong light</em>` : ""}</div></div><div class="track">${bar}</div>`;
        r.onclick = e => { if (e.target.closest(".addbtn")) return; if (eatRowClick && Date.now() - eatRowClick < 400) return; if (on) pickFromChart(p.id, e.ctrlKey || e.metaKey); };
        if (zone) { r.dataset.zone = zone; if (on && qty > 0) { r.classList.add("canmove"); r.title = "Drag into another sun section to move it there on the bed plan"; r.addEventListener("pointerdown", e => rowDragDown(e, r, p, zone)); } }
        if (!on) { const ab = document.createElement("button"); ab.type = "button"; ab.className = "addbtn"; ab.textContent = "+ Add"; ab.setAttribute("aria-label", "Add " + p.name + " to the bed"); ab.onclick = () => togglePlant(p.id); r.querySelector(".nm").appendChild(ab); }
        r.onmouseenter = () => setHover(p.id); r.onmouseleave = () => setHover(null);
        return r;
      };
      // when the bed has more than one painted sun zone, split the timeline into a section per zone:
      // a chosen plant shows under the zone(s) it's actually planted in (with that zone's own count);
      // an unchosen plant shows under every zone it tolerates, so it's clear where it could go.
      const zones = sunActive() ? zonesPresent() : null;
      const zoneOrder = ["full", "part", "shade"].filter(z => zones && zones.has(z));
      if (zoneOrder.length > 1) {
        zoneOrder.forEach(z => {
          const rows = [];
          list.forEach(p => {
            if (c[p.id] > 0) { const qty = plantZoneCounts(p.id)[z] || 0; if (qty) rows.push({ p, qty }); }
            else if (p.sun && p.sun.includes(z)) rows.push({ p, qty: 0 });
          });
          if (!rows.length) return;
          const head = document.createElement("div"); head.className = "zone-head"; head.dataset.zone = z; head.innerHTML = `<i style="background:${SUNCOL[z]}"></i>${{ full: "Full sun", part: "Part shade", shade: "Shade" }[z]}<span class="zh-hrs">${window.Plan.ZONE_TIP[z].replace(/^[^:]+: /, "")}</span>`;
          box.appendChild(head);
          rows.forEach(({ p, qty }) => box.appendChild(row(p, qty, z)));
        });
      } else {
        list.forEach(p => box.appendChild(row(p, c[p.id] || 0)));
      }
    }
    // coverage of chosen plants
    const cov = Ch.bloomCounts(selected()), mx = Math.max(1, ...cov);
    $("#cover").innerHTML = cov.map(n => `<div class="covcell" style="background:${n === 0 ? Theme.chart.none : Ch.shade(Theme.chart.leaf, 0.8 - 0.3 * (n / mx))}${n === 0 ? ";color:var(--ink)" : ""}">${n}</div>`).join("");
    const gaps = Ch.MONTHS.filter((m, i) => cov[i] === 0 && i < 7);
    $("#coverNote").textContent = !selected().length ? "" : gaps.length ? `Gap: nothing chosen is in bloom in ${gaps.join(", ")}. Look for plants with a bar there, or lean on the foliage plants.` : "Something is in bloom in every month from April to October.";
  }

  // ---------- care timing ----------
  const SPROUT = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 11V6.5M6 6.8C6 4.2 4.2 2.8 1.6 3c0 2.4 1.8 3.8 4.4 3.8zM6 6.2c0-2.6 1.8-4 4.4-3.8 0 2.4-1.8 3.8-4.4 3.8z" fill="currentColor" stroke="currentColor" stroke-width=".8" stroke-linejoin="round"/></svg>';
  const CARE_ICON = { prep: SPROUT, cut: "✂", trim: "✂", divide: "↔", bulbs: "●", mulch: "≋", lift: "↑", replant: "↓", dig: "↑" };
  const CARE_LAB = { prep: "Prep", cut: "Cut back", trim: "Optional trim", lift: "Dig up", replant: "Replant", mulch: "Winter mulch" };
  function pill(k, w, tip, label, top) {
    const a = Ch.pct(w.a), b = Ch.pct(w.b);
    return `<span class="cpill k-${k}${label ? " big" : ""}" data-k="${k}" data-tip="${esc(tip)}" style="left:${a}%;width:${Math.max(1.2, b - a)}%${top == null ? "" : ";top:" + top + "px"}"><i>${CARE_ICON[k]}</i>${label ? "<b>" + esc(label) + "</b>" : ""}</span>`;
  }
  // every care mark sits on one line through the middle of the bloom bar; marks whose dates overlap stack up
  // (two or more lines), still centered on that middle line
  function carePills(p) {
    const c = window.Care.careFor(p), items = [];
    ["prep", "cut", "trim"].forEach(k => { if (c[k]) items.push([k, c[k], (p.annual && k === "cut" ? "Pull out" : p.shrub && k === "cut" ? "Prune" : CARE_LAB[k]) + ": " + c[k].text + (k === "prep" || (k === "cut" && !c.prep) ? " " + c.divide : "")]); });
    if (c.divideW) items.push(["divide", c.divideW, "Divide: " + c.divideW.text]);
    const how = p.annual ? "annual" : (c.winter && c.winter.how) || "";   // annuals have no winter care
    ["lift", "replant", "mulch"].forEach(k => { if (c[k]) items.push([k, c[k], (how === "annual" && k === "replant" ? "Plant new" : how === "pot" && k === "lift" ? "Bring indoors" : CARE_LAB[k]) + ": " + c[k].text]); });
    items.sort((x, y) => x[1].a - y[1].a);
    const ends = [];                                   // where each stacked line is busy until, in % across the track
    items.forEach(it => {
      const pa = Ch.pct(it[1].a), pb = Math.max(Ch.pct(it[1].b), pa + 1.2);
      let ln = ends.findIndex(e => pa >= e - 0.01); if (ln < 0) { ln = ends.length; ends.push(0); }
      ends[ln] = pb; it.push(ln);
    });
    const n = Math.max(1, ends.length), H = 11, GAP = 1, mid = 19, top0 = mid - (n * H + (n - 1) * GAP) / 2;
    return items.map(it => pill(it[0], it[1], it[2], null, +(top0 + it[3] * (H + GAP)).toFixed(1))).join("");
  }
  function renderGardenCare() {
    // the care timing is drawn on each plant's own row; this is just the key
    const box = $("#gardenCare"); if (!box) return;
    box.innerHTML = `<div class="gc-key"><b>Care on each plant (${TOUCH ? "tap" : "hover or tap"} a bar):</b> <span class="cpill k-prep"><i>${SPROUT}</i></span> prep <span class="cpill k-cut"><i>✂</i></span> cut back <span class="cpill k-trim"><i>✂</i></span> optional trim for more flowers <span class="cpill k-divide"><i>↔</i></span> divide <span class="cpill k-lift"><i>↑</i></span> dig up / bring in <span class="cpill k-replant"><i>↓</i></span> replant <span class="cpill k-mulch"><i>≋</i></span> winter mulch</div>`;
  }

  // ---------- small to big chart ----------
  function renderOrder() {
    const sel = selected().sort((a, b) => Geo.hMean(a) - Geo.hMean(b) || a.name.localeCompare(b.name));
    const host = $("#ochart"); host.innerHTML = "";   // the icon key lives under the bed plan (and behind "What do the icons mean?" in the plant list)
    if (!sel.length) { host.innerHTML = '<div class="empty" style="padding:18px">Choose some plants and they will line up here from smallest to biggest.</div>'; return; }
    // one scale for every row (like the PDF), so 1 ft is the same height everywhere
    const maxH = Math.max(...sel.map(p => p.hHi)), k = Math.max(1.6, Math.min(3.2, 230 / maxH));
    const colW = p => Math.max(Math.max(14, p.spacing * k) + 8, 96) + 6;
    const avail = Math.max(300, host.clientWidth - 70);
    const rows = []; let row = [], used = 0;
    sel.forEach(p => { const cw = colW(p); if (row.length && used + cw > avail) { rows.push(row); row = []; used = 0; } row.push(p); used += cw; });
    if (row.length) rows.push(row);
    rows.forEach((list, ri) => {
      const tall = Math.max(...list.map(p => Math.max(14, p.hHi * k))), top = 34, plotH = Math.ceil(tall) + top;
      const rw = document.createElement("div"); rw.className = "orow";
      if (ri === 0) { const t = document.createElement("div"); t.className = "otitle"; t.innerHTML = "SIDE VIEW <span>(heights to scale)</span>"; rw.appendChild(t); }
      const grid = document.createElement("div"); grid.className = "gridlines"; grid.style.height = plotH + "px";
      for (let ft = 1; ft * 12 * k <= tall + 2; ft++) { const l = document.createElement("div"); l.style.top = (plotH - ft * 12 * k) + "px"; l.innerHTML = `<span>${ft} ft</span>`; grid.appendChild(l); }
      rw.appendChild(grid);
      const ground = document.createElement("div"); ground.className = "oground"; ground.style.top = (plotH - 1) + "px"; rw.appendChild(ground);
      const cols = document.createElement("div"); cols.className = "orow-cols";
      list.forEach(p => {
        const w = Math.max(14, p.spacing * k), H = Math.max(14, p.hHi * k), col = document.createElement("div");
        col.className = "ocol"; col.dataset.id = p.id; col.style.width = (colW(p) - 6) + "px";
        col.innerHTML = `<div class="oplot" style="height:${plotH}px"><div class="oh-top" style="top:${Math.max(0, plotH - H - 17)}px">${Ch.heightText(p)}</div>${Ch.silSVG(p, k)}</div>`
          + `<div class="dim" style="width:${w}px"><i></i><b>${p.spacing} in apart</b></div>`
          + `<img src="${imgSrc(p.id)}" alt="" width="84" height="63" loading="lazy" decoding="async"><div class="on">${esc(p.name)}${icons(p)}</div>`;
        col.onclick = e => pickFromChart(p.id, e.ctrlKey || e.metaKey);
        col.onmouseenter = () => setHover(p.id); col.onmouseleave = () => setHover(null);
        cols.appendChild(col);
      });
      rw.appendChild(cols); host.appendChild(rw);
    });
    const bar = document.createElement("div"); bar.className = "ofrontback";
    bar.innerHTML = "<span>FRONT <small>(lawn / path side)</small></span><i></i><span>BACK <small>(fence / house / trees)</small></span>";
    host.appendChild(bar);
  }
  let orderResizeT = null;
  window.addEventListener("resize", () => { clearTimeout(orderResizeT); orderResizeT = setTimeout(() => { if (typeof renderOrder === "function" && $("#ochart")) renderOrder(); }, 200); });
  // The chart fits as many plants in a row as its width allows. Drawn while its stage is hidden it has no width,
  // so it is drawn again whenever its width really changes (for example on coming back to Arrange).
  if (window.ResizeObserver) { let ow = -1; new ResizeObserver(es => { const w = Math.round(es[0].contentRect.width); if (w === ow) return; ow = w; if (w > 0 && typeof renderOrder === "function") requestAnimationFrame(() => renderOrder()); }).observe($("#ochart")); }

  // ---------- shopping list ----------
  function renderShop() {
    const sel = selected().sort((a, b) => Geo.hMean(a) - Geo.hMean(b)), c = counts();
    const t = $("#shop");
    if (!sel.length) { t.innerHTML = '<tbody><tr><td class="empty">No plants chosen yet.</td></tr></tbody>'; return; }
    t.innerHTML = `<thead><tr><th>Plant</th><th>How many</th><th>Spacing</th><th>Height</th><th>Blooms</th></tr></thead><tbody>` +
      sel.map(p => `<tr data-id="${p.id}"><td class="shp"><img src="${imgSrc(p.id)}" alt="" width="48" height="48" loading="lazy" decoding="async"><span class="shn"><b>${esc(p.name)}</b>${icons(p)}<small class="lat">${esc(p.latin)}</small>${S.waiting && S.waiting[p.id] > 0 ? `<small class="wfit">${S.waiting[p.id]} won't fit in the bed yet</small>` : ""}</span></td>
        <td><div class="stepper"><button type="button" data-d="-1" aria-label="One fewer ${esc(p.name)}">−</button><span>${c[p.id]}</span><button type="button" data-d="1" aria-label="One more ${esc(p.name)}">+</button></div>${p.clump ? `<small class="bulbn">spots, about ${c[p.id] * p.clump} bulbs</small>` : ""}</td>
        <td>${p.spacing} in</td><td>${Ch.heightText(p)}</td><td>${esc(Ch.bloomText(p))}</td></tr>`).join("") +
      `</tbody><tfoot><tr><td>Total</td><td>${S.placements.length + waitTotal()} plants</td><td colspan="3"></td></tr></tfoot>`;
    t.querySelectorAll("tr[data-id]").forEach(tr => {
      const id = tr.dataset.id;
      tr.querySelectorAll("button").forEach(b => b.onclick = () => setQty(id, +b.dataset.d));
      tr.onclick = e => { if (e.target.closest("button") || e.target.tagName === "IMG" || e.target.closest("a")) return; pickFromChart(id, e.ctrlKey || e.metaKey); };
      tr.onmouseenter = () => setHover(id); tr.onmouseleave = () => setHover(null);
    });
  }

  // ---------- plan ----------
  // ---------- round 3: season view, plants growing in, the empty-bed card, the finish ribbon ----------
  // None of this is part of the garden: it is never saved, never undone and never reaches the PDF.
  let season = null;                       // the month shown on the bed plan (4 to 10), or null for the everyday look
  let growUntil = 0, lastPlN = null;       // plants just added "grow in" on the next drawing
  let ribbonOn = null, seasonTimer = 0;
  const SEASON_MONTHS = [4, 5, 6, 7, 8, 9, 10], MONTH_NAME = { 4: "April", 5: "May", 6: "June", 7: "July", 8: "August", 9: "September", 10: "October" };
  const growSoon = () => { growUntil = performance.now() + 300; };
  const placedKinds = () => { const ids = new Set(S.placements.map(p => p.id)); return PL.filter(p => ids.has(p.id)); };
  function seasonText() {
    if (season == null) return S.placements.length ? "Slide to see the bed month by month" : "";
    const kinds = placedKinds(), n = kinds.filter(p => window.Plan.bloomsIn(p, season)).length;
    return MONTH_NAME[season] + ": " + (kinds.length ? n + " of " + kinds.length + " kind" + (kinds.length === 1 ? "" : "s") + " in bloom" : "no plants yet");
  }
  function syncSeason() {
    const box = $("#season"), r = $("#seasonRange"); if (!box || !r) return;
    const i = season == null ? 0 : SEASON_MONTHS.indexOf(season) + 1, t = seasonText();
    if (+r.value !== i) r.value = i;
    r.setAttribute("aria-valuetext", season == null ? "All year" : t);
    $("#seasonNote").textContent = t;
    box.classList.toggle("on", season != null); box.classList.toggle("playing", !!seasonTimer);
    // a dot over each month: filled when something on the bed is in bloom then, hollow when nothing is
    const kindsNow = placedKinds(); box.classList.toggle("dots", kindsNow.length > 0);
    box.querySelectorAll(".season-ticks span").forEach((s, k) => {
      s.classList.toggle("on", k === i);
      const b = k > 0 && kindsNow.length ? kindsNow.some(p => window.Plan.bloomsIn(p, SEASON_MONTHS[k - 1])) : null;
      s.classList.toggle("has", b === true); s.classList.toggle("none", b === false);
    });
    const pb = $("#seasonPlay"), lab = seasonTimer ? "Stop" : "Play through the months"; pb.setAttribute("aria-label", lab); pb.title = lab;
  }
  function stopSeasonPlay() { clearTimeout(seasonTimer); seasonTimer = 0; }
  // i: 0 = all year (the everyday look), 1 to 7 = April to October
  function setSeason(i, playing) {
    if (!playing) stopSeasonPlay();
    season = i > 0 && i <= SEASON_MONTHS.length ? SEASON_MONTHS[i - 1] : null;
    window.Plan.setSeason(season); syncSeason();
  }
  function playSeason() {
    if (seasonTimer) { stopSeasonPlay(); syncSeason(); return; }
    let i = season == null || season === 10 ? 1 : SEASON_MONTHS.indexOf(season) + 2;
    const tick = () => {
      if (i > SEASON_MONTHS.length) { seasonTimer = 0; setSeason(0); return; }     // after October, back to the everyday look
      seasonTimer = setTimeout(tick, 1300); setSeason(i++, true);
    };
    tick();
  }
  (function () {
    const ticks = $("#seasonTicks"); if (!ticks) return;
    ticks.innerHTML = "<span>All<i> year</i></span>" + SEASON_MONTHS.map(m => "<span>" + MONTH_NAME[m].slice(0, 3) + "</span>").join("");
    ticks.querySelectorAll("span").forEach((s, k) => s.addEventListener("click", () => setSeason(k)));
    $("#seasonRange").addEventListener("input", e => setSeason(+e.target.value));
    $("#seasonPlay").addEventListener("click", playSeason);
    $("#ebSuggest").addEventListener("click", () => { $("#btnSuggest").focus({ preventScroll: true }); suggestClicked(); });
    $("#ebOwn").addEventListener("click", () => { ebOff = true; syncEmptyBed(); const q = $("#q"); if (q && FLOAT()) q.focus({ preventScroll: true }); else { const lc = $("#libCard"); if (lc) lc.scrollIntoView({ behavior: SMOOTH(), block: "start" }); }
      toast(FLOAT() ? "Pick a plant in the Plants list and press + Add, or drag it onto the bed." : "Here is the Plants list. Press + Add on any plant.", 4500); });
  })();
  // the friendly note on a bed with no plants: in the middle of an untouched bed, or a slim line under the plan
  // when the bed already holds objects or painted light (so it never covers them) or is too low to hold the card
  let ebOff = false;   // "I'll place them myself" puts the empty-bed note away until the bed has had plants again
  function syncEmptyBed() {
    const box = $("#emptyBed"); if (!box) return;
    if (S.placements.length) ebOff = false;
    { const t = box.querySelector("p"), np = (S.picks || []).length;
      if (t) t.textContent = np ? "We'll use your " + np + " pick" + (np === 1 ? "" : "s") + " and fill the gaps with plants that suit the light." : (TOUCH ? "Tap" : "Click") + " any plant in the Plants list to add it, or let the planner fill the bed for you."; }
    const show = !ebOff && !document.querySelector("#bedPanel.open, #objCard.open, #sunCard.open") && !S.placements.length && !paint && !armed && !objArmed && !pathDraw && !window.Plan.isDrawing() && !(window.Lesson && window.Lesson.on) && !document.body.classList.contains("touring");
    box.hidden = !show; if (!show) return;
    const h = $("#plan").getBoundingClientRect().height, w = $("#plan").getBoundingClientRect().width;
    const soil = document.querySelector("#plan .soil"), sr = soil ? soil.getBoundingClientRect() : { width: w, height: h };
    box.classList.toggle("small", S.objects.length > 0 || Object.keys(S.sun.cells).length > 0 || h < 290 || w < 420 || sr.width < 400 || sr.height < 215);
  }
  // the finish ribbon: the bed is full, and something is in bloom in every month from April to October
  const RIBBON_HTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="12" cy="6.5" r="3.7"/><circle cx="17.2" cy="10.3" r="3.7"/><circle cx="15.2" cy="16.4" r="3.7"/><circle cx="8.8" cy="16.4" r="3.7"/><circle cx="6.8" cy="10.3" r="3.7"/></g><circle class="rb-eye" cx="12" cy="12" r="2.7"/></svg><span><b>A full bed, with something in bloom every month</b> <span class="rb-sub">April to October</span></span>';
  const NEAR_HTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="6.5" r="3.4"/><circle cx="17.2" cy="10.3" r="3.4"/><circle cx="15.2" cy="16.4" r="3.4"/><circle cx="8.8" cy="16.4" r="3.4"/><circle cx="6.8" cy="10.3" r="3.4"/></g></svg><span>A full bed. Nearly there: <b></b>.</span>';
  function syncRibbon() {
    const box = $("#ribbon"); if (!box || (window.Lesson && window.Lesson.on)) return;
    const cov = Ch.bloomCounts(placedKinds()).slice(0, 7), gaps = SEASON_MONTHS.filter((m, i) => !cov[i]).map(m => MONTH_NAME[m]);
    const full = S.placements.length > 0 && fullnessNow() >= 95;
    // "on": the ribbon. "near ...": a quiet line naming the one or two months that still have no flowers.
    const on = full && !gaps.length ? "on" : full && gaps.length <= 2 ? "near " + gaps.join(" or ") : "";
    if (on === ribbonOn) return;
    const first = ribbonOn === null; ribbonOn = on;
    box.classList.remove("new"); box.classList.toggle("near", on.indexOf("near") === 0); box.hidden = !on;
    if (on === "on") box.innerHTML = RIBBON_HTML;
    else if (on) { box.innerHTML = NEAR_HTML; box.querySelector("b").textContent = "nothing is in bloom in " + on.slice(5) + " yet"; }
    else box.innerHTML = "";
    if (on === "on" && !first) { void box.offsetWidth; box.classList.add("new"); }      // the flourish plays once, when the bed first gets there
  }
  function syncExtras() { syncEmptyBed(); syncRibbon(); syncSeason(); }
  function planCtx() {
    return { bed, placements: S.placements, byId, view: S.view, season, selIdx, selAll: selAll(), hoverId, armed, showGrid: S.showGrid !== false,
      objects: S.objects, objSel, objArmed, pathDraw, paint, noObjTag: !objBusy, lightBad: [], warn: checksNow().warn, tipOf: plantTip, bedH: bedHandles(),
      sun: { show: !!paint || (sunActive() && S.showSun !== false), res: S.sun.res, cells: S.sun.cells, base: sunBase() } };
  }
  function renderPlan() {
    renderObjStep();
    if (selIdx < 0) extraSel = [];
    if (objSel >= S.objects.length) objSel = -1;
    { const c = planCtx(), n = S.placements.length; c.grow = lastPlN !== null && (n > lastPlN || performance.now() < growUntil); lastPlN = n; window.Plan.render(c); }
    syncExtras();
    markSel();
    const cv = S.placements.reduce((s, p) => s + Math.PI * Math.pow(byId[p.id].spacing / 24, 2), 0) / (bed.area || 1);
    const bb = bed.bb, kinds = Object.keys(counts()).length;
    $("#plan").setAttribute("aria-label", `Bed plan: ${bed.label}, ${bb.w.toFixed(1).replace(/\.0$/, "")} by ${bb.h.toFixed(1).replace(/\.0$/, "")} feet, ${S.placements.length ? S.placements.length + " plant" + (S.placements.length === 1 ? "" : "s") + " of " + kinds + " kind" + (kinds === 1 ? "" : "s") : "no plants yet"}${S.objects.length ? ", " + S.objects.length + " object" + (S.objects.length === 1 ? "" : "s") : ""}, ${fullnessNow()} percent full once grown.`);
    $("#stats").innerHTML = `<span><b>${bed.label}</b> · ${bb.w.toFixed(1).replace(/\.0$/, "")} × ${bb.h.toFixed(1).replace(/\.0$/, "")} ft</span><span><b>${Math.round(bed.area)}</b> sq ft</span><span><b>${S.placements.length}</b> plant${S.placements.length === 1 ? "" : "s"}, ${kinds} kind${kinds === 1 ? "" : "s"}</span>` + (S.objects.length ? `<span><b>${S.objects.length}</b> object${S.objects.length > 1 ? "s" : ""}</span>` : "") + `<span><span title="100% means every plant is at its recommended spacing, so the bed fills in once grown"${fullnessNow() > 100 ? ' class="overfull"' : ""}>Full when grown <b>${fullnessNow()}%</b></span>`;
    renderChecks();
    renderSelCard();
    const a = $("#armed");
    if (armed) { a.classList.add("on"); a.innerHTML = `<span>Placing <b>${esc(byId[armed].name)}</b>: ${TOUCH ? "tap" : "click"} the bed</span> <button class="btn small" id="armOff" type="button">Stop</button>`; $("#armOff").onclick = () => { armed = null; refreshPlanOnly(); }; }
    else if (pathDraw) {
      a.classList.add("on"); const n = pathDraw.pts.length;
      a.innerHTML = `<span>Drawing a <b>path</b>: ${TOUCH ? "tap" : "click"} along the bed to lay it out${n >= 2 ? "" : " (at least 2 points)"}.</span> <button class="btn small primary" id="pdDone" type="button"${n >= 2 ? "" : " disabled"}>Finish</button> <button class="btn small" id="pdUndo" type="button"${n ? "" : " disabled"}>Undo point</button> <button class="btn small" id="pdOff" type="button">Cancel</button>`;
      $("#pdDone").onclick = finishPath; $("#pdUndo").onclick = () => { pathDraw.pts.pop(); renderPlan(); }; $("#pdOff").onclick = () => { pathDraw = null; renderPlan(); };
    }
    else if (multiTap && selAll().length) { a.classList.add("on"); a.innerHTML = `<span>Selecting <b>${selAll().length} plant${selAll().length > 1 ? "s" : ""}</b>: tap plants to add or drop them</span> <button class="btn small primary" id="mtDone" type="button">Done</button>`; $("#mtDone").onclick = () => { multiTap = false; renderPlan(); }; }
    else if (objArmed) { a.classList.add("on"); a.innerHTML = `<span>Placing a <b>${esc(objWord(objArmed))}</b>: ${TOUCH ? "tap" : "click"} the bed where it goes</span> <button class="btn small" id="armOff" type="button">Stop</button>`; $("#armOff").onclick = () => { objArmed = null; pathDraw = null; refreshPlanOnly(); }; }
    else a.classList.remove("on");
    undoUI();
    $("#mMore").classList.toggle("on", !!paint);
    syncSuggestBtn();
    if (multiTap && !selAll().length) multiTap = false;
    $("#toolsHint").hidden = !!(armed || pathDraw || objArmed || (multiTap && selAll().length));
  }
  function refreshPlanOnly() { renderPlan(); }
  // ---------- things to check ----------
  // Each check: { key, keys (one per plant or object, what "Leave it" remembers), title, sub, more, photo | obj | leaf,
  // idxs (plants to ring), ois (objects to ring), mark ("bad" | "wl": the edge on the plan), fixLabel, fix, altLabel, alt }.
  // A key holds the plant's spot, so a warning that was left comes back once that plant has moved.
  const ZWORD = { full: "full sun", part: "part shade", shade: "shade" }, ZRANK = { shade: 0, part: 1, full: 2 };
  const lightNeed = pl => { const s = ["full", "part", "shade"].filter(z => pl.sun.includes(z)).map(z => ZWORD[z]); return s.length > 2 ? "any light" : s.join(" or "); };
  const ftWords = inches => { const f = Math.max(0.5, Math.round(inches / 6) / 2), w = Math.floor(f), h = f - w ? "½" : ""; return (w || !h ? w : "") + h + " ft"; };
  const posKey = p => p.id + "@" + p.x.toFixed(1) + "," + p.y.toFixed(1);
  const objWord = t => Geo.OBJ[t].label.toLowerCase().replace("existing ", "");
  const nWord = n => ["No", "One", "Two", "Three", "Four", "Five", "Six"][n] || String(n);
  let pickNotes = [];                      // what Suggest left out of My picks, and why (until dismissed)
  let chkOpen = false, chkFocus = null, chkHover = null, chk = { all: [], shown: [], hidden: 0, warn: new Map() };
  const isLeft = keys => { const L = S.leave || {}; return keys.length > 0 && keys.every(k => L[k]); };
  // "Leave it" lasts until that plant is moved (its mark is tied to the spot) or the bed's light changes (this fingerprint)
  function lightMark() { let h = 7; const c = S.sun.cells, ks = Object.keys(c).sort(); for (const k of ks) { const t = k + c[k]; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; } return (S.sunBase || "-") + ":" + ks.length + ":" + h; }
  function leaveFresh() {
    if (paint || !S.leave || !Object.keys(S.leave).length) return;
    const m = lightMark();
    if (S.leaveLight === undefined) S.leaveLight = m;                      // a plan from before this was kept: start from the light it has now
    else if (S.leaveLight !== m) { S.leave = {}; S.leaveLight = m; }       // the light changed: the notes that were left come back
  }
  function checksList() {
    const out = [], P = S.placements, at = q => P.indexOf(q);
    pickNotes.forEach((n, i) => out.push({ key: "N|" + i, keys: [], photo: n.id, idxs: [], title: n.title, sub: n.sub, fixLabel: "Got it", fix() { pickNotes.splice(pickNotes.indexOf(n), 1); renderPlan(); }, note: true }));
    // a plant in light that doesn't suit it: one card for each kind of plant and the light it is sitting in
    if (!paint) {
      const groups = {};
      lightBadIdx().forEach(i => { const p = P[i], z = zoneAt(p.x, p.y), g = p.id + "|" + z; (groups[g] = groups[g] || { id: p.id, z, pls: [] }).pls.push(p); });
      Object.keys(groups).forEach(g => {
        const G = groups[g], pl = byId[G.id], n = G.pls.length, it = n === 1 ? "it" : "them";
        const darker = ZRANK[G.z] < Math.min(...pl.sun.map(z => ZRANK[z]));
        const where = pl.sun.length === 1 && pl.sun[0] === "full" ? "sunny spot" : pl.sun.length === 1 && pl.sun[0] === "shade" ? "shady spot" : darker ? "sunnier spot" : "shadier spot";
        out.push({ key: "L|" + g, keys: G.pls.map(p => "L|" + posKey(p)), photo: pl.id, idxs: G.pls.map(at), mark: "wl",
          title: n === 1 ? pl.name + " needs " + lightNeed(pl) + "." : n + " " + pl.name + " plants need " + lightNeed(pl) + ".",
          sub: (n === 1 ? "It's" : "They're") + " sitting in " + ZWORD[G.z] + ".",
          more: darker ? "With too little sun a plant grows thin and flowers less." : "With too much sun the leaves can scorch and the plant needs far more water.",
          fixLabel: "Move " + it + " to a " + where,
          fix() {
            let moved = 0, locked = 0, stuck = 0;
            G.pls.forEach(q => { if (q.lock) locked++; else if (moveToLight(q)) moved++; else stuck++; });
            if (moved) refresh();
            toast(moved ? "Moved " + (moved === 1 ? pl.name : moved + " " + pl.name + " plants") + " to a " + where + "." + (stuck ? " " + stuck + " more found no spot." : "") + (locked ? " " + locked + " locked stayed put." : "") + " Undo takes it back."
              : locked && !stuck ? (n === 1 ? "It's" : "They're") + " locked in place. Tap the plant, then More, to unlock it."
              : "No " + where + " is free. Remove a plant or make the bed bigger.", 5000);
          } });
      });
    }
    // a plant the bed has no light for anywhere: nothing to move it to, so the card says so and offers to take it out
    if (!paint && sunActive()) {
      const zs = zonesPresent(), groups = {}, zl = ["full", "part", "shade"].filter(z => zs.has(z)).map(z => ZWORD[z]);
      P.forEach(p => { const pl = byId[p.id]; if (p.c || !pl || pl.sun.some(z => zs.has(z))) return; (groups[p.id] = groups[p.id] || []).push(p); });
      Object.keys(groups).forEach(id => {
        const pls = groups[id], pl = byId[id], n = pls.length;
        out.push({ key: "Z|" + id, keys: pls.map(p => "Z|" + posKey(p)), photo: id, idxs: pls.map(at), mark: "wl",
          title: n === 1 ? pl.name + " needs " + lightNeed(pl) + "." : n + " " + pl.name + " plants need " + lightNeed(pl) + ".",
          sub: "Your bed is " + (zl.length > 1 ? zl.slice(0, -1).join(", ") + " and " + zl[zl.length - 1] : zl[0]) + ", so there's no good spot for " + (n === 1 ? "it" : "them") + ".",
          more: "If the bed gets more light than that, change it: go to Bed, then Sun and shade.",
          fixLabel: n === 1 ? "Remove it" : "Remove them",
          fix() {
            const keep = S.placements.filter(q => !pls.includes(q) || q.lock), gone = S.placements.length - keep.length;
            if (!gone) { toast((n === 1 ? "It's" : "They're") + " locked in place. Tap the plant, then More, to unlock it.", 5000); return; }
            clearSel(); S.placements = keep; refresh(); toast("Removed " + (gone === 1 ? pl.name : gone + " " + pl.name + " plants") + ". Undo takes it back.");
          } });
      });
    }
    // plants closer together than they like: one card for each pair of kinds
    {
      const tooClose = (a2, b2) => { const A = byId[a2.id], B = byId[b2.id]; return Math.hypot(a2.x - b2.x, a2.y - b2.y) < (A.spacing + B.spacing) / 24 * (!!A.dormant !== !!B.dormant ? 0.2 : 0.72); };
      const groups = {};
      overlapPairs().forEach(([p1, p2]) => { const ids = [p1.id, p2.id].sort(), g = ids.join("|"); (groups[g] = groups[g] || { ids, pairs: [] }).pairs.push([p1, p2]); });
      Object.keys(groups).forEach(g => {
        const G = groups[g], A = byId[G.ids[0]], B = byId[G.ids[1]], same = A === B, all = [...new Set(G.pairs.flat())], np = G.pairs.length;
        out.push({ key: "C|" + g, keys: G.pairs.map(([p1, p2]) => "C|" + [posKey(p1), posKey(p2)].sort().join("|")), photo: A.id, idxs: all.map(at), mark: "bad",
          title: same ? nWord(all.length) + " " + A.name + " plants are too close together." : A.name + " and " + B.name + " are too close together" + (np > 1 ? " in " + np + " places." : "."),
          sub: same ? "They need about " + ftWords(A.spacing) + " each." : A.name + " needs about " + ftWords(A.spacing) + ", " + B.name + " about " + ftWords(B.spacing) + ".",
          more: "Plants set too close crowd each other as they grow.",
          fixLabel: np > 1 ? "Move them apart" : "Move one apart",
          altLabel: "Choose which", alt: !same ? () => openOverlapFix() : null,
          fix() {
            let moved = 0, stuck = 0, locked = 0;
            S.placements = S.placements.filter(q => !q.c || all.includes(q));
            G.pairs.forEach(([p1, p2]) => {
              if (!S.placements.includes(p1) || !S.placements.includes(p2) || !tooClose(p1, p2)) return;
              const free = [p2, p1].filter(q => !q.lock); if (!free.length) { locked++; return; }
              if (free.some(q => movePlacement(q))) moved++; else stuck++;
            });
            if (moved) refresh();
            toast(moved ? "Moved " + (moved === 1 ? "one plant" : moved + " plants") + " to an open spot." + (stuck ? " " + stuck + " more found no spot." : "") + " Undo takes it back."
              : locked && !stuck ? "Both plants are locked in place. Tap one, then More, to unlock it."
              : "No open spot is big enough. Remove a plant or make the bed bigger.", 5000);
          } });
      });
    }
    // a plant sitting on a stone, a path, a birdbath...
    {
      const groups = {};
      objOverlaps().forEach(([p, o]) => { const g = p.id + "|" + o.t; (groups[g] = groups[g] || { id: p.id, t: o.t, pls: [], obs: [] }).pls.push(p); if (!groups[g].obs.includes(o)) groups[g].obs.push(o); });
      Object.keys(groups).forEach(g => {
        const G = groups[g], pl = byId[G.id], n = G.pls.length, it = n === 1 ? "it" : "them";
        out.push({ key: "O|" + g, keys: G.pls.map(p => "O|" + posKey(p)), photo: pl.id, idxs: G.pls.map(at), ois: G.obs.map(o => S.objects.indexOf(o)), mark: "bad",
          title: (n === 1 ? pl.name + " is" : n + " " + pl.name + " plants are") + " sitting on a " + objWord(G.t) + ".",
          sub: ["shrub", "hedge", "tree"].includes(G.t) ? "There's no room for " + it + " there." : "Nothing can grow there.",
          fixLabel: "Move " + it + " off",
          fix() {
            let moved = 0, stuck = 0, locked = 0;
            S.placements = S.placements.filter(q => !q.c || G.pls.includes(q));
            G.pls.forEach(q => { if (q.lock) locked++; else if (movePlacement(q)) moved++; else stuck++; });
            if (moved) refresh();
            toast(moved ? "Moved " + (moved === 1 ? pl.name : moved + " plants") + " to an open spot." + (stuck ? " " + stuck + " more found no spot." : "") + " Undo takes it back."
              : locked && !stuck ? (n === 1 ? "It's" : "They're") + " locked in place. Tap the plant, then More, to unlock it."
              : "No open spot is big enough. Remove a plant or make the bed bigger.", 5000);
          } });
      });
    }
    // objects that ended up outside the bed (it was made smaller or reshaped)
    {
      const outObjs = S.objects.filter(o => !Geo.pip(bed.poly, o.x, o.y)), n = outObjs.length, it = n === 1 ? "it" : "them";
      if (n) out.push({ key: "X", keys: outObjs.map(o => "X|" + o.t + "@" + o.x.toFixed(1) + "," + o.y.toFixed(1)), obj: outObjs[0].t, idxs: [],
        title: n === 1 ? "The " + objWord(outObjs[0].t) + " is outside the bed." : n + " objects are outside the bed.",
        sub: (n === 1 ? "It's" : "They're") + " hidden until " + (n === 1 ? "it's" : "they're") + " back inside.",
        fixLabel: "Move " + it + " back in",
        fix() { const k = outObjs.filter(moveInside).length, r = settleObjects(); refresh(); toast(k ? "Moved " + (k === 1 ? "it" : k + " objects") + " back into the bed." + settleNote(r) : "There's no room inside the bed for " + it + ". Make the bed bigger, or remove " + it + ".", 4500); },
        altLabel: "Remove " + it,
        alt() { S.objects = S.objects.filter(o => !outObjs.includes(o)); objSel = -1; attachExtras(); refresh(); toast("Removed. Undo brings " + it + " back."); } });
    }
    // more plants than the bed has room for once they're grown
    { const fn = fullnessNow();
      if (fn > 102) out.push({ key: "F", keys: ["F|" + S.placements.length], leaf: true, idxs: [],
        title: "The bed is a little too full.", sub: "It's " + fn + "% full once grown, so some plants are closer than they like.",
        more: "Crowded plants get more mildew and need dividing sooner.",
        fixLabel: "Take a few out",
        fix() {
          const before = S.placements.length, lockN = {}; S.placements.forEach(p => { if (p.lock && !p.c) lockN[p.id] = (lockN[p.id] || 0) + 1; });
          trimToFull(null, lockN); const k = before - S.placements.length;
          if (k) { clearSel(); refresh(); }
          toast(k ? "Took out " + k + " plant" + (k === 1 ? "" : "s") + ". The bed is " + fullnessNow() + "% full now. Undo brings " + (k === 1 ? "it" : "them") + " back." : "Nothing could come out: the plants left are locked, or the only one of their kind.", 5000);
        } });
    }
    // plants that were chosen but didn't fit
    { const wt = waitTotal();
      if (wt) {
        const ids = Object.keys(S.waiting).filter(k => S.waiting[k] > 0 && byId[k]), names = ids.map(k => byId[k].name + (S.waiting[k] > 1 ? " ×" + S.waiting[k] : "")).join(", ");
        out.push({ key: "W", keys: ["W|" + ids.map(k => k + S.waiting[k]).join(",")], photo: ids[0], idxs: [],
          title: wt === 1 ? byId[ids[0]].name + " doesn't fit in the bed right now." : wt + " plants don't fit in the bed right now.",
          sub: (wt === 1 ? "It stays" : names + ". They stay") + " on your shopping list, and " + (wt === 1 ? "goes" : "go") + " in if the bed gets bigger or you make room.",
          fixLabel: "Take " + (wt === 1 ? "it" : "them") + " off the list",
          fix() { S.waiting = {}; S.waitAck = false; save(); refresh(); toast("Removed " + names + "."); },
          onLeave() { S.waitAck = true; } });
      }
    }
    return out;
  }
  // worked out before each drawing of the plan: what to show, what was left, and which plants get a gold edge
  function checksNow() {
    leaveFresh();
    const all = checksList(), shown = all.filter(c => !isLeft(c.keys)), warn = new Map();
    shown.forEach(c => { if (c.mark) c.idxs.forEach(i => { if (i >= 0 && warn.get(i) !== "bad") warn.set(i, c.mark); }); });
    // forget "left" marks for warnings that no longer exist, once there are a lot of them
    if (S.leave && Object.keys(S.leave).length > 300) { const live = new Set(all.flatMap(c => c.keys)); Object.keys(S.leave).forEach(k => { if (!live.has(k)) delete S.leave[k]; }); }
    chk = { all, shown, hidden: all.length - shown.length, warn };
    return chk;
  }
  function checkRing() {
    const k = chkHover || (chkOpen ? chkFocus : null), c = k && chk.shown.find(x => x.key === k);
    window.Plan.setRing(c ? { pl: c.idxs.filter(i => i >= 0), ob: (c.ois || []).filter(i => i >= 0) } : null);
  }
  function openChecks(on, key) {
    chkOpen = on; if (key) chkFocus = key;
    if (on && !FLOAT() && (selAll().length || objSel >= 0)) deselect();
    renderPlan(); renderSteps();
    const card = $("#checkCard");
    if (on && card) { if (!FLOAT()) card.scrollIntoView({ behavior: SMOOTH(), block: "nearest" }); const h = card.querySelector(".chk-hide"); if (h) h.focus({ preventScroll: true }); }
    else if (!on) { const c = $("#chkChip"); if (c && !c.hidden) c.focus({ preventScroll: true }); }
  }
  const LEAF_IC = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 29V14"/><path d="M16 18c-6 0-9-3-9-8 6 0 9 3 9 8z"/><path d="M16 14c0-5 3-8 9-8 0 5-3 8-9 8z"/></svg>';
  function renderChecks() {
    const chip = $("#chkChip"), card = $("#checkCard"); if (!chip || !card) return;
    const n = chk.shown.length;
    chip.hidden = !n && !chkOpen; chip.setAttribute("aria-expanded", chkOpen ? "true" : "false"); chip.classList.toggle("on", chkOpen);
    chip.innerHTML = '<b>' + n + '</b><span>' + (n === 1 ? "thing to check" : "things to check") + '</span>';
    if (!chkOpen) { card.hidden = true; card.innerHTML = ""; checkRing(); return; }
    if (!chk.shown.some(c => c.key === chkFocus)) chkFocus = n ? chk.shown[0].key : null;
    const hadFocus = card.contains(document.activeElement);
    card.hidden = false; card.innerHTML = "";
    const head = document.createElement("div"); head.className = "chk-head";
    head.innerHTML = '<span class="chk-n" aria-hidden="true">' + n + '</span><h2 id="chkTitle">Things to check</h2><button type="button" class="whybtn chk-hide">Hide</button>';
    head.querySelector(".chk-hide").onclick = () => openChecks(false);
    card.appendChild(head);
    const lede = document.createElement("p"); lede.className = "lede"; lede.textContent = n ? "Nothing here stops you. These are just worth a look." : "Nothing to check. Your bed looks good."; card.appendChild(lede);
    const list = document.createElement("div"); list.className = "chk-list"; card.appendChild(list);
    const pic = c => c.photo ? '<img src="' + imgSrc(c.photo) + '" alt="">' : c.obj ? '<span class="chk-ic">' + objIcon(c.obj) + '</span>' : '<span class="chk-ic">' + LEAF_IC + '</span>';
    const hover = (el, c) => { el.addEventListener("pointerenter", () => { chkHover = c.key; checkRing(); }); el.addEventListener("pointerleave", () => { chkHover = null; checkRing(); });
      el.addEventListener("focusin", () => { chkHover = c.key; checkRing(); }); el.addEventListener("focusout", () => { chkHover = null; checkRing(); }); };
    chk.shown.forEach(c => {
      if (c.key !== chkFocus) {
        const b = document.createElement("button"); b.type = "button"; b.className = "chk chk-row"; b.dataset.key = c.key;
        b.innerHTML = pic(c) + '<span class="chk-t"><b>' + esc(c.title) + '</b><span>' + esc(c.sub) + '</span></span><span class="chk-show">Show me</span>';
        b.onclick = () => { chkFocus = c.key; renderPlan(); if (!planInView() && c.idxs.length) $("#planWrap").scrollIntoView({ behavior: SMOOTH(), block: "center" }); const f = card.querySelector(".chk.on .btn"); if (f) f.focus({ preventScroll: true }); };
        hover(b, c); list.appendChild(b); return;
      }
      const d = document.createElement("article"); d.className = "chk on"; d.dataset.key = c.key;
      const ring = c.idxs.length ? (c.idxs.length === 1 ? " It's the plant with the gold ring." : " They're ringed in gold on the plan.") : "";
      d.innerHTML = '<div class="chk-top">' + pic(c) + '<div class="chk-t"><h3>' + esc(c.title) + '</h3><p>' + esc(c.sub) + '</p></div></div>' + (c.more || ring ? '<p class="chk-more">' + esc((c.more || "") + ring).trim() + '</p>' : "") + '<div class="chk-acts"></div>';
      const acts = d.querySelector(".chk-acts");
      const btn = (label, cls, fn) => { const b = document.createElement("button"); b.type = "button"; b.className = cls; b.textContent = label; b.onclick = fn; acts.appendChild(b); return b; };
      const after = () => { if (chkOpen) { const f = $("#checkCard .chk.on .btn, #checkCard .chk-hide"); if (f) f.focus({ preventScroll: true }); } };
      btn(c.fixLabel, "btn primary", () => { c.fix(); after(); });
      if (c.alt) btn(c.altLabel, "btn", () => { c.alt(); after(); });
      if (!c.note) btn("Leave it", "btn chk-leave", () => { S.leave = S.leave || {}; if (!Object.keys(S.leave).length) S.leaveLight = lightMark(); c.keys.forEach(k => (S.leave[k] = 1)); if (c.onLeave) c.onLeave(); save(); renderPlan(); after();
        toast(c.idxs.length ? "Left as it is. The note comes back if that plant moves or the bed's light changes." : "Left as it is.", 3500); });
      { const live = c.idxs.filter(i => i >= 0 && S.placements[i]); if (live.length) { const sb = document.createElement("button"); sb.type = "button"; sb.className = "whybtn chk-sel"; sb.textContent = live.length === 1 ? "Select it" : "Select them"; sb.title = "Select on the bed plan, to move, lock or remove";
        sb.onclick = () => { selectIdx(live); if (!planInView()) $("#planWrap").scrollIntoView({ behavior: SMOOTH(), block: "center" }); }; acts.appendChild(sb); } }
      hover(d, c); list.appendChild(d);
    });
    const foot = document.createElement("p"); foot.className = "chk-foot";
    foot.innerHTML = n ? "\"Leave it\" puts a note away. It comes back if that plant moves or the bed's light changes." : "";
    if (chk.hidden) { const b = document.createElement("button"); b.type = "button"; b.className = "whybtn"; b.textContent = chk.hidden === 1 ? "Show the 1 you left" : "Show the " + chk.hidden + " you left";
      b.onclick = () => { S.leave = {}; S.waitAck = false; save(); renderPlan(); const f = $("#checkCard .chk.on .btn"); if (f) f.focus({ preventScroll: true }); }; foot.append(" ", b); }
    if (foot.childNodes.length) card.appendChild(foot);
    if (hadFocus && !card.contains(document.activeElement)) { const f = card.querySelector(".chk.on .btn, .chk-hide"); if (f) f.focus({ preventScroll: true }); }
    checkRing();
  }
  // plants closer together than their spacing allows (early-dormant plants may tuck in among later ones)
  function overlapPairs() {
    const out = [], P = S.placements, G = plantGrid(P, true);
    for (let i = 0; i < P.length; i++) {
      const A = byId[P[i].id], near = G.near(P[i].x, P[i].y, (A.spacing / 12 + G.maxSp) / 2 * 0.72);
      for (let k = 0; k < near.length; k++) {
        const j = near[k]; if (j <= i) continue;
        const B = byId[P[j].id], mix = !!A.dormant !== !!B.dormant;
        if (Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y) < (A.spacing + B.spacing) / 24 * (mix ? 0.2 : 0.72)) out.push([P[i], P[j]]);
      }
    }
    return out;
  }
  // plants sitting on an object: [plant, object]
  function objOverlaps() {
    const out = []; if (!S.objects.length) return out;
    S.placements.forEach(p => { if (p.c) return; const o = Geo.objHit(S.objects, p.x, p.y, byId[p.id].spacing / 24, 0.5); if (o) out.push([p, o]); });
    return out;
  }
  // move a plant somewhere whose painted light suits it
  function moveToLight(pl) {
    const rest = S.placements.filter(q => q !== pl && !q.c), t = Geo.depthTargets(selected());
    for (let k = 0; k < 4; k++) {
      const np = Geo.placeOne(bed, byId, rest, pl.id, t, 0);
      if (np && byId[pl.id].sun.includes(zoneAt(np.x, np.y))) { pl.x = np.x; pl.y = np.y; return true; }
    }
    return false;
  }
  // after an object is placed, moved or resized: groundcover under it goes, other plants step aside
  function settleObjects() {
    let moved = 0, stuck = 0;
    S.placements = S.placements.filter(p => !(p.c && Geo.objHit(S.objects, p.x, p.y, byId[p.id].spacing / 24, 0.7)));
    S.placements.forEach(p => { if (p.c || p.lock || !Geo.objHit(S.objects, p.x, p.y, byId[p.id].spacing / 24, 0.7)) return; if (movePlacement(p)) moved++; else stuck++; });
    return { moved, stuck };
  }
  function settleNote(r) { return (r.moved ? ` Moved ${r.moved} plant${r.moved > 1 ? "s" : ""} out of the way.` : "") + (r.stuck ? ` ${r.stuck} plant${r.stuck > 1 ? "s" : ""} couldn't find another spot and ${r.stuck > 1 ? "are" : "is"} marked in red.` : ""); }
  function movePlacement(pl) {
    const rest = S.placements.filter(q => q !== pl && !q.c), sel = selected(), t = Geo.depthTargets(sel);
    const np = Geo.placeBeside(bed, byId, rest, pl.id, pl.x, pl.y, t, pl.id) || Geo.placeOne(bed, byId, rest, pl.id, t, 0);
    if (!np) return false;
    pl.x = np.x; pl.y = np.y; return true;
  }
  function openOverlapFix() {
    const old = document.getElementById("ovAsk"); if (old) old.remove();
    const pairs = overlapPairs(), opairs = objOverlaps(); if (!pairs.length && !opairs.length) return;
    const ov = document.createElement("div"); ov.id = "ovAsk"; ov.className = "modalov";
    ov.innerHTML = `<div class="modalbox" role="dialog" aria-modal="true"><h3>Move an overlapping plant</h3><p>Pick one plant from each pair to move to the nearest open spot where it fits.</p><div class="ovlist"></div><div class="askbtns"><button class="btn" id="ovDone" type="button">Done</button></div></div>`;
    document.body.appendChild(ov);
    const list = ov.querySelector(".ovlist");
    pairs.forEach(([a, b]) => {
      const row = document.createElement("div"); row.className = "ovrow";
      row.innerHTML = `<span>${esc(byId[a.id].name)} and ${esc(byId[b.id].name)}</span>`;
      [a, b].forEach(pl => { const bt = document.createElement("button"); bt.type = "button"; bt.className = "btn small"; bt.textContent = "Move " + byId[pl.id].name;
        bt.onclick = () => { if (pl.lock) { toast("That plant is locked. Unlock it first, or move the other one."); return; } S.placements = S.placements.filter(q => !q.c); if (movePlacement(pl)) { refresh(); toast("Moved " + byId[pl.id].name + "."); ov.remove(); if (overlapPairs().length || objOverlaps().length) openOverlapFix(); } else toast("There's no open spot big enough for " + byId[pl.id].name + " right now. Try the other plant, or make room."); };
        row.appendChild(bt); });
      list.appendChild(row);
    });
    opairs.forEach(([pl, o]) => {
      const row = document.createElement("div"); row.className = "ovrow";
      row.innerHTML = `<span>${esc(byId[pl.id].name)} is on the ${esc(Geo.OBJ[o.t].label.toLowerCase())}</span>`;
      const bt = document.createElement("button"); bt.type = "button"; bt.className = "btn small"; bt.textContent = "Move " + byId[pl.id].name;
      bt.onclick = () => { if (pl.lock) { toast("That plant is locked. Unlock it first, or move the other one."); return; } S.placements = S.placements.filter(q => !q.c); if (movePlacement(pl)) { refresh(); toast("Moved " + byId[pl.id].name + "."); ov.remove(); if (overlapPairs().length || objOverlaps().length) openOverlapFix(); } else toast("There's no open spot big enough for " + byId[pl.id].name + " right now."); };
      row.appendChild(bt); list.appendChild(row);
    });
    ov.querySelector("#ovDone").onclick = () => ov.remove();
  }
  function setHover(id) {
    hoverId = id;
    document.querySelectorAll(".brow,.ocol,.pcard").forEach(e => e.classList.toggle("hl", !!id && e.dataset.id === id));
    window.Plan.setHover(id);
  }
  function refresh() { renderLibrary(); renderBloom(); renderOrder(); renderShop(); renderPlan(); renderStages(); save(); }
  function fullRender() { renderShapesPanel(); renderDims(); renderChips(); refresh(); }

  // ---------- menus: one look for every dropdown and right-click menu ----------
  // items: { label, icon (html), hint, check (true/false shows a check mark column), danger, disabled, keep (stays
  // open and redraws, for on/off settings), fn } | { head: "section title" } | { sep: true }. pos: an element to drop
  // below, or { x, y } on screen. items may be a function so a kept-open menu can redraw with fresh checks.
  // closing a plant's or object's right-click menu brings its card back
  let menuKeys = null;
  function closePlantMenu() { const m = document.getElementById("plantMenu"); if (m) { if (menuKeys) { menuKeys.release(); menuKeys = null; } m.remove(); if (m.dataset.ctx) renderSelCard(); } }
  // a menu closes as soon as you press anywhere outside it (pressing on the plan redraws it, which can swallow a click);
  // the toolbar buttons toggle their own menus
  document.addEventListener("pointerdown", e => { const m = document.getElementById("plantMenu"); if (m && !m.contains(e.target) && !(e.target.closest && e.target.closest(".tmenu, .selbtn, [id='freeView'], [id='fHeight'], [id='fMonth'], [id='bloomSort']"))) closePlantMenu(); }, true);
  function showMenu(items, pos, cls, forId) {
    closePlantMenu();
    const m = document.createElement("div"); m.id = "plantMenu"; m.className = "ctxmenu" + (cls ? " " + cls : ""); if (forId) m.dataset.for = forId;
    const build = () => {
      m.innerHTML = "";
      (typeof items === "function" ? items() : items).forEach(it => {
        if (it.head) { const h = document.createElement("div"); h.className = "ctxhead"; h.textContent = it.head; m.appendChild(h); return; }
        if (it.sep) { const h = document.createElement("div"); h.className = "ctxsep"; m.appendChild(h); return; }
        const b = document.createElement("button"); b.type = "button"; b.className = "ctxitem" + (it.danger ? " danger" : "") + (it.check ? " on" : ""); b.disabled = !!it.disabled;
        b.innerHTML = (it.check !== undefined ? '<span class="check">✓</span>' : "") + `<span class="ctxl">${it.icon || ""}${esc(it.label)}</span>` + (it.hint ? `<small>${esc(it.hint)}</small>` : "");
        b.onclick = e => { e.stopPropagation(); if (it.keep) { const at = menuKeys ? menuKeys.index() : -1; it.fn(); build(); if (menuKeys) menuKeys.remark(at >= 0 ? at : null); } else { closePlantMenu(); it.fn(); } };
        m.appendChild(b);
      });
    };
    build(); document.body.appendChild(m);
    const tipEl = document.getElementById("ictip"); if (tipEl) tipEl.className = "";
    const r = pos.getBoundingClientRect ? pos.getBoundingClientRect() : null, x = r ? r.left : pos.x, y = r ? r.bottom + 4 : pos.y;
    m.style.left = Math.max(6, Math.min(x, window.innerWidth - m.offsetWidth - 10)) + "px";
    m.style.top = Math.max(6, Math.min(y, window.innerHeight - m.offsetHeight - 10)) + "px";
    setTimeout(() => document.addEventListener("click", closePlantMenu, { once: true }), 0);
    // arrow keys move through it, Esc or Tab closes it, and the keyboard goes back to the button it came from
    menuKeys = window.Dialog.menu(m, { opener: pos.getBoundingClientRect ? pos : null, close: closePlantMenu, label: pos.getBoundingClientRect ? (pos.textContent || "").replace("▾", "").trim() + " menu" : "Menu" });
    return m;
  }
  // what you can do with the selected plant(s); used by the right-click menu and the card beside the plant
  function plantActions(group) {
    const n = group.length, names = [...new Set(group.map(q => byId[q.id].name))], what = n === 1 ? names[0] : n + " plants", allLocked = group.every(q => q.lock);
    return [
      { label: allLocked ? (n > 1 ? "Unlock all " + n : "Unlock (let Re-arrange move it)") : (n > 1 ? "Lock all " + n + " in place" : "Lock in place"), short: allLocked ? "Unlock" : "Lock", fn: () => {
        const v = !allLocked; group.forEach(q => { if (v) q.lock = true; else delete q.lock; });
        save(); renderPlan(); toast((v ? "Locked " : "Unlocked ") + what + (v ? ". Locked plants can't be dragged, moved or removed until you unlock them." : "."), 3500); } },
      { label: n > 1 ? "Move all " + n + " to open spots" : "Move to an open spot", short: "Move", fn: () => {
        let moved = 0, stuck = 0, locked = 0;
        group.forEach(q => { if (q.lock) { locked++; return; } if (movePlacement(q)) moved++; else stuck++; });
        if (moved) refresh();
        toast(moved ? "Moved " + moved + (moved > 1 ? " plants." : " plant.") + (stuck ? " " + stuck + " had no open spot." : "") + (locked ? " " + locked + " locked stayed put." : "") : locked ? "Locked plants stay put. Unlock first." : "No open spot nearby."); } },
      { label: n > 1 ? "Duplicate all " + n : "Duplicate " + names[0], short: "Duplicate", fn: () => {
        notice = ""; noFit = []; let ok = 0; group.forEach(q => { if (addOne(q.id, true)) ok++; });
        refresh(); toast(ok ? "Added " + ok + " more plant" + (ok > 1 ? "s" : "") + "." : "No room left for more."); } },
      { label: n > 1 ? "Remove all " + n : "Remove this " + names[0], short: n > 1 ? "Remove all" : "Remove", danger: true, fn: () => {
        const del = group.filter(q => !q.lock), kept = n - del.length;
        if (!del.length) { toast("Locked plants can't be removed. Unlock first."); return; }
        S.placements = S.placements.filter(q => !del.includes(q)); clearSel(); refresh();
        toast((del.length === 1 ? names[0] + " removed." : del.length + " plants removed.") + (kept ? " " + kept + " locked plant" + (kept > 1 ? "s" : "") + " stayed." : "") + " Undo brings " + (del.length === 1 ? "it" : "them") + " back."); } }
    ];
  }
  function openPlantMenu(idx, cx, cy) {
    closePlantMenu(); closeAddCard();
    if (!S.placements[idx]) return;
    if (!selAll().includes(idx)) { selIdx = idx; extraSel = []; }
    optMode = "idle"; renderPlan();
    const group = selAll().map(i => S.placements[i]).filter(Boolean), n = group.length;
    const more = { label: multiTap ? "Stop selecting more" : "Select more plants…", hint: multiTap || TOUCH ? "" : "or Ctrl-click", fn: () => { multiTap = !multiTap; renderPlan(); if (multiTap) toast("Tap other plants to add them to the selection. Tap one again to drop it. Done when finished.", 4000); } };
    const kind = sameKind(idx), all = kind.length > 1 && !kind.every(j => selAll().includes(j))
      ? [{ label: "Select all " + byId[S.placements[idx].id].name + " (" + kind.length + ")", hint: TOUCH ? "" : "or Shift-click", fn: () => { selectKind(idx); renderPlan(); } }] : [];
    const m = showMenu((n > 1 ? [{ head: n + " plants selected" }] : [{ head: byId[group[0].id].name }]).concat([more], all, [{ sep: true }], plantActions(group)), { x: cx, y: cy });
    m.dataset.ctx = "1"; renderSelCard();   // just the menu while it's open, not the card as well
  }
  // what you can do with a placed object
  function objActions(oi) {
    const o = S.objects[oi], d = Geo.OBJ[o.t], out = [];
    out.push({ label: "Duplicate " + d.label.toLowerCase(), short: "Duplicate", fn: () => {
      const c = Object.assign({}, o), step = (d.shape === "circ" ? o.w : Math.max(o.w, o.h)) / 2 + 0.6;
      if (o.pts) { const off = o.w + 0.4, np = o.pts.map(q => [q[0] + off, q[1]]); const ok = np.every(q => Geo.pip(bed.poly, q[0], q[1])); const np2 = ok ? np : o.pts.map(q => [q[0] - off, q[1]]); c.pts = np2.every(q => Geo.pip(bed.poly, q[0], q[1])) ? np2 : o.pts.map(q => [q[0], q[1]]); c.x = c.pts.reduce((s2, q) => s2 + q[0], 0) / c.pts.length; c.y = c.pts.reduce((s2, q) => s2 + q[1], 0) / c.pts.length; S.objects.push(c); objSel = S.objects.length - 1; refresh(); toast("Added another path."); return; }
      const spots = [[step, 0], [-step, 0], [0, step], [0, -step]].map(([dx, dy]) => [o.x + dx, o.y + dy]).filter(q => Geo.pip(bed.poly, q[0], q[1]));
      if (spots.length) { c.x = spots[0][0]; c.y = spots[0][1]; }
      S.objects.push(c); objSel = S.objects.length - 1; const r = settleObjects(); refresh(); toast("Added another " + (o.pts ? "path" : objWord(o.t)) + "." + settleNote(r)); } });
    if (d.rot && !o.pts) out.push({ label: "Turn 90°", short: "Turn 90°", fn: () => { o.rot = ((o.rot || 0) + 90) % 360; const r = settleObjects(); refresh(); if (r.moved || r.stuck) toast(settleNote(r).trim()); } });
    out.push({ label: "Remove this " + d.label.toLowerCase(), short: "Remove", danger: true, fn: () => { S.objects.splice(oi, 1); objSel = -1; refresh(); toast(d.label + " removed. Undo brings it back."); } });
    return out;
  }
  function openObjMenu(oi, cx, cy) {
    closePlantMenu(); closeAddCard();
    const o = S.objects[oi]; if (!o) return;
    const m = showMenu([{ head: Geo.OBJ[o.t].label }].concat(objActions(oi)), { x: cx, y: cy });
    m.dataset.ctx = "1"; renderSelCard();   // just the menu while it's open, not the card as well
  }
  const OBJ_ICON = { path: "▭", stone: "●", stump: "◎", rock: "⬬", birdbath: "◉", shrub: "✺", hedge: "▤", tree: "♣" };
  // each object as a small picture seen from above, in the colours the plan draws it in
  const OBJ_PIC = {
    path: '<rect x="13" y="3" width="14" height="34" rx="2" fill="#D9D0BE" stroke="#AFA28A" stroke-width="1.5"/><path d="M20 8v24" stroke="#AFA28A" stroke-width="1.5" stroke-dasharray="3 3"/>',
    stone: '<circle cx="20" cy="20" r="13" fill="#BDB8AC" stroke="#8F8A7E" stroke-width="1.5"/><circle cx="16.5" cy="16.5" r="5.5" fill="#CDC9BF"/>',
    stump: '<circle cx="20" cy="20" r="14" fill="#A27A55" stroke="#6E4F33" stroke-width="1.5"/><circle cx="20" cy="20" r="9" fill="none" stroke="#7E5B3C" stroke-width="1.2"/><circle cx="20" cy="20" r="4.5" fill="none" stroke="#7E5B3C" stroke-width="1.2"/>',
    rock: '<path d="M5 25c0-8 6-14 15-14s15 5 15 13c0 5-5 7-15 7S5 30 5 25z" fill="#A19D93" stroke="#6F6B62" stroke-width="1.5"/><path d="M12 22c1-4 4-6 8-6" fill="none" stroke="#C4C0B6" stroke-width="2" stroke-linecap="round"/>',
    birdbath: '<circle cx="20" cy="20" r="15" fill="#D4CFC4" stroke="#8F8A7E" stroke-width="1.5"/><circle cx="20" cy="20" r="10" fill="#A9D0E3" stroke="#8DB6CB" stroke-width="1"/><path d="M16 18c2-2 5-2 7 0" fill="none" stroke="#FFFFFF" stroke-width="1.5" stroke-linecap="round"/>',
    shrub: '<circle cx="20" cy="20" r="15" fill="#557A47" stroke="#3C5A32" stroke-width="1.5"/><circle cx="20" cy="11" r="5" fill="#628A52"/><circle cx="28" cy="16" r="5" fill="#628A52"/><circle cx="27" cy="26" r="5" fill="#628A52"/><circle cx="17" cy="29" r="5" fill="#628A52"/><circle cx="11" cy="21" r="5" fill="#628A52"/><circle cx="20" cy="20" r="4.5" fill="#6A9459"/>',
    hedge: '<rect x="3" y="12" width="34" height="16" rx="8" fill="#557A47" stroke="#3C5A32" stroke-width="1.5"/><circle cx="11" cy="20" r="4.5" fill="#6A9459"/><circle cx="20" cy="20" r="4.5" fill="#6A9459"/><circle cx="29" cy="20" r="4.5" fill="#6A9459"/>',
    tree: '<circle cx="20" cy="20" r="16" fill="#2F5A2A" fill-opacity=".14" stroke="#2F5A2A" stroke-width="1.3" stroke-dasharray="4 3"/><circle cx="20" cy="20" r="5" fill="#7A5636" stroke="#5A3E26" stroke-width="1.5"/>'
  };
  const objPic = t => '<svg viewBox="0 0 40 40" aria-hidden="true">' + (OBJ_PIC[t] || "") + '</svg>';
  const objIcon = t => '<i class="oic oic-' + t + '">' + objPic(t) + '</i>';
  const objSize = t => { const d = Geo.OBJ[t]; return t === "path" ? "draw it" : d.shape === "circ" ? d.w + " ft" : d.w + " × " + d.h + " ft"; };
  const PLANT_ICON = '<i class="oic oic-plant">✿</i>';
  // put an object down at a spot on the bed (a path starts there and you click along to lay it out)
  function addObjectAt(t, x, y) {
    if (!Geo.pip(bed.poly, x, y)) { nudgeHere("Click inside the bed."); return; }
    armed = null; paint = null; renderPaintBar(); clearSel(); closeAddCard();
    if (t === "path") { objArmed = null; objSel = -1; pathDraw = { pts: [[x, y]], w: Geo.OBJ.path.w }; renderPlan(); toast("Path started. Click more points along the bed, then Finish (or double-click).", 4500); return; }
    const d = Geo.OBJ[t]; S.objects.push({ t, x, y, w: d.w, h: d.h, rot: 0 });
    objArmed = null; pathDraw = null; objSel = S.objects.length - 1;
    const r = settleObjects(); refresh(); toast(`Added the ${objWord(t)}.` + settleNote(r) + " Drag it to move it. The bar above it resizes, turns or removes it.", 4500);
  }
  // pick an object from the Add menu, then click the bed where it goes
  function armObject(t) {
    objArmed = t; pathDraw = null; if (t === "path") { objArmed = null; pathDraw = { pts: [], w: Geo.OBJ.path.w }; }
    armed = null; paint = null; renderPaintBar(); clearSel(); objSel = -1; closeAddCard(); renderPlan();
  }
  // right-click an empty spot on the bed
  function openSpotMenu(x, y, cx, cy) {
    clearSel(); objSel = -1; closeAddCard(); renderPlan();
    const z = zoneAt(x, y), items = [];
    if (z) items.push({ head: "This spot: " + window.Plan.ZONE_LAB[z].toLowerCase() + ", " + window.Plan.ZONE_HRS[z] });
    items.push({ label: "Add a plant here…", icon: PLANT_ICON, hint: z ? "suits this light" : "", fn: () => openAddCard({ x, y, cx, cy }) });
    items.push({ head: "Add an object here" });
    Object.keys(Geo.OBJ).forEach(t => items.push({ label: Geo.OBJ[t].label + (t === "path" ? " (starts here)" : ""), icon: objIcon(t), hint: objSize(t), fn: () => addObjectAt(t, x, y) }));
    showMenu(items, { x: cx, y: cy }, "objmenu");
  }
  // ---------- the toolbar menus above the plan ----------
  function toggleMenu(id, open) { return e => { e.stopPropagation(); const m = document.getElementById("plantMenu"); if (m && m.dataset.for === id) { closePlantMenu(); return; } open(); }; }
  // phones and tablets: the editor's buttons or the sun palette sit just above the plan; bring them into view
  function showPlanTools() {
    if (innerWidth > 1050) return;
    toStepsEnd();
  }
  function togglePaint(quiet) {
    paint = paint ? null : { brush: sunBase() === "shade" ? "full" : "shade", size: 2 };
    objArmed = null; pathDraw = null; armed = null; clearSel(); objSel = -1; closeAddCard(); renderPaintBar(); renderPlan();
    if (paint) showPlanTools();
    if (paint && !quiet) toast("Pick a light, then drag across the bed to map where it falls. Press Finish painting " + (TOUCH ? "" : "or Esc ") + "when you're done.", 4500);
  }
  function suggestClicked() {
    // the bed's light was never set: ask, rather than quietly planting for part shade
    if (!S.sunBase) { askSunBase(suggestClicked, Object.keys(S.sun.cells).length ? "You painted some spots, but not what the rest of the bed gets. Plants are only placed where the light suits them, so the planner needs to know." : ""); return; }
    clearSel(); objSel = -1; renderPlan();
    const c = counts(true), mine = PL.filter(p => c[p.id] > 0);   // the gap-filler carpet doesn't count as a pick
    if (!mine.length) { doSuggestPlanting(false); return; }
    if (lastSuggest && lastSuggest.key === JSON.stringify(S.placements)) { doSuggestPlanting(lastSuggest.build); return; }
    askChoice("Suggest a planting", [
      "The planner picks plants for each part of the bed, matched to its light, and lays them out so the bed is full once grown (every plant at its recommended spacing): plants that go well together, flowers from spring into fall, and short, middle and tall plants in the right places. Only plants that fit your garden choices are used.",
      `Build around the ${mine.length} kind${mine.length === 1 ? "" : "s"} of plant you have now, adding others that suit them, or start fresh with a whole new mix. Locked plants always stay. Each click gives a different planting, and you can undo it.`],
      [["Build around my plants", () => doSuggestPlanting(true)], ["Start fresh", () => doSuggestPlanting(false)]]);
  }
  function arrangeClicked() { if (!S.placements.some(p => !p.c)) { nudge("Add some plants to the bed first: press + Add on a plant in the Plants list, or Suggest a planting.", $("#mMore"), $("#btnSuggest")); return; } clearSel(); objSel = -1; renderPlan(); openConfirmModal("arrange"); }
  function fillClicked() { if (!S.placements.length) { nudge("Add some plants to the bed first: press + Add on a plant in the Plants list, or Suggest a planting.", $("#mMore"), $("#btnSuggest")); return; } clearSel(); objSel = -1; renderPlan(); openFillModal(); }
  function clearClicked() { if (!S.placements.length) { nudge("The bed is already empty.", $("#mMore"), null); return; } clearSel(); objSel = -1; renderPlan(); openConfirmModal("clear"); }
  // Suggest is in plain view: "Suggest a planting" while the bed is empty or thin, "Suggest again" once it is planted
  let lastSuggest = null;   // { build, key }: pressing Suggest again straight after a suggestion repeats it without asking
  function syncSuggestBtn() {
    const b = $("#btnSuggest"); if (!b) return;
    const n = S.placements.filter(p => !p.c).length, thin = !n || fullnessNow() < 50;
    b.classList.toggle("primary", thin); b.querySelector("span").textContent = thin ? "Suggest a planting" : "Suggest again";
    b.title = thin ? "The planner picks plants that suit the light" + ((S.picks || []).length ? ", starting with your picks," : "") + " and lays them out" : "A different planting each time. Undo takes it back.";
    document.querySelectorAll("#viewSeg button").forEach(x => { const on = (x.dataset.v === "photos") === (S.view === "photos"); x.classList.toggle("on", on); x.setAttribute("aria-pressed", on ? "true" : "false"); });
  }
  $("#btnSuggest").addEventListener("click", suggestClicked);
  $("#viewSeg").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; S.view = b.dataset.v === "photos" ? "photos" : "codes"; renderPlan(); save(); });
  // everything less used lives under More
  $("#mMore").addEventListener("click", toggleMenu("mMore", () => showMenu(() => [
    { head: "Add" },
    { label: "A plant…", icon: PLANT_ICON, hint: "pick from a list", fn: () => openAddCard(null) },
    { label: "Pick plants I love", icon: '<i class="oic oic-heart">♥</i>', hint: "photos; Suggest uses them first", fn: () => openPicker() },
    { label: "A path, stone, birdbath, tree…", icon: objIcon("birdbath"), hint: "goes to Bed", fn: () => { showStep("objects"); seeOpenStep(); } },
    { head: "Sun and shade" },
    { label: paint ? "Stop painting" : "Paint sun and shade areas…", hint: paint ? "" : "drag across the bed", fn: () => { const go = () => { if (!paint && needSunAsk()) sunLesson(); else togglePaint(); }; if (!paint && !S.sunBase) askSunBase(go, "Painting marks the spots that get different light from the rest of the bed, so first: what does most of the bed get?"); else go(); } },
    { label: "Clear painted areas", disabled: !Object.keys(S.sun.cells).length, fn: () => { S.sun.cells = {}; save(); renderPaintBar(); renderPlan(); syncSunPrefs(); toast("Painted areas cleared. Undo brings them back."); } },
    { head: "Plants on the bed" },
    { label: "Re-arrange…", hint: "same plants, new layout", fn: arrangeClicked },
    { label: "Fill gaps…", hint: "groundcover or companions", fn: fillClicked },
    { label: "Clear bed…", hint: "remove all plants", danger: true, fn: clearClicked },
    { head: "Show" },
    { label: "Grid (1 ft squares)", check: S.showGrid !== false, keep: true, fn: () => { S.showGrid = S.showGrid === false; renderPlanOnly(); save(); } },
    { label: "Sun colors", check: sunActive() && S.showSun !== false, disabled: !sunActive(), hint: sunActive() ? "" : "set the sun first", keep: true, fn: () => { S.showSun = S.showSun === false; renderPlanOnly(); save(); } }
  ], $("#mMore"), "", "mMore")));

  $("#chkChip").addEventListener("click", () => openChecks(!chkOpen));
  // ---------- popup "select" buttons: a dropdown list like the rest of the app, instead of a native selection box ----------
  function bindSelectBtn(id, getOptions, getValue, onChange) {
    const btn = $("#" + id);
    function current() { const opts = getOptions(), v = String(getValue()); return opts.find(o => String(o.value) === v) || opts[0]; }
    function refreshLabel() { const o = current(); btn.textContent = o ? o.label : ""; }
    btn.addEventListener("click", e => {
      e.stopPropagation();
      if (document.querySelector(".selmenu")) { closePlantMenu(); return; }
      closePlantMenu();
      const opts = getOptions(), cur = String(getValue());
      const r = btn.getBoundingClientRect(), m = document.createElement("div"); m.id = "plantMenu"; m.className = "ctxmenu selmenu";
      opts.forEach(o => {
        const b = document.createElement("button"); b.type = "button"; b.className = "ctxitem" + (String(o.value) === cur ? " on" : "");
        b.innerHTML = `<span class="check">✓</span><span>${esc(o.label)}</span>`;
        b.onclick = ev => { ev.stopPropagation(); closePlantMenu(); onChange(o.value); refreshLabel(); };
        m.appendChild(b);
      });
      document.body.appendChild(m);
      const vw = window.innerWidth, vh = window.innerHeight, mw = Math.max(170, btn.offsetWidth);
      m.style.minWidth = mw + "px";
      m.style.left = Math.min(r.left, vw - mw - 10) + "px";
      m.style.top = Math.min(r.bottom + 4, vh - m.offsetHeight - 10) + "px";
      setTimeout(() => document.addEventListener("click", closePlantMenu, { once: true }), 0);
      menuKeys = window.Dialog.menu(m, { opener: btn, close: closePlantMenu, label: "Choose one" });
    });
    return refreshLabel;
  }
  const refreshHeight = bindSelectBtn("fHeight",
    () => [{ value: "", label: "Any height" }, { value: "low", label: "Low (under 12 in)" }, { value: "mid", label: "Medium (12–30 in)" }, { value: "tall", label: "Tall (30 in and up)" }],
    () => S.filter.height || "",
    v => { S.filter.height = v; renderLibrary(); save(); });
  const refreshSun = bindSelectBtn("fSun",
    () => [{ value: "", label: "Any light" }, { value: "full", label: "Full sun" }, { value: "part", label: "Part shade" }, { value: "shade", label: "Shade" }],
    () => S.filter.sun || "",
    v => { S.filter.sun = v; renderLibrary(); save(); });
  const refreshBloomSort = bindSelectBtn("bloomSort",
    () => [{ value: "start", label: "by first bloom" }, { value: "name", label: "by name" }, { value: "height", label: "by height" }],
    () => S.bloomSort || "start",
    v => { S.bloomSort = v; renderBloom(); save(); });

  // size fields for the selected object, shown in its card
  function objFields(o) {
    const d = Geo.OBJ[o.t], row = document.createElement("div"); row.className = "sc-fields";
    const field = (label, key, min, max, step) => {
      const l = document.createElement("label"); l.textContent = label;
      const i = document.createElement("input"); i.type = "number"; i.min = min; i.max = max; i.step = step; i.value = Math.round((o[key] || 0) * 100) / 100;
      i.onchange = () => {
        let v = parseFloat(i.value); if (!isFinite(v)) return; v = Math.max(min, Math.min(max, v));
        if (key === "rot") v = ((v % 360) + 360) % 360;
        o[key] = v; if (d.shape === "circ" && key === "w") o.h = v;
        const r = settleObjects(); refresh(); if (r.moved || r.stuck) toast(settleNote(r).trim());
      };
      l.appendChild(i); row.appendChild(l);
    };
    if (o.pts) field("Width, ft", "w", d.min, d.max, 0.25);
    else if (d.shape === "circ") field(o.t === "tree" ? "Canopy width, ft" : "Width, ft", "w", d.min, d.max, 0.25);
    else { field("Width, ft", "w", d.min, d.max, 0.25); field(o.t === "path" ? "Length, ft" : "Depth, ft", "h", d.min, d.max, 0.25); field("Turn, °", "rot", 0, 359, 15); }
    return row;
  }

  // ---------- sun painting ----------
  function paintAt(x, y) {
    const res = S.sun.res, r = Math.max(paint.size / 2, res * 0.72), cells = S.sun.cells;
    for (let i = Math.floor((x - r) / res); i <= Math.floor((x + r) / res); i++) for (let j = Math.floor((y - r) / res); j <= Math.floor((y + r) / res); j++) {
      const cx = (i + 0.5) * res, cy = (j + 0.5) * res;
      // a cell counts when any part of it is in the bed (its middle or a corner), so the paint reaches right
      // up to a curved edge; the drawing is clipped to the bed's outline anyway
      const inBed = Geo.pip(bed.poly, cx, cy) || [[0, 0], [1, 0], [0, 1], [1, 1]].some(q => Geo.pip(bed.poly, (i + q[0]) * res, (j + q[1]) * res));
      if (i < 0 || j < 0 || Math.hypot(cx - x, cy - y) > r || !inBed) continue;
      if (paint.brush === "erase") delete cells[i + "," + j]; else cells[i + "," + j] = paint.brush;
    }
  }
  // The lights actually on the bed: every painted cell, plus the rest-of-bed light if any spot is left unpainted.
  function sunInBed() {
    const z = new Set(), r = S.sun.res, cells = S.sun.cells, P = bed.poly; let open = false;
    const xs = P.map(q => q[0]), ys = P.map(q => q[1]);
    for (let i = Math.floor(Math.min(...xs) / r); i <= Math.floor(Math.max(...xs) / r); i++) for (let j = Math.floor(Math.min(...ys) / r); j <= Math.floor(Math.max(...ys) / r); j++) {
      if (i < 0 || j < 0 || !Geo.pip(P, (i + 0.5) * r, (j + 0.5) * r)) continue;
      const c = cells[i + "," + j]; if (c) z.add(c); else open = true;
    }
    if (open || !z.size) z.add(sunBase());
    return z;
  }
  // Which plants fit follows the lights on the bed: its main light plus anything painted.
  function syncSunPrefs() {
    if (!sunActive()) return;
    const have = sunInBed(), next = ["full", "part", "shade"].filter(k => have.has(k));
    if (next.join() === S.prefs.sun.join()) return;
    S.prefs.sun = next; prefChanged();
  }
  // the sun-painting palette floats at the top of the bed plan while painting
  function renderPaintBar() {
    document.body.classList.toggle("painting", !!paint);
    const bar = $("#paintBar"); if (!bar) return;
    if (!paint) { bar.hidden = true; bar.innerHTML = ""; return; }
    bar.hidden = false; bar.innerHTML = "";
    const Z = window.Plan.ZONE, L = window.Plan.ZONE_LAB, H = window.Plan.ZONE_HRS;
    const btn = (html, cls, title, fn) => { const b = document.createElement("button"); b.type = "button"; b.className = cls; b.innerHTML = html; b.title = title; b.onclick = fn; bar.appendChild(b); return b; };
    const lab = t => { const s2 = document.createElement("span"); s2.className = "pb-lab"; s2.textContent = t; bar.appendChild(s2); };
    const sep = () => { const s2 = document.createElement("span"); s2.className = "pb-sep"; bar.appendChild(s2); };
    bar.title = "Drag on the bed to map the light. Esc or Finish painting when you're done.";
    ["full", "part", "shade", "erase"].forEach(k => btn(k === "erase" ? '<i class="zsw zerase"></i>Eraser' : `<i class="zsw" style="background:${Z[k]}"></i>${L[k]} <span class="zhrs">${H[k]}</span>`,
      "pb-btn" + (paint.brush === k ? " on" : ""), k === "erase" ? "Set back to the light most of the bed gets" : window.Plan.ZONE_TIP[k], () => { paint.brush = k; renderPaintBar(); }));
    sep();
    [[1, "S"], [2, "M"], [4, "L"]].forEach(([n, t]) => btn(`<i class="pb-dot" style="width:${4 + n * 2}px;height:${4 + n * 2}px"></i>`, "pb-btn pb-size" + (paint.size === n ? " on" : ""), n + " ft brush", () => { paint.size = n; renderPaintBar(); renderPlanOnly(); }));
    const sp = document.createElement("span"); sp.className = "pb-grow"; bar.appendChild(sp);
    const clr = btn("Clear", "btn small", "Wipe everything you painted (the bed goes back to its main light)", () => { S.sun.cells = {}; save(); renderPaintBar(); renderPlan(); syncSunPrefs(); toast("Painted spots cleared. Undo brings them back."); }); clr.disabled = !Object.keys(S.sun.cells).length;
    btn("Finish painting", "btn small primary", "Save the sun zones and stop mapping (Esc)", () => {
      endSunStep(); renderSteps();
    });
  }

  // ---------- plan callbacks ----------
  window.Plan.init($("#plan"), {
    onSelect(i, add, kind) {
      objSel = -1; swapFor = null;
      if (i < 0) { clearSel(); }
      else if (kind) selectKind(i);
      else if (add) {
        const cur = selAll();
        if (cur.includes(i)) { const rest = cur.filter(x => x !== i); selIdx = rest.length ? rest[rest.length - 1] : -1; extraSel = rest.slice(0, -1); }
        else { selIdx = i; extraSel = cur; }
      } else { const cur = selAll(); if (!cur.includes(i) || cur.length === 1) { selIdx = i; extraSel = []; } else { selIdx = i; extraSel = cur.filter(x => x !== i); } }   // clicking inside a group keeps the group
      if (selIdx >= 0) optMode = "idle";
      renderPlan();
    },
    onDragStart() { dragOrig = S.placements.map(p => ({ x: p.x, y: p.y })); const c = $("#selCard"); if (c) c.hidden = true; },
    onDragPush(idx) { return dragOrig ? makeRoom(new Set([idx]), dragOrig) : []; },
    onMoved() { dragOrig = null; save(); renderPlan(); if (sunActive()) renderBloom(); },   // a plant dragged into another sun zone moves to that zone's section of the Garden Timeline
    isMulti() { return multiTap; },
    isOnlySelected(i) { const s = selAll(); return s.length === 1 && s[0] === i; },
    // the card beside a selection follows the plant when the plan is zoomed or moved around
    onPanStart() { const c = $("#selCard"); if (c) c.style.visibility = "hidden"; },
    onView() { const c = $("#selCard"); if (c) c.style.visibility = ""; objBusy = false; renderSelCard(); },
    onPlace(x, y) {
      if (!armed) return;
      if (!Geo.pip(bed.poly, x, y)) { nudgeHere("Click inside the bed."); return; }
      S.placements.push({ id: armed, x, y }); notice = ""; noFit = []; refresh();
    },
    onHover(id) { if (id !== hoverId) setHover(id); },
    onContextMenu(idx, x, y) { openPlantMenu(idx, x, y); },
    onObjSelect(i) { objSel = i; clearSel(); optMode = "idle"; renderPlan(); },
    onObjMenu(i, x, y) { openObjMenu(i, x, y); },
    onLockedDrag() { toast("Locked in place. " + (TOUCH ? "Tap" : "Click") + " it, then More, and choose Unlock to move it.", 3000); },
    onObjChange() { if (!objBusy) { objBusy = true; renderObjBar(); const c = $("#selCard"); if (c) c.hidden = true; } renderPlanOnly(); },
    onObjEditStart() { objBusy = true; renderObjBar(); },
    onBedDragStart(h) { bedDragStart(h); }, onBedDrag(h, x, y) { bedDragTo(h, x, y); }, onBedDragEnd() { bedDragEnd(); },
    onObjDone() { objBusy = false; const r = settleObjects(); refresh(); if (r.moved || r.stuck) toast(settleNote(r).trim(), 3500); },
    onPathPoint(x, y) {
      if (!pathDraw) return;
      if (!Geo.pip(bed.poly, x, y)) { nudgeHere("Click inside the bed."); return; }
      const l = pathDraw.pts[pathDraw.pts.length - 1]; if (l && Math.hypot(l[0] - x, l[1] - y) < 0.4) return;
      pathDraw.pts.push([x, y]); renderPlan();
    },
    onPathFinish() { finishPath(); },
    onObjPlace(x, y) { if (objArmed) addObjectAt(objArmed, x, y); },
    onSpotMenu(x, y, cx, cy) { openSpotMenu(x, y, cx, cy); },
    onPaintStart() {},
    onPaint(x, y) { paintAt(x, y); renderPlanOnly(); },
    onPaintEnd() { save(); renderPlan(); renderPaintBar(); syncSunPrefs(); },
    onDrawLesson() { Seen.set("draw"); }
  });
  function finishPath() {
    if (!pathDraw) return;
    if (pathDraw.pts.length < 2) { toast("Click at least two points along the bed, then Finish."); return; }
    const P = pathDraw.pts.map(q => [q[0], q[1]]), cx = P.reduce((s, q) => s + q[0], 0) / P.length, cy = P.reduce((s, q) => s + q[1], 0) / P.length;
    S.objects.push({ t: "path", x: cx, y: cy, w: pathDraw.w, h: pathDraw.w, rot: 0, pts: P });
    pathDraw = null; objSel = S.objects.length - 1; clearSel();
    const r = settleObjects(); refresh(); toast("Path added." + settleNote(r) + " Drag the white dots to reshape it, the orange dot for width.", 4500);
  }
  function renderPlanOnly() { window.Plan.render(planCtx()); syncEmptyBed(); }

  // ---------- toolbar / buttons ----------
  const fileDate = () => { const d = new Date(), z = n => String(n).padStart(2, "0"); return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()); };   // 2026-12-10
  const gardenName = () => (S.name || "").trim() || "My Garden";
  const safeFile = t => t.replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, " ").trim() || "My Garden";
  function renderName() {
    const nm = (S.name || "").trim(), pr = S.prefs || {};
    const sunL = { full: "Full sun", part: "Part shade", shade: "Shade" };
    const list = (arr, map) => (arr || []).map(k => map[k]).filter(Boolean).join(", ");
    const sun = list(pr.sun, sunL);
    if (nm) $("#hdrTitle").textContent = nm + " Planner";
    // "and friends" only while annuals or shrubs are switched on in What kind of garden?
    else $("#hdrTitle").innerHTML = (pr.kinds || []).some(k => (k === "annual" && PLANTS.some(p => p.annual)) || (k === "shrub" && PLANTS.some(p => p.shrub))) ? 'Perennial Bed Planner <i class="friends">and friends</i>' : "Perennial Bed Planner";
    const kindsTxt = (() => { const ann = S.prefs.kinds.includes("annual") && PLANTS.some(p => p.annual), shr = S.prefs.kinds.includes("shrub") && PLANTS.some(p => p.shrub); return ann && shr ? "Perennials, annuals and shrubs" : ann ? "Perennials and annuals" : shr ? "Perennials and shrubs" : "All perennials"; })();
    $("#hdrSub").textContent = [sun, kindsTxt, "Zone 6B", "Southern Michigan"].filter(Boolean).join(" · ");
    if ($("#gName").value !== (S.name || "")) $("#gName").value = S.name || "";
    renderSteps(); }
  $("#gName").addEventListener("input", e => { S.name = e.target.value; renderName(); save(); });
  $("#btnSave").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify({ app: "perennial-garden-planner", version: 2, plan: S }, null, 1)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = safeFile(gardenName()) + " plan " + fileDate() + ".json";
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    savedKey = planKey();
    toast("Plan saved to your Downloads folder. To bring it back later, press Open plan and choose this file.", 6000); window.Stats && Stats.use("save");
  });
  // has the garden changed since it was last saved to a file or opened from one?
  let savedKey = null;
  const planKey = () => snapState() + "|" + (S.name || "");
  const unsavedWork = () => (S.placements.length || S.objects.length) && planKey() !== savedKey;
  $("#fileOpen").addEventListener("change", e => {
    const f = e.target.files && e.target.files[0]; if (!f) return; window.Stats && Stats.use("open");
    const r = new FileReader();
    r.onload = () => {
      try {
        const j = JSON.parse(r.result), plan = j.plan || j;
        if (!plan || !Array.isArray(plan.placements) || !plan.shape) throw new Error("not a planner file");
        if (plan.placements.some(p => !p || typeof p.id !== "string" || !isFinite(p.x) || !isFinite(p.y))) throw new Error("not a planner file");
        // a drawn bed far bigger than the planner's own limit (60 ft) can't be a real plan, and would bog the page down
        if (Array.isArray(plan.freePoly) && plan.freePoly.some(q => !Array.isArray(q) || !isFinite(q[0]) || !isFinite(q[1]) || Math.abs(q[0]) > 150 || Math.abs(q[1]) > 150)) throw new Error("bed too big");
        const before = plan.placements.length, goneKinds = new Set(plan.placements.filter(p => !byId[p.id]).map(p => p.id)).size;
        plan.placements = plan.placements.filter(p => byId[p.id]);
        const gone = before - plan.placements.length;
        // sizes outside what the size boxes allow are brought inside, and the visitor is told
        const shp = Geo.SHAPES[plan.shape], fixed = [];
        if (shp && plan.dims && typeof plan.dims === "object") shp.params.forEach(q => { const v = +plan.dims[q.k]; if (plan.dims[q.k] != null && (!isFinite(v) || v < q.min || v > q.max)) fixed.push(q); });
        const open = () => {
          { const w = document.getElementById("welcome"), o = w && w.querySelector("#wcOwn"); if (o) o.click(); }
          swapGarden(() => { S = Object.assign(freshState(), plan); S.prefs = Object.assign(freshState().prefs, plan.prefs || {}); S.waiting = cleanWaiting(S.waiting); migratePrefs(plan.prefs); init(false); save(); });
          savedKey = planKey(); goStage("arrange"); pickerRefresh();
          toast("Opened " + gardenName() + "." + (gone ? " " + goneKinds + (goneKinds === 1 ? " kind of plant in it is" : " kinds of plants in it are") + " no longer on the site, so " + gone + (gone === 1 ? " plant was" : " plants were") + " left out." : "")
            + (fixed.length ? " Its bed size was outside what the planner allows (" + fixed.map(q => q.min + " to " + q.max + " ft") .filter((t, i, a) => a.indexOf(t) === i).join(", ") + "), so it was brought inside." : ""), gone || fixed.length ? 9000 : undefined);
        };
        // the plan on screen has changes that were never saved to a file: ask before replacing it
        if (unsavedWork()) askChoice("Open this plan?", ["Opening a saved plan replaces your current plan, including the bed, plants and choices.", "If you want to keep the current one, press Cancel and use Save plan first. (Undo also brings it back, until you close the page.)"], [["Open the plan", open]]);
        else open();
      } catch (err) { toast(err && err.message === "bed too big" ? "That plan's bed is far bigger than the planner can draw (the longest bed is 60 ft), so it wasn't opened." : "That file isn't a saved garden plan.", 6000); }
      e.target.value = "";
    };
    r.readAsText(f);
  });
  $("#q").addEventListener("input", e => { S.filter.q = e.target.value; S.filter.all = false; renderLibrary(); save(); });   // "Show them anyway" lasts for one search
  // one click puts the Plants filters back to showing everything (the sort order stays)
  $("#fReset").onclick = () => { Object.assign(S.filter, { q: "", height: "", sun: "", color: "", group: "none", all: false }); $("#q").value = ""; refreshHeight(); refreshSun(); refreshLibGroup(); renderLibrary(); save(); };
  $("#bloomFilter").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; S.bloomFilter = b.dataset.f; document.querySelectorAll("#bloomFilter button").forEach(x => x.classList.toggle("on", x === b)); renderBloom(); save(); });
  // groundcovers to offer: low plants that suit the step-2 choices (sun, origin, safety)
  function groundcovers() {
    const pr = S.prefs, low = p => p.filler || (p.kind === "mat" && p.hHi <= 12);
    return PL.filter(p => low(p) && p.sun.some(x => pr.sun.includes(x)) && originOk(p, pr.origin) && !(p.toxic && !pr.toxic) && !(p.fam === "daisy" && pr.daisy === false) && !(deerEats(p) && pr.deer === false) && !(p.invasive && pr.invasive === false))
      .sort((a, b) => (b.filler ? 1 : 0) - (a.filler ? 1 : 0) || a.name.localeCompare(b.name));
  }
  // companions of the plants in the bed: { plantId: [companion ids] } (skipping any the user left out) and the full list
  function compCandidates() {
    const c = counts(true), pairs = {}, all = {};
    PL.filter(p => c[p.id] > 0).forEach(p => {
      const list = companionsFor(p.id).map(x => x.id);
      list.forEach(id => { all[id] = 1; });
      pairs[p.id] = list.filter(id => !S.compSkip.includes(id));
    });
    return { pairs, all: Object.keys(all).map(id => byId[id]).sort((a, b) => Geo.hMean(a) - Geo.hMean(b) || a.name.localeCompare(b.name)) };
  }
  function fillCompanions() {
    S.placements = S.placements.filter(p => !p.c);
    const { pairs, all } = compCandidates(), sel = selected();
    all.forEach(p => { if (!sel.some(q => q.id === p.id)) sel.push(p); });
    S.seed = (S.seed * 7 + 13) % 100000;
    const added = Geo.fillCompanions(bed, byId, S.placements, pairs, Geo.depthTargets(sel), S.seed, 60);
    clearSel(); optMode = "idle"; refresh(); closeModal();
    if (!added.length) { toast("There are no gaps big enough for a companion plant right now.", 4000); return; }
    const tally = {}; added.forEach(q => { tally[q.id] = (tally[q.id] || 0) + 1; });
    toast(`Added ${added.length} plant${added.length > 1 ? "s" : ""}: ` + Object.keys(tally).map(id => byId[id].name + (tally[id] > 1 ? " ×" + tally[id] : "")).join(", ") + ". Press Undo to take them back.", 6000);
  }
  function fillWith(ids) {
    S.seed = (S.seed * 7 + 13) % 100000;
    Geo.refillCarpet(bed, byId, S.placements, ids, S.seed); selIdx = -1; refresh();
    toast("Gaps filled with " + ids.map(i => byId[i].name).join(", ") + ". Click Fill again for a different spread.");
    if (curModalRerender) curModalRerender();
  }

  // ---------- generic pop-up window, used for confirmations and the Fill gaps picker ----------
  let curModalRerender = null;
  function modalEsc(e) { if (e.key === "Escape") closeModal(); }
  let modalRelease = null;
  function closeModal() {
    const ov = document.getElementById("modalOverlay"); if (ov) ov.remove();
    curModalRerender = null; document.removeEventListener("keydown", modalEsc);
    if (modalRelease) { const r = modalRelease; modalRelease = null; r(); }   // the keyboard goes back to where it was
  }
  // Every pop-up window has a fixed header and (when build uses them) a fixed top section and a fixed
  // button row at the bottom; only the middle "scroll" section scrolls. build(regions, rerender) fills
  // regions.top / regions.scroll / regions.bottom; a builder that only needs one region can ignore the rest.
  function openModal(title, build, opts) {
    closeModal();
    const ov = document.createElement("div"); ov.className = "overlay on"; ov.id = "modalOverlay";
    const box = document.createElement("div"); box.className = "modal" + (opts && opts.wide ? " wide" : "");
    const head = document.createElement("div"); head.className = "modal-head";
    const h2 = document.createElement("h2"); h2.textContent = title; h2.id = "modalTitle";
    const x = document.createElement("button"); x.type = "button"; x.className = "modal-x"; x.setAttribute("aria-label", "Close"); x.innerHTML = "&times;"; x.onclick = closeModal;
    head.appendChild(h2); head.appendChild(x); box.appendChild(head);
    const fp = opts && opts.fp ? " fillpick" : "";
    const top = document.createElement("div"); top.className = "modal-top" + fp;
    const scroll = document.createElement("div"); scroll.className = "modal-scroll" + fp;
    const bottom = document.createElement("div"); bottom.className = "modal-bottom" + fp;
    box.appendChild(top); box.appendChild(scroll); box.appendChild(bottom);
    ov.appendChild(box);
    ov.addEventListener("mousedown", e => { if (e.target === ov) closeModal(); });
    document.body.appendChild(ov);
    document.addEventListener("keydown", modalEsc);
    const regions = { top, scroll, bottom };
    const rerender = () => { top.innerHTML = ""; scroll.innerHTML = ""; bottom.innerHTML = ""; build(regions, rerender); };
    curModalRerender = rerender;
    rerender();
    // a real dialog: named by its title, the keyboard starts on its main button and stays inside until it closes
    modalRelease = window.Dialog.hold(box, { labelledby: "modalTitle", initial: box.querySelector(".po-acts .btn.primary, .po-acts .btn, .modal-bottom .btn") || x });
  }
  let optMode = "idle";
  // ---------- the card beside a selected plant or object ----------
  // Everything about what you clicked shows right next to it: what it is, how much sun it needs, what you can
  // do with it, and (for one plant) the plants that go well with it.
  function cardHead(card, html, onClose) {
    const h = document.createElement("div"); h.className = "sc-head"; h.innerHTML = html;
    const x = document.createElement("button"); x.type = "button"; x.className = "sc-x"; x.setAttribute("aria-label", "Close"); x.title = "Close (Esc)"; x.innerHTML = "&times;"; x.onclick = onClose;
    h.appendChild(x); card.appendChild(h);
    // drag the card by its top to move it out of the way; it stays there while you keep selecting
    h.title = "Drag to move this card";
    h.addEventListener("pointerdown", e => {
      if (e.button !== 0 || e.target.closest("button, a, input")) return;
      const wr = $("#planWrap").getBoundingClientRect(), gx = e.clientX - wr.left - card.offsetLeft, gy = e.clientY - wr.top - card.offsetTop;
      h.setPointerCapture(e.pointerId); e.preventDefault();
      const move = ev => { const x = Math.round(Math.max(0, Math.min(wr.width - card.offsetWidth, ev.clientX - wr.left - gx))), y = Math.round(Math.max(0, Math.min(wr.height - card.offsetHeight, ev.clientY - wr.top - gy)));
        card.style.left = x + "px"; card.style.top = y + "px"; card.dataset.pin = x + "," + y; };
      const up = () => { h.removeEventListener("pointermove", move); h.removeEventListener("pointerup", up); h.removeEventListener("pointercancel", up); };
      h.addEventListener("pointermove", move); h.addEventListener("pointerup", up); h.addEventListener("pointercancel", up);
    });
    return h;
  }
  function cardTip(card, t) { const d = document.createElement("div"); d.className = "sc-tip"; d.textContent = t; card.appendChild(d); }
  function cardActs(card, acts) {
    const row = document.createElement("div"); row.className = "sc-acts";
    acts.forEach(a => { const b = document.createElement("button"); b.type = "button"; b.className = "btn small" + (a.danger ? " danger" : ""); b.textContent = a.short || a.label; b.title = a.label; b.onclick = e => { e.stopPropagation(); a.fn(); }; row.appendChild(b); });
    card.appendChild(row);
  }
  const deselect = () => { clearSel(); objSel = -1; renderPlan(); };
  function buildPlantCard(card, idxs) {
    const groups = {}; idxs.forEach(i => { const id = S.placements[i].id; (groups[id] = groups[id] || []).push(i); });
    const ids = Object.keys(groups), cnt = counts(), group = idxs.map(i => S.placements[i]);
    if (idxs.length === 1) {
      const pl = byId[ids[0]], p0 = group[0], n = cnt[pl.id] || 0;
      if (swapFor === p0) { buildSwapCard(card, p0); return; }
      swapFor = null;
      cardHead(card, '<img class="sc-photo" src="' + imgSrc(pl.id) + '" alt=""><div><div class="sc-name">' + esc(pl.name) + '</div><div class="sc-sub">' + esc(pl.latin) + '</div></div>', deselect);
      const f = document.createElement("dl"); f.className = "sc-dl";
      f.innerHTML = '<dt>Height</dt><dd>' + esc(tallWords(pl)) + '</dd>' + (pl.bloom ? '<dt>Flowers</dt><dd>' + esc(bloomWords(pl)) + '</dd>' : '<dt>Flowers</dt><dd>Grown for its leaves</dd>') +
        '<dt>Likes</dt><dd>' + esc(likesWords(pl)) + '</dd><dt>Space</dt><dd>' + pl.spacing + ' in apart</dd><dt>On the bed</dt><dd>' + (n === 1 ? "1 of these" : n + " of these") + (p0.lock ? " · this one is locked" : "") + '</dd>';
      card.appendChild(f);
      const know = knowList(pl);
      if (know.length) { const k = document.createElement("ul"); k.className = "sc-know"; k.innerHTML = know.map(x => '<li>' + x.icon + '<span>' + esc(x.text) + '</span></li>').join(""); card.appendChild(k); }
      const acts = plantActions(group), row = document.createElement("div"); row.className = "sc-acts sc-main";
      const mk = (label, cls, fn, title) => { const b = document.createElement("button"); b.type = "button"; b.className = "btn small" + (cls ? " " + cls : ""); b.textContent = label; if (title) b.title = title; b.onclick = e => { e.stopPropagation(); fn(e); }; row.appendChild(b); return b; };
      mk("Remove", "danger", acts[3].fn, "Take this plant off the bed");
      mk("Swap", "", () => { swapFor = p0; renderSelCard(); const q = $("#selCard .sc-search"); if (q && !TOUCH) q.focus({ preventScroll: true }); }, "Put a different plant in this spot");
      if ((window.PLANT_PAGES || []).includes(pl.id)) { const l = document.createElement("a"); l.className = "btn small"; l.href = "plant.html?id=" + encodeURIComponent(pl.id); l.textContent = "More info"; l.title = "Open " + pl.name + "'s own page: photo, care, companions, where to buy"; row.appendChild(l); }
      const moreB = mk("More", "tmenu", () => {
        if (document.getElementById("plantMenu")) { closePlantMenu(); return; }
        const i0 = S.placements.indexOf(p0), kind = i0 >= 0 ? sameKind(i0) : [];
        showMenu([acts[0], acts[1], acts[2]].concat(kind.length > 1 ? [{ label: "Select all " + pl.name + " (" + kind.length + ")", fn: () => { selectKind(i0); renderPlan(); } }] : [],
          [{ label: "Select more plants…", fn: () => { multiTap = true; renderPlan(); toast((TOUCH ? "Tap" : "Click") + " other plants to add them to the selection. Press Done when finished.", 4000); } }]), moreB);
      }, "Lock, move, duplicate, select more");
      moreB.insertAdjacentHTML("beforeend", ' <span class="caret">▾</span>');
      card.appendChild(row);
      cardCompanions(card, idxs[0]);
    } else {
      cardHead(card, `<div><div class="sc-name">${idxs.length} plants selected</div><div class="sc-sub">${ids.length} kind${ids.length > 1 ? "s" : ""}. ${TOUCH ? "Tap" : "Click"} a name to remove it from the selection.</div></div>`, deselect);
      const chips = document.createElement("div"); chips.className = "sc-chips";
      ids.forEach(id => { const b = document.createElement("button"); b.type = "button"; b.className = "sc-chip"; b.innerHTML = `<span class="sc-cn">${esc(byId[id].name)} <b>×${groups[id].length}</b></span><span class="sc-rm">Remove</span>`; b.title = "Remove " + byId[id].name + " from the selection (it stays in the bed)";
        b.onclick = e => { e.stopPropagation(); const rest = idxs.filter(i => S.placements[i].id !== id); if (!rest.length) clearSel(); else { selIdx = rest[rest.length - 1]; extraSel = rest.slice(0, -1); } renderPlan(); }; chips.appendChild(b); });
      card.appendChild(chips);
      cardActs(card, plantActions(group));
      cardTip(card, TOUCH || multiTap ? "Tap plants to add or remove them" + (multiTap ? "" : " (press and hold one, then Select more plants)") + ". Drag the card by its top to move it out of the way." : "Ctrl-click plants to add or remove them; Shift-click to add or remove every plant of a kind. While you hold the key this card fades, so you can click plants under it. You can also drag the card by its top.");
    }
  }
  // the facts that used to be badges on the plant's circle, in words
  function knowList(pl) {
    const out = [], ic = (cls, k, body) => '<span class="ic ' + cls + '" data-k="' + k + '">' + body + '</span>';
    if (pl.native) out.push({ icon: ic("ic-nat", "nat", LEAF), text: "Michigan native" + (pl.gfav ? ", also sold at garden centers" : "") });
    else if (pl.gfav) out.push({ icon: ic("ic-gar", "gar", "◆"), text: "Garden favorite (not native)" });
    if (deerEats(pl)) out.push({ icon: ic("ic-deer", "deer", DEER), text: deerTip(pl) }); else if (pl.deer === "A" || pl.deer === "B") out.push({ icon: ic("ic-nat", "nat", DEER), text: "Deer seldom eat it" });
    if (pl.toxic && pl.toxic.length) out.push({ icon: ic("ic-tox", "tox", "!"), text: window.toxLabel(pl) });
    if (pl.fam === "daisy") out.push({ icon: ic("ic-df", "daisy", "✿"), text: "Daisy family (related to ragweed)" });
    const w = window.winterCare(pl); if (w) out.push({ icon: ic("ic-cold", "cold", "❄"), text: (window.isTender(pl) ? "Not winter-hardy here: " : "Winter: ") + w.short });
    if (pl.invasive) out.push({ icon: ic("ic-inv", "inv", "↔"), text: "Can escape the garden: " + pl.invasive.note });
    return out;
  }
  // Swap: a different plant for the same spot. Only plants that suit the light there and need no more room are offered,
  // your picks first, then kinds already on the bed, then the nearest in height.
  let swapFor = null, compOpen = false;
  function swapChoices(p0) {
    const pl = byId[p0.id], z = zoneAt(p0.x, p0.y), cnt = counts(), picks = S.picks || [];
    const rank = q => (picks.includes(q.id) ? 0 : cnt[q.id] ? 1 : 2);
    return PL.filter(q => q.id !== pl.id && (!z || q.sun.includes(z)) && q.spacing <= pl.spacing * 1.2 && !q.filler && (matchesPrefs(q) || picks.includes(q.id) || cnt[q.id] > 0))
      .sort((x, y) => rank(x) - rank(y) || Math.abs(Geo.hMean(x) - Geo.hMean(pl)) - Math.abs(Geo.hMean(y) - Geo.hMean(pl)) || x.name.localeCompare(y.name));
  }
  function buildSwapCard(card, p0) {
    const pl = byId[p0.id], z = zoneAt(p0.x, p0.y), all = swapChoices(p0), cnt = counts(), picks = S.picks || [];
    cardHead(card, '<img class="sc-photo" src="' + imgSrc(pl.id) + '" alt=""><div><div class="sc-name">Swap ' + esc(pl.name) + ' for…</div><div class="sc-sub">' + (z ? "Plants that suit " + ZWORD[z] + " and fit this spot" : "Plants that fit this spot") + '</div></div>', deselect);
    const back = document.createElement("button"); back.type = "button"; back.className = "whybtn sc-back"; back.textContent = "← Back to " + pl.name; back.onclick = e => { e.stopPropagation(); swapFor = null; renderSelCard(); }; card.appendChild(back);
    if (!all.length) { const d = document.createElement("p"); d.className = "sc-none"; d.textContent = "No other plant fits this spot and its light."; card.appendChild(d); return; }
    const q = document.createElement("input"); q.type = "search"; q.className = "sc-search"; q.placeholder = "Search by name"; q.setAttribute("aria-label", "Search plants to swap in"); card.appendChild(q);
    const list = document.createElement("div"); list.className = "sc-list"; card.appendChild(list);
    const draw = () => {
      const t = q.value.trim().toLowerCase(), rows = all.filter(x => !t || (x.name + " " + x.latin).toLowerCase().includes(t)).slice(0, 30);
      list.innerHTML = rows.length ? "" : '<p class="sc-none">No match.</p>';
      rows.forEach(x => {
        const r = document.createElement("button"); r.type = "button"; r.className = "sc-row";
        r.innerHTML = '<img src="' + imgSrc(x.id) + '" alt="" loading="lazy"><span class="sc-rn">' + esc(x.name) + '<em>' + esc(tallWords(x)) + ' · ' + esc(bloomWords(x)) + '</em></span><small>' + (picks.includes(x.id) ? "My pick" : cnt[x.id] ? cnt[x.id] + " on bed" : "") + '</small>';
        r.onclick = e => { e.stopPropagation(); p0.id = x.id; swapFor = null; window.Stats && Stats.add(x.id); refresh(); toast("Swapped " + pl.name + " for " + x.name + ". Undo brings it back.", 3500); };
        list.appendChild(r);
      });
    };
    q.oninput = draw; draw();
  }
  // researched good neighbors for the selected plant; click one to plant it right beside
  function companionsFor(id) {
    return (window.COMPANIONS && window.COMPANIONS[id] || []).filter(c => byId[c.id] && (matchesPrefs(byId[c.id]) || counts()[c.id] > 0));
  }
  function plantBeside(anchor, id) {
    const pl = byId[id];
    S.placements = S.placements.filter(q => !q.c || q === anchor);
    const keepIdx = S.placements.indexOf(anchor), sel = selected(); if (!sel.some(p => p.id === id)) sel.push(pl);
    const p = Geo.placeBeside(bed, byId, S.placements, id, anchor.x, anchor.y, Geo.depthTargets(sel), anchor.id) || Geo.placeOne(bed, byId, S.placements, id, Geo.depthTargets(sel), 0);
    if (!p) { toast(`No room left beside ${byId[anchor.id].name}.`); return; }
    S.placements.push(p); selIdx = keepIdx; extraSel = []; refresh();
    toast(`Planted ${pl.name} beside ${byId[anchor.id].name}.`);
  }
  function cardCompanions(card, idx) {
    const anchor = S.placements[idx], src = window.COMPANION_SOURCES || [], cnt = counts(), list = companionsFor(anchor.id).slice(0, 6);
    const box = document.createElement("div"); box.className = "sc-comp";
    if (!list.length) return;
    { const tg = document.createElement("button"); tg.type = "button"; tg.className = "sc-comp-tog"; tg.setAttribute("aria-expanded", compOpen ? "true" : "false");
      tg.innerHTML = '<span class="lg-arr">' + (compOpen ? "▾" : "▸") + '</span> Goes well with <span class="sc-comp-n">' + list.length + '</span>';
      tg.onclick = e => { e.stopPropagation(); compOpen = !compOpen; renderSelCard(); const t2 = $("#selCard .sc-comp-tog"); if (t2) t2.focus({ preventScroll: true }); };
      box.appendChild(tg); card.appendChild(box); if (!compOpen) return;
      box.insertAdjacentHTML("beforeend", '<div class="sc-comp-h"><span>' + (TOUCH ? "Tap" : "Click") + ' one to plant it beside</span></div>'); }
    const why = document.createElement("div"); why.className = "sc-why";
    const showWhy = c => { const s2 = c && c.src.map(i => src[i]).filter(Boolean)[0]; why.innerHTML = c ? `<b>${esc(byId[c.id].name)}:</b> ${esc(c.why)}` + (s2 ? ` <a href="${esc(s2.url)}" target="_blank" rel="noopener">Source</a>` : "") : ""; };
    list.forEach(c => {
      const pl = byId[c.id], r = document.createElement("button"); r.type = "button"; r.className = "sc-row";
      r.innerHTML = `<img src="${imgSrc(c.id)}" alt=""><span class="sc-rn">${esc(pl.name)}${icons(pl)}</span><small>${cnt[c.id] ? cnt[c.id] + " in bed" : "+ Add"}</small>`;
      r.onmouseenter = () => { showWhy(c); setHover(c.id); }; r.onmouseleave = () => setHover(null);
      r.onclick = e => { e.stopPropagation(); plantBeside(anchor, c.id); };
      box.appendChild(r);
    });
    if (list.length) box.appendChild(why);
    showWhy(list[0]);
  }
  function buildObjCard(card) {
    const o = S.objects[objSel], d = Geo.OBJ[o.t];
    cardHead(card, `<span class="sc-oic">${objIcon(o.t)}</span><div><div class="sc-name">${esc(o.pts ? "Path" : d.label)}</div><div class="sc-sub">${esc(o.pts ? "Plants are kept off it but can lean over its edges." : d.note)}</div></div>`, deselect);
    const f = document.createElement("div"); f.className = "sc-facts sc-hint";
    f.textContent = o.pts ? "Drag it to move it, the white dots to reshape it, the orange dot to change its width." : "Drag it to move it" + (d.shape === "circ" && o.t !== "tree" ? "" : "") + ", a white dot to resize it" + (d.rot && !o.pts ? ", the orange dot to turn it." : ".");
    card.appendChild(f);
    card.appendChild(objFields(o));
    if (o.t === "path") {   // a path people walk on counts as a side the bed is seen from; a work path doesn't
      const lab = document.createElement("label"); lab.className = "sc-check";
      lab.innerHTML = `<input type="checkbox"${o.view !== false ? " checked" : ""}> People walk and look here <small>short plants beside it, taller farther away</small>`;
      lab.querySelector("input").onchange = e => {
        if (e.target.checked) delete o.view; else o.view = false;
        relayout(false); refresh();
        toast(e.target.checked ? "Plants re-arranged: short beside the path, taller farther away. Undo takes it back." : "Work path: plants just stay off it now. Undo takes it back.", 3500);
      };
      card.appendChild(lab);
    }
    cardActs(card, objActions(objSel));
  }
  // set a floating card beside a rectangle on screen (or a point), inside the plan area
  function placeCard(card, r) {
    const wr = $("#planWrap").getBoundingClientRect(), cw = card.offsetWidth, ch = card.offsetHeight, gap = 14;
    let x = r.right - wr.left + gap;
    if (x + cw > wr.width - 6) x = r.left - wr.left - gap - cw;
    if (x < 6) x = Math.max(6, Math.min(wr.width - cw - 6, r.left - wr.left));
    const y = Math.max(6, Math.min(r.top - wr.top - 8, wr.height - ch - 6));
    card.style.left = Math.round(x) + "px"; card.style.top = Math.round(y) + "px";
  }
  // A tapped object: its white dots, and a small bar right above it. Resize opens the size boxes (the dots do the
  // same by hand), Turn gives a quarter turn, Remove takes it off the bed.
  let objMore = false, objBusy = false, objBarFor = -1;
  function renderObjBar() {
    const bar = $("#objBar"); if (!bar) return;
    const o = objSel >= 0 ? S.objects[objSel] : null, ctxOpen = document.getElementById("plantMenu");
    if (objSel !== objBarFor) { objMore = false; objBarFor = objSel; }
    if (!o || objBusy || paint || armed || objArmed || pathDraw || window.Plan.isDrawing() || (ctxOpen && ctxOpen.dataset.ctx) || (window.Lesson && window.Lesson.on)) { bar.hidden = true; return; }
    const d = Geo.OBJ[o.t], f = v => (Math.round(v * 4) / 4).toString().replace(/\.5$/, "½").replace(/\.25$/, "¼").replace(/\.75$/, "¾").replace(/^0([½¼¾])/, "$1");
    const size = o.pts ? f(o.w) + " ft wide" : d.shape === "circ" ? f(o.w) + " ft" : f(o.w) + " × " + f(o.h) + " ft";
    const had = bar.contains(document.activeElement) ? [...bar.querySelectorAll("button")].indexOf(document.activeElement) : -1;
    bar.hidden = false; bar.innerHTML = '<span class="ob-name"><b>' + esc(o.pts ? "Path" : objWord(o.t).replace(/^./, c => c.toUpperCase())) + '</b><small>' + size + '</small></span>';
    const btn = (label, cls, icon, fn, title) => { const b = document.createElement("button"); b.type = "button"; b.className = "ob-btn" + (cls ? " " + cls : ""); b.innerHTML = icon + '<span>' + label + '</span>'; b.title = title; b.onclick = e => { e.stopPropagation(); fn(); }; bar.appendChild(b); return b; };
    const I = p2 => '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p2 + '</svg>';
    const rz = btn("Resize", objMore ? "on" : "", I('<path d="M4 16 16 4M10 4h6v6M4 10v6h6"/>'), () => { objMore = !objMore; renderSelCard(); if (objMore) { toast("Type a size, or drag a white dot on the " + (o.pts ? "path" : objWord(o.t)) + ".", 3500); const i = $("#selCard input"); if (i && !TOUCH) i.focus({ preventScroll: true }); } }, "Change its size");
    rz.setAttribute("aria-expanded", objMore ? "true" : "false");
    if (d.rot && !o.pts) btn("Turn", "", I('<path d="M15.5 8A6 6 0 1 0 16 11"/><path d="M16 3.5V8h-4.5"/>'), () => { const act = objActions(objSel).find(x => x.short === "Turn 90°"); if (act) act.fn(); }, "Turn it a quarter turn");
    { const dup = objActions(objSel).find(x => x.short === "Duplicate"); if (dup) btn("Copy", "", I('<rect x="7" y="7" width="9" height="9"/><path d="M13 7V4H4v9h3"/>'), () => dup.fn(), "Add another one like it"); }
    btn("Remove", "danger", I('<path d="M4 6h12M8 6V4h4v2M6 6l1 10h6l1-10"/>'), () => { const act = objActions(objSel).find(x => x.short === "Remove"); if (act) act.fn(); }, "Take it off the bed");
    // above the object, or below it when there is no room above
    const el = document.querySelector('#plan .ob[data-oi="' + objSel + '"]'), wr = $("#planWrap").getBoundingClientRect();
    if (!el) { bar.style.left = "8px"; bar.style.top = "8px"; }
    else { const r0 = el.getBoundingClientRect(), r = { left: r0.left, right: r0.right, top: r0.top, bottom: r0.bottom, width: r0.width };
      document.querySelectorAll("#plan .obh").forEach(hd => { const q = hd.getBoundingClientRect(); r.top = Math.min(r.top, q.top); r.bottom = Math.max(r.bottom, q.bottom); });   // clear of its dots too
      const bw = bar.offsetWidth, bh = bar.offsetHeight, pr = $("#plan").getBoundingClientRect();
      let x = r.left + r.width / 2 - wr.left - bw / 2, y = r.top - wr.top - bh - 8;
      if (y < pr.top - wr.top + 2) y = Math.min(wr.height - bh - 4, r.bottom - wr.top + 8);
      bar.style.left = Math.round(Math.max(4, Math.min(wr.width - bw - 4, x))) + "px"; bar.style.top = Math.round(Math.max(4, y)) + "px"; }
    if (had >= 0) { const b = bar.querySelectorAll("button")[had] || bar.querySelector("button"); if (b) b.focus({ preventScroll: true }); }
  }
  function renderSelCard() {
    const card = $("#selCard"); if (!card) return;
    const isObj = objSel >= 0 && S.objects[objSel], idxs = selAll();
    renderObjBar();
    const ctxOpen = document.getElementById("plantMenu"), busy = (isObj && !objMore) || paint || armed || objArmed || pathDraw || window.Plan.isDrawing() || !$("#addCard").hidden || (ctxOpen && ctxOpen.dataset.ctx)
      || (multiTap && innerWidth <= 1050);   // on a phone the card would cover the plants you're tapping
    if (busy || (!isObj && !idxs.length)) { card.hidden = true; card.innerHTML = ""; if (!isObj && !idxs.length) delete card.dataset.pin; return; }
    card.innerHTML = ""; card.hidden = false;
    if (isObj) buildObjCard(card); else buildPlantCard(card, idxs);
    if (card.dataset.pin) { const [px, py] = card.dataset.pin.split(",").map(Number), wr = $("#planWrap").getBoundingClientRect();
      card.style.left = Math.max(0, Math.min(px, wr.width - card.offsetWidth)) + "px"; card.style.top = Math.max(0, Math.min(py, wr.height - card.offsetHeight)) + "px"; return; }
    const els = [...document.querySelectorAll(isObj ? `#plan .ob[data-oi="${objSel}"]` : idxs.map(i => `#plan .pl[data-idx="${i}"] circle.pc`).join(","))];
    if (!els.length) { card.style.left = "8px"; card.style.top = "8px"; return; }
    const r = els.map(e => e.getBoundingClientRect()).reduce((a, b) => ({ left: Math.min(a.left, b.left), right: Math.max(a.right, b.right), top: Math.min(a.top, b.top), bottom: Math.max(a.bottom, b.bottom) }));
    placeCard(card, r);
  }

  // ---------- "Add a plant here": a short list of plants that suit the spot ----------
  let addSpot = null;
  function closeAddCard() { const c = $("#addCard"); if (c && !c.hidden) { c.hidden = true; c.innerHTML = ""; addSpot = null; renderSelCard(); } }
  function openAddCard(spot) {
    closePlantMenu(); clearSel(); objSel = -1; paint = null; armed = null; objArmed = null; pathDraw = null; renderPaintBar();
    addSpot = spot; const card = $("#addCard"); card.hidden = false; card.innerHTML = "";
    renderPlan();
    const z = spot ? zoneAt(spot.x, spot.y) : null;
    cardHead(card, `<span class="sc-oic">${PLANT_ICON}</span><div><div class="sc-name">${spot ? "Add a plant here" : "Add a plant"}</div><div class="sc-sub">${z ? "Plants that suit " + esc(window.Plan.ZONE_LAB[z].toLowerCase()) + " here (" + esc(window.Plan.ZONE_HRS[z]) + " of direct sun)" : spot ? "Plants that fit your choices" : "Placed where it suits best. " + (TOUCH ? "Press and hold" : "Right-click") + " the bed to choose a spot."}</div></div>`, closeAddCard);
    const q = document.createElement("input"); q.type = "search"; q.className = "sc-search"; q.placeholder = "Search by name"; card.appendChild(q);
    const list = document.createElement("div"); list.className = "sc-list"; card.appendChild(list);
    q.oninput = () => renderAddList(list, q.value);
    q.onkeydown = e => { if (e.key === "Escape") { e.stopPropagation(); closeAddCard(); } else if (e.key === "Enter") { const b = list.querySelector(".sc-row"); if (b) b.click(); } };
    renderAddList(list, "");
    if (spot) placeCard(card, { left: spot.cx, right: spot.cx, top: spot.cy, bottom: spot.cy }); else { card.style.left = "8px"; card.style.top = "8px"; }
    setTimeout(() => q.focus(), 0);
  }
  function renderAddList(list, query) {
    const spot = addSpot, z = spot ? zoneAt(spot.x, spot.y) : null, cnt = counts(true), qq = query.trim().toLowerCase();
    const pool = PL.filter(p => (matchesPrefs(p) || cnt[p.id] > 0) && (!z || p.sun.includes(z)) && (!qq || (p.name + " " + p.latin).toLowerCase().includes(qq)));
    // plants within a few feet of the spot, and the plants that go well with them
    const near = spot ? [...new Set(S.placements.filter(p => !p.c && Math.hypot(p.x - spot.x, p.y - spot.y) < 4).map(p => p.id))] : [];
    const goes = {}; near.forEach(nid => (window.COMPANIONS[nid] || []).forEach(c => { if (!goes[c.id]) goes[c.id] = byId[nid].name; }));
    const sec1 = pool.filter(p => goes[p.id]), sec2 = pool.filter(p => !goes[p.id] && cnt[p.id] > 0), sec3 = pool.filter(p => !goes[p.id] && !(cnt[p.id] > 0)).sort((a, b) => a.name.localeCompare(b.name));
    list.innerHTML = "";
    const section = (title, arr, note) => {
      if (!arr.length) return;
      const h = document.createElement("div"); h.className = "sc-sec"; h.textContent = title; list.appendChild(h);
      arr.forEach(p => {
        const r = document.createElement("button"); r.type = "button"; r.className = "sc-row";
        r.innerHTML = `<img src="${imgSrc(p.id)}" alt=""><span class="sc-rn">${esc(p.name)}${icons(p)}<em>${esc(note(p))}</em></span><small>+ Add</small>`;
        r.onmouseenter = () => setHover(p.id); r.onmouseleave = () => setHover(null);
        r.onclick = e => { e.stopPropagation(); addPlantHere(p.id); };
        list.appendChild(r);
      });
    };
    section("Go well with plants nearby", sec1, p => "goes with " + goes[p.id]);
    section("Already in your bed", sec2, p => cnt[p.id] + " in the bed · " + Ch.heightText(p));
    section(sec1.length || sec2.length ? "More plants" : "Plants", sec3, p => Ch.heightText(p) + " · " + p.spacing + " in apart");
    if (!pool.length) list.innerHTML = `<div class="sc-empty">${qq ? "No match. Try another name." : "No plants match your choices for this light. Widen your choices under Plants (What kind of garden?, Plants to watch out for), or change the light under Bed."}</div>`;
  }
  function addPlantHere(id) {
    const pl = byId[id], spot = addSpot; notice = ""; noFit = []; window.Stats && Stats.add(id);
    S.placements = S.placements.filter(q => !q.c);
    const sel = selected(); if (!sel.some(p => p.id === id)) sel.push(pl);
    const p = spot ? Geo.placeAt(bed, byId, S.placements, id, spot.x, spot.y) : Geo.placeOne(bed, byId, S.placements, id, Geo.depthTargets(sel), 0);
    if (!p) { toast(spot ? `No room for ${pl.name} near this spot. Try another spot, or make room.` : `No room left for ${pl.name}.`); return; }
    S.placements.push(p); if (S.removed) delete S.removed[id];
    refresh(); toast(`Added ${pl.name}. Pick another, or close this list.`, 2500);
    const list = document.querySelector("#addCard .sc-list"), q = document.querySelector("#addCard .sc-search"); if (list) renderAddList(list, q ? q.value : "");
  }
  // explain what a tool will do, then ask to confirm or cancel, in a pop-up window
  function openConfirmModal(mode) {
    const have = S.placements.filter(p => !p.c).length, hasFill = S.placements.some(isGroundcover);
    let title, lines;
    if (mode === "reset") {
      title = "Start over";
      lines = [
        "This clears everything and goes back to an empty bed: your plants, objects and mapped sun zones, the garden name, the bed size and shape, and your sun and garden choices.",
        "If you want to keep this plan, press Cancel and use Save plan first."
      ];
    } else if (mode === "clear") {
      title = "Clear bed";
      lines = [
        `This removes all ${S.placements.length} plants from the bed, including any groundcover filler.`,
        "The plant list on the left stays as it is, so you can add plants again afterward." + (S.objects.length ? " Objects like paths and birdbaths stay; " + (TOUCH ? "press and hold" : "right-click") + " one to remove it." : "")
      ];
    } else {
      title = "Re-arrange";
      lines = [
        `This keeps the same kinds of plants and sets them out again in a new natural-looking layout, adding or taking out a few of them so the bed is about 100% full once grown (every plant at its recommended spacing). Locked plants stay where they are.`,
        "Where each plant sits now will be replaced" + (hasFill ? ", and any groundcover filler will be cleared (you can fill the gaps again afterward)." : "."),
        "Not happy with the result? Click Re-arrange again for a different layout."
      ];
    }
    openModal(title, ({ top, bottom }) => {
      const d = document.createElement("div"); d.className = "fp-desc"; d.innerHTML = lines.map(l => "<p>" + esc(l) + "</p>").join(""); top.appendChild(d);
      const acts = document.createElement("div"); acts.className = "po-acts";
      const ok = document.createElement("button"); ok.type = "button"; ok.className = "btn primary"; ok.textContent = "Confirm";
      // starting over also forgets which lessons were seen, so they play again like the first time
      ok.onclick = () => { closeModal(); if (mode === "reset") { Seen.clear(); swapGarden(() => { S = freshState(); init(true); }); pickerRefresh(); goStage("plants", { replace: true }); welcome(); } else if (mode === "clear") doClear(); else doArrange(); };
      const no = document.createElement("button"); no.type = "button"; no.className = "btn small"; no.textContent = "Cancel";
      no.onclick = closeModal;
      acts.appendChild(ok); acts.appendChild(no); bottom.appendChild(acts);
    }, { fp: true });
  }
  // Fill gaps pop-up window: two ways to fill, a low groundcover carpet or companions of the neighboring plants
  function openFillModal() {
    openModal("Fill gaps", ({ top, scroll, bottom }, rerender) => {
      const modeRow = document.createElement("div"); modeRow.className = "fp-full fp-moderow";
      modeRow.innerHTML = `<span class="fp-lab">Fill gaps with</span><div class="seg"><button type="button" data-m="ground" class="${S.fillMode !== "comp" ? "on" : ""}">Groundcover</button><button type="button" data-m="comp" class="${S.fillMode === "comp" ? "on" : ""}">Companion plants</button></div>`;
      modeRow.querySelectorAll("button").forEach(b => { b.onclick = () => { S.fillMode = b.dataset.m; save(); rerender(); }; });
      top.appendChild(modeRow);
      if (S.fillMode === "comp") { renderCompFillBody(top, scroll, bottom); return; }
      renderGroundFillBody(top, scroll, bottom);
    }, { wide: true, fp: true });
  }
  function renderGroundFillBody(top, scroll, bottom) {
    const list = groundcovers();
    S.fillPicks = (S.fillPicks || []).filter(id => list.some(p => p.id === id));
    if (!list.length) {
      const lab = document.createElement("span"); lab.className = "fp-lab"; lab.textContent = "No groundcover matches your choices. Try adding more sun or origin choices.";
      top.appendChild(lab);
    } else {
      const lab = document.createElement("div"); lab.className = "fp-lab fp-full"; lab.innerHTML = "<span class=\"fp-hint\">This tucks a low groundcover into the empty spaces between your plants, in light that suits it. Click a name to pick one or more, then confirm. Click a photo to enlarge it.</span>";
      top.appendChild(lab);
      const tiles = document.createElement("div"); tiles.className = "fp-tiles";
      list.forEach(p => {
        const on = S.fillPicks.includes(p.id), t = document.createElement("div"); t.className = "fp-tile" + (on ? " on" : ""); t.title = p.latin + ": " + p.hLo + "–" + p.hHi + " in tall";
        t.innerHTML = `<img src="${imgSrc(p.id)}" alt=""><div class="fp-tn">${on ? "✓ " : ""}${esc(p.name)}${icons(p)}</div><small>${Ch.heightText(p)}</small>`;
        t.onclick = () => { S.fillPicks = on ? S.fillPicks.filter(i => i !== p.id) : S.fillPicks.concat(p.id); save(); if (curModalRerender) curModalRerender(); };
        tiles.appendChild(t);
      });
      scroll.appendChild(tiles);
    }
    const acts = document.createElement("div"); acts.className = "po-acts";
    if (list.length) {
      const go = document.createElement("button"); go.type = "button"; go.className = "btn fillgo"; go.textContent = "Fill with selected groundcover"; go.disabled = !S.fillPicks.length;
      go.onclick = () => fillWith(S.fillPicks.slice()); acts.appendChild(go);
    }
    const un = document.createElement("button"); un.type = "button"; un.className = "btn small"; un.textContent = "Remove all groundcover"; un.title = "Takes all groundcover back out of the bed"; un.disabled = !S.placements.some(isGroundcover);
    un.onclick = () => { stripFiller(); refresh(); toast("Groundcover removed from the bed."); if (curModalRerender) curModalRerender(); }; acts.appendChild(un);
    const cn = document.createElement("button"); cn.type = "button"; cn.className = "btn small"; cn.textContent = "Cancel"; cn.onclick = closeModal; acts.appendChild(cn);
    bottom.appendChild(acts);
  }
  function renderCompFillBody(top, scroll, bottom) {
    const { all } = compCandidates();
    const lab = document.createElement("div"); lab.className = "fp-lab fp-full";
    lab.innerHTML = `<span class="fp-hint">For each empty spot I look at the nearest plant and tuck in one of its researched companions that fits there: short ones toward the front, tall ones toward the back, and only in light that suits it. Any groundcover filler is cleared first; you can add it back afterward. Click a plant to leave it out.</span>`;
    top.appendChild(lab);
    if (!all.length) {
      const e = document.createElement("span"); e.className = "fp-lab"; e.textContent = "None of the plants in your bed have researched companions that match your garden choices yet.";
      top.appendChild(e);
    } else {
      const tiles = document.createElement("div"); tiles.className = "fp-tiles";
      all.forEach(p => {
        const on = !S.compSkip.includes(p.id), t = document.createElement("div"); t.className = "fp-tile" + (on ? " on" : ""); t.title = p.latin + ": " + Ch.heightText(p);
        t.innerHTML = `<img src="${imgSrc(p.id)}" alt=""><div class="fp-tn">${on ? "✓ " : ""}${esc(p.name)}${icons(p)}</div><small>${Ch.heightText(p)}</small>`;
        t.onclick = () => { S.compSkip = on ? S.compSkip.concat(p.id) : S.compSkip.filter(i => i !== p.id); save(); if (curModalRerender) curModalRerender(); };
        tiles.appendChild(t);
      });
      scroll.appendChild(tiles);
    }
    const acts = document.createElement("div"); acts.className = "po-acts";
    const go = document.createElement("button"); go.type = "button"; go.className = "btn fillgo"; go.textContent = "Fill with companions"; go.disabled = !all.some(p => !S.compSkip.includes(p.id));
    go.onclick = fillCompanions; acts.appendChild(go);
    const cn = document.createElement("button"); cn.type = "button"; cn.className = "btn small"; cn.textContent = "Cancel"; cn.onclick = closeModal; acts.appendChild(cn);
    bottom.appendChild(acts);
  }
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape" || document.getElementById("modalOverlay") || document.getElementById("prefAsk") || window.Plan.isDrawing() || window.Lesson.on || Work.on) return;
    if (document.getElementById("plantMenu")) { closePlantMenu(); return; }
    if (!$("#addCard").hidden) { closeAddCard(); return; }
    if (paint) { endSunStep(); return; }
    if (armed || objArmed || pathDraw) { armed = null; objArmed = null; pathDraw = null; renderPlan(); return; }
    if (multiTap) { multiTap = false; renderPlan(); return; }
    if (selAll().length || objSel >= 0) { if (/INPUT|SELECT|TEXTAREA/.test((e.target && e.target.tagName) || "")) e.target.blur(); deselect(); return; }
  });
  { const passThru = on => { const c = $("#selCard"), a = document.activeElement; if (c) c.classList.toggle("passthru", on && !(a && c.contains(a) && a.tagName === "INPUT")); };
    const multiKey = e => e.ctrlKey || e.metaKey || e.shiftKey;
    document.addEventListener("keydown", e => { if (e.key === "Control" || e.key === "Meta" || e.key === "Shift") passThru(true); });
    document.addEventListener("keyup", e => { if (e.key === "Control" || e.key === "Meta" || e.key === "Shift") passThru(multiKey(e)); });
    document.addEventListener("mousemove", e => passThru(multiKey(e)), { passive: true });
    window.addEventListener("blur", () => passThru(false)); }
  $("#plan").addEventListener("pointerdown", e => { if (e.target.closest(".pl, .ob, .obh")) { const c = $("#selCard"); if (c) c.hidden = true; } }, true);
  $("#btnUndo").addEventListener("click", undo);
  $("#btnRedo").addEventListener("click", redo);
  // Re-arrange: the same kinds of plants in a new layout, with a few more or fewer of them so the bed ends
  // up about 100% full once grown. Locked plants stay where they are.
  async function doArrange() {
    if (Work.on) return;
    const q = counts(true), lockN = {}; S.placements.forEach(p => { if (p.lock && !p.c) lockN[p.id] = (lockN[p.id] || 0) + 1; });
    const items = () => Object.keys(q).filter(id => q[id] > 0 && byId[id]).map(id => ({ plant: byId[id], n: q[id] }));
    // build three layouts and keep the best one: fewest plants left waiting first, then the best height order
    const q0 = Object.assign({}, q); let best = null;
    const many = Object.keys(q).reduce((s, id) => s + q[id], 0), big = many > BIG_BED, rounds = many <= BIG_BED ? 3 : many <= 600 ? 2 : 1;
    Work.start("Re-arranging your bed…", big);
    try {
      for (let k = 0; k < rounds; k++) {
        await Work.step(0.05 + 0.9 * k / rounds, rounds > 1 ? "Trying layout " + (k + 1) + " of " + rounds : "Setting out the plants");
        Object.keys(q).forEach(id => delete q[id]); Object.assign(q, q0);
        if (big) await inTurns(relayoutSteps(true, items(), true), 0.05 + 0.9 * (k + 0.2) / rounds, rounds > 1 ? "Trying layout " + (k + 1) + " of " + rounds : "Setting out the plants"); else relayout(true, items(), false);
        if (big) {
          await Work.step(0.05 + 0.9 * (k + 0.35) / rounds, "Putting short plants in front and tall ones behind"); await inTurns(heightSortSteps(), 0.05 + 0.9 * (k + 0.4) / rounds, "Putting short plants in front and tall ones behind");
          // a big bed: plants that found no room wait on the shopping list, as always; single plants fill what room is left
          await Work.step(0.05 + 0.9 * (k + 0.5) / rounds, "Filling the last gaps");
          if (!waitTotal()) await topUp(q, null, lockN);
          trimToFull(q, lockN);
        } else fitToFull(q, items, lockN);
        if (big) await heightPolishBig(0.05 + 0.9 * (k + 0.8) / rounds, 0.05 + 0.9 * (k + 0.98) / rounds); else { await Work.step(0.05 + 0.9 * (k + 0.8) / rounds, "Putting short plants in front and tall ones behind"); heightPolish(); }
        const sc = waitTotal() * 1000 + heightWrong();
        if (!best || sc < best.sc) best = { sc, placements: S.placements.map(p => Object.assign({}, p)), waiting: Object.assign({}, S.waiting), seed: S.seed, q: Object.assign({}, q), un: Object.assign({}, lastUnplaced) };
      }
      S.placements = best.placements; S.waiting = best.waiting; S.seed = best.seed; lastUnplaced = best.un;
      Object.keys(q).forEach(id => delete q[id]); Object.assign(q, best.q);
      await Work.step(1, "Drawing the bed");
      refresh();
    } finally { Work.end(); }
    toast("New arrangement, " + fullnessNow() + "% full once grown. Click Re-arrange again for another.", 3500);
  }
  // ---------- Suggest a planting ----------
  // Picks the plants as well as how many of each, the way the starter garden was put together: plants matched
  // to the light in each part of the bed (more kinds where there is more room), favoring real "goes well with"
  // pairings, filling months when nothing else blooms, mixing short, middle and tall plants sized to the bed,
  // and only from plants that fit the garden choices (kind of garden, plants to watch out for, sun). A little randomness makes each click a different but
  // still sensible planting. keepIds are plants to build around; locked plants are always kept.
  function zoneAreas() {   // planting room in each light, skipping spots taken by objects
    const res = 0.5, bb = bed.bb, out = {};
    for (let x = bb.x0 + res / 2; x < bb.x1; x += res) for (let y = bb.y0 + res / 2; y < bb.y1; y += res) {
      if (!Geo.pip(bed.poly, x, y) || Geo.objHit(S.objects, x, y, 0.01, 1)) continue;
      const z = zoneAt(x, y) || sunBase(); out[z] = (out[z] || 0) + res * res;
    }
    return out;
  }
  const COMP = window.COMPANIONS || {};
  const goesWith = (a, b) => (COMP[a.id] || []).some(c => c.id === b.id) || (COMP[b.id] || []).some(c => c.id === a.id);
  const MONTHS = [4, 5, 6, 7, 8, 9, 10];
  const bloomsIn = (p, m) => p.bloom && Math.min(p.bloom[1], m + 1) - Math.max(p.bloom[0], m) >= 0.35;
  const tierOf = p => { const h = Geo.hMean(p); return h < 14 ? 0 : h < 30 ? 1 : 2; };   // front, middle, back
  // how many of each in one light zone: the room is shared out with bigger plants getting a bit more of it;
  // small and medium plants go in odd-numbered groups of at least 3 so they read as drifts, big ones can
  // stand alone; aims for a full bed once grown (100% = every plant at its recommended spacing)
  function zoneQuantities(area, plants) {
    const fp = p => Math.PI * Math.pow(Geo.spFt(p) / 2, 2), big = p => p.spacing >= 24;
    const goal = FULL_AT * fullGoal() / 100;
    const w = plants.map(p => Math.sqrt(fp(p))), tw = w.reduce((a, b) => a + b, 0), budget = area * goal * 1.1, out = {};
    plants.forEach((p, i) => { const n = budget * w[i] / tw / fp(p); out[p.id] = Math.max(big(p) ? 1 : 3, n < 1.5 ? 1 : Math.round((n - 1) / 2) * 2 + 1); });
    const cov = () => plants.reduce((s, p) => s + out[p.id] * fp(p), 0) / area;
    for (let guard = 60; cov() > goal + 0.1 && guard--;) {
      const c = plants.filter(p => out[p.id] > (big(p) ? 1 : 3)).sort((a, b) => out[b.id] * fp(b) - out[a.id] * fp(a))[0];
      if (!c) break; out[c.id] -= out[c.id] > 3 ? 2 : 1;
    }
    return out;
  }
  function planPlanting(keepIds, seed) {
    const rnd = Geo.mulberry32(seed), areas = zoneAreas();
    const zones = ["full", "part", "shade"].filter(z => areas[z] >= 2);
    if (!zones.length) return null;
    // tallest plant should be no more than about the bed's depth (a border) or half its width (an island)
    const depthIn = ((bed.viewDepthFt && bed.viewDepthFt()) || bed.depthFt || (bed.mode === "island" ? Math.min(bed.bb.w, bed.bb.h) / 2 : bed.bb.h)) * 12;
    const picks = {}; zones.forEach(z => (picks[z] = []));
    const target = z => Math.max(2, Math.min(9, Math.round(Math.sqrt(areas[z]))));
    // plants to build around go to the light that suits them (the zone with the most room left)
    keepIds.forEach(id => {
      const p = byId[id]; if (!p) return;
      const fit = zones.filter(z => p.sun && p.sun.includes(z));
      const z = (fit.length ? fit : zones).slice().sort((a, b) => (target(b) - picks[b].length) - (target(a) - picks[a].length))[0];
      picks[z].push(p);
    });
    zones.forEach(z => {
      const chosen = picks[z], k = target(z);
      const pool = PL.filter(p => p.sun && p.sun.includes(z) && matchesPrefs(p));
      const wantTier = [0.4, 0.35, 0.25];
      while (chosen.length < k) {
        const taken = new Set(chosen.map(p => p.id));
        const covered = new Set(MONTHS.filter(m => chosen.some(p => bloomsIn(p, m))));
        // months with nothing in bloom anywhere in the bed so far; the last picks are kept for them (the finish ribbon needs April to October); very small beds have too few kinds for that
        const bare = MONTHS.filter(m => !zones.some(z2 => picks[z2].some(p => bloomsIn(p, m)))), lastPicks = k >= 6 && k - chosen.length <= bare.length;
        const tiers = [0, 0, 0]; chosen.forEach(p => tiers[tierOf(p)]++);
        let best = null, bestS = -Infinity;
        pool.forEach(p => {
          if (taken.has(p.id)) return;
          let sc = 0;
          const links = chosen.filter(q => goesWith(p, q)).length;
          sc += chosen.length ? 2 * Math.min(links, 3) : 0.25 * pool.filter(q => goesWith(p, q)).length;   // pairs well / a well-connected first pick
          sc += 0.6 * MONTHS.filter(m => !covered.has(m) && bloomsIn(p, m)).length;                         // blooms when nothing else does
          const t = tierOf(p);
          if (lastPicks && tiers[t] < Math.ceil(wantTier[t] * k)) sc += 5 * bare.filter(m => bloomsIn(p, m)).length;   // ...and fills a month the whole bed still lacks (while its height group has room)
          sc += 1.2 * Math.max(-1, Math.min(1.5, wantTier[t] * k - tiers[t]));        // keeps front / middle / back in balance
          if ((p.kind === "grass" || p.kind === "fern") && !chosen.some(q => q.kind === p.kind)) sc += 0.8;   // a fern or grass for texture
          if (p.kind === "bulb" && chosen.some(q => q.kind === "bulb")) sc -= 3;
          if (p.kind === "mat" && chosen.filter(q => q.kind === "mat").length >= 1) sc -= 1.5;
          if (p.hHi > depthIn * 0.8) sc -= 2.5;                                                           // too tall for this bed
          if (p.spacing <= 12 && chosen.filter(q => q.spacing <= 12).length >= Math.ceil(k / 2)) sc -= 6;   // enough kinds of small plants: many small ones alone can't be packed to a full bed
          sc -= 1.2 * zones.filter(z2 => z2 !== z && picks[z2].some(q2 => q2.id === p.id)).length;        // variety between zones
          if (p.native) sc += 0.2;
          sc += rnd() * 1.6;
          if (sc > bestS) { bestS = sc; best = p; }
        });
        if (!best) break;
        chosen.push(best);
      }
    });
    // how many of each: each zone's plants share that zone's room
    const q = {};
    zones.forEach(z => { if (!picks[z].length) return; const qz = zoneQuantities(areas[z], picks[z]); picks[z].forEach(p => (q[p.id] = (q[p.id] || 0) + qz[p.id])); });
    return { q, zones, picks };
  }
  // Bring the bed to about 100% full once grown: if it came out short, add more of the plants that still
  // fit (smallest first); if it came out over, take a couple out of the biggest groups. q is how many of
  // each, items() turns it into what relayout lays out, lockN the locked plants that must stay.
  const footprint = id => Math.PI * Math.pow(byId[id].spacing / 24, 2);
  // how full the bed would be with one more plant of this kind (not rounded)
  const fullWith = id => (S.placements.reduce((s, p) => s + footprint(p.id), 0) + (id ? footprint(id) : 0)) / (plantableArea() || 1) / FULL_AT * 100;
  // Take single plants out until the bed is no more than 100% full: from the biggest groups first, and the
  // plant standing closest to its neighbors. Locked plants and the last plant of a kind always stay.
  function trimToFull(q, lockN) {
    for (let guard = 0; guard < 400 && fullnessNow() > fullGoal(); guard++) {
      const P = S.placements, n = {}; P.forEach(p => { if (!p.c) n[p.id] = (n[p.id] || 0) + 1; });
      const free = id => n[id] - (lockN[id] || 0);
      const kinds = Object.keys(n).filter(id => free(id) > 0 && n[id] > 1);
      const id = kinds.filter(k => free(k) > (byId[k].spacing >= 24 ? 1 : 3)).sort((a, b) => n[b] * footprint(b) - n[a] * footprint(a))[0]
        || kinds.sort((a, b) => n[b] * footprint(b) - n[a] * footprint(a))[0];
      if (!id) break;
      const G = plantGrid(P); let worst = -1, ws = Infinity;
      P.forEach((p, i) => {
        if (p.id !== id || p.lock || p.c) return;
        const s = Geo.spFt(byId[id]); let m = 9;
        G.near(p.x, p.y, (s + G.maxSp) / 2).forEach(j => { if (j !== i) m = Math.min(m, Math.hypot(P[j].x - p.x, P[j].y - p.y) / ((s + Geo.spFt(byId[P[j].id])) / 2)); });
        if (m < ws) { ws = m; worst = i; }
      });
      if (worst < 0) break;
      P.splice(worst, 1); if (q && q[id] > 0) q[id] -= 1;
    }
  }
  // Big beds: bring the bed up to full by setting single plants into the gaps that are left (smallest kinds
  // first, each near others of its kind, at the right depth and in the light it was picked for).
  async function topUp(q, zonesOf, lockN) {
    const t = Geo.depthTargets(selected()), full = new Set(), start = fullWith();
    for (let g = 0; g < 600 && fullWith() < fullGoal() - 1; g++) {
      const ok = Object.keys(q).filter(k => q[k] > 0 && !full.has(k)).sort((a, b) => footprint(a) - footprint(b)), id = ok[g % 3] || ok[0];
      if (!id) break;
      if (Math.round(fullWith(id)) > fullGoal()) { full.add(id); continue; }
      const np = Geo.placeOne(bed, byId, S.placements, id, t, 1 + g, zonesOf && zonesOf[id]);
      if (!np) { full.add(id); continue; }
      S.placements.push(np); q[id] += 1;
      if (g % 4 === 3) await Work.step(0.55 + 0.25 * Math.min(1, (fullWith() - start) / Math.max(1, fullGoal() - 1 - start)), "Filling the last gaps");
    }
    await Work.step(0.8, "Putting short plants in front and tall ones behind");
    await inTurns(heightSortSteps(), 0.82, "Putting short plants in front and tall ones behind");
  }
  function fitToFull(q, items, lockN) {
    const fp = footprint, full = new Set();
    for (let g = 0; g < 16 && fullnessNow() < fullGoal() - 4; g++) {
      const ok = Object.keys(q).filter(k => q[k] > 0 && !full.has(k)).sort((a, b) => fp(a) - fp(b)), id = ok[g % 3] || ok[0];
      if (!id) break;
      const add = byId[id].spacing >= 24 ? 1 : 2; q[id] += add; relayout(false, items());
      if ((lastUnplaced[id] || 0) > 0 || lightBadIdx().some(i => S.placements[i].id === id)) { q[id] -= add; full.add(id); relayout(false, items()); }
    }
    for (let g = 0; g < 14 && fullnessNow() > fullGoal(); g++) {
      const id = Object.keys(q).filter(k => q[k] - (lockN[k] || 0) > (byId[k].spacing >= 24 ? 1 : 3)).sort((a, b) => q[b] * fp(b) - q[a] * fp(a))[0];
      if (!id) break;
      q[id] -= q[id] > 3 ? 2 : 1; relayout(false, items());
    }
    trimToFull(q, lockN);   // whatever happens, never leave the bed over 100%
  }
  // which of My picks a suggestion can use: use (suit the light, and within the number of kinds the bed has room
  // for; the first ones picked when there are more), off (the light doesn't suit), extra (over that number)
  function pickPlan() {
    const areas = zoneAreas(), zones = ["full", "part", "shade"].filter(z => areas[z] >= 2), all = (S.picks || []).filter(id => byId[id]);
    const fit = all.filter(id => byId[id].sun.some(z => zones.includes(z))), off = all.filter(id => !fit.includes(id));
    const cap = zones.reduce((s, z) => s + Math.max(2, Math.min(9, Math.round(Math.sqrt(areas[z])))), 0);
    return { use: fit.slice(0, cap), off, extra: fit.slice(cap), zones };   // in the order they were picked: the first ones picked are the ones kept
  }
  async function doSuggestPlanting(build) {
    if (Work.on) return;
    const locked = [...new Set(S.placements.filter(p => p.lock && !p.c).map(p => p.id))];
    const pk = pickPlan();   // My picks come first: the ones that suit this bed's light, as many kinds as the bed has room for
    const mine = counts(true), keep = [...new Set(pk.use.concat(build ? PL.filter(p => mine[p.id] > 0).map(p => p.id) : [], locked))];
    const plan = planPlanting(keep, (Date.now() % 100000) + 1);
    if (!plan || !Object.keys(plan.q).length) { toast("No plants match your choices for the light in this bed. Widen your choices under Plants (What kind of garden?, Plants to watch out for), or change the light under Bed.", 7000); return; }
    // never fewer than the locked plants of a kind already on the bed
    const lockN = {}; S.placements.forEach(p => { if (p.lock && !p.c) lockN[p.id] = (lockN[p.id] || 0) + 1; });
    Object.keys(lockN).forEach(id => (plan.q[id] = Math.max(plan.q[id] || 0, lockN[id])));
    // lay it out; if something doesn't fit, trim that plant and try again
    // each plant stays in the light zone(s) it was picked for
    const zonesOf = {}; plan.zones.forEach(z => plan.picks[z].forEach(p => (zonesOf[p.id] = (zonesOf[p.id] || []).concat(z))));
    const q = plan.q, items = () => Object.keys(q).filter(id => q[id] > 0).map(id => ({ plant: byId[id], n: q[id], zones: zonesOf[id] }));
    const big = Object.keys(q).reduce((s, id) => s + q[id], 0) > BIG_BED;
    Work.start("Planning your bed…", big);
    try {
      await Work.step(0.05, "Choosing plants for the light in each part of the bed");
      S.placements = S.placements.filter(p => p.lock && !p.c); S.waiting = {};
      let first = true;
      for (let pass = 0; pass < (big ? 1 : 10); pass++) {
        await Work.step(big ? 0.1 : 0.1 + 0.04 * pass, "Setting out the plants");
        if (big) await inTurns(relayoutSteps(first, items(), true), 0.25, "Setting out the plants"); else relayout(first, items(), false);
        first = false;
        if (big) { await Work.step(0.4, "Putting short plants in front and tall ones behind"); await inTurns(heightSortSteps(), 0.45, "Putting short plants in front and tall ones behind"); }
        // anything that didn't fit, or only fit in light it can't take, gets trimmed and the layout runs again
        const over = Object.assign({}, lastUnplaced);
        lightBadIdx().forEach(i => { const p = S.placements[i]; if (!p.lock) over[p.id] = (over[p.id] || 0) + 1; });
        const ids = Object.keys(over); if (!ids.length) break;
        let changed = false;
        ids.forEach(id => { const cut = Math.min(over[id], q[id] - (lockN[id] || 0)); if (cut > 0) { q[id] -= cut; changed = true; } });
        if (!changed) break;
      }
      if (big) {
        // a big bed is laid out once: what didn't fit is simply left off, then single plants fill what room is left
        S.waiting = {}; lastUnplaced = {};
        await Work.step(0.55, "Filling the last gaps");
        await topUp(q, zonesOf, lockN); trimToFull(q, lockN);
      } else { await Work.step(0.5, "Filling the bed to about 100%"); fitToFull(q, items, lockN); }
      if (big) await heightPolishBig(0.85, 0.98); else { await Work.step(0.85, "Putting short plants in front and tall ones behind"); heightPolish(); }
      notice = ""; noFit = []; selIdx = -1; extraSel = [];
      await Work.step(1, "Drawing the bed");
      growSoon(); refresh();
    } finally { Work.end(); }
    const kinds = Object.keys(q).filter(id => q[id] > 0).length, n = S.placements.filter(p => !p.c).length;
    const light = plan.zones.map(z => window.Plan.ZONE_LAB[z].toLowerCase());
    lastSuggest = { build, key: JSON.stringify(S.placements) };
    // what became of the picks: said plainly, in the toast and as cards under Things to check
    const onBed = new Set(S.placements.map(p => p.id)), used = pk.use.filter(id => onBed.has(id)), noRoom = pk.extra.concat(pk.use.filter(id => !onBed.has(id)));
    const names = ids => { const ns = ids.map(id => byId[id].name); return ns.length > 1 ? ns.slice(0, -1).join(", ") + " and " + ns[ns.length - 1] : ns[0]; };
    const bedLight = pk.zones.map(z => ZWORD[z]).join(" and ");
    pickNotes = [];
    if (pk.off.length <= 3) pk.off.forEach(id => pickNotes.push({ id, title: byId[id].name + " needs " + lightNeed(byId[id]) + ", so it was left out.", sub: "Your bed is " + bedLight + ". It stays in My picks." }));
    else pickNotes.push({ id: pk.off[0], title: pk.off.length + " of your picks need different light, so they were left out.", sub: names(pk.off) + ". Your bed is " + bedLight + ". They stay in My picks." });
    if (noRoom.length) pickNotes.push({ id: noRoom[0], title: noRoom.length === 1 ? byId[noRoom[0]].name + " did not fit." : noRoom.length + " of your picks did not fit.", sub: (noRoom.length === 1 ? "" : "No room for " + names(noRoom) + ". ") + "Your picks go in in the order you picked them, as many as the bed has room for. Make the bed bigger, or take the heart off a pick you can do without. " + (noRoom.length === 1 ? "It stays" : "They stay") + " in My picks." });
    if (pickNotes.length || used.length) {
      renderPlan();
      toast((pickNotes.length ? pickNotes[0].title + (pickNotes.length > 1 ? " More under Things to check." : "") + " " : "") + `Suggested ${kinds} kind${kinds === 1 ? "" : "s"}${used.length ? " (" + used.length + " of them your pick" + (used.length === 1 ? "" : "s") + ")" : ""}, ${n} plant${n === 1 ? "" : "s"}.`, pickNotes.length ? 7000 : 4500);
      return;
    }
    toast(`Suggested ${kinds} kind${kinds === 1 ? "" : "s"}, ${n} plant${n === 1 ? "" : "s"}, for ${light.length > 1 ? light.slice(0, -1).join(", ") + " and " + light[light.length - 1] : light[0]}. Press Suggest again for a different planting.`);
  }
  function doClear() { S.placements = []; S.waiting = {}; selIdx = -1; notice = ""; noFit = []; refresh(); toast("Bed cleared."); }
  $("#btnReset").addEventListener("click", () => { clearSel(); objSel = -1; renderPlan(); toStepsEnd(true); openConfirmModal("reset"); });
  // Build the guide PDF; returns the jsPDF document
  function buildPdf() {
    const sel = selected();
    return window.PDFExport.make({ plants: sel, bed, placements: S.placements, waiting: Object.assign({}, S.waiting || {}), byId, name: gardenName(), prefs: S.prefs,
      objects: S.objects, sun: sunActive() ? { res: S.sun.res, zoneAt, zones: zonesPresent() } : null }, (f, m) => { const bar = $("#busyBar"), txt = $("#busyText"); bar.style.width = Math.round(f * 100) + "%"; txt.textContent = m; });
  }
  // ---------- PDF preview: look it over, then Download or Print (nothing is saved until asked) ----------
  let pvUrl = null, pvBlob = null, pvName = "", pvFrame = null, pvPrev = null;
  const loadScript = window.PlantData.load;
  // the PDF maker (jsPDF, its fonts and pdf.js) is only fetched the first time a guide is made
  const needPdf = () => (window.jspdf ? Promise.resolve() : loadScript("lib/jspdf.umd.min.js")).then(() => window.PDF_FONTS ? null : loadScript("fonts.js")).then(() => window.PDFExport ? null : loadScript("pdf.js"));
  function closePreview() {
    const box = $("#pvw"); box.hidden = true; $("#pvBody").innerHTML = ""; pvFrame = null;
    if (pvUrl) { URL.revokeObjectURL(pvUrl); pvUrl = null; } pvBlob = null;
    document.body.style.overflow = ""; if (pvRelease) { const r = pvRelease; pvRelease = null; r(true); } if (pvPrev && pvPrev.focus) pvPrev.focus();
  }
  let pvRelease = null;
  function openPreview(doc, fname) {
    pvBlob = doc.output("blob"); pvName = fname; if (pvUrl) URL.revokeObjectURL(pvUrl); pvUrl = URL.createObjectURL(pvBlob);
    const box = $("#pvw"), body = $("#pvBody"); pvPrev = document.activeElement; body.innerHTML = ""; $("#pvName").textContent = fname; box.hidden = false; document.body.style.overflow = "hidden";
    pvRelease = window.Dialog.hold(box, { label: "Your PDF guide: " + fname, initial: "#pvSave" });
    // computers: the browser's own PDF viewer; phones and tablets can't show a PDF inside a page, so draw the pages (PDF.js)
    const phone = window.matchMedia("(pointer: coarse)").matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
    if (!phone && navigator.pdfViewerEnabled !== false) { const f = document.createElement("iframe"); f.title = "PDF guide preview"; f.src = pvUrl; body.appendChild(f); pvFrame = f; return; }
    const msg = document.createElement("div"); msg.className = "pvw-msg"; msg.textContent = "Getting your guide ready\u2026"; body.appendChild(msg);
    const url = pvUrl;
    (window.pdfjsLib ? Promise.resolve() : loadScript("lib/pdf.min.js")).then(() => {
      pdfjsLib.GlobalWorkerOptions.workerSrc = "lib/pdf.worker.min.js";
      return pvUrl === url && pvBlob ? pvBlob.arrayBuffer() : null;   // the preview was closed before the viewer arrived: nothing to draw
    }).then(buf => buf && pdfjsLib.getDocument({ data: buf }).promise).then(async pdf => {
      if (!pdf || pvUrl !== url) return; body.innerHTML = "";
      const w = Math.min(body.clientWidth - 16, 900), dpr = Math.min(window.devicePixelRatio || 1, 2);
      for (let i = 1; i <= pdf.numPages; i++) {
        if (pvUrl !== url) return;
        const pg = await pdf.getPage(i), v0 = pg.getViewport({ scale: 1 }), sc = w / v0.width * dpr, v = pg.getViewport({ scale: sc });
        const c = document.createElement("canvas"); c.width = Math.floor(v.width); c.height = Math.floor(v.height); c.style.width = Math.floor(v.width / dpr) + "px";
        body.appendChild(c); await pg.render({ canvasContext: c.getContext("2d"), viewport: v }).promise;
      }
    }).catch(err => { console.error(err); if (pvUrl === url) body.innerHTML = '<div class="pvw-msg">Sorry, the preview could not be shown here. You can still use Download or Print.</div>'; });
  }
  function pvDownload() {
    if (!pvBlob) return; const a = document.createElement("a"); a.href = pvUrl; a.download = pvName; document.body.appendChild(a); a.click(); a.remove();
    toast("Saved \u201c" + pvName + "\u201d to your Downloads folder.", 4000);
  }
  function pvPrintIt() {
    if (!pvBlob) return;
    const viaFrame = f => { try { f.contentWindow.focus(); f.contentWindow.print(); return true; } catch (e) { return false; } };
    if (pvFrame && viaFrame(pvFrame)) return;
    // phones: print from a hidden copy; if the browser won't, open the PDF so its own Print/Share menu can be used
    const h = document.createElement("iframe"); h.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;"; h.src = pvUrl; document.body.appendChild(h);
    h.onload = () => { setTimeout(() => { if (!viaFrame(h)) window.open(pvUrl, "_blank"); setTimeout(() => h.remove(), 60000); }, 300); };
  }
  $("#pvBack").addEventListener("click", closePreview); $("#pvSave").addEventListener("click", pvDownload); $("#pvPrint").addEventListener("click", pvPrintIt);
  window.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#pvw").hidden) { e.preventDefault(); e.stopImmediatePropagation(); closePreview(); } }, true);
  // the choices behind a finished garden, for the owner's usage counts (stats.js): plain categories, nothing personal
  let exampleUsed = false;
  function countGuide() {
    if (!window.Stats || window.Stats.off) return;
    const pr = S.prefs, o = pr.origin || [], a = bed ? bed.area : 0;
    window.Stats.guide({
      n: S.placements.length, ids: [...new Set(S.placements.map(p => p.id))],
      kind: o.includes("nat") && o.includes("gar") ? "both" : o.includes("nat") ? "natives" : "garden",
      types: (pr.kinds || []).slice(), avoid: ["toxic", "deer", "tender", "daisy", "invasive"].filter(k => pr[k] === false),
      shape: S.shape, size: a < 50 ? "under 50" : a < 100 ? "50-99" : a < 200 ? "100-199" : a < 400 ? "200-399" : "400+",
      light: S.sunBase || "", paint: Object.keys(S.sun.cells || {}).length ? 1 : 0,
      obj: [...new Set((S.objects || []).map(x => x.t))], ex: exampleUsed ? 1 : 0
    });
  }
  $("#btnPdf").addEventListener("click", () => {
    if (!S.placements.length) { nudge("Add some plants to the bed first. The guide is made from what's planted.", $("#btnPdf"), $("#btnSuggest")); return; }
    const busy = $("#busy"), bar = $("#busyBar"), txt = $("#busyText"); $("#busyTitle").textContent = "Making your PDF…"; busy.classList.remove("quiet"); busy.classList.add("on"); bar.style.width = "3%";
    txt.textContent = "Getting the photos…";
    const ids = [...new Set(S.placements.map(p => p.id))];
    needPdf().then(() => Promise.all(ids.map(loadFull).concat(window.PDFExport.prepare ? [window.PDFExport.prepare()] : []))).then(() => setTimeout(() => {
      try {
        const doc = buildPdf();
        bar.style.width = "100%"; txt.textContent = "Opening the preview…";
        const fname = safeFile(gardenName()) + " guide " + fileDate() + ".pdf";
        openPreview(doc, fname);
        countGuide();
        setTimeout(() => busy.classList.remove("on"), 300);
      } catch (err) { console.error(err); busy.classList.remove("on"); toast("Sorry, the PDF guide could not be made this time. Your plan is safe. Please try again; if it keeps happening, use Save plan and reload the page.", 8000); }
    }, 60)).catch(err => {
      // the PDF maker is only fetched when it is first needed, so a dropped connection shows up here
      console.warn(err); busy.classList.remove("on");
      toast(/Couldn't load/.test((err && err.message) || "") ? "The PDF maker couldn't be fetched: you seem to be offline. Your plan is safe. Try Create PDF guide again when you're connected." : "Sorry, the PDF guide could not be made this time. Your plan is safe. Please try again.", 9000);
    });
  });
  window.addEventListener("keydown", e => {
    if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (window.Plan.isDrawing()) return;
    const k = e.key.toLowerCase();
    if (Work.on) return;
    if ((e.ctrlKey || e.metaKey) && k === "z" && !e.shiftKey) { e.preventDefault(); undo(); return; }
    if ((e.ctrlKey || e.metaKey) && (k === "y" || (k === "z" && e.shiftKey))) { e.preventDefault(); redo(); return; }
    if (pathDraw && !/INPUT|SELECT|TEXTAREA/.test((e.target && e.target.tagName) || "")) { if (e.key === "Enter") { e.preventDefault(); finishPath(); return; } if (e.key === "Backspace") { e.preventDefault(); pathDraw.pts.pop(); renderPlan(); return; } }
    if ((e.key === "Delete" || e.key === "Backspace") && stage !== "bed" && stage !== "arrange") return;
    if ((e.key === "Delete" || e.key === "Backspace") && objSel >= 0 && S.objects[objSel]) { e.preventDefault(); S.objects.splice(objSel, 1); objSel = -1; refresh(); return; }
    if ((e.key === "Delete" || e.key === "Backspace") && selAll().length) { e.preventDefault(); const dl = selAll().filter(i => !S.placements[i].lock); if (!dl.length) { toast("Locked plants cannot be removed. Unlock first."); return; } dl.sort((a, b) => b - a).forEach(i => S.placements.splice(i, 1)); clearSel(); refresh(); }
    // Esc is handled once, a step at a time (menu, then card or list, then painting/placing, then the selection)
  });

  function init(fresh) {
    normalizeExtras(); objSel = -1; objArmed = null; pathDraw = null; paint = null; renderPaintBar(); openSteps.clear(); if (stage === "bed") openSteps.add("bed");
    bed = Geo.buildBed(S); attachExtras();
    // a saved garden: which plants fit follows the lights on its bed (older saves kept their own list)
    if (!fresh && sunActive()) { const have = sunInBed(); S.prefs.sun = ["full", "part", "shade"].filter(k => have.has(k)); }
    armed = null; selIdx = -1; hoverId = null;
    document.querySelectorAll("#bloomFilter button").forEach(x => x.classList.toggle("on", x.dataset.f === S.bloomFilter));
    refreshBloomSort(); $("#q").value = S.filter.q || ""; refreshHeight(); refreshSun(); refreshLibSort(); refreshLibGroup();
    renderName();
    fullRender();
  }


  // ---------- magnifier + big picture ----------
  (function () {
    const mag = document.createElement("button"); mag.className = "magbtn"; mag.type = "button"; mag.setAttribute("aria-label", "Enlarge photo");
    mag.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21M10.5 7.5v6M7.5 10.5h6"/></svg>';
    document.body.appendChild(mag);
    const lb = document.createElement("div"); lb.className = "lightbox";
    lb.innerHTML = '<figure><img alt=""><figcaption></figcaption><a class="btn primary lbmore" hidden>More info</a></figure><button class="lbx" type="button" aria-label="Close">×</button>';
    document.body.appendChild(lb);
    let cur = null, hideT = 0;
    const idOf = src => Object.keys(window.PHOTOS).find(k => window.PHOTOS[k] === src);
    // Any plant photo, anywhere on the page or in a pop-up window, enlarges on click — except a
    // "goes well with" companion tile (.comp), where the photo click plants it instead.
    const zoomable = el => el && el.tagName === "IMG" && !el.closest(".lightbox") && window.PHOTOS && idOf(el.src);
    function showMag(img) {
      clearTimeout(hideT); cur = img; const r = img.getBoundingClientRect();
      mag.style.left = (r.right - 24) + "px"; mag.style.top = (r.top + 4) + "px"; mag.classList.add("on");
    }
    function hideMag() { hideT = setTimeout(() => { mag.classList.remove("on"); cur = null; }, 120); }
    function open(img) {
      // remember a button or link beside the photo, so closing has somewhere to put the keyboard back
      const a = document.activeElement, row = img.closest(".pcard, .brow, .ocol, tr, .selcard, .sc-row, .modal");
      lbBack = (!a || a === document.body) && row ? row.querySelector("a[href], button:not([disabled])") : null;
      openId(idOf(img.src), img.src);
    }
    function openId(id, src) {
      const p = byId[id]; if (!p) return;
      const big = lb.querySelector("img"); big.src = src || window.PHOTOS[id]; big.dataset.id = id; lb.querySelector("figcaption").textContent = p.name + " · " + p.latin;
      // every plant has its own page (plant.html?id=<id>): a More info button
      const more = lb.querySelector(".lbmore"), hasPage = (window.PLANT_PAGES || []).includes(id);
      more.hidden = !hasPage; if (hasPage) { more.href = "plant.html?id=" + encodeURIComponent(id); more.setAttribute("aria-label", "More info about " + p.name); }
      big.alt = p.name;
      if (!lb.classList.contains("on")) lbRelease = window.Dialog.hold(lb, { label: "Photo of " + p.name, initial: hasPage ? ".lbmore" : ".lbx" });
      lb.classList.add("on");
      loadFull(id).then(u => { if (u && big.dataset.id === id && lb.classList.contains("on")) big.src = u; });   // sharpen to the full photo
    }
    let lbRelease = null, lbBack = null;
    function close() {
      lb.classList.remove("on"); if (lbRelease) { const r = lbRelease; lbRelease = null; r(); }
      const a = document.activeElement, b = lbBack; lbBack = null;
      if (b && document.contains(b) && (!a || a === document.body || lb.contains(a))) { try { b.focus({ preventScroll: true }); } catch (e) {} }
    }
    document.addEventListener("mouseover", e => { if (zoomable(e.target)) showMag(e.target); else if (e.target !== mag && !mag.contains(e.target)) { if (cur) hideMag(); } });
    mag.addEventListener("mouseenter", () => clearTimeout(hideT)); mag.addEventListener("mouseleave", hideMag);
    mag.addEventListener("click", e => { e.stopPropagation(); if (cur) open(cur); });
    let pressed = null; document.addEventListener("pointerdown", e => { pressed = e.target; }, true);
    document.addEventListener("click", e => { if (zoomable(e.target)) { const kb = e.detail === 0; if (!kb && pressed !== e.target) { e.stopPropagation(); e.preventDefault(); return; } e.stopPropagation(); e.preventDefault(); open(e.target); } }, true);
    // More info: remember where the planner was scrolled and which photo was open, so "Back to the planner" returns to the same spot
    const RET = "perennialBedPlanner.return";
    lb.querySelector(".lbmore").addEventListener("click", e => {
      e.stopPropagation();
      try { sessionStorage.setItem(RET, JSON.stringify({ x: window.scrollX, y: window.scrollY, id: lb.querySelector("img").dataset.id, t: Date.now() })); } catch (err) { /* private mode: just go */ }
    });
    const restore = () => {
      let r = null;
      try { r = JSON.parse(sessionStorage.getItem(RET) || "null"); sessionStorage.removeItem(RET); } catch (err) { r = null; }
      if (!r || Date.now() - r.t > 2 * 3600 * 1000) return;
      if ("scrollRestoration" in history) history.scrollRestoration = "manual";
      // after the planner has drawn itself, so the page is its full height again
      requestAnimationFrame(() => setTimeout(() => { window.scrollTo(r.x || 0, r.y || 0); if (r.id && window.PHOTOS[r.id]) openId(r.id); }, 60));
    };
    if (document.readyState === "complete") restore(); else window.addEventListener("load", restore);
    // coming back through the browser's Back (page kept in memory): the spot is already right; just forget the note
    window.addEventListener("pageshow", e => { if (e.persisted) { try { sessionStorage.removeItem(RET); } catch (err) { /* ignore */ } } });
    lb.addEventListener("click", close);
    document.addEventListener("keydown", e => { if (e.key === "Escape" && lb.classList.contains("on")) { close(); e.stopPropagation(); } }, true);
    window.addEventListener("scroll", () => { mag.classList.remove("on"); }, true);
  })();

  // ---------- guided tour: on a first visit and after Start over, light up one step at a time ----------
  // A dark veil covers the page with holes cut over the parts in use; only the holes can be clicked.
  const Tour = (function () {
    const NS = "http://www.w3.org/2000/svg";
    let on = false, idx = 0, raf = 0, veil, path, ring, coach;
    const tab = k => '#stages .stage[data-stage="' + k + '"]';
    const STEPS = [
      { stage: "plants", title: "Plants: pick what you love", holes: () => [[tab("plants")], ["#pickCard"], ["#plantsCol"]],
        text: "Click any photo to pick that plant. Click it again to let it go. You don't need to count: the planner works out how many will fit.<br><br><b>What kind of garden?</b> and <b>Plants to watch out for</b> " + (FLOAT() ? "on the left" : "above the photos") + " narrow the photos down, for example to Michigan natives, or without plants that are toxic to pets." },
      { stage: "bed", title: "Bed: shape, size and sun", holes: () => [[tab("bed")], ["#bedCol"], ["#planCard"]],
        text: "Pick the shape closest to your bed and drag the round dots on the plan to size it. Then say how much sun it gets, and add what's already there: a path, a birdbath, a tree. Plants only go where the light suits them." },
      { stage: "arrange", title: "Arrange: place your plants", holes: () => [[tab("arrange")], ["#planCard"], ["#libCard"]],
        text: "Press <b>Suggest a planting</b> and the planner fills the bed, starting with your picks. Each plant is drawn at its full grown size. Click a plant to see what it is, swap it or remove it. Drag it to move it. A gold tag shows up when something is worth a second look.<br><br>Under the bed plan, the <b>Garden Timeline</b> shows what blooms when, and <b>Height and spacing</b> shows how tall everything grows." },
      { stage: "finish", title: "Finish: print your guide", holes: () => [[tab("finish")], ["#finishCard"], ["#shopCard"]], last: true,
        text: "See what to buy. <b>Create PDF guide</b> makes a guide to print and take outside. <b>Save plan</b> keeps a copy as a file.<br><br>You can go to any stage at any time. Nothing is locked." }
    ];
    function build() {
      veil = document.createElementNS(NS, "svg"); veil.id = "tourVeil"; veil.setAttribute("aria-hidden", "true");
      path = document.createElementNS(NS, "path"); path.setAttribute("class", "tv-dim"); path.setAttribute("fill-rule", "evenodd");
      ring = document.createElementNS(NS, "path"); ring.setAttribute("class", "tv-ring");
      veil.append(path, ring);
      coach = document.createElement("div"); coach.id = "tourCoach"; coach.setAttribute("role", "dialog"); coach.setAttribute("aria-live", "polite");
      document.body.append(veil, coach);
    }
    // a hole is the box around one or more elements, trimmed to what's visible (the left column scrolls by itself)
    function rectOf(sels) {
      let L = Infinity, T = Infinity, R = -Infinity, B = -Infinity;
      sels.forEach(sel => { const el = document.querySelector(sel); if (!el || !el.offsetParent) return; const r = el.getBoundingClientRect(); L = Math.min(L, r.left); T = Math.min(T, r.top); R = Math.max(R, r.right); B = Math.max(B, r.bottom); });
      if (!isFinite(L)) return null;
      const el = document.querySelector(sels[0]), sc = el.closest(".left"), hdr = $(".top");
      let top = hdr ? hdr.getBoundingClientRect().bottom : 0, bot = innerHeight, lft = 0, rgt = innerWidth;
      if (sc && getComputedStyle(sc).overflowY !== "visible") { const c = sc.getBoundingClientRect(); top = Math.max(top, c.top); bot = Math.min(bot, c.bottom); lft = Math.max(lft, c.left); rgt = Math.min(rgt, c.right + 6); }
      const pad = 6; L -= pad; T -= pad; R += pad; B += pad;
      const r = { l: Math.max(L, lft - 2), t: Math.max(T, top - 2), r: Math.min(R, rgt + 2), b: Math.min(B, bot + 2) };
      return r.r - r.l > 8 && r.b - r.t > 8 ? r : null;
    }
    const rr = (r, k) => `M${r.l + k} ${r.t}H${r.r - k}Q${r.r} ${r.t} ${r.r} ${r.t + k}V${r.b - k}Q${r.r} ${r.b} ${r.r - k} ${r.b}H${r.l + k}Q${r.l} ${r.b} ${r.l} ${r.b - k}V${r.t + k}Q${r.l} ${r.t} ${r.l + k} ${r.t}Z`;
    function frame() {
      if (!on) return;
      const st = STEPS[idx], W = innerWidth, H = innerHeight;
      const rects = st.holes().map(rectOf);
      const holes = rects.filter(Boolean).map(r => rr(r, Math.min(3, (r.r - r.l) / 2, (r.b - r.t) / 2)));
      veil.setAttribute("viewBox", `0 0 ${W} ${H}`); veil.setAttribute("width", W); veil.setAttribute("height", H);
      path.setAttribute("d", `M0 0H${W}V${H}H0Z` + holes.join(""));
      ring.setAttribute("d", holes.join(""));
      place(rects[st.primary || 0] || rects.find(Boolean), rects.filter(Boolean), st);
      raf = requestAnimationFrame(frame);
    }
    // the coach card sits beside the main hole, on whichever side has room and doesn't cover another hole
    function place(r, all, st) {
      if (innerWidth < 640) { coach.style.left = "10px"; coach.style.top = Math.round(innerHeight - coach.offsetHeight - 10) + "px"; return; }   // phone: along the bottom
      const cw = coach.offsetWidth, ch = coach.offsetHeight, W = innerWidth, H = innerHeight, g = 14, top0 = Math.max(8, ($(".top") ? $(".top").getBoundingClientRect().bottom : 0) + 8);   // (never above the top of the window, even when the header has scrolled away)
      const clampY = y => Math.max(top0, Math.min(H - ch - 10, y)), clampX = x => Math.max(10, Math.min(W - cw - 10, x));
      let pos = null;
      if (r) {
        const cands = [[r.r + g, clampY(r.t)], [clampX(r.l), r.b + g], [clampX(r.l), r.t - ch - g], [r.l - cw - g, clampY(r.t)]];
        const hits = (x, y) => all.some(h => x < h.r && x + cw > h.l && y < h.b && y + ch > h.t);
        pos = cands.find(([x, y]) => x >= 10 && y >= top0 - 1 && x + cw <= W - 10 && y + ch <= H - 10 && !hits(x, y));
      }
      if (!pos) pos = [W - cw - 18, H - ch - 18];   // no room beside it: bottom right corner
      coach.style.left = Math.round(pos[0]) + "px"; coach.style.top = Math.round(pos[1]) + "px";
    }
    let home = "arrange";
    function show() {
      const st = STEPS[idx];
      if (stage !== st.stage) goStage(st.stage, { replace: true });
      coach.innerHTML = `<div class="tc-kick">Guided tour<span class="tc-dots">${STEPS.map((_, i) => `<i class="${i === idx ? "on" : i < idx ? "done" : ""}"></i>`).join("")}</span></div><h3>${st.title}</h3><p>${tapWords(st.text)}</p><div class="tc-acts"></div>${st.last ? "" : '<button type="button" class="tc-skip">Close the tour</button>'}`;
      const acts = coach.querySelector(".tc-acts");
      const b = (t, cls, fn) => { const x = document.createElement("button"); x.type = "button"; x.className = "btn " + cls; x.textContent = t; x.onclick = fn; acts.appendChild(x); return x; };
      if (idx > 0) b("Back", "small tc-back", () => go(idx - 1));
      if (st.last) {
        if (!S.placements.length && !S.objects.length) b("See an example garden", "small", () => loadExample());
        b("Done", "primary small tc-next", () => end(true));
      } else b("Next", "primary small tc-next", () => go(idx + 1));
      const sk = coach.querySelector(".tc-skip"); if (sk) sk.onclick = () => end(false);
      const nx = coach.querySelector(".tc-next"); if (nx) nx.focus({ preventScroll: true });
    }
    function go(n) { idx = Math.max(0, Math.min(STEPS.length - 1, n)); show(); }
    function start() {
      if (!veil) build();
      home = S.placements.length || S.objects.length ? stage : "plants";
      scrollTo({ top: 0 }); const lc = $(".left"); if (lc) lc.scrollTop = 0;
      on = true; idx = 0; document.body.classList.add("touring"); veil.style.display = coach.style.display = "";
      show(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    }
    function end(done) {
      if (!on) return;
      on = false; cancelAnimationFrame(raf); document.body.classList.remove("touring");
      veil.style.display = coach.style.display = "none";
      if (done === "quiet") return;
      window.Stats && Stats.use(done ? "tour-done" : "tour-skip");
      goStage(home, { replace: true }); syncEmptyBed();
      const t = document.querySelector("#stages .stage.on"); if (t) t.focus({ preventScroll: true });
      toast(done ? "That's the tour. Guided tour at the top plays it again." : "Tour closed. Guided tour at the top starts it again.", 4000);
    }
    // Esc closes the tour once nothing else is open
    document.addEventListener("keydown", e => {
      if (!on || window.Lesson.on || e.key !== "Escape") return;
      if (document.getElementById("modalOverlay") || document.getElementById("prefAsk") || document.getElementById("plantMenu") || !$("#addCard").hidden || paint || window.Plan.isDrawing() || document.querySelector(".lightbox.on")) return;
      end(false);
    });
    return { start, end, get on() { return on; } };
  })();
  $("#btnTour").addEventListener("click", () => Tour.start());
  // ---------- narrow screens: the Plants list comes after the bed plan in the page itself, not only on screen ----------
  // (so the Tab key and screen readers meet things in the order they are seen; on a computer it stays in the left column)
  (function () {
    const lib = $("#libCard"), left = $(".left"), plan = $("#planCard"); if (!lib || !left || !plan || !window.matchMedia) return;
    const mq = matchMedia("(max-width: 899px)");
    function place() {
      const want = mq.matches ? plan.parentElement : left; if (lib.parentElement === want) return;
      const a = document.activeElement, had = !!a && lib.contains(a), box = $("#lib"), st = box ? box.scrollTop : 0;
      if (mq.matches) plan.after(lib); else left.appendChild(lib);
      if (box) box.scrollTop = st; if (had) { try { a.focus({ preventScroll: true }); } catch (e) {} }
    }
    place(); if (mq.addEventListener) mq.addEventListener("change", place); else if (mq.addListener) mq.addListener(place);
  })();
  // ---------- phones: the top bar's buttons fold into one Menu button ----------
  (function () {
    const btn = $("#btnMenu"), top = $(".top"); if (!btn || !top) return;
    const set = on => { top.classList.toggle("menu-open", on); btn.setAttribute("aria-expanded", on ? "true" : "false"); };
    btn.addEventListener("click", e => { e.stopPropagation(); set(!top.classList.contains("menu-open")); });
    document.addEventListener("click", e => { if (!top.classList.contains("menu-open")) return; if (e.target.closest("#topActions") && e.target.closest(".filebtn")) return; set(false); });
    $("#fileOpen").addEventListener("change", () => set(false));
    document.addEventListener("keydown", e => { if (e.key === "Escape" && top.classList.contains("menu-open")) { set(false); btn.focus(); } });
  })();
  // ---------- narrow screens: when the bed plan has scrolled off the top, one button brings it back ----------
  (function () {
    const pill = document.createElement("button"); pill.type = "button"; pill.id = "planPill"; pill.hidden = true;
    document.body.appendChild(pill);
    let shownN = -1, t = 0;
    function upd() {
      const w = $("#planWrap"); if (!w) return;
      const busy = Tour.on || window.Lesson.on || document.getElementById("welcome") || document.getElementById("modalOverlay") || !$("#pvw").hidden;
      const show = !FLOAT() && !busy && !!w.offsetParent && w.getBoundingClientRect().bottom < 60;
      const n = S.placements.filter(p => !p.c).length;
      if (show && (pill.hidden || n !== shownN)) { shownN = n; pill.innerHTML = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 13V3M3.5 7.5 8 3l4.5 4.5"/></svg><b>See the bed plan</b>' + (n ? "<span>" + n + (n === 1 ? " plant" : " plants") + "</span>" : ""); }
      pill.hidden = !show;
    }
    const later = () => { clearTimeout(t); t = setTimeout(upd, 60); };
    addEventListener("scroll", later, { passive: true }); addEventListener("resize", later);
    new MutationObserver(later).observe($("#stats"), { childList: true, subtree: true, characterData: true });
    pill.addEventListener("click", () => { const pc = $("#planCard"); pc.scrollIntoView({ behavior: SMOOTH(), block: "start" }); });
    pill.addEventListener("animationend", () => pill.classList.remove("bump"));
  })();
  if (TOUCH) {
    const p = document.querySelector("#emptyBed p"); if (p) p.textContent = "Tap any plant in the Plants list to add it, or let the planner fill the bed for you.";
    // the lines under the card titles: "tap" for "click", and nothing about Ctrl-click (there is no Ctrl key)
    document.querySelectorAll("#bloomCard .lede, #orderCard .lede").forEach(el => { el.textContent = tapWords(el.textContent.replace(/; Ctrl-click to highlight several/g, "")); });
  }
  const saved = load();
  // a plant whose folder has been deleted is taken out of the saved garden; the rest of the garden stays
  const gone = saved && Array.isArray(saved.placements) ? [...new Set(saved.placements.filter(p => !byId[p.id]).map(p => p.id))] : [];
  if (saved && gone.length) saved.placements = saved.placements.filter(p => byId[p.id]);
  if (saved && saved.placements && saved.shape) { S = Object.assign(freshState(), saved); S.prefs = Object.assign(freshState().prefs, saved.prefs || {}); S.waiting = cleanWaiting(S.waiting); migratePrefs(saved.prefs); init(false); if (gone.length) { save(); toast(gone.length === 1 ? "One plant in your garden is no longer on the site, so it was taken out." : gone.length + " plants in your garden are no longer on the site, so they were taken out.", 5000); } }
  else { S = freshState(); init(true); }
  const firstVisit = !(saved && saved.placements && saved.shape);
  // remembers that the welcome card is open until one of its choices is picked
  function welcomeOpen(v) { try { if (v === undefined) return localStorage.getItem("pbp.welcomeOpen") === "1"; if (v) localStorage.setItem("pbp.welcomeOpen", "1"); else localStorage.removeItem("pbp.welcomeOpen"); } catch (e) { return false; } }
  // ---------- My picks ----------
  // Plants you like, kept with the garden (S.picks: plant ids, in the order picked). Suggest a planting uses them first.
  function togglePick(id, on) {
    if (!byId[id]) return;
    S.picks = (S.picks || []).filter(x => byId[x]); const i = S.picks.indexOf(id), want = on === undefined ? i < 0 : on;
    if (want && i < 0) S.picks.push(id); else if (!want && i >= 0) S.picks.splice(i, 1); else return;
    const a0 = document.activeElement, inList = a0 && a0.classList && a0.classList.contains("pc-heart") && a0.closest(".pcard");
    renderLibrary(); syncSuggestBtn(); syncEmptyBed(); renderStages(); save();
    if (inList) { const b = document.querySelector('#lib .pcard[data-id="' + id + '"] .pc-heart') || $("#pickOpen"); if (b) b.focus({ preventScroll: true }); }
    if (pickerEl) pickerSync(id);
  }
  // The photo picker: every plant as a small print, a heart on each, four simple filters, and a tray of what is picked.
  let pickerEl = null, pickerOpts = null;
  const pf = { sun: "", color: "", season: "", height: "", q: "" };
  const PK_SEASON = { spring: [3, 4, 5], summer: [6, 7, 8], fall: [9, 10, 11] };
  const kindOk = p => { const pr = S.prefs, keep = pr.sun; pr.sun = ["full", "part", "shade"]; const r = matchesPrefs(p); pr.sun = keep; return r; };   // the garden choices, but any light
  const pickerList = () => PL.filter(p => {
    if (!kindOk(p) && !isPick(p.id)) return false;
    if (pf.sun && !p.sun.includes(pf.sun)) return false;
    if (pf.color && !(p.colors || []).includes(pf.color)) return false;
    if (pf.season && !(p.bloom && PK_SEASON[pf.season].some(m => Math.min(p.bloom[1], m + 1) - Math.max(p.bloom[0], m) >= 0.35))) return false;
    const h = Geo.hMean(p);
    if (pf.height === "low" && !(p.hHi < 12)) return false;
    if (pf.height === "mid" && !(h >= 12 && h <= 30)) return false;
    if (pf.height === "tall" && !(p.hHi >= 30)) return false;
    if (pf.q) { const q = pf.q.toLowerCase(); if (!(p.name + " " + p.latin + " " + p.color + " " + (p.colors || []).join(" ")).toLowerCase().includes(q)) return false; }
    return true;
  }).sort((x, y) => x.name.localeCompare(y.name));
  function pickerGrid() {
    const g = pickerEl.querySelector(".pk-grid"), list = pickerList(), any = pf.sun || pf.color || pf.season || pf.height || pf.q;
    pickerEl.querySelector(".pk-n").textContent = list.length + (list.length === 1 ? " plant" : " plants");
    pickerEl.querySelector(".pk-clear").hidden = !any;
    g.innerHTML = list.length ? list.map(p => '<button type="button" class="pk-card' + (isPick(p.id) ? " on" : "") + '" data-id="' + p.id + '" aria-pressed="' + (isPick(p.id) ? "true" : "false") + '"><span class="pk-ph"><img src="' + imgSrc(p.id) + '" alt="" loading="lazy" decoding="async" width="160" height="120"><span class="heart pk-heart">' + HEART + '</span></span><b>' + esc(p.name) + '</b><small>' + esc(tallWords(p)) + ' · ' + esc(bloomWords(p)) + '</small><small class="pk-sun">' + esc(likesWords(p)) + '</small></button>').join("")
      : '<p class="pk-none">No plants match all of those. Take one filter off to see more.</p>';
  }
  function pickerFilters() {
    const set = (k, v) => { pf[k] = pf[k] === v ? "" : v; pickerFilters(); pickerGrid(); };
    const grp = (k, opts) => { const box = pickerEl.querySelector('.pk-opts[data-k="' + k + '"]'); box.innerHTML = ""; opts.forEach(([v, t, hex]) => { const b = document.createElement("button"); b.type = "button"; b.className = (hex ? "pk-dot" : "pk-opt") + (pf[k] === v ? " on" : ""); b.setAttribute("aria-pressed", pf[k] === v ? "true" : "false"); if (hex) { b.style.background = hex; b.setAttribute("aria-label", t); b.title = t; } else b.textContent = t; b.onclick = () => { set(k, v); const again = pickerEl.querySelectorAll('.pk-opts[data-k="' + k + '"] button')[opts.findIndex(o => o[0] === v)]; if (again) again.focus({ preventScroll: true }); }; box.appendChild(b); }); };
    grp("sun", [["full", "Full sun"], ["part", "Part shade"], ["shade", "Shade"]]);
    grp("color", COLORS.map(c => [c[0], c[1].replace(/:.*/, ""), c[2]]));
    grp("season", [["spring", "Spring"], ["summer", "Summer"], ["fall", "Fall"]]);
    grp("height", [["low", "Short"], ["mid", "Medium"], ["tall", "Tall"]]);
  }
  function pickerTray() {
    const ids = (S.picks || []).filter(id => byId[id]), box = pickerEl.querySelector(".pk-thumbs"), max = innerWidth < 600 ? 4 : 9;
    box.innerHTML = ids.slice(-max).map(id => '<button type="button" class="pk-thumb" data-id="' + id + '" title="Take ' + esc(byId[id].name) + ' out of My picks" aria-label="Take ' + esc(byId[id].name) + ' out of My picks"><img src="' + imgSrc(id) + '" alt="" width="44" height="44"></button>').join("") + (ids.length > max ? '<span class="pk-moren">+' + (ids.length - max) + '</span>' : "");
    pickerEl.querySelector(".pk-count").innerHTML = ids.length ? "<b>" + ids.length + "</b> picked" : "Nothing picked yet";
  }
  function pickerSync(id) {
    const c = pickerEl.querySelector('.pk-card[data-id="' + id + '"]'); if (c) { c.classList.toggle("on", isPick(id)); c.setAttribute("aria-pressed", isPick(id) ? "true" : "false"); }
    pickerTray();
  }
  // The photos are the Plants stage: they sit in the page (#pickCard), with the count and "Next: my bed" along the bottom.
  function mountPicker() {
    const ov = $("#pickCard"); if (!ov || pickerEl) return; pickerEl = ov;
    ov.innerHTML = '<header class="pk-head"><h2 id="pkTitle">Plants I love</h2><p class="lede">' + (TOUCH ? "Tap" : "Click") + ' any plant you like. You don\'t need a bed yet, and you don\'t need to count: the planner works out how many of each will fit, and fills in the rest.</p></header>' +
      '<div class="pk-filters"><div class="pk-f"><span class="nx-label">Sun</span><div class="pk-opts" data-k="sun"></div></div><div class="pk-f"><span class="nx-label">Color</span><div class="pk-opts" data-k="color"></div></div><div class="pk-f"><span class="nx-label">Blooms in</span><div class="pk-opts" data-k="season"></div></div><div class="pk-f"><span class="nx-label">Height</span><div class="pk-opts" data-k="height"></div></div>' +
      '<div class="pk-f pk-find"><label class="nx-label" for="pkQ">Find</label><input type="search" id="pkQ" placeholder="Name or color" autocomplete="off"></div><div class="pk-f pk-meta"><span class="pk-n" role="status"></span><button type="button" class="whybtn pk-clear" hidden>Show all</button></div></div>' +
      '<div class="pk-grid"></div>' +
      '<footer class="pk-tray"><div class="pk-thumbs"></div><span class="pk-count" role="status"></span><button type="button" class="btn primary" id="pkDone">Next: my bed</button></footer>';
    ov.querySelector("#pkDone").onclick = () => { const n = (S.picks || []).length; if (n) S.filter.tab = "picks"; save(); goStage("bed", { focus: true }); toast(n ? n + " pick" + (n === 1 ? "" : "s") + " saved. Now tell the planner about your bed." : "No picks yet. That's fine: the planner can choose plants for you. Now tell it about your bed.", 5000); };
    ov.querySelector(".pk-clear").onclick = () => { pf.sun = pf.color = pf.season = pf.height = pf.q = ""; ov.querySelector("#pkQ").value = ""; pickerFilters(); pickerGrid(); ov.querySelector("#pkQ").focus({ preventScroll: true }); };
    let qT; ov.querySelector("#pkQ").value = pf.q; ov.querySelector("#pkQ").addEventListener("input", e => { clearTimeout(qT); qT = setTimeout(() => { pf.q = e.target.value.trim(); pickerGrid(); }, 150); });
    ov.querySelector(".pk-grid").addEventListener("click", e => { const c = e.target.closest(".pk-card"); if (c) togglePick(c.dataset.id); });
    ov.querySelector(".pk-thumbs").addEventListener("click", e => { const c = e.target.closest(".pk-thumb"); if (c) { togglePick(c.dataset.id, false); const nx = ov.querySelector(".pk-thumb") || ov.querySelector("#pkDone"); nx.focus({ preventScroll: true }); } });
    pickerRefresh();
  }
  function pickerRefresh() { if (!pickerEl) return; pickerFilters(); pickerGrid(); pickerTray(); }
  function openPicker() { goStage("plants", { focus: true }); }
  // First visit, and after Start over: the start screen. Two ways in (plants first, or the bed first), an example, the tour.
  function welcome() {
    const pics = ["coneflower", "bluebells", "astilbe", "rudbeckia", "columbine"].filter(id => byId[id]);
    const ov = document.createElement("div"); ov.id = "welcome"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-labelledby", "wcTitle");
    const love = pics.slice(0, 3).map((id, i) => '<img class="wc-print wc-print' + i + '" src="data/plants/' + id + '/preview.jpg" alt="" width="96" height="72">').join("");
    const bedPic = '<svg viewBox="0 0 120 72" aria-hidden="true"><rect x="1" y="1" width="118" height="70" fill="' + Theme.white + '" stroke="' + Theme.ink + '" stroke-width="1"/><g stroke="' + Theme.ink + '" stroke-opacity=".14" stroke-width="1">' + [16, 31, 46, 61, 76, 91, 106].map(x => '<path d="M' + x + ' 1v70"/>').join("") + [16, 31, 46, 61].map(y => '<path d="M1 ' + y + 'h118"/>').join("") + '</g><path d="M16 56V28c0-8 8-12 22-12h44c14 0 22 4 22 12v28z" fill="' + Theme.soil + '" stroke="' + Theme.bark + '" stroke-width="2"/><path d="M16 56h88" stroke="' + Theme.leaf + '" stroke-width="3"/><path d="M16 64h88M16 61v6M104 61v6" stroke="' + Theme.ink + '" stroke-width="1.2" fill="none"/><circle cx="104" cy="16" r="5" fill="' + Theme.white + '" stroke="' + Theme.forest + '" stroke-width="2.5"/></svg>';
    ov.innerHTML = '<div class="wc-card wc-start"><div class="wc-body">' +
      '<p class="nx-label wc-over">Southern Michigan · zone 6B</p><h2 id="wcTitle">Plan a perennial bed</h2>' +
      '<p class="wc-lede">See your plants set out at their full grown size, then print a guide to take outside. Where would you like to begin?</p>' +
      '<div class="wc-choices">' +
      '<button type="button" class="wc-choice" id="wcLove"><span class="wc-art wc-prints">' + love + '</span><b>Start with plants I love</b><span class="wc-sub">Look through the photos and pick your favorites. The planner builds a bed around them.</span></button>' +
      '<button type="button" class="wc-choice" id="wcBed"><span class="wc-art">' + bedPic + '</span><b>Start with my bed</b><span class="wc-sub">Set its shape, size and sun. The planner suggests plants that fit.</span></button>' +
      '</div>' +
      '<div class="wc-btns"><button type="button" class="btn" id="wcEx">See an example</button></div>' +
      '<p class="wc-more"><button type="button" class="wc-skip" id="wcTour">Take the guided tour</button><button type="button" class="wc-skip" id="wcOpen">Open a saved plan</button><button type="button" class="wc-skip" id="wcOwn">Just look around</button></p>' +
      (window.FitNote && FitNote.line() ? '<p class="wc-fit">' + FitNote.line() + '</p>' : "") +
      '<p class="wc-foot">' + PLANTS.length + ' Michigan natives and garden favorites. Free, no account, and nothing about you is collected. <a href="help.html#feedback">Send feedback</a> · <a href="help.html#privacy">Privacy</a></p>' +
      '</div></div>';
    document.body.appendChild(ov); document.body.classList.add("welcoming"); welcomeOpen(true);
    renderSteps();
    const release = window.Dialog.hold(ov.querySelector(".wc-card"), { labelledby: "wcTitle", initial: "#wcLove" });
    ov.removeAttribute("role"); ov.removeAttribute("aria-modal"); ov.removeAttribute("aria-labelledby");   // the card itself is the dialog
    const close = then => { welcomeOpen(false); ov.remove(); document.body.classList.remove("welcoming"); removeEventListener("keydown", onKey, true); release(); if (then) then(); else { const a = document.activeElement, t = document.querySelector("#stages .stage.on"); if (t && (!a || a === document.body)) t.focus({ preventScroll: true }); } };
    const onKey = e => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
    addEventListener("keydown", onKey, true);
    ov.querySelector("#wcTour").onclick = () => close(() => Tour.start());
    ov.querySelector("#wcEx").onclick = () => close(loadExample);
    ov.querySelector("#wcOwn").onclick = () => close();
    ov.querySelector("#wcOpen").onclick = () => $("#fileOpen").click();   // the start screen stays until a plan really opens (the file window can be cancelled)
    ov.querySelector("#wcBed").onclick = () => close(() => goStage("bed", { focus: true }));
    ov.querySelector("#wcLove").onclick = () => close(() => goStage("plants", { focus: true }));
    ov.addEventListener("click", e => { if (e.target === ov) close(); });
  }
  // Where a visit starts. A first visit: the start screen, with the Plants stage behind it. Someone with a garden: Arrange,
  // or the stage they were on if they only stepped away (a plant's page, the Help page, a reload).
  mountPicker();
  { let s = "plants";
    if (!firstVisit) { const h = location.hash.slice(1); let last = ""; try { last = sessionStorage.getItem("pbp.stage") || ""; } catch (e) { /* private mode */ } s = STAGES.includes(h) ? h : STAGES.includes(last) ? last : "arrange"; }
    goStage(s, { replace: true });
    if (firstVisit || welcomeOpen()) welcome(); }   // (the card was still open when the page was left for a Help link: show it again)
  window.__app = { get S() { return S; }, get bed() { return bed; }, get workLog() { return Work.log; }, get stage() { return stage; }, goStage };
  document.body.classList.remove("loading");   // the planner has drawn itself: show it (until now the page held its place, so nothing jumps)
  try { localStorage.setItem("pbp.probe", "1"); localStorage.removeItem("pbp.probe"); } catch (e) { storageBlocked(); }
})();
