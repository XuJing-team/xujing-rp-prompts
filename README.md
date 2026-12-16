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

在持续打磨叙境多端角色扮演产品的过程中，我们针对 **Gemini 3 Flash**、**DeepSeek V3** 与 **GLM 5.x** 等主流大模型开展了数百轮长对话对照实验与线上质量治理。为了让更多开发者与 SillyTavern（酒馆）社区玩家受益，我们将经过真实生产验证的成果系统性地开放出来：

1. **分模型提示词架构与 SillyTavern 开箱预设**：告别“一刀切”堆砌规则，针对各模型底层特性提供精细化模块化预设（全部支持 MIT 协议自由使用与二次创作）。
2. **前缀缓存优化规范与采样甜点基准**：公开实测有效的消息排布方案与采样参数，帮助社区开发者显著提升上下文缓存命中率与长对话稳定性。
3. **零依赖质量评测体系与合成基准集**：提供可复现的中文 OOC 测试卡与自动化 AI 味/复读检测脚本，让提示词迭代真正有据可依。
4. **叙境官方前沿工程与版本动态**（见 [UPDATES.md](./UPDATES.md)）：同步分享我们在实时语音情感解析、弱网流式架构、多端交互体验上的最新突破。

> 本仓库全部提示词架构、酒馆预设与评测工具均按 MIT 协议免费开源。若您希望免去本地环境搭建、多模型路由调度与参数调优成本，直接体验融合**长期记忆图谱、拟真语音情感理解、角色自主生活与原生双端 App** 的完整云端服务，欢迎访问叙境官方平台 **[https://xujing.org/](https://xujing.org/)**。

---

## 最新官方版本与工程动态（2026-12-15 · v4.8.6）

> 完整演进记录见 [UPDATES.md](./UPDATES.md)

- **全档位微信式语音交互 & 真实情绪听感引擎升级**：支持最长 60 秒按住说话、左滑取消、右滑转文字与本地零流量回放；全新调优深夜轻声自动增益与停顿情绪阈值，精准捕捉语速、轻重、气息起伏与言不由衷的微妙情绪。
- **超时空衣橱与角色自主穿搭系统**：上线四季智能筛选与「今日穿搭卡」（3:4 高清全身视效 + 动态修饰态），角色具备持久化穿搭记忆并可结合场景自主换装。
- **结构化消息引用 & 弱网流式高可用加固**：支持单句/整条往事精准引用回应；引入 SSE 45 秒空闲防卡死看门狗、回前台连接池安全淘汰与首包快速重连机制，大幅提升弱网与多任务切换下的流式连续性。
- **开源社区 `v1.0.0` 正式首发**：同步发布 **Gemini 3 Flash / DeepSeek V3 / GLM 5.x Flash** 三套 SillyTavern 预设、6 组标准化中文 OOC 评测卡及零依赖回复质检套件。

---

## 跨模型工程适配矩阵（为什么不能一套预设打天下）

基于叙境团队多轮长对话盲测与质量回归分析，不同基座模型的指令遵循特性存在显著差异——**直接将国产模型的长篇负面约束清单移植到 Gemini，反而会压制其自然叙事张力**：

| 基座模型家族 | 典型长对话痛点 | 叙境推荐架构策略 | 实测推荐采样甜点 | SillyTavern 预设文件 |
| :--- | :--- | :--- | :--- | :--- |
| **Gemini 3 Flash / 2.5+** | 易将“允许”过度解读为“强制”导致人设趋同；长负面清单削弱自然节奏；长上下文易复读旧台词 | **精简做减法**：轻量化演绎契约 + 尾部人设优先锚定 + 历史参照型防复读（默认不叠加重型文风约束） | `temp 0.95` / `top_p 0.94`<br>*(重生成可临时提温至 1.15–1.20 + 随机 seed)* | `dist/sillytavern/xujing-gemini-3-flash-static.json` |
| **DeepSeek V3 / Chat** | 正向结构指令服从度显著高于否定清单；易落入「另一只手/抬眼看你/……一下」模板循环；高温易生病句 | **全正向表达重构**：动作落点 / 神态证据 / 完整台词三要素交替 + **前缀稳态排布打满缓存** | `temp 0.95–0.98` / `top_p 0.94`<br>`freq 0.12` / `pres 0.15` | `dist/sillytavern/xujing-deepseek-v3-static.json` |
| **GLM 5.x / Flash** | 高温区间易出现语种渗漏与标点漂移；裸跑易触发碎句与破折号惯性 | 正向文风密度体系 + 严格控温（守住 `0.88` 语种稳定红线） + 适度惩罚压制重复坍缩 | `temp 0.82` / `top_p 0.92`<br>`freq 0.12` / `pres 0.20` | `dist/sillytavern/xujing-glm-5-flash-static.json` |

---

## 快速上手（SillyTavern 酒馆一键导入）

1. 前往 `dist/sillytavern/` 目录或 **Releases** 页面，下载对应基座模型的 `.json` 预设文件。
2. 在 SillyTavern 中打开 **Chat Completion（聊天补全）预设面板** → 点击 **导入（Import）**。
3. 所有核心能力均拆分为独立可勾选的 **Prompt Toggles**，可随角色风格自由组合：
   - `【叙境】演绎契约`（精准叙事分工与括号动作/导演指令承接）
   - `【叙境】人设优先层`（确立角色卡最高优先级，守护性格底色与日常分寸）
   - `【叙境】正向文风密度与去 AI 味`（DeepSeek / GLM 默认启用，Gemini 按需勾选）
   - `【叙境】历史参照型防复读`（先对照历史再落笔，杜绝台词与外貌反复重写）
   - *文游 / 群像卡提示*：若角色卡采用群像叙事或重度自定义引擎，可关闭前两项单聊契约，仅勾选「正向文风密度」与「历史参照型防复读」独立使用；预设默认已将 `openai_max_tokens` 放开至 `8192`、`openai_max_context` 放开至 `128000` 并优先兼容角色卡自带状态栏与标签格式。
4. 若使用 DeepSeek / GLM 等按缓存计费的 API，推荐阅读 [前缀缓存架构规范](./modules/06-prefix-cache-layout.md)，将动态上下文调整至 `In-Chat @ Depth 0 (User)`，实测可将前缀缓存命中率从 `0%` 提升至 `99%+`。

---

## 本地构建与自动化质量评测

项目采用零外部依赖设计，支持 Node.js 20+ 开箱运行：

```bash
# 从模块化源文件一键构建全套 SillyTavern 预设 JSON
npm run build:presets

# 运行中文 RP 去 AI 味 / 被动收尾 / 近轮复读率示例检测
npm run eval:sample

# 运行评测套件单元测试
npm test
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
