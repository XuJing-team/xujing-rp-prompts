import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPresentationExactKeyGrammar,
  parsePresentationAdjudication,
  splitTextToUnits,
  validateConsolidationDecision,
  segmentRpReply,
  consolidateRpMemories,
} from "./contracts.mjs";
import { handleRpcRequest } from "./mcp-server.mjs";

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
