/* Small checks shared by the API routes: same-site calls only, a light rate
   limit, and signatures for links and receipts. */
"use strict";
const crypto = require("crypto");

function secret() {
  return process.env.R2_SECRET_ACCESS_KEY || process.env.RESEND_API_KEY || "";
}

/* purpose keeps a file link from ever being accepted as a receipt token.
   Hex, because mail apps drop a trailing - or _ when they make a link. */
function sign(purpose, text) {
  return crypto.createHmac("sha256", secret()).update(purpose + "\n" + text).digest("hex").slice(0, 40);
}

function verify(purpose, text, given) {
  if (!secret() || typeof given !== "string") return false;
  const a = Buffer.from(sign(purpose, text));
  const b = Buffer.from(given);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function sameSite(req) {
  try {
    return new URL(req.headers.origin).host === (req.headers["x-forwarded-host"] || req.headers.host);
  } catch (e) {
    return false;
  }
}

/* Per server instance, so it slows a script down rather than stopping a
   determined one. The signed file sizes are what cap storage. */
const hits = new Map();
function tooMany(bucket, id, max, minutes) {
  const now = Date.now();
  const key = bucket + ":" + id;
  const recent = (hits.get(key) || []).filter((t) => now - t < minutes * 60000);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > max;
}

function ip(req) {
  return String(req.headers["x-real-ip"] || req.headers["x-forwarded-for"] || "unknown").split(",")[0].trim();
}

module.exports = { secret, sign, verify, sameSite, tooMany, ip };
