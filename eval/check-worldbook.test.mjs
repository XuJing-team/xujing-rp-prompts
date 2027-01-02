import test from "node:test";
import assert from "node:assert/strict";
import {
  SAMPLE_WORLDBOOK,
  auditWorldbook,
  lintWorldbookKeyword,
  matchWorldbookKeyword,
  normalizeWorldbookKeywords,
  parseWorldbookJson,
  simulateWorldbookTrigger,
} from "./check-worldbook.mjs";

test("normalizeWorldbookKeywords strips dirty prefixes, splits Chinese separators, and deduplicates NFKC", () => {
  const keys = normalizeWorldbookKeywords([
    "关键词：黑市、暗巷；药水/ＡＢＣ|abc",
    "触发词: 银锚币，黑市",
  ]);
  assert.deepEqual(keys, ["黑市", "暗巷", "药水", "ＡＢＣ", "银锚币"]);
});

test("lintWorldbookKeyword catches question, generic stopword, single-char, and overly long CJK keys", () => {
  assert.equal(lintWorldbookKeyword("你为什么不说话？")?.code, "question");
  assert.equal(lintWorldbookKeyword("世界")?.code, "generic");
  assert.equal(lintWorldbookKeyword("猫")?.code, "generic");
  assert.equal(lintWorldbookKeyword("主角小时候在海边捡贝壳")?.code, "too_long");
  assert.equal(lintWorldbookKeyword("银锚币"), null);
});

test("matchWorldbookKeyword handles NFKC fullwidth normalization and ASCII word boundaries", () => {
  assert.equal(matchWorldbookKeyword("欢迎来到ＡＢＣ学院", "abc"), true);
  assert.equal(matchWorldbookKeyword("welcome to abcd hall", "abc"), false);
  assert.equal(matchWorldbookKeyword("she is a hero", "he"), false);
  assert.equal(matchWorldbookKeyword("今晚去黑市买药", "黑市"), true);
});

test("auditWorldbook and simulateWorldbookTrigger detect dirty keys and run controlled 1-hop recursion", () => {
  const book = parseWorldbookJson(SAMPLE_WORLDBOOK);
  const audit = auditWorldbook(book);

  const codes = new Set(audit.issues.map((i) => i.code));
  assert.ok(codes.has("dirty_prefix"));
  assert.ok(codes.has("generic"));
  assert.ok(codes.has("question"));
  assert.ok(codes.has("too_long"));

  const sim = simulateWorldbookTrigger(book, ["咱们今晚去黑市买药水吗"]);
  assert.equal(sim.constants.length, 1);
  assert.equal(sim.hits.length, 2);
  assert.equal(sim.hits[0].title, "黑市药铺（含脏分隔符）");
  assert.equal(sim.hits[0].reason, "keyword");
  assert.equal(sim.hits[1].title, "银锚币汇率（1 层递归联动）");
  assert.equal(sim.hits[1].reason, "recursive");
  assert.equal(sim.hits[1].triggeredByTitle, "黑市药铺（含脏分隔符）");
});

test("parseWorldbookJson & auditWorldbook guard invalid entries, explicit KEYWORD empty keys, and prefixed duplicates", () => {
  assert.throws(() => parseWorldbookJson([null, 123, "bad", []]), /No valid entry objects/);

  const book = parseWorldbookJson([
    { uid: 1, constant: false, key: [], content: "显式关键词但未填词" },
    { uid: 2, constant: false, key: ["   "], content: "仅空白触发词" },
    { uid: 3, constant: false, key: ["黑市、关键词：黑市"], content: "含前缀的重复词" },
    { uid: 4, constant: true, key: [], content: "常".repeat(3500) },
  ]);
  assert.equal(book.entries[0].triggerMode, "KEYWORD");
  assert.equal(book.entries[1].triggerMode, "KEYWORD");

  const audit = auditWorldbook(book);
  const byEntry = (id) => audit.issues.filter((i) => i.entryId === id).map((i) => i.code);
  assert.deepEqual(byEntry("1"), ["empty_keywords"]);
  assert.deepEqual(byEntry("2"), ["empty_keywords"]);
  assert.ok(byEntry("3").includes("dirty_separator"));
  assert.ok(byEntry("3").includes("duplicate_keyword"));

  const simZero = simulateWorldbookTrigger(book, ["去黑市"], { scanRecentMessages: 0 });
  assert.equal(simZero.scanWindow.length, 0);
  assert.equal(simZero.hits.length, 0);
  assert.equal(simZero.constants.length, 0);
  assert.equal(simZero.droppedConstants.length, 1);
  assert.equal(simZero.constantCharsUsed, 0);
});
