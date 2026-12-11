// The small "?" on each set of choices (in Plants and in Bed): a short how-to in a pop-up.
(function () {
  const HELP = {
    prefCard: `<h3>Choosing your kind of garden</h3>
<h4>Michigan natives or garden favorites</h4><ul><li><b>Michigan natives</b> grow wild in Michigan and feed local bees, butterflies and birds. Buy them from a Michigan native plant nursery.</li><li><b>Garden favorites</b> ◆ are popular plants sold at Michigan garden centers. A native that garden centers also sell shows both marks.</li><li>Pick both to see everything.</li></ul>
<h4>Kinds of plants</h4><p>Click a kind to turn it on or off: <b>Flowers</b>, <b>Ferns</b>, <b>Grasses &amp; sedges</b>, <b>Groundcovers</b> (low plants that spread and fill the gaps), <b>Spring bulbs</b> (planted in fall, bloom in spring), <b>Annuals</b> (planted new each spring) and <b>Shrubs</b> (woody plants that are pruned, not cut down).</p>
<p>The bar shows how many plants match. The photos and the Plants list show only those. You can change your mind any time.</p>
<div class="hfoot"><span>At least one choice has to stay on.</span><button type="button" class="btn primary hclose">Got it</button></div>`,
    avoidCard: `<h3>Plants to watch out for</h3>
<p>For each one, pick <b>Include</b> or <b>Leave out</b>. Plants you include are marked with an icon in the Plants list and in the PDF guide. <b>Why?</b> on each row gives the full story.</p>
<ul class="hsun"><li><span class="ic ic-tox">!</span> <b>Toxic plants</b>: can make pets or people sick if eaten. Leave them out if pets or small children chew on plants.</li><li><b>Plants deer like to eat</b>: rated by Rutgers University. Leave them out if deer visit your yard.</li><li><span class="ic ic-cold">❄</span> <b>Need winter care here</b>: not hardy in zone 6B, so they're dug up in fall, brought indoors or replanted each year.</li><li><span class="ic ic-inv">↔</span> <b>Can escape the garden</b>: not native, and on a Michigan list of plants that spread into natural areas. Leave them out if you garden near woods or wetlands.</li><li><span class="ic ic-df">✿</span> <b>Daisy family</b>: related to ragweed. Leave them out if someone has ragweed allergies.</li></ul>
<div class="hfoot"><span>Everything is included until you leave it out.</span><button type="button" class="btn primary hclose">Got it</button></div>`,
    bedPanel: `<h3>Shape and size</h3>
<h4>Pick a shape</h4><p>Click the picture closest to your bed. <b>More shapes</b> has an oval and a corner wedge. For anything else, <b>Draw my own shape</b>.</p>
<h4>Set the size</h4><p>Drag a round dot on the bed plan and the bed follows, half a foot at a time. Or use <b>−</b> and <b>+</b>, or type the feet. Plants already on the bed are arranged again to fit.</p>
<h4>Drawing your own outline</h4><ol><li>Click on the plan to drop corners. They snap to the half foot; hold <b>Shift</b> for straight lines.</li><li>Close the shape: click the orange start point, or double-click.</li><li>Fix it up: drag a dot to move a corner, click a <b>+</b> to add one, or drag inside to move the whole bed.</li><li>Press <b>Save shape</b>. <b>Undo</b>, <b>Clear shape</b> and <b>Cancel</b> are in the same bar.</li></ol>
<h4>Seen from</h4><p>Pick the side or sides people look at the bed from. Short plants go on that side and tall ones behind. Pick the middle for an island seen from all around: the tallest go in the center.</p>
<div class="hfoot"><span>Each grid square is 1 ft. Ctrl+Z undoes.</span><button type="button" class="btn primary hclose">Got it</button></div>`,
    objCard: `<h3>Things in the bed</h3>
<p>Add anything that's already in the bed or going into it. Plants are then laid out around it.</p>
<ol><li>Drag an object onto the bed. Or click it, then click the bed where it goes.</li><li>Drag it to move it. Click it for a small bar: <b>Resize</b>, <b>Turn</b> and <b>Remove</b>. Its white dots resize it too.</li><li>For a <b>Path</b>, click points along the bed, then press <b>Finish</b> (or double-click). Drag the orange dot to change its width.</li></ol>
<h4>Good to know</h4><ul><li><b>Shrubs</b> and <b>hedges</b>: nothing is planted under them.</li><li><b>Trees</b>: only the trunk takes up room, so plants grow underneath. Paint the shade it casts under <b>Sun and shade</b>.</li><li>Several <b>stepping stones</b> make a stepping-stone path.</li></ul>
<div class="hfoot"><span>Nothing in the bed? Just go on.</span><button type="button" class="btn primary hclose">Got it</button></div>`,
    sunCard: `<h3>Sun and shade</h3>
<p>Count only <b>direct</b> sun that lands on the bed, over a summer day.</p>
<ul class="hsun"><li><i style="background:var(--sun-full)"></i><b>Full sun</b>: 6 or more hours</li><li><i style="background:var(--sun-part)"></i><b>Part shade</b>: 3 to 6 hours</li><li><i style="background:var(--sun-shade)"></i><b>Shade</b>: under 3 hours</li></ul>
<h4>The bed's main light</h4><p>Pick the light <b>most of the bed</b> gets. The whole bed turns that color. You can change it here any time.</p>
<h4>Painting the spots that are different</h4><ol><li>Press <b>Paint sun and shade areas</b>. The palette opens above the bed.</li><li>Pick a light and drag across the spots that get it. Choose a brush: small for edges, large to fill.</li><li>The <b>Eraser</b> sets a spot back to the bed's main light. <b>Clear</b> wipes everything you painted.</li><li>Press <b>Finish painting</b> on the palette when it looks right.</li></ol>
<p>The first time you go on to paint, a short lesson points at each tool and shows a stroke being painted. <b>Show me how painting works</b> plays it again.</p>
<p><b>Not sure?</b> Check the bed a few times on a sunny day (morning, noon, mid-afternoon) and note where shadows from the house, trees and fences fall.</p>
<div class="hfoot"><span>Plants are only placed where the light suits them.</span><button type="button" class="btn primary hclose">Got it</button></div>`
  };
  // a phone or tablet: fingers, not a mouse and keyboard
  const forTouch = h => h.replace("; hold <b>Shift</b> for straight lines", "").replace("click the orange start point, or double-click", "tap the orange start point").replace("then press <b>Finish</b> (or double-click)", "then press <b>Finish</b>")
    .replace("Each grid square is 1 ft. Ctrl+Z undoes.", "Each grid square is 1 ft. Undo is above the bed plan.")
    .replace("on this computer", "on this phone or tablet").replace(/\bClick\b/g, "Tap").replace(/\bclick\b/g, "tap");
  let last = null;
  let release = null;
  function close() { const d = document.getElementById("stephelp"); if (d) d.remove(); if (release) { release(true); release = null; } if (last) { last.focus(); last = null; } }
  function open(id, btn) {
    close(); last = btn;
    const d = document.createElement("div"); d.id = "stephelp";
    d.innerHTML = '<div class="hb">' + (window.Plan && window.Plan.touch ? forTouch(HELP[id]) : HELP[id]) + "</div>";
    d.addEventListener("click", e => { if (e.target === d || e.target.closest(".hclose")) close(); });
    document.body.appendChild(d);
    const h = d.querySelector("h3"); if (h) h.id = "stephelpTitle";
    if (window.Dialog) release = window.Dialog.hold(d.querySelector(".hb"), { labelledby: "stephelpTitle", initial: ".hclose" }); else d.querySelector(".hclose").focus();
  }
  const TITLE = { prefCard: "choosing your kind of garden", avoidCard: "plants to watch out for", bedPanel: "the shape and size of your bed", objCard: "things in the bed", sunCard: "sun and shade" };
  function add() {
    Object.keys(HELP).forEach(id => {
      const foot = document.querySelector("#" + id + " .stepfoot"); if (!foot || foot.querySelector(".qhelp")) return;
      const b = document.createElement("button"); b.type = "button"; b.className = "qhelp"; b.textContent = "?";
      b.title = "Help with " + TITLE[id]; b.setAttribute("aria-label", b.title);
      b.addEventListener("click", e => { e.stopPropagation(); open(id, b); });
      foot.insertBefore(b, foot.firstChild);
    });
  }
  addEventListener("keydown", e => { if (e.key === "Escape" && document.getElementById("stephelp")) { e.stopImmediatePropagation(); close(); } }, true);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add); else add();
})();
