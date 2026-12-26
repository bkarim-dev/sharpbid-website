#!/usr/bin/env node
/* Render assets/og-home.jpg (1200x630): the picture that shows when the
   homepage is shared in a message, on LinkedIn or in Slack. Uses the site's own
   fonts and the still of the 3D building. Dev-only: `npm run og:home`. */
"use strict";
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const A = path.resolve(__dirname, "..", "assets");
const data = (file, type) => "data:" + type + ";base64," + fs.readFileSync(path.join(A, file)).toString("base64");
const HTML = `<!DOCTYPE html><meta charset="utf-8"><style>
@font-face{font-family:BS;font-weight:700 800;src:url(${data("fonts/big-shoulders.woff2", "font/woff2")})}
@font-face{font-family:Plex;font-weight:400 600;src:url(${data("fonts/plex-sans.woff2", "font/woff2")})}
*{margin:0;box-sizing:border-box}
body{position:relative;width:1200px;height:630px;overflow:hidden;background:#EDF0EB;color:#16232B;font-family:Plex}
img{position:absolute;right:-34px;bottom:-30px;width:800px}
.logo{position:absolute;left:56px;top:44px;font:800 50px/1 BS;letter-spacing:.02em}
.logo em{font-style:normal;background:#FFD84D;padding:2px 10px;margin-left:8px}
h1{position:absolute;left:56px;top:134px;font-size:78px;line-height:1.02;font-weight:600;letter-spacing:-.03em}
p{position:absolute;left:56px;bottom:48px;width:300px;font-size:27px;line-height:1.35;font-weight:500}
</style><img src="${data("home/still/whole.webp", "image/webp")}"><div class="logo">SHARP<em>BID</em></div>
<h1>You price the work.<br>We count it.</h1><p>Construction takeoffs across Canada,<br>from $450</p>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(HTML);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(A, "og-home.jpg"), type: "jpeg", quality: 86 });
  await browser.close();
  console.log("wrote assets/og-home.jpg");
})();
