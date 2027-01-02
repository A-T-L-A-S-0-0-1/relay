// One serverless function that serves every /api/* address (vercel.json rewrites /api/* to this file, so
// sub-paths like /api/oauth/providers work too). Vercel's free plan allows at most 12 functions,
// and Relay has 20 endpoints, so they all live in server/routes and are dispatched from here.
//
// Each route is loaded through safe(). If a route file is missing or has an error, ONLY that route
// answers with a 503 (and the problem is written to the Vercel logs). All the other routes keep working,
// so login, signup and the provider buttons no longer die because of one bad file.

function safe(name, load) {
  try {
    const handler = load();
    if (typeof handler !== "function") {
      throw new Error("server/routes/" + name + " does not export a function");
    }
    return handler;
  } catch (err) {
    console.error("[routes] Could not load '" + name + "': " + (err && err.message ? err.message : err));
    return (req, res) =>
      res.status(503).json({ error: "This feature is temporarily unavailable" });
  }
}

// Keep every require() as a plain string so Vercel includes each file in the deployment.
const routes = {
  account: safe("account", () => require("../server/routes/account")),
  admin: safe("admin", () => require("../server/routes/admin")),
  agent: safe("agent", () => require("../server/routes/agent")),
  "agent-chat": safe("agent-chat", () => require("../server/routes/agent-chat")),
  billing: safe("billing", () => require("../server/routes/billing")),
  chat: safe("chat", () => require("../server/routes/chat")),
  store: safe("store", () => require("../server/routes/store")),
  checkout: safe("checkout", () => require("../server/routes/checkout")),
  claim: safe("claim", () => require("../server/routes/claim")),
  crawl: safe("crawl", () => require("../server/routes/crawl")),
  cron: safe("cron", () => require("../server/routes/cron")),
  health: safe("health", () => require("../server/routes/health")),
  inbox: safe("inbox", () => require("../server/routes/inbox")),
  knowledge: safe("knowledge", () => require("../server/routes/knowledge")),
  login: safe("login", () => require("../server/routes/login")),
  memory: safe("memory", () => require("../server/routes/memory")),
  oauth: safe("oauth", () => require("../server/routes/oauth")),
  plans: safe("plans", () => require("../server/routes/plans")),
  stats: safe("stats", () => require("../server/routes/stats")),
  trial: safe("trial", () => require("../server/routes/trial"))
};

// vercel.json sends every /api/... request here as /api/index?__p=<original path>. Restore the original address
// so the route files see the same URL they would get from a direct request.
function restoreUrl(req) {
  const u = new URL(req.url, "http://x");
  const p = u.searchParams.has("__p") ? u.searchParams.get("__p") : (req.query && req.query.__p);
  const first = u.pathname.split("/").filter(Boolean)[1];
  if (p !== undefined && p !== null && (!first || first === "index")) {
    u.searchParams.delete("__p");
    req.url = "/api/" + String(p).replace(/^\/+/, "") + u.search;
  } else if (u.searchParams.has("__p")) {
    u.searchParams.delete("__p");
    req.url = u.pathname + u.search;
  }
}

module.exports = async (req, res) => {
  restoreUrl(req);
  const name = new URL(req.url, "http://x").pathname.split("/").filter(Boolean)[1];
  const h = Object.prototype.hasOwnProperty.call(routes, name) ? routes[name] : null;
  if (!h) return res.status(404).json({ error: "Not found" });
  try {
    return await h(req, res);
  } catch (err) {
    console.error("[routes] Error in '" + name + "': " + (err && err.stack ? err.stack : err));
    if (!res.headersSent) res.status(500).json({ error: "Something went wrong. Please try again." });
  }
};
