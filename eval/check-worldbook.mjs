#!/usr/bin/env node
/**
 * XuJing / Loomvale Worldbook (Lorebook) Health Auditor & 0ms Trigger Simulator
 * License: MIT + NO CLAUDE (MITNC-1.0)
 * Zero external dependencies (Node.js 20+).
 *
 * Compatible with SillyTavern / Tavo World Info JSON formats:
 *   - { entries: { "0": { key: [...], content: "...", constant: false } } }
 *   - { entries: [ { keywords: [...], content: "...", triggerMode: "KEYWORD" } ] }
 *   - [ { key: [...], content: "..." } ]
 *
 * Examples:
 *   node eval/check-worldbook.mjs --sample --query "咱们今晚去黑市买药水吗"
 *   node eval/check-worldbook.mjs ./my-lorebook.json --query "去学院找导师"
 *   node eval/check-worldbook.mjs ./my-lorebook.json --msg "刚到王城" --msg "想去暗巷打听消息" --json
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const WORLDBOOK_KEYWORD_SPLIT_RE = /[,，、;；/／|｜\n]+/u;
export const WORLDBOOK_KEYWORD_PREFIX_RE = /^(?:关键词|触发词|keys?)\s*[:：]\s*/iu;

export const GENERIC_STOP_KEYWORDS = new Set([
  "世界", "规则", "房间", "地方", "大家", "我们", "他们", "她们", "你们", "自己",
  "东西", "事情", "时间", "开始", "现在", "这里", "那里", "系统", "剧情", "角色",
  "人物", "秘密", "危险", "力量", "能力", "生活", "日常", "故事", "人们", "人类",
  "朋友", "敌人", "对话", "聊天", "场景", "背景", "设定", "关系", "气氛", "氛围",
  "主角", "配角", "用户", "玩家", "今天", "明天", "昨天", "晚上", "白天", "时候",
  "我", "你", "他", "她", "它", "这", "那",
]);

const PURE_ASCII_WORD = /^[a-z0-9_]+$/i;
const HAS_CJK_RE = /[\u4e00-\u9fff]/u;

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function splitRawKeywordString(text) {
  const stripped = String(text || "").trim().replace(WORLDBOOK_KEYWORD_PREFIX_RE, "");
  if (!stripped) return [];
  return stripped.split(WORLDBOOK_KEYWORD_SPLIT_RE);
}

function cleanRawKeywordToken(token, maxLength = 30) {
  return String(token || "")
    .trim()
    .replace(WORLDBOOK_KEYWORD_PREFIX_RE, "")
    .trim()
    .slice(0, maxLength);
}

/**
 * Normalizes messy creator keywords (splits Chinese dunhao/semicolon/slash,
 * strips accidental "关键词：" prefixes, deduplicates with NFKC + lowercase).
 */
export function normalizeWorldbookKeywords(raw, { maxKeywords = 20, maxLength = 30 } = {}) {
  const list = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item !== "string") continue;
      list.push(...splitRawKeywordString(item));
    }
  } else if (typeof raw === "string") {
    list.push(...splitRawKeywordString(raw));
  }
  const seen = new Set();
  const out = [];
  for (const part of list) {
    const cleaned = cleanRawKeywordToken(part, maxLength);
    if (!cleaned) continue;
    const key = cleaned.normalize("NFKC").toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= maxKeywords) break;
  }
  return out;
}

/**
 * Lints a single trigger keyword for common Chinese RP lorebook failure modes.
 */
export function lintWorldbookKeyword(keyword) {
  const normalized = String(keyword || "").trim().normalize("NFKC");
  if (!normalized) return null;
  if (/[?？]/u.test(normalized)) {
    return { code: "question", label: "问句难触（玩家很难原字打出问句）" };
  }
  const lower = normalized.toLowerCase();
  if (GENERIC_STOP_KEYWORDS.has(lower) || Array.from(normalized).length === 1) {
    return { code: "generic", label: "过泛易误触（几乎每轮都会抢预算）" };
  }
  if (HAS_CJK_RE.test(normalized) && Array.from(normalized).length >= 7) {
    return { code: "too_long", label: "偏长难触（建议拆成 2–5 字核心实体词）" };
  }
  return null;
}

function matchNormalizedKeyword(normalizedHaystackLower, keyword) {
  const trimmed = String(keyword || "").trim().normalize("NFKC").toLowerCase();
  if (!trimmed) return false;
  if (PURE_ASCII_WORD.test(trimmed)) {
    if (trimmed.length < 2) return false;
    return new RegExp(`\\b${escapeRegExp(trimmed)}\\b`, "i").test(normalizedHaystackLower);
  }
  return normalizedHaystackLower.includes(trimmed);
}

export function matchWorldbookKeyword(haystack, keyword) {
  return matchNormalizedKeyword(String(haystack || "").normalize("NFKC").toLowerCase(), keyword);
}

/**
 * Parses SillyTavern / Tavo World Info JSON into a unified entry list while
 * keeping raw keywords intact so the auditor can flag dirty separators/prefixes.
 */
export function parseWorldbookJson(rawInput) {
  const parsed = typeof rawInput === "string" ? JSON.parse(rawInput) : rawInput;
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Worldbook JSON must be an object or array of entries.");
  }
  const rawList = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed.entries)
      ? parsed.entries
      : parsed.entries && typeof parsed.entries === "object"
        ? Object.values(parsed.entries)
        : [];

  if (rawList.length === 0) {
    throw new Error("No valid entries found in Worldbook JSON.");
  }

  const entries = [];
  rawList.forEach((item, idx) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return;
    const content = typeof item.content === "string" ? item.content.trim() : "";
    const rawKeywordsInput = item.key ?? item.keys ?? item.keywords ?? [];
    const rawKeywords = Array.isArray(rawKeywordsInput)
      ? rawKeywordsInput.filter((x) => typeof x === "string")
      : typeof rawKeywordsInput === "string"
        ? [rawKeywordsInput]
        : [];
    const keywords = normalizeWorldbookKeywords(rawKeywords);
    const explicitMode = String(item.triggerMode || "").toUpperCase();
    const explicitlyKeyword = item.constant === false || explicitMode === "KEYWORD";
    const isConstant =
      item.constant === true ||
      explicitMode === "CONSTANT" ||
      (!explicitlyKeyword && rawKeywords.length === 0 && keywords.length === 0);
    const enabled = item.disable === true ? false : item.enabled !== false;
    const order = Number(item.order ?? item.insertion_order ?? item.sortOrder ?? idx);
    const title =
      (typeof item.comment === "string" && item.comment.trim()) ||
      (typeof item.title === "string" && item.title.trim()) ||
      (typeof item.name === "string" && item.name.trim()) ||
      keywords[0] ||
      `Entry #${idx + 1}`;
    const id = String(item.uid ?? item.id ?? idx);
    entries.push({
      id,
      title,
      content,
      triggerMode: isConstant ? "CONSTANT" : "KEYWORD",
      rawKeywords,
      keywords: isConstant ? [] : keywords,
      enabled,
      sortOrder: Number.isFinite(order) ? order : idx,
    });
  });

  if (entries.length === 0) {
    throw new Error("No valid entry objects found in Worldbook JSON.");
  }

  entries.sort((a, b) => a.sortOrder - b.sortOrder);
  return {
    name: typeof parsed.name === "string" && parsed.name.trim() ? parsed.name.trim() : null,
    entries,
  };
}

/**
 * Audits a parsed worldbook for dirty separators, accidental prefixes, duplicate
 * keys, dead/over-broad keywords, empty content, and constant-prefix bloat.
 */
export function auditWorldbook(book, { constantCharBudget = 3000 } = {}) {
  const issues = [];
  let constantChars = 0;
  let enabledCount = 0;
  let constantCount = 0;
  let keywordCount = 0;

  for (const entry of book.entries) {
    if (!entry.enabled) continue;
    enabledCount += 1;
    if (!entry.content) {
      issues.push({
        severity: "warn",
        code: "empty_content",
        entryId: entry.id,
        title: entry.title,
        message: "词条正文为空，触发后不会注入任何有效设定。",
      });
      continue;
    }

    if (entry.triggerMode === "CONSTANT") {
      constantCount += 1;
      constantChars += entry.content.length;
      continue;
    }

    keywordCount += 1;

    if (entry.keywords.length === 0) {
      issues.push({
        severity: "error",
        code: "empty_keywords",
        entryId: entry.id,
        title: entry.title,
        message: "关键词模式词条缺少有效触发词（空列表或仅空白/前缀），将永远不会被触发。",
      });
      continue;
    }

    // 1) Check dirty prefixes and multi-separator packed strings in rawKeywords (independently)
    for (const raw of entry.rawKeywords) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      if (WORLDBOOK_KEYWORD_PREFIX_RE.test(trimmed)) {
        issues.push({
          severity: "error",
          code: "dirty_prefix",
          entryId: entry.id,
          title: entry.title,
          raw,
          suggested: normalizeWorldbookKeywords([trimmed]),
          message: `关键词误含「关键词：/触发词：」前缀（"${trimmed}"），旧引擎会原字匹配导致永远漏触。`,
        });
      }
      if (WORLDBOOK_KEYWORD_SPLIT_RE.test(trimmed)) {
        issues.push({
          severity: "error",
          code: "dirty_separator",
          entryId: entry.id,
          title: entry.title,
          raw,
          suggested: normalizeWorldbookKeywords([trimmed]),
          message: `单条关键词混用顿号/分号/斜杠打包（"${trimmed}"），应拆成多个独立词条关键词。`,
        });
      }
    }

    // 2) Check duplicates after identical token cleaning + NFKC + lowercase normalization
    const seen = new Set();
    const rawSplitAll = entry.rawKeywords
      .flatMap((r) => splitRawKeywordString(r).map((s) => cleanRawKeywordToken(s)).filter(Boolean));
    for (const token of rawSplitAll) {
      const norm = token.normalize("NFKC").toLowerCase();
      if (seen.has(norm)) {
        issues.push({
          severity: "info",
          code: "duplicate_keyword",
          entryId: entry.id,
          title: entry.title,
          keyword: token,
          message: `存在大小写或全半角重复关键词（"${token}"）。`,
        });
      } else {
        seen.add(norm);
      }
    }

    // 3) Lint each cleaned keyword
    for (const kw of entry.keywords) {
      const hint = lintWorldbookKeyword(kw);
      if (hint) {
        issues.push({
          severity: "warn",
          code: hint.code,
          entryId: entry.id,
          title: entry.title,
          keyword: kw,
          message: `关键词 "${kw}"：${hint.label}`,
        });
      }
    }
  }

  if (constantChars > constantCharBudget) {
    issues.push({
      severity: "warn",
      code: "constant_over_budget",
      entryId: null,
      title: book.name || "Worldbook",
      message: `常驻词条总字数 ${constantChars} 字，超过建议上限 ${constantCharBudget} 字，建议把低频设定改成关键词触发以保前缀缓存与注意力。`,
    });
  }

  return {
    name: book.name,
    stats: {
      totalEntries: book.entries.length,
      enabledCount,
      constantCount,
      keywordCount,
      constantChars,
      constantCharBudget,
      issueCount: issues.length,
    },
    issues,
  };
}

/**
 * 0ms offline trigger simulator with NFKC normalization, ASCII word boundaries,
 * 4-message scan window, and controlled 1-hop recursion (no snowball).
 */
export function simulateWorldbookTrigger(
  book,
  recentMessages,
  { scanRecentMessages = 4, dynamicCharBudget = 2500, constantCharBudget = 3000 } = {},
) {
  const enabled = book.entries.filter((e) => e.enabled && e.content);
  const constants = [];
  const droppedConstants = [];
  let constLeft = Math.max(0, constantCharBudget);
  let constantCharsUsed = 0;
  for (const e of enabled) {
    if (e.triggerMode !== "CONSTANT") continue;
    if (e.content.length <= constLeft) {
      constants.push({ id: e.id, title: e.title, chars: e.content.length });
      constLeft -= e.content.length;
      constantCharsUsed += e.content.length;
    } else {
      droppedConstants.push({
        id: e.id,
        title: e.title,
        chars: e.content.length,
        reason: "constant_budget_exceeded",
      });
    }
  }

  const cleanedMessages = (recentMessages || []).map((m) => String(m || "").trim()).filter(Boolean);
  const scanWindow =
    !Number.isFinite(scanRecentMessages) || scanRecentMessages <= 0
      ? []
      : cleanedMessages.slice(-Math.floor(scanRecentMessages));
  const haystackLower = scanWindow.join("\n").normalize("NFKC").toLowerCase();
  const keywordEntries = enabled.filter((e) => e.triggerMode === "KEYWORD" && e.keywords.length > 0);

  const hits = [];
  const injectedIds = new Set();
  const directSources = [];
  let dynLeft = dynamicCharBudget;

  // Hop 0: direct keyword matches against recent messages
  for (const entry of keywordEntries) {
    if (dynLeft < 60) break;
    const matched = haystackLower
      ? entry.keywords.find((kw) => matchNormalizedKeyword(haystackLower, kw))
      : undefined;
    if (!matched) continue;
    const chars = Math.min(entry.content.length, dynLeft);
    hits.push({
      id: entry.id,
      title: entry.title,
      reason: "keyword",
      matchedKeyword: matched,
      chars,
    });
    injectedIds.add(entry.id);
    directSources.push({
      title: entry.title,
      normalizedLower: `${entry.title}\n${entry.content.slice(0, chars)}`.normalize("NFKC").toLowerCase(),
    });
    dynLeft = Math.max(0, dynLeft - chars);
  }

  // Hop 1: controlled 1-hop recursion scanned only from direct hits
  if (directSources.length > 0 && dynLeft >= 60) {
    for (const entry of keywordEntries) {
      if (injectedIds.has(entry.id) || dynLeft < 60) continue;
      let matched;
      let triggeredByTitle;
      for (const src of directSources) {
        const hitKw = entry.keywords.find((kw) => matchNormalizedKeyword(src.normalizedLower, kw));
        if (hitKw) {
          matched = hitKw;
          triggeredByTitle = src.title;
          break;
        }
      }
      if (!matched) continue;
      const chars = Math.min(entry.content.length, dynLeft);
      hits.push({
        id: entry.id,
        title: entry.title,
        reason: "recursive",
        matchedKeyword: matched,
        triggeredByTitle,
        chars,
      });
      injectedIds.add(entry.id);
      dynLeft = Math.max(0, dynLeft - chars);
    }
  }

  return {
    scanWindow,
    constants,
    droppedConstants,
    constantCharsUsed,
    constantCharBudget,
    hits,
    dynamicCharsUsed: dynamicCharBudget - dynLeft,
    dynamicCharBudget,
  };
}

export const SAMPLE_WORLDBOOK = {
  name: "示例：雾港酒馆世界书（含常见脏词与联动示例）",
  entries: {
    "0": {
      uid: 0,
      comment: "雾港总览（常驻）",
      constant: true,
      key: [],
      content: "雾港是一座终年笼罩海雾的自由港，夜晚九点后码头宵禁。",
      order: 0,
    },
    "1": {
      uid: 1,
      comment: "黑市药铺（含脏分隔符）",
      constant: false,
      key: ["关键词：黑市、暗巷；药水"],
      content: "黑市藏在旧钟楼地下，摊主「老烟斗」专卖月光药剂，只收银锚币。",
      order: 10,
    },
    "2": {
      uid: 2,
      comment: "银锚币汇率（1 层递归联动）",
      constant: false,
      key: ["银锚币", "黑市货币"],
      content: "1 枚银锚币等于 12 枚铜帆，在雾港黑市流通，无法在官方银行兑换。",
      order: 20,
    },
    "3": {
      uid: 3,
      comment: "过泛与问句死词示例",
      constant: false,
      key: ["世界", "你为什么不说话？", "主角小时候在海边捡贝壳的约定"],
      content: "这条设定演示过泛词、问句词和过长句子为何容易失灵或误触。",
      order: 30,
    },
  },
};

function printHumanReport(audit, sim) {
  console.log(`=== XuJing Worldbook Auditor ===`);
  console.log(
    `书名: ${audit.name || "(未命名)"} | 启用词条: ${audit.stats.enabledCount}/${audit.stats.totalEntries} ` +
      `(常驻 ${audit.stats.constantCount} · ${audit.stats.constantChars}/${audit.stats.constantCharBudget} 字 | 关键词 ${audit.stats.keywordCount})`,
  );
  if (audit.issues.length === 0) {
    console.log("体检结果: 0 项问题，关键词非常干净！");
  } else {
    console.log(`\n体检发现 ${audit.issues.length} 项建议：`);
    for (const issue of audit.issues) {
      const tag = issue.severity.toUpperCase();
      const extra = issue.suggested ? ` -> 建议拆为: [${issue.suggested.join(", ")}]` : "";
      console.log(`  [${tag}] 《${issue.title}》${issue.message}${extra}`);
    }
  }
  if (sim) {
    console.log(`\n=== 0ms 试触发模拟（扫描 ${sim.scanWindow.length} 条消息）===`);
    console.log(
      `常驻注入: ${sim.constants.length} 条 (${sim.constantCharsUsed}/${sim.constantCharBudget} 字` +
        `${sim.droppedConstants.length > 0 ? `，超预算跳过 ${sim.droppedConstants.length} 条` : ""}) | ` +
        `动态命中: ${sim.hits.length} 条 (${sim.dynamicCharsUsed}/${sim.dynamicCharBudget} 字)`,
    );
    for (const hit of sim.hits) {
      if (hit.reason === "keyword") {
        console.log(`  [直接命中] 《${hit.title}》 ← 命中词 "${hit.matchedKeyword}" (${hit.chars} 字)`);
      } else {
        console.log(`  [1层联动] 《${hit.title}》 ← 由《${hit.triggeredByTitle}》正文命中 "${hit.matchedKeyword}" (${hit.chars} 字)`);
      }
    }
  }
}

function runCli() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    console.log([
      "XuJing Worldbook (Lorebook) Auditor & 0ms Trigger Simulator (MITNC-1.0)",
      "",
      "Usage:",
      "  node eval/check-worldbook.mjs <worldbook.json> [--query \"台词\"] [--msg \"上文\"] [--json]",
      "  node eval/check-worldbook.mjs --sample --query \"咱们今晚去黑市买药水吗\"",
    ].join("\n"));
    return;
  }

  let filePath = null;
  let useSample = false;
  let asJson = false;
  const messages = [];

  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === "--sample") useSample = true;
    else if (a === "--json") asJson = true;
    else if (a === "--query" || a === "--msg") {
      if (i + 1 >= args.length) {
        throw new Error(`Option ${a} requires a value.`);
      }
      messages.push(args[i + 1]);
      i += 1;
    } else if (!a.startsWith("-") && !filePath) {
      filePath = a;
    } else {
      throw new Error(`Unknown or unexpected argument: ${a}`);
    }
  }

  if (!useSample && !filePath) {
    throw new Error("Missing <worldbook.json> file path (or pass --sample). Run with --help for usage.");
  }

  const raw = useSample
    ? SAMPLE_WORLDBOOK
    : JSON.parse(fs.readFileSync(path.resolve(filePath), "utf8"));
  const book = parseWorldbookJson(raw);
  const audit = auditWorldbook(book);
  const sim = messages.length > 0 ? simulateWorldbookTrigger(book, messages) : null;

  if (asJson) {
    console.log(JSON.stringify({ audit, simulation: sim }, null, 2));
  } else {
    printHumanReport(audit, sim);
  }
}

const isEntrypoint =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  try {
    runCli();
  } catch (err) {
    console.error("[check-worldbook]", err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
