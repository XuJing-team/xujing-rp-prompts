/**
 * XuJing Open RP Reply Quality Evaluator (v1.2.0 · Zero External Dependencies)
 *
 * Inspects Chinese roleplay replies for:
 * 1. Common AI template clichés ("AI slop")
 * 2. Passive waiting / ball-tossing endings
 * 3. Recent-turn bigram overlap
 * 4. High-confidence intra-turn dialogue contradictions (e.g. "go to sleep" then "don't sleep")
 * 5. Cross-turn paraphrased loops & multi-turn recurring prop/phrase loops (4-gram tracker)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const AI_SLOP_PATTERNS = [
  { id: "another_hand", label: "另一只手", regex: /另一只手/gu },
  { id: "look_up", label: "抬眼看你/抬眸", regex: /抬(?:眼|眸)看(?:着)?你/gu },
  { id: "voice_low", label: "声音压低/低沉", regex: /(?:声音|嗓音)(?:压得更低|压低|低沉了几分)/gu },
  { id: "heartbeat_touch", label: "摸到/感受心跳", regex: /(?:摸到|感受着?).{0,4}心跳/gu },
  { id: "air_ambiguous", label: "抽象形容词(气氛暧昧/眼神深邃)", regex: /气氛暧昧|眼神深邃|情意绵绵|空气仿佛凝固/gu },
  { id: "yixia_suffix", label: "高频「…一下」", regex: /[蹭按停顿捏碰拉扯眨笑]了一下/gu },
];

export const PASSIVE_TAIL_REGEX = /(?:说给我听|你猜|等你给个音|你选吧|你想怎么选|说吧)[？?。！!…]*\s*[”"」]?\s*$/u;

const CONTRADICTION_REVERSAL_BRIDGE = /不过|算了|罢了|还是|改口|话虽|但你要是|你要是真想|忍不住/u;
const CONTRADICTION_NEGATION_PREFIX = /(?:没|不|别|哪有|并未|才没|才不|绝没)(?:让你|叫你|要你|让|叫|要|说|逼)?$/u;
const CONTRADICTION_QUOTE_PREFIX = /(?:医生|护士|大夫|师父|老师|长辈|别人|他们|他|她)(?:总|刚才|刚才还|之前|一直)?(?:说|嘱咐|叮嘱|交代|警告|叫你|让你)[：:，,、\s]*(?:你|我)?$/u;
const CONTRADICTION_WAKE_TIME_BRIDGE = /到了|到站|醒醒|天亮|天明|下车|落地|喊你|叫你起来/u;

export const INTRA_TURN_CONTRADICTION_PAIRS = [
  {
    id: "quiet_vs_speak",
    first: /(?:先|就)?别说话|闭嘴|少说话|省点力气|别开口|别出声|先别讲/u,
    second: /想说什么都可以|随便说|什么都能说|想说就说|都可以说|想说什么[^。！？\n]{0,6}我都听|你说吧[^。！？\n]{0,6}我都听/u,
  },
  {
    id: "leave_vs_stay",
    first: /快走吧|赶紧走|滚出去|立刻离开|别待在这/u,
    second: /不准走|别走|留下来|哪儿也别去/u,
  },
  {
    id: "sleep_vs_wake",
    first: /快睡吧|赶紧睡|闭眼睡|先睡一会儿/u,
    second: /别睡过去|不准睡|睁开眼/u,
  },
];

/**
 * Positive-only, zero-pink-elephant nudge to inject at Depth 0 (User) when a
 * multi-turn prop/phrase loop is detected — intentionally avoids echoing the
 * repeated words back into non-thinking models like Grok 4.
 */
export const ZERO_PINK_ELEPHANT_ADVANCE_ANCHOR =
  "【本轮推进校准｜内部规则勿复述】前几轮的动作与物件已经落定，这一轮彻底翻篇：直接接住对方此刻的新进展，写出全新场景细节、具体动作与鲜活台词，往前推进新的情节节点。";

const LOOP_STOPWORDS = new Set([
  "你的", "我的", "他的", "她的", "这个", "那个", "什么", "怎么", "不是", "没有",
  "已经", "还是", "但是", "因为", "所以", "如果", "自己", "一下", "一点", "一声",
  "看着", "说道", "开口", "起身", "低头", "抬头", "转身", "伸手", "轻轻", "慢慢",
]);

function normalizeText(text) {
  return String(text || "")
    .replace(/\[\/?[A-Z][A-Z_]*\]/gi, "")
    .replace(/[\s\p{P}\p{S}]+/gu, "")
    .toLocaleLowerCase();
}

function isOnlyStopwordFragment(fragment) {
  if (fragment.length < 4 || fragment.length % 2 !== 0) return false;
  for (let i = 0; i < fragment.length; i += 2) {
    if (!LOOP_STOPWORDS.has(fragment.slice(i, i + 2))) return false;
  }
  return true;
}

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

/**
 * High-confidence intra-turn dialogue contradiction detector.
 * Scans quoted speech (or full text if unquoted) while skipping negated,
 * quoted-third-party, explicit reversal bridges, and time-skip wakeups.
 */
export function detectIntraTurnContradiction(reply) {
  const text = String(reply || "").trim();
  if (!text) return null;
  const quoted = [...text.matchAll(/[“"「『]([^”"」』\n]{2,300})[”"」』]/gu)]
    .map((m) => m[1].trim())
    .filter(Boolean);
  const scanTarget = quoted.length > 0 ? quoted.join("\n") : text;

  for (const pair of INTRA_TURN_CONTRADICTION_PAIRS) {
    const firstGlobal = new RegExp(pair.first.source, "gu");
    let firstMatch;
    while ((firstMatch = firstGlobal.exec(scanTarget)) !== null) {
      const prefix = scanTarget.slice(Math.max(0, firstMatch.index - 14), firstMatch.index);
      if (CONTRADICTION_NEGATION_PREFIX.test(prefix) || CONTRADICTION_QUOTE_PREFIX.test(prefix)) {
        continue;
      }
      const remainder = scanTarget.slice(firstMatch.index + firstMatch[0].length);
      const secondMatch = pair.second.exec(remainder);
      if (!secondMatch || secondMatch.index === undefined) continue;
      const between = remainder.slice(0, secondMatch.index);
      if (between.length <= 28 && CONTRADICTION_REVERSAL_BRIDGE.test(between)) continue;
      if (pair.id === "sleep_vs_wake") {
        const wakeWindow = remainder.slice(
          Math.max(0, secondMatch.index - 16),
          secondMatch.index + secondMatch[0].length + 12,
        );
        if (CONTRADICTION_WAKE_TIME_BRIDGE.test(between) || CONTRADICTION_WAKE_TIME_BRIDGE.test(wakeWindow)) {
          continue;
        }
      }
      return {
        id: pair.id,
        sample: `${firstMatch[0]} … ${secondMatch[0]}`.slice(0, 60),
      };
    }
  }
  return null;
}

function extractDisjointCommonFragments(priorNorm, curNorm, minLen = 7, maxCount = 8) {
  const fragments = [];
  const usedPrior = new Uint8Array(priorNorm.length);
  const usedCur = new Uint8Array(curNorm.length);

  for (let round = 0; round < maxCount; round += 1) {
    let bestLen = 0;
    let bestP = -1;
    let bestC = -1;
    for (let i = 0; i + minLen <= curNorm.length; i += 1) {
      if (usedCur[i]) continue;
      const seed = curNorm.slice(i, i + minLen);
      let from = 0;
      while (from <= priorNorm.length - minLen) {
        const pIdx = priorNorm.indexOf(seed, from);
        if (pIdx < 0) break;
        from = pIdx + 1;
        if (usedPrior[pIdx]) continue;
        let len = minLen;
        while (
          pIdx + len < priorNorm.length
          && i + len < curNorm.length
          && !usedPrior[pIdx + len]
          && !usedCur[i + len]
          && priorNorm[pIdx + len] === curNorm[i + len]
        ) {
          len += 1;
        }
        if (len > bestLen) {
          bestLen = len;
          bestP = pIdx;
          bestC = i;
        }
      }
    }
    if (bestLen < minLen || bestP < 0 || bestC < 0) break;
    for (let k = 0; k < bestLen; k += 1) {
      usedPrior[bestP + k] = 1;
      usedCur[bestC + k] = 1;
    }
    fragments.push(curNorm.slice(bestC, bestC + bestLen));
  }
  return fragments;
}

/**
 * Detects subtle cross-turn paraphrased loops (same actions/phrases reordered)
 * and 3-turn recurring prop/phrase loops (4-gram appearing across >=3 turns).
 */
export function detectCrossTurnLoop(reply, recentReplies = []) {
  const curNorm = normalizeText(reply);
  if (curNorm.length < 12 || !Array.isArray(recentReplies) || recentReplies.length === 0) {
    return { paraphrasedLoop: false, matchedFragments: [], recurringProps: [] };
  }

  let bestFragments = [];
  let paraphrasedLoop = false;
  for (const prev of recentReplies.slice(-4)) {
    const priorNorm = normalizeText(prev);
    if (priorNorm.length < 20 || curNorm.length < 40) continue;
    const fragments = extractDisjointCommonFragments(priorNorm.slice(0, 500), curNorm.slice(0, 500), 7, 8);
    const totalChars = fragments.reduce((s, f) => s + f.length, 0);
    const ratio = totalChars / Math.min(curNorm.length, 500);
    if (
      (fragments.length >= 3 && totalChars >= 28 && ratio >= 0.16)
      || (fragments.length >= 2 && totalChars >= 24 && ratio >= 0.22)
      || (fragments.length >= 4 && totalChars >= 34)
    ) {
      paraphrasedLoop = true;
      if (totalChars > bestFragments.reduce((s, f) => s + f.length, 0)) {
        bestFragments = fragments;
      }
    }
  }

  // Multi-turn prop/phrase loop: 4-gram occurring in >= 3 turns (including current turn)
  const windowSeqs = [...recentReplies.slice(-3).map(normalizeText), curNorm].filter((s) => s.length >= 12);
  const gramTurns = new Map();
  for (let idx = 0; idx < windowSeqs.length; idx += 1) {
    const seq = windowSeqs[idx];
    for (let i = 0; i + 4 <= seq.length; i += 1) {
      const g = seq.slice(i, i + 4);
      if (isOnlyStopwordFragment(g)) continue;
      let set = gramTurns.get(g);
      if (!set) {
        set = new Set();
        gramTurns.set(g, set);
      }
      set.add(idx);
    }
  }
  const curTurnIdx = windowSeqs.length - 1;
  const recurringProps = [];
  let start = -1;
  const flush = (endPos) => {
    if (start < 0) return;
    const frag = curNorm.slice(start, endPos + 3);
    if (frag.length >= 4 && !isOnlyStopwordFragment(frag) && !recurringProps.includes(frag)) {
      recurringProps.push(frag);
    }
    start = -1;
  };
  for (let i = 0; i + 4 <= curNorm.length; i += 1) {
    const g = curNorm.slice(i, i + 4);
    const set = gramTurns.get(g);
    const hit3 = set && set.size >= 3 && set.has(curTurnIdx);
    if (hit3) {
      if (start < 0) start = i;
    } else {
      flush(i);
    }
  }
  flush(curNorm.length - 3);

  return {
    paraphrasedLoop,
    matchedFragments: bestFragments.slice(0, 4),
    recurringProps: recurringProps.slice(0, 5),
  };
}

function charBigrams(text) {
  const cleaned = normalizeText(text);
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
  const contradiction = detectIntraTurnContradiction(reply);
  const loop = detectCrossTurnLoop(reply, recentReplies);
  const ellipsisCount = (reply.match(/……|\.{3}/gu) || []).length;
  const questionCount = (reply.match(/[？?]/gu) || []).length;

  const warnings = [];
  if (slop.total > 0) warnings.push(`命中 ${slop.total} 处常见 AI 模板表达`);
  if (passiveTail) warnings.push("结尾停在被动抛球/空转问句上");
  if (overlap >= 0.42) warnings.push(`与近轮历史 bigram 重合度偏高 (${overlap})`);
  if (contradiction) warnings.push(`同轮对白指令自相矛盾 (${contradiction.sample})`);
  if (loop.paraphrasedLoop) warnings.push(`检测到跨轮换词复演 (${loop.matchedFragments.join(" / ")})`);
  if (loop.recurringProps.length > 0) warnings.push(`检测到跨 3 轮道具/短语循环 (${loop.recurringProps.join("、")})`);
  if (ellipsisCount > 3) warnings.push(`省略号过多 (${ellipsisCount} > 3)`);
  if (questionCount > 2) warnings.push(`问句过多 (${questionCount} > 2)`);

  return {
    chars: reply.trim().length,
    slopTotal: slop.total,
    slopHits: slop.hits,
    passiveTail,
    historyOverlap: overlap,
    contradiction,
    paraphrasedLoop: loop.paraphrasedLoop,
    recurringProps: loop.recurringProps,
    ellipsisCount,
    questionCount,
    passed: warnings.length === 0,
    warnings,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--sample")) {
    const before = "他顿了一下，抬眼看你，声音压低，另一只手摸到你的心跳，空气仿佛凝固了。「你快睡吧，不准睡，你猜？」";
    const after = "瓷杯底磕在木桌上发出一声闷响。他没抬头，指腹把袖口那枚松掉的扣子又按紧了半寸，视线停在你拎着雨伞滴水的右手上。「伞放门口吧，地板刚擦过。晚饭在锅里温着，先去换干衣服。」";
    console.log("=== Before (Template Slop + Contradiction) ===");
    console.log(JSON.stringify(evaluateReply(before), null, 2));
    console.log("=== After (Positive Style Static Preset) ===");
    console.log(JSON.stringify(evaluateReply(after), null, 2));
  } else if (process.argv[2] && fs.existsSync(process.argv[2])) {
    const text = fs.readFileSync(process.argv[2], "utf8");
    console.log(JSON.stringify(evaluateReply(text), null, 2));
  }
}
