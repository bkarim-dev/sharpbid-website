/* POST /api/uploads  { files: [{ name, size }] }
   Hands the browser one short-lived upload address per file, so drawings go
   straight to private storage and never pass through this server (which would
   cap them at a few MB). Also issues the reference number for the request.

   GET /api/uploads  says whether storage is connected, so a live page never
   shows an upload box that leads nowhere. */
"use strict";
const crypto = require("crypto");
const { config, presign } = require("./_lib/r2");
const { secret, sign, sameSite, tooMany, ip } = require("./_lib/guard");

const MB = 1024 * 1024;
const LIMITS = { files: 20, fileBytes: 500 * MB, totalBytes: 1024 * MB };
const TYPES = /\.(pdf|zip|7z|rar|dwg|dxf|dwf|dwfx|rvt|ifc|skp|png|jpe?g|heic|webp|tiff?|xlsx?|csv|docx?|xml|txt)$/i;
const TICKET_SECONDS = 6 * 3600;

function newRef() {
  const letters = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; /* no 0/O or 1/I/L */
  let s = "SB-";
  for (let i = 0; i < 6; i++) s += letters[crypto.randomInt(letters.length)];
  return s;
}

function safeName(name) {
  const dot = name.lastIndexOf(".");
  const clean = (s) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/-{2,}/g, "-").replace(/^[-.]+|[-.]+$/g, "");
  return (clean(name.slice(0, dot)).slice(0, 100) || "drawing") + "." + clean(name.slice(dot + 1)).toLowerCase();
}

module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const cfg = config();
  const live = process.env.VERCEL_ENV === "production";

  if (req.method === "GET") return res.status(200).json({ ready: !!cfg, live });
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  if (!sameSite(req)) return res.status(403).json({ error: "origin" });
  if (tooMany("uploads", ip(req), 20, 10)) return res.status(429).json({ error: "busy" });

  const files = req.body && Array.isArray(req.body.files) ? req.body.files : [];
  if (files.length > LIMITS.files) return res.status(400).json({ error: "count" });
  let total = 0;
  for (const f of files) {
    const ok = f && typeof f.name === "string" && f.name.length <= 255 && Number.isInteger(f.size) && f.size > 0;
    if (!ok) return res.status(400).json({ error: "file" });
    if (!TYPES.test(f.name)) return res.status(400).json({ error: "type", name: f.name });
    if (f.size > LIMITS.fileBytes) return res.status(400).json({ error: "size", name: f.name });
    total += f.size;
  }
  if (total > LIMITS.totalBytes) return res.status(400).json({ error: "total" });

  const ref = newRef();
  const issued = Date.now();
  const out = { ref, ready: !!cfg, live, files: [] };
  if (secret()) out.receipt = issued + "." + sign("receipt", ref + "." + issued);
  if (cfg) {
    const host = req.headers["x-forwarded-host"] || req.headers.host;
    const site = (/^(localhost|127\.)/.test(host) ? "http://" : "https://") + host;
    out.files = files.map((f, i) => {
      const key = new Date(issued).toISOString().slice(0, 7) + "/" + ref + "/" + String(i + 1).padStart(2, "0") + "-" + safeName(f.name);
      return {
        put: presign(cfg, "PUT", key, {
          expires: TICKET_SECONDS,
          headers: { "content-length": f.size, "content-type": "application/octet-stream" },
        }),
        link: site + "/api/file?k=" + encodeURIComponent(key) + "&s=" + sign("file", key),
      };
    });
  }
  return res.status(200).json(out);
};
