// Social sign-in: /api/oauth/providers, /api/oauth/<provider> (start), /api/oauth/<provider>/callback, /api/oauth/me, /api/oauth/logout
const crypto = require("crypto");
const { cmd } = require("../../lib/kv");
const { jget } = require("../../lib/store");
const { PLANS } = require("../../lib/plans");
const { who } = require("../../lib/auth");

const P = {
  google: { name: "Google", auth: "https://accounts.google.com/o/oauth2/v2/auth", token: "https://oauth2.googleapis.com/token", info: "https://openidconnect.googleapis.com/v1/userinfo", scope: "openid email profile",
    map: u => ({ id: u.sub, email: u.email, verified: u.email_verified === true, name: u.name, pic: u.picture }) },
  microsoft: { name: "Microsoft", auth: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize", token: "https://login.microsoftonline.com/common/oauth2/v2.0/token", info: "https://graph.microsoft.com/oidc/userinfo", scope: "openid email profile",
    map: u => ({ id: u.sub, email: u.email, verified: false, name: u.name, pic: "" }) },   // Microsoft emails are not proof of ownership, so they never link accounts
  github: { name: "GitHub", auth: "https://github.com/login/oauth/authorize", token: "https://github.com/login/oauth/access_token", info: "https://api.github.com/user", scope: "read:user user:email",
    map: (u, extra) => { const e = (extra || []).find(x => x.primary && x.verified); return { id: String(u.id), email: e ? e.email : "", verified: !!e, name: u.name || u.login, pic: u.avatar_url }; } },
  facebook: { name: "Facebook", auth: "https://www.facebook.com/v19.0/dialog/oauth", token: "https://graph.facebook.com/v19.0/oauth/access_token", info: "https://graph.facebook.com/v19.0/me?fields=id,name,email,picture.type(large)", scope: "email public_profile",
    map: u => ({ id: u.id, email: u.email, verified: false, name: u.name, pic: u.picture && u.picture.data && u.picture.data.url }) },
  linkedin: { name: "LinkedIn", auth: "https://www.linkedin.com/oauth/v2/authorization", token: "https://www.linkedin.com/oauth/v2/accessToken", info: "https://api.linkedin.com/v2/userinfo", scope: "openid profile email",
    map: u => ({ id: u.sub, email: u.email, verified: u.email_verified === true || u.email_verified === "true", name: u.name, pic: u.picture }) },
  discord: { name: "Discord", auth: "https://discord.com/oauth2/authorize", token: "https://discord.com/api/oauth2/token", info: "https://discord.com/api/users/@me", scope: "identify email",
    map: u => ({ id: u.id, email: u.email, verified: u.verified === true, name: u.global_name || u.username, pic: u.avatar ? "https://cdn.discordapp.com/avatars/" + u.id + "/" + u.avatar + ".png" : "" }) }
};
const cred = k => ({ id: process.env[k.toUpperCase() + "_CLIENT_ID"], secret: process.env[k.toUpperCase() + "_CLIENT_SECRET"] });
const on = k => { const c = cred(k); return !!(c.id && c.secret); };
const origin = req => (process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL : "https://" + req.headers.host)).trim().replace(/\/+$/, "");
const b64u = b => b.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const cookie = (v, age) => "rly_oa=" + v + "; Path=/api/oauth; HttpOnly; Secure; SameSite=Lax; Max-Age=" + age;
const fail = (res, msg) => { res.setHeader("Set-Cookie", cookie("", 0)); res.setHeader("Cache-Control", "no-store"); res.status(302).setHeader("Location", "/login.html#error=" + encodeURIComponent(msg)); res.end(); };
const get = async (url, h) => { const r = await fetch(url, { headers: h, signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error("provider " + r.status); return r.json(); };


const mk = async (p, u) => {
  const part = () => b64u(crypto.randomBytes(6)).replace(/[^A-Za-z0-9]/g, "").toUpperCase().padEnd(6, "7").slice(0, 6);
  const code = "RLY-" + part() + "-" + part(), days = Number(process.env.TRIAL_DAYS) || 7;
  const rec = { code, plan: "basic", status: "trial", active: true, exp: Date.now() + days * 864e5, email: u.email || "", name: u.name || "", pic: u.pic || "", provider: p, created: Date.now() };
  await cmd("SET", "code:" + code, JSON.stringify(rec)); await cmd("SADD", "accts", code); return code;
};
const sess = async code => { const t = "ses_" + crypto.randomBytes(16).toString("hex"); await cmd("SET", "ses:" + t, code, "EX", 2592000); return t; };
const hit = async (key, max) => { const n = Number(await cmd("INCR", key)) || 0; if (n === 1) await cmd("EXPIRE", key, 900); return n > max; };
const scr = (pw, salt) => new Promise((ok, no) => crypto.scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 }, (e, k) => e ? no(e) : ok(k)));
const ipOf = req => String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "?";
const bad = (res, s, m) => res.status(s).json({ error: m });

async function account(p, u) {
  const ik = "oid:" + p + ":" + u.id, em = u.email && u.verified ? "em:" + u.email.toLowerCase() : "";
  let code = await cmd("GET", ik);
  if (!code && em) code = await cmd("GET", em);
  if (code && !(await cmd("GET", "code:" + code))) code = null;
  if (!code) code = await mk(p, u);
  await cmd("SET", ik, code); if (em) await cmd("SET", em, code, "NX");
  return code;
}

module.exports = async (req, res) => {
  try {
    const seg = new URL(req.url, "http://x").pathname.split("/").filter(Boolean).slice(2), q = new URL(req.url, "http://x").searchParams;
    res.setHeader("Cache-Control", "no-store");
    if (seg[0] === "providers") return res.json(Object.fromEntries(Object.keys(P).map(k => [k, { name: P[k].name, enabled: on(k) }])));
    if (seg[0] === "logout") { const t = String(req.headers["x-relay-code"] || ""); if (/^ses_[a-f0-9]{32}$/i.test(t)) await cmd("DEL", "ses:" + t.toLowerCase()); return res.json({ ok: true }); }
    if (seg[0] === "me") {
      const a = await who(req); if (!a.code) return res.status(403).json({ error: a.error || "Please sign in." });
      const r = a.rec, month = new Date().toISOString().slice(0, 7), p = PLANS[r.plan] || {};
      const n = async k => Number(await cmd("GET", k + ":" + a.code + ":" + month)) || 0;
      return res.json({ confirmed: true, name: r.name || "", email: r.email || "", pic: r.pic || "", provider: r.provider || "access code", created: r.created,
        codeHint: "RLY-••••••-" + String(a.code).slice(-6), plan: r.plan, planName: r.tester ? "Premium (test access)" : p.name, price: r.tester ? 0 : p.price, status: r.tester ? "tester" : (r.status || "active"), trialEnd: r.exp || r.trialEnd, nextBill: r.nextBill, until: r.until,
        stats: { conversations: await n("conv"), conversationLimit: p.conv, messages: await n("msg"), knowledgeDocs: (await jget("kb:" + a.code, [])).length } });
    }
    if (seg[0] === "signup" || seg[0] === "signin") {
      if (req.method !== "POST") return bad(res, 405, "Use the sign-in form.");
      const b = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
      const email = String(b.email || "").trim().toLowerCase(), pw = String(b.password || ""), ip = ipOf(req);
      if (!/^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) return bad(res, 400, "Please enter a valid email address.");
      if (seg[0] === "signup") {
        if (pw.length < 8 || pw.length > 128) return bad(res, 400, "Choose a password with at least 8 characters.");
        if (await hit("rl:up:" + ip, 10)) return bad(res, 429, "Too many attempts. Please wait a few minutes.");
        if (await cmd("GET", "pw:" + email)) return bad(res, 409, "An account with that email already exists. Try signing in.");
        const code = await mk("email", { email, name: String(b.name || "").trim().slice(0, 80) }), salt = crypto.randomBytes(16);
        await cmd("SET", "pw:" + email, JSON.stringify({ code, salt: salt.toString("hex"), hash: (await scr(pw, salt)).toString("hex") }));
        return res.json({ session: await sess(code) });
      }
      if ((await hit("rl:in:" + ip, 20)) || (await hit("rl:in:" + email, 8))) return bad(res, 429, "Too many attempts. Please wait a few minutes.");
      const raw = await cmd("GET", "pw:" + email), rec = raw ? JSON.parse(raw) : null;
      const got = await scr(pw, rec ? Buffer.from(rec.salt, "hex") : Buffer.alloc(16)), want = rec ? Buffer.from(rec.hash, "hex") : Buffer.alloc(64);
      if (!rec || !crypto.timingSafeEqual(got, want)) return bad(res, 401, "That email or password isn’t right.");
      if (!(await cmd("GET", "code:" + rec.code))) return bad(res, 401, "That email or password isn’t right.");
      return res.json({ session: await sess(rec.code) });
    }
    const k = seg[0];
    if (!Object.prototype.hasOwnProperty.call(P, k)) return res.status(404).json({ error: "Not found" });
    if (!on(k)) return fail(res, P[k].name + " sign-in isn’t switched on yet.");
    const c = cred(k), redirect = origin(req) + "/api/oauth/" + k + "/callback";
    if (seg[1] !== "callback") {
      const state = crypto.randomBytes(24).toString("hex"), ver = b64u(crypto.randomBytes(32));
      const u = new URL(P[k].auth); u.search = new URLSearchParams({ client_id: c.id, redirect_uri: redirect, response_type: "code", scope: P[k].scope, state, code_challenge: b64u(crypto.createHash("sha256").update(ver).digest()), code_challenge_method: "S256" }).toString();
      res.setHeader("Set-Cookie", cookie(state + "." + ver, 600)); res.status(302).setHeader("Location", u.toString()); return res.end();
    }
    const [st, ver] = (String((req.headers.cookie || "").match(/rly_oa=([^;]+)/)?.[1] || "")).split(".");
    if (q.get("error")) return fail(res, "Sign-in was cancelled.");
    if (!st || !ver || !same(st, q.get("state") || "") || !q.get("code")) return fail(res, "That sign-in expired. Please try again.");
    const tr = await fetch(P[k].token, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" }, signal: AbortSignal.timeout(10000),
      body: new URLSearchParams({ grant_type: "authorization_code", code: q.get("code"), redirect_uri: redirect, client_id: c.id, client_secret: c.secret, code_verifier: ver }) });
    const tok = await tr.json().catch(() => ({})); if (!tok.access_token) { console.error("[oauth]", k, "token exchange failed:", tok.error || tr.status, tok.error_description || ""); return fail(res, "We couldn’t finish signing you in with " + P[k].name + " (" + (tok.error || "http " + tr.status) + ")."); }
    const h = { Authorization: "Bearer " + tok.access_token, Accept: "application/json", "User-Agent": "relay" };
    const raw = await get(P[k].info, h), extra = k === "github" ? await get("https://api.github.com/user/emails", h).catch(() => []) : null;
    const prof = P[k].map(raw, extra); if (!prof.id) return fail(res, "We couldn’t read your profile.");
    const code = await account(k, prof), session = await sess(code);
    res.setHeader("Set-Cookie", cookie("", 0)); res.status(302).setHeader("Location", "/login.html#session=" + session); return res.end();
  } catch (e) { console.error("[oauth] error:", e && e.name, e && e.message); const why = (e && e.name ? e.name : "Error") + (e && /^provider \d+$/.test(e.message) ? ": " + e.message : ""); return fail(res, "Something went wrong (" + why + "). Please try again."); }
};
