#!/usr/bin/env node
/* Build: copy every publishable asset into build/ — no hard-coded page list.
   Copies all *.html (including subfolders), assets/, downloads/, and any
   *.txt / *.xml / *.ico / *.png at the repo root (incl. the IndexNow key file).
   Paths in SKIP_PATHS stay in the repo but are never published. */
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "build");

const SKIP_DIRS = new Set(["build", "node_modules", ".git", ".github", "tools", "partials", ".vercel"]);
const ROOT_FILE_EXT = new Set([".html", ".txt", ".xml", ".ico", ".png", ".svg", ".webmanifest"]);
const COPY_DIRS = ["assets", "downloads"];
/* Repo-relative paths kept in the repo but never published. assets/listings
   holds the listing/ad artwork (SVG sources + rendered PNGs) — source material
   for external listings, not part of the site. */
const SKIP_PATHS = new Set(["assets/listings"]);

function rmrf(p) {
  if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
}

function copyDir(src, dest, rel) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const r = rel + "/" + entry.name;
    if (SKIP_PATHS.has(r)) continue;
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d, r);
    else fs.copyFileSync(s, d);
  }
}

/* every *.html anywhere in the repo, preserving its folder (e.g. guides/foo.html) */
function collectHtml(dir, rel, acc) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    const r = rel ? rel + "/" + entry.name : entry.name;
    if (SKIP_PATHS.has(r)) continue;
    if (entry.isDirectory()) collectHtml(full, r, acc);
    else if (entry.name.endsWith(".html")) acc.push(r);
  }
  return acc;
}

rmrf(OUT);
fs.mkdirSync(OUT, { recursive: true });

let count = 0;

for (const d of COPY_DIRS) {
  const src = path.join(ROOT, d);
  if (!fs.existsSync(src)) continue;
  copyDir(src, path.join(OUT, d), d);
}

for (const rel of collectHtml(ROOT, "", [])) {
  const dest = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(path.join(ROOT, rel), dest);
  count++;
}

for (const name of fs.readdirSync(ROOT)) {
  if (SKIP_DIRS.has(name)) continue;
  const full = path.join(ROOT, name);
  if (!fs.statSync(full).isFile()) continue;
  if (name.endsWith(".html")) continue; /* already copied */
  if (!ROOT_FILE_EXT.has(path.extname(name))) continue;
  fs.copyFileSync(full, path.join(OUT, name));
}

/* Stamp every stylesheet and script a page loads with a hash of its content.
   Browsers can then keep the files for a year (see vercel.json) and still get
   the new ones the moment a page asks for a different stamp. */
const crypto = require("crypto");
const stamps = {};
function stamp(url) {
  if (!(url in stamps)) {
    const file = path.join(OUT, url);
    stamps[url] = fs.existsSync(file) ? url + "?v=" + crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex").slice(0, 10) : url;
  }
  return stamps[url];
}
for (const rel of collectHtml(ROOT, "", [])) {
  const file = path.join(OUT, rel);
  const html = fs.readFileSync(file, "utf8");
  fs.writeFileSync(file, html.replace(/(["'])(\/assets\/[^"'?\s]+\.(?:css|js))\1/g, (m, q, url) => q + stamp(url) + q));
}
console.log("build: " + Object.keys(stamps).length + " stylesheet(s) and script(s) stamped");

/* verify: every <loc> in sitemap.xml resolves to a file in build/ */
const sitemapPath = path.join(ROOT, "sitemap.xml");
const missing = [];
let urls = [];
if (fs.existsSync(sitemapPath)) {
  const xml = fs.readFileSync(sitemapPath, "utf8");
  urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  for (const url of urls) {
    let p = url.replace(/^https?:\/\/[^/]+/, "");
    if (p === "" || p === "/") p = "/index.html";
    else if (!path.extname(p)) p += ".html";
    if (!fs.existsSync(path.join(OUT, p))) missing.push(url + "  →  build" + p);
  }
}

console.log("build: " + count + " html page(s) + assets/ + downloads/ + root files → build/");
console.log("build: sitemap lists " + urls.length + " URL(s)");
if (missing.length) {
  console.error("build: MISSING from build/ —\n  " + missing.join("\n  "));
  process.exit(1);
}
console.log("build: every sitemap URL exists in build/ ✓");
