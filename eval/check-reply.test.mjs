import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluateReply,
  detectIntraTurnContradiction,
  detectCrossTurnLoop,
  ZERO_PINK_ELEPHANT_ADVANCE_ANCHOR,
} from "./check-reply.mjs";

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
  assert.equal(result.contradiction, null);
});

test("flags high repetition against recent turns", () => {
  const prev = "他把热茶推到你面前，指节轻轻敲了敲桌面，眉头微皱着说别熬夜了早点睡。";
  const curr = "他又把热茶推到你面前，指节轻轻敲了敲桌面，眉头微皱着说别熬夜了早点睡。";
  const result = evaluateReply(curr, [prev]);
  assert.equal(result.passed, false);
  assert.ok(result.historyOverlap >= 0.7);
});

test("detects high-confidence intra-turn dialogue contradictions while ignoring reversal bridges", () => {
  const bad = "他拉过被子盖到你肩头。「先别说话了，省点力气。想说什么都可以，我都听着。」";
  const hit = detectIntraTurnContradiction(bad);
  assert.ok(hit);
  assert.equal(hit.id, "quiet_vs_speak");

  const validReversal = "他皱着眉叹了口气。「先别说话了……算了，你要是真想说就说吧。」";
  assert.equal(detectIntraTurnContradiction(validReversal), null);

  const validTimeSkip = "「先睡一会儿吧。」两小时后车到了站，他轻拍你的肩，「醒醒，到站了，睁开眼下车。」";
  assert.equal(detectIntraTurnContradiction(validTimeSkip), null);
});

test("detects 3-turn recurring prop loop and paraphrased cross-turn loop", () => {
  const t1 = "他低头看着银色打火机轻轻摩挲，窗外路灯刚好熄灭。";
  const t2 = "他转身又把银色打火机和怀表摆上桌面，顺手倒了杯冷水。";
  const t3 = "门口风一吹，他攥着银色打火机停下脚步，抬头看了看门牌。";
  const loop = detectCrossTurnLoop(t3, [t1, t2]);
  assert.ok(loop.recurringProps.some((p) => p.includes("银色打火机")));

  const evalRes = evaluateReply(t3, [t1, t2]);
  assert.equal(evalRes.passed, false);
  assert.ok(evalRes.warnings.some((w) => w.includes("道具/短语循环")));
  assert.doesNotMatch(ZERO_PINK_ELEPHANT_ADVANCE_ANCHOR, /打火机|领带/);
});
