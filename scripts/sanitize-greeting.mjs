/**
 * Dirty Greeting Sanitizer (Especially Useful for Grok 4.x)
 *
 * Models with strong in-context style imitation (such as Grok 4.x) will faithfully
 * mimic dirty markup found in legacy character-card greetings: `<START>`, screenplay
 * `Speaker:` prefixes, `*asterisk italics*`, or `[stage direction]` brackets.
 *
 * This zero-dependency utility strips dirty formatting while carefully preserving:
 * - normal Chinese narrative colons (e.g. `她笑道：“你好”`, `地点：雨夜老宅`)
 * - valid structured protocol tags (e.g. `[THOUGHT]...[/THOUGHT]`)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SPEAKER_META_OR_VERB_TAIL =
  /(?:说|道|问|笑|喊|答|语|声|音|叹|念|看|听|写|叫|哭|骂|想|地点|时间|场景|背景|提示|备注|说明|状态|规则|开场|人物)$/u;

export function sanitizeGreetingText(raw) {
  if (!raw || typeof raw !== "string") return "";
  return raw
    .replace(/<START>\s*/gi, "")
    .replace(
      /(^|\n)[ \t]*([^\s:：，。！？、；“”"「」『』（）()【】[\]]{1,16})[ \t]*[:：][ \t]*(?=\S)/gu,
      (full, lead, prefix, offset, source) => {
        if (SPEAKER_META_OR_VERB_TAIL.test(prefix)) return full;
        const after = source.slice(offset + full.length);
        // Preserve standard Chinese novel dialogue intro like `某人：“你好”`, unless multi-character `&` / `、`
        if (/^[“"「『]/u.test(after) && !/[&＆、]/u.test(prefix)) return full;
        return lead;
      },
    )
    .replace(
      /\[(?!\/?(?:ACTION|DIALOGUE|NARRATION|THOUGHT|THOUGHTS|INNER|SCENE|SPEECH|BODY|PAUSE|ENV|ENVIRONMENT|SYSTEM|TOOL|STICKER)\b)([^\]]{2,80})\]/gi,
      "$1",
    )
    .replace(/\*/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--sample")) {
    const dirty = "<START>\n林小满：[整理画稿] *抬起头小声说* 老师……这版封面改好了。\n地点：深夜画室\n[THOUGHT]希望这次能过稿[/THOUGHT]";
    console.log("=== Before ===\n" + dirty);
    console.log("\n=== After ===\n" + sanitizeGreetingText(dirty));
  } else if (process.argv[2] && fs.existsSync(process.argv[2])) {
    const input = fs.readFileSync(process.argv[2], "utf8");
    console.log(sanitizeGreetingText(input));
  } else {
    console.log("Usage: node scripts/sanitize-greeting.mjs --sample | <greeting-file.txt>");
  }
}
