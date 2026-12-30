# Security Policy · 安全与隐私政策

## 适用范围 / Scope

本仓库（`XuJing-team/xujing-rp-prompts`）仅包含纯静态提示词模块、SillyTavern JSON 预设、零依赖本地 Node.js 工具脚本与公开合成评测数据，不承载任何服务端数据库或用户凭证。

This repository contains static prompt modules, SillyTavern JSON presets, zero-dependency Node.js CLI scripts, and synthetic benchmark datasets.

---

## 报告安全或敏感信息问题 / Reporting a Vulnerability or Leak

如果你在本仓库的脚本（`scripts/`、`eval/`）、GitHub Actions 工作流或文档中发现了以下问题：
- 脚本安全隐患（如命令注入、路径穿越、ReDoS 正则回溯风险）；
- 工作流权限过宽或潜在供应链风险；
- 意外包含的敏感信息、凭证或隐私内容。

**请勿直接公开提交 Issue**，请通过以下私密渠道联系维护团队：
1. **首选 / Preferred**：在 GitHub 本仓库的 **Security → Advisories → Report a vulnerability** 页面提交私密安全报告（[Private Vulnerability Reporting](https://github.com/XuJing-team/xujing-rp-prompts/security/advisories/new)）。
2. **备选 / Alternative**：通过 **[叙境官方 Discord 社区](https://discord.gg/uzA8fMP8gm)** 私信 `🌸 官方团队` 管理员。

我们通常会在 **48 小时内** 确认收到并跟进修复。

---

## 使用者安全提醒 / Reminder for Users

- 切勿在公开 Issue、PR 或预设 JSON 文件中粘贴你自己的 API Key、反代密钥、Cookie 或真实隐私对话记录。
- 仓库内置 `npm run verify` 与 CI 守卫，会在每次提交时自动拦截常见密钥格式泄露。
