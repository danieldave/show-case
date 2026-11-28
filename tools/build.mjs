// Generates index.html, work/*/index.html, 404.html and sitemap.xml from tools/content.mjs.
// The output is committed, so hosting needs no build step. Run: npm run build
import { writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { site, releases, privateBuilds, ops, qaChecklist } from "./content.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ext = (href, text, cls = "btn") => `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${text} <span class="arr" aria-hidden="true">↗</span></a>`;
const json = (o) => JSON.stringify(o).replace(/</g, "\\u003c");

const publicChecks = 164 + 41 + 40 + 30 + 20 + 17;
const securityChecks = 2 + 3 + 2 + 3 + 3;
const allPublic = publicChecks + securityChecks; // 325
const privateTests = 44 + ops.tests; // 63

const ICON_THEME = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17A8.5 8.5 0 0 0 12 3.5z" fill="currentColor" stroke="none"/></svg>`;

function head({ title, description, path, base, ld, noindex = false, baseHref = "" }) {
  const url = site.url + path;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${baseHref ? `<base href="${esc(baseHref)}">\n` : ""}<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="author" content="${esc(site.name)}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(url)}">`}
<meta name="theme-color" content="#f7f5f0" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0c0c0b" media="(prefers-color-scheme: dark)">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.title)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(site.url)}assets/img/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Olusoji Daniel Ayoola, Release Notes: products shipped with their QA sheets">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${base}assets/img/favicon.svg" type="image/svg+xml">
<link rel="preload" href="${base}assets/fonts/inter-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${base}assets/fonts/inter-display-700.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${base}assets/css/site.css">
<script src="${base}assets/js/theme.js"></script>
<script src="${base}config.js" defer></script>
<script src="${base}assets/js/site.js" defer></script>
${ld ? `<script type="application/ld+json">${json(ld)}</script>` : ""}
</head>`;
}

function header(base, home) {
  const h = home ? "" : `${base}index.html`;
  return `<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <div class="wrap">
    <a class="brand" href="${base}index.html" aria-label="Olusoji, Release Notes, home">
      <span class="mark" data-mark data-base="${base}" aria-hidden="true">OD</span>
      <span>Olusoji<small>Release notes</small></span>
    </a>
    <nav class="nav" aria-label="Sections">
      <a href="${h}#releases">Releases</a>
      <a href="${h}#private">Private builds</a>
      <a href="${h}#teaching">Teaching</a>
      <a href="${h}#design-system">Design system</a>
      <a href="${h}#qa">How I QA</a>
      <a href="${h}#contact">Contact</a>
    </nav>
    <button class="icon-btn" id="theme" type="button" aria-label="Dark theme" aria-pressed="false">${ICON_THEME}</button>
  </div>
</header>`;
}

function footer(base) {
  return `<footer class="site">
  <div class="wrap">
    <span>© 2026 ${esc(site.name)} · Ogun State, Nigeria</span>
    <span>Hand-built: HTML, CSS and a little JavaScript. No trackers, no cookies.</span>
    <span>Facts checked against each repo on ${esc(site.verified)} · <a href="https://github.com/danieldave/show-case" target="_blank" rel="noopener noreferrer">Source</a></span>
  </div>
</footer>
</body>
</html>
`;
}

function stamp(qa, lg = false) {
  const spec = qa.spec;
  return `<div class="stamp${spec ? " spec" : ""}${lg ? " lg" : ""}" aria-hidden="true"><span class="t">${spec ? "Spec ✓" : "QA passed"}</span><span class="s">${esc(qa.score)}</span><span class="u">${esc(qa.unit)}</span></div>`;
}

function stampLabel(qa) {
  return qa.spec ? `Specification: ${qa.score} ${qa.unit}` : `QA passed: ${qa.score} ${qa.unit}`;
}

function relCard(r, base, kind) {
  const href = `${base}work/${r.slug}/index.html`;
  const pills = kind === "public"
    ? `<span class="pill ship">Shipped${r.tag ? " · " + esc(r.tag) : ""}</span><span class="pill">${esc(r.area)}</span>`
    : `<span class="pill lock">${esc(r.status)}</span><span class="pill">${esc(r.area)}</span>`;
  const who = kind === "public" ? (r.student ? "Student team · ByteBusters, Yewa College" : "Built and tested by Olusoji") : "Product, design, engineering and QA by Olusoji";
  return `<article class="rel reveal"${r.filter ? ` data-filter="${r.filter}"` : ""}>
  <div class="shot"><img src="${base}assets/shots/${r.shot}-d.webp" alt="${esc(r.alt)}" width="1200" height="755" loading="lazy" decoding="async"></div>
  ${stamp(r.qa)}
  <div class="meta">${pills}</div>
  <h3><a href="${href}">${esc(r.name)}</a></h3>
  <p>${esc(r.oneLine)}</p>
  <div class="foot"><span class="who">${who}<span class="sr-only">. ${esc(stampLabel(r.qa))}</span></span><span class="more" aria-hidden="true">Release notes →</span></div>
</article>`;
}

/* ───────── index ───────── */
function index() {
  const base = "";
  const person = {
    "@type": "Person",
    "@id": site.url + "#person",
    name: site.name,
    jobTitle: ["Frontend Engineer", "QA Software Engineer", "Creative Technologist", "Creative Director"],
    description: site.description,
    url: site.url,
    sameAs: [site.github],
    address: { "@type": "PostalAddress", addressRegion: "Ogun State", addressCountry: "NG" },
    alumniOf: { "@type": "EducationalOccupationalCredential", name: "BSc Computer Science" },
    worksFor: [
      { "@type": "Organization", name: "Odu'a Investment Foundation" },
      { "@type": "Organization", name: "FutureEaseTech" },
    ],
    knowsAbout: ["Frontend engineering", "Software testing", "Accessibility", "Web security", "EdTech", "Design systems", "Creative direction"],
  };
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      person,
      { "@type": "WebSite", name: site.title, url: site.url, author: { "@id": site.url + "#person" } },
      {
        "@type": "ItemList",
        name: "Releases",
        itemListElement: [...releases, ...privateBuilds].map((r, i) => ({
          "@type": "ListItem",
          position: i + 1,
          item: { "@type": "CreativeWork", name: r.name, description: r.oneLine, url: `${site.url}work/${r.slug}/`, creator: { "@id": site.url + "#person" } },
        })),
      },
    ],
  };

  const chips = [["all", "All"], ["edtech", "EdTech"], ["civic", "Civic & trust"], ["data", "Data & climate"]]
    .map(([f, l], i) => `<button class="chip" type="button" data-filter="${f}" aria-pressed="${i === 0}">${l}</button>`).join("");

  const qaHtml = qaChecklist.map(([title, items], i) => `<section><h3><span>0${i + 1}</span>${esc(title)}</h3><ul>${items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>`).join("");

  const html = `${head({ title: site.title, description: site.description, path: "", base, ld })}
${header(base, true)}
<main id="main">
<section class="hero">
  <div class="wrap">
    <div class="hero-grid">
      <div>
        <span class="chapter"><b>NEW</b> Since 28 Nov 2026: a new chapter</span>
        <h1>Olusoji Daniel Ayoola <span class="serif">builds it, then proves it works.</span></h1>
        <p class="lede"><strong>Frontend engineer, QA software engineer and creative director</strong> in Ogun State, Nigeria. I build learning and civic products for real phones and real budgets. Every release below comes with the tests that back it up.</p>
        <div class="cta">
          <a class="btn primary" href="#releases">Read the releases <span class="arr" aria-hidden="true">↓</span></a>
          <a class="btn" href="#qa">How I QA</a>
        </div>
      </div>
      <div class="ticket" role="group" aria-label="This release, as a changelog entry">
        <header><i></i><i></i><i></i><span>CHANGELOG.md</span></header>
        <div class="body">
          <div><span class="k">release</span> <span class="v">v2026.11.28</span> <span class="dim">“a new chapter”</span></div>
          <div><span class="k">author</span>&nbsp; olusoji · ogun state, ng</div>
          <div class="add">frontend engineering <span class="dim">· ${releases.length} public products</span></div>
          <div class="add">qa engineering <span class="dim">· ${allPublic} checks green</span></div>
          <div class="add">edtech delivery <span class="dim">· 3 schools, 4-year journey</span></div>
          <div class="add">creative direction <span class="dim">· 3 brands</span></div>
          <div><span class="k">notes</span>&nbsp;&nbsp; <span class="dim">each product ships with its QA sheet.</span></div>
        </div>
      </div>
    </div>
    <div class="facts">
      <div><b>8</b><span>public releases, each with source on GitHub</span></div>
      <div><b>${allPublic}</b><span>automated checks passing across 6 public repos on ${esc(site.verified)}</span></div>
      <div><b>3</b><span>ByteBusters schools served by one learning platform</span></div>
      <div><b>${privateTests}</b><span>more tests guarding private tools: payments, webhooks, backups</span></div>
    </div>
  </div>
</section>

<section class="block" id="releases" aria-labelledby="h-releases">
  <div class="wrap">
    <div class="sec-head"><span class="num">01 · Public releases</span><div><h2 id="h-releases">Shipped, tested, open source.</h2><p>Six of these were built with my ByteBusters student teams. Each card opens its release notes: the problem, who it serves, what shipped, the decisions behind it, and the QA sheet.</p></div></div>
    <div class="chips" role="group" aria-label="Filter releases">${chips}</div>
    <p class="sr-only" id="filter-status" aria-live="polite"></p>
    <div class="releases">
${releases.map((r) => relCard(r, base, "public")).join("\n")}
    </div>
  </div>
</section>

<section class="block" id="private" aria-labelledby="h-private">
  <div class="wrap">
    <div class="sec-head"><span class="num">02 · Private builds</span><div><h2 id="h-private">Tools and platforms. <span class="serif">Case study only.</span></h2><p>The code for these stays private. The thinking doesn't: architecture, decisions, and how each one is tested and secured.</p></div></div>
    <div class="privgrid">
${privateBuilds.map((r) => relCard(r, base, "private")).join("\n")}
<article class="rel ops reveal">
  <div class="meta"><span class="pill">Private code · practice</span><span class="pill">Ops · GitHub Actions</span></div>
  <h3>Quiet ops</h3>
  <p>The unglamorous part of shipping: knowing a site is down before users do, and being able to restore it.</p>
  <ul>${ops.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
  <div class="foot"><span class="who">${ops.tests} tests, passed on ${esc(site.verified)}</span></div>
</article>
    </div>
  </div>
</section>

<section class="block" id="teaching" aria-labelledby="h-teaching">
  <div class="wrap">
    <div class="sec-head"><span class="num">03 · Teaching impact</span><div><h2 id="h-teaching">I lead the room, then build the tools it needs.</h2><p>Facts only. Every number here comes from the ByteBusters platform repo.</p></div></div>
    <div class="teach">
      <div class="panel reveal">
        <p class="eyebrow">ByteBusters · Odu'a Investment Foundation</p>
        <h3>Centre Lead</h3>
        <p>ByteBusters is a coding programme run with Odu'a Investment Foundation. I lead delivery across three schools and guide the student teams whose products appear above.</p>
        <div class="schools">
          <div><b>MHS</b><span>Methodist</span></div>
          <div><b>UHS</b><span>Unity</span></div>
          <div><b>YWS</b><span>Yewa College</span></div>
        </div>
        <div class="tracks"><span>Scratch</span><span>Web development</span><span>Generative AI</span></div>
        <ul class="timeline">
          <li><span class="when">10 weeks</span><div><b>First-term Scratch track</b><span>Access-ID login, so stars and finished weeks follow a learner to any phone.</span></div></li>
          <li><span class="when">4 years</span><div><b>Coding Journey, 12 terms</b><span>The official curriculum. A term unlocks the next at 8 of 10 weeks.</span></div></li>
          <li><span class="when">4 levels</span><div><b>AI Journey</b><span>Safe-AI rules and a Prompt Checker, kept separate from the coding curriculum.</span></div></li>
          <li><span class="when">6 products</span><div><b>Built by student teams</b><span>Each with a README, a test suite and credits, including the Naija Career Compass entry for the ByteBusters National Showcase 2026.</span></div></li>
        </ul>
        <div class="logic" aria-label="The four logic colours used from Scratch to real code"><span class="ev">events</span><span class="va">variables</span><span class="co">conditionals</span><span class="lo">loops</span></div>
      </div>
      <div class="panel reveal">
        <p class="eyebrow">Career changelog</p>
        <h3>How I got here</h3>
        <ol class="timeline">
          <li><span class="when">2015 – 2018</span><div><b>BSc Computer Science</b><span>Institut Supérieur de Management Adonai</span></div></li>
          <li><time datetime="2023-09">Sep 2023</time><div><b>Frontend Engineer &amp; Creative Technologist</b><span>FutureEaseTech, freelance</span></div></li>
          <li><time datetime="2025-02">Feb 2025</time><div><b>Digital Learning Programs Assistant (EdTech)</b><span>Odu'a Investment Foundation</span></div></li>
          <li><span class="when">Now</span><div><b>Centre Lead, ByteBusters</b><span>Three schools, three tracks, one platform</span></div></li>
          <li class="now"><time datetime="2026-11-28">28 Nov 2026</time><div><b>A new chapter</b><span>Every product rebuilt to one standard of UI, UX and QA. This site is release one.</span></div></li>
        </ol>
      </div>
    </div>
  </div>
</section>

<section class="block" id="design-system" aria-labelledby="h-ds">
  <div class="wrap">
    <div class="sec-head"><span class="num">04 · Design system</span><div><h2 id="h-ds">The Olusoji Design System.</h2><p>One base layer, so separate products feel like one family: <span class="serif">Linear's speed and calm, Stripe's clarity, Things' restraint.</span> Each product keeps its own accent and, at most, one display font.</p></div></div>
    <div class="ds">
      <div class="panel wide reveal">
        <p class="eyebrow">Colour · light and dark</p>
        <div class="swatches">
          <div class="sw"><i class="c1"></i><span>bg #fbfbfa</span></div>
          <div class="sw"><i class="c2"></i><span>text #0f1115</span></div>
          <div class="sw"><i class="c3"></i><span>accent #f08a00</span></div>
          <div class="sw"><i class="c4"></i><span>indigo #5e6ad2</span></div>
          <div class="sw"><i class="c5"></i><span>green #1f9d62</span></div>
          <div class="sw"><i class="c6"></i><span>red #e5484d</span></div>
          <div class="sw"><i class="c7"></i><span>dark bg #08090a</span></div>
          <div class="sw"><i class="c8"></i><span>dark accent #ffa41b</span></div>
        </div>
      </div>
      <div class="panel reveal">
        <p class="eyebrow">Type</p>
        <div class="typescale"><p class="t1">Aa</p><p class="t2">Inter, tight and calm</p><p class="t3">Body at 15–16px, 1.55 line height.</p><p class="t4">mono for data &amp; labels</p></div>
      </div>
      <div class="panel reveal">
        <p class="eyebrow">Radii · 8 / 12 / 16 / pill</p>
        <div class="radii" aria-hidden="true"><i class="r1"></i><i class="r2"></i><i class="r3"></i><i class="r4"></i></div>
        <p class="eyebrow">Motion · 120 / 180 / 260 ms</p>
        <div class="motion" aria-hidden="true"><i></i></div>
      </div>
      <div class="panel wide reveal">
        <p class="eyebrow">Where it runs</p>
        <h3>One stylesheet, one command palette, four products.</h3>
        <p>Tokens for colour, three shadows, radii and motion, plus a Ctrl K command palette. All of it is light and dark, and follows the device by default.</p>
        <div class="used"><span>Unshaken</span><span>ByteBusters Studio &amp; Journey</span><span>LeadPilot</span><span>Personal hub</span></div>
        <p class="mono">Next: v1.1 darkens the faint text and adds a text-safe accent for AA contrast, plus a 44px tap token. This site already uses them.</p>
      </div>
    </div>
  </div>
</section>

<section class="block" id="qa" aria-labelledby="h-qa">
  <div class="wrap">
    <div class="sec-head"><span class="num">05 · How I QA</span><div><h2 id="h-qa">A checklist I hold myself to. <span class="serif">Every release.</span></h2><p>Tests prove the product works. These rules make sure it can be trusted: by a nine-year-old, a farmer, a parent or a business owner.</p></div></div>
    <div class="qa reveal">${qaHtml}</div>
    <div class="runbar" role="note" aria-label="Test run summary"><b>✓ ${publicChecks} checks</b><span>6 product suites</span><b>✓ ${securityChecks} security</b><span>origin, fuse, translator, keys</span><b>✓ 10 API scenarios</b><span>Unshaken, mocked</span><b>✓ ${privateTests} private</b><span>payments, webhooks, ops</span><span>run ${esc(site.verified)}</span></div>
  </div>
</section>

<section class="block" id="creative" aria-labelledby="h-creative">
  <div class="wrap">
    <div class="sec-head"><span class="num">06 · Creative direction</span><div><h2 id="h-creative">The same eye, <span class="serif">pointed at brands.</span></h2></div></div>
    <div class="creative">
      <div class="frame reveal"><div class="bar" aria-hidden="true"><i></i><i></i><i></i></div><img src="assets/shots/brand-elevate-d.webp" alt="Brand Elevate studio site: Small brands, big-brand stories, with Food Diaries, AI Ambassador and Product in Motion cards" width="1200" height="755" loading="lazy" decoding="async"></div>
      <div class="reveal">
        <p class="lede">Brand Elevate is my creative studio. It does storytelling, premium visuals, AI brand videos and vlog editing for food, skincare, nail-tech and bag brands, including the <em>Food Diaries</em> series.</p>
        <ul class="brands">
          <li><b>Brand Elevate</b><span>Founder · creative director</span></li>
          <li><b>GraceTouch Events &amp; Catering</b><span>Creative director · Ilaro</span></li>
          <li><b>Holabiz Cakes &amp; Event</b><span>Creative director</span></li>
        </ul>
        <p class="mono">New-month graphics · sales designs · faceless short-form video</p>
      </div>
    </div>
  </div>
</section>

<section class="contact" id="contact" aria-labelledby="h-contact">
  <div class="wrap">
    <div class="contact-grid">
      <div>
        <p class="eyebrow">07 · Contact</p>
        <h2 id="h-contact">Need something that has to <span class="serif">work where it's used?</span></h2>
        <p class="lede" id="available" hidden></p>
        <div class="links" id="links">${ext(site.github, "GitHub", "btn primary")}</div>
      </div>
      <dl class="facts-list">
        <div><dt>Based in</dt><dd>Ogun State, Nigeria · WAT (UTC+1)</dd></div>
        <div><dt>Disciplines</dt><dd>Frontend · QA · EdTech · Creative direction</dd></div>
        <div><dt>Standard</dt><dd>Tested, accessible, secure, honest</dd></div>
      </dl>
    </div>
    <details class="selftest">
      <summary id="selftest-sum">This page tests itself in your browser</summary>
      <ol id="selftest-list"></ol>
    </details>
  </div>
</section>
</main>
${footer(base)}`;
  writeFileSync(join(ROOT, "index.html"), html);
}

/* ───────── case study pages ───────── */
function casePage(r, i, list, kind) {
  const base = "../../";
  const path = `work/${r.slug}/`;
  const prev = list[(i - 1 + list.length) % list.length];
  const next = list[(i + 1) % list.length];
  const isPub = kind === "public";
  const ld = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: r.name,
    description: r.oneLine,
    url: site.url + path,
    image: `${site.url}assets/shots/${r.shot}-d.webp`,
    creator: { "@type": "Person", name: site.name, url: site.url },
    ...(r.student ? { contributor: { "@type": "Organization", name: "ByteBusters team, Yewa College, Ilaro" } } : {}),
    ...(r.repo ? { isBasedOn: r.repo } : {}),
    ...(r.live ? { sameAs: r.live } : {}),
    keywords: r.area,
  };
  const links = [];
  if (r.live) links.push(ext(r.live, "Open live site", "btn primary"));
  if (r.repo) links.push(ext(r.repo, "Source on GitHub", r.live ? "btn" : "btn primary"));
  
  const list2 = (arr) => `<ul>${arr.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
  const title = `${r.name}: release notes · ${site.short}`;
  const desc = `${r.name}: ${r.oneLine}`.slice(0, 300);
  const html = `${head({ title, description: desc, path, base, ld })}
${header(base, false)}
<main id="main">
<div class="wrap">
  <nav class="crumb" aria-label="Breadcrumb"><a href="${base}index.html#${isPub ? "releases" : "private"}">← All releases</a></nav>
  <section class="case-hero">
    <div class="meta">${isPub ? `<span class="pill ship">Shipped${r.tag ? " · " + esc(r.tag) : ""}</span>` : `<span class="pill lock">${esc(r.status)}</span>`}<span class="pill">${esc(r.area)}</span></div>
    <h1>${esc(r.name)}</h1>
    <p class="lede">${esc(r.oneLine)}</p>
    <div class="cta">${links.join("")}</div>
    ${r.live ? `<p class="mono">Live link as listed in the repo's README.</p>` : ""}${!isPub ? `<p class="mono">The code is private. This page describes the product without copying it.</p>` : ""}
    <div class="case-shots">
      <div class="frame"><div class="bar" aria-hidden="true"><i></i><i></i><i></i></div><img src="${base}assets/shots/${r.shot}-d.webp" alt="${esc(r.alt)}" width="1200" height="755" decoding="async"></div>
      <div class="phone"><img src="${base}assets/shots/${r.shot2 || r.shot}-m.webp" alt="${esc(r.alt2 || r.name + " on a 390px-wide phone")}" width="390" height="844" loading="lazy" decoding="async"></div>
    </div>
  </section>

  <section class="sheet" aria-label="Release sheet">
    <div><h2>Problem</h2><p>${esc(r.problem)}</p></div>
    <div><h2>Who it serves</h2><p>${esc(r.audience)}</p></div>
    <div><h2>What shipped</h2>${list2(r.shipped)}</div>
    <div><h2>Key decisions</h2>${list2(r.decisions)}</div>
  </section>

  <section class="qasheet" aria-labelledby="h-qa-sheet">
    ${stamp(r.qa, true)}
    <div>
      <h2 id="h-qa-sheet">${r.qa.spec ? "Spec sheet" : "QA sheet"}</h2>
      <p class="sr-only">${esc(stampLabel(r.qa))}</p>
      <span class="cmd">${esc(r.qa.cmd)}</span>
      <p>${esc(r.qa.note)}</p>
      ${r.qa.checks ? `<h3>Sample checks</h3><ul>${r.qa.checks.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>` : ""}
      <h3>Security &amp; privacy</h3>
      <ul>${r.security.map((c) => `<li class="sec">${esc(c)}</li>`).join("")}</ul>
      ${r.next ? `<h3>Next release</h3><ul>${r.next.map((c) => `<li class="next">${esc(c)}</li>`).join("")}</ul>` : ""}
    </div>
  </section>

  <div class="notes" role="group" aria-label="Design notes"><span class="lab">Design notes</span>${r.design.map((x) => `<span>${esc(x)}</span>`).join("")}</div>
  ${isPub ? `<p class="credit"><b>Credits.</b> ${esc(r.credit)}</p>` : `<p class="credit"><b>Credits.</b> Product, design, engineering and QA by Olusoji. The code is private; this page describes it without copying it.</p>`}

  <nav class="pager" aria-label="More releases">
    <a href="${base}work/${prev.slug}/index.html"><small>← Previous</small><b>${esc(prev.name)}</b></a>
    <a class="nx" href="${base}work/${next.slug}/index.html"><small>Next →</small><b>${esc(next.name)}</b></a>
  </nav>
</div>
</main>
${footer(base)}`;
  mkdirSync(join(ROOT, path), { recursive: true });
  writeFileSync(join(ROOT, path, "index.html"), html);
  return path;
}

function notFound() {
  const html = `${head({ title: "Not found · " + site.short, description: "This page does not exist. Go back to Olusoji's release notes.", path: "404.html", base: "", noindex: true, baseHref: site.url })}
${header("", false)}
<main id="main">
<section class="lost"><div class="wrap">
  <p class="eyebrow">Error 404 · test failed successfully</p>
  <h1>Not shipped <span class="serif">(yet).</span></h1>
  <p class="lede">This page doesn't exist. The releases do.</p>
  <div class="cta"><a class="btn primary" href="index.html">Back to release notes <span class="arr" aria-hidden="true">→</span></a></div>
</div></section>
</main>
${footer("")}`;
  writeFileSync(join(ROOT, "404.html"), html);
}

if (existsSync(join(ROOT, "work"))) rmSync(join(ROOT, "work"), { recursive: true });
index();
const paths = [""];
releases.forEach((r, i) => paths.push(casePage(r, i, releases, "public")));
privateBuilds.forEach((r, i) => paths.push(casePage(r, i, privateBuilds, "private")));
notFound();
writeFileSync(
  join(ROOT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((p) => `  <url><loc>${site.url}${p}</loc><lastmod>2026-11-28</lastmod></url>`).join("\n")}\n</urlset>\n`
);
writeFileSync(join(ROOT, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${site.url}sitemap.xml\n`);
console.log(`Built ${paths.length} pages + 404, sitemap and robots.`);
