const { jget } = require("./store");
const { cmd } = require("./kv");
const crypto = require("crypto");
// OWNER TEST CODE. If the RELAY_TEST_CODE environment variable is set (in Vercel, never in the repo), that code signs in as a
// Premium account with no payment, so the owner can try every feature on a real store. Remove the variable to switch it off.
const FORMAT = /^RLY-[A-Z0-9]{6}-[A-Z0-9]{6}$/;
const testCode = () => { const c = String(process.env.RELAY_TEST_CODE || "").trim().toUpperCase(); return FORMAT.test(c) ? c : ""; };
const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
async function ensureTester(code) {
  const text = await cmd("GET", "code:" + code);
  if (text) return JSON.parse(text);
  const rec = { code, plan: "premium", status: "active", active: true, tester: true, email: process.env.RELAY_TEST_EMAIL || "tester@relay.invalid", site: process.env.SITE_URL || "", created: Date.now() };
  await cmd("SET", "code:" + code, JSON.stringify(rec)); await cmd("SADD", "accts", code);
  return rec;
}
// A credential is either an access code (RLY-...) or a sign-in session token (ses_...). Returns the account's access code, or null.
exports.resolve = async raw => {
  const c = String(raw || "").trim();
  if (/^ses_[a-f0-9]{32}$/i.test(c)) return (await cmd("GET", "ses:" + c.toLowerCase())) || null;
  return c ? c.toUpperCase() : "";
};
// Returns {} (nothing supplied), {error}, or {code, rec}
exports.who = async (req, bodyCode) => {
  const raw = req.headers["x-relay-code"] || bodyCode || "";
  if (!String(raw).trim()) return {};
  const code = await exports.resolve(raw);
  if (code === null) return { error: "Your session has expired. Please sign in again." };
  const tc = testCode();
  const text = tc && same(code, tc) ? JSON.stringify(await ensureTester(code)) : await cmd("GET", "code:" + code);
  const rec = text ? JSON.parse(text) : null;
  // A saved tester account only works while RELAY_TEST_CODE is still set to that exact code, so deleting the variable switches it off.
  if (rec && rec.tester && !(tc && same(code, tc))) return { error: "That access code isn’t active. Check it, or pick a plan." };
  if (rec && rec.awaiting && !rec.active && req.__allowPaused) return { code, rec };
  if (!rec || !rec.active) return { error: "That access code isn’t active. Check it, or pick a plan." };
  if (rec.until && Date.now() > rec.until) return { error: "Your plan has ended. Pick a plan to continue." };
  if (rec.exp && Date.now() > rec.exp) return { error: "Your free trial has ended. Pick a plan to keep going." };
  return { code, rec };
};
