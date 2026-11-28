import { spawn } from "node:child_process";
const dir = "/tmp/wfr_" + Date.now();
const srv = spawn("node", ["dev-server.mjs"], { env: { ...process.env, PORT: "8894", LOCAL_DB_DIR: dir, AUTH_SECRET: "r".repeat(32), TEACHER_PASSWORD: "tp123456" }, stdio: "inherit" });
await new Promise(r => setTimeout(r, 800));
const B = "http://localhost:8894/api"; let pass = 0, bad = 0; const ok = (c, m) => { if (c) pass++; else { bad++; console.log("FAIL:", m); } };
const call = async (method, path, body, token) => { const r = await fetch(B + path, { method, headers: { "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
try {
  const tt = (await call("POST", "/teacher/login", { password: "tp123456" })).j.token;
  ok((await call("POST", "/teacher/import", { students: [] })).s === 401, "import needs teacher");
  const list = [
    { id: "2024-0001", name: "Cruz, Ana", section: "BSIT 1-A" }, { id: " 2024-0002 ", name: "Reyes, Ben", section: "BSIT 1-A" },
    { id: "IT-103-A", name: "Dela Cruz, Cora", section: "BSIT 1-B" }, { id: "2024-0001", name: "Dup", section: "x" },
    { id: "ab", name: "Too Short Id", section: "x" }, { id: "2024/0009", name: "Slash", section: "x" }, { id: "2024-0010", name: "", section: "x" },
  ];
  let r = await call("POST", "/teacher/import", { students: list }, tt);
  ok(r.j.created === 3 && r.j.invalid.length === 3 && r.j.skipped.length === 1, "import counts " + JSON.stringify(r.j));
  r = await call("GET", "/health"); ok(r.j.registration === true, "registration default open");
  // login with ID / ID
  r = await call("POST", "/login", { username: "2024-0001", password: "2024-0001" }); ok(r.s === 200 && r.j.user.def === true && r.j.user.name === "Cruz, Ana", "login ID/ID");
  const tok = r.j.token;
  r = await call("POST", "/login", { username: " 2024-0002 ", password: "2024-0002 " }); ok(r.s === 200, "spaces tolerated");
  r = await call("POST", "/login", { username: "it-103-a", password: "IT-103-A" }); ok(r.s === 200, "case tolerated for ID accounts");
  r = await call("POST", "/login", { username: "2024-0001", password: "2024-0002" }); ok(r.s === 401, "other student's ID is not a password");
  r = await call("POST", "/login", { username: "2024-0001", password: "" }); ok(r.s === 401, "empty password rejected");
  // teacher list shows def + never logged in
  r = await call("GET", "/teacher/students", null, tt); const s3 = r.j.students.find(s => s.username === "2024-0010"); ok(!s3, "invalid not created");
  const dela = r.j.students.find(s => s.username === "it-103-a"); ok(dela && dela.def === true && dela.imported === true, "teacher sees def flag");
  // progress works for imported accounts
  r = await call("PUT", "/progress", { progress: { done: { "s1-0": true }, doneTotal: 20, cps: {}, tests: {} }, rev: 0 }, tok); ok(r.s === 200, "imported student can save progress");
  // update existing does not touch password or progress
  r = await call("POST", "/teacher/import", { students: [{ id: "2024-0001", name: "Cruz, Ana Marie", section: "BSIT 1-C" }, { id: "2024-0100", name: "New, Nina", section: "BSIT 1-C" }], updateExisting: false }, tt);
  ok(r.j.created === 1 && r.j.skipped.length === 1 && r.j.updated === 0, "re-import skips existing " + JSON.stringify(r.j));
  r = await call("POST", "/teacher/import", { students: [{ id: "2024-0001", name: "Cruz, Ana Marie", section: "BSIT 1-C" }], updateExisting: true }, tt); ok(r.j.updated === 1, "update existing");
  r = await call("GET", "/me", null, tok); ok(r.s === 200 && r.j.user.name === "Cruz, Ana Marie" && r.j.progress.done["s1-0"] === true, "update kept progress and token");
  // change password clears def
  r = await call("POST", "/password", { oldPassword: "wrong", newPassword: "betterpass" }, tok); ok(r.s === 401, "wrong old");
  r = await call("POST", "/password", { oldPassword: "2024-0001", newPassword: "betterpass" }, tok); ok(r.s === 200, "change from ID password");
  r = await call("POST", "/login", { username: "2024-0001", password: "2024-0001" }); ok(r.s === 401, "ID no longer works after change");
  r = await call("POST", "/login", { username: "2024-0001", password: "betterpass" }); ok(r.s === 200 && r.j.user.def === false, "new password works");
  // teacher reset to ID
  r = await call("POST", "/teacher/student/2024-0001/password", { resetToId: true }, tt); ok(r.s === 200, "reset to id");
  r = await call("POST", "/login", { username: "2024-0001", password: "betterpass" }); ok(r.s === 401, "old password dead");
  r = await call("POST", "/login", { username: "2024-0001", password: "2024-0001" }); ok(r.s === 200 && r.j.user.def === true, "ID works again");
  // teacher set explicit password on ID account
  r = await call("POST", "/teacher/student/2024-0002/password", { password: "teachset1" }, tt); ok(r.s === 200, "teacher sets password");
  ok((await call("POST", "/login", { username: "2024-0002", password: "2024-0002" })).s === 401, "ID stops working");
  // registration toggle
  r = await call("PUT", "/teacher/settings", { registration: false }, tt); ok(r.j.registration === false, "close registration");
  ok((await call("GET", "/health")).j.registration === false, "health reports closed");
  r = await call("POST", "/register", { username: "sneaky", name: "Sneaky Pete", section: "x", password: "abcdef" }); ok(r.s === 403, "register blocked");
  ok((await call("POST", "/login", { username: "2024-0100", password: "2024-0100" })).s === 200, "login still fine");
  // lockout still applies on ID accounts
  for (let i = 0; i < 8; i++) await call("POST", "/login", { username: "it-103-a", password: "nope" });
  ok((await call("POST", "/login", { username: "it-103-a", password: "it-103-a" })).s === 429, "lockout applies");
  // large import batch
  const big = Array.from({ length: 200 }, (_, i) => ({ id: "2025-" + String(i).padStart(4, "0"), name: "Student " + i, section: "Big" }));
  const t0 = Date.now(); r = await call("POST", "/teacher/import", { students: big }, tt); ok(r.j.created === 200, "200 in one batch"); console.log("200 students imported in", Date.now() - t0, "ms");
} finally { srv.kill(); }
console.log(bad ? "FAILED " + bad : "ROSTER API TESTS PASSED", "(" + pass + " ok)"); process.exit(bad ? 1 : 0);
