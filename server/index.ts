import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";
import { app } from "./app.ts";
import { sessionSecret } from "./auth.ts";
import { seedIfEmpty } from "./seed.ts";
import { migrateInterests } from "./interest-migrate.ts";
import { fillSampleDetails } from "./sample-details.ts";

seedIfEmpty();
fillSampleDetails();
migrateInterests();
sessionSecret();

const port = Number(process.env.PORT || 8787);

const server = createServer(async (req, res) => {
  try {
    if (req.url?.startsWith("/api/")) {
      const response = await app.fetch(await toRequest(req));
      const type = response.headers.get("content-type") || "";
      if (type.includes("text/event-stream") && response.body) {
        const headers: Record<string, string | string[]> = {};
        response.headers.forEach((value, key) => {
          if (key.toLowerCase() !== "set-cookie") headers[key] = value;
        });
        res.writeHead(response.status, headers);
        const reader = response.body.getReader();
        req.on("close", () => {
          void reader.cancel();
        });
        const pump = async () => {
          const { done, value } = await reader.read();
          if (done) {
            res.end();
            return;
          }
          res.write(Buffer.from(value));
          await pump();
        };
        await pump().catch(() => res.end());
        return;
      }
      res.statusCode = response.status;
      const cookies = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
      if (cookies.length) res.setHeader("set-cookie", cookies);
      response.headers.forEach((value, key) => {
        if (key.toLowerCase() !== "set-cookie") res.setHeader(key, value);
      });
      res.end(Buffer.from(await response.arrayBuffer()));
      return;
    }
    serveStatic(req, res);
  } catch (error) {
    console.error(error);
    res.statusCode = 500;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ error: "Something went wrong." }));
  }
});

async function toRequest(req: IncomingMessage): Promise<Request> {
  const host = req.headers.host || `127.0.0.1:${port}`;
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (key.toLowerCase() === "x-fireside-ip") continue;
    if (typeof value === "string") headers.set(key, value);
    else if (Array.isArray(value)) headers.set(key, value.join(", "));
  }
  headers.set("x-fireside-ip", req.socket.remoteAddress || "unknown");
  const method = req.method || "GET";
  const body = method === "GET" || method === "HEAD" ? undefined : Buffer.from(await readBody(req));
  return new Request(`http://${host}${req.url}`, { method, headers, body });
}

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolveBody, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    req.on("end", () => resolveBody(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function serveStatic(req: IncomingMessage, res: ServerResponse) {
  if (process.env.NODE_ENV !== "production") {
    res.statusCode = 404;
    res.end("API only. Use the Vite dev server.");
    return;
  }
  const root = resolve("dist");
  const url = new URL(req.url || "/", "http://localhost");
  const relative = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
  const candidate = relative === "/" || relative === sep ? join(root, "index.html") : resolve(root, relative.replace(/^\//, ""));
  const inside = candidate === root || candidate.startsWith(root + sep);
  const file = inside && existsSync(candidate) && !candidate.endsWith(`${sep}index.html`) ? candidate : join(root, "index.html");
  if (!existsSync(file)) {
    res.statusCode = 404;
    res.end("Build the app first.");
    return;
  }
  const types: Record<string, string> = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".webmanifest": "application/manifest+json",
    ".woff2": "font/woff2",
  };
  res.setHeader("content-type", types[extname(file)] || "application/octet-stream");
  res.end(readFileSync(file));
}

server.listen(port, "0.0.0.0", () => {
  console.log(`Fireside listening on 0.0.0.0:${port}`);
});
