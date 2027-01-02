import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const mirrorDir = path.join(rootDir, "hf-mirror");
const presetsDir = path.join(mirrorDir, "presets");

fs.rmSync(mirrorDir, { recursive: true, force: true });
fs.mkdirSync(presetsDir, { recursive: true });

fs.copyFileSync(path.join(rootDir, "huggingface", "README.md"), path.join(mirrorDir, "README.md"));
fs.copyFileSync(path.join(rootDir, "LICENSE"), path.join(mirrorDir, "LICENSE"));
fs.copyFileSync(path.join(rootDir, "UPDATES.md"), path.join(mirrorDir, "UPDATES.md"));
fs.copyFileSync(path.join(rootDir, "eval", "benchmark-cards.jsonl"), path.join(mirrorDir, "benchmark-cards.jsonl"));
fs.copyFileSync(path.join(rootDir, "eval", "check-reply.mjs"), path.join(mirrorDir, "check-reply.mjs"));
fs.copyFileSync(path.join(rootDir, "eval", "check-worldbook.mjs"), path.join(mirrorDir, "check-worldbook.mjs"));

const builtDir = path.join(rootDir, "dist", "sillytavern");
for (const name of fs.readdirSync(builtDir)) {
  if (name.endsWith(".json")) {
    fs.copyFileSync(path.join(builtDir, name), path.join(presetsDir, name));
  }
}

console.log("Built hf-mirror/ cleanly with", fs.readdirSync(presetsDir).length, "presets.");
