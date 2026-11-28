// One Netlify Function that serves every /api/* route.
// Storage: Netlify Blobs (built in, no extra account). For local tests set LOCAL_DB_DIR to use plain files instead.
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

export const config = { path: "/api/*" };

/* ------------------------------------------------------------------ storage */
let _db = null;
async function db() {
  if (_db) return _db;
  if (process.env.LOCAL_DB_DIR) {
    const root = process.env.LOCAL_DB_DIR;
    const file = (k) => path.join(root, encodeURIComponent(k) + ".json");
    _db = {
      async get(k) { try { return JSON.parse(await fs.readFile(file(k), "utf8")); } catch { return null; } },
      async set(k, v) { await fs.mkdir(root, { recursive: true }); await fs.writeFile(file(k), JSON.stringify(v)); },
      async del(k) { try { await fs.unlink(file(k)); } catch {} },
      async list(prefix) {
        try { return (await fs.readdir(root)).map((f) => decodeURIComponent(f.replace(/\.json$/, ""))).filter((k) => k.startsWith(prefix)); }
        catch { return []; }
      },
    };
  } else {
    const { getStore } = await import("@netlify/blobs");
    const s = getStore({ name: "opol-guide", consistency: "strong" });
    _db = {
      get: (k) => s.get(k, { type: "json" }),
      set: (k, v) => s.setJSON(k, v),
      del: (k) => s.delete(k),
      async list(prefix) { const r = await s.list({ prefix }); return r.blobs.map((b) => b.key); },
    };
  }
  return _db;
}

/* ------------------------------------------------------------------ helpers */
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const fail = (status, message) => { throw new HttpError(status, message); };

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) fail(500, "The server is not set up yet: AUTH_SECRET is missing (see README).");
  return s;
}
const b64u = (buf) => Buffer.from(buf).toString("base64url");
function sign(payload) {
  const body = b64u(JSON.stringify(payload));
  const mac = crypto.createHmac("sha256", secret()).update(body).digest("base64url");
  return body + "." + mac;
}
function verify(token) {
  if (typeof token !== "string" || !token.includes(".")) return null;
  const [body, mac] = token.split(".");
  const good = crypto.createHmac("sha256", secret()).update(body).digest("base64url");
  const a = Buffer.from(mac), b = Buffer.from(good);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return p.exp > Date.now() ? p : null;
  } catch { return null; }
}
function hashPw(password, salt = crypto.randomBytes(16).toString("hex")) {
  return { s: salt, h: crypto.scryptSync(password, salt, 32).toString("hex") };
}
function checkPw(password, rec) {
  const h = crypto.scryptSync(password, rec.s, 32);
  const g = Buffer.from(rec.h, "hex");
  return h.length === g.length && crypto.timingSafeEqual(h, g);
}
// Accounts made by importing the class list start with the student ID as the password (def = true).
function passwordOk(user, typed) {
  typed = String(typed ?? "");
  if (user.def) return safeEq(normId(typed), user.username);
  return !!user.h && checkPw(typed, user);
}
function safeEq(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
const USER_RE = /^[a-z0-9][a-z0-9._-]{2,29}$/;
const normId = (s) => String(s ?? "").replace(/[\u0000-\u001f\u007f\s]+/g, "").toLowerCase().slice(0, 40);
const ID_RE = /^[a-z0-9]{6,16}$/;
const clean = (s, max) => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const DAY = 86400000;

async function settings(d) { return { registration: true, ...((await d.get("m/settings")) || {}) }; }

async function readBody(req, limit = 600000) {
  const text = await req.text();
  if (text.length > limit) fail(413, "That is too big to save.");
  try { return text ? JSON.parse(text) : {}; } catch { fail(400, "Bad request."); }
}

async function authStudent(req) {
  const h = req.headers.get("authorization") || "";
  const p = verify(h.replace(/^Bearer /, ""));
  if (!p || p.r !== "s") fail(401, "Please log in again.");
  const d = await db();
  const user = await d.get("u/" + p.u);
  if (!user || user.tv !== p.v) fail(401, "Please log in again.");
  return { d, user };
}
function authTeacher(req) {
  const h = req.headers.get("authorization") || "";
  const p = verify(h.replace(/^Bearer /, ""));
  if (!p || p.r !== "t") fail(401, "Teacher login needed.");
}

function summarize(progress) {
  const p = progress || {};
  const cps = p.cps || {}, done = p.done || {}, tests = p.tests || {};
  let cpDone = 0, cpScore = 0, cpTotal = 0;
  for (const k of Object.keys(cps)) { const c = cps[k]; if (c && c.checked) { cpDone++; cpScore += Number(c.score) || 0; cpTotal += Number(c.total) || 0; } }
  const w = tests.work || {};
  return {
    cpDone, cpScore, cpTotal,
    stepsDone: Object.values(done).filter(Boolean).length,
    stepsTotal: Number(p.doneTotal) || 0,
    testsPass: Number(w.pass) || 0, testsTotal: Number(w.total) || 0,
    minutes: Math.round(Number(p.minutes) || 0),
    labsEdited: Object.keys(p.labs || {}).length,
  };
}

/* ------------------------------------------------------------------ routes */
async function handle(req) {
  const url = new URL(req.url);
  const parts = url.pathname.replace(/^\/api\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  const m = req.method;
  const d0 = await db();

  /* ---- health ---- */
  if (parts[0] === "health") return json({ ok: true, registration: (await settings(d0)).registration, setup: { secret: !!process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 16, teacher: !!process.env.TEACHER_PASSWORD, classCode: !!process.env.CLASS_CODE } });

  /* ---- student: register / login ---- */
  if (parts[0] === "register" && m === "POST") {
    const b = await readBody(req, 5000);
    if (!(await settings(d0)).registration) fail(403, "New accounts are closed. Log in with your student ID.");
    const code = process.env.CLASS_CODE;
    if (code && !safeEq(String(b.classCode || "").trim().toLowerCase(), code.trim().toLowerCase())) fail(403, "The class code is not correct. Ask your instructor.");
    const username = normId(b.username);
    const name = clean(b.name, 60), section = clean(b.section, 30), password = String(b.password || "");
    if (!USER_RE.test(username)) fail(400, "Username: 3 to 30 letters or numbers (you can also use . _ -).");
    if (name.length < 2) fail(400, "Please type your full name.");
    if (!section) fail(400, "Please type your section or class.");
    if (password.length < 6 || password.length > 72) fail(400, "Password must be 6 to 72 characters.");
    if (await d0.get("u/" + username)) fail(409, "That username is already taken. Try another.");
    const user = { username, name, section, ...(({ s, h }) => ({ s, h }))(hashPw(password)), tv: crypto.randomBytes(4).toString("hex"),
      created: Date.now(), lastSeen: Date.now(), fails: 0, lockUntil: 0, projectCount: 0, rev: 0, summary: summarize(null) };
    await d0.set("u/" + username, user);
    return json({ token: sign({ u: username, r: "s", v: user.tv, exp: Date.now() + 60 * DAY }), user: { username, name, section, def: false }, progress: null, rev: 0 });
  }
  if (parts[0] === "login" && m === "POST") {
    const b = await readBody(req, 2000);
    const username = normId(b.username);
    const user = USER_RE.test(username) ? await d0.get("u/" + username) : null;
    if (user && user.lockUntil > Date.now()) fail(429, "Too many wrong tries. Wait 10 minutes, or ask your instructor to reset your password.");
    if (!user || !passwordOk(user, b.password)) {
      if (user) { user.fails = (user.fails || 0) + 1; if (user.fails >= 8) { user.lockUntil = Date.now() + 10 * 60000; user.fails = 0; } await d0.set("u/" + username, user); }
      fail(401, "Wrong username or password.");
    }
    user.fails = 0; user.lockUntil = 0; user.lastSeen = Date.now(); await d0.set("u/" + username, user);
    const g = await d0.get("g/" + username);
    return json({ token: sign({ u: username, r: "s", v: user.tv, exp: Date.now() + 60 * DAY }), user: { username, name: user.name, section: user.section, def: !!user.def }, progress: g ? g.progress : null, rev: user.rev || 0 });
  }

  /* ---- teacher login ---- */
  if (parts[0] === "teacher" && parts[1] === "login" && m === "POST") {
    const b = await readBody(req, 2000);
    const pw = process.env.TEACHER_PASSWORD;
    if (!pw) fail(500, "The server is not set up yet: TEACHER_PASSWORD is missing (see README).");
    const meta = (await d0.get("m/teacher")) || { fails: 0, lockUntil: 0 };
    if (meta.lockUntil > Date.now()) fail(429, "Too many wrong tries. Wait 10 minutes.");
    if (!safeEq(String(b.password || ""), pw)) {
      meta.fails++; if (meta.fails >= 8) { meta.lockUntil = Date.now() + 10 * 60000; meta.fails = 0; }
      await d0.set("m/teacher", meta); fail(401, "Wrong teacher password.");
    }
    await d0.set("m/teacher", { fails: 0, lockUntil: 0 });
    return json({ token: sign({ r: "t", exp: Date.now() + 12 * 3600000 }) });
  }

  /* ---- teacher area ---- */
  if (parts[0] === "teacher") {
    authTeacher(req);
    if (parts[1] === "students" && m === "GET") {
      const keys = await d0.list("u/");
      const users = [];
      for (let i = 0; i < keys.length; i += 15) {
        const chunk = await Promise.all(keys.slice(i, i + 15).map((k) => d0.get(k)));
        for (const u of chunk) if (u) users.push({ username: u.username, name: u.name, section: u.section, created: u.created, lastSeen: u.lastSeen, def: !!u.def, imported: !!u.imported, summary: u.summary || summarize(null), projectCount: u.projectCount || 0, locked: (u.lockUntil || 0) > Date.now() });
      }
      return json({ students: users });
    }
    if (parts[1] === "settings") {
      if (m === "GET") return json(await settings(d0));
      if (m === "PUT") { const b = await readBody(req, 1000); const st = { ...(await settings(d0)), registration: !!b.registration }; await d0.set("m/settings", st); return json(st); }
    }
    if (parts[1] === "import" && m === "POST") {
      const b = await readBody(req, 300000);
      const list = Array.isArray(b.students) ? b.students.slice(0, 200) : fail(400, "Bad request.");
      const out = { created: 0, updated: 0, skipped: [], invalid: [] }, seen = new Set();
      for (const row of list) {
        const id = normId(row && row.id), name = clean(row && row.name, 60), section = clean(row && row.section, 30);
        if (!USER_RE.test(id)) { out.invalid.push({ id: String(row && row.id || "").slice(0, 40), reason: "ID must be 3 to 30 letters, numbers, - . or _" }); continue; }
        if (name.length < 2) { out.invalid.push({ id, reason: "Name is missing" }); continue; }
        if (seen.has(id)) { out.skipped.push({ id, reason: "Listed twice" }); continue; }
        seen.add(id);
        const existing = await d0.get("u/" + id);
        if (existing) {
          if (b.updateExisting) { existing.name = name; if (section) existing.section = section; await d0.set("u/" + id, existing); out.updated++; }
          else out.skipped.push({ id, reason: "Already has an account" });
          continue;
        }
        await d0.set("u/" + id, { username: id, name, section: section || "Class", def: true, imported: true, tv: crypto.randomBytes(4).toString("hex"),
          created: Date.now(), lastSeen: 0, fails: 0, lockUntil: 0, projectCount: 0, rev: 0, summary: summarize(null) });
        out.created++;
      }
      return json(out);
    }
    if (parts[1] === "student" && parts[2] && USER_RE.test(parts[2])) {
      const u = parts[2], user = await d0.get("u/" + u);
      if (!user) fail(404, "No such student.");
      if (parts.length === 3 && m === "GET") {
        const g = await d0.get("g/" + u);
        const keys = await d0.list("p/" + u + "/");
        const projects = (await Promise.all(keys.map((k) => d0.get(k)))).filter(Boolean).map((p) => ({ id: p.id, name: p.name, updated: p.updated }));
        return json({ user: { username: u, name: user.name, section: user.section, created: user.created, lastSeen: user.lastSeen, def: !!user.def }, progress: g ? g.progress : null, updated: g ? g.updated : null, projects });
      }
      if (parts[3] === "project" && parts[4] && ID_RE.test(parts[4]) && m === "GET") {
        const p = await d0.get("p/" + u + "/" + parts[4]);
        if (!p) fail(404, "Project not found.");
        return json({ project: p });
      }
      if (parts[3] === "password" && m === "POST") {
        const b = await readBody(req, 2000), pw = String(b.password || "");
        if (b.resetToId) {
          delete user.s; delete user.h; Object.assign(user, { def: true, tv: crypto.randomBytes(4).toString("hex"), fails: 0, lockUntil: 0 });
        } else {
          if (pw.length < 6 || pw.length > 72) fail(400, "Password must be 6 to 72 characters.");
          Object.assign(user, hashPw(pw), { def: false, tv: crypto.randomBytes(4).toString("hex"), fails: 0, lockUntil: 0 });
        }
        await d0.set("u/" + u, user);
        return json({ ok: true });
      }
      if (parts.length === 3 && m === "DELETE") {
        for (const k of await d0.list("p/" + u + "/")) await d0.del(k);
        await d0.del("g/" + u); await d0.del("u/" + u);
        return json({ ok: true });
      }
    }
    fail(404, "Not found.");
  }

  /* ---- student area ---- */
  if (parts[0] === "me" && m === "GET") {
    const { d, user } = await authStudent(req);
    const g = await d.get("g/" + user.username);
    user.lastSeen = Date.now(); await d.set("u/" + user.username, user);
    return json({ user: { username: user.username, name: user.name, section: user.section, def: !!user.def }, progress: g ? g.progress : null, rev: user.rev || 0 });
  }
  if (parts[0] === "progress" && m === "PUT") {
    const { d, user } = await authStudent(req);
    const b = await readBody(req, 500000);
    if (!b.progress || typeof b.progress !== "object" || Array.isArray(b.progress)) fail(400, "Bad request.");
    if (typeof b.rev === "number" && b.rev !== (user.rev || 0) && !b.force) {
      const g = await d.get("g/" + user.username);
      return json({ conflict: true, progress: g ? g.progress : null, rev: user.rev || 0 }, 409);
    }
    user.rev = (user.rev || 0) + 1; user.lastSeen = Date.now(); user.summary = summarize(b.progress);
    await d.set("g/" + user.username, { progress: b.progress, updated: Date.now() });
    await d.set("u/" + user.username, user);
    return json({ ok: true, rev: user.rev });
  }
  if (parts[0] === "password" && m === "POST") {
    const { d, user } = await authStudent(req);
    const b = await readBody(req, 2000), np = String(b.newPassword || "");
    if (!passwordOk(user, b.oldPassword)) fail(401, "Your old password is not correct.");
    if (np.length < 6 || np.length > 72) fail(400, "New password must be 6 to 72 characters.");
    if (normId(np) === user.username) fail(400, "Your new password cannot be your student ID. Choose something only you know.");
    Object.assign(user, hashPw(np), { def: false, tv: crypto.randomBytes(4).toString("hex") });
    await d.set("u/" + user.username, user);
    return json({ ok: true, token: sign({ u: user.username, r: "s", v: user.tv, exp: Date.now() + 60 * DAY }) });
  }
  if (parts[0] === "projects") {
    const { d, user } = await authStudent(req);
    const prefix = "p/" + user.username + "/";
    if (parts.length === 1 && m === "GET") {
      const ps = (await Promise.all((await d.list(prefix)).map((k) => d.get(k)))).filter(Boolean)
        .map((p) => ({ id: p.id, name: p.name, updated: p.updated })).sort((a, b) => b.updated - a.updated);
      return json({ projects: ps });
    }
    const id = parts[1];
    if (!id || !ID_RE.test(id)) fail(400, "Bad project id.");
    if (m === "GET") { const p = await d.get(prefix + id); if (!p) fail(404, "Project not found."); return json({ project: p }); }
    if (m === "PUT") {
      const b = await readBody(req, 500000);
      const files = {}; let total = 0;
      for (const f of ["index.html", "style.css", "script.js"]) {
        const t = String((b.files || {})[f] ?? ""); if (t.length > 150000) fail(413, f + " is too big (150 KB max)."); total += t.length; files[f] = t;
      }
      if (total > 300000) fail(413, "The project is too big (300 KB max).");
      const existing = await d.get(prefix + id);
      if (!existing) { if ((user.projectCount || 0) >= 25) fail(400, "You can keep up to 25 projects. Delete an old one first."); user.projectCount = (user.projectCount || 0) + 1; await d.set("u/" + user.username, user); }
      const rec = { id, name: clean(b.name, 60) || "Untitled", files, updated: Date.now() };
      await d.set(prefix + id, rec);
      return json({ ok: true, updated: rec.updated });
    }
    if (m === "DELETE") {
      if (await d.get(prefix + id)) { await d.del(prefix + id); user.projectCount = Math.max(0, (user.projectCount || 1) - 1); await d.set("u/" + user.username, user); }
      return json({ ok: true });
    }
  }
  fail(404, "Not found.");
}

export default async (req) => {
  try { return await handle(req); }
  catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: "Something went wrong on the server. Try again." }, 500);
  }
};
