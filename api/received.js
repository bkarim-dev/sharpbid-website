/* POST /api/received  { email, trade, ref, receipt, files, link }
   Emails the visitor a short "received" note the moment a request is in.
   Off until RESEND_API_KEY is set; the page shows the same note either way.
   The wording is fixed here, so the route can't be used to send anyone
   somebody else's text, and it only answers a reference we just issued. */
"use strict";
const { verify, sameSite, tooMany, ip } = require("./_lib/guard");

const FROM = process.env.REPLY_FROM || "SharpBid Estimating <info@sharpbid.ca>";
const REPLY_TO = "info@sharpbid.ca";
const API = process.env.RESEND_ENDPOINT || "https://api.resend.com/emails"; /* overridden only by the local test */
const TRADES = new Set([
  "Flooring / Div 09", "Drywall & steel stud", "Acoustic ceilings (ACT)", "Painting", "Glazing / Div 08",
  "Roofing & building envelope", "Misc metals / Div 05", "Concrete / formwork", "Framing / wood-frame",
  "Division 9 interiors package", "Landscape / site works", "Material list (GC / supplier)",
  "Bid leveling / scope-gap analysis", "Other specialty trade", "GC / developer",
]);
const used = new Set();

function message(b) {
  const rows = [["Reference", b.ref]];
  if (TRADES.has(b.trade)) rows.push(["Trade", b.trade]);
  if (b.files) rows.push(["Files received", String(b.files)]);
  const next = "We will email you a fixed price and a delivery date within 4 business hours. If you accept, a 50% deposit starts the work and the balance is due on delivery.";
  const more = b.files || b.link
    ? "More drawings or an addendum? Reply to this email."
    : "We still need the drawings. Reply to this email with the set or a link to it.";
  const text = ["We have your request.", "", ...rows.map((r) => r[0] + ": " + r[1]), "", next, "", more, "", "SharpBid Estimating", "Vancouver, BC", "info@sharpbid.ca"].join("\n");
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const p = (s) => '<p style="margin:0 0 16px">' + s + "</p>";
  const html = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#16232B;max-width:34em">' +
    p("We have your request.") +
    p(rows.map((r) => r[0] + ": <strong>" + esc(r[1]) + "</strong>").join("<br>")) +
    p(next) + p(more) +
    p("SharpBid Estimating<br>Vancouver, BC<br>sharpbid<span>.</span>ca") + "</div>";
  return { subject: "Received: your quote request " + b.ref, text, html };
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  if (!sameSite(req)) return res.status(403).json({ error: "origin" });
  if (!process.env.RESEND_API_KEY) return res.status(200).json({ sent: false });

  const b = req.body || {};
  const email = String(b.email || "").trim();
  const ref = String(b.ref || "");
  const [issued, mark] = String(b.receipt || "").split(".");
  const fresh = Date.now() - Number(issued) < 12 * 3600 * 1000;
  if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]{2,}$/.test(email) || email.length > 254) return res.status(400).json({ error: "email" });
  if (!/^SB-[2-9A-Z]{6}$/.test(ref) || !fresh || !verify("receipt", ref + "." + issued, mark)) return res.status(403).json({ error: "receipt" });
  if (used.has(ref) || tooMany("mail-ip", ip(req), 6, 60) || tooMany("mail-to", email.toLowerCase(), 3, 60)) return res.status(429).json({ error: "busy" });
  used.add(ref);

  const files = Math.min(Math.max(parseInt(b.files, 10) || 0, 0), 20);
  const m = message({ ref, trade: b.trade, files, link: !!b.link });
  try {
    const r = await fetch(API, {
      method: "POST",
      headers: { Authorization: "Bearer " + process.env.RESEND_API_KEY, "Content-Type": "application/json", "Idempotency-Key": ref },
      body: JSON.stringify({ from: FROM, to: [email], reply_to: REPLY_TO, subject: m.subject, text: m.text, html: m.html }),
    });
    if (!r.ok) console.error("received: mail service answered " + r.status);
    return res.status(200).json({ sent: r.ok });
  } catch (e) {
    console.error("received: mail service unreachable");
    return res.status(200).json({ sent: false });
  }
};
