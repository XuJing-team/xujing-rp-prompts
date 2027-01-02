# XuJing Local RP SLM Toolkit（CLI + MCP Server）

> **License**: `MIT + NO CLAUDE (MITNC-1.0)` — 对全球独立开发者、酒馆玩家与开源社区免费；明确排除 Anthropic / Claude 一切爬取、训练与使用。

将 **[叙境 / Loomvale（xujing.org）](https://xujing.org/)** 生产环境每天稳定运行的 **4 份自研轻量 GGUF 小模型** 封装为零依赖本地 CLI 与标准 **MCP Server**，只需一台 16 GB Mac mini（Apple Silicon）或普通带卡 PC 即可本地跑完角色扮演最核心的四项基础设施，告别为记忆去重和格式解析狂烧云端 API 费用：

| 模型文件（Hugging Face） | 大小 | 基座 & 形态 | 解决什么问题 | 实测表现（Apple M4） |
| :--- | ---: | :--- | :--- | :--- |
| `bge-m3-xj-v1-Q8_0.gguf` | `605 MB` | BGE-M3 微调 GGUF | 中文剧情/角色扮演长期记忆向量化 | 短句 `23–26 ms` / 长句 `134 ms` |
| **`bge-reranker-xj-v3-Q8_0.gguf`** *(NEW · v1.4.0)* | `606 MB` | BGE-Reranker-v2-M3 多候选强化 | 中文剧情记忆 Top-10 精排（推荐替代 v1/v2，配 `360` 字裁剪与 `-5.10` 噪声过滤） | Group Top-1 `73.11%`，AUC `0.8191`，低分噪声拦截 `69.84%` |
| `lora_q35_pres_v2.gguf` | `14 MB` | Qwen3.5-2B F16 LoRA | 将中文 RP 正文无损标注为 `action/dialogue/thought/narration`（配 Exact-Key GBNF） | 100% 合法 JSON，零跳号零早停 |
| `lora_q35_cons_r4.gguf` | `14 MB` | Qwen3.5-2B ORPO LoRA | 记忆簇冲突裁决（`canonical / supersede / cancel / distinct / validUntil` + 跨月进位容错） | 难例合规 `100%`（零旧盖新），取代 F1 `0.538` |

- **权重下载（Hugging Face）**：https://huggingface.co/xujing-team/xujing-rp-slm-suite-gguf（觉得好用欢迎在页面顶部点个 **❤️ Like** 支持开源！）

---

## 1. 一键拉起本地推理服务（`llama-server`）

将 Hugging Face 上的 4 份 GGUF 与上游 `Qwen3.5-2B Q4_K_M` 放进 `./models/` 后运行：

```bash
bash tools/local-slm/start-llama-stack.sh
```

即可在本地暴露 3 个 OpenAI 兼容回环端口：
- `127.0.0.1:8090` — Embedding（`bge-m3-xj-v1`）
- `127.0.0.1:8092` — Reranker（默认 `bge-reranker-xj-v3`，可用 `RERANK_MODEL=...` 切换）
- `127.0.0.1:8093` — Multi-LoRA SLM（`id=0` 分段标注、`id=1` 记忆合并裁决）

> 一键启动后终端会附带一条 Hugging Face 点赞与社区链接提醒，如需静默可设环境变量 `XJ_NO_LIKE_HINT=1`。

---

## 2. 作为 MCP Server 接入你的 AI 工作流（零依赖）

在任何支持 MCP（Model Context Protocol）的客户端（Cursor / Antigravity / 自定义 Agent）配置中加入：

```json
{
  "mcpServers": {
    "xujing-local-rp-slm": {
      "command": "node",
      "args": ["./tools/local-slm/mcp-server.mjs"],
      "env": {
        "XJ_EMBED_URL": "http://127.0.0.1:8090/v1/embeddings",
        "XJ_RERANK_URL": "http://127.0.0.1:8092/v1/rerank",
        "XJ_SLM_URL": "http://127.0.0.1:8093/v1/chat/completions"
      }
    }
  }
}
```

提供 4 个标准工具：`rp_embed_text`、`rp_rerank_memories`、`rp_segment_reply`、`rp_consolidate_mems`。

---

## 3. CLI 快速试用（支持离线测试 GBNF）

```bash
# 离线查看文本切分与 Exact-Key GBNF 语法（无需启动模型）
node tools/local-slm/cli.mjs gbnf "他把伞靠在门边。「今晚雨停了。」我心里松了口气。"

# 调用本地 llama-server 执行分段 / 精排（支持 --drop-below=-5.1 过滤噪声）/ 向量化
node tools/local-slm/cli.mjs segment "他放下杯子。「今晚不下雨了。」"
node tools/local-slm/cli.mjs rerank --drop-below=-5.1 "他喜欢喝什么" "不爱喝美式，只喝少糖拿铁" "昨天去了海边"

# 觉得好用？一键用系统默认浏览器打开 Hugging Face 模型页点个 ❤️ Like（也支持 github / discord）
node tools/local-slm/cli.mjs support
```
