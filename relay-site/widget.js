/* Relay website widget: <script src="https://YOUR-SITE/widget.js" data-agent="AGENT_ID" async></script> */
(function () {
  var s = document.currentScript; if (!s) return;
  var id = s.getAttribute("data-agent"); if (!id) return;
  var origin; try { origin = new URL(s.src).origin; } catch (e) { return; }
  var API = origin + "/api/agent-chat";
  fetch(API + "?agent=" + encodeURIComponent(id)).then(function (r) { return r.json(); })
    .then(function (c) { if (!c.error) boot(c); }).catch(function () {});

  function boot(c) {
    var col = /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : "#f3701e";
    function L(h) { var k = [1, 3, 5].map(function (i) { var v = parseInt(h.substr(i, 2), 16) / 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * k[0] + .7152 * k[1] + .0722 * k[2]; }
    var fg = (1.05 / (L(col) + .05)) > ((L(col) + .05) / (L("#1a1a1a") + .05)) ? "#fff" : "#1a1a1a";
    var host = document.createElement("div"); document.body.appendChild(host);
    var sh = host.attachShadow({ mode: "open" }), hist = [], cid = "", pass = null, owned = 0, timer = null, busy = false;
    try { cid = sessionStorage.getItem("relay_cid") || ""; } catch (e) {}
    if (!cid) { cid = Math.random().toString(36).slice(2, 12); try { sessionStorage.setItem("relay_cid", cid); } catch (e) {} }
    sh.innerHTML = '<style>*{box-sizing:border-box;font-family:system-ui,-apple-system,Segoe UI,sans-serif}' +
      '.fab{position:fixed;right:20px;bottom:calc(20px + env(safe-area-inset-bottom,0px));width:56px;height:56px;border-radius:50%;border:0;background:' + col + ';color:' + fg + ';cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.25);font-size:24px;z-index:2147483000}' +
      '.p{position:fixed;right:20px;bottom:calc(88px + env(safe-area-inset-bottom,0px));width:360px;height:min(560px,calc(100vh - 110px));height:min(560px,calc(100svh - 110px));background:#fff;color:#1a1a1a;border-radius:18px;box-shadow:0 16px 48px rgba(0,0,0,.28);display:none;flex-direction:column;overflow:hidden;z-index:2147483000}.p.o{display:flex}' +
      '.h{background:' + col + ';color:' + fg + ';padding:14px 16px;font-weight:600;display:flex;justify-content:space-between;align-items:center}.h button{background:none;border:0;color:' + fg + ';font-size:18px;cursor:pointer;padding:0 4px}' +
      '.m{flex:1;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:8px}.b{max-width:85%;padding:9px 13px;border-radius:14px;font-size:14px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere}' +
      '.a{background:#f1efea;align-self:flex-start}.t{background:#e8d8c9;align-self:flex-start}.u{background:' + col + ';color:' + fg + ';align-self:flex-end}' +
      '.f{display:flex;gap:8px;padding:10px;border-top:1px solid #eee}.f input{flex:1;min-width:0;font-size:16px;border:1px solid #ddd;border-radius:12px;padding:10px}.f button{border:0;border-radius:12px;background:' + col + ';color:' + fg + ';padding:0 16px;cursor:pointer}' +
      '.x{font-size:11px;text-align:center;color:#999;padding:0 0 8px}' +
      '@media(max-width:480px){.p{inset:0;width:auto;height:auto;border-radius:0}.h{padding-top:calc(14px + env(safe-area-inset-top,0px))}.f{padding-bottom:calc(10px + env(safe-area-inset-bottom,0px))}}' +
      '.w{display:contents}.side{display:none}.chips{display:none;flex-wrap:wrap;gap:6px;padding:0 10px 8px}.chips button{border:1px solid #ddd;background:#fff;color:#1a1a1a;border-radius:999px;padding:7px 12px;font-size:13px;cursor:pointer;text-align:left}' +
      '.in .fab,.in .h button{display:none}.in .p{display:flex;inset:0;width:auto;height:auto;border-radius:16px;box-shadow:none;border:1px solid #e6e2dc}.in .chips{display:flex}' +
      '.in.wide .p{display:grid;grid-template-columns:minmax(220px,32%) minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto auto auto}.in.wide .h{display:none}.in.wide .side{display:flex;grid-column:1;grid-row:1/-1;flex-direction:column;gap:10px;padding:24px;overflow:auto;background:' + col + ';color:' + fg + '}.side b{font-size:22px}.side p{margin:0;font-size:14px;line-height:1.5}' +
      '.in.wide .m,.in.wide .chips,.in.wide .f,.in.wide .x{grid-column:2}.in.wide .side .chips{display:flex;flex-direction:column;padding:8px 0 0}.in.wide .p>.chips{display:none}' +
      '@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}</style>' +
      '<div class="w"><button class="fab" type="button" aria-label="Open chat" aria-expanded="false">💬</button>' +
      '<div class="p" role="dialog" aria-label="Chat">' +
      '<div class="h"><span></span><button type="button" aria-label="Close chat">✕</button></div>' +
      '<div class="side"><b></b><p></p><div class="chips"></div></div>' +
      '<div class="m" role="log" aria-live="polite" aria-label="Conversation"></div>' +
      '<div class="chips"></div>' +
      '<div class="f"><input placeholder="Type your message…" aria-label="Message"><button type="button">Send</button></div>' +
      '<div class="x">Powered by Relay</div></div></div>';
    var q = function (x) { return sh.querySelector(x); },
      panel = q(".p"), box = q(".m"), inp = q(".f input"),
      fab = q(".fab"), closeBtn = q(".h button"), sendBtn = q(".f button");
    q(".h span").textContent = c.name || "Chat";
    function add(t, cls) { var d = document.createElement("div"); d.className = "b " + cls; d.textContent = t; box.appendChild(d); box.scrollTop = box.scrollHeight; return d; }
    add(c.welcome || "Hi! How can I help?", "a");
    var json = { "content-type": "application/json" };
    async function solve(ch) {
      if (!(typeof crypto !== "undefined" && crypto.subtle)) throw new Error("crypto");
      var enc = new TextEncoder(), n = 0;
      for (;;) {
        var a = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(ch.nonce + ":" + n)));
        if (((a[0] << 12) | (a[1] << 4) | (a[2] >> 4)) < Math.pow(2, 20 - ch.bits)) return n;
        if (++n % 2000 === 0) await new Promise(function (r) { setTimeout(r, 0); });
        if (n > 5000000) throw new Error("pow");
      }
    }
    async function ensurePass(force) {
      if (pass && !force) return pass;
      var ch = await (await fetch(API + "?agent=" + id + "&pow=1")).json(), n = await solve(ch);
      var r = await fetch(API, { method: "POST", headers: json, body: JSON.stringify({ agent: id, solve: { nonce: ch.nonce, ts: ch.ts, bits: ch.bits, sig: ch.sig, counter: n } }) }), d = await r.json();
      if (!r.ok) throw new Error(d.error || "verify"); pass = d.pass; return pass;
    }
    async function post(payload) {
      await ensurePass(); payload.agent = id; payload.cid = cid; payload.pass = pass;
      var r = await fetch(API, { method: "POST", headers: json, body: JSON.stringify(payload) }), d = await r.json();
      if (r.status === 401 && d.needPow) { await ensurePass(true); payload.pass = pass; r = await fetch(API, { method: "POST", headers: json, body: JSON.stringify(payload) }); d = await r.json(); }
      return { ok: r.ok, d: d };
    }
    function poll() {
      if (timer) return;
      timer = setInterval(async function () {
        if (document.hidden) return;
        try {
          var d = await (await fetch(API + "?agent=" + id + "&cid=" + cid + "&after=" + owned)).json();
          (d.owner || []).forEach(function (t) { add(t, "t"); });
          if (typeof d.total === "number") owned = d.total;
        } catch (e) {}
      }, 8000);
      setTimeout(function () { clearInterval(timer); timer = null; }, 3600000);
    }
    function openPanel(open) {
      panel.classList.toggle("o", open);
      fab.setAttribute("aria-expanded", open ? "true" : "false");
      fab.setAttribute("aria-label", open ? "Close chat" : "Open chat");
      if (open) { inp.focus(); ensurePass().catch(function () {}); }
    }
    fab.onclick = function () { openPanel(!panel.classList.contains("o")); };
    closeBtn.onclick = function () { openPanel(false); };
    panel.addEventListener("keydown", function (e) { if (e.key === "Escape") openPanel(false); });
    async function send() {
      var t = inp.value.trim(); if (!t || busy) return; busy = true; inp.value = ""; hist.push({ role: "user", content: t }); add(t, "u");
      var w = add("…", "a");
      try {
        var x = await post({ messages: hist });
        if (!x.ok) { hist.pop(); w.textContent = x.d.error || "Something went wrong."; }
        else {
          hist.push({ role: "assistant", content: x.d.text || "" }); w.textContent = x.d.text || "…";
          if (x.d.handoff || x.d.human) poll();
          if (x.d.handoff) {
            var d = add("A person will follow up. Leave your email or phone:", "a");
            var i2 = document.createElement("input");
            i2.type = "text"; i2.inputMode = "email"; i2.autocomplete = "email";
            i2.placeholder = "Email or phone"; i2.setAttribute("aria-label", "Email or phone");
            i2.style.cssText = "margin-top:6px;width:100%;font-size:16px;border:1px solid #ddd;border-radius:10px;padding:8px";
            var b2 = document.createElement("button"); b2.type = "button"; b2.textContent = "Send";
            b2.style.cssText = "margin-top:6px;border:0;border-radius:10px;background:" + col + ";color:" + fg + ";padding:8px 14px;cursor:pointer";
            var done = false;
            async function submitContact() {
              if (done) return; var v = i2.value.trim(); if (!v) return; done = true; b2.disabled = true;
              try { var cx = await post({ contact: v }); if (!cx.ok) throw new Error("rejected"); d.textContent = "Thanks, we’ll be in touch."; }
              catch (e) { done = false; b2.disabled = false; d.firstChild.nodeValue = "Couldn’t send. Please try again. Leave your email or phone:"; }
            }
            i2.onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); submitContact(); } };
            b2.onclick = submitContact;
            d.appendChild(i2); d.appendChild(b2);
          }
        }
      } catch (e) { hist.pop(); w.textContent = "I couldn’t connect. Please try again."; }
      busy = false;
    }
    sendBtn.onclick = send; inp.onkeydown = function (e) { if (e.key === "Enter") send(); };
    q(".side b").textContent = c.name || "Chat"; q(".side p").textContent = c.welcome || "Hi! How can I help?";
    sh.querySelectorAll(".chips").forEach(function (row) {
      ["What services do you offer?", "What are your prices?", "How do I contact you?"].forEach(function (t) {
        var b = document.createElement("button"); b.type = "button"; b.textContent = t;
        b.onclick = function () { if (busy) return; inp.value = t; send(); }; row.appendChild(b);
      });
    });
    // Inside an iframe that is big enough, fill it instead of showing a bubble. data-layout="bubble" keeps the bubble.
    var wrap = q(".w"), framed = window.self !== window.top && s.getAttribute("data-layout") !== "bubble";
    function fit() {
      var on = framed && window.innerWidth >= 280 && window.innerHeight >= 360;
      wrap.classList.toggle("in", on); wrap.classList.toggle("wide", on && window.innerWidth >= 700);
    }
    window.addEventListener("resize", fit); fit();
  }
})();
