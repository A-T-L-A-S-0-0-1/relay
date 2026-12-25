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
    host.style.setProperty("--c", col); host.style.setProperty("--f", fg);
    sh.innerHTML = "<style>*{box-sizing:border-box;font-family:Inter,\"Segoe UI\",Roboto,Helvetica,Arial,sans-serif}.w{display:contents}.fab{position:fixed;right:20px;bottom:calc(20px + env(safe-area-inset-bottom,0px));width:58px;height:58px;border-radius:50%;border:0;background:var(--c);color:var(--f);cursor:pointer;box-shadow:0 10px 28px rgba(0,0,0,.28);font-size:24px;z-index:2147483000;transition:transform .2s}.fab:hover{transform:scale(1.07)}.p{position:fixed;right:20px;bottom:calc(90px + env(safe-area-inset-bottom,0px));width:370px;height:min(580px,calc(100vh - 112px));background:#faf8f5;color:#1c1a18;border-radius:22px;box-shadow:0 22px 60px rgba(0,0,0,.28);display:none;flex-direction:column;overflow:hidden;z-index:2147483000}.p.o{display:flex}.h{background:linear-gradient(135deg,var(--c),color-mix(in srgb,var(--c) 70%,#000));color:var(--f);padding:14px 16px;display:flex;gap:10px;align-items:center}.av{width:38px;height:38px;flex:none;border-radius:13px;background:rgba(255,255,255,.22);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:17px}.who{flex:1;min-width:0}.who span{display:block;font-weight:700}.who small{font-size:12px;opacity:.85}.who small:before{content:\"\";display:inline-block;width:7px;height:7px;border-radius:50%;background:#4ade80;margin-right:5px}.h button{background:rgba(255,255,255,.18);border:0;border-radius:10px;color:inherit;cursor:pointer;padding:7px 10px;font-size:13px}.m{flex:1;min-height:0;overflow:auto;padding:16px;display:flex;flex-direction:column;gap:9px;scroll-behavior:smooth}.b{max-width:84%;padding:11px 14px;border-radius:18px;font-size:14.5px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere;animation:in .25s ease-out;flex:none}.a{background:#fff;border:1px solid #ece7df;border-bottom-left-radius:6px;align-self:flex-start}.t{background:#fdf0e3;align-self:flex-start}.u{background:var(--c);color:var(--f);align-self:flex-end;border-bottom-right-radius:6px}.b a{color:inherit}.dots i{display:inline-block;width:6px;height:6px;margin:0 2px;border-radius:50%;background:#999;animation:bo 1s infinite}.dots i:nth-child(2){animation-delay:.15s}.dots i:nth-child(3){animation-delay:.3s}.chips{display:flex;flex-wrap:wrap;gap:7px;padding:0 14px 10px}.chips button{border:1px solid #e6e0d7;background:#fff;color:#1c1a18;border-radius:999px;padding:8px 13px;font-size:13px;cursor:pointer;text-align:left;transition:transform .18s,border-color .18s,box-shadow .18s}.chips button:hover{transform:translateY(-2px);border-color:var(--c);box-shadow:0 8px 18px -10px rgba(0,0,0,.35)}.f{display:flex;gap:8px;padding:10px 14px;background:#fff;border-top:1px solid #eee8df}.f input{flex:1;min-width:0;font-size:16px;border:1px solid #e3ddd3;border-radius:999px;padding:11px 16px;outline:none;background:#faf8f5;color:#1c1a18}.f input:focus{border-color:var(--c);box-shadow:0 0 0 3px color-mix(in srgb,var(--c) 22%,transparent)}.f button{flex:none;width:44px;height:44px;border:0;border-radius:50%;background:var(--c);color:var(--f);cursor:pointer;font-size:19px}.x{font-size:11px;text-align:center;color:#a39b90;padding:4px 0 8px;background:#fff}.side{display:none}.in .fab,.in .h .close{display:none}.in .p{display:flex;inset:0;width:auto;height:auto;border-radius:20px;box-shadow:none;border:1px solid #e8e2d9}.in.wide .p{display:grid;grid-template-columns:minmax(240px,34%) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto auto auto}.in.wide .side{display:flex;grid-column:1;grid-row:1/-1;flex-direction:column;gap:14px;padding:26px;overflow:auto;background:linear-gradient(155deg,var(--c),color-mix(in srgb,var(--c) 62%,#000));color:var(--f)}.side b{font-size:26px;line-height:1.15}.side p{margin:0;font-size:14px;line-height:1.55;opacity:.92}.side .chips{flex-direction:column;flex-wrap:nowrap;padding:6px 0 0}.side .chips button{border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.16);color:inherit;border-radius:14px;padding:13px 15px;font-size:14px;display:flex;justify-content:space-between;gap:8px}.side .chips button:after{content:\"\\2192\"}.side .chips button:hover{background:rgba(255,255,255,.28);transform:translateX(4px)}.in.wide .h,.in.wide .m,.in.wide .p>.chips,.in.wide .f,.in.wide .x{grid-column:2}.in.wide .h{background:#fff;color:#1c1a18;border-bottom:1px solid #eee8df}.in.wide .av{background:var(--c);color:var(--f)}.in.wide .h button{background:#f3efe9}@keyframes in{from{opacity:0;transform:translateY(8px)}}@keyframes bo{50%{transform:translateY(-5px)}}@media(max-width:480px){.p{inset:0;width:auto;height:auto;border-radius:0}}@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}</style><div class=\"w\"><button class=\"fab\" type=\"button\" aria-label=\"Open chat\" aria-expanded=\"false\">💬</button><div class=\"p\" role=\"dialog\" aria-label=\"Chat\"><div class=\"side\"><b></b><p></p><div class=\"chips\"></div></div><div class=\"h\"><div class=\"av\"></div><div class=\"who\"><span></span><small>Online now</small></div><button type=\"button\" class=\"new\">New chat</button><button type=\"button\" class=\"close\" aria-label=\"Close chat\">✕</button></div><div class=\"m\" role=\"log\" aria-live=\"polite\" aria-label=\"Conversation\"></div><div class=\"chips\"></div><div class=\"f\"><input placeholder=\"Type your message…\" aria-label=\"Message\"><button type=\"button\" aria-label=\"Send\">➤</button></div><div class=\"x\">Powered by Relay</div></div></div>";
    var q = function (x) { return sh.querySelector(x); },
      panel = q(".p"), box = q(".m"), inp = q(".f input"),
      fab = q(".fab"), closeBtn = q(".h .close"), sendBtn = q(".f button");
    q(".who span").textContent = c.name || "Chat"; q(".av").textContent = (c.name || "R").charAt(0).toUpperCase();
    function fill(d, t) {
      d.textContent = "";
      String(t).replace(/\*\*/g, "").split(/(https?:\/\/[^\s<>"]+[^\s<>".,)])/).forEach(function (part, i) {
        if (i % 2) { var l = document.createElement("a"); l.href = l.textContent = part; l.target = "_blank"; l.rel = "noopener noreferrer"; d.appendChild(l); }
        else d.appendChild(document.createTextNode(part));
      });
    }
    function add(t, cls) { var d = document.createElement("div"); d.className = "b " + cls; fill(d, t); box.appendChild(d); box.scrollTop = box.scrollHeight; return d; }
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
      var t = inp.value.trim(); if (!t || busy) return; q(".p>.chips").style.display = "none"; busy = true; inp.value = ""; hist.push({ role: "user", content: t }); add(t, "u");
      var w = add("", "a"); w.innerHTML = '<span class="dots" aria-label="Typing"><i></i><i></i><i></i></span>';
      try {
        var x = await post({ messages: hist });
        if (!x.ok) { hist.pop(); w.textContent = x.d.error || "Something went wrong."; }
        else {
          hist.push({ role: "assistant", content: x.d.text || "" }); fill(w, x.d.text || "…"); box.scrollTop = box.scrollHeight;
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
    q(".new").onclick = function () {
      if (busy) return;
      clearInterval(timer); timer = null; hist = []; owned = 0; box.textContent = "";
      cid = Math.random().toString(36).slice(2, 12); try { sessionStorage.setItem("relay_cid", cid); } catch (e) {}
      add(c.welcome || "Hi! How can I help?", "a"); q(".p>.chips").style.display = "";
    };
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
