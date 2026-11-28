(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

  /* ---------- change notifications (the app shell listens and saves) ---------- */
  var listeners = [], ctimer = null;
  function changed(now) {
    if (restoring) return;
    clearTimeout(ctimer);
    ctimer = setTimeout(function () { listeners.forEach(function (fn) { try { fn(); } catch (e) {} }); }, now ? 0 : 800);
  }
  var restoring = false;

  /* ---------- copy ---------- */
  function copyText(text, btn) {
    function done() { if (!btn) return; var o = btn.textContent; btn.textContent = "Copied!"; setTimeout(function () { btn.textContent = o; }, 1200); }
    function fallback() {
      var t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select();
      try { document.execCommand("copy"); done(); } catch (e) { if (btn) btn.textContent = "Press and hold to copy"; }
      document.body.removeChild(t);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
  }
  $$("#pane-guide pre").forEach(function (pre) {
    var code = pre.querySelector("code"); if (!code) return;
    var b = document.createElement("button"); b.className = "copy"; b.type = "button"; b.textContent = "Copy";
    b.addEventListener("click", function () { copyText(code.textContent, b); });
    pre.appendChild(b);
  });

  /* ---------- personal details (tokens) ---------- */
  var DEFAULTS = { name: "", SHOP: "Metro Mart", I1: "Rice (1 kg)", P1: "58", I2: "Cooking oil (1 L)", P2: "95", I3: "Sugar (1 kg)", P3: "72" };
  var personal = {}, accountName = "";
  (function () { for (var k in DEFAULTS) personal[k] = DEFAULTS[k]; })();
  function subst(src) { return src.replace(/%%(SHOP|I1|P1|I2|P2|I3|P3)%%/g, function (_, k) { return esc(personal[k]); }); }
  function fillTpl() { $$(".tpl").forEach(function (el) { el.textContent = subst(el.getAttribute("data-raw") || ""); }); }
  fillTpl();

  /* ---------- labs ---------- */
  var SRC = window.WF_STEPSRC;
  var labs = [], byKey = {}, testRes = {};
  var small = window.matchMedia && window.matchMedia("(max-width: 760px)").matches;

  function initLab(el) {
    var n = el.getAttribute("data-src"), title = el.getAttribute("data-title") || "Code";
    var h = Number(el.getAttribute("data-h")) || 500, testsKey = el.getAttribute("data-tests");
    var isWork = !!el.getAttribute("data-work"), hint = el.getAttribute("data-hint") || "";
    var preview = el.classList.contains("preview");
    var head = '<div class="lab-head"><span>' + esc(title) + '</span><div class="lab-btns">' +
      '<button type="button" class="run">▶ Run</button>' +
      (isWork ? '<button type="button" class="ghost use8">Use my Step 8 code</button><button type="button" class="ghost reset">Start over</button>'
              : '<button type="button" class="ghost reset">Reset</button>') +
      '<button type="button" class="ghost copy-lab">Copy</button>' +
      '<button type="button" class="ghost tolab">Open in Code Lab ↗</button></div></div>';
    var body = '<div class="lab-body"><textarea spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" aria-label="Code editor"></textarea>' +
      '<iframe title="Result" sandbox="allow-scripts allow-forms allow-modals"></iframe></div>';
    var foot = hint ? '<p class="hint"><b>' + (isWork ? 'Saved:' : 'Challenge:') + '</b> ' + hint + '</p>' : "";
    if (testsKey) {
      foot += '<div class="tests"><button type="button" class="btn runtests">' + (testsKey === "all" ? "Run all 16 tests" : "Run checks") + '</button>' +
        '<span class="tests-msg" role="status"></span><ul class="tests-out"></ul></div>';
    }
    el.innerHTML = head + body + foot;
    var L = { el: el, n: n, ta: $("textarea", el), frame: $("iframe", el), key: isWork ? "work" : n, testsKey: testsKey, isWork: isWork, ran: false, preview: preview, title: title };
    L.frame.style.height = h + "px";
    L.ta.style.height = (small ? Math.min(h, 340) : h) + "px";
    L.fresh = function () { return subst(SRC[L.n]); };
    L.ta.value = L.fresh();
    L.run = function () { L.ran = true; L.frame.srcdoc = testsKey ? WF.wrap(L.ta.value) : L.ta.value; };
    $(".run", el).addEventListener("click", L.run);
    $(".reset", el).addEventListener("click", function () { L.ta.value = L.fresh(); L.run(); changed(); });
    $(".copy-lab", el).addEventListener("click", function () { copyText(L.ta.value, $(".copy-lab", el)); });
    $(".tolab", el).addEventListener("click", function () {
      if (api.onOpenInLab) api.onOpenInLab({ name: isWork ? "My Project" : "Step " + n + " code", code: L.ta.value });
    });
    L.ta.addEventListener("input", function () { changed(); });
    if (isWork) {
      $(".use8", el).addEventListener("click", function () {
        var s8 = byKey.step8; if (!s8) return;
        L.ta.value = s8.ta.value; L.run(); changed();
      });
    }
    if (testsKey) $(".runtests", el).addEventListener("click", function () { runChecks(L); });
    labs.push(L);
    if (n === "8" && !isWork && !preview) byKey.step8 = L;
    if (isWork) byKey.work = L;
    return L;
  }
  $$("#pane-guide .lab").forEach(initLab);

  var io = null;
  if ("IntersectionObserver" in window) {
    io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { var L = e.target._lab; if (L && !L.ran) L.run(); io.unobserve(e.target); } });
    }, { rootMargin: "300px" });
    labs.forEach(function (L) { L.el._lab = L; io.observe(L.el); });
  } else { labs.forEach(function (L) { L.run(); }); }

  /* ---------- tests ---------- */
  var workPass = null, workTotal = 0;
  function runAndWait(L) {
    return new Promise(function (resolve) {
      var done = false;
      function fin() { if (!done) { done = true; L.frame.removeEventListener("load", fin); resolve(); } }
      L.frame.addEventListener("load", fin);
      setTimeout(fin, 3500);
      L.run();
    });
  }
  function runChecks(L) {
    var btn = $(".runtests", L.el), msg = $(".tests-msg", L.el), out = $(".tests-out", L.el);
    var ids = WF.stepTests[L.testsKey];
    btn.disabled = true; out.innerHTML = ""; msg.className = "tests-msg"; msg.textContent = "Running " + ids.length + " test(s)…";
    runAndWait(L).then(function () {
      return WF.runTests(L.frame, ids, function (row) {
        var li = document.createElement("li");
        li.className = row.skip ? "skip" : (row.ok ? "ok" : "no");
        li.innerHTML = "<b>" + row.id + "</b> " + esc(row.title) + (row.skip ? " · skipped" : row.ok ? " · passed" : "") +
          (row.ok || row.skip ? "" : '<div class="why">' + esc(row.why) + "</div>");
        out.appendChild(li);
      });
    }).then(function (res) {
      btn.disabled = false;
      if (res.error) { msg.className = "tests-msg bad"; msg.textContent = res.error; return; }
      var rows = res.results, skips = rows.filter(function (r) { return r.skip; }).length;
      var pass = rows.filter(function (r) { return r.ok; }).length, total = rows.length - skips;
      var fails = total - pass;
      msg.className = "tests-msg " + (fails ? "bad" : "good");
      msg.textContent = fails ? (pass + " / " + total + " passed. Read the red notes, fix your code, Run, then check again.") : ("🎉 " + pass + " / " + total + " passed!");
      if (res.errors && res.errors.length) {
        var li = document.createElement("li"); li.className = "no";
        li.innerHTML = "<b>JS</b> Your code printed an error: " + esc(res.errors[0]) + '<div class="why">Open the line mentioned, check spelling of ids and quotes.</div>';
        out.insertBefore(li, out.firstChild);
      }
      testRes[L.key] = { pass: pass, total: total, at: Date.now() };
      if (L.isWork) { workPass = pass; workTotal = total; showBadge(pass, total); }
      updateProgress(); changed(true);
    });
  }
  function showBadge(pass, total) {
    var b = $("#badge"), s = $("#testsum");
    b.hidden = false; s.hidden = true;
    $("#bName").textContent = personal.name || accountName || "(add your name in Step 0)";
    $("#bShop").textContent = personal.SHOP;
    $("#bScore").textContent = pass + " / " + total + (pass === total ? "  ★" : "");
    $("#bDate").textContent = new Date().toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
    b.className = "badge" + (pass === total ? " gold" : "");
  }

  /* ---------- download / share ---------- */
  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "my"; }
  function workCode() { return byKey.work.ta.value; }
  function fname() { return slug(personal.SHOP) + "-order-form.html"; }
  $$("#pane-guide [data-act]").forEach(function (b) {
    b.addEventListener("click", function () {
      var act = b.getAttribute("data-act"), msg = $("#actmsg");
      try {
        if (act === "copy") { copyText(workCode(), b); msg.textContent = "Code copied. Paste it into any notes or text editor app and save it as " + fname() + "."; }
        else if (act === "download") {
          var blob = new Blob([workCode()], { type: "text/html" }), a = document.createElement("a");
          a.href = URL.createObjectURL(blob); a.download = fname(); document.body.appendChild(a); a.click();
          setTimeout(function () { URL.revokeObjectURL(a.href); document.body.removeChild(a); }, 1500);
          msg.textContent = "Downloading " + fname() + ". Look in your phone's Downloads, then open it with Chrome.";
        } else if (act === "share") {
          var file = new File([workCode()], fname(), { type: "text/html" });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            navigator.share({ files: [file], title: personal.SHOP + " order form" }).then(function () { msg.textContent = "Shared!"; }, function () { msg.textContent = "Sharing was cancelled."; });
          } else msg.textContent = "This browser cannot share files. Use Download or Copy code instead.";
        }
      } catch (e) { msg.textContent = "That did not work on this browser. Try Copy code, or take screenshots."; }
    });
  });

  /* ---------- personalise panel ---------- */
  var fields = ["pName", "pShop", "pI1", "pP1", "pI2", "pP2", "pI3", "pP3"], map = { pName: "name", pShop: "SHOP", pI1: "I1", pP1: "P1", pI2: "I2", pP2: "P2", pI3: "I3", pP3: "P3" };
  function loadFields() { fields.forEach(function (f) { $("#" + f).value = personal[map[f]]; }); }
  loadFields();
  function afterPersonal() {
    fillTpl();
    labs.forEach(function (L) { L.ta.value = L.fresh(); if (L.ran) L.run(); });
  }
  $("#pApply").addEventListener("click", function () {
    var m = $("#pmsg"), v = {};
    fields.forEach(function (f) { v[map[f]] = $("#" + f).value.trim(); });
    if (!v.SHOP) { m.textContent = "Please type a shop name."; m.className = "small bad"; return; }
    for (var i = 1; i <= 3; i++) {
      if (!v["I" + i]) { m.textContent = "Please type a name for product " + i + "."; m.className = "small bad"; return; }
      if (!/^[1-9]\d{0,2}$/.test(v["P" + i])) { m.textContent = "Price of product " + i + " must be a whole number from 1 to 999."; m.className = "small bad"; return; }
    }
    for (var k in v) personal[k] = v[k];
    afterPersonal();
    m.className = "small good"; m.textContent = "Done! All code now uses " + personal.SHOP + ".";
    changed(true);
  });
  $("#pReset").addEventListener("click", function () {
    var nm = personal.name; for (var k in DEFAULTS) personal[k] = DEFAULTS[k]; personal.name = nm;
    loadFields(); afterPersonal();
    var m = $("#pmsg"); m.className = "small good"; m.textContent = "Back to the Metro Mart example.";
    changed(true);
  });

  /* ---------- "you are done when" checklists ---------- */
  var dones = $$("#pane-guide .done input");
  dones.forEach(function (c, i) { if (!c.getAttribute("data-k")) c.setAttribute("data-k", "d" + i); c.addEventListener("change", function () { changed(); }); });

  /* ---------- checkpoints ---------- */
  var data = window.WF_CP;
  var state = {}, restorers = {};
  function norm(s) { return String(s).trim().toLowerCase().replace(/\s+/g, " ").replace(/;$/, ""); }
  function updateProgress() {
    var done = 0, score = 0, tq = 0;
    data.forEach(function (c) { var s = state[c.id]; if (s && s.checked) { done++; score += s.score; tq += s.total; } });
    $("#pfill").style.width = Math.round(done / data.length * 100) + "%";
    $("#ptext").textContent = "Checkpoints: " + done + " / " + data.length + (tq ? "  ·  " + score + "/" + tq : "") +
      (workPass !== null ? "  ·  Tests: " + workPass + "/" + workTotal : "");
  }
  function build(c) {
    var box = document.getElementById(c.id);
    var html = '<div class="kicker" style="color:#8b5200">🧠 Check your understanding</div><h2>' + c.title + '</h2>' +
      '<p class="lead">Answer on your own first. Then press <b>Check my answers</b>. Stuck? Press <b>Show answers</b> to see the answers and explanations.</p>';
    c.qs.forEach(function (q, i) {
      html += '<div class="q" data-i="' + i + '"><p class="qt">' + (i + 1) + '. ' + q.q + '</p>';
      if (q.t === "mc") {
        q.o.forEach(function (o, k) { html += '<label><input type="radio" name="' + c.id + '_' + i + '" value="' + k + '"> ' + o + '</label>'; });
      } else {
        html += '<input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Your answer" placeholder="Type your answer">';
      }
      html += '<div class="fb"></div></div>';
    });
    html += '<div class="cp-actions"><button class="btn check" type="button">Check my answers</button>' +
      '<button class="btn alt show" type="button">Show answers</button>' +
      '<button class="btn gray retry" type="button">Try again</button><span class="score"></span></div>';
    box.innerHTML = html;
    var qs = $$(".q", box);
    function clearMarks() {
      qs.forEach(function (el) {
        el.className = "q"; $(".fb", el).className = "fb"; $(".fb", el).innerHTML = "";
        $$("label", el).forEach(function (l) { l.className = ""; });
        var a = $(".ans", el); if (a) a.parentNode.removeChild(a);
      });
    }
    function value(i) {
      var el = qs[i], q = c.qs[i];
      if (q.t === "mc") { var r = $("input:checked", el); return r ? Number(r.value) : null; }
      var v = $("input[type=text]", el).value; return v.trim() === "" ? null : v;
    }
    function allValues() { return qs.map(function (_, i) { return value(i); }); }
    function isRight(i, v) { var q = c.qs[i]; return q.t === "mc" ? v === q.a : q.a.some(function (x) { return norm(x) === norm(v); }); }
    function showScore(score, n) { var s = $(".score", box); s.textContent = score + " / " + n; s.className = "score show" + (score === n ? " perfect" : ""); }
    function doCheck() {
      clearMarks();
      var score = 0, unanswered = 0;
      qs.forEach(function (el, i) {
        var q = c.qs[i], v = value(i), fb = $(".fb", el);
        if (v === null) { el.className = "q skip"; fb.className = "fb skip"; fb.textContent = "Not answered yet."; unanswered++; return; }
        if (isRight(i, v)) { score++; el.className = "q ok"; fb.className = "fb ok"; fb.innerHTML = "✔ Correct! " + q.why; }
        else { el.className = "q no"; fb.className = "fb no"; fb.innerHTML = "✘ Not quite. Think again" + (q.hint ? " — hint: " + q.hint : ".") + " (Try again, or Show answers.)"; }
      });
      showScore(score, qs.length);
      state[c.id] = { checked: unanswered === 0, score: score, total: qs.length, answers: allValues() };
      if (unanswered) { $(".score", box).textContent = score + " / " + qs.length + "  (" + unanswered + " unanswered)"; }
      updateProgress(); changed(true);
    }
    $(".check", box).addEventListener("click", doCheck);
    $(".show", box).addEventListener("click", function () {
      clearMarks();
      var score = 0;
      qs.forEach(function (el, i) {
        var q = c.qs[i], v = value(i), right = v !== null && isRight(i, v);
        if (right) score++;
        el.className = "q " + (right ? "ok" : (v === null ? "skip" : "no"));
        var ans = document.createElement("div"); ans.className = "ans";
        if (q.t === "mc") {
          $$("label", el).forEach(function (l, k) { if (k === q.a) l.className = "right"; else if (v === k) l.className = "wrong"; });
          ans.innerHTML = "<b>Answer:</b> " + q.o[q.a] + "<br>" + q.why;
        } else ans.innerHTML = "<b>Answer:</b> <code>" + q.a[0] + "</code><br>" + q.why;
        el.appendChild(ans);
      });
      showScore(score, qs.length);
      state[c.id] = { checked: true, score: score, total: qs.length, answers: allValues(), shown: true };
      updateProgress(); changed(true);
    });
    $(".retry", box).addEventListener("click", function () {
      clearMarks();
      qs.forEach(function (el) { $$("input", el).forEach(function (inp) { if (inp.type === "text") inp.value = ""; else inp.checked = false; }); });
      $(".score", box).className = "score"; delete state[c.id]; updateProgress(); changed(true);
    });
    restorers[c.id] = function (saved) {
      qs.forEach(function (el, i) {
        var a = saved.answers && saved.answers[i];
        if (a === null || a === undefined) return;
        if (c.qs[i].t === "mc") { var r = $$("input[type=radio]", el)[a]; if (r) r.checked = true; }
        else $("input[type=text]", el).value = String(a);
      });
      if (saved.checked) doCheck();
    };
  }
  data.forEach(build);
  updateProgress();

  /* ---------- public API for the app shell ---------- */
  var api = {
    onChange: function (fn) { listeners.push(fn); },
    onOpenInLab: null,
    getSrc: function (n) { return subst(SRC[String(n)]); },
    setAccount: function (name) { accountName = name || ""; if (!personal.name && accountName) { personal.name = accountName; loadFields(); } },
    getProgress: function () {
      var done = {}; dones.forEach(function (c) { done[c.getAttribute("data-k")] = !!c.checked; });
      var cps = {}; Object.keys(state).forEach(function (k) { cps[k] = state[k]; });
      var edits = {};
      labs.forEach(function (L) { if (!L.preview && L.ta.value !== L.fresh()) edits[L.key] = L.ta.value; });
      return { done: done, doneTotal: dones.length, cps: cps, tests: JSON.parse(JSON.stringify(testRes)), personal: JSON.parse(JSON.stringify(personal)), labs: edits };
    },
    applyProgress: function (p) {
      restoring = true;
      try {
        p = p || {};
        if (p.personal) { for (var k in DEFAULTS) if (typeof p.personal[k] === "string") personal[k] = p.personal[k]; }
        if (accountName && !personal.name) personal.name = accountName;
        loadFields(); afterPersonal();
        labs.forEach(function (L) { if (!L.preview && p.labs && typeof p.labs[L.key] === "string") { L.ta.value = p.labs[L.key]; if (L.ran) L.run(); } });
        dones.forEach(function (c) { c.checked = !!(p.done && p.done[c.getAttribute("data-k")]); });
        state = {}; data.forEach(function (c) { var s = p.cps && p.cps[c.id]; if (s && restorers[c.id]) { restorers[c.id](s); } });
        data.forEach(function (c) { if (!(p.cps && p.cps[c.id])) { var b = document.getElementById(c.id); if (b) { $$("input", b).forEach(function (i) { if (i.type === "text") i.value = ""; else i.checked = false; }); $$(".q", b).forEach(function (q) { q.className = "q"; $(".fb", q).innerHTML = ""; }); $(".score", b).className = "score"; } } });
        testRes = p.tests ? JSON.parse(JSON.stringify(p.tests)) : {};
        if (testRes.work) { workPass = testRes.work.pass; workTotal = testRes.work.total; showBadge(workPass, workTotal); } else { workPass = null; workTotal = 0; $("#badge").hidden = true; }
        updateProgress();
      } finally { restoring = false; }
    },
    stepsInfo: function () { return { checkpoints: data.length }; }
  };
  window.WFGuide = api;
})();
