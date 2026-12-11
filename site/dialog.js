// Keyboard manners for pop-ups, shared by the welcome card, the confirm windows, the step help and the menus.
//   Dialog.hold(el, opts)  marks el as a dialog, moves the keyboard focus into it, keeps Tab inside it, and
//                          returns a function that lets go and puts the focus back where it was.
//                          opts: label / labelledby (its name for screen readers), initial (what to focus first),
//                          modal: false for a card the page behind stays usable with.
//   Dialog.menu(el, opts)  the same for a menu: arrow keys move between its items, Home and End jump,
//                          Esc or Tab closes it (opts.close) and the focus goes back to the button that opened it.
(function () {
  const CAN = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  const stops = el => [...el.querySelectorAll(CAN)].filter(x => x.offsetParent !== null || x === document.activeElement);
  const back = prev => { if (prev && prev.focus && document.contains(prev)) { try { prev.focus({ preventScroll: true }); } catch (e) {} } };
  function hold(el, opts) {
    opts = opts || {};
    const prev = document.activeElement;
    if (!el.getAttribute("role")) el.setAttribute("role", "dialog");
    if (opts.modal !== false) el.setAttribute("aria-modal", "true");
    if (opts.labelledby) el.setAttribute("aria-labelledby", opts.labelledby); else if (opts.label) el.setAttribute("aria-label", opts.label);
    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
    const onKey = e => {
      if (e.key !== "Tab") return;
      const f = stops(el); if (!f.length) { e.preventDefault(); el.focus(); return; }
      const first = f[0], last = f[f.length - 1], a = document.activeElement;
      if (e.shiftKey && (a === first || !el.contains(a))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (a === last || !el.contains(a))) { e.preventDefault(); first.focus(); }
    };
    el.addEventListener("keydown", onKey);
    // a click or Tab that lands outside a modal pop-up comes back in
    const onFocus = e => { if (opts.modal !== false && document.contains(el) && !el.contains(e.target) && !(e.target.closest && e.target.closest("[role=dialog], [role=menu], #toast"))) { const f = stops(el); (f[0] || el).focus(); } };
    document.addEventListener("focusin", onFocus);
    const start = () => { if (!document.contains(el)) return; const t = typeof opts.initial === "string" ? el.querySelector(opts.initial) : opts.initial; (t || stops(el)[0] || el).focus({ preventScroll: true }); };
    if (opts.initial !== false) setTimeout(start, 30);
    let done = false;
    return function release(keepFocus) { if (done) return; done = true; el.removeEventListener("keydown", onKey); document.removeEventListener("focusin", onFocus); if (!keepFocus) back(prev); };
  }
  function menu(el, opts) {
    opts = opts || {};
    const prev = opts.opener || document.activeElement;
    el.setAttribute("role", "menu"); if (opts.label) el.setAttribute("aria-label", opts.label);
    const items = () => [...el.querySelectorAll("button:not([disabled])")];
    const mark = () => el.querySelectorAll("button").forEach(b => { if (!b.getAttribute("role")) b.setAttribute("role", b.querySelector(".check") ? "menuitemcheckbox" : "menuitem"); if (b.querySelector(".check")) b.setAttribute("aria-checked", b.classList.contains("on") ? "true" : "false"); b.tabIndex = -1; });
    mark();
    if (opts.opener) { opts.opener.setAttribute("aria-haspopup", "menu"); opts.opener.setAttribute("aria-expanded", "true"); }
    const onKey = e => {
      const it = items(), i = it.indexOf(document.activeElement);
      if (e.key === "ArrowDown") { e.preventDefault(); (it[(i + 1) % it.length] || it[0]).focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); (it[(i - 1 + it.length) % it.length] || it[0]).focus(); }
      else if (e.key === "Home") { e.preventDefault(); it[0] && it[0].focus(); }
      else if (e.key === "End") { e.preventDefault(); it.length && it[it.length - 1].focus(); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); opts.close && opts.close(); }
      else if (e.key === "Tab") { e.preventDefault(); opts.close && opts.close(); }
    };
    el.addEventListener("keydown", onKey);
    setTimeout(() => { if (document.contains(el)) { const it = items(); (it.find(b => b.classList.contains("on")) || it[0] || el).focus({ preventScroll: true }); } }, 0);
    return {
      remark(i) { mark(); const it = items(); if (i != null && it.length) it[Math.min(i, it.length - 1)].focus({ preventScroll: true }); },
      index() { return items().indexOf(document.activeElement); },
      release(keepFocus) { if (opts.opener) opts.opener.setAttribute("aria-expanded", "false"); if (!keepFocus && el.contains(document.activeElement)) back(prev); }
    };
  }
  window.Dialog = { hold, menu };
})();
