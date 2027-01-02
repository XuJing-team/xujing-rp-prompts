/**
 * Public Repository Integrity & Secret Hygiene Verifier
 * Runs in both local builds and GitHub Actions CI.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const SECRET_PATTERNS = [
  { name: "api-key", regex: /sk-[A-Za-z0-9]{16,}/ },
  { name: "github-pat", regex: /github_pat_[A-Za-z0-9_]{20,}/ },
  { name: "hf-token", regex: /hf_[A-Za-z0-9]{20,}/ },
  { name: "discord-webhook", regex: /discord(?:app)?\.com\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+/i },
  { name: "db-url-var", regex: /\bDATABASE_URL\s*=/ },
];

const IGNORE_DIRS = new Set([".git", "node_modules"]);
const IGNORE_FILES = new Set(["verify-repo.mjs"]);

function scanSecrets(dir) {
  const hits = [];
  function walk(cur) {
    for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
      if (IGNORE_DIRS.has(entry.name)) continue;
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (/\.(md|json|jsonl|mjs|yml|yaml|txt|sh)$/i.test(entry.name) && !IGNORE_FILES.has(entry.name)) {
        const text = fs.readFileSync(full, "utf8");
        for (const rule of SECRET_PATTERNS) {
          if (rule.regex.test(text)) {
            hits.push({ file: path.relative(dir, full), rule: rule.name });
          }
        }
      }
    }
  }
  walk(dir);
  return hits;
}

function verifyMirror(dir) {
  const mirrorDir = path.join(dir, "hf-mirror");
  const required = [
    "README.md",
    "LICENSE",
    "UPDATES.md",
    "benchmark-cards.jsonl",
    "check-reply.mjs",
    "check-worldbook.mjs",
    "presets/xujing-gemini-3-flash-static.json",
    "presets/xujing-deepseek-v3-static.json",
    "presets/xujing-glm-5-flash-static.json",
    "presets/xujing-grok-4-static.json",
  ];
  const errors = [];
  for (const rel of required) {
    const full = path.join(mirrorDir, rel);
    if (!fs.existsSync(full)) {
      errors.push(`Missing hf-mirror/${rel}`);
    } else if (rel.endsWith(".json")) {
      JSON.parse(fs.readFileSync(full, "utf8"));
    }
  }
  if (errors.length === 0) {
    const readme = fs.readFileSync(path.join(mirrorDir, "README.md"), "utf8");
    if (!readme.includes("data_files:") || !readme.includes("benchmark-cards.jsonl")) {
      errors.push("hf-mirror/README.md missing YAML configs data_files: benchmark-cards.jsonl");
    }
  }
  return errors;
}

const secretHits = scanSecrets(rootDir);
if (secretHits.length > 0) {
  console.error("SECRET SCAN FAILED:", JSON.stringify(secretHits, null, 2));
  process.exit(1);
}
const mirrorErrors = verifyMirror(rootDir);
if (mirrorErrors.length > 0) {
  console.error("HF MIRROR CHECK FAILED:", mirrorErrors.join(" | "));
  process.exit(1);
}
console.log("VERIFY_OK: 0 secrets found, all presets and hf-mirror files valid.");
