/* GET /api/file?k=<key>&s=<signature>
   The download links in the quote-request email point here. The bucket stays
   private: a valid signature is exchanged for a storage address that works for
   15 minutes. Links stop working when the file is deleted from the bucket. */
"use strict";
const { config, presign } = require("./_lib/r2");
const { verify } = require("./_lib/guard");

module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex");
  res.setHeader("Referrer-Policy", "no-referrer");
  const cfg = config();
  const key = String((req.query && req.query.k) || "");
  if (!cfg) return res.status(503).send("File storage is not connected.");
  /* the plain-text copy of the email shows & as &amp; */
  const mark = req.query && (req.query.s || req.query["amp;s"]);
  if (!verify("file", key, mark)) return res.status(404).send("This link is not valid.");
  const name = key.split("/").pop().replace(/^\d\d-/, "");
  res.setHeader("Location", presign(cfg, "GET", key, {
    expires: 900,
    query: { "response-content-disposition": 'attachment; filename="' + name + '"' },
  }));
  return res.status(302).end();
};
