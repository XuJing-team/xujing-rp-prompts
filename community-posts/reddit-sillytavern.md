# [Devlog + Open-Source Presets] Multi-Model Roleplay Prompt Engineering Findings for Gemini 3 Flash, DeepSeek V3 & GLM 5.x (by XuJing Team)

Hi r/SillyTavernAI!

We're the engineering team at **XuJing (叙境, https://xujing.org/)**, building a multi-model roleplay platform. Alongside our **v4.8.6** product release (emotion-aware voice interaction with low-volume night-mode gain tuning, structured message quoting, wardrobe continuity, and 45s SSE stall-guard hardening), we are open-sourcing our production-validated **multi-model prompt architectures**, **sampling sweet spots**, **synthetic OOC benchmark cards**, and **reply quality evaluator** under the MIT license for the SillyTavern community.

### 3 Practical Takeaways from Our Multi-Model Benchmarks

1. **Subtraction beats piling rules on Gemini 3 Flash.**
   When we applied long negative constraint lists tuned for DeepSeek/GLM to Gemini 3 Flash, it followed every rule so literally that shy, polite, or gentle characters converged into the same dominant tone. Switching to a **concise narrative contract + Persona-First anchoring + history-referenced anti-repetition** restored distinct character voices immediately.
2. **Positive-framing structure outperforms "Do NOT" lists on DeepSeek V3 & GLM 5.x.**
   Structuring replies around concrete action landing points, visible physical/facial cues, and grounded dialogue cut repetitive Chinese RP clichés (`另一只手`, `抬眼看你`, `声音压低`, `……一下`) dramatically.
   - **DeepSeek V3 sweet spot**: `temp 0.95–0.98`, `top_p 0.94`, `freq 0.12`, `pres 0.15` (temperatures `>= 1.20` on official endpoints degraded phrasing after turn 5).
   - **GLM 5.x Flash sweet spot**: `temp 0.82`, `top_p 0.92`, `freq 0.12`, `pres 0.20` (staying below `~0.88` prevented language leakage and punctuation drift).
3. **Rescuing Prefix Cache hits (`0%` → `99%+`).**
   On certain OpenAI-compatible/Chinese model routes, injecting per-turn dynamic context as a second `system` message mid-chat resulted in `cached_tokens: 0`. Keeping `system[0]` byte-identical and placing short dynamic context at `In-Chat @ Depth 0 (Role: User)` jumped cache hits to `7670/7710`.

### Open-Source Package (`v1.0.1`, MIT License)
- **3 ready-to-import SillyTavern Chat Completion Presets** (`Gemini 3 Flash`, `DeepSeek V3`, `GLM 5.x`) with modular toggles — updated in `v1.0.1` with generous `8192` `max_tokens` / `128k` context defaults (friendly to thinking models & long cards) and priority compatibility for status bars, choices, JSON blocks, or custom card tags.
- **6 synthetic Chinese RP OOC benchmark cards** + **zero-dependency Node.js reply quality checker** (AI cliché density, passive waiting tails, recent-turn bigram overlap).
- **Full engineering devlog** covering our latest v4.8.6 updates.

- **GitHub (Presets & Devlog)**: https://github.com/XuJing-team/xujing-rp-prompts
- **Hugging Face Benchmark Dataset**: https://huggingface.co/datasets/xujing-team/xujing-rp-benchmark-presets
- **Discord Community**: https://discord.gg/uzA8fMP8gm
- **XuJing Platform**: https://xujing.org/

Would love to hear your feedback or benchmark results across other models!
