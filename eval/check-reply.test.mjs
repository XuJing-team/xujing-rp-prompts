import test from "node:test";
import assert from "node:assert/strict";
import { evaluateReply } from "./check-reply.mjs";

test("detects common Chinese RP AI slop and passive waiting tail", () => {
  const sample = "他顿了一下，抬眼看你，声音压低，另一只手摸到心跳，气氛暧昧。「说给我听？」";
  const result = evaluateReply(sample);
  assert.equal(result.passed, false);
  assert.ok(result.slopTotal >= 5);
  assert.equal(result.passiveTail, true);
});

test("passes concrete action + grounded dialogue without slop", () => {
  const sample = "雨水顺着伞骨往下淌，在玄关瓷砖上积出一小圈水痕。他把毛巾抛到你肩头，转身去灶台关了小火。「汤刚滚，趁热喝两口，别穿着湿外套站门口吹风。」";
  const result = evaluateReply(sample);
  assert.equal(result.passed, true);
  assert.equal(result.slopTotal, 0);
  assert.equal(result.passiveTail, false);
});

test("flags high repetition against recent turns", () => {
  const prev = "他把热茶推到你面前，指节轻轻敲了敲桌面，眉头微皱着说别熬夜了早点睡。";
  const curr = "他又把热茶推到你面前，指节轻轻敲了敲桌面，眉头微皱着说别熬夜了早点睡。";
  const result = evaluateReply(curr, [prev]);
  assert.equal(result.passed, false);
  assert.ok(result.historyOverlap >= 0.7);
});
