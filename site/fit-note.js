// One friendly line for small screens: phones, and tablets held upright. It is shown inside the welcome card
// (app.js asks for it), so a first visit never has two cards stacked on top of each other.
// Computers and sideways tablets get no line at all.
(function () {
  function which() {
    const touch = window.matchMedia && matchMedia("(pointer: coarse)").matches;
    if (Math.min(screen.width, screen.height) < 600) return "phone";        // a phone, either way up
    if (touch && innerHeight > innerWidth) return "upright";               // a tablet held upright
    return null;
  }
  const LINES = {
    phone: "On a phone? It all works here. A computer or a tablet gives the bed plan more room.",
    upright: "Tip: turn your tablet sideways and the plant list sits beside the bed plan."
  };
  window.FitNote = { which, line() { const k = which(); return k ? LINES[k] : ""; } };
})();
