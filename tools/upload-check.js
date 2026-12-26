#!/usr/bin/env node
/* Upload check: the quote form with the drawing upload box, end to end in a
   real browser. Runs the real API routes against a stand-in for Cloudflare R2
   that recomputes every signature and counts every byte, and a stand-in for the
   mail service. Formspree and analytics are answered locally, so no real lead
   is sent and nothing leaves the machine.
   Usage: npm run build && node tools/upload-check.js
          node tools/upload-check.js --serve   (keeps the local site running) */
"use strict";
const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "build");
const PAGES = ["/", "/monthly-plans"];
const MB = 1024 * 1024;
const KEYS = { R2_BUCKET: "drawings-test", R2_ACCESS_KEY_ID: "local-test-id", R2_SECRET_ACCESS_KEY: "local-test-only" };

/* ---------- the site, with its API routes, the way the host serves them ---------- */
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "application/javascript", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".ico": "image/x-icon" };
const site = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname.startsWith("/api/")) {
    const file = path.join(ROOT, url.pathname + ".js");
    if (!/^\/api\/[a-z]+$/.test(url.pathname) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    let raw = "";
    for await (const c of req) raw += c;
    try { req.body = raw ? JSON.parse(raw) : undefined; } catch (e) { res.writeHead(400); return res.end(); }
    req.query = Object.fromEntries(url.searchParams);
    res.status = (c) => { res.statusCode = c; return res; };
    res.json = (o) => { res.setHeader("content-type", "application/json"); res.end(JSON.stringify(o)); return res; };
    res.send = (t) => { res.end(t); return res; };
    return require(file)(req, res);
  }
  let file = path.join(OUT, url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname));
  if (!path.extname(file)) file += ".html";
  if (!file.startsWith(OUT) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});

/* ---------- stand-in for R2: private bucket, CORS rule, strict signatures ---------- */
const store = { objects: new Map(), puts: [], fail: () => false, origin: "", delay: 0 };
function signatureOk(req, url) {
  const q = [...url.searchParams].filter(([k]) => k !== "X-Amz-Signature");
  const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
  const signed = url.searchParams.get("X-Amz-SignedHeaders");
  const [id, day, region, service, end] = (url.searchParams.get("X-Amz-Credential") || "").split("/");
  if (id !== KEYS.R2_ACCESS_KEY_ID || region !== "auto") return false;
  const stamp = url.searchParams.get("X-Amz-Date");
  const born = Date.parse(stamp.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/, "$1-$2-$3T$4:$5:$6Z"));
  if (Date.now() > born + url.searchParams.get("X-Amz-Expires") * 1000) return false;
  const canonical = [req.method, url.pathname, q.map(([k, v]) => enc(k) + "=" + enc(v)).sort().join("&"),
    signed.split(";").map((h) => h + ":" + (req.headers[h] || "") + "\n").join(""), signed, "UNSIGNED-PAYLOAD"].join("\n");
  const h = (k, t) => crypto.createHmac("sha256", k).update(t).digest();
  const key = [region, service, end].reduce(h, h("AWS4" + KEYS.R2_SECRET_ACCESS_KEY, day));
  const text = ["AWS4-HMAC-SHA256", stamp, [day, region, service, end].join("/"), crypto.createHash("sha256").update(canonical).digest("hex")].join("\n");
  return crypto.createHmac("sha256", key).update(text).digest("hex") === url.searchParams.get("X-Amz-Signature");
}
const r2 = http.createServer((req, res) => {
  const url = new URL(req.url, "http://" + req.headers.host);
  if (req.headers.origin === store.origin) res.setHeader("access-control-allow-origin", store.origin);
  if (req.method === "OPTIONS") {
    res.writeHead(204, { "access-control-allow-methods": "PUT", "access-control-allow-headers": "content-type" });
    return res.end();
  }
  const key = decodeURIComponent(url.pathname.replace("/" + KEYS.R2_BUCKET + "/", ""));
  if (!signatureOk(req, url)) { req.resume(); res.writeHead(403); return res.end(); }
  if (req.method === "GET") {
    if (!store.objects.has(key)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-disposition": url.searchParams.get("response-content-disposition") || "" });
    return res.end("size " + store.objects.get(key));
  }
  let bytes = 0;
  req.on("data", (c) => { bytes += c.length; });
  req.on("end", () => setTimeout(() => {
    store.puts.push(key);
    const bad = store.fail(key);
    if (!bad) store.objects.set(key, bytes);
    res.writeHead(bad || 200);
    res.end();
  }, store.delay));
});

/* ---------- stand-in for the mail service ---------- */
const mails = [];
const mail = http.createServer(async (req, res) => {
  let raw = "";
  for await (const c of req) raw += c;
  mails.push(Object.assign(JSON.parse(raw), { key: req.headers["idempotency-key"] }));
  res.writeHead(200, { "content-type": "application/json" });
  res.end('{"id":"test"}');
});

const listen = (s, port) => new Promise((r) => s.listen(port || 0, "127.0.0.1", () => r("http://127.0.0.1:" + s.address().port)));
function connect(on, mailOn) {
  Object.keys(KEYS).forEach((k) => { if (on) process.env[k] = KEYS[k]; else delete process.env[k]; });
  if (mailOn) process.env.RESEND_API_KEY = "local-test-only"; else delete process.env.RESEND_API_KEY;
}

/* ---------- checks ---------- */
const problems = [];
let passed = 0;
function ok(name, cond, detail) {
  if (cond) { passed++; console.log("  ✓ " + name); } else { problems.push(name); console.log("  ✗ " + name + (detail === undefined ? "" : ": " + JSON.stringify(detail).slice(0, 400))); }
}

(async () => {
  const SITE = await listen(site, process.argv.includes("--serve") ? 4330 : 0);
  process.env.R2_ENDPOINT = await listen(r2);
  process.env.RESEND_ENDPOINT = await listen(mail);
  store.origin = SITE;
  connect(true, true);
  if (process.argv.includes("--serve")) { console.log("upload-check: serving " + SITE); return; }

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sb-upload-"));
  const make = (name, bytes) => { const p = path.join(tmp, name); fs.writeFileSync(p, ""); fs.truncateSync(p, bytes); return p; };
  /* a name with a dash and brackets, given to the page as data: a browser
     started without a UTF-8 locale can't open such a name from disk */
  const small = { name: "Level 2 \u2013 Plans (rev B).pdf", mimeType: "application/pdf", buffer: Buffer.alloc(3 * MB) };
  const zip = make("specs.zip", 200 * 1024);
  const big = make("Full-IFC-set.pdf", 300 * MB);
  const huge = make("too-big.pdf", 501 * MB);
  const exe = make("setup.exe", 1000);

  const { chromium } = require("playwright");
  const browser = await chromium.launch();
  let visitor = 0;
  async function open(url, opts) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 1280, height: 900 }, extraHTTPHeaders: {} }, opts));
    const leads = [];
    const state = { status: 200 };
    await ctx.route(/googletagmanager\.com|google-analytics\.com|fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
    await ctx.route(/formspree\.io/, async (r) => {
      leads.push(JSON.parse(r.request().postData() || "{}"));
      await r.fulfill({ status: state.status, contentType: "application/json", body: "{}" });
    });
    /* a new address each time, so the rate limit is only tested on purpose */
    const me = "10.0.0." + (++visitor);
    await ctx.route("**/api/**", (r) => r.continue({ headers: Object.assign(r.request().headers(), { "x-real-ip": me }) }));
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(SITE + url + "?gclid=TEST-NOT-A-REAL-CLICK", { waitUntil: "load" });
    const events = (name) => page.evaluate((n) => (window.dataLayer || []).filter((a) => a[0] === "event" && a[1] === n).map((a) => a[2]), name);
    return { ctx, page, leads, state, errors, events };
  }
  /* paths and in-memory files can't be mixed in one call, and people add files one by one anyway */
  async function choose(page, files) { for (const f of files) await page.setInputFiles("#q-files", f); }
  async function fill(page, files) {
    await page.selectOption("#q-trade", "Painting");
    if (files) await choose(page, files);
    await page.fill("#q-email", "upload-check@example.com");
  }
  const sent = (page) => page.waitForSelector(".form-ok", { state: "visible", timeout: 60000 });
  const submit = (page) => page.click("#quote-form button[type=submit]");

  for (const url of PAGES) {
    console.log(url + "  two files and one of 300 MB");
    const v = await open(url);
    await fill(v.page, [small, zip, big]);
    const t0 = Date.now();
    await submit(v.page);
    await sent(v.page);
    const lead = v.leads[0] || {};
    ok("one request sent, with a reference", v.leads.length === 1 && /^SB-[2-9A-Z]{6}$/.test(lead.reference), lead);
    ok("three files stored at full size (" + ((Date.now() - t0) / 1000).toFixed(1) + " s)", [...store.objects].filter(([k]) => k.includes(lead.reference)).map((x) => x[1]).sort((a, b) => a - b).join() === [200 * 1024, 3 * MB, 300 * MB].join());
    const link = (lead.file_1 || "").split(" ").pop();
    const got = await fetch(link);
    ok("the link in the request downloads the file", got.status === 200 && /attachment; filename="Level-2-Plans-rev-B.pdf"/.test(got.headers.get("content-disposition")) && (await got.text()) === "size " + 3 * MB, [link, got.status, got.headers.get("content-disposition")]);
    ok("a changed link is refused", (await fetch(link.replace("01-", "02-"))).status === 404);
    ok("subject and attribution kept", /^New SharpBid lead: Painting \(Google Ads\), 3 files, SB-/.test(lead._subject) && lead.source === "Google Ads" && lead.sent_from_page === url, lead._subject);
    const text = await v.page.innerText("#received");
    ok("page says received, with reference, files, email and terms", text.includes("Received.") && text.includes(lead.reference) && text.includes("specs.zip") && text.includes("upload-check@example.com") && text.includes("50% deposit"), text);
    await v.page.waitForFunction(() => /emailed you a copy/.test(document.getElementById("received-next").textContent), null, { timeout: 5000 }).catch(() => {});
    const m = mails.pop() || {};
    ok("one reply emailed, with the reference and terms", m.to && m.to[0] === "upload-check@example.com" && m.reply_to === "info@sharpbid.ca" && m.text.includes(lead.reference) && m.text.includes("Files received: 3") && m.text.includes("50% deposit") && mails.length === 0, m);
    ok("events: quote request and drawings upload, with form start left to GA4", (await v.events("form_start")).length === 0 && (await v.events("generate_lead")).length === 1 && ((await v.events("drawings_upload"))[0] || {}).files === 3, [await v.events("generate_lead"), await v.events("drawings_upload")]);
    ok("focus moves to the receipt", await v.page.evaluate(() => document.activeElement.id === "received-title"));
    ok("no script errors", !v.errors.length, v.errors);
    await v.ctx.close();
  }

  console.log("files that can't be sent");
  {
    const v = await open("/");
    await choose(v.page, [exe]);
    ok("a program is refused with a reason", (await v.page.innerText("#send-error")).includes("setup.exe is not a file type"));
    await choose(v.page, [huge]);
    ok("a 501 MB file is refused with a way forward", (await v.page.innerText("#send-error")).includes("paste a link"));
    await choose(v.page, [small, zip]);
    await v.page.click("#file-list li:first-child button");
    ok("a file can be removed", (await v.page.$$("#file-list li")).length === 1);
    await submit(v.page);
    ok("nothing is sent without a trade and an email", !v.leads.length && store.puts.length === 6, store.puts.length);
    await v.ctx.close();
  }

  console.log("a connection that drops, then recovers");
  {
    let n = 0;
    store.fail = () => (++n === 1 ? 503 : false);
    const v = await open("/");
    await fill(v.page, [small]);
    await submit(v.page);
    await sent(v.page);
    ok("retried by itself and arrived", n === 2 && v.leads.length === 1 && !!v.leads[0].file_1);
    await v.ctx.close();
  }

  console.log("a file that keeps failing");
  {
    store.fail = (k) => (k.endsWith("specs.zip") ? 403 : false);
    const v = await open("/");
    await fill(v.page, [small, zip]);
    await submit(v.page);
    await v.page.waitForSelector("#send-error:not([hidden])");
    ok("says what failed and sends nothing yet", (await v.page.innerText("#send-error")).startsWith("1 of 2 files did not go through") && !v.leads.length);
    ok("failure is counted", (await v.events("drawings_upload_failed")).length === 1);
    store.fail = () => false;
    const before = store.puts.length;
    await submit(v.page);
    await sent(v.page);
    ok("trying again sends only the missing file", store.puts.length === before + 1 && v.leads.length === 1 && !!v.leads[0].file_2);
    await v.ctx.close();

    store.fail = (k) => (k.endsWith("specs.zip") ? 403 : false);
    const w = await open("/");
    await fill(w.page, [small, zip]);
    await submit(w.page);
    await w.page.click("#send-error button");
    await sent(w.page);
    ok("or the request goes without it, and says so", /specs\.zip/.test(w.leads[0].files_not_received) && !!w.leads[0].file_1 && (await w.page.innerText("#received-warn")).includes("not the file specs.zip"));
    await w.ctx.close();
    store.fail = () => false;
  }

  console.log("the request itself fails after the upload");
  {
    const v = await open("/");
    v.state.status = 500;
    await fill(v.page, [small]);
    await submit(v.page);
    await v.page.waitForSelector("#send-error:not([hidden])");
    const before = store.puts.length;
    v.state.status = 200;
    await submit(v.page);
    await sent(v.page);
    ok("explained, and sent again without a second upload", store.puts.length === before && v.leads.length === 2 && (await v.events("generate_lead")).length === 1);
    await v.ctx.close();
  }

  console.log("no files, link only");
  {
    const v = await open("/");
    await fill(v.page);
    await v.page.click("#linkToggle");
    await v.page.fill("#q-drawings", "https://example.com/set");
    await submit(v.page);
    await sent(v.page);
    ok("link sent, no warning shown", v.leads[0].drawings_link === "https://example.com/set" && !(await v.page.isVisible("#received-warn")));
    await v.ctx.close();
  }

  console.log("storage not connected");
  {
    connect(false, false);
    process.env.VERCEL_ENV = "production";
    const v = await open("/");
    await v.page.waitForSelector("#quote-form.no-upload");
    ok("live: the box is replaced by the link field", !(await v.page.isVisible(".drop")) && (await v.page.isVisible("#q-drawings")));
    await v.ctx.close();
    process.env.VERCEL_ENV = "preview";
    const w = await open("/");
    await fill(w.page, [small]);
    await submit(w.page);
    await sent(w.page);
    ok("review copy: the request still goes and the page is honest", w.leads.length === 1 && /Level 2/.test(w.leads[0].files_not_received) && (await w.page.innerText("#received-warn")).includes("review copy"));
    await w.ctx.close();
    delete process.env.VERCEL_ENV;
    connect(true, true);
  }

  console.log("the API on its own");
  {
    const post = (p, body, h) => fetch(SITE + p, { method: "POST", headers: Object.assign({ "content-type": "application/json", origin: SITE, "x-real-ip": "10.9.9.9" }, h), body: JSON.stringify(body) });
    ok("another site can't use it", (await post("/api/uploads", { files: [] }, { origin: "https://example.com" })).status === 403 && (await post("/api/received", {}, { origin: "https://example.com" })).status === 403);
    ok("bad files are refused", (await post("/api/uploads", { files: [{ name: "a.exe", size: 1 }] })).status === 400 && (await post("/api/uploads", { files: [{ name: "a.pdf", size: 600 * MB }] })).status === 400 && (await post("/api/uploads", { files: "x" })).status === 200);
    const t = await (await post("/api/uploads", { files: [{ name: "../../a b.PDF", size: 5 }] })).json();
    ok("file names are made safe", /\/01-a-b\.pdf\?/.test(t.files[0].put), t.files[0].put.split("?")[0]);
    const wrong = await fetch(t.files[0].put, { method: "PUT", headers: { "content-type": "application/octet-stream" }, body: "more than five bytes" });
    ok("an address can't store more than it was signed for", wrong.status === 403);
    const good = { email: "second-check@example.com", ref: t.ref, receipt: t.receipt, files: 1 };
    ok("a reply needs a reference we issued", (await post("/api/received", Object.assign({}, good, { ref: "SB-AAAAAA" }))).status === 403 && (await post("/api/received", Object.assign({}, good, { email: "a@b.co, c@d.co" }))).status === 400);
    const count = mails.length;
    await post("/api/received", good);
    ok("and is sent once per reference", (await post("/api/received", good)).status === 429 && mails.length === count + 1);
    let last = 200;
    for (let i = 0; i < 20; i++) last = (await post("/api/uploads", { files: [] })).status;
    ok("a script hammering it is slowed down", last === 429);
    const leaked = JSON.stringify(t).includes(KEYS.R2_SECRET_ACCESS_KEY);
    ok("the secret never leaves the server", !leaked);
  }

  await browser.close();
  [site, r2, mail].forEach((s) => { s.closeAllConnections(); s.close(); });
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log("");
  if (problems.length) { console.error("upload-check: " + problems.length + " problem(s), " + passed + " passed"); process.exit(1); }
  console.log("upload-check: " + passed + " checks pass ✓ (no real lead sent, nothing left the machine)");
})().catch((e) => { console.error(e); process.exit(1); });
