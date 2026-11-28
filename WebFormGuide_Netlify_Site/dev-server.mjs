// Local test server: serves ./public and runs the real API function with file storage. Use: npm run dev:local
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
process.env.LOCAL_DB_DIR ||= path.join(path.dirname(fileURLToPath(import.meta.url)), ".local-data");
process.env.AUTH_SECRET ||= "local-dev-secret-change-me-please";
process.env.TEACHER_PASSWORD ||= "teacher123";
const { default: api } = await import("./netlify/functions/api.mjs");
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "public");
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
const port = Number(process.env.PORT || 8888);
http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, "http://localhost");
    if (u.pathname.startsWith("/api/")) {
      const chunks = []; for await (const c of req) chunks.push(c);
      const body = chunks.length ? Buffer.concat(chunks) : undefined;
      const r = await api(new Request("http://localhost" + req.url, { method: req.method, headers: req.headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : body }));
      res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer())); return;
    }
    let p = decodeURIComponent(u.pathname); if (p.endsWith("/")) p += "index.html";
    const file = path.join(root, p); if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
    const data = await fs.readFile(file);
    res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" }); res.end(data);
  } catch (e) { res.writeHead(e.code === "ENOENT" ? 404 : 500); res.end(e.code === "ENOENT" ? "Not found" : String(e)); }
}).listen(port, () => console.log("Local site on http://localhost:" + port + "  (teacher password: " + process.env.TEACHER_PASSWORD + ")"));
