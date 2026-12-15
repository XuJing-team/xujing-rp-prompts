<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/logo-dark.jpg" />
    <source media="(prefers-color-scheme: light)" srcset="./assets/logo-light.jpg" />
    <img alt="叙境 XuJing Logo" src="./assets/logo-light.jpg" width="140" />
  </picture>
</p>

<h1 align="center">XuJing RP Prompts · 叙境多模型角色扮演开源预设与更新动态</h1>

<p align="center">
  <b>Open-Core Multi-Model Roleplay Static Presets · Prefix-Cache Guides · Quality Evaluators · XuJing Engineering Updates</b><br />
  <a href="https://xujing.org/">叙境官网 XuJing.org</a> ·
  <a href="./UPDATES.md">最新更新动态 (v4.8.6)</a> ·
  <a href="./docs/model-quirks.md">多模型调优手册</a> ·
  <a href="./modules/06-prefix-cache-layout.md">前缀缓存省钱指南</a>
</p>

---

## 仓库定位（Open-Core「开静留动」）

本仓库由 **[叙境（XuJing）](https://xujing.org/)** 团队维护，持续同步两类内容：

1. **叙境官方产品与工程更新动态**（见 [UPDATES.md](./UPDATES.md)）：记录叙境在多端体验（Android / iOS / Web）、语音情绪听感、弱网流式稳定性与多模型角色扮演调优上的真实工程进展。
2. **开箱即用的多模型静态提示词预设 & 离线质检工具**（静态通用层开源）：把我们在多轮真实对照实验里验证有效的**通用演绎契约、人设优先层、正向去 AI 味文风、历史参照防复读与前缀缓存排布规范**脱敏开源，免费提供给 SillyTavern（酒馆）玩家与开发者使用。

> **关于「开静留动」**：本仓库专注开源纯净文学向的**静态基础层**、采样甜点参考与离线质检脚本；叙境线上的动态记忆神经元、角色自主穿搭与日常推演、关系状态机、真实情绪语音解析以及多端同步体验由 **[叙境 App / Web](https://xujing.org/)** 原生提供。如果你不想折腾 API、反代与酒馆配置，希望在手机上直接体验完整的动态陪伴，欢迎访问 **[https://xujing.org/](https://xujing.org/)**。

---

## 近期更新动态（2026-12-15 · v4.8.6）

> 完整更新记录见 [UPDATES.md](./UPDATES.md)

- **单聊微信式语音输入 & 真实情绪听感全面开放**：向全三档会员开放，支持 60 秒按住说话、左滑取消、右滑转文字与本地持久化缓存；新增深夜轻声限幅自动增益与停顿情绪阈值调优，角色能听出语速、停顿、轻重与嘴硬反话。
- **超时空衣橱与角色自主穿搭**：新增四季筛选与今日穿搭卡（3:4 全身图 + 动态修饰态），角色可记住今日穿搭并按设定自主换装。
- **长按消息结构化引用 & 弱网流式加固**：支持单句/整条引用回复；新增 SSE 45 秒空闲看门狗、闲置连接池安全淘汰与首包超时收紧，大幅降低切后台断流与偶发卡死。
- **开源同步发布 `v1.0.0` 静态预设包**：一次性放出 **Gemini 3 Flash / DeepSeek V3 / GLM 5.x Flash** 三套 SillyTavern 预设 JSON、6 组合成中文 RP 基准卡与零依赖 AI 味检测脚本。

---

## 多模型实测适配矩阵（为什么不能一套预设打天下）

经过多轮跨模型长对话对照实测，我们发现**把国产模型的长篇负面清单直接套给 Gemini，往往是负优化**：

| 模型家族 | 常见痛点 | 叙境静态层核心策略 | 推荐基础采样参数 | 预设文件 |
| :--- | :--- | :--- | :--- | :--- |
| **Gemini 3 Flash / 2.5+** | 把“允许”读成“要求”导致全员同质化；负面清单压制自然节奏；长对话易复读台词 | **做减法**：精简短契约 + 靠近尾部的「人设优先层」 + 历史参照型防复读（默认关闭复杂文风清单） | `temp 0.95` / `top_p 0.94`<br>*(重生成可提温至 1.15–1.20 + 随机 seed)* | `dist/sillytavern/xujing-gemini-3-flash-static.json` |
| **DeepSeek V3 / Chat** | 对“禁止/不要”服从度弱于正向指令；易出现「另一只手/抬眼看你/……一下」模板；高温易出病句 | **全正向重写**：动作/神态/台词三要素交替 + **全静态锁死 `system[0]` 保前缀缓存** | `temp 0.95–0.98` / `top_p 0.94`<br>`freq 0.12` / `pres 0.15` | `dist/sillytavern/xujing-deepseek-v3-static.json` |
| **GLM 5.x / Flash** | 温度偏高易渗漏英文与乱标点；易出现碎句与破折号惯性 | 通用正向密度 + 严格控温（守住 `0.88` 渗漏红线） + 适度存在惩罚压制重复 | `temp 0.82` / `top_p 0.92`<br>`freq 0.12` / `pres 0.20` | `dist/sillytavern/xujing-glm-5-flash-static.json` |

---

## 快速使用（SillyTavern 酒馆导入）

1. 在本仓库 `dist/sillytavern/` 目录（或 Releases 页面）下载对应底层模型的 `.json` 文件。
2. 打开 SillyTavern → **Chat Completion（聊天补全）预设面板** → 点击 **导入预设（Import）**。
3. 预设内置独立 Prompt Toggles，可按角色卡自由勾选开关：
   - `【叙境】演绎契约`（核心分工与括号动作承接）
   - `【叙境】人设优先层`（角色卡永远优先于规则）
   - `【叙境】正向文风密度与去 AI 味`（DeepSeek / GLM 默认开启，Gemini 默认关闭）
   - `【叙境】历史参照型防复读`
4. 如使用 DeepSeek / GLM 计费 API，强烈建议阅读 [前缀缓存友好排布规范](./modules/06-prefix-cache-layout.md)，将动态作者注释改放 `In-Chat @ Depth 0 (User)`，实测可将前缀缓存命中从 `0` 抬升至 `99%+`。

---

## 本地构建与回复质检工具

零外部依赖，需要 Node.js 20+：

```bash
# 重新从 modules/ + profiles/ 生成全部 SillyTavern 预设 JSON
npm run build:presets

# 运行中文 RP 去 AI 味 / 被动收尾 / 复读率示例检测
npm run eval:sample

# 运行单元测试
npm test
```

检测你自己的角色回复文本：

```bash
node eval/check-reply.mjs ./your-reply.txt
```

---

## English Overview

**XuJing RP Prompts** is an open-core repository maintained by the [XuJing (叙境)](https://xujing.org/) engineering team. It pairs our ongoing product & engineering updates with battle-tested, model-specific **static roleplay presets** for **Gemini 3 Flash**, **DeepSeek V3**, and **GLM 5.x Flash**:

- **Model-specific subtraction, not one-size-fits-all**: Long negative constraint lists tuned for DeepSeek/GLM actively degrade Gemini's natural pacing. Our Gemini preset strips them out in favor of a concise contract + Persona-First anchoring + history-referenced anti-repetition.
- **Positive-framing style density**: Rewriting "do not" rules into concrete action/expression/dialogue structure noticeably improves adherence on DeepSeek and GLM while eliminating repetitive Chinese RP clichés.
- **Prefix-cache friendly layout**: Keeping static rules byte-identical in `system[0]` and placing short per-turn dynamic context in the latest `user` turn rescued prefix cache hits from `0` to `7670/7710 (>99%)` in our real-world probes.
- **Zero-dependency reply evaluator & synthetic benchmark cards**: Included under `eval/` for reproducible regression checks.

Want the full dynamic experience (persistent memory, emotion-aware voice chat, character wardrobe, cross-platform mobile apps) without managing APIs or SillyTavern presets? Visit **[https://xujing.org/](https://xujing.org/)**.

---

## License

- Code & scripts: [MIT License](./LICENSE)
- Prompt modules & documentation: MIT / CC-BY-4.0 (attribution to `XuJing · https://xujing.org/` appreciated when redistributing presets).
