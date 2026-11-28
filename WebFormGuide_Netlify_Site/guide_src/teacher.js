(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  var token = null; try { token = sessionStorage.getItem("wf_ttoken"); } catch (e) {}
  var students = [], sortKey = "name", sortAsc = true, details = {}, timer = null;
  var CP = window.WF_CP || [];

  function api(method, path, body) {
    return fetch(path, { method: method, headers: { "content-type": "application/json", authorization: "Bearer " + token }, body: body === undefined ? undefined : JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.error || "Error"); e.status = r.status; if (r.status === 401 && path.indexOf("login") < 0) logout(); throw e; }
        return j; }); });
  }

  /* ---------- login ---------- */
  $("#tForm").addEventListener("submit", function (e) {
    e.preventDefault(); $("#tMsg").textContent = "";
    fetch("/api/teacher/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: $("#tPass").value }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "Error"); return j; }); })
      .then(function (j) { token = j.token; try { sessionStorage.setItem("wf_ttoken", token); } catch (e) {} $("#tPass").value = ""; open(); },
            function (err) { $("#tMsg").textContent = err.message; });
  });
  function logout() { token = null; try { sessionStorage.removeItem("wf_ttoken"); } catch (e) {} clearInterval(timer); $("#tApp").hidden = true; $("#tDetail").hidden = true; $("#tLogin").hidden = false; }
  $("#tOut").addEventListener("click", logout);
  function open() { $("#tLogin").hidden = true; $("#tApp").hidden = false; load(); loadSettings(); clearInterval(timer); timer = setInterval(load, 60000); }

  /* ---------- helpers ---------- */
  function ago(ts) {
    if (!ts) return "never";
    var m = Math.round((Date.now() - ts) / 60000);
    if (m < 2) return "just now"; if (m < 60) return m + " min ago";
    var h = Math.round(m / 60); if (h < 24) return h + " h ago";
    var d = Math.round(h / 24); return d + (d === 1 ? " day ago" : " days ago");
  }
  function pct(s) {
    var m = s.summary, parts = [];
    parts.push(m.stepsTotal ? m.stepsDone / m.stepsTotal : 0);
    parts.push(CP.length ? m.cpDone / CP.length : 0);
    parts.push(m.testsTotal ? m.testsPass / m.testsTotal : 0);
    return Math.round(parts.reduce(function (a, b) { return a + b; }, 0) / 3 * 100);
  }
  function norm(s) { return String(s).trim().toLowerCase().replace(/\s+/g, " ").replace(/;$/, ""); }
  function qState(cpId, i, saved) { // 1 correct, 0 wrong, -1 not answered
    var q = CP.filter(function (c) { return c.id === cpId; })[0].qs[i], a = saved && saved.answers ? saved.answers[i] : null;
    if (!saved || !saved.checked || a === null || a === undefined) return -1;
    if (q.t === "mc") return a === q.a ? 1 : 0;
    return q.a.some(function (x) { return norm(x) === norm(a); }) ? 1 : 0;
  }
  function csvCell(v) { v = String(v == null ? "" : v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }

  /* ---------- list ---------- */
  function load() {
    api("GET", "/api/teacher/students").then(function (r) {
      students = r.students; $("#tUpdated").textContent = "Updated " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      var sel = $("#tSection"), cur = sel.value, secs = {};
      students.forEach(function (s) { secs[s.section] = 1; });
      sel.innerHTML = '<option value="">All sections</option>' + Object.keys(secs).sort().map(function (x) { return '<option>' + esc(x) + '</option>'; }).join("");
      sel.value = secs[cur] ? cur : "";
      render(); insights();
    }, function (e) { if (e.status !== 401) $("#tUpdated").textContent = e.message; });
  }
  function filtered() {
    var q = $("#tSearch").value.trim().toLowerCase(), sec = $("#tSection").value;
    return students.filter(function (s) { return (!sec || s.section === sec) && (!q || (s.name + " " + s.username).toLowerCase().indexOf(q) >= 0); });
  }
  var COLS = [
    ["name", "Name", function (s) { return s.name.toLowerCase(); }],
    ["section", "Section", function (s) { return s.section.toLowerCase(); }],
    ["overall", "Overall", function (s) { return pct(s); }],
    ["steps", "Steps", function (s) { return s.summary.stepsDone; }],
    ["cps", "Checkpoints", function (s) { return s.summary.cpDone; }],
    ["tests", "Final tests", function (s) { return s.summary.testsPass; }],
    ["proj", "Projects", function (s) { return s.projectCount; }],
    ["min", "Min", function (s) { return s.summary.minutes; }],
    ["last", "Last active", function (s) { return s.lastSeen || 0; }]
  ];
  function render() {
    var rows = filtered(), col = COLS.filter(function (c) { return c[0] === sortKey; })[0];
    rows.sort(function (a, b) { var x = col[2](a), y = col[2](b); return (x > y ? 1 : x < y ? -1 : 0) * (sortAsc ? 1 : -1); });
    $("#tTable thead").innerHTML = "<tr>" + COLS.map(function (c) { return '<th data-k="' + c[0] + '" class="' + (c[0] === sortKey ? "sorted" + (sortAsc ? " asc" : "") : "") + '">' + c[1] + "</th>"; }).join("") + "</tr>";
    $("#tTable tbody").innerHTML = rows.map(function (s) {
      var m = s.summary, p = pct(s), tests = m.testsTotal ? m.testsPass + "/" + m.testsTotal : "–";
      var tag = m.testsTotal && m.testsPass === m.testsTotal ? "good" : m.testsTotal ? "warn" : "mute";
      return '<tr class="row" data-u="' + esc(s.username) + '"><td><b>' + esc(s.name) + '</b><br><span class="small">@' + esc(s.username) + (s.def ? ' · <span class="tag mute">ID password</span>' : "") + (s.locked ? ' · <span class="tag bad">locked</span>' : "") + "</span></td><td>" + esc(s.section) +
        '</td><td><span class="pbar"><i style="width:' + p + '%"></i></span>' + p + "%</td><td>" + m.stepsDone + (m.stepsTotal ? "/" + m.stepsTotal : "") + "</td><td>" + m.cpDone + "/" + CP.length +
        (m.cpTotal ? ' <span class="small">(' + Math.round(m.cpScore / m.cpTotal * 100) + "%)</span>" : "") + '</td><td><span class="tag ' + tag + '">' + tests + "</span></td><td>" + s.projectCount + "</td><td>" + m.minutes +
        "</td><td>" + ago(s.lastSeen) + "</td></tr>";
    }).join("");
    $("#tEmpty").hidden = students.length > 0;
    var all = students, avg = all.length ? Math.round(all.reduce(function (a, s) { return a + pct(s); }, 0) / all.length) : 0;
    var finished = all.filter(function (s) { return s.summary.testsTotal && s.summary.testsPass === s.summary.testsTotal; }).length;
    var active = all.filter(function (s) { return Date.now() - (s.lastSeen || 0) < 86400000; }).length;
    var never = all.filter(function (s) { return !s.lastSeen; }).length;
    $("#tCards").innerHTML = '<div class="t-card"><b>' + all.length + "</b><span>students</span></div>" +
      '<div class="t-card"><b>' + avg + '%</b><span>average progress</span></div>' +
      '<div class="t-card"><b>' + finished + "</b><span>passed all final tests</span></div>" +
      '<div class="t-card"><b>' + active + "</b><span>active in 24 hours</span></div>" +
      '<div class="t-card"><b>' + never + "</b><span>never logged in</span></div>";
  }
  $("#tTable thead").addEventListener("click", function (e) { var th = e.target.closest("th"); if (!th) return; var k = th.getAttribute("data-k"); if (k === sortKey) sortAsc = !sortAsc; else { sortKey = k; sortAsc = (k === "name" || k === "section"); } render(); });
  $("#tTable tbody").addEventListener("click", function (e) { var tr = e.target.closest("tr[data-u]"); if (tr) showDetail(tr.getAttribute("data-u")); });
  $("#tSearch").addEventListener("input", render); $("#tSection").addEventListener("change", render);
  $("#tRefresh").addEventListener("click", load);
  $("#tCsv").addEventListener("click", function () {
    var head = ["Name", "Section", "Username", "Overall %", "Steps done", "Steps total", "Checkpoints done", "Checkpoint score", "Checkpoint total", "Final tests passed", "Final tests total", "Projects", "Minutes", "Last active", "Password still ID"];
    var lines = [head.map(csvCell).join(",")].concat(filtered().map(function (s) {
      var m = s.summary; return [s.name, s.section, s.username, pct(s), m.stepsDone, m.stepsTotal, m.cpDone, m.cpScore, m.cpTotal, m.testsPass, m.testsTotal, s.projectCount, m.minutes, s.lastSeen ? new Date(s.lastSeen).toISOString() : "never", s.def ? "yes" : "no"].map(csvCell).join(",");
    }));
    var blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv" }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "web-form-guide-progress-" + new Date().toISOString().slice(0, 10) + ".csv"; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  });

  /* ---------- class insights (needs each student's saved answers) ---------- */
  function insights() {
    var withWork = students.filter(function (s) { return s.summary.cpDone > 0 || s.summary.stepsDone > 0; });
    Promise.all(withWork.map(function (s) { return (details[s.username] && details[s.username].at > Date.now() - 55000 ? Promise.resolve(details[s.username].data) : api("GET", "/api/teacher/student/" + encodeURIComponent(s.username)).then(function (d) { details[s.username] = { at: Date.now(), data: d }; return d; })).catch(function () { return null; }); }))
      .then(function (list) {
        var stat = {}, stuck = {};
        list.forEach(function (d) {
          if (!d || !d.progress) return;
          CP.forEach(function (c) {
            var saved = d.progress.cps && d.progress.cps[c.id]; if (!saved || !saved.checked) return;
            c.qs.forEach(function (q, i) { var st = qState(c.id, i, saved); if (st < 0) return; var k = c.id + "|" + i; stat[k] = stat[k] || { ok: 0, n: 0, c: c, i: i }; stat[k].n++; if (st === 1) stat[k].ok++; });
          });
          var dn = d.progress.done || {};
          Object.keys(dn).forEach(function (k) { var m = /^s(\d+)-/.exec(k); if (!m) return; stuck[m[1]] = stuck[m[1]] || { n: 0, ok: 0 }; stuck[m[1]].n++; if (dn[k]) stuck[m[1]].ok++; });
        });
        var hard = Object.keys(stat).map(function (k) { return stat[k]; }).filter(function (x) { return x.n >= 2; }).sort(function (a, b) { return a.ok / a.n - b.ok / b.n; }).slice(0, 5);
        $("#tHard").innerHTML = hard.length ? hard.map(function (x) { var q = x.c.qs[x.i]; return "<li><b>" + Math.round(x.ok / x.n * 100) + "%</b> correct (" + x.n + " students) · " + esc(x.c.title.split("·")[0].trim()) + " Q" + (x.i + 1) + "<br><span class=\"small\">" + q.q + "</span></li>"; }).join("") : "<li class=\"small\">Not enough answers yet (needs at least 2 students per question).</li>";
        var st = Object.keys(stuck).map(function (k) { return { step: k, pct: stuck[k].ok / stuck[k].n }; }).sort(function (a, b) { return a.pct - b.pct; }).slice(0, 4);
        $("#tStuck").innerHTML = st.length ? st.map(function (x) { return "<li>Step " + x.step + ": only <b>" + Math.round(x.pct * 100) + "%</b> of its boxes ticked</li>"; }).join("") : "<li class=\"small\">No data yet.</li>";
      });
  }

  /* ---------- detail ---------- */
  function showDetail(u) {
    var box = $("#tDetail"); box.hidden = false; box.innerHTML = '<div class="t-wrap"><p>Loading…</p></div>';
    api("GET", "/api/teacher/student/" + encodeURIComponent(u)).then(function (d) {
      details[u] = { at: Date.now(), data: d };
      var p = d.progress || {}, us = d.user, cps = p.cps || {}, tests = p.tests || {}, personal = p.personal || {};
      var stepRows = {}; Object.keys(p.done || {}).forEach(function (k) { var m = /^s(\d+)-/.exec(k); if (m) { stepRows[m[1]] = stepRows[m[1]] || [0, 0]; stepRows[m[1]][1]++; if (p.done[k]) stepRows[m[1]][0]++; } });
      var html = '<div class="t-head"><button class="btn alt" id="dBack" type="button">← All students</button><h1>' + esc(us.name) + ' <span style="opacity:.8;font-weight:400">· ' + esc(us.section) + ' · @' + esc(us.username) + '</span></h1></div><div class="t-wrap">';
      html += '<section><h3 style="margin-top:0">Overview</h3><p class="small">Joined ' + new Date(us.created).toLocaleDateString() + ' · last active ' + ago(us.lastSeen) + ' · ' + Math.round(p.minutes || 0) + ' minutes of learning time' + (personal.SHOP ? ' · shop: <b>' + esc(personal.SHOP) + '</b>' : '') + (us.def ? ' · <span class="tag mute">password is still the student ID</span>' : '') + '</p>';
      html += '<div class="tablewrap"><table><tr><th>Step</th><th>Boxes ticked</th><th>Check results</th></tr>' +
        Object.keys(stepRows).sort(function (a, b) { return a - b; }).map(function (n) { var t = tests[n]; return "<tr><td>Step " + n + "</td><td>" + stepRows[n][0] + " / " + stepRows[n][1] + "</td><td>" + (t ? t.pass + " / " + t.total + " tests" : "–") + "</td></tr>"; }).join("") +
        "<tr><td><b>Final project</b></td><td></td><td>" + (tests.work ? "<b>" + tests.work.pass + " / " + tests.work.total + " tests</b>" : "–") + "</td></tr></table></div></section>";
      html += '<section><h3 style="margin-top:0">Checkpoints</h3>' + CP.map(function (c) {
        var s = cps[c.id];
        return '<p style="margin:8px 0 4px"><b>' + esc(c.title) + '</b> ' + (s && s.checked ? '<span class="tag ' + (s.score === s.total ? "good" : "warn") + '">' + s.score + "/" + s.total + "</span>" : '<span class="tag mute">not checked</span>') + '</p><div class="cpgrid">' +
          c.qs.map(function (q, i) { var st = qState(c.id, i, s); return '<span class="qd ' + (st === 1 ? "ok" : st === 0 ? "no" : "na") + '" title="Q' + (i + 1) + '">' + (i + 1) + "</span>"; }).join("") + "</div>";
      }).join("") + '<p class="small">Green = correct, red = wrong, grey = not answered.</p></section>';
      var finalCode = p.labs && p.labs.work;
      html += '<section><h3 style="margin-top:0">Final project code (Step 9 "My Project")</h3>' + (finalCode ? '<div class="ftabs"><button class="on" data-fv="code">Code</button><button data-fv="run">Run it</button></div><div id="fvBox"></div>' : '<p class="small">Still the starting code (not edited).</p>') + '</section>';
      var edited = Object.keys(p.labs || {}).filter(function (k) { return k !== "work"; });
      if (edited.length) html += '<section><h3 style="margin-top:0">Edited guide code</h3><p class="plist">' + edited.map(function (k) { return '<button class="btn alt" data-lab="' + esc(k) + '" type="button">Step ' + esc(k) + "</button>"; }).join("") + '</p><div id="labBox"></div></section>';
      html += '<section><h3 style="margin-top:0">Code Lab projects (' + d.projects.length + ')</h3>' + (d.projects.length ? '<p class="plist">' + d.projects.map(function (pr) { return '<button class="btn alt" data-proj="' + esc(pr.id) + '" type="button">' + esc(pr.name) + " · " + ago(pr.updated) + "</button>"; }).join("") + '</p><div id="projBox"></div>' : '<p class="small">No projects yet.</p>') + '</section>';
      html += '<section><h3 style="margin-top:0">Account</h3><div class="t-actions"><button class="btn alt" id="dId" type="button">Reset password to student ID</button><button class="btn alt" id="dPw" type="button">Set a new password…</button><button class="btn danger" id="dDel" type="button">Delete student</button></div><p class="small" id="dMsg" role="status"></p></section></div>';
      box.innerHTML = html; box.scrollTop = 0;
      $("#dBack").addEventListener("click", function () { box.hidden = true; load(); });
      function viewer(target, files, label) {
        var tabs = ["index.html", "style.css", "script.js"].filter(function (f) { return files[f] != null; });
        target.innerHTML = '<div class="ftabs">' + tabs.map(function (f, i) { return '<button data-f="' + f + '" class="' + (i === 0 ? "on" : "") + '">' + f + "</button>"; }).join("") + '<button data-f="__run">▶ Run</button></div><div class="vbody"></div>';
        function show(f) {
          var b = $(".vbody", target);
          if (f === "__run") { b.innerHTML = '<iframe class="t-frame" sandbox="allow-scripts allow-forms allow-modals"></iframe>'; $("iframe", b).srcdoc = WFPreview.buildDoc(files, false).doc; }
          else b.innerHTML = '<div class="codeview">' + esc(files[f]) + "</div>";
          Array.prototype.forEach.call(target.querySelectorAll(".ftabs button"), function (x) { x.className = x.getAttribute("data-f") === f ? "on" : ""; });
        }
        target.querySelector(".ftabs").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) show(b.getAttribute("data-f")); });
        show(tabs[0]);
      }
      function single(target, code) { viewer(target, { "index.html": code }); }
      if (finalCode) {
        var fv = $("#fvBox"); single(fv, finalCode);
      }
      box.onclick = function (e) {
        var b = e.target.closest("button[data-lab]");
        if (b) single($("#labBox"), p.labs[b.getAttribute("data-lab")]);
        var pj = e.target.closest("button[data-proj]");
        if (pj) api("GET", "/api/teacher/student/" + encodeURIComponent(u) + "/project/" + pj.getAttribute("data-proj")).then(function (r) { viewer($("#projBox"), r.project.files); });
      };
      $("#dId").addEventListener("click", function () {
        if (!window.confirm("Reset " + us.name + "'s password back to their student ID (" + u + ")? They will be logged out on all phones. Their progress stays.")) return;
        api("POST", "/api/teacher/student/" + encodeURIComponent(u) + "/password", { resetToId: true }).then(function () { $("#dMsg").textContent = "Done ✓. Username and password are both: " + u; $("#dMsg").className = "small good"; },
          function (e) { $("#dMsg").textContent = e.message; $("#dMsg").className = "small bad"; });
      });
      $("#dPw").addEventListener("click", function () {
        var np = window.prompt("New password for " + us.name + " (6 or more characters). Tell the student, then they can change it in the Me tab.");
        if (!np) return;
        api("POST", "/api/teacher/student/" + encodeURIComponent(u) + "/password", { password: np }).then(function () { $("#dMsg").textContent = "Password reset ✓. Give the student: " + np; $("#dMsg").className = "small good"; },
          function (e) { $("#dMsg").textContent = e.message; $("#dMsg").className = "small bad"; });
      });
      $("#dDel").addEventListener("click", function () {
        if (!window.confirm("Delete " + us.name + " and ALL of their saved progress and code? This cannot be undone.")) return;
        api("DELETE", "/api/teacher/student/" + encodeURIComponent(u)).then(function () { box.hidden = true; load(); });
      });
    }, function (e) { box.innerHTML = '<div class="t-wrap"><p class="bad">' + esc(e.message) + '</p><button class="btn" id="dBack2">Back</button></div>'; $("#dBack2").addEventListener("click", function () { box.hidden = true; }); });
  }

  /* ---------- class list import ---------- */
  var ID_RE = /^[a-z0-9][a-z0-9._-]{2,29}$/;
  function normId(x) { return String(x == null ? "" : x).replace(/\s+/g, "").toLowerCase().slice(0, 40); }
  function splitLine(line, d) {
    var out = [], cur = "", q = false;
    for (var i = 0; i < line.length; i++) {
      var c = line[i];
      if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
      else if (c === '"') q = true; else if (c === d) { out.push(cur.trim()); cur = ""; } else cur += c;
    }
    out.push(cur.trim()); return out;
  }
  function parseList(text, defSection) {
    var lines = String(text).replace(/^\ufeff/, "").split(/\r?\n/).filter(function (l) { return l.trim(); });
    if (!lines.length) return [];
    var d = [",", "\t", ";"].map(function (x) { return [x, lines[0].split(x).length]; }).sort(function (a, b) { return b[1] - a[1]; })[0][0];
    var rows = lines.map(function (l) { return splitLine(l, d); });
    var h = rows[0].map(function (c) { return c.toLowerCase(); });
    var looksId = h.some(function (c) { return /\d/.test(c) && ID_RE.test(normId(c)); });
    var hasHead = h.some(function (c) { return /(student|\bid\b|name|section|class|last|first|surname|given|course|program|year)/.test(c); }) && !looksId;
    function find(re) { for (var i = 0; i < h.length; i++) if (re.test(h[i])) return i; return -1; }
    var ix = { id: 0, name: 1, section: 2, last: -1, first: -1 };
    if (hasHead) {
      var idc = find(/(student.*(id|no|num)|^id$|id ?(no|num)|^no\.?$|lrn|username)/); ix.id = idc >= 0 ? idc : 0;
      ix.name = find(/^(full ?name|name|student ?name|complete name)$/);
      ix.last = find(/(last|sur|family)/); ix.first = find(/(first|given)/);
      ix.section = find(/(section|class|course|program|year)/);
      if (ix.name < 0 && ix.last < 0 && ix.first < 0) ix.name = ix.id === 0 ? 1 : 0;
      rows = rows.slice(1);
    }
    var seen = {};
    return rows.map(function (r, n) {
      var id = normId(r[ix.id]), name = "";
      if (ix.name >= 0) name = r[ix.name] || "";
      else name = [r[ix.last], r[ix.first]].filter(Boolean).join(", ");
      var sec = ix.section >= 0 && r[ix.section] ? r[ix.section] : defSection;
      var row = { id: id, rawId: r[ix.id] || "", name: name.trim(), section: (sec || "").trim(), status: "ok", note: "" };
      if (!ID_RE.test(id)) { row.status = "bad"; row.note = "ID must be 3 to 30 letters, numbers, - . or _"; }
      else if (row.name.length < 2) { row.status = "bad"; row.note = "Name is missing"; }
      else if (seen[id]) { row.status = "dup"; row.note = "Listed twice (first one is used)"; }
      seen[id] = true; return row;
    });
  }
  var parsed = [];
  function readyText() { return $("#impText").value; }
  $("#tImpBtn").addEventListener("click", function () { var p = $("#tImport"); p.hidden = !p.hidden; });
  $("#impFile").addEventListener("change", function () {
    var f = this.files[0]; if (!f) return;
    if (f.size > 500000) { $("#impOut").innerHTML = '<p class="bad">That file is too big. Use a plain CSV with the class list only.</p>'; return; }
    var rd = new FileReader(); rd.onload = function () { $("#impText").value = String(rd.result); check(); }; rd.readAsText(f);
  });
  $("#impTpl").addEventListener("click", function (e) {
    e.preventDefault();
    var blob = new Blob(["Student ID,Last name,First name,Section\r\n2024-0001,Cruz,Ana,BSIT 1-A\r\n2024-0002,Reyes,Ben,BSIT 1-A\r\n"], { type: "text/csv" }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "class-list-template.csv"; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  });
  function check() {
    parsed = parseList(readyText(), $("#impSection").value.trim());
    var ok = parsed.filter(function (r) { return r.status === "ok"; }).length, bad = parsed.filter(function (r) { return r.status !== "ok"; }).length;
    var existing = {}; students.forEach(function (s) { existing[s.username] = 1; });
    var already = parsed.filter(function (r) { return r.status === "ok" && existing[r.id]; }).length;
    var html = '<p class="sum-line">' + parsed.length + " rows read: <span class=\"tag good\">" + ok + " ready</span> " + (bad ? '<span class="tag bad">' + bad + " need a fix</span> " : "") + (already ? '<span class="tag warn">' + already + " already have accounts</span>" : "") + "</p>";
    html += '<div class="t-tablewrap" style="max-height:340px;overflow:auto"><table class="imp-table"><tr><th>Student ID</th><th>Name</th><th>Section</th><th></th></tr>' +
      parsed.slice(0, 80).map(function (r) { return "<tr><td>" + esc(r.id || r.rawId) + "</td><td>" + esc(r.name) + "</td><td>" + esc(r.section) + '</td><td><span class="tag ' + (r.status === "ok" ? (existing[r.id] ? "warn" : "good") : "bad") + '">' + (r.status === "ok" ? (existing[r.id] ? "exists" : "new") : esc(r.note)) + "</span></td></tr>"; }).join("") +
      "</table></div>" + (parsed.length > 80 ? '<p class="small">Showing the first 80 rows.</p>' : "");
    $("#impOut").innerHTML = html;
    $("#impGo").disabled = !ok; $("#impGo").textContent = ok ? "Import " + ok + " students" : "Import";
  }
  $("#impCheck").addEventListener("click", check);
  $("#impGo").addEventListener("click", function () {
    var rows = parsed.filter(function (r) { return r.status === "ok"; }); if (!rows.length) return;
    var btn = this; btn.disabled = true; var total = { created: 0, updated: 0, skipped: [], invalid: [] }, upd = $("#impUpdate").checked;
    function send(i) {
      if (i >= rows.length) return Promise.resolve();
      $("#impOut").insertAdjacentHTML("afterbegin", ""); btn.textContent = "Importing " + Math.min(i + 100, rows.length) + " / " + rows.length + "…";
      return api("POST", "/api/teacher/import", { students: rows.slice(i, i + 100).map(function (r) { return { id: r.id, name: r.name, section: r.section }; }), updateExisting: upd }).then(function (r) {
        total.created += r.created; total.updated += r.updated; total.skipped = total.skipped.concat(r.skipped); total.invalid = total.invalid.concat(r.invalid); return send(i + 100);
      });
    }
    send(0).then(function () {
      var h = '<p class="sum-line">✓ Done: <span class="tag good">' + total.created + " accounts created</span> " + (total.updated ? '<span class="tag warn">' + total.updated + " updated</span> " : "") + (total.skipped.length ? '<span class="tag mute">' + total.skipped.length + " skipped</span> " : "") + (total.invalid.length ? '<span class="tag bad">' + total.invalid.length + " invalid</span>" : "") + "</p>";
      var probs = total.skipped.concat(total.invalid).slice(0, 15);
      if (probs.length) h += "<ul class=\"small\">" + probs.map(function (x) { return "<li><b>" + esc(x.id) + "</b>: " + esc(x.reason) + "</li>"; }).join("") + "</ul>";
      h += '<div class="say"><b>Tell your students:</b><br>Open ' + esc(location.origin) + '. Username = your student ID. Password = your student ID. After you log in, go to the 👤 tab and change your password.</div>';
      $("#impOut").innerHTML = h; btn.textContent = "Import"; btn.disabled = true; load();
    }, function (e) { $("#impOut").innerHTML = '<p class="bad">' + esc(e.message) + "</p>"; btn.disabled = false; btn.textContent = "Import"; });
  });

  /* ---------- registration switch ---------- */
  function loadSettings() { api("GET", "/api/teacher/settings").then(function (st) { $("#tReg").checked = !!st.registration; }, function () {}); }
  $("#tReg").addEventListener("change", function () {
    var box = this, want = box.checked;
    api("PUT", "/api/teacher/settings", { registration: want }).then(function (st) { box.checked = !!st.registration; }, function () { box.checked = !want; });
  });

  if (token) { open(); }
})();
