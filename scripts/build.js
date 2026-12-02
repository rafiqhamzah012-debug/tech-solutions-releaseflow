/**
 * @fileoverview Zero-dependency static site compiler for Tech Solutions ReleaseFlow.
 * Copies index.html, styles/, and src/ into a clean dist/ output artifact ready for
 * smoke verification and GitHub Pages staging deployment.
 */

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const DIST_DIR = path.join(ROOT_DIR, "dist");

async function copyDirectory(src, dest) {
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      await copyDirectory(srcPath, destPath);
    } else {
      await fs.copyFile(srcPath, destPath);
    }
  }
}

export async function buildStaticBundle() {
  const startTime = performance.now();

  await fs.rm(DIST_DIR, { recursive: true, force: true });
  await fs.mkdir(DIST_DIR, { recursive: true });

  // Copy entry HTML and modular static assets
  await fs.copyFile(path.join(ROOT_DIR, "index.html"), path.join(DIST_DIR, "index.html"));
  await copyDirectory(path.join(ROOT_DIR, "styles"), path.join(DIST_DIR, "styles"));
  await copyDirectory(path.join(ROOT_DIR, "src"), path.join(DIST_DIR, "src"));

  // Emit .nojekyll so GitHub Pages serves ES module paths cleanly
  await fs.writeFile(path.join(DIST_DIR, ".nojekyll"), "", "utf8");

  const elapsedMs = (performance.now() - startTime).toFixed(1);
  console.log(`[Build] Static bundle compiled cleanly to dist/ in ${elapsedMs}ms.`);
}

// Execute when run directly from CLI
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  buildStaticBundle().catch((err) => {
    console.error("[Build] Static compilation failed:", err);
    process.exitCode = 1;
  });
}
