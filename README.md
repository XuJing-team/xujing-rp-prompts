<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/logo-dark.jpg" />
    <source media="(prefers-color-scheme: light)" srcset="./assets/logo-light.jpg" />
    <img alt="叙境 XuJing Logo" src="./assets/logo-light.jpg" width="140" />
  </picture>
</p>

<h1 align="center">XuJing RP Prompts · 叙境多模型角色扮演开源提示词工程与演进动态</h1>

<p align="center">
  <b>Production-Validated Multi-Model Roleplay Prompt Architecture · Prefix-Cache Spec · Evaluation Suite · Official XuJing Devlogs</b><br />
  <a href="https://xujing.org/">叙境官方平台 XuJing.org</a> ·
  <a href="https://discord.gg/cWTyj5PK2">Discord 官方社区</a> ·
  <a href="https://huggingface.co/datasets/xujing-team/xujing-rp-benchmark-presets">Hugging Face 评测集</a> ·
  <a href="./UPDATES.md">官方版本与工程动态 (v4.8.6)</a> ·
  <a href="./docs/model-quirks.md">跨模型调优白皮书</a> ·
  <a href="./modules/06-prefix-cache-layout.md">前缀缓存架构规范</a>
</p>

---

## 项目愿景与使命

**XuJing RP Prompts** 是由 **[叙境（XuJing）](https://xujing.org/)** 工程团队发起并长期维护的开源项目，致力于推动多模型角色扮演体验的**工程化、可复现与社区共建**。

在持续打磨叙境多端角色扮演产品的过程中，我们针对 **Gemini 3 Flash**、**DeepSeek V3**、**GLM 5.x** 与 **Grok 4.x** 等主流大模型开展了数百轮长对话对照实验与线上质量治理。为了让更多开发者与 SillyTavern（酒馆）社区玩家受益，我们将经过真实生产验证的成果系统性地开放出来：

1. **分模型提示词架构与 SillyTavern 开箱预设**：告别“一刀切”堆砌规则，针对各模型底层特性提供精细化模块化预设（全部支持 MIT 协议自由使用与二次创作）。
2. **前缀缓存优化规范与采样甜点基准**：公开实测有效的消息排布方案与采样参数，帮助社区开发者显著提升上下文缓存命中率与长对话稳定性。
3. **零依赖质量评测体系与合成基准集**：提供可复现的中文 OOC 测试卡与自动化 AI 味/复读检测脚本，让提示词迭代真正有据可依。
4. **叙境官方前沿工程与版本动态**（见 [UPDATES.md](./UPDATES.md)）：同步分享我们在实时语音情感解析、弱网流式架构、多端交互体验上的最新突破。

> 本仓库全部提示词架构、酒馆预设与评测工具均按 MIT 协议免费开源。若您希望免去本地环境搭建、多模型路由调度与参数调优成本，直接体验融合**长期记忆图谱、拟真语音情感理解、角色自主生活与原生双端 App** 的完整云端服务，欢迎访问叙境官方平台 **[https://xujing.org/](https://xujing.org/)**。

---

## 最新官方版本与工程动态（2026-12-17 · 开源预设 `v1.1.0`）

> 完整演进记录见 [UPDATES.md](./UPDATES.md)

- **重磅新增第 4 套预设：Grok 4.x 零粉红大象中文连载版**（`temp 0.96 / top_p 0.94`，严格不传不支持的 penalty 参数）：全文零禁用词字面、按性格分流情绪反应、支持多角色合卡拆名与单 `system` 高热缓存，配套开源 **[脏开场白一键清洗脚本](./scripts/sanitize-greeting.mjs)**（防 Grok 照抄 `<START>` / `角色名:` / `*星号*`）。
- **面向酒馆长剧情全面放开默认大窗口（支持自由调节）**：考虑到酒馆本地跑长线剧情通常需要更大上下文承载前文，四套预设默认已将上下文窗口放宽至 **`200k`（Gemini / Grok）** 与 **`128k`（DeepSeek / GLM）**，单轮输出上限统一放宽至 **`16,384` tokens**——欢迎按自身 API 限额、费用预算与剧情篇幅在面板中自由调大或调小。
- **零粉红大象防出戏校准 + DeepSeek/GLM 细节升级**：新增可选模块 [08-diegetic-immersion-anchor.md](./modules/08-diegetic-immersion-anchor.md)（彻底剔除技术词字面的戏内自然承接），并在正向文风层补齐反电报体碎短句、反助手机械服软、中文全角标点纪律与主语属性归属铁律。
- **叙境长期记忆工程思路分享**：近期我们在叙境云端记忆引擎中推进了「**核心身份常驻 vs 相对时间行程自然淡出**」分层衰减策略与「**字面聚类 + 向量召回交由判定模型去重**」架构，有效减少重复与过时短期状态对长对话的干扰（详见 [UPDATES.md](./UPDATES.md)）。

---

## 跨模型工程适配矩阵（为什么不能一套预设打天下）

基于叙境团队多轮长对话盲测与质量回归分析，不同基座模型的指令遵循特性存在显著差异——**直接将国产模型的长篇负面约束清单移植到 Gemini 或 Grok，反而会压制其自然叙事张力**：

| 基座模型家族 | 典型长对话痛点 | 叙境推荐架构策略 | 实测推荐采样 & 默认窗口 | SillyTavern 预设文件 |
| :--- | :--- | :--- | :--- | :--- |
| **Grok 4 / 4.x** *(NEW)* | 对禁用词极易产生“粉红大象效应”；模仿力极强会照抄脏开场白；官方接口不支持 penalty | **零粉红大象单 system 连载规范**：按性格分流反应 + 实落点实动词 + 留白收口 + 开场白先清洗 | `temp 0.96` / `top_p 0.94`<br>*(关闭 penalty · 默认 200k / 16384)* | `dist/sillytavern/xujing-grok-4-static.json` |
| **Gemini 3 Flash / 2.5+** | 易将“允许”过度解读为“强制”导致人设趋同；长负面清单削弱自然节奏；长上下文易复读旧台词 | **精简做减法**：轻量化演绎契约 + 尾部人设优先锚定 + 历史参照型防复读（默认不叠加重型文风约束） | `temp 0.95` / `top_p 0.94`<br>*(重生成可提温至 1.15–1.20 · 默认 200k / 16384)* | `dist/sillytavern/xujing-gemini-3-flash-static.json` |
| **DeepSeek V3 / Chat** | 正向结构指令服从度显著高于否定清单；易出现电报体碎句、机械服软或模板循环；高温易生病句 | **全正向表达重构**：动作/神态/台词三要素 + 反电报体/反服软 + **前缀稳态排布打满缓存** | `temp 0.95–0.98` / `top_p 0.94`<br>`freq 0.12` / `pres 0.15` *(默认 128k / 16384)* | `dist/sillytavern/xujing-deepseek-v3-static.json` |
| **GLM 5.x / Flash** | 高温易出现语种渗漏与破折号惯性；偶尔将角色特征与用户人设张冠李戴 | 正向文风密度 + **主语归属铁律** + 严格控温（守住 `0.88` 语种稳定红线） | `temp 0.82` / `top_p 0.92`<br>`freq 0.12` / `pres 0.20` *(默认 128k / 16384)* | `dist/sillytavern/xujing-glm-5-flash-static.json` |

> **窗口与篇幅自由调节提示**：上述 `128k–200k` 上下文与 `16,384` 单轮输出上限是为了防止酒馆长剧情、带状态栏卡片或思考链模型被截断而预留的安全天花板，**不会强迫模型凑字数**；你可以随时在酒馆面板按自己的 API 限额与费用预算自由改大或改小。

---

## 快速上手（SillyTavern 酒馆一键导入）

1. 前往 `dist/sillytavern/` 目录或 **Releases** 页面，下载对应基座模型的 `.json` 预设文件。
2. 在 SillyTavern 中打开 **Chat Completion（聊天补全）预设面板** → 点击 **导入（Import）**。
3. 所有核心能力均拆分为独立可勾选的 **Prompt Toggles**，可随角色风格自由组合：
   - `【叙境】演绎契约`（精准叙事分工与括号动作/导演指令承接）
   - `【叙境】人设优先层`（确立角色卡最高优先级，守护性格底色与日常分寸）
   - `【叙境】正向文风密度与去 AI 味`（DeepSeek / GLM 默认启用，Gemini 按需勾选）
   - `【叙境】历史参照型防复读`（先对照历史再落笔，杜绝台词与外貌反复重写）
   - `【叙境】零粉红大象防出戏校准`（可选开启，纯戏内自然承接不触发背诵角色卡自证）
   - *文游 / 群像卡 & 长剧情提示*：若角色卡采用群像叙事或重度自定义引擎，可关闭前两项单聊契约，仅勾选「正向文风密度」与「历史参照型防复读」独立使用；预设默认已放宽至 `128k–200k` 上下文与 `16,384` 单轮输出上限，并优先兼容状态栏/选项/JSON 等卡片格式，请按实际需要自由调整。
4. 若使用 DeepSeek / GLM 等按缓存计费的 API，推荐阅读 [前缀缓存架构规范](./modules/06-prefix-cache-layout.md)，将动态上下文调整至 `In-Chat @ Depth 0 (User)`，实测可将前缀缓存命中率从 `0%` 提升至 `99%+`。

---

## 本地构建与自动化质量评测

项目采用零外部依赖设计，支持 Node.js 20+ 开箱运行：

```bash
# 从模块化源文件一键构建全套 SillyTavern 预设 JSON
npm run build:presets

# 运行中文 RP 去 AI 味 / 被动收尾 / 近轮复读率示例检测
npm run eval:sample

# 演示脏开场白一键清洗工具（专治 Grok 照抄 <START>/角色名:/*星号*）
npm run sanitize:sample

# 运行全套单元测试与仓库完整性校验
npm test
npm run verify
```

对任意角色回复文本执行离线质量体检：

```bash
node eval/check-reply.mjs ./your-reply.txt
```

---

## English Overview

**XuJing RP Prompts** is an official open-source research and engineering initiative maintained by the [XuJing (叙境)](https://xujing.org/) team. We share production-validated prompt architectures, model-specific presets, prefix-cache layout specifications, and reproducible evaluation benchmarks alongside our ongoing engineering devlogs:

- **Tailored per-model architecture instead of one-size-fits-all**: Negative ban lists crafted for DeepSeek/GLM often over-constrain Gemini and flatten distinct character personalities. Our Gemini preset adopts a subtraction-first contract paired with Persona-First anchoring and history-referenced anti-repetition.
- **Positive-framing narrative density**: Rewriting "do not" constraints into concrete action, visual cue, and grounded dialogue structure markedly improves instruction following on DeepSeek V3 and GLM 5.x while eliminating repetitive Chinese RP clichés.
- **Prefix-cache optimization (`0` → `99%+` hit rate)**: Keeping core instructions byte-identical in `system[0]` and placing short per-turn dynamic context in the latest `user` turn raised real-world cache hits from `0` to `7670/7710`.
- **Reproducible evaluation suite**: Ships with synthetic OOC benchmark cards and a zero-dependency Node.js quality checker under `eval/`.

All presets and tools in this repository are freely available under the MIT License. To experience our managed cloud platform featuring long-term memory, real-time emotion-aware voice interaction, and native mobile/web apps, visit **[https://xujing.org/](https://xujing.org/)**.

---

## License

- Code & scripts: [MIT License](./LICENSE)
- Prompt modules & documentation: MIT / CC-BY-4.0 (attribution to `XuJing · https://xujing.org/` is appreciated).
