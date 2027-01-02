const { cmd } = require("../../lib/kv");
const { PLANS } = require("../../lib/plans");
const { who } = require("../../lib/auth");
const { send, T } = require("../../lib/mail");
module.exports = async (req, res) => {
  try {
    req.__allowPaused = true;
    const a = await who(req);
    if (!a.code) return res.status(403).json({ error: a.error || "Enter your access code first." });
    const r = a.rec, key = "code:" + a.code;
    if (req.method === "POST" && (req.body || {}).action === "cancel") {
      if (r.status === "canceled") return res.json({ ok: true });
      r.status = "canceled"; r.until = r.status && r.trialEnd && Date.now() < r.trialEnd ? r.trialEnd : r.nextBill;
      await cmd("SET", key, JSON.stringify(r));
      const m = T.cancelled(r, r.site || process.env.SITE_URL); await send(r.email, m[0], m[1]);
      return res.json({ ok: true });
    }
    if (req.method === "POST" && (req.body || {}).action === "confirm") {
      if (!["trial", "ended"].includes(r.status) || (r.status === "ended" && !r.awaiting)) return res.status(400).json({ error: "Nothing to confirm on this plan." });
      if (!r.token) {
        if (!process.env.FLW_SECRET_KEY) return res.status(503).json({ error: "Payment isn’t set up yet. Please check back soon." });
        const ref = "rly_" + r.plan + "_" + require("crypto").randomBytes(6).toString("hex"), host = req.headers["x-forwarded-host"] || req.headers.host;
        const amount = Number(process.env.VERIFY_AMOUNT || 1), currency = (process.env.CURRENCY || "USD").toUpperCase();
        const f = await fetch("https://api.flutterwave.com/v3/payments", { method: "POST", headers: { Authorization: "Bearer " + process.env.FLW_SECRET_KEY, "content-type": "application/json" },
          body: JSON.stringify({ tx_ref: ref, amount, currency, payment_options: "card", redirect_url: "https://" + host + "/", customer: { email: r.email },
            customizations: { title: "Continue with Relay", description: "Card check of $" + amount + ", refunded. Then $" + PLANS[r.plan].price + " per month." } }) });
        const d = await f.json();
        if (!f.ok || !d.data || !d.data.link) return res.status(500).json({ error: "Couldn’t open payment. Please try again." });
        await cmd("SET", "up:" + ref, key, "EX", 86400);
        return res.json({ link: d.data.link });
      }
      r.confirmed = true;
      if (r.status === "ended") { r.status = "trial"; r.active = true; r.awaiting = false; r.nextBill = Date.now() + 60000; r.until = r.nextBill + 3 * 864e5; }
      await cmd("SET", key, JSON.stringify(r));
      return res.json({ ok: true });
    }
    if (req.method === "POST" && (req.body || {}).action === "unconfirm") {
      r.confirmed = false; await cmd("SET", key, JSON.stringify(r)); return res.json({ ok: true });
    }
    const p = PLANS[r.plan] || {};
    return res.json({ status: r.status || "active", plan: r.plan, planName: p.name, price: p.price, trialEnd: r.trialEnd, confirmed: !!r.confirmed, awaiting: !!r.awaiting, nextBill: r.nextBill, until: r.until, mail: !!(process.env.BREVO_API_KEY || process.env.RESEND_API_KEY), last4: r.last4, email: r.email });
  } catch (e) { return res.status(500).json({ error: "Something went wrong." }); }
};
