---
license: other
license_name: mitnc-1.0
license_link: LICENSE
language:
- zh
- en
pretty_name: XuJing RP Local SLM Suite (GGUF)
tags:
- gguf
- llama-cpp
- lora
- roleplay
- chinese
- bge-m3
- reranker
- qwen3.5
- mcp
- sillytavern
base_model:
- BAAI/bge-m3
- BAAI/bge-reranker-v2-m3
- Qwen/Qwen3.5-2B
---

# XuJing RP Local SLM Suite (GGUF) · 叙境角色扮演本地小模型工具集

由 **[叙境 / Loomvale（https://xujing.org/）](https://xujing.org/)** 工程团队微调并开源的 **4 份轻量级中文角色扮演基础设施 GGUF 权重**，专为本地 `llama.cpp` (`llama-server`)、Apple Silicon（16 GB Mac mini M4 即可全套常驻）与 AI 工作流 / MCP 工具链打造。

- **开源协议**：**MIT + NO CLAUDE (`MITNC-1.0`)** — 对全球个人开发者、自托管用户与开源社区免费开放，明确排除 Anthropic / Claude 一切爬取、训练与使用。
- **上游基座声明**：`bge-m3` / `bge-reranker-v2-m3` 上游为 MIT License；`Qwen3.5-2B` 上游为 Apache-2.0 License（本仓库仅分发增量 LoRA 与微调 GGUF 权重，保留全部上游版权声明）。
- **配套 CLI / MCP 工作流工具与 Exact-Key GBNF 源码**：https://github.com/XuJing-team/xujing-rp-prompts/tree/main/tools/local-slm

---

## 权重清单与 SHA-256 校验和

| 文件名 | 体积 | 底座模型 | 用途 | SHA-256 |
| :--- | ---: | :--- | :--- | :--- |
| `bge-m3-xj-v1-Q8_0.gguf` | `605 MB` | `BAAI/bge-m3` | 中文剧情与角色扮演长期记忆向量化（Metal GPU 短句 `23–26ms`） | `713b017c01f9a5ee5cdec407e05a0c365eb705200172febed987b550d685de90` |
| `bge-reranker-xj-v1-Q8_0.gguf` | `606 MB` | `BAAI/bge-reranker-v2-m3` | 中文剧情记忆灰区 Top-10 相关性精排（Metal GPU `145ms`） | `61779dd59b9ed12a7c5ae413a17d9dfa980b96fee63a07ea4068c5fe148b035d` |
| `lora_q35_pres_v2.gguf` | `14 MB` | `Qwen3.5-2B` | 中文 RP 正文四分类语义分段标注（`action / dialogue / thought / narration`，配 Exact-Key GBNF 100% 合法 JSON） | `be59cbc73076c21f4f8495fa386b2a65591085a9ec9c1228c0645ce7d9f63da2` |
| `lora_q35_cons_v1.gguf` | `14 MB` | `Qwen3.5-2B` | 角色长期记忆冲突合并 / 取代 / 取消 JSON 裁决（配确定性时间守卫，杜绝旧覆盖新） | `9bdb37d95c217046f26a23bffc48deea134c2365d41a433eede12fc666a638e9` |

---

## 快速启动（`llama-server` + MCP Server）

```bash
# 1. 下载权重（或直接从 Files and versions 下载到 ./models/）
# 2. 启动 3 个本地 OpenAI 兼容回环端口 (:8090 embed / :8092 rerank / :8093 multi-lora)
git clone https://github.com/XuJing-team/xujing-rp-prompts.git
cd xujing-rp-prompts
MODEL_DIR=./models bash tools/local-slm/start-llama-stack.sh

# 3. 命令行测试或作为零依赖 MCP Server 接入工作流
node tools/local-slm/cli.mjs gbnf "他把伞靠在门边。「今晚雨停了。」"
node tools/local-slm/mcp-server.mjs
```

## Links

- **GitHub Tools, Prompts & Exact-Key GBNF**: https://github.com/XuJing-team/xujing-rp-prompts
- **OOC Benchmark Dataset**: https://huggingface.co/datasets/xujing-team/xujing-rp-benchmark-presets
- **Discord Community**: https://discord.gg/cWTyj5PK2
- **XuJing / Loomvale Platform**: https://xujing.org/
