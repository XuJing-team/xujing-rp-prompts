---
license: other
license_name: mitnc-1.0
license_link: LICENSE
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

# XuJing / Loomvale Roleplay Benchmark & Presets

这是 **[叙境 / Loomvale（https://xujing.org/）](https://xujing.org/)** 团队公开的中文角色扮演自测卡、4 套 SillyTavern 分模型预设，以及本地回复体检脚本，全部按 **MIT + NO CLAUDE（MITNC-1.0）** 协议开放（对个人开发者、作者与玩家免费，明确排除 Anthropic / Claude），可以随便下载修改。

## 里面有什么

1. **`benchmark-cards.jsonl`**：6 张纯合成中文 OOC 测试卡（不含任何真实用户数据）：
   - 害羞爱哭型（测模型会不会硬写成强势口吻）
   - 嘴硬心软型（测对方递台阶时能不能顺势缓和）
   - 克制冷淡守礼型（测日常道别会不会被脑补成决裂）
   - 长对话防复读压测（测外貌特征和旧台词会不会反复重抄）
   - 括号动作与导演指令承接（测旁白会不会被当成口头话顶嘴）
   - 争执不甩锅底线（测角色自己失约后会不会倒打一耙）
2. **`presets/*.json`**：按 **Gemini 3 Flash / DeepSeek V3 / GLM 5.x Flash / Grok 4.x** 各自脾气拆开的 4 套 SillyTavern 预设（含 Grok 零粉红大象版，默认放宽 `128k–200k` 上下文与 `16,384` 单轮上限，兼容状态栏卡片，在面板里随便调）。
3. **`check-reply.mjs`**：零依赖 Node.js 质检脚本，本地跑一遍就能查出高频 AI 味套词、被动干等收尾和近轮复读。
4. **`UPDATES.md`**：最新已更新至 **`v4.9.10`（2026-12-19）**，记录了 SillyTavern PNG V2 / CCv3 角色卡与世界书直导、文游保存免费、多背景图集以及三语版（Loomvale）的实装细节。

## Links

- **Official Site (Web / Android / iOS)**: https://xujing.org/
- **GitHub Repo**: https://github.com/XuJing-team/xujing-rp-prompts
- **Discord Community**: https://discord.gg/cWTyj5PK2
