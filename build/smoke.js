#!/usr/bin/env node
// A quick end-to-end test to run before every push:  node build/smoke.js
// It opens the site in a real (hidden) browser two ways and stops at the first thing that's broken:
//   A. from the plant folders, the way http://localhost:8321 works
//   B. from the published copy (build/site.js), the way the live site works
// Needs Playwright (npm install playwright). It only reads; nothing in the site is changed.
"use strict";
const http = require("http"), fs = require("fs"), path = require("path"), os = require("os"), { spawn, execFileSync } = require("child_process");
// PBP_BROWSER=firefox or webkit runs the same test in that browser (npx playwright install firefox webkit); Chrome without it.
let chromium; try { chromium = require("playwright")[process.env.PBP_BROWSER || "chromium"]; if (!chromium) throw 0; } catch (e) { console.error("Playwright isn't installed here (npm install playwright)."); process.exit(2); }
// PBP_SITE=<folder> points at a different copy of the site (for testing a copy); without it, the site folder as always.
const SITE = process.env.PBP_SITE ? path.resolve(process.env.PBP_SITE) : path.join(__dirname, "..", "site"), BUILD = __dirname, PORT_A = 8611, PORT_B = 8612;
const LOCAL = u => !new RegExp("^http://(localhost|127[.]0[.]0[.]1)[:/]").test(u.toString());
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml" };
const folders = fs.readdirSync(path.join(SITE, "data", "plants")).filter(d => fs.existsSync(path.join(SITE, "data", "plants", d, "plant.json")));
let failed = 0;
const ok = (cond, what) => { console.log((cond ? "  ok    " : "  FAIL  ") + what); if (!cond) failed++; };

(async () => {
  const srvA = spawn(process.execPath, [path.join(BUILD, "serve.js"), "--no-open"], { env: Object.assign({}, process.env, { PORT: String(PORT_A), PBP_SITE: SITE }), stdio: "ignore" });
  const dirB = fs.mkdtempSync(path.join(os.tmpdir(), "pbp-site-"));
  execFileSync(process.execPath, [path.join(BUILD, "site.js"), dirB], { stdio: "ignore", env: Object.assign({}, process.env, { PBP_SITE: SITE }) });
  const srvB = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p.endsWith("/")) p += "index.html";
    const f = path.join(dirB, path.normalize(p));
    if (!f.startsWith(dirB) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(res);
  }).listen(PORT_B, "127.0.0.1");
  await new Promise(r => setTimeout(r, 1200));
  const browser = await chromium.launch();
  try {
    for (const [label, port] of [["A. from the plant folders", PORT_A], ["B. the published copy", PORT_B]]) {
      console.log(label);
      const base = "http://localhost:" + port + "/", page = await browser.newPage({ viewport: { width: 1400, height: 950 } });
      const errs = [], urls = [];
      page.on("pageerror", e => errs.push(e.message)); page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::ERR_FAILED/.test(m.text())) errs.push(m.text()); });
      page.on("request", r => urls.push(r.url())); await page.route(LOCAL, r => r.abort());
      await page.goto(base);
      await page.waitForFunction(() => window.Plan && window.PLANTS && window.PLANTS.length, null, { timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(500);
      const n = await page.evaluate(() => (window.PLANTS || []).length);
      ok(n === folders.length, "planner shows every plant folder (" + n + " of " + folders.length + ")");
      ok(await page.evaluate(() => document.querySelectorAll("#pickCard .pk-card").length > 50 && document.querySelectorAll(".lc-dot").length === 8), "plant photos and color dots are drawn");
      ok(await page.evaluate(() => [...document.querySelectorAll("#stages .stage .sg-name")].map(x => x.textContent).join() === "Plants,Bed,Arrange,Finish" && !document.querySelector(".stepgrid") && window.__app.stage === "plants"), "four stages across the top: Plants, Bed, Arrange, Finish; a first visit is on Plants");
      ok(!urls.some(u => /jspdf|fonts\.js|\/pdf\.js/.test(u)), "the PDF maker isn't fetched until it's needed");
      if (port === PORT_B) {
        ok(urls.some(u => u.includes("plants.all.json")) && !urls.some(u => u.endsWith("/plant.json")), "plants come from the one published file");
        const vs = new Set(urls.filter(u => /\.(js|css)\?v=/.test(u)).map(u => u.split("?v=")[1]));
        ok(vs.size === 1, "every script and stylesheet carries the same version stamp");
      }
      ok(await page.evaluate(() => !!document.querySelector("#welcome #wcLove") && !!document.querySelector("#welcome #wcBed") && !!document.querySelector("#welcome #wcEx") && !!document.querySelector("#welcome #wcTour")), "a first visit opens the start screen: plants I love, my bed, an example, the tour");
      // the photo picker: pick two, they are kept, and the Plants list has its three tabs
      await page.click("#wcLove"); await page.waitForTimeout(500);
      ok(await page.evaluate(() => !document.querySelector("#welcome") && window.__app.stage === "plants" && !!document.querySelector("#pickCard").offsetParent), "Start with plants I love lands on the Plants stage");
      await page.click("#pickCard .pk-card >> nth=0"); await page.click("#pickCard .pk-card >> nth=3"); await page.waitForTimeout(300);
      ok(await page.evaluate(() => /2 kinds picked/.test(document.querySelector("#sgPlants").textContent)), "the Plants stage says \"2 kinds picked\"");
      await page.click("#pkDone"); await page.waitForTimeout(500);
      ok(await page.evaluate(() => window.__app.stage === "bed" && !!document.querySelector("#bedPanel.open") && !!document.querySelector("#planCard").offsetParent), "Next: my bed lands on Bed, with the bed plan in view");
      await page.click("#bedPanel .stepdone"); await page.waitForTimeout(300); await page.click("#pSunBase button >> nth=0"); await page.click("#sunCard .stepdone"); await page.waitForTimeout(300); await page.click("#objCard .stepdone"); await page.waitForTimeout(500);
      ok(await page.evaluate(() => /full sun/.test(document.querySelector("#sgBed").textContent)), "the Bed stage shows the size and the light");
      ok(await page.evaluate(() => window.__app.stage === "arrange" && window.__app.S.picks.length === 2 && document.querySelectorAll("#libTabs .libtab").length === 3 && document.querySelectorAll("#lib .pcard .pc-heart.on").length === 2), "the Next buttons end at Arrange; two picks are kept and show under My picks");
      await page.click("#toFinish"); await page.waitForTimeout(500);
      ok(await page.evaluate(() => window.__app.stage === "finish" && ["finishCard", "shopCard"].every(id => document.getElementById(id).offsetParent) && !document.getElementById("bloomCard").offsetParent), "Next: finish shows the shopping list, PDF and Save");
      await page.goBack(); await page.waitForTimeout(400);
      ok(await page.evaluate(() => window.__app.stage === "arrange"), "the browser's Back button goes back a stage");
      await page.evaluate(() => localStorage.clear()); await page.goto(base); await page.waitForFunction(() => window.__app && window.__app.S && !document.body.classList.contains("loading"), null, { timeout: 20000 }); await page.waitForTimeout(400);
      await page.click("#wcEx"); await page.waitForTimeout(1500);
      ok(await page.evaluate(() => !document.querySelector("#welcome") && window.__app.S.name === "Birdbath Border" && window.__app.S.placements.length === 76 && window.__app.stage === "arrange" && /plants placed/.test(document.querySelector("#sgArrange").textContent)), "the start screen's example button loads the example garden, on Arrange");
      ok(await page.evaluate(() => document.querySelectorAll("#lib .pcard.on, #lib .pcard").length > 0 && JSON.parse(localStorage.getItem("shadeGardenPlanner.v1") || "{}").placements.length > 10), "the example garden loads");
      // a click on a plant: its card, with the buttons in view
      { const q = await page.evaluate(() => { const r = document.querySelector("#plan .pl").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }); await page.mouse.click(q.x, q.y); await page.waitForTimeout(500);
        ok(await page.evaluate(() => { const c = document.querySelector("#selCard"); return c && !c.hidden && /Remove/.test(c.textContent) && /Swap/.test(c.textContent) && /More info/.test(c.textContent) && /Height/i.test(c.textContent); }), "a click on a plant shows its card: Remove, Swap, More info");
        await page.keyboard.press("Escape"); await page.waitForTimeout(300); }
      // the three lessons: each opens, plays through every step and closes, leaving the garden as it was
      const lesson = async (name, open, steps) => {
        const before = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("shadeGardenPlanner.v1")); return JSON.stringify([s.objects, s.sun, s.freePoly || null, s.placements.length]); });
        await open(); await page.waitForTimeout(700);
        let seen = 0, good = await page.evaluate(() => !!(window.Lesson.on && document.querySelector("#lesson h3").textContent));
        while (good && seen < 12 && await page.evaluate(() => window.Lesson.on)) { seen++; await page.waitForTimeout(350); await page.click("#lesson .sl-next"); }
        await page.waitForTimeout(400);
        const after = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("shadeGardenPlanner.v1")); return JSON.stringify([s.objects, s.sun, s.freePoly || null, s.placements.length]); });
        ok(good && seen === steps && before === after, "the " + name + " lesson plays (" + seen + " of " + steps + " steps) and leaves the garden alone");
      };
      await page.click('.stage[data-stage="bed"]'); await page.waitForTimeout(400);
      await lesson("add objects", async () => { await page.click('#bedTabs [data-step="objects"]'); await page.waitForTimeout(400); await page.click("#btnObjHow"); }, 5);
      await page.keyboard.press("Escape"); await page.waitForTimeout(200);
      await lesson("sun painting", async () => { await page.click('#bedTabs [data-step="sun"]'); await page.waitForTimeout(400); await page.click("#btnSunHow"); }, 4);
      await page.evaluate(() => { const f = [...document.querySelectorAll("#paintBar button")].find(x => /Finish painting/.test(x.textContent)); f && f.click(); }); await page.waitForTimeout(400);
      await lesson("draw a bed", async () => { await page.click('#bedTabs [data-step="bed"]'); await page.waitForTimeout(400); await page.evaluate(() => { const b = [...document.querySelectorAll("#bedPanel button")].find(x => /draw/i.test(x.textContent)); b && b.click(); }); await page.waitForTimeout(900); if (!await page.evaluate(() => window.Lesson.on)) await page.evaluate(() => { const h = document.querySelector(".dhow"); h && h.click(); }); }, 9);
      await page.keyboard.press("Escape"); await page.waitForTimeout(300);
      await page.evaluate(() => { const c = [...document.querySelectorAll(".drawbar button")].find(x => x.textContent === "Cancel"); c && c.click(); }); await page.waitForTimeout(400);
      await page.click('.stage[data-stage="finish"]'); await page.waitForTimeout(400);
      await page.click("#finPdf");
      const made = await page.waitForSelector("#pvw:not([hidden])", { timeout: 60000 }).then(() => true, () => false);
      ok(made, "the PDF guide is made");
      await page.keyboard.press("Escape");
      // the stages work from the keyboard alone
      await page.waitForTimeout(400); await page.evaluate(() => { const b = document.querySelector("#pvBack"); if (b && b.offsetParent) b.click(); }); await page.waitForTimeout(300);
      await page.focus('.stage[data-stage="bed"]'); await page.keyboard.press("Enter"); await page.waitForTimeout(300);
      const kBed = await page.evaluate(() => window.__app.stage);
      await page.focus('.stage[data-stage="arrange"]'); await page.keyboard.press("Enter"); await page.waitForTimeout(300);
      ok(kBed === "bed" && await page.evaluate(() => window.__app.stage === "arrange"), "a stage opens with Enter from the keyboard");
      // Suggest a planting on a big bed (30 x 15 ft) finishes quickly, fills the bed, and never goes over 100%
      await page.waitForTimeout(400);
      await page.evaluate(() => { sessionStorage.clear(); localStorage.setItem("shadeGardenPlanner.v1", JSON.stringify({ shape: "rect", dims: { w: 30, d: 15 }, placements: [], sunBase: "full", objects: [{ t: "stone", x: 3, y: 3, w: 1.25, h: 1.25, rot: 0 }] })); });
      await page.goto(base); await page.waitForFunction(() => window.__app && window.__app.S && !document.body.classList.contains("loading"), null, { timeout: 20000 }); await page.waitForTimeout(400);
      ok(await page.evaluate(() => window.__app.stage === "arrange"), "a returning visit with a garden lands on Arrange");
      ok(await page.isVisible("#emptyBed #ebSuggest"), "an empty bed shows its friendly note with a Suggest button");
      const t0 = Date.now();
      await page.click("#btnSuggest");
      const sug = await page.waitForFunction(() => /^Suggested/.test(document.querySelector("#toast").textContent), null, { timeout: 15000, polling: 50 }).then(() => true, () => false);
      const secs = (Date.now() - t0) / 1000, pct = await page.evaluate(() => +(/Full when grown[^0-9]*([0-9]+)%/.exec(document.querySelector("#stats").textContent) || [0, 0])[1]);
      ok(sug && secs < 5, "Suggest a planting on a 30 x 15 ft bed finishes in time (" + secs.toFixed(1) + " s; limit 5)");
      ok(pct >= 90 && pct <= 100, "the suggested bed is full but never over 100% (" + pct + "%)");
      // round 3: the note leaves once there are plants; the season slider recolours the plan and leaves the saved garden alone
      ok(await page.isHidden("#emptyBed"), "the empty-bed note goes away once there are plants");
      await page.waitForTimeout(700);
      const kept = await page.evaluate(() => localStorage.getItem("shadeGardenPlanner.v1"));
      await page.focus("#seasonRange"); for (let k = 0; k < 3; k++) await page.keyboard.press("ArrowRight"); await page.waitForTimeout(600);
      const sea = await page.evaluate(() => ({ leaf: document.querySelectorAll("#plan .pl.sz-leaf, #plan .pl.sz-bare").length, all: document.querySelectorAll("#plan .pl").length, txt: document.querySelector("#seasonRange").getAttribute("aria-valuetext") }));
      ok(sea.leaf > 0 && sea.leaf < sea.all && /^June/.test(sea.txt), "the season slider moves by keyboard and shows June (" + sea.leaf + " of " + sea.all + " plants out of bloom)");
      ok(await page.evaluate(() => document.querySelectorAll("#seasonTicks span.has, #seasonTicks span.none").length === 7), "the slider marks each month from April to October as in bloom or not");
      for (let k = 0; k < 3; k++) await page.keyboard.press("ArrowLeft"); await page.waitForTimeout(300);
      ok(await page.evaluate(() => !document.querySelector("#plan .pl.sz-leaf, #plan .pl.sz-bare")) && await page.evaluate(() => localStorage.getItem("shadeGardenPlanner.v1")) === kept, "back on All year the plan looks as before, and the saved garden never changed");
      for (const [u, test] of [["plant.html?id=" + folders[0], () => document.querySelectorAll(".chip").length > 0 && !!document.querySelector(".pp-hero #photo") && document.querySelectorAll(".nbgrid .nbc a[href^=\"plant.html?id=\"] img").length > 0], ["credits.html", () => document.querySelectorAll("a[href^='http']").length > 20], ["help.html", () => !!document.querySelector("h1, h2")]]) {
        await page.goto(base + u); await page.waitForTimeout(1500);
        ok(await page.evaluate(test), u.split("?")[0] + " opens");
      }
      // a phone (390 x 844, touch, then 360 wide): the start screen, four stages in one row, + Add says what it did, no sideways scroll.
      {
        const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
        await ctx.route(LOCAL, r => r.abort());
        const ph = await ctx.newPage(); ph.on("pageerror", e => errs.push("phone: " + e.message));
        await ph.goto(base); await ph.waitForFunction(() => window.__app && window.__app.S && !document.body.classList.contains("loading"), null, { timeout: 20000 }); await ph.waitForTimeout(500);
        const fits = () => ph.evaluate(() => innerWidth === 390 && document.documentElement.scrollWidth <= 390);
        ok(await ph.evaluate(() => !!document.querySelector("#welcome #wcLove") && !document.querySelector("#fitnote") && !!document.querySelector("#welcome .wc-fit")), "phone: a first visit shows the start screen, with the small-screen line inside it");
        await ph.tap("#wcBed"); await ph.waitForTimeout(500);
        ok(await ph.evaluate(() => { const g = document.querySelector("#stages"), bs = [...g.querySelectorAll(".stage")].map(x => x.getBoundingClientRect()); return window.__app.stage === "bed" && bs.every(r => Math.abs(r.top - bs[0].top) < 2 && r.height >= 44 && r.left >= 0 && r.right <= innerWidth + 1) && g.scrollWidth <= g.clientWidth + 1; }), "phone: Start with my bed lands on Bed; the four stages sit in one row, each big enough to tap");
        await ph.tap("#bedPanel .stepdone"); await ph.waitForTimeout(500);
        ok(await ph.evaluate(() => document.querySelector("#sunCard").classList.contains("open")), "phone: Next leads to the next part by tap");
        ok(await fits(), "phone: Bed does not scroll sideways");
        await ph.tap('.stage[data-stage="arrange"]'); await ph.waitForTimeout(500);
        ok(await ph.evaluate(() => document.querySelector("#planCard").getBoundingClientRect().top < document.querySelector("#libCard").getBoundingClientRect().top), "phone: the bed plan comes before the Plants list");
        await ph.evaluate(() => document.querySelector("#lib .pcard").scrollIntoView({ block: "center", behavior: "instant" })); await ph.waitForTimeout(400);
        await ph.tap("#lib .pcard .pc-add"); await ph.waitForTimeout(600);
        ok(await ph.evaluate(() => window.__app.S.placements.length === 1 && /^Added /.test(document.querySelector("#toast").textContent) && !document.querySelector("#planPill").hidden), "phone: + Add adds the plant, says so, and offers See the bed plan");
        ok(await fits(), "phone: the page does not scroll sideways");
        await ph.setViewportSize({ width: 360, height: 740 }); await ph.waitForTimeout(400);
        let narrow = true; for (const st of ["plants", "bed", "arrange", "finish"]) { await ph.tap('.stage[data-stage="' + st + '"]'); await ph.waitForTimeout(350); if (!await ph.evaluate(() => innerWidth === 360 && document.documentElement.scrollWidth <= 360)) { narrow = false; console.log("        (sideways scroll on " + st + ")"); } }
        ok(narrow, "phone, 360 wide: no stage scrolls sideways");
        await ctx.close();
      }
      ok(!errs.length, "no errors in the browser" + (errs.length ? ": " + errs.slice(0, 3).join(" | ") : ""));
      await page.close();
    }
  } finally { await browser.close(); srvA.kill(); srvB.close(); fs.rmSync(dirB, { recursive: true, force: true }); }
  console.log(failed ? "\n" + failed + " thing(s) broken. Don't push yet." : "\nAll good.");
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
