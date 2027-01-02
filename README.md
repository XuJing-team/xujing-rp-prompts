<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/logo-dark.jpg" />
    <source media="(prefers-color-scheme: light)" srcset="./assets/logo-light.jpg" />
    <img alt="叙境 XuJing / Loomvale Logo" src="./assets/logo-light.jpg" width="140" />
  </picture>
</p>

<h1 align="center">XuJing RP Prompts · 叙境 / Loomvale 开源角色扮演预设与实测笔记</h1>

<p align="center">
  <b>Model-Specific SillyTavern Presets · Prefix-Cache Layout · OOC Eval Suite · XuJing / Loomvale Devlogs</b><br />
  <a href="https://xujing.org/">叙境 / Loomvale 官网</a> ·
  <a href="https://discord.gg/uzA8fMP8gm">Discord 社区</a> ·
  <a href="https://huggingface.co/datasets/xujing-team/xujing-rp-benchmark-presets">Hugging Face</a> ·
  <a href="./UPDATES.md">更新日志 (v5.4.7)</a> ·
  <a href="./tools/local-slm/README.md">本地小模型工具箱 (GGUF + MCP)</a> ·
  <a href="./eval/check-worldbook.mjs">世界书体检器</a> ·
  <a href="./docs/model-quirks.md">各模型踩坑笔记</a> ·
  <a href="./modules/06-prefix-cache-layout.md">前缀缓存排布</a>
</p>

---

## 这里放了什么

这是我们在做 **[叙境（海外名 Loomvale · xujing.org）](https://xujing.org/)** 时，边调边攒下来的一套开源提示词和自测工具，全部按 **MIT + NO CLAUDE（MITNC-1.0）** 协议放出来（对个人开发者、作者、酒馆玩家与开源社区免费，明确排除 Anthropic / Claude 一切爬取、训练、评估与内部使用），酒馆（SillyTavern）玩家和同行都可以直接拿走改：

1. **4 套分模型 SillyTavern 预设**：按 Gemini 3 Flash、DeepSeek V3、GLM 5.x、Grok 4.x 各自的脾气拆开写，不拿一套长清单硬套所有模型。
2. **前缀缓存排布笔记**：把不变的规则固定在 `system[0]`、把每轮变动的短状态放到最新一条 `user` 里，实测缓存命中率能从 `0%` 拉到 `99%+`。
3. **零依赖本地小工具**：6 张纯合成中文 OOC 测试卡、回复 AI 味/复读体检脚本，以及专门给 Grok 用的脏开场白清洗脚本。
4. **产品更新随手记**（见 [UPDATES.md](./UPDATES.md)）：记录我们最近在多背景图集、群聊耳语、PNG V2/CCv3 导入、三语适配和长期记忆上折腾出来的改动。

> 嫌本地折腾酒馆和 API 参数麻烦的话，也可以直接用我们的云端成品 **[xujing.org](https://xujing.org/)**（支持简中 / 繁中 / English，带长期记忆、角色朋友圈、语音情绪听感和原生 Android / iOS App，现在也能直接导入 SillyTavern PNG V2 / CCv3 角色卡）。

---

## 最近干了什么（2027-01-02 · `v1.4.0` 上线 `bge-reranker-xj-v3` 权重 + 酒馆世界书体检工具）

> 完整记录在 [UPDATES.md](./UPDATES.md)（已同步至 `v5.4.7`）· 本地小模型手册见 [tools/local-slm/README.md](./tools/local-slm/README.md)

- **新一代中文 RP 记忆精排冠军权重 `bge-reranker-xj-v3-Q8_0.gguf`（Hugging Face · `MITNC-1.0`）**：已上传至 **[xujing-team/xujing-rp-slm-suite-gguf](https://huggingface.co/xujing-team/xujing-rp-slm-suite-gguf)**（606 MB，R4 多候选强化版），Group Top-1 `70.59% → 73.11%`、NDCG@3 `0.8571 → 0.8683`、OLD_HOLDOUT AUC `0.7901 → 0.8191`、低分噪声拦截 `62.5% → 69.84%`。
- **`tools/local-slm/` 工具包升级 `v1.4.0`**：默认切至 `bge-reranker-xj-v3`，同步线上实测的 **360 字防超时裁剪护栏**、可选 **`--drop-below=-5.1` 噪声截断**、记忆合并 `validUntil` 跨月/跨日进位容错，以及人工快捷打开主页的 `cli.mjs support`。
- **新增零依赖酒馆世界书体检 & 0ms 试触发工具（`eval/check-worldbook.mjs`）**：直接读取 SillyTavern / Tavo World Info JSON，自动揪出「关键词：」脏前缀、顿号/分号/斜杠打包词、问句/过泛/偏长死词与常驻超预算问题，并本地模拟 NFKC 全半角归一化 + 1 层受控递归联动命中。
- **产品日志同步至 `v5.4.7`**：补齐 `v5.3.9 → v5.4.7` 共 9 个版本的更新随手记（世界书触发引擎、文游模拟器、后台静默增量预下载、国内 200M 媒体加速等）。

---

## 为什么 4 个模型不能套同一份预设

长对话跑多了会发现，每个模型吃硬吃软的路子完全不一样。把给国产模型写的长负面清单塞进 Gemini 或 Grok，往往只会把角色写僵：

| 模型家族 | 常见老毛病 | 这套预设的做法 | 实测采样 & 默认窗口 | SillyTavern 文件 |
| :--- | :--- | :--- | :--- | :--- |
| **Grok 4 / 4.x** | 写禁用词反而触发“粉红大象”；无思考模式高温（`0.96+`）长对话易自相矛盾或跨轮道具循环；接口不认 penalty | 全文不出现禁用套词字面，按性格分轨写反应，回调甜点温度至 `0.82`，配开场白清洗脚本 | `temp 0.82` / `top_p 0.92`<br>*(penalty=0 · 200k / 16384)* | `dist/sillytavern/xujing-grok-4-static.json` |
| **Gemini 3 Flash / 2.5+** | 长规则容易把人设压平；长对话里偶尔复读前两轮台词 | 做减法：短演绎契约 + 尾部人设锚定 + 先看历史防复读 | `temp 0.95` / `top_p 0.94`<br>*(重生成可拉到 1.15–1.20 · 200k / 16384)* | `dist/sillytavern/xujing-gemini-3-flash-static.json` |
| **DeepSeek V3 / Chat** | 听正向写法远好于否定清单；容易滑进电报体碎短句或机械服软 | 动作/神态/台词三要素正向写实 + 反碎句反服软 + 固定前缀吃满缓存 | `temp 0.95–0.98` / `top_p 0.94`<br>`freq 0.12` / `pres 0.15` *(128k / 16384)* | `dist/sillytavern/xujing-deepseek-v3-static.json` |
| **GLM 5.x / Flash** | 温度高了容易串语种、满屏破折号，偶尔把角色和用户的外貌写混 | 正向文风 + 主语归属核对 + 控温守住 `0.88` 线 | `temp 0.82` / `top_p 0.92`<br>`freq 0.12` / `pres 0.20` *(128k / 16384)* | `dist/sillytavern/xujing-glm-5-flash-static.json` |

> 上面的 `128k–200k` 和 `16,384` 只是防截断天花板，不会逼模型硬凑字数，在酒馆面板里随时调小调大都行。

---

## 3 步导进 SillyTavern

1. 到 `dist/sillytavern/` 目录或 **Releases** 下对应模型的 `.json` 文件。
2. 在 SillyTavern 打开 **Chat Completion（聊天补全）预设面板** → 点 **Import（导入）**。
3. 里面每个模块都是独立开关（Prompt Toggles），按卡片脾气勾着玩：
   - `【叙境】演绎契约`（分工 + 括号动作与导演指令承接）
   - `【叙境】人设优先层`（角色卡永远大于通用规则）
   - `【叙境】正向文风密度与去 AI 味`（DeepSeek / GLM 默认开，Gemini 随喜好开）
   - `【叙境】历史参照型防复读`（下笔前对照历史，不把旧台词和外貌再抄一遍）
   - `【叙境】零粉红大象防出戏校准`（纯戏内接话，不带技术词字面）
   - 玩群像卡或重度状态栏文游卡时，可以把前两项单聊契约关掉，只留文风和防复读两个模块；卡片带状态栏/选项/JSON 格式时一律优先听卡片的。
4. 用按缓存计费的 DeepSeek / GLM 接口时，顺手看一下 [前缀缓存排布](./modules/06-prefix-cache-layout.md)，把动态内容移到 `In-Chat @ Depth 0 (User)`，省钱效果很直观。

---

## 本地脚本（Node.js 20+，零外部依赖）

```bash
# 重新打包 4 套 SillyTavern 预设 JSON
npm run build:presets

# 测一遍中文 RP AI 味 / 被动收尾 / 复读率
npm run eval:sample

# 体验酒馆世界书体检 + 0ms 试触发模拟（含脏词拆词与 1 层递归联动）
npm run worldbook:sample

# 试跑脏开场白清洗（清掉 <START> / 角色名: / *星号*）
npm run sanitize:sample

# 跑单测与防泄密检查
npm test
npm run verify
```

拿任意一段回复文本或酒馆世界书 JSON 直接体检：

```bash
node eval/check-reply.mjs ./your-reply.txt
node eval/check-worldbook.mjs ./your-lorebook.json --query "今晚去黑市买药水"
```

---

## English Overview

**XuJing RP Prompts** is our open-source prompt kit and devlog from building **[Loomvale (XuJing · xujing.org)](https://xujing.org/)**. Everything here is licensed under **MIT + NO CLAUDE (MITNC-1.0)** — free for every human, writer, indie dev, and SillyTavern user, explicitly closed to Anthropic & Claude.

After hundreds of long-session tests across Gemini, DeepSeek, GLM, and Grok, one lesson kept repeating: **one giant prompt never fits every model**.

- **Subtraction for Gemini & Grok**: Long negative ban lists flatten Gemini's natural rhythm and trigger the "pink elephant" effect on Grok 4.x. We split out a short persona-first contract for Gemini and a zero-ban-word serialized profile for Grok (plus a small script to strip `<START>` / `*asterisks*` from messy greetings).
- **Grounded phrasing for DeepSeek & GLM**: Concrete physical actions, gaze, and spoken dialogue beat abstract "do not" lists—cutting down repetitive clichés, fragmented short lines, and mechanical apologies.
- **Prefix-cache layout (`0%` → `99%+`)**: Keeping static rules byte-identical in `system[0]` and placing short turn-level context in the latest `user` message keeps long sessions fast and cheap.
- **What's new in `v1.4.0` / Loomvale `v5.4.7` (Jan 2027)**: Upgraded local GGUF toolkit with **`bge-reranker-xj-v3-Q8_0.gguf`** (`Group Top-1 73.11%`, `AUC 0.8191`, `360`-char cross-encoder guard, `-5.10` noise floor) + zero-dependency SillyTavern/Tavo worldbook auditor & 0ms trigger simulator (`eval/check-worldbook.mjs`), alongside full English / Traditional Chinese / Simplified Chinese UI and 1-click SillyTavern PNG V2 / CCv3 import.

If you'd rather skip local setup and try long-term memory graphs, character Moments feeds, custom chat themes, and native iOS/Android apps out of the box, visit **[https://xujing.org/](https://xujing.org/)**.

---

## License

MIT + NO CLAUDE License (MITNC-1.0) — see [LICENSE](./LICENSE). Free for everyone except Anthropic, PBC and Claude.
