/**
 * @fileoverview Unified local and CI verification orchestrator (npm run check).
 * Sequentially executes: (1) Node.js unit test suite, (2) static bundle compilation,
 * and (3) HTTP smoke tests against dist/.
 */

import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const stages = [
  { label: "1/3 Unit Test Suite", args: ["--test", "tests/unit.test.js"] },
  { label: "2/3 Static Build Compilation", args: ["scripts/build.js"] },
  { label: "3/3 HTTP Smoke Verification", args: ["scripts/smoke-test.js"] }
];

console.log("=== Tech Solutions ReleaseFlow: Full Quality Gate Verification ===");

for (const stage of stages) {
  console.log(`\nRunning ${stage.label}...`);
  const result = spawnSync(process.execPath, stage.args, {
    cwd: ROOT_DIR,
    stdio: "inherit"
  });

  if (result.status !== 0) {
    console.error(`\n[FAILED] Quality gate halted at stage: ${stage.label}`);
    process.exit(result.status ?? 1);
  }
}

console.log("\n[PASSED] All quality gate verification stages succeeded.");
