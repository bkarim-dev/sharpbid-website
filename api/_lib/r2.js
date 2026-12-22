/* Cloudflare R2 over its S3 API, with no dependencies.
   Everything here runs on the server only. The keys come from environment
   variables set in the hosting dashboard and never reach the browser. */
"use strict";
const crypto = require("crypto");

/* R2_ENDPOINT is only for the local test (tools/upload-check.js). */
function config() {
  const e = process.env;
  if (!e.R2_BUCKET || !e.R2_ACCESS_KEY_ID || !e.R2_SECRET_ACCESS_KEY) return null;
  if (!e.R2_ACCOUNT_ID && !e.R2_ENDPOINT) return null;
  return {
    endpoint: (e.R2_ENDPOINT || "https://" + e.R2_ACCOUNT_ID + ".r2.cloudflarestorage.com").replace(/\/$/, ""),
    bucket: e.R2_BUCKET,
    keyId: e.R2_ACCESS_KEY_ID,
    secret: e.R2_SECRET_ACCESS_KEY,
  };
}

const hmac = (key, text) => crypto.createHmac("sha256", key).update(text).digest();
const sha256 = (text) => crypto.createHash("sha256").update(text).digest("hex");
/* RFC 3986, which is stricter than encodeURIComponent */
const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());

/* AWS Signature Version 4 in the query string. Any header passed in is part of
   the signature, so a PUT signed for 84 MB cannot be used to store 5 GB. */
function presign(cfg, method, key, opts) {
  opts = opts || {};
  const url = new URL(cfg.endpoint);
  const now = opts.now || new Date();
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const scope = stamp.slice(0, 8) + "/auto/s3/aws4_request";

  const headers = Object.assign({ host: url.host }, opts.headers);
  const names = Object.keys(headers).map((h) => h.toLowerCase()).sort();
  const byName = {};
  Object.keys(headers).forEach((h) => { byName[h.toLowerCase()] = String(headers[h]).trim(); });

  const query = Object.assign({
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": cfg.keyId + "/" + scope,
    "X-Amz-Date": stamp,
    "X-Amz-Expires": String(opts.expires || 900),
    "X-Amz-SignedHeaders": names.join(";"),
  }, opts.query);
  const qs = Object.keys(query).sort().map((k) => enc(k) + "=" + enc(query[k])).join("&");

  const path = "/" + enc(cfg.bucket) + "/" + key.split("/").map(enc).join("/");
  const canonical = [method, path, qs, names.map((n) => n + ":" + byName[n] + "\n").join(""), names.join(";"), "UNSIGNED-PAYLOAD"].join("\n");
  const toSign = ["AWS4-HMAC-SHA256", stamp, scope, sha256(canonical)].join("\n");
  const signing = hmac(hmac(hmac(hmac("AWS4" + cfg.secret, stamp.slice(0, 8)), "auto"), "s3"), "aws4_request");
  const signature = crypto.createHmac("sha256", signing).update(toSign).digest("hex");
  return cfg.endpoint + path + "?" + qs + "&X-Amz-Signature=" + signature;
}

module.exports = { config, presign };
