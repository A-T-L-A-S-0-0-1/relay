// Read-only connection to a Wix store, using the owner's own API key and site ID.
const crypto = require("crypto");
const { jget, jset } = require("../../lib/store");
const { cmd } = require("../../lib/kv");
const { who } = require("../../lib/auth");
const secret = () => process.env.STORE_KEY || process.env.CRON_SECRET;
const key = () => crypto.scryptSync(secret(), "relay-store", 32);
const seal = t => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", key(), iv), d = Buffer.concat([c.update(t, "utf8"), c.final()]); return [iv, c.getAuthTag(), d].map(x => x.toString("base64")).join("."); };
const open = s => { const [iv, tag, d] = s.split(".").map(x => Buffer.from(x, "base64")), c = crypto.createDecipheriv("aes-256-gcm", key(), iv); c.setAuthTag(tag); return Buffer.concat([c.update(d), c.final()]).toString("utf8"); };
async function wix(apiKey, siteId, path, body) {
  const r = await fetch("https://www.wixapis.com" + path, { method: "POST", headers: { Authorization: apiKey, "wix-site-id": siteId, "content-type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(d.message || "Wix error " + r.status); e.status = r.status; throw e; }
  return d;
}
const cell = v => '"' + String(v == null ? "" : v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"';
const csv = rows => rows.map(r => r.map(cell).join(",")).join("\n");
async function products(k, s) {
  let list;   // newer sites use catalog V3, older ones V1
  try { list = (await wix(k, s, "/stores/v3/products/query", { fields: ["PLAIN_DESCRIPTION"], query: { cursorPaging: { limit: 100 } } })).products || []; }
  catch (e) { if (e.status === 401 || e.status === 403) throw e; list = (await wix(k, s, "/stores/v1/products/query", { query: { paging: { limit: 100 } } })).products || []; }
  return csv([["Handle", "Title", "Body (HTML)", "Image Src", "Variant Price", "Variant Inventory Qty"], ...list.map(p => {
    const inv = p.inventory || {}, st = p.stock || {};
    const out = inv.availabilityStatus === "OUT_OF_STOCK" || st.inStock === false || st.inventoryStatus === "OUT_OF_STOCK";
    const img = (p.media && (p.media.main || p.media.mainMedia)) || "";
    const price = p.actualPriceRange ? p.actualPriceRange.minValue.amount : p.price && p.price.price;
    return [p.id, p.name, p.plainDescription || p.description || "", img ? "yes" : "", price, out ? 0 : st.quantity != null ? st.quantity : ""];
  })]);
}
async function orders(k, s) {
  const d = await wix(k, s, "/ecom/v1/orders/search", { search: { cursorPaging: { limit: 100 } } }), rows = [["Order Number", "Order Date", "Item Name", "Quantity", "Item Cost"]];
  (d.orders || []).filter(o => o.status !== "CANCELED").forEach(o => (o.lineItems || []).forEach(i => rows.push([o.number, o.createdDate, (i.productName && i.productName.original) || "", i.quantity, i.price && i.price.amount])));
  return rows.length > 1 ? csv(rows) : "";   // no customer names or addresses are returned
}
module.exports = async (req, res) => {
  try {
    const a = await who(req);
    if (!a.code) return res.status(403).json({ error: a.error || "Sign in first." });
    if (!secret()) return res.status(503).json({ error: "Store connection isn’t set up on the server yet." });
    const id = "store:" + a.code;
    if (req.method === "DELETE") { await cmd("DEL", id); return res.json({ connected: false }); }
    let saved = await jget(id, null);
    if (req.method === "POST") {
      const b = req.body || {}, apiKey = String(b.apiKey || "").trim(), siteId = String(b.siteId || "").trim().toLowerCase();
      if (apiKey.length < 20 || apiKey.length > 4000 || /\s/.test(apiKey)) return res.status(400).json({ error: "Paste the whole API key." });
      if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(siteId)) return res.status(400).json({ error: "The site ID looks wrong. Copy it from your Wix dashboard address." });
      await products(apiKey, siteId);   // only save a key that works
      await jset(id, { k: seal(apiKey), s: siteId });
      return res.json({ connected: true });
    }
    if (!saved || !saved.k) return res.json({ connected: false });
    const k = open(saved.k);
    let o = "", note = "";
    const p = await products(k, saved.s);
    try { o = await orders(k, saved.s); if (!o) note = "No orders yet."; } catch (e) { note = "Orders couldn’t be read. Check the key’s eCommerce permission."; }
    return res.json({ connected: true, products: p, orders: o, note });
  } catch (e) {
    console.error(e);
    if (e.status === 401 || e.status === 403) return res.status(400).json({ error: "Wix refused that key. Check the site ID and the key’s permissions." });
    return res.status(502).json({ error: "Couldn’t read your Wix store. " + String(e.message).slice(0, 140) });
  }
};
