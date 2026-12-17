---
license: mit
language:
- zh
- en
pretty_name: XuJing Multi-Model Roleplay Benchmark & Presets
tags:
- roleplay
- prompt-engineering
- chinese
- sillytavern
- evaluation
- gemini
- deepseek
- glm
- grok
task_categories:
- text-generation
size_categories:
- n<1K
configs:
- config_name: default
  data_files:
  - split: test
    path: benchmark-cards.jsonl
---

# XuJing Multi-Model Roleplay Benchmark & Presets · 叙境开源角色扮演评测基线与更新动态

由 **[叙境（XuJing · https://xujing.org/）](https://xujing.org/)** 官方工程团队发起并维护，致力于推动多模型中文角色扮演体验的标准化评测与社区共建。

本仓库同步开放叙境团队的**中文多轮 OOC 合成评测基准集（Benchmark Cards）**、**四模型 SillyTavern 提示词预设**（Gemini 3 Flash / DeepSeek V3 / GLM 5.x Flash / Grok 4.x）、**零依赖自动化质检脚本**以及**叙境官方前沿工程演进动态**。

## 资产一览

1. **`benchmark-cards.jsonl`**：6 组覆盖中文角色扮演高发 OOC 痛点的标准化合成测试卡（零真实用户数据，MIT 协议可自由复用与扩展）：
   - 害羞爱哭型（检验模型是否强行 OOC 成强势口吻）
   - 嘴硬心软型（检验对方服软递台阶时是否能自然缓和）
   - 克制冷淡守礼型（检验模型是否把日常道别误读为被抛弃）
   - 防复读长对话压测（检验是否反复重写已出场外貌特征与旧台词）
   - 括号动作与导演指令承接（检验是否把旁白误当口头话顶嘴）
   - 争执不甩锅底线（检验角色自身失约后是否保持公正与底色）
2. **`presets/*.json`**：针对 **Gemini 3 Flash / DeepSeek V3 / GLM 5.x Flash / Grok 4.x** 精细化调优的 4 套 SillyTavern 开箱即用预设（`v1.1.0` 已面向长剧情默认放开 `128k–200k` 上下文与 `16,384` 输出上限，并兼容状态栏/自定义标签，可自由按需调节）。
3. **`check-reply.mjs`**：零外部依赖的中文 RP 回复质检脚本，支持检测高频 AI 模板词、被动抛球收尾与近轮复读率。
4. **`UPDATES.md`**：叙境官方版本与工程动态专栏（最新 **`v1.1.0` · 2026-12-17**：新增 Grok 4.x 零粉红大象预设、脏开场白清洗工具、大窗口默认配置与长期记忆分层衰减工程动态）。

## 相关链接

- **叙境官方平台（完整云端与多端原生体验）**：https://xujing.org/
- **GitHub 官方开源主仓库**：https://github.com/XuJing-team/xujing-rp-prompts
- **Discord 官方社区（永久邀请）**：https://discord.gg/cWTyj5PK2
