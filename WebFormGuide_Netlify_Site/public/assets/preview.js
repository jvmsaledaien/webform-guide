/* Builds the page shown in the preview frame from the three project files.
   Shared by the student Code Lab and the teacher dashboard. */
var WFPreview = (function () {
  "use strict";
  var CAPTURE = "(" + function () {
    var send = function (level, args) {
      try { parent.postMessage({ __lab: 1, level: level, text: args.map(fmt).join(" ") }, "*"); } catch (e) {}
    };
    function fmt(v) {
      if (typeof v === "string") return v;
      if (v instanceof Error) return v.name + ": " + v.message;
      if (v === undefined) return "undefined";
      if (typeof v === "function") return "[function " + (v.name || "anonymous") + "]";
      try { var s = JSON.stringify(v); if (s !== undefined) return s; } catch (e) {}
      try { return String(v); } catch (e) { return "[object]"; }
    }
    ["log", "info", "warn", "error"].forEach(function (lv) {
      var orig = console[lv];
      console[lv] = function () { send(lv, Array.prototype.slice.call(arguments)); try { orig.apply(console, arguments); } catch (e) {} };
    });
    window.addEventListener("error", function (e) { send("error", [e.message + (e.lineno ? "  (line " + e.lineno + ")" : "")]); });
    window.addEventListener("unhandledrejection", function (e) { send("error", ["Unhandled promise error: " + fmt(e.reason)]); });
  }.toString() + ")();";
  var CAPTURE_TAG = "<scr" + "ipt>" + CAPTURE + "</scr" + "ipt>";

  function safe(text, closing) { return String(text).replace(new RegExp("</(" + closing + ")", "gi"), "<\\/$1"); }

  function inline(files) {
    var html = files["index.html"] || "", css = files["style.css"] || "", js = files["script.js"] || "";
    var notes = [], lateScript = "";
    var linkRe = /<link\b[^>]*\bhref\s*=\s*["'](?:\.\/)?style\.css["'][^>]*>/i;
    var scriptRe = /<script\b[^>]*\bsrc\s*=\s*["'](?:\.\/)?script\.js["'][^>]*>\s*<\/script>/i;
    if (linkRe.test(html)) html = html.replace(linkRe, function () { return "<style>" + safe(css, "style") + "</style>"; });
    else if (css.trim()) notes.push("style.css has code, but index.html does not link it. Add: <link rel=\"stylesheet\" href=\"style.css\"> inside <head>.");
    var sm = html.match(scriptRe);
    if (sm) {
      var deferred = /\bdefer\b/i.test(sm[0]);
      html = html.replace(scriptRe, function () { return deferred ? "" : "<script>" + safe(js, "script") + "</scr" + "ipt>"; });
      if (deferred) lateScript = "<script>" + safe(js, "script") + "</scr" + "ipt>";
    } else if (js.trim()) notes.push("script.js has code, but index.html does not link it. Add: <script src=\"script.js\" defer></script> inside <head>.");
    if (lateScript) {
      if (/<\/body>/i.test(html)) html = html.replace(/<\/body>/i, function () { return lateScript + "</body>"; });
      else html += lateScript;
    }
    return { html: html, notes: notes };
  }

  function buildDoc(files, withConsole) {
    var r = inline(files), html = r.html;
    if (withConsole) {
      if (/<head[^>]*>/i.test(html)) html = html.replace(/<head[^>]*>/i, function (m) { return m + CAPTURE_TAG; });
      else if (/<html[^>]*>/i.test(html)) html = html.replace(/<html[^>]*>/i, function (m) { return m + CAPTURE_TAG; });
      else if (/<!doctype[^>]*>/i.test(html)) html = html.replace(/<!doctype[^>]*>/i, function (m) { return m + CAPTURE_TAG; });
      else html = CAPTURE_TAG + html;
    }
    return { doc: html, notes: r.notes };
  }

  /* one self-contained file (for downloading and sharing) */
  function singleFile(files) { return inline(files).html; }

  /* split a one-file page into index.html + style.css + script.js */
  function split(html) {
    var css = "", js = "", out = html;
    out = out.replace(/\n?[ \t]*<style>([\s\S]*?)<\/style>/i, function (_, c) { css = c.replace(/^\n+|\s+$/g, ""); return "\n  <link rel=\"stylesheet\" href=\"style.css\">"; });
    out = out.replace(/\n?[ \t]*<script>([\s\S]*?)<\/script>/i, function (_, c) { js = c.replace(/^\n+|\s+$/g, ""); return ""; });
    function dedent(t) {
      var lines = t.split("\n"), min = 999;
      lines.forEach(function (l) { if (l.trim()) min = Math.min(min, l.match(/^ */)[0].length); });
      if (min === 999) return "";
      return lines.map(function (l) { return l.slice(Math.min(min, l.match(/^ */)[0].length)); }).join("\n") + "\n";
    }
    css = css ? dedent(css) : ""; js = js ? dedent(js) : "";
    // the linked script goes in <head> with "defer", like the lessons teach
    if (js) {
      var tag = "  <script src=\"script.js\" defer></scr" + "ipt>\n";
      out = /<\/head>/i.test(out) ? out.replace(/<\/head>/i, function (m) { return tag + m; }) : out + "\n" + tag;
    }
    return { "index.html": out, "style.css": css, "script.js": js };
  }

  return { buildDoc: buildDoc, singleFile: singleFile, split: split };
})();
