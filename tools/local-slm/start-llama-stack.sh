#!/usr/bin/env bash
# Launch all 3 local llama-server endpoints for the XuJing RP SLM Suite:
#   :8090 -> bge-m3-xj-v1-Q8_0.gguf        (RP Memory Embedding, ~605 MB)
#   :8092 -> bge-reranker-xj-v3-Q8_0.gguf  (RP Memory Reranker v3 Multi-Candidate Champion, ~606 MB)
#   :8093 -> Qwen3.5-2B + 2 LoRAs          (id=0 pres_v2, id=1 cons_r4, ~1.25 GB)
#
# Prereqs:
#   1. Install llama.cpp (`brew install llama.cpp` on macOS or build from source)
#   2. Download GGUFs from https://huggingface.co/xujing-team/xujing-rp-slm-suite-gguf
#      and base Qwen3.5-2B Q4_K_M GGUF into $MODEL_DIR (default ./models)

set -euo pipefail
MODEL_DIR="${MODEL_DIR:-./models}"
LLAMA_BIN="${LLAMA_BIN:-llama-server}"
RERANK_MODEL="${RERANK_MODEL:-bge-reranker-xj-v3-Q8_0.gguf}"

echo "[1/3] Starting bge-m3-xj-v1 embedding server on 127.0.0.1:8090 ..."
"$LLAMA_BIN" \
  -m "$MODEL_DIR/bge-m3-xj-v1-Q8_0.gguf" \
  --embedding --pooling cls \
  -ngl 99 -c 8192 -np 4 -b 2048 -ub 2048 --cache-ram 0 -fa on \
  --host 127.0.0.1 --port 8090 &

echo "[2/3] Starting ${RERANK_MODEL} rerank server on 127.0.0.1:8092 ..."
"$LLAMA_BIN" \
  -m "$MODEL_DIR/$RERANK_MODEL" \
  --reranking --pooling rank \
  -ngl 99 -c 4096 -np 4 -b 1024 -ub 1024 --cache-ram 0 -fa on \
  --host 127.0.0.1 --port 8092 &

echo "[3/3] Starting Qwen3.5-2B Multi-LoRA server on 127.0.0.1:8093 (id=0 pres_v2, id=1 cons_r4) ..."
"$LLAMA_BIN" \
  -m "$MODEL_DIR/qwen35-2b-Q4_K_M.gguf" \
  --lora-scaled "$MODEL_DIR/lora_q35_pres_v2.gguf" 1.0 \
  --lora-scaled "$MODEL_DIR/lora_q35_cons_r4.gguf" 1.0 \
  --lora-init-without-apply \
  -ngl 99 -c 8192 -np 2 -ub 512 -fa on \
  --cache-ram 0 --cache-type-k f16 --cache-type-v f16 \
  --reasoning off --reasoning-budget 0 \
  --host 127.0.0.1 --port 8093 &

echo "All 3 local llama-server endpoints launched. Press Ctrl+C to stop."
if [ "${XJ_NO_LIKE_HINT:-0}" != "1" ]; then
  cat <<'EOF'

------------------------------------------------------------------------
如果这套中文角色扮演小模型对你有帮助，欢迎顺手去 Hugging Face 点个小红心 ❤️（Like）！
这能让更多中文 RP / 酒馆玩家搜到这套免费权重，也鼓励我们继续开源下一代模型：
  ❤️ Hugging Face: https://huggingface.co/xujing-team/xujing-rp-slm-suite-gguf
  ⚡ 快捷打开页面:  node tools/local-slm/cli.mjs support
  ⭐ GitHub:       https://github.com/XuJing-team/xujing-rp-prompts
  💬 Discord:      https://discord.gg/uzA8fMP8gm
(If helpful, a quick ❤️ Like on Hugging Face means a lot! Set XJ_NO_LIKE_HINT=1 to silence.)
------------------------------------------------------------------------
EOF
fi
wait
