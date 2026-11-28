import { spawn } from "node:child_process";
import fs from "node:fs";
const dir = "/tmp/wfdb_" + Date.now();
const env = { ...process.env, PORT: "8899", LOCAL_DB_DIR: dir, AUTH_SECRET: "x".repeat(32), TEACHER_PASSWORD: "tpass99", CLASS_CODE: "OPOL-2026" };
const srv = spawn("node", ["dev-server.mjs"], { env, stdio: "inherit" });
await new Promise(r => setTimeout(r, 800));
const B = "http://localhost:8899/api";
let pass = 0, bad = 0;
const ok = (c, m) => { if (c) pass++; else { bad++; console.log("FAIL:", m); } };
async function call(method, path, body, token) {
  const r = await fetch(B + path, { method, headers: { "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { s: r.status, j: await r.json().catch(() => ({})) };
}
try {
  ok((await call("GET", "/health")).j.setup.classCode, "health");
  const reg = { username: "Ana.Cruz", name: "Ana Cruz", section: "BSIT 1-A", password: "secret1", classCode: "OPOL-2026" };
  ok((await call("POST", "/register", { ...reg, classCode: "nope" })).s === 403, "bad class code");
  ok((await call("POST", "/register", { ...reg, username: "a!" })).s === 400, "bad username");
  ok((await call("POST", "/register", { ...reg, password: "123" })).s === 400, "short pw");
  let r = await call("POST", "/register", reg); ok(r.s === 200 && r.j.token, "register"); const tok = r.j.token;
  ok(r.j.user.username === "ana.cruz", "username lowercased");
  ok((await call("POST", "/register", reg)).s === 409, "duplicate");
  ok(!fs.readFileSync(dir + "/" + encodeURIComponent("u/ana.cruz") + ".json", "utf8").includes("secret1"), "no plain password");
  r = await call("POST", "/login", { username: "ana.cruz", password: "wrong" }); ok(r.s === 401, "wrong pw");
  r = await call("POST", "/login", { username: "ANA.cruz", password: "secret1" }); ok(r.s === 200 && r.j.progress === null, "login");
  ok((await call("GET", "/me")).s === 401, "me needs token");
  ok((await call("GET", "/me", null, "abc.def")).s === 401, "forged token");
  // progress
  const prog = { done: { "s1-0": true, "s1-1": true, "s2-0": false }, doneTotal: 30, cps: { cp1: { checked: true, score: 4, total: 5, answers: [1, 2, 0, "input", 0] }, cp2: { checked: false } }, tests: { work: { pass: 16, total: 16 } }, minutes: 12.4, labs: { "4": "<p>x</p>" } };
  r = await call("PUT", "/progress", { progress: prog, rev: 0 }, tok); ok(r.s === 200 && r.j.rev === 1, "save progress");
  r = await call("PUT", "/progress", { progress: prog, rev: 0 }, tok); ok(r.s === 409 && r.j.conflict && r.j.progress.minutes === 12.4, "conflict returns server copy");
  r = await call("GET", "/me", null, tok); ok(r.j.progress.cps.cp1.score === 4 && r.j.rev === 1, "me returns progress");
  // projects
  const files = { "index.html": "<h1>Hi</h1>", "style.css": "h1{color:red}", "script.js": "console.log(1)" };
  r = await call("PUT", "/projects/abc12345", { name: "My first", files }, tok); ok(r.s === 200, "save project");
  r = await call("PUT", "/projects/BAD", { name: "x", files }, tok); ok(r.s === 400, "bad project id");
  r = await call("PUT", "/projects/abc12345", { name: "My first v2", files: { ...files, "script.js": "x".repeat(160000) } }, tok); ok(r.s === 413, "file too big");
  r = await call("GET", "/projects", null, tok); ok(r.j.projects.length === 1 && r.j.projects[0].name === "My first", "list projects");
  r = await call("GET", "/projects/abc12345", null, tok); ok(r.j.project.files["index.html"] === "<h1>Hi</h1>", "get project");
  // second student
  const b = await call("POST", "/register", { username: "ben", name: "Ben Reyes", section: "BSIT 1-B", password: "benpass", classCode: "opol-2026" }); ok(b.s === 200, "second student (class code not case sensitive)");
  // isolation: ben cannot read ana's project
  r = await call("GET", "/projects/abc12345", null, b.j.token); ok(r.s === 404, "projects are private");
  // teacher
  ok((await call("GET", "/teacher/students", null, tok)).s === 401, "student token cannot use teacher api");
  ok((await call("POST", "/teacher/login", { password: "bad" })).s === 401, "bad teacher pw");
  r = await call("POST", "/teacher/login", { password: "tpass99" }); ok(r.s === 200, "teacher login"); const tt = r.j.token;
  r = await call("GET", "/teacher/students", null, tt); ok(r.j.students.length === 2, "teacher list");
  const ana = r.j.students.find(s => s.username === "ana.cruz");
  ok(ana.summary.cpDone === 1 && ana.summary.cpScore === 4 && ana.summary.stepsDone === 2 && ana.summary.stepsTotal === 30 && ana.summary.testsPass === 16 && ana.projectCount === 1, "summary " + JSON.stringify(ana));
  ok(!JSON.stringify(r.j).includes('"h"'), "no hashes leak to teacher list");
  r = await call("GET", "/teacher/student/ana.cruz", null, tt); ok(r.j.progress.labs["4"] === "<p>x</p>" && r.j.projects.length === 1, "teacher detail");
  r = await call("GET", "/teacher/student/ana.cruz/project/abc12345", null, tt); ok(r.j.project.name === "My first", "teacher project view");
  // password reset invalidates old token
  r = await call("POST", "/teacher/student/ana.cruz/password", { password: "newpass1" }, tt); ok(r.s === 200, "reset pw");
  ok((await call("GET", "/me", null, tok)).s === 401, "old token invalid after reset");
  ok((await call("POST", "/login", { username: "ana.cruz", password: "newpass1" })).s === 200, "login with new pw");
  // change password by student
  const l = await call("POST", "/login", { username: "ben", password: "benpass" });
  r = await call("POST", "/password", { oldPassword: "x", newPassword: "another1" }, l.j.token); ok(r.s === 401, "wrong old pw");
  r = await call("POST", "/password", { oldPassword: "benpass", newPassword: "another1" }, l.j.token); ok(r.s === 200 && r.j.token, "change pw");
  // lockout
  for (let i = 0; i < 8; i++) await call("POST", "/login", { username: "ben", password: "zzzzzz" });
  r = await call("POST", "/login", { username: "ben", password: "another1" }); ok(r.s === 429, "lockout after 8 fails");
  // delete
  r = await call("DELETE", "/teacher/student/ben", null, tt); ok(r.s === 200, "delete student");
  r = await call("GET", "/teacher/students", null, tt); ok(r.j.students.length === 1, "student removed");
  // expired token
} finally { srv.kill(); }
console.log(bad ? "FAILED " + bad : "ALL API TESTS PASSED", "(" + pass + " ok)");
process.exit(bad ? 1 : 0);
