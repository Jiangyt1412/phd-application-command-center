// # Serve static application assets on a fixed loopback origin to preserve browser storage.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("./dist/", import.meta.url));
const testRoot = fileURLToPath(new URL("./tests/", import.meta.url));
const port = Number(process.env.PORT || 4173);
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
};
http
  .createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      const isTest = url.pathname.startsWith("/__qa__/");
      const base = isTest ? testRoot : root;
      const relative =
        decodeURIComponent(
          isTest ? url.pathname.slice("/__qa__/".length) : url.pathname,
        ).replace(/^\/+/, "") || "index.html";
      const filename = path.resolve(base, relative);
      if (!filename.startsWith(base)) {
        res.writeHead(403).end("Forbidden");
        return;
      }
      const data = await readFile(filename);
      res.writeHead(200, {
        "Content-Type":
          mime[path.extname(filename)] || "application/octet-stream",
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(data);
    } catch {
      res.writeHead(404).end("Not found");
    }
  })
  .listen(port, "127.0.0.1", () =>
    console.log(`Local: http://127.0.0.1:${port}\nPress Ctrl+C to stop.`),
  );
