/**
 * XuJing Local RP SLM Toolkit — Prompt Contracts, Exact-Key GBNF, Validators & HTTP Clients
 * License: MIT + NO CLAUDE (MITNC-1.0)
 * Zero external dependencies (Node.js 20+).
 */

export const PRESENTATION_KINDS = new Set(["action", "dialogue", "thought", "narration"]);

export const PRESENTATION_SYSTEM_PROMPT = `你是中文角色对话的语义分段裁决器。服务端已经把一条回复无损切成带稳定 unitId 的原子单元。

你只能判断每个单元的 kind，不得返回、复述、改写、合并或新增正文。必须结合相邻单元理解语义，符号本身不是类别：
- action：当前角色可观察的动作、神态、姿态、发声方式或舞台说明，不含真正说出口的原话；
- dialogue：当前角色真正发出声音、对话对象能听见的原话；
- thought：当前角色没有说出口的、可直接视为脑内原话的思想；
- narration：环境、时间、场景转换、全知叙述、第三方叙述或第三方发言。

特别注意：
- “在我心里漾开涟漪”“心跳加快”“我有些犹豫”是叙事性的感受、状态或动作描写，属于 action，不是 thought；只有类似“我不能让他知道”“也许该离开了”这种没有说出口的脑内原话才是 thought。
- “我的声音平静而认真”“沉默片刻，我放下杯子”是发声方式或舞台说明，属于 action；它后面真正问出或说出的话才是 dialogue。
- 当前角色连续说出的无引号句子仍是 dialogue，不能因为它们原先被包在 ACTION 标签里就沿用 sourceKind。
- 手机、朋友圈、短信、剧本、书页、文档里的引号文字不是口头对白；《》是书名号。
- 必须跨相邻单元延续语法和发声状态。若前一单元明确写当前角色“开口、声线压低、声音放轻”，后续连续说出的句子都属于 dialogue，直到出现“说完”或新的动作。
- narration 仅用于纯环境/时间/场景转换、全知叙述、第三方动作或第三方发言；只要单元以当前角色的动作、身体状态或感受为中心，就优先 action。
- 以 currentCharacterName 或指定代词开头、描写其本人动作的单元，属于当前角色的 action，不是 narration。

只输出一个 JSON 对象，形如 {"k":"u0:action,u1:dialogue,u2:action"}。
k 的值按输入 units 顺序逐个写「unitId:kind」，unitId 必须与输入里的 unitId（u0、u1、u2…）逐字一致，用英文逗号分隔，不要空格、不要换行。
可用值只有四个：action、dialogue、thought、narration。
k 里必须覆盖输入里的全部 unitId，顺序一致，不要跳过或重复。
不要输出 labels、解释或任何其他键。`;

export const CONSOLIDATION_SYSTEM_PROMPT = [
  "你是角色记忆整理员。下面是同一段关系中、系统认为可能在说同一件事的几条记忆（按时间先后）。",
  "请判断哪些是重复、哪些被后来的说法改掉了、哪些其实是不同的事。",
  "",
  "规则：",
  "1. 只能使用给定的 ref（m1、m2…），不得编造。",
  "2. 后来的明确改口或取消，覆盖之前的计划；不能用旧的覆盖新的。",
  "3. 意思相同只是措辞不同的，保留最新且信息完整的表述作为 canonical（不能用早于目标的旧记录覆盖新记录），其余列入 supersede。",
  "4. 取代的前提是不丢信息：只有 canonical 已经写出了被取代那条里的每一个具体细节（病症名称、数字、时间、地点、具体做法、具体喜好等），或者明确说那个细节已经改变了，才能把它列入 supersede。",
  "   新的说法更笼统、更概括，或者少了旧记录里的任何一个具体细节，旧记录一律列入 distinct，两条都保留。",
  "5. 主体不同、对象不同、或只是名词相同但事情不同的，列入 distinct，不要合并。",
  "6. 偏好、禁忌与事件不是同一件事，列入 distinct。",
  "7. 只有原文明确写了时间（如“明天晚上”“下周三”），才可为计划类给出 validUntil：按该条 createdAt 推算该时间点再加 12 小时；否则不要给。",
  "8. 拿不准就不要动：放进 distinct。",
  "9. 先写 reasoning（不超过 120 字），再给结论。只输出 JSON，不要 markdown。",
  "",
  '输出：{"reasoning":"...","canonical":"m?","supersede":["m?"],"cancel":[{"target":"m?","evidence":"m?"}],"distinct":["m?"],"validUntil":{"m?":"ISO-8601"}}',
].join("\n");

/**
 * Generates an Exact-Key GBNF grammar for llama-server so the 2B presentation
 * LoRA mathematically guarantees 100% valid JSON, exact unit order, zero
 * skipped units, and zero early stopping.
 */
export function buildPresentationExactKeyGrammar(units) {
  if (!Array.isArray(units) || units.length === 0) return null;
  for (const unit of units) {
    if (!unit || typeof unit.id !== "string" || !/^u\d+$/u.test(unit.id)) return null;
  }
  const seq = units
    .map((unit, idx) => (idx === 0 ? `"${unit.id}:" kind` : `",${unit.id}:" kind`))
    .join(" ");
  return `root ::= "{\\"k\\":\\"" ${seq} "\\"}"\nkind ::= "action" | "dialogue" | "thought" | "narration"\n`;
}

/**
 * Splits raw Chinese roleplay text into atomic units (`u0`, `u1`, ...) while
 * preserving quote boundaries so each sentence/dialogue segment can be labeled.
 */
export function splitTextToUnits(rawText) {
  const text = String(rawText || "").trim();
  if (!text) return [];
  const pieces = [];
  const regex = /([“「『][^”」』\n]+[”」』]|[^。！？!?\n“「『”」』]+[。！？!?]*)/gu;
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const matches = trimmed.match(regex) || [trimmed];
    for (const part of matches) {
      const clean = part.trim();
      if (clean) pieces.push(clean);
    }
  }
  return pieces.map((content, idx) => ({
    id: `u${idx}`,
    sourceKind: /^[“「『]/u.test(content) ? "dialogue" : "action",
    content,
  }));
}

export function parsePresentationAdjudication(raw, units) {
  if (!Array.isArray(units) || units.length === 0) return null;
  let kStr = null;
  if (typeof raw === "string") {
    const clean = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    if (clean.startsWith("{")) {
      try {
        const obj = JSON.parse(clean);
        if (typeof obj?.k === "string") kStr = obj.k;
      } catch {
        return null;
      }
    } else {
      kStr = clean;
    }
  } else if (raw && typeof raw === "object" && typeof raw.k === "string") {
    kStr = raw.k;
  }
  if (!kStr) return null;
  const parts = kStr.split(",").map((s) => s.trim()).filter(Boolean);
  if (parts.length !== units.length) return null;
  const out = [];
  for (let i = 0; i < units.length; i += 1) {
    const [unitId, kind] = parts[i].split(":");
    if (unitId !== units[i].id || !PRESENTATION_KINDS.has(kind)) return null;
    out.push({ unitId, kind, content: units[i].content });
  }
  return out;
}

const CONSOLIDATION_ISO_OVERFLOW_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,6}))?)?(Z|([+-])(\d{2}):(\d{2}))$/;

/**
 * Deterministically normalizes minor calendar carry-overs produced by small
 * SLMs in `validUntil` (e.g. `2026-12-32T12:00:00Z` -> `2027-01-01T12:00:00.000Z`,
 * `2027-01-02T24:12:06Z` -> `2027-01-03T00:12:06.000Z`), while rejecting bogus
 * non-ISO strings or out-of-range dates.
 */
export function normalizeConsolidationIsoTimestamp(rawIso) {
  if (typeof rawIso !== "string") return null;
  const trimmed = rawIso.trim();
  const match = CONSOLIDATION_ISO_OVERFLOW_RE.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] ? Number(match[6]) : 0;
  const msFrac = match[7] ? Number(match[7].slice(0, 3).padEnd(3, "0")) : 0;
  const tzToken = match[8];

  if (year < 2000 || year > 2100) return null;
  if (month < 1 || month > 13) return null;
  if (minute < 0 || minute > 59) return null;
  if (second < 0 || second > 59) return null;

  if (month === 13) {
    // Allow minor year-end month carry-over only (e.g. 2026-13-01..03)
    if (day < 1 || day > 3 || hour < 0 || hour > 23) return null;
  } else {
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    if (day < 1 || day > daysInMonth + 3) return null;
    // Allow +12h day carry-over only on normal in-month days, not stacked onto day overflow
    const maxHour = day > daysInMonth ? 23 : 36;
    if (hour < 0 || hour > maxHour) return null;
  }

  let offsetMs = 0;
  if (tzToken !== "Z") {
    const tzSign = match[9] === "-" ? -1 : 1;
    const tzHour = Number(match[10]);
    const tzMin = Number(match[11]);
    if (tzMin < 0 || tzMin > 59) return null;
    const totalOffsetMin = tzSign * (tzHour * 60 + tzMin);
    if (totalOffsetMin < -12 * 60 || totalOffsetMin > 14 * 60) return null;
    offsetMs = totalOffsetMin * 60_000;
  }

  const ms = Date.UTC(year, month - 1, day, hour, minute, second, msFrac) - offsetMs;
  if (!Number.isFinite(ms)) return null;
  return { iso: new Date(ms).toISOString(), ms };
}

export function validateConsolidationDecision(raw, members) {
  const text = typeof raw === "string" ? raw.trim() : JSON.stringify(raw ?? "");
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return { ok: false, reason: "invalid_json", decision: null };

  let decision;
  try {
    decision = JSON.parse(text.slice(start, end + 1));
    if (!decision || typeof decision !== "object" || Array.isArray(decision)) {
      return { ok: false, reason: "invalid_json", decision: null };
    }
  } catch {
    return { ok: false, reason: "invalid_json", decision: null };
  }

  const byRef = new Map();
  for (const m of members || []) {
    byRef.set(m.ref, { ...m, ts: Date.parse(m.createdAt) || 0 });
  }
  const hasRef = (r) => typeof r === "string" && byRef.has(r);

  if (decision.canonical != null && !hasRef(decision.canonical)) {
    return { ok: false, reason: "canonical_not_in_cluster", decision };
  }
  if (decision.supersede != null && !Array.isArray(decision.supersede)) {
    return { ok: false, reason: "invalid_decision_field_type", decision };
  }
  if (decision.cancel != null && !Array.isArray(decision.cancel)) {
    return { ok: false, reason: "invalid_decision_field_type", decision };
  }
  if (decision.distinct != null && !Array.isArray(decision.distinct)) {
    return { ok: false, reason: "invalid_decision_field_type", decision };
  }
  const seen = new Set();
  for (const ref of decision.supersede ?? []) {
    if (!hasRef(ref)) return { ok: false, reason: "ref_not_in_cluster", decision };
    if (seen.has(ref)) return { ok: false, reason: "duplicate_action_target", decision };
    seen.add(ref);
    if (!decision.canonical || decision.canonical === ref) {
      return { ok: false, reason: "missing_replacement", decision };
    }
    if (byRef.get(decision.canonical).ts < byRef.get(ref).ts) {
      return { ok: false, reason: "old_supersedes_new", decision };
    }
  }
  for (const item of decision.cancel ?? []) {
    if (!item || !hasRef(item.target) || !hasRef(item.evidence)) {
      return { ok: false, reason: "ref_not_in_cluster", decision };
    }
    if (item.target === item.evidence) {
      return { ok: false, reason: "self_cancel", decision };
    }
    if (byRef.get(item.evidence).ts < byRef.get(item.target).ts) {
      return { ok: false, reason: "cancel_evidence_not_newer", decision };
    }
  }
  if (decision.validUntil != null) {
    if (typeof decision.validUntil !== "object" || Array.isArray(decision.validUntil)) {
      return { ok: false, reason: "invalid_valid_until_map", decision };
    }
    const normalizedValidUntil = {};
    for (const [ref, rawIso] of Object.entries(decision.validUntil)) {
      if (!hasRef(ref)) return { ok: false, reason: "valid_until_ref_not_in_cluster", decision };
      const norm = normalizeConsolidationIsoTimestamp(rawIso);
      if (!norm) return { ok: false, reason: "invalid_valid_until_timestamp", decision };
      normalizedValidUntil[ref] = norm.iso;
    }
    decision.validUntil = normalizedValidUntil;
  }
  return { ok: true, reason: null, decision };
}

function authHeaders(apiKey) {
  return {
    "Content-Type": "application/json",
    ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
  };
}

export async function embedRpText({
  texts,
  apiUrl = process.env.XJ_EMBED_URL || "http://127.0.0.1:8090/v1/embeddings",
  apiKey = process.env.XJ_EMBED_API_KEY || "",
  model = "bge-m3-xj-v1",
  fetchFn = fetch,
}) {
  const input = Array.isArray(texts) ? texts : [String(texts || "")];
  const res = await fetchFn(apiUrl, {
    method: "POST",
    headers: authHeaders(apiKey),
    body: JSON.stringify({ model, input }),
  });
  if (!res.ok) throw new Error(`Embed server HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  return (json.data || []).map((row) => row.embedding);
}

export const DEFAULT_RERANK_MAX_DOC_CHARS = 360;
export const RECOMMENDED_RERANK_V3_DROP_BELOW_SCORE = -5.1;

function truncateDocForCrossEncoder(doc, maxDocChars) {
  const text = String(doc ?? "");
  if (!maxDocChars || maxDocChars <= 0 || text.length <= maxDocChars) return text;
  return text.slice(0, maxDocChars);
}

export async function rerankRpMemories({
  query,
  documents,
  topN = 8,
  maxDocChars = DEFAULT_RERANK_MAX_DOC_CHARS,
  dropBelowScore = undefined,
  apiUrl = process.env.XJ_RERANK_URL || "http://127.0.0.1:8092/v1/rerank",
  apiKey = process.env.XJ_RERANK_API_KEY || "",
  model = "bge-reranker-xj-v3",
  fetchFn = fetch,
}) {
  if (!Array.isArray(documents)) {
    throw new TypeError("documents must be an array of strings.");
  }
  if (typeof topN !== "number" || !Number.isFinite(topN)) {
    throw new RangeError("topN must be a finite number.");
  }
  if (typeof maxDocChars !== "number" || !Number.isFinite(maxDocChars) || maxDocChars < 0) {
    throw new RangeError("maxDocChars must be 0 (disable) or a positive finite number.");
  }
  if (dropBelowScore !== undefined && (typeof dropBelowScore !== "number" || !Number.isFinite(dropBelowScore))) {
    throw new RangeError("dropBelowScore must be a finite number when provided.");
  }
  const normalizedTopN = Math.floor(topN);
  if (documents.length === 0 || normalizedTopN <= 0) {
    return [];
  }
  const trimmedDocs = documents.map((d) => truncateDocForCrossEncoder(d, Math.floor(maxDocChars)));
  const res = await fetchFn(apiUrl, {
    method: "POST",
    headers: authHeaders(apiKey),
    body: JSON.stringify({ model, query, documents: trimmedDocs, top_n: Math.min(normalizedTopN, trimmedDocs.length) }),
  });
  if (!res.ok) throw new Error(`Rerank server HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  const mapped = (json.results || []).map((r) => ({
    index: r.index,
    score: r.relevance_score,
    document: documents[r.index],
  }));
  if (dropBelowScore !== undefined) {
    return mapped.filter((item) => typeof item.score === "number" && item.score >= dropBelowScore);
  }
  return mapped;
}

export async function segmentRpReply({
  text,
  units: explicitUnits,
  currentCharacterName,
  pov = "first_person",
  apiUrl = process.env.XJ_SLM_URL || "http://127.0.0.1:8093/v1/chat/completions",
  apiKey = process.env.XJ_SLM_API_KEY || "",
  model = "qwen35-2b-xj",
  loraId = 0,
  fetchFn = fetch,
}) {
  const units = explicitUnits && explicitUnits.length > 0 ? explicitUnits : splitTextToUnits(text);
  const grammar = buildPresentationExactKeyGrammar(units);
  if (!grammar) throw new Error("No valid presentation units to segment.");

  const payload = {
    reasons: ["open_toolkit"],
    ...(currentCharacterName ? { currentCharacterName } : {}),
    pov,
    units: units.map((u) => ({ unitId: u.id, sourceKind: u.sourceKind, content: u.content })),
  };

  const res = await fetchFn(apiUrl, {
    method: "POST",
    headers: authHeaders(apiKey),
    body: JSON.stringify({
      model,
      temperature: 0,
      max_tokens: Math.max(64, units.length * 10),
      cache_prompt: true,
      lora: [{ id: loraId, scale: 1.0 }],
      grammar,
      messages: [
        { role: "system", content: PRESENTATION_SYSTEM_PROMPT },
        { role: "user", content: JSON.stringify(payload) },
      ],
    }),
  });
  if (!res.ok) throw new Error(`SLM presentation HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  const content = json.choices?.[0]?.message?.content ?? "";
  const labels = parsePresentationAdjudication(content, units);
  if (!labels) throw new Error(`Invalid presentation adjudication output: ${content.slice(0, 160)}`);
  return { raw: content, segments: labels };
}

export async function consolidateRpMemories({
  members,
  apiUrl = process.env.XJ_SLM_URL || "http://127.0.0.1:8093/v1/chat/completions",
  apiKey = process.env.XJ_SLM_API_KEY || "",
  model = "qwen35-2b-xj",
  loraId = 1,
  fetchFn = fetch,
}) {
  const userPrompt = [
    "【记忆列表】",
    ...members.map(
      (m) => `${m.ref} | ${m.createdAt} | ${m.nodeType ?? "-"} | ${m.status ?? "ACTIVE"} | 主体=${m.subjectRef ?? "-"} | ${m.content}`,
    ),
  ].join("\n");

  const res = await fetchFn(apiUrl, {
    method: "POST",
    headers: authHeaders(apiKey),
    body: JSON.stringify({
      model,
      temperature: 0,
      max_tokens: 320,
      cache_prompt: true,
      lora: [{ id: loraId, scale: 1.0 }],
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: CONSOLIDATION_SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ],
    }),
  });
  if (!res.ok) throw new Error(`SLM consolidation HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  const content = json.choices?.[0]?.message?.content ?? "";
  const validation = validateConsolidationDecision(content, members);
  return { raw: content, ...validation };
}
