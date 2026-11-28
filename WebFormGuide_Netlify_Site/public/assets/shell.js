/* App shell: login, tabs, saving guide progress, "Me" page. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }

  var guide = window.WFGuide, token = lsGet("wf_token"), user = null, started = false;
  var cache = { progress: null, rev: 0, dirty: false, v: 0 };
  var minutes = 0, lastInput = Date.now(), pushing = false, pushTimer = null, authLostHandler = null;

  /* ---------- network ---------- */
  function request(method, path, body) {
    var headers = { "content-type": "application/json" };
    if (token) headers.authorization = "Bearer " + token;
    return fetch(path, { method: method, headers: headers, body: body === undefined ? undefined : JSON.stringify(body) }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.error || "Something went wrong."); e.status = r.status; e.data = j; if (r.status === 401 && token && path.indexOf("/api/login") < 0) { authLost(); } throw e; }
        return j;
      });
    }, function () { var e = new Error("No internet connection."); e.status = 0; throw e; });
  }
  var net = { get: function (p) { return request("GET", p); }, put: function (p, b) { return request("PUT", p, b); }, post: function (p, b) { return request("POST", p, b); }, del: function (p) { return request("DELETE", p); } };

  /* ---------- modal ---------- */
  var ui = {
    modal: function (title, bodyHtml, buttons, onReady) {
      var ov = document.createElement("div"); ov.className = "modal-ov";
      ov.innerHTML = '<div class="modal" role="dialog" aria-modal="true"><h3>' + esc(title) + '</h3><div class="mbody">' + bodyHtml + '</div><div class="mbtns"></div></div>';
      document.body.appendChild(ov);
      function close() { ov.remove(); }
      var bx = $(".mbtns", ov);
      (buttons || []).forEach(function (b) {
        var el = document.createElement("button"); el.type = "button"; el.className = "btn " + (b.cls || "gray"); el.textContent = b.label;
        el.addEventListener("click", function () { if (!b.fn || b.fn(ov, close) !== false) close(); }); bx.appendChild(el);
      });
      ov.addEventListener("click", function (e) { if (e.target === ov) close(); });
      if (onReady) onReady($(".mbody", ov), close);
      return close;
    }
  };

  /* ---------- progress sync ---------- */
  function setSync(state) {
    var el = $("#syncpill"); if (!el) return;
    var map = { ok: ["✓ Saved", "ok"], saving: ["↻ Saving…", "wait"], offline: ["⚠ Offline: saved on this phone", "warn"], none: ["", ""] };
    el.textContent = map[state][0]; el.className = "syncpill " + map[state][1];
  }
  function mergeProgress(a, b) { // a = this phone, b = server; keeps the best of both
    a = a || {}; b = b || {};
    var out = JSON.parse(JSON.stringify(b)), k;
    out.done = out.done || {}; for (k in (a.done || {})) out.done[k] = !!(out.done[k] || a.done[k]);
    out.doneTotal = a.doneTotal || b.doneTotal;
    out.cps = out.cps || {};
    for (k in (a.cps || {})) { var x = a.cps[k], y = out.cps[k]; if (!y || (x.checked && !y.checked) || (x.checked && y.checked && (x.score || 0) >= (y.score || 0))) out.cps[k] = x; }
    out.tests = out.tests || {};
    for (k in (a.tests || {})) { var t = a.tests[k], u = out.tests[k]; if (!u || (t.pass || 0) > (u.pass || 0) || ((t.pass || 0) === (u.pass || 0) && (t.at || 0) > (u.at || 0))) out.tests[k] = t; }
    out.labs = out.labs || {}; for (k in (a.labs || {})) out.labs[k] = a.labs[k];
    if (a.personal) out.personal = a.personal;
    out.minutes = Math.max(a.minutes || 0, b.minutes || 0);
    return out;
  }
  function currentProgress() { var p = guide.getProgress(); p.minutes = Math.round(minutes * 10) / 10; return p; }
  function persistCache() { if (user) lsSet("wf_cache_" + user.username, JSON.stringify(cache)); }
  function onChange(fromGuide) {
    if (!user) return;
    cache.progress = currentProgress(); cache.dirty = true; cache.v++; persistCache(); setSync("saving");
    clearTimeout(pushTimer); pushTimer = setTimeout(push, fromGuide ? 1200 : 200);
  }
  function push() {
    if (!user || !cache.dirty) { setSync(user ? "ok" : "none"); return Promise.resolve(); }
    if (pushing) return Promise.resolve();
    pushing = true; var v0 = cache.v;
    return net.put("/api/progress", { progress: cache.progress, rev: cache.rev }).then(function (r) {
      cache.rev = r.rev; if (cache.v === v0) cache.dirty = false; persistCache();
      setSync(cache.dirty ? "saving" : "ok"); if (cache.dirty) pushTimer = setTimeout(push, 500);
    }, function (err) {
      if (err.status === 409 && err.data) {
        var merged = mergeProgress(cache.progress, err.data.progress);
        cache.rev = err.data.rev; cache.progress = merged; cache.v++; persistCache();
        guide.applyProgress(merged); pushTimer = setTimeout(push, 100); return;
      }
      setSync(err.status === 0 ? "offline" : "offline"); clearTimeout(pushTimer); pushTimer = setTimeout(push, 20000);
    }).then(function () { pushing = false; });
  }
  window.addEventListener("online", function () { if (user) push(); });
  window.addEventListener("pagehide", function () { if (user && cache.dirty && navigator.sendBeacon === undefined) return; });
  document.addEventListener("visibilitychange", function () { if (document.hidden && user && cache.dirty) { clearTimeout(pushTimer); push(); if (window.WFLab) WFLab.flush(); } });
  ["pointerdown", "keydown", "scroll", "touchstart"].forEach(function (ev) { window.addEventListener(ev, function () { lastInput = Date.now(); }, { passive: true }); });
  var ticks = 0;
  setInterval(function () {
    if (!user || document.hidden || Date.now() - lastInput > 90000) return;
    minutes += 0.25; ticks++; if (ticks % 8 === 0) onChange(false);
  }, 15000);

  /* ---------- session ---------- */
  function firstName(n) { n = String(n || "Me").trim(); var i = n.indexOf(","); if (i > 0 && n.slice(i + 1).trim()) n = n.slice(i + 1).trim(); return n.split(/\s+/)[0] || "Me"; }
  function startSession(data) {
    token = data.token || token; if (data.token) lsSet("wf_token", token);
    user = data.user; lsSet("wf_user", JSON.stringify(user));
    var saved = null; try { saved = JSON.parse(lsGet("wf_cache_" + user.username) || "null"); } catch (e) {}
    cache = { progress: null, rev: data.rev || 0, dirty: false, v: 0 };
    var initial = data.progress;
    if (saved && saved.progress) {
      if (saved.dirty) { initial = mergeProgress(saved.progress, data.progress); cache.dirty = true; }
      else if (!initial) { initial = saved.progress; cache.dirty = true; }
    }
    minutes = (initial && initial.minutes) || 0;
    guide.setAccount(user.name);
    guide.applyProgress(initial);
    cache.progress = initial || currentProgress(); persistCache();
    $("#splash").hidden = true; $("#auth").hidden = true; $("#appwrap").hidden = false;
    $("#hello").textContent = firstName(user.name);
    setSync(cache.dirty ? "saving" : "ok"); if (cache.dirty) push();
    renderMe(); updateBanner();
    if (!started) {
      started = true;
      guide.onChange(function () { onChange(true); });
      guide.onOpenInLab = function (info) { switchTab("lab"); WFLab.openFromGuide(info); };
    }
    WFLab.init({ root: $("#labroot"), net: net, ui: ui, guide: guide, username: user.username });
    switchTab(location.hash.replace("#", "") || "guide", true);
  }
  function authLost() {
    token = null; lsDel("wf_token"); user = null;
    showAuth("Please log in again.");
  }
  function logout() {
    var done = function () { token = null; lsDel("wf_token"); lsDel("wf_user"); user = null; location.hash = ""; location.reload(); };
    (cache.dirty ? push() : Promise.resolve()).then(function () { return window.WFLab ? WFLab.flush() : null; }).then(done, done);
  }

  /* ---------- tabs ---------- */
  function switchTab(name, quiet) {
    if (["guide", "lab", "me"].indexOf(name) < 0) name = "guide";
    $$(".pane").forEach(function (p) { p.hidden = p.id !== "pane-" + name; });
    $$("#tabbar [data-tab]").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-tab") === name); b.setAttribute("aria-selected", b.getAttribute("data-tab") === name); });
    if (name === "lab") setTimeout(function () { WFLab.refresh(); }, 30);
    if (name === "me") renderMe();
    if (!quiet) { try { history.replaceState(null, "", "#" + name); } catch (e) { location.hash = name; } window.scrollTo(0, 0); }
    document.body.setAttribute("data-tab", name);
  }
  $$("#tabbar [data-tab]").forEach(function (b) { b.addEventListener("click", function () { switchTab(b.getAttribute("data-tab")); }); });
  $("#syncpill").addEventListener("click", function () { if (user) { cache.dirty = true; push(); } });

  /* ---------- default-password banner ---------- */
  function updateBanner() {
    var on = !!(user && user.def);
    $("#pwBanner").hidden = !on;
    $("#pwOldLbl").textContent = on ? "Old password (your student ID)" : "Old password";
  }
  $("#pwBannerGo").addEventListener("click", function () { switchTab("me"); setTimeout(function () { try { $("#pwNew").focus(); } catch (e) {} }, 50); });

  /* ---------- Me page ---------- */
  function renderMe() {
    if (!user) return;
    var p = cache.progress || currentProgress(), cps = p.cps || {}, done = Object.keys(p.done || {}).filter(function (k) { return p.done[k]; }).length, w = (p.tests || {}).work;
    var cpDone = 0, sc = 0, tq = 0; Object.keys(cps).forEach(function (k) { if (cps[k].checked) { cpDone++; sc += cps[k].score; tq += cps[k].total; } });
    $("#meBox").innerHTML =
      '<div class="me-id"><div class="avatar">' + esc(firstName(user.name).charAt(0).toUpperCase()) + '</div><div><b>' + esc(user.name) + '</b><br><span class="small">' + esc(user.section) + ' · @' + esc(user.username) + '</span></div></div>' +
      '<div class="me-stats">' +
      '<div><b>' + done + ' / ' + (p.doneTotal || "?") + '</b><span>steps ticked</span></div>' +
      '<div><b>' + cpDone + ' / ' + (window.WF_CP || []).length + '</b><span>checkpoints' + (tq ? " · " + sc + "/" + tq : "") + '</span></div>' +
      '<div><b>' + (w ? w.pass + " / " + w.total : "–") + '</b><span>final tests</span></div>' +
      '<div><b>' + Math.round(minutes) + '</b><span>minutes learning</span></div></div>';
  }
  $("#btnLogout").addEventListener("click", logout);
  $("#btnSync").addEventListener("click", function () { cache.dirty = true; $("#meMsg").textContent = "Saving…"; push().then(function () { $("#meMsg").textContent = cache.dirty ? "Could not reach the server. Your work is safe on this phone." : "All saved to your account ✓"; }); });
  $("#btnPw").addEventListener("click", function () {
    var o = $("#pwOld").value, n = $("#pwNew").value, m = $("#pwMsg");
    if (n.length < 6) { m.textContent = "New password must be at least 6 characters."; m.className = "small bad"; return; }
    net.post("/api/password", { oldPassword: o, newPassword: n }).then(function (r) { token = r.token; lsSet("wf_token", token); user.def = false; lsSet("wf_user", JSON.stringify(user)); updateBanner(); m.textContent = "Password changed ✓. Next time log in with your new password."; m.className = "small good"; $("#pwOld").value = ""; $("#pwNew").value = ""; },
      function (e) { m.textContent = e.message; m.className = "small bad"; });
  });
  $("#btnExport").addEventListener("click", function () {
    var local = null; try { local = JSON.parse(lsGet("wf_lab_" + user.username) || "null"); } catch (e) {}
    var blob = new Blob([JSON.stringify({ user: user, progress: currentProgress(), projects: local ? local.items : {} }, null, 2)], { type: "application/json" }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = user.username + "-my-work.json"; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  });

  /* ---------- auth screen ---------- */
  var mode = "login", needCode = false, regOpen = true;
  function showAuth(msg) {
    $("#splash").hidden = true; $("#auth").hidden = false; $("#appwrap").hidden = true;
    $("#authMsg").textContent = msg || ""; $("#authMsg").className = "auth-msg" + (msg ? " bad" : "");
  }
  function setMode(m) {
    mode = m;
    $$("#authTabs button").forEach(function (b) { b.className = b.getAttribute("data-m") === m ? "on" : ""; });
    $$(".reg-only").forEach(function (e) { e.hidden = m !== "register" || (e.classList.contains("code-only") && !needCode); });
    $("#authGo").textContent = m === "login" ? "Log in" : "Create my account";
    $("#aPass").setAttribute("autocomplete", m === "login" ? "current-password" : "new-password");
    $("#authMsg").textContent = "";
    $("#authTabs").hidden = !regOpen;
    $("#idHint").hidden = m !== "login";
    $("#aUserLbl").textContent = m === "login" ? "Student ID (username)" : "Username (letters and numbers)";
  }
  $$("#authTabs button").forEach(function (b) { b.addEventListener("click", function () { setMode(b.getAttribute("data-m")); }); });
  $("#aShow").addEventListener("change", function () { $("#aPass").type = this.checked ? "text" : "password"; });
  $("#authForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var msg = $("#authMsg"), btn = $("#authGo"); msg.className = "auth-msg"; msg.textContent = "";
    var body = { username: $("#aUser").value.trim(), password: $("#aPass").value };
    if (mode === "register") {
      body.name = $("#aName").value.trim(); body.section = $("#aSection").value.trim(); body.classCode = $("#aCode").value.trim();
      if (!$("#aConsent").checked) { msg.className = "auth-msg bad"; msg.textContent = "Please tick the box to agree to the privacy note."; return; }
    }
    btn.disabled = true; btn.textContent = "Please wait…";
    net.post(mode === "login" ? "/api/login" : "/api/register", body).then(function (r) { btn.disabled = false; setMode(mode); startSession(r); },
      function (err) { btn.disabled = false; setMode(mode); msg.className = "auth-msg bad"; msg.textContent = err.message; });
  });

  /* ---------- boot ---------- */
  function boot() {
    net.get("/api/health").then(function (h) { needCode = !!h.setup.classCode; regOpen = h.registration !== false; if (!regOpen) mode = "login"; setMode(mode); if (!h.setup.secret) showAuth("The site is not finished being set up (AUTH_SECRET missing). Tell your instructor."); }, function () {});
    if (token) {
      net.get("/api/me").then(startSession, function (err) {
        if (err.status === 0) { // offline: use what is on this phone
          var u = null; try { u = JSON.parse(lsGet("wf_user") || "null"); } catch (e) {}
          if (u) { startSession({ user: u, progress: null, rev: 0 }); setSync("offline"); return; }
        }
        if (err.status !== 401) showAuth(err.message);
      });
    } else showAuth();
    setMode("login");
  }
  if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) { navigator.serviceWorker.register("/sw.js").catch(function () {}); }
  boot();
})();
