#!/usr/bin/env node
/* Draw the homepage's still pictures (assets/home/still/) from the 3D model.
   Visitors on slow devices, or who ask for less motion, get these instead of the
   3D, so run this again whenever scene.js changes. Needs Playwright.
   Usage: node tools/home-stills.js [name ...]   (no names: all of them) */
"use strict";
const fs = require("fs");
const path = require("path");
const http = require("http");
const { chromium } = require("playwright");

const ASSETS = path.resolve(__dirname, "..", "assets");
const OUT = path.join(ASSETS, "home", "still");
const TRADES = ["concrete", "framing", "drywall", "ceilings", "flooring", "glazing", "envelope", "metals", "painting"];
const names = process.argv.slice(2).length ? process.argv.slice(2) : ["whole", "open", "night", ...TRADES];
const TYPES = { ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };
const PAGE = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/home/home.css">
<style>body{margin:0}#s{position:fixed;inset:0}canvas{display:block;width:100%;height:100%}</style>
<div id="s"><canvas id="c"></canvas></div><script src="/home/three.slim.js"></script><script src="/home/scene.js"></script>`;

(async () => {
  const server = http.createServer((q, r) => {
    const p = q.url.split("?")[0].replace(/^\/assets/, "");
    const f = path.join(ASSETS, p);
    if (p === "/") return r.writeHead(200, { "content-type": "text/html" }).end(PAGE);
    if (!fs.existsSync(f)) return r.writeHead(404).end();
    r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }).end(fs.readFileSync(f));
  }).listen(0);
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });

  for (const low of [true, false]) {
    const group = names.filter((n) => (n === "whole" || n === "night") === low);
    if (!group.length) continue;
    const page = await browser.newPage({ viewport: { width: 800, height: low ? 480 : 600 }, deviceScaleFactor: 2 });
    page.on("pageerror", (e) => { console.error(e.message); process.exitCode = 1; });
    await page.goto("http://localhost:" + server.address().port + "/");
    await page.evaluate(async () => {
      for (const f of ['800 20px "Big Shoulders"', '500 12px "IBM Plex Mono"', '400 12px "IBM Plex Mono"', '600 15px "IBM Plex Sans"', '400 15px "IBM Plex Sans"']) await document.fonts.load(f);
      const room = { night: (w, h) => [10, 6, w - 10, h - 6], whole: (w, h) => [86, 8, w - 62, h - 54], open: (w, h) => [40, 8, w - 40, h - 62] };
      window.S = MODEL.start(document.getElementById("c"), { still: true, dpr: 2, region: (n, w, h) => (room[n] || ((w, h) => [66, 10, w - 20, h - 14]))(w, h) });
    });
    for (const name of group) {
      const files = await page.evaluate((name) => {
        const zero = () => Array(16).fill(0), i = MODEL.TR.indexOf(name);
        const st = { rise: 1, open: 0, flat: 0, ghost: 0, clear: 0, go: zero(), hi: zero(), view: ["whole", null, 0], spin: 0, pickT: 0 };
        if (name === "night") Object.assign(st, { night: 1, lit: 4.2, sun: 1.6, view: ["night", null, 0] });
        if (name === "open") Object.assign(st, { open: 1, view: ["open", null, 0] });
        if (i >= 0) { st.go[i] = 1; Object.assign(st, { ghost: 1, pick: name, pickT: 1 }); }
        S.draw(st);
        const from = document.getElementById("c");
        return [1600, 1100].map((w) => {
          const to = document.createElement("canvas"), g = to.getContext("2d");
          to.width = w; to.height = Math.round(from.height * w / from.width);
          g.fillStyle = name === "night" ? "#16232B" : "#EDF0EB"; g.fillRect(0, 0, to.width, to.height);
          g.imageSmoothingQuality = "high"; g.drawImage(from, 0, 0, to.width, to.height);
          return to.toDataURL("image/webp", w === 1600 ? 0.8 : 0.78).split(",")[1];
        });
      }, name);
      files.forEach((b, k) => fs.writeFileSync(path.join(OUT, name + (k ? "-m" : "") + ".webp"), Buffer.from(b, "base64")));
      console.log("home-stills: " + name);
    }
    await page.close();
  }
  await browser.close();
  server.close();
})();
