/* Code Lab: a phone-friendly multi-file editor (index.html, style.css, script.js) with preview, console and cloud-saved projects. */
var WFLab = (function () {
  "use strict";
  var FILES = ["index.html", "style.css", "script.js"], MODES = { "index.html": "htmlmixed", "style.css": "css", "script.js": "javascript" };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function rid() { var c = "abcdefghijklmnopqrstuvwxyz0123456789", s = ""; for (var i = 0; i < 10; i++) s += c[Math.floor(Math.random() * c.length)]; return s; }
  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "my-page"; }

  var ctx = null, root, local, cur = null, cms = {}, activeFile = "index.html", saveTimer = null, saving = false, consoleErrors = 0, fontSize = 15;
  var els = {}, msgBound = false;

  /* ---------- templates ---------- */
  var BLANK = {
    "index.html": '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>My page</title>\n  <link rel="stylesheet" href="style.css">\n  <script src="script.js" defer></script>\n</head>\n<body>\n  <h1>Hello!</h1>\n  <p id="msg">Edit me, then press Run.</p>\n  <button id="btn">Click me</button>\n</body>\n</html>\n',
    "style.css": 'body {\n  font-family: Arial, sans-serif;\n  padding: 16px;\n}\nh1 { color: #2457c5; }\nbutton {\n  padding: 10px 16px;\n  font-size: 16px;\n}\n',
    "script.js": 'const msg = document.getElementById("msg");\nconst btn = document.getElementById("btn");\n\nbtn.addEventListener("click", function () {\n  msg.textContent = "You clicked the button!";\n  console.log("Button clicked");\n});\n'
  };
  var TEMPLATES = [
    { id: "blank", name: "Blank web page", desc: "HTML + CSS + JavaScript files, already linked", make: function () { return clone(BLANK); } },
    { id: "console", name: "JavaScript practice", desc: "Write code in script.js and read the output in the Console tab", make: function () {
      return { "index.html": '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <title>JavaScript practice</title>\n  <script src="script.js"></scr' + 'ipt>\n</head>\n<body>\n  <p>Open the <b>Console</b> tab to see the output of script.js.</p>\n</body>\n</html>\n',
        "style.css": "", "script.js": '// Variables, a function and a loop. Change them and press Run.\nconst name = "Juan";\nlet score = 80;\n\nfunction describe(points) {\n  if (points >= 75) { return "Passed"; }\n  return "Try again";\n}\n\nconsole.log("Hello, " + name + "!");\nconsole.log("Score:", score, "->", describe(score));\n\nfor (let i = 1; i <= 3; i++) {\n  console.log("Loop number " + i);\n}\n' }; } },
    { id: "discount", name: "Discount calculator", desc: "A small page with input, a button and a result", make: function () {
      return { "index.html": '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>Discount calculator</title>\n  <link rel="stylesheet" href="style.css">\n  <script src="script.js" defer></scr' + 'ipt>\n</head>\n<body>\n  <h1>Discount calculator</h1>\n  <label for="price">Price (PHP)</label>\n  <input id="price" type="number" value="1500">\n  <label for="rate">Discount (%)</label>\n  <input id="rate" type="number" value="10">\n  <button id="calc">Calculate</button>\n  <p id="result"></p>\n</body>\n</html>\n',
        "style.css": 'body { font-family: Arial, sans-serif; max-width: 420px; margin: 0 auto; padding: 16px; }\nlabel { display: block; margin-top: 12px; font-weight: bold; }\ninput { width: 100%; padding: 10px; font-size: 16px; }\nbutton { width: 100%; margin-top: 16px; padding: 12px; font-size: 18px; }\n#result { font-size: 20px; font-weight: bold; }\n',
        "script.js": 'function calculateDiscount(price, rate) {\n  return price - price * (rate / 100);\n}\n\ndocument.getElementById("calc").addEventListener("click", function () {\n  const price = Number(document.getElementById("price").value);\n  const rate = Number(document.getElementById("rate").value);\n  document.getElementById("result").textContent =\n    "You pay: PHP " + calculateDiscount(price, rate);\n});\n' }; } },
    { id: "form3", name: "Order form: Step 3 look", desc: "The form with HTML and CSS only. Add the JavaScript yourself", make: function () { return ctx.guide ? WFPreview.split(ctx.guide.getSrc(3)) : clone(BLANK); } },
    { id: "form8", name: "Order form: finished (Step 8)", desc: "The complete project, split into 3 files", make: function () { return ctx.guide ? WFPreview.split(ctx.guide.getSrc(8)) : clone(BLANK); } }
  ];
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ---------- local storage ---------- */
  function key() { return "wf_lab_" + ctx.username; }
  function loadLocal() {
    try { local = JSON.parse(localStorage.getItem(key()) || "null"); } catch (e) { local = null; }
    if (!local || typeof local !== "object" || !local.items) local = { current: null, items: {} };
  }
  function saveLocal() { try { localStorage.setItem(key(), JSON.stringify(local)); } catch (e) {} }

  /* ---------- status ---------- */
  function status(text, cls) { els.status.textContent = text; els.status.className = "la-status " + (cls || ""); }

  /* ---------- UI ---------- */
  function buildUI() {
    root.innerHTML =
      '<div class="lab-app" data-view="code">' +
      '<div class="la-bar"><select id="laProj" aria-label="My projects"></select>' +
      '<button type="button" id="laNew" class="la-btn">＋ New</button>' +
      '<button type="button" id="laSave" class="la-btn pri">Save</button>' +
      '<button type="button" id="laMore" class="la-btn" aria-expanded="false">⋯</button>' +
      '<span id="laStatus" class="la-status" role="status"></span></div>' +
      '<div class="la-more" id="laMoreBox" hidden>' +
      '<button type="button" data-m="rename">✏️ Rename</button><button type="button" data-m="dup">⧉ Duplicate</button>' +
      '<button type="button" data-m="indent">⇥ Auto-indent file</button>' +
      '<button type="button" data-m="download">⬇ Download .html</button><button type="button" data-m="share">↗ Share file</button>' +
      '<button type="button" data-m="smaller">A−</button><button type="button" data-m="bigger">A＋</button>' +
      '<button type="button" data-m="delete" class="danger">🗑 Delete</button></div>' +
      '<div class="la-views" role="tablist"><button type="button" data-v="code" class="on">Code</button><button type="button" data-v="preview">Preview</button><button type="button" data-v="console">Console <span id="laErr" class="la-badge" hidden>0</span></button></div>' +
      '<div class="la-main">' +
      '<div class="la-code"><div class="la-files">' + FILES.map(function (f) { return '<button type="button" data-f="' + f + '"' + (f === activeFile ? ' class="on"' : "") + '>' + f + '</button>'; }).join("") +
      '<button type="button" class="la-run" id="laRun">▶ Run</button></div>' +
      '<div class="la-cm" id="laCm"></div>' +
      '<div class="la-keys" id="laKeys"></div></div>' +
      '<div class="la-out"><div class="la-prev"><div class="la-ph"><b>Preview</b><button type="button" id="laRun2" class="la-btn">▶ Run</button></div><iframe id="laFrame" title="Preview" sandbox="allow-scripts allow-forms allow-modals"></iframe></div>' +
      '<div class="la-cons"><div class="la-ph"><b>Console</b><button type="button" id="laClear" class="la-btn">Clear</button></div><div class="la-lines" id="laLines"><div class="la-empty">Output of console.log(...) and error messages appear here.</div></div></div></div>' +
      '</div></div>';
    els = { status: $("#laStatus", root), sel: $("#laProj", root), frame: $("#laFrame", root), lines: $("#laLines", root), app: $(".lab-app", root), err: $("#laErr", root) };
    var cmBox = $("#laCm", root);
    FILES.forEach(function (f) {
      var holder = document.createElement("div"); holder.className = "la-cmwrap"; holder.setAttribute("data-f", f); cmBox.appendChild(holder);
      var cm = CodeMirror(holder, { value: "", mode: MODES[f], theme: "material-darker", lineNumbers: true, lineWrapping: true, tabSize: 2, indentUnit: 2,
        indentWithTabs: false, autoCloseBrackets: true, autoCloseTags: f === "index.html", matchBrackets: true, styleActiveLine: true,
        extraKeys: { Tab: function (c) { c.replaceSelection("  "); } } });
      cm.on("change", function (_, ch) { if (ch.origin !== "setValue") onEdit(); });
      cms[f] = cm;
    });
    var keys = ["<", ">", "/", "\"", "'", "=", "(", ")", "{", "}", "[", "]", ";", ":", "`", "$", "!", "&", "#", ".", "+", "-", "*", "%"];
    var kb = $("#laKeys", root);
    kb.innerHTML = '<button type="button" data-k="undo">↶</button><button type="button" data-k="redo">↷</button><button type="button" data-k="tab">Tab</button>' +
      keys.map(function (k) { return '<button type="button" data-k="' + esc(k) + '">' + esc(k) + '</button>'; }).join("");
    kb.addEventListener("mousedown", function (e) { e.preventDefault(); });
    kb.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      var cm = cms[activeFile], k = b.getAttribute("data-k");
      if (k === "undo") cm.undo(); else if (k === "redo") cm.redo(); else if (k === "tab") cm.replaceSelection("  "); else cm.replaceSelection(k);
      cm.focus();
    });
    $(".la-files", root).addEventListener("click", function (e) {
      var b = e.target.closest("button[data-f]"); if (b) showFile(b.getAttribute("data-f"));
    });
    $(".la-views", root).addEventListener("click", function (e) {
      var b = e.target.closest("button[data-v]"); if (b) setView(b.getAttribute("data-v"));
    });
    $("#laRun", root).addEventListener("click", function () { run(true); });
    $("#laRun2", root).addEventListener("click", function () { run(false); });
    $("#laClear", root).addEventListener("click", clearConsole);
    $("#laNew", root).addEventListener("click", newDialog);
    $("#laSave", root).addEventListener("click", function () { saveNow(true); });
    els.sel.addEventListener("change", function () { openProject(els.sel.value); });
    $("#laMore", root).addEventListener("click", function () { var b = $("#laMoreBox", root); b.hidden = !b.hidden; this.setAttribute("aria-expanded", String(!b.hidden)); });
    $("#laMoreBox", root).addEventListener("click", function (e) { var b = e.target.closest("button[data-m]"); if (b) moreAction(b.getAttribute("data-m")); });
    if (!msgBound) { msgBound = true; window.addEventListener("message", onConsoleMsg); }
    try { fontSize = Number(localStorage.getItem("wf_fs")) || 15; } catch (e) {}
    applyFont();
    showFile("index.html");
  }
  function applyFont() { root.style.setProperty("--lafs", fontSize + "px"); Object.keys(cms).forEach(function (f) { cms[f].refresh(); }); }
  function showFile(f) {
    activeFile = f;
    $$(".la-files button[data-f]", root).forEach(function (b) { b.className = b.getAttribute("data-f") === f ? "on" : ""; });
    $$(".la-cmwrap", root).forEach(function (w) { w.hidden = w.getAttribute("data-f") !== f; });
    cms[f].refresh();
  }
  function setView(v) {
    els.app.setAttribute("data-view", v);
    $$(".la-views button", root).forEach(function (b) { b.className = b.getAttribute("data-v") === v ? "on" : ""; });
    if (v === "console") { consoleErrors = 0; els.err.hidden = true; }
    if (v === "code") cms[activeFile].refresh();
  }

  /* ---------- run + console ---------- */
  function currentFiles() { var o = {}; FILES.forEach(function (f) { o[f] = cms[f].getValue(); }); return o; }
  function run(goPreview) {
    clearConsole();
    var r = WFPreview.buildDoc(currentFiles(), true);
    r.notes.forEach(function (n) { addLine("info", n); });
    els.frame.srcdoc = r.doc;
    if (goPreview && window.matchMedia("(max-width: 899px)").matches) setView("preview");
  }
  function clearConsole() { els.lines.innerHTML = ""; consoleErrors = 0; els.err.hidden = true; }
  function addLine(level, text) {
    var e = els.lines.querySelector(".la-empty"); if (e) e.remove();
    var d = document.createElement("div"); d.className = "la-line " + level;
    d.textContent = (level === "error" ? "✖ " : level === "warn" ? "⚠ " : level === "info" ? "ℹ " : "› ") + text;
    els.lines.appendChild(d); els.lines.scrollTop = els.lines.scrollHeight;
    if (level === "error" && els.app.getAttribute("data-view") !== "console") { consoleErrors++; els.err.textContent = consoleErrors; els.err.hidden = false; }
  }
  function onConsoleMsg(e) {
    if (!els.frame || e.source !== els.frame.contentWindow) return;
    var d = e.data; if (!d || d.__lab !== 1) return;
    addLine(["log", "info", "warn", "error"].indexOf(d.level) >= 0 ? d.level : "log", String(d.text).slice(0, 2000));
  }

  /* ---------- project handling ---------- */
  function refreshSelect() {
    var ids = Object.keys(local.items).sort(function (a, b) { return (local.items[b].updated || 0) - (local.items[a].updated || 0); });
    els.sel.innerHTML = ids.map(function (id) { return '<option value="' + id + '">' + esc(local.items[id].name) + '</option>'; }).join("");
    if (cur) els.sel.value = cur.id;
  }
  function onEdit() {
    if (!cur) return;
    var it = local.items[cur.id]; it.files = currentFiles(); it.updated = Date.now(); it.dirty = true; it.stub = false;
    saveLocal(); status("Unsaved changes…", "warn");
    clearTimeout(saveTimer); saveTimer = setTimeout(function () { saveNow(false); }, 2500);
  }
  function setFiles(files) { FILES.forEach(function (f) { cms[f].setValue(files[f] || ""); cms[f].clearHistory(); }); }

  function openProject(id) {
    var it = local.items[id]; if (!it) return;
    function show() {
      cur = it; local.current = id; saveLocal(); setFiles(it.files || BLANK); refreshSelect(); showFile("index.html"); run(false);
      status(it.dirty ? "Not saved to the cloud yet" : "Saved ✓", it.dirty ? "warn" : "ok");
    }
    if (it.stub || !it.files) {
      status("Loading…");
      ctx.net.get("/api/projects/" + id).then(function (r) { it.files = r.project.files; it.name = r.project.name; it.updated = r.project.updated; it.stub = false; saveLocal(); show(); },
        function () { status("Could not load. Check your internet.", "bad"); els.sel.value = cur ? cur.id : ""; });
    } else show();
  }
  function createProject(name, files) {
    var id = rid();
    local.items[id] = { id: id, name: name, files: files, updated: Date.now(), dirty: true };
    saveLocal(); openProject(id); saveNow(false);
  }
  function saveNow(manual) {
    clearTimeout(saveTimer);
    if (!cur) return Promise.resolve();
    var it = local.items[cur.id]; if (!it || !it.dirty) { if (manual) status("Saved ✓", "ok"); return Promise.resolve(); }
    if (saving) return Promise.resolve();
    saving = true; status("Saving…");
    var sent = it.updated, files = it.files, name = it.name;
    return ctx.net.put("/api/projects/" + it.id, { name: name, files: files }).then(function (r) {
      if (it.updated === sent) it.dirty = false;
      saveLocal(); status(it.dirty ? "Unsaved changes…" : "Saved ✓", it.dirty ? "warn" : "ok");
      if (it.dirty) saveTimer = setTimeout(function () { saveNow(false); }, 1500);
    }, function (err) {
      status(err && err.status ? err.message : "Offline. Saved on this phone, will sync later.", "warn");
      clearTimeout(saveTimer); saveTimer = setTimeout(function () { saveNow(false); }, 20000);
    }).then(function () { saving = false; });
  }
  function pushAllDirty() {
    var ids = Object.keys(local.items).filter(function (id) { return local.items[id].dirty && id !== (cur && cur.id); });
    return ids.reduce(function (p, id) {
      return p.then(function () { var it = local.items[id]; return ctx.net.put("/api/projects/" + id, { name: it.name, files: it.files }).then(function () { it.dirty = false; saveLocal(); }, function () {}); });
    }, Promise.resolve());
  }

  /* ---------- dialogs ---------- */
  function newDialog() {
    var body = '<p class="small">Pick a starting point. You can change everything later.</p><label class="mlabel">Project name<input id="npName" type="text" maxlength="60" value="My project ' + (Object.keys(local.items).length + 1) + '"></label><div class="tpls">' +
      TEMPLATES.map(function (t) { return '<button type="button" class="tpl-btn" data-t="' + t.id + '"><b>' + esc(t.name) + '</b><span>' + esc(t.desc) + '</span></button>'; }).join("") + '</div>';
    ctx.ui.modal("New project", body, [{ label: "Cancel" }], function (box, close) {
      box.addEventListener("click", function (e) {
        var b = e.target.closest("button[data-t]"); if (!b) return;
        var t = TEMPLATES.filter(function (x) { return x.id === b.getAttribute("data-t"); })[0];
        var name = $("#npName", box).value.trim() || t.name;
        close(); createProject(name, t.make());
      });
    });
  }
  function moreAction(a) {
    if (!cur) return;
    var it = local.items[cur.id];
    if (a === "rename") {
      var n = window.prompt("New name for this project:", it.name);
      if (n && n.trim()) { it.name = n.trim().slice(0, 60); it.dirty = true; it.updated = Date.now(); saveLocal(); refreshSelect(); saveNow(false); }
    } else if (a === "dup") {
      var f = currentFiles(); createProject(it.name + " (copy)", f);
    } else if (a === "delete") {
      if (!window.confirm("Delete \"" + it.name + "\"? This cannot be undone.")) return;
      var id = it.id; delete local.items[id]; cur = null; saveLocal();
      ctx.net.del("/api/projects/" + id).catch(function () {});
      var rest = Object.keys(local.items);
      if (rest.length) openProject(rest[0]); else createProject("My first page", clone(BLANK));
    } else if (a === "indent") {
      var cm = cms[activeFile]; cm.operation(function () { for (var i = 0; i < cm.lineCount(); i++) cm.indentLine(i, "smart"); });
    } else if (a === "download") {
      var blob = new Blob([WFPreview.singleFile(currentFiles())], { type: "text/html" }), el = document.createElement("a");
      el.href = URL.createObjectURL(blob); el.download = slug(it.name) + ".html"; document.body.appendChild(el); el.click();
      setTimeout(function () { URL.revokeObjectURL(el.href); el.remove(); }, 1500);
      status("Downloaded " + slug(it.name) + ".html (all 3 files in one)", "ok");
    } else if (a === "share") {
      var file = new File([WFPreview.singleFile(currentFiles())], slug(it.name) + ".html", { type: "text/html" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], title: it.name }).catch(function () {});
      else status("This browser cannot share files. Use Download.", "warn");
    } else if (a === "smaller" || a === "bigger") {
      fontSize = Math.max(11, Math.min(24, fontSize + (a === "bigger" ? 1 : -1)));
      try { localStorage.setItem("wf_fs", String(fontSize)); } catch (e) {}
      applyFont();
    }
  }

  /* ---------- public ---------- */
  function init(c) {
    ctx = c; root = c.root; cur = null; cms = {};
    loadLocal(); buildUI();
    window.addEventListener("online", function () { saveNow(false); pushAllDirty(); });
    // merge the cloud list with what is on this phone
    return ctx.net.get("/api/projects").then(function (r) {
      r.projects.forEach(function (p) {
        var it = local.items[p.id];
        if (!it) local.items[p.id] = { id: p.id, name: p.name, updated: p.updated, stub: true, files: null };
        else if (!it.dirty && p.updated > (it.updated || 0)) { it.stub = true; it.name = p.name; it.updated = p.updated; it.files = null; }
      });
      saveLocal();
    }, function () { status("Offline. Showing projects saved on this phone.", "warn"); }).then(function () {
      var ids = Object.keys(local.items);
      if (!ids.length) createProject("My first page", clone(BLANK));
      else { refreshSelect(); openProject(local.current && local.items[local.current] ? local.current : ids.sort(function (a, b) { return (local.items[b].updated || 0) - (local.items[a].updated || 0); })[0]); pushAllDirty(); }
    });
  }
  function openFromGuide(info) {
    if (!ctx) return;
    var files = /<style>|<script>/i.test(info.code) ? WFPreview.split(info.code) : { "index.html": info.code, "style.css": "", "script.js": "" };
    createProject(info.name, files);
  }
  function refresh() { if (cur) { cms[activeFile].refresh(); } }
  function flush() { return saveNow(false); }
  return { init: init, openFromGuide: openFromGuide, refresh: refresh, flush: flush };
})();
