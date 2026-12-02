/**
 * @fileoverview Native Node.js HTTP smoke verification script for Tech Solutions ReleaseFlow.
 * Launches a local static file server against dist/, polls the port until ready
 * (eliminating CI race conditions), and verifies HTML entry, CSS/JS asset delivery,
 * and 404 handling for missing routes.
 */

import assert from "node:assert/strict";
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, "..", "dist");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

function createStaticServer(rootDir) {
  return http.createServer(async (req, res) => {
    try {
      const urlPath = (req.url || "/").split("?")[0];
      const relativePath = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
      const resolvedPath = path.resolve(rootDir, relativePath);

      // Prevent path traversal outside dist/
      if (!resolvedPath.startsWith(rootDir)) {
        res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Forbidden");
        return;
      }

      const data = await fs.readFile(resolvedPath);
      const ext = path.extname(resolvedPath);
      res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
      res.end(data);
    } catch {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("404 Not Found");
    }
  });
}

async function waitForServer(baseUrl, retries = 20, delayMs = 50) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await fetch(`${baseUrl}/`);
      if (response.status === 200) return;
    } catch {
      // Server not bound yet; retry after short backoff
    }
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  throw new Error(`HTTP smoke server did not become ready at ${baseUrl}`);
}

export async function runSmokeChecks() {
  const server = createStaticServer(DIST_DIR);

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    await waitForServer(baseUrl);

    // 1. Verify application entry point
    const homeRes = await fetch(`${baseUrl}/`);
    assert.equal(homeRes.status, 200, "Expected HTTP 200 for root index.html");
    const homeHtml = await homeRes.text();
    assert.ok(homeHtml.includes("Tech Solutions ReleaseFlow"), "Expected application heading in HTML");

    // 2. Verify CSS stylesheet delivery
    const cssRes = await fetch(`${baseUrl}/styles/app.css`);
    assert.equal(cssRes.status, 200, "Expected HTTP 200 for styles/app.css");

    // 3. Verify ES6 domain module delivery
    const jsRes = await fetch(`${baseUrl}/src/domain.js`);
    assert.equal(jsRes.status, 200, "Expected HTTP 200 for src/domain.js");

    // 4. Verify 404 handling for non-existent routes
    const missingRes = await fetch(`${baseUrl}/non-existent-route.html`);
    assert.equal(missingRes.status, 404, "Expected HTTP 404 for unknown route");

    console.log("[Smoke] All HTTP smoke assertions passed (/, /styles/app.css, /src/domain.js, 404).");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  runSmokeChecks().catch((err) => {
    console.error("[Smoke] HTTP smoke verification failed:", err);
    process.exitCode = 1;
  });
}
