import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeGreetingText } from "./sanitize-greeting.mjs";

test("strips <START>, speaker prefixes, asterisks, and non-protocol brackets", () => {
  const dirty = "<START>\n林小满：[整理画稿] *小声开口* 老师，这版封面改好了";
  const cleaned = sanitizeGreetingText(dirty);
  assert.doesNotMatch(cleaned, /<START>|林小满：|\[|\]|\*/);
  assert.match(cleaned, /整理画稿/);
  assert.match(cleaned, /老师，这版封面改好了/);
});

test("strips multi-character screenplay prefix while preserving Chinese narrative colons and protocol tags", () => {
  const input = "沈清然&沈清欢: *站在门边* 欢迎回来\n陆沉转头看着你笑道：“终于来了？”\n地点：雨夜老宅\n[THOUGHT]我不能退[/THOUGHT]";
  const cleaned = sanitizeGreetingText(input);
  assert.doesNotMatch(cleaned, /沈清然&沈清欢:|\*/);
  assert.match(cleaned, /陆沉转头看着你笑道：“终于来了？”/);
  assert.match(cleaned, /地点：雨夜老宅/);
  assert.match(cleaned, /\[THOUGHT\]我不能退\[\/THOUGHT\]/);
});
