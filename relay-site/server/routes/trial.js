// Starts a 14-day free trial with just an email. No card: it is only asked for if the customer chooses to continue.
const crypto = require("crypto");
const { cmd } = require("../../lib/kv");
const { PLANS } = require("../../lib/plans");
const { th, createAccount } = require("../../lib/pay");
const { send, T } = require("../../lib/mail");
const TRIAL_CAP = 100; // conversations a card-free trial can use
module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const b = req.body || {};
    const canMail = !!(process.env.BREVO_API_KEY || process.env.RESEND_API_KEY);
    let verified = false;
    if (b.verify) {   // the link from the confirmation email
      const pend = JSON.parse(await cmd("GET", "pend:" + String(b.verify).slice(0, 64)) || "null");
      if (!pend) return res.status(400).json({ error: "That link has expired. Please start your trial again." });
      Object.assign(b, pend, { consent: true }); verified = true;
    }
    const plan = String(b.plan || ""), email = String(b.email || "").trim().toLowerCase(), p = PLANS[plan];
    if (!p || !p.price) return res.status(400).json({ error: "Unknown plan." });
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 120) return res.status(400).json({ error: "Please enter a valid email." });
    if (b.consent !== true) return res.status(400).json({ error: "Please tick the box to accept the terms." });
    const ip = crypto.createHash("sha256").update(String(req.headers["x-forwarded-for"] || "x").split(",")[0].trim()).digest("hex").slice(0, 16);
    const k = "trl:" + ip + ":" + new Date().toISOString().slice(0, 10), n = await cmd("INCR", k);
    if (n === 1) await cmd("EXPIRE", k, 90000);
    if (!verified && n > 3) return res.status(429).json({ error: "Too many trials from this connection today. Please try again tomorrow." });
    if (await cmd("GET", "trial:" + th(email)) || await cmd("GET", "free:" + th(email))) return res.status(409).json({ error: "This email has already used a free trial." });
    const site = "https://" + (req.headers["x-forwarded-host"] || req.headers.host);
    if (canMail && !verified) {
      const token = crypto.randomBytes(24).toString("hex");
      await cmd("SET", "pend:" + token, JSON.stringify({ plan, email }), "EX", 86400);
      const v = T.verify(site + "/?verify=" + token);
      if (!await send(email, v[0], v[1])) return res.status(502).json({ error: "We couldn’t send the email. Please try again." });
      return res.json({ check: true });
    }
    const { code, rec } = await createAccount({ email, plan, token: "", last4: "", site });
    // An unproven email must not open this account through email sign-in; a confirmed one can.
    if (!verified) await cmd("DEL", "trial:" + th(email));
    await cmd("SET", "free:" + th(email), code);
    rec.cap = TRIAL_CAP; rec.confirmed = false;
    await cmd("SET", "code:" + code, JSON.stringify(rec));
    const m = T.welcome(rec, code, site, p.price); await send(email, m[0], m[1]);
    return res.json({ code, trialEnd: rec.trialEnd });
  } catch (e) { console.error(e); return res.status(500).json({ error: "Couldn’t start your trial. Please try again." }); }
};
