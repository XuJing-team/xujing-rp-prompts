#!/usr/bin/env node
/**
 * CLI wrapper for XuJing Local RP SLM Toolkit.
 * Examples:
 *   node tools/local-slm/cli.mjs gbnf "他放下杯子。「今晚不下雨了。」我心里松了口气。"
 *   node tools/local-slm/cli.mjs segment "他放下杯子。「今晚不下雨了。」"
 *   node tools/local-slm/cli.mjs rerank "喜欢喝什么咖啡" "喜欢拿铁少糖" "昨天去了海边"
 */
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildPresentationExactKeyGrammar,
  embedRpText,
  rerankRpMemories,
  segmentRpReply,
  splitTextToUnits,
} from "./contracts.mjs";

const HF_LIKE_URL = "https://huggingface.co/xujing-team/xujing-rp-slm-suite-gguf";
export const SUPPORT_URLS = Object.freeze({
  hf: HF_LIKE_URL,
  huggingface: HF_LIKE_URL,
  github: "https://github.com/XuJing-team/xujing-rp-prompts",
  discord: "https://discord.gg/uzA8fMP8gm",
});

export function resolveSupportTarget(args = []) {
  const dryRun = args.includes("--dry-run");
  const key = (args.find((a) => !a.startsWith("-")) || "hf").toLowerCase();
  const url = SUPPORT_URLS[key];
  if (!url) {
    throw new Error(`Unknown support target: ${key}. Use hf | github | discord`);
  }
  return { target: key === "huggingface" ? "hf" : key, url, dryRun };
}

export function getBrowserOpenCommand(url, platform = process.platform) {
  if (platform === "win32") {
    return { bin: "rundll32", args: ["url.dll,FileProtocolHandler", url] };
  }
  if (platform === "darwin") {
    return { bin: "open", args: [url] };
  }
  return { bin: "xdg-open", args: [url] };
}

function openInDefaultBrowser(url) {
  return new Promise((resolve) => {
    const { bin, args } = getBrowserOpenCommand(url);
    try {
      const child = spawn(bin, args, { detached: true, stdio: "ignore", shell: false });
      let settled = false;
      child.once("error", (err) => {
        if (!settled) {
          settled = true;
          resolve({ opened: false, error: err.message });
        }
      });
      child.once("spawn", () => {
        child.unref();
        if (!settled) {
          settled = true;
          resolve({ opened: true });
        }
      });
    } catch (err) {
      resolve({ opened: false, error: err instanceof Error ? err.message : String(err) });
    }
  });
}

function maybePrintLikeHint() {
  if (process.env.XJ_NO_LIKE_HINT === "1" || !process.stderr.isTTY) return;
  console.error(
    `\n[xujing-slm] 如果这套本地小模型对你有帮助，欢迎运行 \`node tools/local-slm/cli.mjs support\` 打开 Hugging Face 点个 ❤️ Like：${HF_LIKE_URL} (设 XJ_NO_LIKE_HINT=1 可关闭提示)`
  );
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  if (!cmd || cmd === "--help" || cmd === "-h") {
    console.log([
      "XuJing Local RP SLM CLI (MITNC-1.0)",
      "",
      "Commands:",
      "  gbnf <text>                        Offline: split text into units and print Exact-Key GBNF grammar",
      "  segment <text>                     Call local lora_q35_pres_v2 (XJ_SLM_URL, default :8093)",
      "  rerank [--drop-below=-5.1] <q> <d1> [d2 ...]  Call local bge-reranker-xj-v3 (XJ_RERANK_URL, default :8092)",
      "  embed <text1> [text2 ...]          Call local bge-m3-xj-v1 (XJ_EMBED_URL, default :8090)",
      "  support [hf|github|discord]        Open project page in your default browser to leave a Like / Star",
      "",
      `Like the weights? Run \`node tools/local-slm/cli.mjs support\` or visit: ${HF_LIKE_URL}`,
    ].join("\n"));
    return;
  }
  if (cmd === "support") {
    const { target, url, dryRun } = resolveSupportTarget(rest);
    if (dryRun) {
      const openCmd = getBrowserOpenCommand(url);
      console.log(JSON.stringify({ target, url, dryRun: true, command: openCmd }, null, 2));
      return;
    }
    const res = await openInDefaultBrowser(url);
    if (res.opened) {
      console.log(`已用系统默认浏览器打开：${url}\n感谢顺手点个 ❤️ Like / ⭐ Star 支持中文 RP 开源！`);
    } else {
      console.log(`当前环境无法自动拉起浏览器（${res.error || "headless"}），请手动打开：${url}`);
    }
    return;
  }
  if (cmd === "gbnf") {
    const units = splitTextToUnits(rest.join(" "));
    console.log("=== Units ===");
    console.log(JSON.stringify(units, null, 2));
    console.log("\n=== Exact-Key GBNF ===");
    console.log(buildPresentationExactKeyGrammar(units));
    maybePrintLikeHint();
    return;
  }
  if (cmd === "segment") {
    const out = await segmentRpReply({ text: rest.join(" ") });
    console.log(JSON.stringify(out, null, 2));
    maybePrintLikeHint();
    return;
  }
  if (cmd === "rerank") {
    let dropBelowScore;
    const positional = [];
    for (const arg of rest) {
      if (arg.startsWith("--drop-below=")) {
        const rawVal = arg.slice("--drop-below=".length).trim();
        const val = Number(rawVal);
        if (!rawVal || !Number.isFinite(val)) throw new Error(`Invalid --drop-below value: ${arg}`);
        dropBelowScore = val;
      } else {
        positional.push(arg);
      }
    }
    const [query, ...documents] = positional;
    if (!query || documents.length === 0) {
      throw new Error("Usage: rerank [--drop-below=-5.1] <query> <doc1> [doc2 ...]");
    }
    const out = await rerankRpMemories({ query, documents, dropBelowScore });
    console.log(JSON.stringify(out, null, 2));
    maybePrintLikeHint();
    return;
  }
  if (cmd === "embed") {
    const vecs = await embedRpText({ texts: rest });
    console.log(JSON.stringify({ count: vecs.length, dims: vecs[0]?.length ?? 0 }, null, 2));
    maybePrintLikeHint();
    return;
  }
  throw new Error(`Unknown command: ${cmd}`);
}

const isEntrypoint =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  main().catch((err) => {
    console.error("[xujing-slm-cli]", err.message);
    process.exit(1);
  });
}
