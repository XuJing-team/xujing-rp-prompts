#!/usr/bin/env node
/**
 * XuJing Local RP SLM — Zero-Dependency MCP Server (JSON-RPC 2.0 over stdio)
 * License: MIT + NO CLAUDE (MITNC-1.0)
 *
 * Exposes 4 local llama-server backed tools to any MCP-compatible host/workflow:
 *   - rp_embed_text        (bge-m3-xj-v1)
 *   - rp_rerank_memories   (bge-reranker-xj-v2)
 *   - rp_segment_reply     (lora_q35_pres_v2 + Exact-Key GBNF)
 *   - rp_consolidate_mems  (lora_q35_cons_r4 + deterministic temporal validator)
 */
import readline from "node:readline";
import {
  consolidateRpMemories,
  embedRpText,
  rerankRpMemories,
  segmentRpReply,
} from "./contracts.mjs";

const TOOLS = [
  {
    name: "rp_embed_text",
    description: "Embed Chinese roleplay memories or queries using local bge-m3-xj-v1 GGUF via llama-server.",
    inputSchema: {
      type: "object",
      properties: {
        texts: { type: "array", items: { type: "string" }, description: "Texts to embed." },
      },
      required: ["texts"],
    },
  },
  {
    name: "rp_rerank_memories",
    description: "Rerank candidate roleplay memories against the current turn query using local bge-reranker-xj-v2 GGUF.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Current turn query or dialogue context." },
        documents: { type: "array", items: { type: "string" }, description: "Candidate memory strings." },
        topN: { type: "number", description: "Max results to return (default 8)." },
      },
      required: ["query", "documents"],
    },
  },
  {
    name: "rp_segment_reply",
    description: "Label a Chinese roleplay reply into action / dialogue / thought / narration segments using lora_q35_pres_v2 + Exact-Key GBNF.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Raw roleplay reply text." },
        currentCharacterName: { type: "string", description: "Optional character name for third-person POV." },
        pov: { type: "string", enum: ["first_person", "third_person_name", "third_person_pronoun:he", "third_person_pronoun:she"] },
      },
      required: ["text"],
    },
  },
  {
    name: "rp_consolidate_mems",
    description: "Judge a cluster of related memories (canonical / supersede / cancel / distinct / validUntil) using lora_q35_cons_r4 with deterministic guardrails.",
    inputSchema: {
      type: "object",
      properties: {
        members: {
          type: "array",
          items: {
            type: "object",
            properties: {
              ref: { type: "string" },
              createdAt: { type: "string" },
              nodeType: { type: "string" },
              status: { type: "string" },
              subjectRef: { type: "string" },
              content: { type: "string" },
            },
            required: ["ref", "createdAt", "content"],
          },
        },
      },
      required: ["members"],
    },
  },
];

function send(msg) {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
}

export async function handleRpcRequest(req, deps = {}) {
  const { id, method, params } = req;
  if (method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "xujing-local-rp-slm", version: "1.3.2" },
      },
    };
  }
  if (method === "notifications/initialized") return null;
  if (method === "tools/list") {
    return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
  }
  if (method === "tools/call") {
    const name = params?.name;
    const args = params?.arguments || {};
    const fetchFn = deps.fetchFn || fetch;
    try {
      let data;
      if (name === "rp_embed_text") {
        data = await embedRpText({ texts: args.texts, fetchFn });
      } else if (name === "rp_rerank_memories") {
        data = await rerankRpMemories({ query: args.query, documents: args.documents, topN: args.topN ?? 8, fetchFn });
      } else if (name === "rp_segment_reply") {
        data = await segmentRpReply({
          text: args.text,
          currentCharacterName: args.currentCharacterName,
          pov: args.pov || "first_person",
          fetchFn,
        });
      } else if (name === "rp_consolidate_mems") {
        data = await consolidateRpMemories({ members: args.members, fetchFn });
      } else {
        return { jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${name}` } };
      }
      return {
        jsonrpc: "2.0",
        id,
        result: { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] },
      };
    } catch (err) {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          isError: true,
          content: [{ type: "text", text: err instanceof Error ? err.message : String(err) }],
        },
      };
    }
  }
  return { jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } };
}

if (process.argv[1] && process.argv[1].endsWith("mcp-server.mjs")) {
  if (process.env.XJ_NO_LIKE_HINT !== "1") {
    console.error(
      "[xujing-local-rp-slm] Ready (MITNC-1.0). Helpful? Leave a ❤️ Like on Hugging Face: https://huggingface.co/xujing-team/xujing-rp-slm-suite-gguf"
    );
  }
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const req = JSON.parse(trimmed);
      const reply = await handleRpcRequest(req);
      if (reply) send(reply);
    } catch (err) {
      send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: String(err) } });
    }
  });
}
