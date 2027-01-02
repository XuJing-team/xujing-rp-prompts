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

> ❤️ **觉得好用欢迎点个赞**：这套中文 RP 本地小模型权重完全免费开源。如果跑起来对你的记忆检索或酒馆体验有帮助，欢迎点一下本页顶部的 **❤️ Like**，让更多中文角色扮演开发者搜到它，也鼓励我们继续开源下一代权重！

---

## 权重清单与 SHA-256 校验和（2027-01-02 · `v1.4.0` 上线新一代多候选精排冠军 `bge-reranker-xj-v3`）

| 文件名 | 体积 | 底座模型 | 用途与实测指标 | SHA-256 |
| :--- | ---: | :--- | :--- | :--- |
| **`bge-reranker-xj-v3-Q8_0.gguf`** *(推荐 · NEW)* | `606 MB` | `BAAI/bge-reranker-v2-m3` | 中文剧情记忆多候选精排（R4 强化版）：**Group Top-1 `70.59% → 73.11%`**、**NDCG@3 `0.8571 → 0.8683`**、**OLD_HOLDOUT AUC `0.7901 → 0.8191`**、**EXAM_A Top1 `94.5% → 95.5%`**、低分噪声拦截 **`62.5% → 69.84%`**（推荐截断阈值 `-5.10`，单条裁剪 `360` 字消除超时毛刺） | `cb09cd2bccec32634064b7f64b4a97894f83032d63f0b567cdfce3325d4ab8f3` |
| **`lora_q35_cons_r4.gguf`** *(推荐)* | `14 MB` | `Qwen3.5-2B` | 记忆合并/去重裁决 LoRA（单阶段 ORPO）：难例合规 **`100%`**（零旧盖新、零期限误标），难例取代 F1 **`0.538`**（v1 `0.219`），基础集 F1 `0.667` | `78fc9bd0d7c2f2b8cd4b1586c2faea61368c949d920509316e021da5ad9917f1` |
| **`bge-m3-xj-v1-Q8_0.gguf`** *(推荐)* | `605 MB` | `BAAI/bge-m3` | 中文剧情与角色扮演长期记忆向量化（Metal GPU 短句 `23–26ms`） | `713b017c01f9a5ee5cdec407e05a0c365eb705200172febed987b550d685de90` |
| **`lora_q35_pres_v2.gguf`** *(推荐)* | `14 MB` | `Qwen3.5-2B` | 中文 RP 正文四分类语义分段标注（`action / dialogue / thought / narration`，配 Exact-Key GBNF 100% 合法 JSON） | `be59cbc73076c21f4f8495fa386b2a65591085a9ec9c1228c0645ce7d9f63da2` |
| `bge-reranker-xj-v2-Q8_0.gguf` *(上一代归档)* | `606 MB` | `BAAI/bge-reranker-v2-m3` | v2 Model Soup 精排（AUC `0.7901`，建议直接切换 `v3`） | `e66fb18ba215e25e201c9878f9402069ae4b5d77a995f00681195e2776e8209b` |
| `bge-reranker-xj-v1-Q8_0.gguf` *(旧版归档)* | `606 MB` | `BAAI/bge-reranker-v2-m3` | 初代精排基线（建议直接切换 `v3`） | `61779dd59b9ed12a7c5ae413a17d9dfa980b96fee63a07ea4068c5fe148b035d` |
| `lora_q35_cons_v1.gguf` *(旧版归档)* | `14 MB` | `Qwen3.5-2B` | 初代合并裁决 LoRA（建议直接切换 `r4`） | `9bdb37d95c217046f26a23bffc48deea134c2365d41a433eede12fc666a638e9` |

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
- **Discord Community**: https://discord.gg/uzA8fMP8gm
- **XuJing / Loomvale Platform**: https://xujing.org/
