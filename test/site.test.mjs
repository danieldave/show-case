// QA for the showcase. Run: npm test  (Node 18+, no dependencies)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname, relative, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SKIP = new Set([".git", "node_modules"]);
const TEXT = new Set([".html", ".css", ".js", ".mjs", ".json", ".md", ".xml", ".txt", ".yml", ".yaml", ".svg", ""]);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}
const files = walk(ROOT);
const rel = (p) => relative(ROOT, p).split(sep).join("/");
const pages = files.filter((f) => f.endsWith(".html"));
const read = (f) => readFileSync(f, "utf8");

test("there are pages to check", () => {
  assert.ok(pages.length >= 10, `only ${pages.length} pages found`);
});

for (const page of pages) {
  const name = rel(page);
  const html = read(page);
  test(`${name}: lang, viewport, title, one h1, meta description`, () => {
    assert.match(html, /<html[^>]*\slang="en"/, "missing lang");
    assert.match(html, /<meta name="viewport" content="width=device-width/, "missing viewport");
    const title = html.match(/<title>([^<]*)<\/title>/);
    assert.ok(title && title[1].trim().length > 5, "missing or empty title");
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, "needs exactly one h1");
    const desc = html.match(/<meta name="description" content="([^"]*)"/);
    assert.ok(desc && desc[1].length >= 50 && desc[1].length <= 320, "meta description missing or wrong length");
    assert.match(html, /class="skip" href="#main"/, "missing skip link");
    assert.match(html, /<main id="main"/, "skip link target missing");
  });

  test(`${name}: every image has alt text and dimensions`, () => {
    for (const img of html.match(/<img\b[^>]*>/g) || []) {
      assert.match(img, /\salt="[^"]*"/, `no alt: ${img.slice(0, 80)}`);
      assert.match(img, /\swidth="\d+"/, `no width (layout shift): ${img.slice(0, 80)}`);
      assert.match(img, /\sheight="\d+"/, `no height (layout shift): ${img.slice(0, 80)}`);
    }
  });

  test(`${name}: new-tab links are isolated and buttons have names`, () => {
    for (const a of html.match(/<a\b[^>]*target="_blank"[^>]*>/g) || []) assert.match(a, /rel="[^"]*noopener/, a);
    for (const b of html.match(/<button\b[^>]*>[\s\S]*?<\/button>/g) || []) {
      const named = /aria-label="[^"]+"/.test(b) || b.replace(/<[^>]+>/g, "").trim().length > 0;
      assert.ok(named, `unnamed button: ${b.slice(0, 80)}`);
    }
  });

  test(`${name}: JSON-LD parses`, () => {
    for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(m[1]);
  });

  test(`${name}: no inline scripts or styles (CSP stays strict)`, () => {
    assert.doesNotMatch(html, /<script(?![^>]*\ssrc=)(?![^>]*application\/ld\+json)[^>]*>/, "inline script");
    assert.doesNotMatch(html, /<style[\s>]/, "inline <style>");
    assert.doesNotMatch(html, /\sstyle="/, "style attribute");
    assert.doesNotMatch(html, /\son[a-z]+="/, "inline event handler");
  });

  test(`${name}: internal links and assets resolve`, () => {
    // 404.html uses <base href> = site root, so it resolves from the repo root.
    const baseDir = name === "404.html" ? ROOT : dirname(page);
    const refs = [...html.matchAll(/\s(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
    for (const ref of refs) {
      if (/^(https?:|mailto:|tel:|data:)/.test(ref)) continue;
      const [path, hash] = ref.split("#");
      if (!path) {
        if (hash) assert.ok(new RegExp(`id="${hash}"`).test(html), `missing #${hash} in ${name}`);
        continue;
      }
      let target = join(baseDir, path.split("?")[0]);
      if (path.endsWith("/")) target = join(target, "index.html");
      assert.ok(existsSync(target), `${name} → ${ref} does not exist`);
      if (hash && target.endsWith(".html")) assert.ok(new RegExp(`id="${hash}"`).test(read(target)), `${name} → ${ref}: #${hash} not found`);
    }
  });
}

test("CSS url() references resolve", () => {
  for (const f of files.filter((x) => x.endsWith(".css"))) {
    for (const m of read(f).matchAll(/url\("?([^")]+)"?\)/g)) {
      if (/^(data:|https?:)/.test(m[1])) continue;
      assert.ok(existsSync(join(dirname(f), m[1])), `${rel(f)} → ${m[1]}`);
    }
  }
});

test("README and docs: local images and links resolve", () => {
  for (const f of files.filter((x) => x.endsWith(".md"))) {
    for (const m of read(f).matchAll(/(?:\]\(|src=")([^)"\s]+)/g)) {
      const ref = m[1];
      if (/^(https?:|mailto:|#)/.test(ref)) continue;
      assert.ok(existsSync(join(dirname(f), ref.split("#")[0])), `${rel(f)} → ${ref}`);
    }
  }
});

test("sitemap lists only pages that exist, and every page is listed", () => {
  const xml = read(join(ROOT, "sitemap.xml"));
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const base = locs[0];
  for (const loc of locs) {
    const p = loc.slice(base.length);
    assert.ok(existsSync(join(ROOT, p, p.endsWith(".html") ? "" : "index.html")), `sitemap → ${loc}`);
  }
  const indexed = pages.map(rel).filter((p) => p !== "404.html");
  assert.equal(locs.length, indexed.length, "sitemap and pages differ");
});

test("vercel.json sends strict security headers", () => {
  const cfg = JSON.parse(read(join(ROOT, "vercel.json")));
  const keys = cfg.headers.flatMap((h) => h.headers.map((x) => x.key));
  for (const k of ["Content-Security-Policy", "Strict-Transport-Security", "X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Permissions-Policy"]) assert.ok(keys.includes(k), `missing ${k}`);
  const csp = cfg.headers[0].headers.find((h) => h.key === "Content-Security-Policy").value;
  assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval|\*/, "CSP must stay strict");
});

test("config.js: contact values are empty or well-formed", () => {
  const src = read(join(ROOT, "config.js"));
  const val = (k) => (src.match(new RegExp(`\\b${k}:\\s*"([^"]*)"`)) || [])[1];
  for (const k of ["github", "linkedin", "website"]) { const v = val(k); assert.ok(v === "" || /^https:\/\//.test(v), `${k} must be https:// or empty`); }
  const e = val("email"); assert.ok(e === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e), "email malformed");
  const w = val("whatsapp"); assert.ok(w === "" || /^\d{8,15}$/.test(w), "whatsapp must be digits only");
});

// ── Privacy guard ────────────────────────────────────────────────
// The forbidden words are stored base64-encoded so that this file does not
// itself contain them. Decoded, they cover a private venture, a private
// dashboard, private working files, billing records and client names.
const FORBIDDEN = [
  "bG9naWNsaWdodA==", "Y29kaW5nLWNsdWJz", "YWdlbnQtY2x1Yg==", "bGF1bmNoLXBsYW4=", "c3RhcnRlci1raXQ=",
  "L2hxLw==", "L2ZpbGVzLw==", "aW52b2ljZQ==", "aGlzIGdyYWNl", "b2x1LTIwMjY=",
  "c21hbGwtbWFkYW0=", "c21hbGwgbWFkYW0=", "bG9naWMgbGlnaHQ=",
].map((b) => Buffer.from(b, "base64").toString("utf8").toLowerCase());
// Whole-word checks (a private product name that must not appear).
const FORBIDDEN_WORDS = ["dml2YQ=="].map((b) => new RegExp(`\\b${Buffer.from(b, "base64").toString("utf8")}\\b`, "i"));

test("privacy guard: no private names, paths or records in any file", () => {
  const hits = [];
  for (const f of files) {
    const r = rel(f).toLowerCase();
    for (const w of FORBIDDEN) if (r.includes(w.replace(/\//g, ""))) hits.push(`${rel(f)} (file name)`);
    if (!TEXT.has(extname(f))) continue;
    const text = read(f).toLowerCase();
    FORBIDDEN.forEach((w, i) => { if (text.includes(w)) hits.push(`${rel(f)} contains forbidden term #${i + 1}`); });
    FORBIDDEN_WORDS.forEach((re, i) => { if (re.test(text)) hits.push(`${rel(f)} contains forbidden word #${i + 1}`); });
  }
  assert.deepEqual(hits, [], "Privacy guard failed:\n" + hits.join("\n"));
});

test("privacy guard: no secrets or env values", () => {
  const patterns = [/sk-[A-Za-z0-9]{20,}/, /AKIA[0-9A-Z]{16}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /ghp_[A-Za-z0-9]{30,}/, /xox[bp]-[A-Za-z0-9-]{10,}/, /sk_live_[A-Za-z0-9]{10,}/, /eyJhbGciOi[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/];
  for (const f of files.filter((x) => TEXT.has(extname(x)))) {
    const t = read(f);
    for (const p of patterns) assert.doesNotMatch(t, p, `${rel(f)} looks like it contains a secret`);
  }
  assert.ok(!files.some((f) => /(^|\/)\.env/.test(rel(f))), ".env file committed");
});

test("repo stays light (under 6 MB)", () => {
  const bytes = files.reduce((n, f) => n + statSync(f).size, 0);
  assert.ok(bytes < 6 * 1024 * 1024, `${(bytes / 1048576).toFixed(2)} MB`);
});
