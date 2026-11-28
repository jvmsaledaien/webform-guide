"""Builds the whole Netlify site into ../public from the guide sources."""
import json, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build, content, steps

HERE = os.path.dirname(os.path.abspath(__file__))
PUB = os.path.join(HERE, "..", "public")
A = os.path.join(PUB, "assets")
os.makedirs(A, exist_ok=True)
rd = lambda f: open(os.path.join(HERE, f), encoding="utf-8").read()
def js_json(o): return json.dumps(o, ensure_ascii=False).replace("</", "<\\/")

# ---- the guide body, cut out of the standalone page template
P = build.PAGE
guide = P[P.index("<header>"):P.index("</footer>") + len("</footer>")]
guide = (guide.replace("__TOC__", build.TOC_HTML).replace("__STEPS__", build.STEPS_HTML).replace("__MATRIX__", build.MATRIX_HTML))
assert "__" not in guide.replace("__proto__", ""), [x for x in guide.split() if "__" in x][:5]

# ---- shared data and styles
open(os.path.join(A, "data.js"), "w", encoding="utf-8").write(
    "window.WF_CP=" + js_json(content.CPS) + ";\nwindow.WF_STEPSRC=" + js_json({str(n): s for n, s in steps.STEPS.items()}) + ";\n")
open(os.path.join(A, "app.css"), "w", encoding="utf-8").write(rd("style.css") + "\n" + rd("extra.css") + "\n" + rd("app.css"))
open(os.path.join(A, "wftests.js"), "w", encoding="utf-8").write(rd("wftests.js"))
open(os.path.join(A, "guide.js"), "w", encoding="utf-8").write(rd("guide.js"))

import shutil
for f in ("teacher.js", "teacher.css"): shutil.copy(os.path.join(HERE, f), os.path.join(A, f))
shutil.copy(os.path.join(HERE, "teacher.html"), os.path.join(PUB, "teacher.html"))
SCRIPTS = ["vendor/codemirror/codemirror.js", "vendor/codemirror/xml.js", "vendor/codemirror/javascript.js", "vendor/codemirror/css.js",
           "vendor/codemirror/htmlmixed.js", "vendor/codemirror/closebrackets.js", "vendor/codemirror/closetag.js", "vendor/codemirror/matchbrackets.js",
           "vendor/codemirror/active-line.js", "assets/preview.js", "assets/wftests.js", "assets/data.js", "assets/guide.js", "assets/lab.js", "assets/shell.js"]
tags = "\n".join('<script src="/%s" defer></script>' % s for s in SCRIPTS)

INDEX = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="theme-color" content="#142b59">
<title>Build Your First Web Form · IT101 · IT102 · IT103</title>
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/icon-192.png">
<link rel="apple-touch-icon" href="/icon-192.png">
<link rel="stylesheet" href="/vendor/codemirror/codemirror.css">
<link rel="stylesheet" href="/vendor/codemirror/material-darker.css">
<link rel="stylesheet" href="/assets/app.css">
</head>
<body data-tab="guide">
<div id="splash" class="splash">Loading…</div>

<div id="auth" class="auth" hidden>
  <div class="auth-card">
    <h1>Build Your First Web Form</h1>
    <p class="sub">IT101 · IT102 · IT103 · Opol Community College</p>
    <div class="auth-tabs" id="authTabs" hidden><button type="button" data-m="login" class="on">Log in</button><button type="button" data-m="register">New student</button></div>
    <form id="authForm" autocomplete="on">
      <label class="f reg-only" for="aName" hidden>Full name</label>
      <input class="reg-only" id="aName" type="text" maxlength="60" autocomplete="name" placeholder="e.g. Maria Santos" hidden>
      <label class="f reg-only" for="aSection" hidden>Section / class</label>
      <input class="reg-only" id="aSection" type="text" maxlength="30" autocomplete="off" placeholder="e.g. BSIT 1-A" hidden>
      <p class="idhint" id="idHint">First time? Your <b>username</b> and your <b>password</b> are both your <b>student ID number</b>.</p>
      <label class="f" for="aUser" id="aUserLbl">Student ID (username)</label>
      <input id="aUser" type="text" maxlength="30" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="your student ID number">
      <label class="f" for="aPass">Password</label>
      <input id="aPass" type="password" maxlength="72" autocomplete="current-password" placeholder="student ID, or your own password">
      <label class="chk"><input id="aShow" type="checkbox"> <span>Show password</span></label>
      <label class="f reg-only code-only" for="aCode" hidden>Class code</label>
      <input class="reg-only code-only" id="aCode" type="text" maxlength="40" autocomplete="off" autocapitalize="none" placeholder="given by your instructor" hidden>
      <label class="chk reg-only" hidden><input id="aConsent" type="checkbox"> <span>I agree that my name, section, progress and practice code are saved so my instructor can see how I am doing (Data Privacy Act of 2012, RA 10173). I will not type private information such as my home address or passwords from other accounts.</span></label>
      <button class="btn wide" id="authGo" type="submit">Log in</button>
      <p class="auth-msg" id="authMsg" role="alert"></p>
    </form>
    <p class="hint2">Forgot your password? Ask your instructor to reset it back to your student ID. Use a password you can remember. Log out if you share a phone.</p>
    <a class="teacher-link" href="/teacher.html">Instructor? Open the teacher page</a>
  </div>
</div>

<div id="appwrap" hidden>
  <div id="pwBanner" class="pwbanner" hidden><span>⚠️ Your password is still your student ID. Anyone who knows your ID can open your account.</span><button type="button" class="btn" id="pwBannerGo">Change it now</button></div>
  <div id="tabbar">
    <span class="brand-mini">IT101·102·103</span>
    <nav aria-label="Main">
      <button type="button" class="tb on" data-tab="guide">📘 Guide</button>
      <button type="button" class="tb" data-tab="lab">💻 Code Lab</button>
      <button type="button" class="tb" data-tab="me">👤 <span id="hello">Me</span></button>
    </nav>
    <button type="button" id="syncpill" class="syncpill" title="Tap to save now"></button>
  </div>

  <div class="pane" id="pane-guide">
__GUIDE__
  </div>

  <div class="pane" id="pane-lab" hidden><div id="labroot"></div></div>

  <div class="pane" id="pane-me" hidden>
    <main>
      <section>
        <div class="kicker">My account</div>
        <h2>Hello!</h2>
        <div id="meBox"></div>
        <div class="cp-actions" style="margin-top:14px">
          <button class="btn" id="btnSync" type="button">Save now</button>
          <button class="btn alt" id="btnExport" type="button">Download my work (.json)</button>
          <button class="btn gray" id="btnLogout" type="button">Log out</button>
        </div>
        <p class="small" id="meMsg" role="status"></p>
      </section>
      <section>
        <h3 style="margin-top:0">Change password</h3>
        <label class="mefield"><span id="pwOldLbl">Old password</span><input id="pwOld" type="password" autocomplete="current-password"></label>
        <label class="mefield">New password (6 or more characters)<input id="pwNew" type="password" autocomplete="new-password"></label>
        <div class="cp-actions"><button class="btn alt" id="btnPw" type="button">Change password</button></div>
        <p class="small" id="pwMsg" role="status"></p>
      </section>
      <section>
        <h3 style="margin-top:0">About your data</h3>
        <ul class="small">
          <li>Saved: your name, section, username, an encrypted form of your password, your guide progress and the code you write in the Code Lab.</li>
          <li>Who can see it: you and your instructor. It is used only for this class.</li>
          <li>Your password is never stored as plain text, and nobody (not even your instructor) can read it. A forgotten password is reset, not recovered.</li>
          <li>Ask your instructor if you want your account deleted.</li>
        </ul>
      </section>
    </main>
  </div>
</div>
__SCRIPTS__
</body>
</html>
"""
open(os.path.join(PUB, "index.html"), "w", encoding="utf-8").write(INDEX.replace("__GUIDE__", guide).replace("__SCRIPTS__", tags))
print("built index.html", os.path.getsize(os.path.join(PUB, "index.html")) // 1024, "KB")
