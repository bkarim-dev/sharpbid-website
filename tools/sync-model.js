#!/usr/bin/env node
/* Write the homepage's quantities into index.html. They all come from the
   pieces in assets/home/scene.js, so the numbers are on the page before (and
   without) the 3D, and can never drift from the model. */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const HOME = path.join(ROOT, "assets", "home");
const PAGE = path.join(ROOT, "index.html");

global.window = global;
for (const f of ["three.slim.js", "scene.js"]) vm.runInThisContext(fs.readFileSync(path.join(HOME, f), "utf8"), { filename: f });
const { QTY, total } = global.MODEL;

const n = (v) => v.toLocaleString("en-CA");
const lines = Object.keys(QTY).map((k) => {
  const q = QTY[k];
  const more = q.more.map(([label, v, u]) => `<dt>${label}</dt><dd>${n(v)} ${u}</dd>`).join("");
  return `        <li data-t="${k}"><button type="button" aria-pressed="false"><span>${q.n}</span><span class="q">${n(q.v)} ${q.u}</span></button><dl>${more}</dl></li>`;
}).join("\n");

const before = fs.readFileSync(PAGE, "utf8");
const fill = (html, name, body) => {
  const re = new RegExp("(<!-- model:" + name + " -->)[\\s\\S]*?(<!-- /model:" + name + " -->)");
  if (!re.test(html)) throw new Error("index.html has no model:" + name + " marker");
  return html.replace(re, (_m, a, b) => a + body + b);
};
const after = fill(fill(before, "sum", n(total)), "lines", "\n" + lines + "\n");
if (after !== before) fs.writeFileSync(PAGE, after);
console.log("sync-model: " + n(total) + " pieces, " + Object.keys(QTY).length + " trades" + (after !== before ? ", index.html updated." : ", already up to date."));
