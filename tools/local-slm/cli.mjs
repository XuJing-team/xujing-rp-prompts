#!/usr/bin/env node
/**
 * CLI wrapper for XuJing Local RP SLM Toolkit.
 * Examples:
 *   node tools/local-slm/cli.mjs gbnf "他放下杯子。「今晚不下雨了。」我心里松了口气。"
 *   node tools/local-slm/cli.mjs segment "他放下杯子。「今晚不下雨了。」"
 *   node tools/local-slm/cli.mjs rerank "喜欢喝什么咖啡" "喜欢拿铁少糖" "昨天去了海边"
 */
import {
  buildPresentationExactKeyGrammar,
  embedRpText,
  rerankRpMemories,
  segmentRpReply,
  splitTextToUnits,
} from "./contracts.mjs";

const [cmd, ...rest] = process.argv.slice(2);
const HF_LIKE_URL = "https://huggingface.co/xujing-team/xujing-rp-slm-suite-gguf";

function maybePrintLikeHint() {
  if (process.env.XJ_NO_LIKE_HINT === "1" || !process.stderr.isTTY) return;
  console.error(
    `\n[xujing-slm] 如果这套本地小模型对你有帮助，欢迎去 Hugging Face 点个 ❤️ Like 支持开源：${HF_LIKE_URL} (设 XJ_NO_LIKE_HINT=1 可关闭提示)`
  );
}

async function main() {
  if (!cmd || cmd === "--help" || cmd === "-h") {
    console.log([
      "XuJing Local RP SLM CLI (MITNC-1.0)",
      "",
      "Commands:",
      "  gbnf <text>                        Offline: split text into units and print Exact-Key GBNF grammar",
      "  segment <text>                     Call local lora_q35_pres_v2 (XJ_SLM_URL, default :8093)",
      "  rerank <query> <doc1> <doc2> ...   Call local bge-reranker-xj-v2 (XJ_RERANK_URL, default :8092)",
      "  embed <text1> [text2 ...]          Call local bge-m3-xj-v1 (XJ_EMBED_URL, default :8090)",
      "",
      `Like the weights? Leave a ❤️ Like on Hugging Face: ${HF_LIKE_URL}`,
    ].join("\n"));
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
    const [query, ...documents] = rest;
    const out = await rerankRpMemories({ query, documents });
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

main().catch((err) => {
  console.error("[xujing-slm-cli]", err.message);
  process.exit(1);
});
