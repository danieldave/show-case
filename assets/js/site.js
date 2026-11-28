/* Release Notes · small, dependency-free behaviour. */
(function () {
  "use strict";
  var d = document, root = d.documentElement;
  var C = window.SHOWCASE_CONFIG || {};

  /* Theme toggle */
  var tbtn = d.getElementById("theme");
  function label() {
    if (!tbtn) return;
    var dark = root.getAttribute("data-theme") === "dark";
    tbtn.setAttribute("aria-pressed", String(dark));
  }
  if (tbtn) {
    label();
    tbtn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("theme", next); } catch (e) {}
      label();
    });
  }

  /* Header border on scroll */
  var top = d.querySelector(".top");
  function onScroll() { if (top) top.classList.toggle("scrolled", window.scrollY > 8); }
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();

  /* Monogram or photo */
  d.querySelectorAll("[data-mark]").forEach(function (el) {
    if (C.photo && /^(assets\/|https:\/\/)/.test(C.photo)) {
      var img = new Image();
      img.alt = ""; img.width = 30; img.height = 30;
      img.src = (el.getAttribute("data-base") || "") + C.photo;
      el.textContent = ""; el.appendChild(img);
    } else if (C.monogram) { el.textContent = String(C.monogram).slice(0, 2); }
  });

  /* Contact links from config.js (only safe schemes) */
  function safe(u) { return typeof u === "string" && /^https:\/\//.test(u); }
  var links = d.getElementById("links");
  if (links) {
    var items = [];
    if (C.email && /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(C.email)) items.push(["Email", "mailto:" + C.email, true]);
    if (C.whatsapp && /^\d{8,15}$/.test(C.whatsapp)) items.push(["WhatsApp", "https://wa.me/" + C.whatsapp, true]);
    if (safe(C.linkedin)) items.push(["LinkedIn", C.linkedin, false]);
    if (safe(C.github)) items.push(["GitHub", C.github, false]);
    if (safe(C.website)) items.push(["Website", C.website, false]);
    if (items.length) {
      links.textContent = "";
      items.forEach(function (it, i) {
        var a = d.createElement("a");
        a.className = "btn" + (i === 0 ? " primary" : "");
        a.href = it[1];
        if (!/^mailto:/.test(it[1])) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
        a.textContent = it[0] + " ";
        var s = d.createElement("span"); s.className = "arr"; s.setAttribute("aria-hidden", "true"); s.textContent = "↗";
        a.appendChild(s); links.appendChild(a);
      });
    }
  }
  var avail = d.getElementById("available");
  if (avail) { if (C.available) { avail.textContent = C.available; avail.hidden = false; } }

  /* Filter chips */
  var chips = d.querySelectorAll(".chip");
  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      var f = chip.getAttribute("data-filter");
      chips.forEach(function (c) { c.setAttribute("aria-pressed", String(c === chip)); });
      var shown = 0;
      d.querySelectorAll("#releases .rel").forEach(function (card) {
        var ok = f === "all" || card.getAttribute("data-filter") === f;
        card.hidden = !ok; if (ok) shown++;
      });
      var live = d.getElementById("filter-status");
      if (live) live.textContent = shown + " releases shown";
    });
  });

  /* Reveal on scroll */
  var els = d.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    els.forEach(function (el) { io.observe(el); });
  } else { els.forEach(function (el) { el.classList.add("in"); }); }

  /* This page tests itself, in the visitor's browser */
  var st = d.getElementById("selftest-list");
  if (st) {
    var res = [];
    function check(name, ok, detail) { res.push([name, ok, detail]); }
    var imgs = d.querySelectorAll("img"), noAlt = 0;
    imgs.forEach(function (i) { if (!i.hasAttribute("alt")) noAlt++; });
    check("Images have alt text", noAlt === 0, imgs.length + " images, " + noAlt + " missing");
    var h1 = d.querySelectorAll("h1").length;
    check("Exactly one h1", h1 === 1, h1 + " found");
    var hs = d.querySelectorAll("h1,h2,h3,h4"), skip = 0, prev = 0;
    hs.forEach(function (h) { var l = +h.tagName[1]; if (prev && l > prev + 1) skip++; prev = l; });
    check("Headings never skip a level", skip === 0, hs.length + " headings, " + skip + " skips");
    var blank = d.querySelectorAll('a[target="_blank"]'), bad = 0;
    blank.forEach(function (a) { if (!/noopener/.test(a.rel)) bad++; });
    check("New-tab links are isolated", bad === 0, blank.length + " links, " + bad + " without noopener");
    var ctrls = d.querySelectorAll("button, a[href]"), unnamed = 0;
    ctrls.forEach(function (c) { if (!(c.getAttribute("aria-label") || c.textContent.trim())) unnamed++; });
    check("Controls have names", unnamed === 0, ctrls.length + " controls, " + unnamed + " unnamed");
    var ld = 0; d.querySelectorAll('script[type="application/ld+json"]').forEach(function (s) { try { JSON.parse(s.textContent); ld++; } catch (e) {} });
    check("Structured data parses", ld > 0, ld + " JSON-LD block(s)");
    check("Language is declared", !!root.lang, 'lang="' + root.lang + '"');
    check("No horizontal overflow", root.scrollWidth <= window.innerWidth + 1, root.scrollWidth + "px wide at " + window.innerWidth + "px");
    var passed = res.filter(function (r) { return r[1]; }).length;
    var sum = d.getElementById("selftest-sum");
    if (sum) sum.textContent = "This page tested itself in your browser: " + passed + "/" + res.length + " passed";
    res.forEach(function (r) {
      var li = d.createElement("li"); if (!r[1]) li.className = "fail";
      li.textContent = r[0] + " · " + r[2]; st.appendChild(li);
    });
  }
})();
