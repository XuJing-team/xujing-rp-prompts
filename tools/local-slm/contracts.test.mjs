import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPresentationExactKeyGrammar,
  normalizeConsolidationIsoTimestamp,
  parsePresentationAdjudication,
  rerankRpMemories,
  splitTextToUnits,
  validateConsolidationDecision,
  segmentRpReply,
  consolidateRpMemories,
} from "./contracts.mjs";
import { handleRpcRequest } from "./mcp-server.mjs";
import { getBrowserOpenCommand, resolveSupportTarget } from "./cli.mjs";

test("buildPresentationExactKeyGrammar generates exact unit sequence GBNF", () => {
  const units = splitTextToUnits("他把伞靠在门边。「今晚雨停了。」我心里松了口气。");
  assert.equal(units.length, 3);
  const gbnf = buildPresentationExactKeyGrammar(units);
  assert.ok(gbnf);
  assert.match(gbnf, /"u0:" kind ",u1:" kind ",u2:" kind/);
  const parsed = parsePresentationAdjudication('{"k":"u0:action,u1:dialogue,u2:action"}', units);
  assert.equal(parsed?.length, 3);
  assert.equal(parsed?.[1].kind, "dialogue");
  assert.equal(parsePresentationAdjudication('{"k":"u0:action,u1:dialogue"}', units), null);
});

test("validateConsolidationDecision blocks old_supersedes_new and unknown refs", () => {
  const members = [
    { ref: "m1", createdAt: "2026-12-20T10:00:00Z", content: "打算周五去海边" },
    { ref: "m2", createdAt: "2026-12-22T10:00:00Z", content: "周五改去山上看雪" },
  ];
  assert.equal(
    validateConsolidationDecision('{"canonical":"m1","supersede":["m2"]}', members).reason,
    "old_supersedes_new",
  );
  assert.equal(
    validateConsolidationDecision('{"canonical":"m9","supersede":["m1"]}', members).reason,
    "canonical_not_in_cluster",
  );
  const ok = validateConsolidationDecision(
    '{"reasoning":"m2更新了周五行程","canonical":"m2","supersede":["m1"],"distinct":[]}',
    members,
  );
  assert.equal(ok.ok, true);
});

test("MCP server lists all 4 tools and executes segment & consolidate against mocked llama-server", async () => {
  const listRes = await handleRpcRequest({ jsonrpc: "2.0", id: 1, method: "tools/list" });
  assert.equal(listRes.result.tools.length, 4);

  const seg = await segmentRpReply({
    text: "他放下杯子。「慢走。」",
    fetchFn: async (_url, init) => {
      const body = JSON.parse(init.body);
      assert.ok(body.grammar.includes('"u0:" kind ",u1:" kind'));
      return new Response(
        JSON.stringify({ choices: [{ message: { content: '{"k":"u0:action,u1:dialogue"}' } }] }),
        { status: 200 },
      );
    },
  });
  assert.equal(seg.segments[0].kind, "action");
  assert.equal(seg.segments[1].kind, "dialogue");

  const cons = await consolidateRpMemories({
    members: [
      { ref: "m1", createdAt: "2026-12-20T00:00:00Z", content: "怕喝太苦的咖啡" },
      { ref: "m2", createdAt: "2026-12-22T00:00:00Z", content: "不爱喝美式，只喝少糖拿铁" },
    ],
    fetchFn: async () => new Response(
      JSON.stringify({
        choices: [{ message: { content: '{"reasoning":"细节补充完整","canonical":"m2","supersede":["m1"]}' } }],
      }),
      { status: 200 },
    ),
  });
  assert.equal(cons.ok, true);
  assert.equal(cons.decision.canonical, "m2");
});

test("normalizeConsolidationIsoTimestamp fixes minor SLM calendar carry-overs and rejects bogus dates", () => {
  assert.equal(
    normalizeConsolidationIsoTimestamp("2026-12-32T12:00:00Z")?.iso,
    "2027-01-01T12:00:00.000Z",
  );
  assert.equal(
    normalizeConsolidationIsoTimestamp("2027-01-02T24:12:06.284Z")?.iso,
    "2027-01-03T00:12:06.284Z",
  );
  assert.equal(normalizeConsolidationIsoTimestamp("2026-12-99T00:00:00Z"), null);
  assert.equal(normalizeConsolidationIsoTimestamp("2026-02-35T00:00:00Z"), null);
  assert.equal(normalizeConsolidationIsoTimestamp("2026-13-35T36:00:00Z"), null);
  assert.equal(normalizeConsolidationIsoTimestamp("2026-12-31T12:00:00+14:59"), null);
  assert.equal(normalizeConsolidationIsoTimestamp("2026-12-31T12:00:00+14:00")?.iso, "2026-12-30T22:00:00.000Z");
  assert.equal(normalizeConsolidationIsoTimestamp("not-a-date"), null);

  const members = [
    { ref: "m1", createdAt: "2026-12-31T10:00:00Z", content: "明晚去吃火锅" },
  ];
  const ok = validateConsolidationDecision(
    '{"reasoning":"有明确时间","distinct":["m1"],"validUntil":{"m1":"2026-12-32T12:00:00Z"}}',
    members,
  );
  assert.equal(ok.ok, true);
  assert.equal(ok.decision.validUntil.m1, "2027-01-01T12:00:00.000Z");

  const badType = validateConsolidationDecision('{"supersede":{}}', members);
  assert.equal(badType.ok, false);
  assert.equal(badType.reason, "invalid_decision_field_type");

  const bad = validateConsolidationDecision(
    '{"reasoning":"坏日期","distinct":["m1"],"validUntil":{"m1":"2026-12-99T00:00:00Z"}}',
    members,
  );
  assert.equal(bad.ok, false);
  assert.equal(bad.reason, "invalid_valid_until_timestamp");
});

test("rerankRpMemories validates inputs, short-circuits empty docs, truncates to 360 chars, and filters dropBelowScore", async () => {
  let called = 0;
  const emptyRes = await rerankRpMemories({
    query: "q",
    documents: [],
    fetchFn: async () => {
      called += 1;
      throw new Error("should not fetch");
    },
  });
  assert.deepEqual(emptyRes, []);
  assert.equal(called, 0);

  await assert.rejects(() => rerankRpMemories({ query: "q", documents: ["a"], topN: Number.NaN }), RangeError);
  await assert.rejects(() => rerankRpMemories({ query: "q", documents: ["a"], maxDocChars: -10 }), RangeError);
  await assert.rejects(() => rerankRpMemories({ query: "q", documents: ["a"], dropBelowScore: Number.NaN }), RangeError);

  const longDoc = "长记忆内容".repeat(120);
  let capturedBody = null;
  const out = await rerankRpMemories({
    query: "喜欢喝什么",
    documents: [longDoc, "无关噪声"],
    dropBelowScore: -5.1,
    fetchFn: async (_url, init) => {
      capturedBody = JSON.parse(init.body);
      return new Response(
        JSON.stringify({
          results: [
            { index: 0, relevance_score: 2.35 },
            { index: 1, relevance_score: -6.4 },
          ],
        }),
        { status: 200 },
      );
    },
  });
  assert.equal(capturedBody.model, "bge-reranker-xj-v3");
  assert.equal(capturedBody.documents[0].length, 360);
  assert.equal(out.length, 1);
  assert.equal(out[0].index, 0);
  assert.equal(out[0].document, longDoc);
});

test("MCP server ignores JSON-RPC notifications without id and responds to ping", async () => {
  assert.equal(await handleRpcRequest({ jsonrpc: "2.0", method: "notifications/cancelled" }), null);
  assert.equal(await handleRpcRequest({ jsonrpc: "2.0", method: "notifications/initialized" }), null);
  assert.deepEqual(await handleRpcRequest({ jsonrpc: "2.0", id: 9, method: "ping" }), {
    jsonrpc: "2.0",
    id: 9,
    result: {},
  });
});

test("CLI support command resolves allowlisted URLs and cross-platform browser openers", () => {
  const def = resolveSupportTarget([]);
  assert.equal(def.target, "hf");
  assert.equal(def.url, "https://huggingface.co/xujing-team/xujing-rp-slm-suite-gguf");
  assert.equal(def.dryRun, false);

  const gh = resolveSupportTarget(["github", "--dry-run"]);
  assert.equal(gh.target, "github");
  assert.equal(gh.dryRun, true);
  assert.equal(gh.url, "https://github.com/XuJing-team/xujing-rp-prompts");

  assert.throws(() => resolveSupportTarget(["https://evil.example"]), /Unknown support target/);

  assert.deepEqual(getBrowserOpenCommand(def.url, "win32"), {
    bin: "rundll32",
    args: ["url.dll,FileProtocolHandler", def.url],
  });
  assert.deepEqual(getBrowserOpenCommand(def.url, "darwin"), { bin: "open", args: [def.url] });
  assert.deepEqual(getBrowserOpenCommand(def.url, "linux"), { bin: "xdg-open", args: [def.url] });
});
