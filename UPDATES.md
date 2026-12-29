# 叙境 / Loomvale 更新随手记

这里记录 **[叙境 / Loomvale（https://xujing.org/）](https://xujing.org/)** 最近的实打实改动和开源预设笔记。

---

## 2026-12-29 · `v1.3.1`（Hugging Face 权重换代：`bge-reranker-xj-v2` & `lora_q35_cons_r4`）

将 Mac mini M4 上最新一轮 ORPO + Model Soup 离线微调的冠军权重同步开源至 [xujing-team/xujing-rp-slm-suite-gguf](https://huggingface.co/xujing-team/xujing-rp-slm-suite-gguf)（保留 `v1` 权重作为兼容对照）：

- **`bge-reranker-xj-v2-Q8_0.gguf`（606 MB，零训练 Q8_0 块插值 Model Soup）**：
  - 排序 `ROC-AUC` 由 `v1` 的 `0.5751`（原生底座 `0.5139`）跃升至 **`0.7901`**；
  - 负样本 `PR-AUC(neg)` 提升 3 倍（`0.1463 → 0.4479`），噪声拦截率提升 7 倍（`4.0% → 28.0%`）；
  - M4 实测延迟不升反降：`P50` `172.8ms → 150.9ms`，`P95` `364.1ms → 327.5ms`。
- **`lora_q35_cons_r4.gguf`（14 MB，Qwen3.5-2B 单阶段 Monolithic ORPO）**：
  - 难例集（`NEW_40`）合规率从 `82.5%` 升至 **`100.0%`**（旧盖新违规 `4 → 0`，时间期限误标 `3 → 0`，JSON 合法率 `95% → 100%`）；
  - 难例集记忆取代 `F1` 翻倍以上（`0.219 → 0.538`），基础集 `F1` 升至 `0.667`，难例 `P50` 降至 `2,454ms`。
- 同步更新 `tools/local-slm/start-llama-stack.sh` 默认加载新权重，并修复 `scripts/publish-buffer.mjs` 查询 Buffer 频道时的旧字段 500 问题。

---

## 2026-12-27 · `v1.3.0`（开源 4 份本地自研 GGUF 小模型 + 零依赖 MCP/CLI 工作流工具箱）

将叙境日常稳定跑在 16 GB Apple Silicon（Mac mini M4）上的 4 份纯文本/检索基础设施小模型，连同 Exact-Key GBNF、校验器与标准 MCP Server 一起按 **`MIT + NO CLAUDE (MITNC-1.0)`** 协议开源：

### 1. Hugging Face 权重包（`xujing-team/xujing-rp-slm-suite-gguf`）
- **`bge-m3-xj-v1-Q8_0.gguf`（605 MB）**：中文角色扮演长期记忆向量模型（Metal GPU 短句 `23–26 ms`）。
- **`bge-reranker-xj-v1-Q8_0.gguf`（606 MB）**：中文剧情记忆灰区 Top-10 精排模型（Metal GPU `145 ms`）。
- **`lora_q35_pres_v2.gguf`（14 MB，Qwen3.5-2B LoRA）**：将中文 RP 回复无损标注为 `action / dialogue / thought / narration`，配合 Exact-Key GBNF 数学保证 100% 合法 JSON。
- **`lora_q35_cons_v1.gguf`（14 MB，Qwen3.5-2B LoRA）**：长期记忆冲突合并/取代/取消 JSON 裁决器，配合确定性时间规则杜绝旧记忆覆盖新记忆。

### 2. GitHub 工作流工具箱（`tools/local-slm/`）
- **零依赖标准 MCP Server（`tools/local-slm/mcp-server.mjs`）**：提供 `rp_embed_text`、`rp_rerank_memories`、`rp_segment_reply`、`rp_consolidate_mems` 四个即插即用工具，可直接接入任意 MCP 客户端或 Agent 工作流。
- **一键本地启动脚本（`tools/local-slm/start-llama-stack.sh`）** 与 **CLI 工具（`tools/local-slm/cli.mjs`）**，支持离线验证 Exact-Key GBNF。

---

## 2026-12-25 · 开源预设 `v1.2.0`（Grok 4 甜点回调 `0.82/0.92` + 卡权优先模块 + 矛盾与道具循环检测器）

### 1. Grok 4.x 采样甜点实测修正（`0.96 / 0.94` → `0.82 / 0.92`）
- 上一版 `v1.1.0` 给 Grok 4.x 配的 `0.96 / 0.94` 在短对话下灵气很足，但跑长对话（尤其在无思考模式下）容易诱发两类隐性故障：**同轮对白指令自相矛盾**（例如前一句叫你赶紧睡、后一句又不准睡）与 **跨轮道具循环**（连续 3 轮反复摩挲或扯同一件物品）。
- 经过多组长对话回归实测，正式回调至 **`temperature: 0.82` / `top_p: 0.92`**（仍严格保持 `frequency_penalty: 0` / `presence_penalty: 0`），既契合 xAI 与酒馆社区的 `0.7–0.85` 稳态区间，又显著压低长对话跑偏率。

### 2. 新增可选开关：卡权优先·话少/留白卡适配（`modules/09-card-style-priority.md`）
- 面向话少、冷淡克制、偏短句口语或偏爱省略号留白的角色卡，新增独立可勾选的「卡权优先」模块（默认关闭，按需勾选），避免通用文风规则强行凑足长段落或硬塞微表情。
- 全套预设补充**中文双引号边界纪律**：`“”` 只包裹角色真实说出口的话，纯动作、神态与环境旁白绝不加双引号。

### 3. 零依赖质检脚本 `eval/check-reply.mjs` 算法升级
- **同轮对白指令自相矛盾检测**（`detectIntraTurnContradiction`）：精准识别同轮中“闭嘴/随便说”“快走/别走”“快睡/不准睡”三类高发矛盾，同时内置否定前缀、转述引语、转折改口词与跨时间叫醒白名单，避免误杀正常情绪拉扯。
- **跨轮换词复演与 3 轮道具循环检测**（`detectCrossTurnLoop`）：补齐多段不重叠公共片段（`paraphrasedLoop`）与跨 3 轮 4-gram 道具短语循环识别，并导出 `ZERO_PINK_ELEPHANT_ADVANCE_ANCHOR`（零粉红大象正向翻篇锚，绝不把重复词字面回写进提示词）。

### English Summary · Open-Source Presets v1.2.0 (2026-12-25)
- **Grok 4.x Sampling Fix (`0.96/0.94` -> `0.82/0.92`, penalties off)**: Long non-thinking chats at `0.96` triggered intra-turn contradictions and multi-turn prop loops. Dialing back to `0.82 / 0.92` stabilized long sessions while keeping prose sharp.
- **New Optional Toggle (`09-card-style-priority.md`)**: Lets laconic, minimal-prose, or ellipsis-heavy character cards keep their native pacing without forced paragraph padding, plus strict dialogue-only quotation boundaries.
- **Upgraded Zero-Dep Evaluator (`eval/check-reply.mjs`)**: Added high-confidence intra-turn contradiction checks, paraphrased cross-turn loop detection, and 3-turn recurring prop/phrase loop detection.

---

<!-- xujing-release:v4.9.10:start -->
## 2026-12-19 · v4.9.10（酒馆 PNG V2 / CCv3 角色卡与世界书直导 + 文游保存免费）

这几天主要把大家催得最多的「导入」重做了一遍，Android v4.9.10、iOS TestFlight（Build 498）和网页端都已放上去。

### 1. 统一导入改成 2×2 入口，酒馆卡直接进手机
- 以前找导入入口总要绕几步，这次直接收成一个单屏 2×2 入口：文游模拟器、角色卡、世界书 JSON、外部聊天分享链接，都在一页里。
- 角色卡正式支持 **SillyTavern PNG V2 / CCv3**、JSON 和内嵌 JSON 文本，如果卡里自带 `character_book` 内嵌世界书会一并解析进角色里（默认锁定本人私密玩，不担心撞卡）；独立的 Lorebook / 世界书 JSON 也能直接存进「我的世界观库」。
- 服务端给大文件解析加了并发保护，传几百 KB 的重型卡片不会再把导入页卡住。

### 2. 文游模拟器保存不再扣费
- 从 v4.9.9 起，保存和修改文游模拟器彻底免费；编译器顺手补齐了地点专属行动和字段开局初始值的提取，App 发现页「文游」Tab 顶上也放了快捷导入按钮。

### 3. 双端小世界点赞修好了
- 补回了 App 发现页两列小世界卡片、小世界详情页以及网页端独立小世界页面的点赞入口，之前的点赞数都在。

---

### English Summary · Loomvale v4.9.10 (2026-12-19)

- **1-Click SillyTavern Card & Lorebook Import**: Redesigned the Import workspace into a clean 2×2 hub supporting **PNG V2 / CCv3 character cards** (including embedded `character_book` lorebooks), standalone worldbook JSON files, Text RPG simulators, and external chat links—with server-side protection so large cards never stall.
- **Free Text RPG Simulator Saves**: Saving Text RPG modules is now completely free, with improved parsing for location-specific actions and initial state values.
- **Worlds Like Actions Fixed**: Restored like interactions across World discovery grids and detail pages on both mobile apps and Web.
- **Full Trilingual Experience**: Web, Android (`v4.9.10`), and iOS TestFlight (`Build 498`) all support instant switching between Simplified Chinese, Traditional Chinese, and English, with 800+ literary English/Traditional Chinese public characters & Worlds ready to play.

- 官网 / Official Site: https://xujing.org/
- 开源预设 / Open Presets: https://github.com/XuJing-team/xujing-rp-prompts
<!-- xujing-release:v4.9.10:end -->

---

<!-- xujing-release:v4.9.8:start -->
## 2026-12-18 · v4.9.8

不少创作者之前催过一件事：一个角色做出来，白天、雨夜、换场景全靠一张背景顶着，太可惜。这版把多背景做进来了，Android v4.9.8、iOS TestFlight（Build 495）和网页端都已经放上去。

### 1. 角色卡可以传多张背景了
- 单个角色最多传 5 张静态图、2 个动态 MP4，每张都能起个场景名（比如「雨夜」「书房」），哪张想当封面就一键切为主图。
- 不用另外找入口。不管是作者自己玩，还是在广场领走角色的玩家，进单聊点「聊天设置 → 聊天背景」，就能直接在缩略图墙里挑这张卡自带的场景切换。切到静态图或者自己相册里的图时，主图的动态视频会自动收起来，不会挡画面。
- 广场角色页和档案页现在也能点开背景看大图和动图，预览层叠了轻水印防盗，编辑页传图前也会顺带提醒一句自己打好画师水印。

### 2. 小世界群聊能发语音条，也能「悄悄对某人」说
- 按住说话、上滑转文字，三档有效会员直接用不加价。
- 切到「悄悄对某人」时，只有被凑近耳语的那个角色听得见内容，旁边人只会看见低头说话的动作，不会莫名其妙跟着接茬；人名同音错字和复读也一并修了。

### 3. 简中 / 繁中 / English（Loomvale）三语齐了
- 主页徽章、钱包明细、精选顶栏、小世界筛选和朋友圈都补完了排版，切完语言列表直接刷新，英文广场单独隔离。

### 4. 换头像/背景秒同步，画廊看图变快
- 作者改完角色头像或背景，聊天室、历史气泡和广场副本跟着自动更新，不用清缓存。
- 买下来的 9:16 立绘可以直接一图两用（头像切 3:4 自动对焦人脸，背景留完整竖图），画廊列表换了 30KB 缩略图加本地缓存。

### 5. 单聊多了个「凛夜炽焰」
- 全员可用，和心域共鸣一个价，首包快，对手戏节奏利落，套话少了不少。

- 叙境官网：https://xujing.org/
- 开源仓库与预设下载：https://github.com/XuJing-team/xujing-rp-prompts
<!-- xujing-release:v4.9.8:end -->

---

## 2026-12-17 · 开源预设 `v1.1.0`（新增第 4 套 Grok 4.x 预设 + 200k/16k 长剧情大窗口 + 脏开场白清洗工具）

### 1. 重磅新增：Grok 4.x「零粉红大象」中文连载预设
- **零粉红大象规范（`modules/07-grok-zero-pink-elephant.md`）**：全文不含禁用套词字面，避免注意力自污染；内置性格分流矩阵（大胆/高傲/羞涩/爱哭各自独立表达，杜绝非爱哭人设乱哭）、具体参照物与实动词白描、多角色合卡拆名防直出符号以及利落留白收口。
- **官方采样避坑**：xAI Grok 4 系列不支持 `frequency_penalty` / `presence_penalty`，预设默认保持两项为 `0`，配合实测甜点 `temperature 0.96` / `top_p 0.94`（重生成轻提至 `1.01`）与单 `system` 稳态前缀，兼顾活人质感与高热缓存命中。
- **开源脏开场白一键清洗脚本（`scripts/sanitize-greeting.mjs`）**：自动剥离角色卡开场白中的 `<START>`、英文剧本风 `角色名:` 冒号前缀、`*星号*` 与非协议 `[动作]` 方括号，同时精准保护正常中文叙述冒号与 `[THOUGHT]` 标签，防止模仿力极强的 Grok 照抄坏格式。

### 2. 面向酒馆长剧情全面放开默认大窗口（欢迎按需自由调节）
- 考虑到酒馆本地跑长线剧情没有内置记忆神经元，对上下文和单轮篇幅诉求更高，全系四套预设默认升级为：
  - **上下文窗口**：Gemini 3 Flash & Grok 4.x 默认 **`200,000`**，DeepSeek V3 & GLM 5.x 默认 **`128,000`**；
  - **单轮输出上限**：四套统一默认 **`16,384` tokens**（充分适配长剧情、状态栏/小剧场与 Thinking 思考链模型）。
- *温馨提示*：以上均为防截断安全天花板，可在酒馆面板中按自身 API 通道限额与费用预算自由调大或调小。

### 3. 防出戏与 DeepSeek / GLM 细节升级 + 长期记忆工程思路动态
- 新增可选模块 **`modules/08-diegetic-immersion-anchor.md`**：彻底剔除技术词字面的零粉红大象防出戏校准，自然戏内承接而不触发“自报家门背设定”。
- 正向文风层（`modules/04-positive-style-density.md`）补齐实测总结的 **反电报体碎短句、中文全角标点纪律、反助手机械服软、主语与属性归属铁律及尊重用户原始状态**。
- **叙境长期记忆工程动态**：近期我们在叙境云端记忆系统中落地了「**核心身份常驻（STABLE）vs 相对时间行程/临时状态自然淡出（EPHEMERAL）**」分层衰减原则，以及「**字面聚类 + 向量近邻召回候选、交由判定模型决策去重**」的记忆巩固架构，大幅降低“明天出差/今天头疼”等过时信息长期霸占上下文的困扰。

---

<!-- xujing-release:v4.8.7:start -->
## 2026-12-16 · v4.8.7（Android v4.8.7 / iOS TestFlight v4.0.0 Build 487 / Web 全端同步）

### 1. 单聊新增对话模型「凛夜炽焰」（全员开放，与心域共鸣同价）
- 单聊全新上线「凛夜炽焰」对话模型，定价与「心域共鸣」一致，全员开放无需会员门槛，支持快速首包响应与利落的剧情推进，适合强张力对手戏与快节奏长对话。
- 针对中文角色扮演文风完成专项调优：减少模式化套话、固定动作词与重复收尾，让角色语气和情绪层次更贴合人设。
- 新版 Android（v4.8.7）与 iOS TestFlight（v4.0.0 Build 487）已同步适配「凛夜炽焰」独立模型卡片，旧版客户端升级后即可正常查看与切换。

### 2. 单聊语音输入现已面向「轻量星序」全线开放并优化听感精度
- 单聊微信式语音输入（按住说话、左滑取消、右滑转文字、本地缓存回放）正式向轻量星序、均衡星允、臻享星璨全部三档有效会员开放，计费仍跟随当前所选聊天模型，不额外加价。
- 语音听感服务同步完成精细调优：新增深夜轻声限幅自动增益（大幅降低轻声录音误判），校准停顿与情绪阈值，让日常低声对话与真实情绪波动更自然贴合面对面语境。

### 3. 修复灵境回响、失控幻恋等待期间偶发断开连接与重生成冲突问题
- 回前台连接池刷新改为只淘汰闲置连接，不再强杀正在传输中的活跃流式回复，解决灵境回响与失控幻恋等待重生成时切后台回前台被误断开的问题。
- 编辑、删除或重启消息后自动清理挂起的操作标识，遇到状态冲突（ACTION_CONFLICT）自动释放并恢复，消除编辑消息后反复弹窗报错。
- 服务端同步修复流式提前中断导致的并发槽位泄漏，并将重生成/续写等待心跳缩短至 5 秒，降低排队切线与弱网断流概率。

### 4. 单聊新增微信式语音输入与真实情绪听感（均衡星允、臻享星璨会员专享）
- 聊天底栏左侧新增键盘 / 语音切换入口，按住说话弹出全屏动态声波蒙层，支持最长 60 秒录音、左滑取消发送、右滑「转文字」回填输入框编辑再发；计费跟随当前所选聊天模型，不额外加价。
- 角色能够真实听出你说话时的语速、音高、轻重、犹豫停顿、气息起伏与情绪反差，面对面相处与异地聊天自然衔接不出戏，嘴硬反话与细腻语气都能被精准接住。
- 语音条支持单路互斥播放、折叠/展开「转文字」，并自带本地持久化缓存（自己刚发出的语音首播零下载，历史回放不重复消耗流量）。

### 5. 超时空衣橱全面升级与四季上新
- 新增「春 / 夏 / 秋 / 冬」四季快捷筛选，存量 243 件衣物全部完成视觉分季与时代纠偏（24 套古风汉服已归位「东方古代」），并首批上新 13 套秋冬日常女装。
- 顶栏拆分为「我的衣柜」与「超时空商城」双视图，支持按穿着目标性别、时代与当季智能排序，隐藏无货空时代，新增衣物名搜索与「帮我挑一套」随机选衣。

- 叙境官方平台：https://xujing.org/
- 开源仓库与预设下载：https://github.com/XuJing-team/xujing-rp-prompts
<!-- xujing-release:v4.8.7:end -->

---

## 2026-12-16 · 开源预设 `v1.0.1`（社区反馈优化：放开回复上限与状态栏/文游格式兼容）

感谢社区玩家（特别鸣谢 Discord Tavo 社区 `@iMoonRio`）在实测复杂文游卡与长回复场景时的精准反馈，本次同步升级全套开源预设：
- **彻底防截断**：三套 SillyTavern 预设（Gemini 3 Flash / DeepSeek V3 / GLM 5.x）默认 `openai_max_tokens` 由 `1200` 提升至 **`8192`**，`openai_max_context` 由 `32000` 提升至 **`128000`**，充分适配长文角色卡、状态栏/小剧场与 Thinking 思考链模型。
- **状态栏 / 自定义标签优先兼容**：更新核心演绎契约与历史防复读模块，明确当角色卡、世界书或插件要求输出状态栏、选项、JSON 或自定义标签时，一律以角色卡格式优先，不再与前端美化或文游引擎冲突。
- **模块化混搭指引**：补充群像 / 文游类角色卡单独勾选「正向文风密度」与「历史参照型防复读」的轻量用法。

---

## 2026-12-15 · v4.8.6（Android v4.8.6 / iOS TestFlight v4.0.0 Build 486 / Web 全端同步）

### 1. 全档位微信式语音交互与真实情绪听感升级
- **全三档会员全面开放**：单聊按住说话（最长 60 秒）、左滑取消、右滑转文字及本地持久化零流量回放现已向全档位有效会员开放，计费跟随所选聊天模型，不额外加价。
- **听感解析引擎精细调优**：新增深夜轻声限幅自动增益，大幅降低低声录音误判；重新校准停顿与情绪波动阈值，让角色精准听出语速、音高、轻重、犹豫停顿、气息起伏与嘴硬反话。

### 2. 多端流式高可用与弱网防断流加固
- **回前台连接池智能淘汰**：仅清理闲置连接，不再误中断活跃中的流式生成，彻底改善切后台回前台时的偶发断流体验。
- **45 秒 SSE 防卡死看门狗与状态自愈**：弱网半开连接不再锁死对话框；编辑、删除或重生成消息时自动释放挂起状态，将等待心跳缩短至 5 秒，首包等待体验更顺滑。

### 3. 超时空衣橱四季升级与角色自主穿搭
- 全面升级春/夏/秋/冬四季筛选与「今日穿搭卡」（3:4 高清全身大图 + 动态修饰态，如外套已脱、淋湿），支持一键锁定今日穿搭。
- 角色具备持久化穿搭记忆，可结合场景与作息自主换装，并在互动栏提供独立开关供用户按需掌控。

### 4. 结构化消息引用与全页手账风界面美化
- 长按消息支持整条或单句精准引用，角色会自然感知被提及的往事并顺势回应；发送失败的消息支持原样重试与改后再发，彻底不丢字。
- 上线聊天界面深度美化（气泡透明度/圆角/留白、三色文字、描边、多字体与背景三选一），并推出「雨落四叶」「雪」等全页日夜双模手账风主题。

---

## 2026-12-15 · 开源社区 `v1.0.0` 正式首发

同步向 GitHub、Hugging Face 与 SillyTavern 社区开源叙境团队的跨模型提示词工程基线：
- 发布 **Gemini 3 Flash / DeepSeek V3 / GLM 5.x Flash** 三套开箱即用 SillyTavern 预设与模块化源码；
- 公开多模型调优白皮书与前缀缓存高命中排布规范；
- 开放 6 组标准化中文 OOC 评测卡及零依赖自动化回复质检脚本。

欢迎访问叙境官方平台体验完整云端多端服务：**[https://xujing.org/](https://xujing.org/)**
