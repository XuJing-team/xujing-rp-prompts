/**
 * XuJing Open RP Reply Quality Evaluator (Static Heuristic Edition)
 * Zero external dependencies — inspects Chinese roleplay replies for common AI slop,
 * template action loops, passive waiting tails, and recent-history repetition.
 */
import fs from "node:fs";

export const AI_SLOP_PATTERNS = [
  { id: "another_hand", label: "另一只手", regex: /另一只手/gu },
  { id: "look_up", label: "抬眼看你/抬眸", regex: /抬(?:眼|眸)看(?:着)?你/gu },
  { id: "voice_low", label: "声音压低/低沉", regex: /(?:声音|嗓音)(?:压得更低|压低|低沉了几分)/gu },
  { id: "heartbeat_touch", label: "摸到/感受心跳", regex: /(?:摸到|感受着?).{0,4}心跳/gu },
  { id: "air_ambiguous", label: "抽象形容词(气氛暧昧/眼神深邃)", regex: /气氛暧昧|眼神深邃|情意绵绵|空气仿佛凝固/gu },
  { id: "yixia_suffix", label: "高频「…一下」", regex: /[蹭按停顿捏碰拉扯眨笑]了一下/gu },
];

export const PASSIVE_TAIL_REGEX = /(?:说给我听|你猜|等你给个音|你选吧|你想怎么选|说吧)[？?。！!…]*\s*[”"」]?\s*$/u;

export function countAiSlop(text) {
  const hits = [];
  let total = 0;
  for (const rule of AI_SLOP_PATTERNS) {
    const matches = text.match(rule.regex);
    if (matches && matches.length > 0) {
      hits.push({ id: rule.id, label: rule.label, count: matches.length });
      total += matches.length;
    }
  }
  return { total, hits };
}

export function hasPassiveWaitingTail(text) {
  const trimmed = text.trim();
  if (!trimmed) return false;
  return PASSIVE_TAIL_REGEX.test(trimmed);
}

function charBigrams(text) {
  const cleaned = text.replace(/[\s\p{P}\p{S}]/gu, "");
  const grams = new Set();
  for (let i = 0; i < cleaned.length - 1; i += 1) {
    grams.add(cleaned.slice(i, i + 2));
  }
  return grams;
}

export function historyOverlapRatio(reply, recentReplies = []) {
  const current = charBigrams(reply);
  if (current.size === 0 || recentReplies.length === 0) return 0;
  let maxRatio = 0;
  for (const prev of recentReplies) {
    const prevSet = charBigrams(prev);
    if (prevSet.size === 0) continue;
    let shared = 0;
    for (const gram of current) {
      if (prevSet.has(gram)) shared += 1;
    }
    const ratio = shared / current.size;
    if (ratio > maxRatio) maxRatio = ratio;
  }
  return Number(maxRatio.toFixed(3));
}

export function evaluateReply(reply, recentReplies = []) {
  const slop = countAiSlop(reply);
  const passiveTail = hasPassiveWaitingTail(reply);
  const overlap = historyOverlapRatio(reply, recentReplies);
  const ellipsisCount = (reply.match(/……|\.{3}/gu) || []).length;
  const questionCount = (reply.match(/[？?]/gu) || []).length;

  const warnings = [];
  if (slop.total > 0) warnings.push(`命中 ${slop.total} 处常见 AI 模板表达`);
  if (passiveTail) warnings.push("结尾停在被动抛球/空转问句上");
  if (overlap >= 0.42) warnings.push(`与近轮历史 bigram 重合度偏高 (${overlap})`);
  if (ellipsisCount > 3) warnings.push(`省略号过多 (${ellipsisCount} > 3)`);
  if (questionCount > 2) warnings.push(`问句过多 (${questionCount} > 2)`);

  return {
    chars: reply.trim().length,
    slopTotal: slop.total,
    slopHits: slop.hits,
    passiveTail,
    historyOverlap: overlap,
    ellipsisCount,
    questionCount,
    passed: warnings.length === 0,
    warnings,
  };
}

if (process.argv.includes("--sample")) {
  const before = "他顿了一下，抬眼看你，声音压低，另一只手摸到你的心跳，空气仿佛凝固了。「你猜？」";
  const after = "瓷杯底磕在木桌上发出一声闷响。他没抬头，指腹把袖口那枚松掉的扣子又按紧了半寸，视线停在你拎着雨伞滴水的右手上。「伞放门口吧，地板刚擦过。晚饭在锅里温着，先去换干衣服。」";
  console.log("=== Before (Template Slop) ===");
  console.log(JSON.stringify(evaluateReply(before), null, 2));
  console.log("=== After (Positive Style Static Preset) ===");
  console.log(JSON.stringify(evaluateReply(after), null, 2));
} else if (process.argv[2] && fs.existsSync(process.argv[2])) {
  const text = fs.readFileSync(process.argv[2], "utf8");
  console.log(JSON.stringify(evaluateReply(text), null, 2));
}
