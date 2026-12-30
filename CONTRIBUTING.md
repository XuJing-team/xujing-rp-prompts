# Contributing Guide · 贡献指南

感谢你对 **XuJing RP Prompts（叙境多模型角色扮演开源提示词工程）** 的关注！欢迎社区开发者、模型评测者与 SillyTavern 调优玩家一起共建更顺手的跨模型预设与评测基线。

Thank you for contributing to **XuJing RP Prompts**! We welcome model profiles, benchmark cards, quality metrics, and documentation improvements from the community.

---

## 你可以贡献什么 / What You Can Contribute

1. **新增或优化模型配置（`profiles/*.json`）**：例如补充 Qwen、Kimi、DeepSeek、Gemini、GLM、Grok 等模型家族的甜点采样参数、上下文窗口建议与模块组合（依据 MITNC-1.0 协议，本仓库不接受 Claude 相关预设与 PR）。
2. **改进静态提示词模块（`modules/*.md`）**：提交更清晰的正向写法、防复读规则或兼容更多角色卡引擎的改进。
3. **扩充合成评测卡与质检指标（`eval/`）**：补充新的 OOC 边界测试场景（必须为纯虚构合成数据，禁止真实用户对话）或优化去 AI 味/复读率检测规则。
4. **文档与翻译（`docs/`）**：分享跨模型踩坑实录、前缀缓存实测记录或英/中双语校对。

---

## 本地开发与必跑校验 / Local Workflow & Required Checks

仓库零外部依赖，需 **Node.js 20+**。修改任何 `modules/`、`profiles/`、`scripts/` 或 `eval/` 文件后，提交 PR 前请务必运行：

```bash
# 1. 重新构建全套 SillyTavern 预设 JSON（不要只手改 dist/）
npm run build:presets

# 2. 重新生成 Hugging Face 镜像目录
npm run build:mirror

# 3. 运行全套单元测试（质检脚本 + 脏开场白清洗器）
npm test

# 4. 运行密钥泄露与仓库完整性校验
npm run verify
```

---

## 提交规范与红线 / Submission Rules

- **单一源原则 / Single Source of Truth**：提示词正文请改在 `modules/*.md`，参数改在 `profiles/*.json`，再通过 `npm run build:presets` 生成 `dist/sillytavern/*.json`。
- **保持纯净通用向 / Keep It Clean & General**：本仓库采用 MIT + NO CLAUDE（MITNC-1.0）协议，定位为通用文学向提示词基线，请勿提交 NSFW/违规内容、真实用户聊天日志或任何 API Key / Token / 私有网关地址。
- **附实测依据 / Share Evidence**：调整采样参数或新增规则时，请在 PR 说明中简述你测试过的模型版本、轮数与改善现象。

欢迎同步加入 **[Discord 官方社区](https://discord.gg/uzA8fMP8gm)** 讨论调参方案，或在 **[叙境官网](https://xujing.org/)** 了解团队动态。
