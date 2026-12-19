/**
 * Anti-slop & human-voice quality gate for overseas social copy.
 *
 * Synthesizes:
 * 1. XuJing's production Gemini anti-slop contract (`src/server/services/mind-tide-core-prompt.ts`):
 *    - Do not repeat previously used openers/slogans across consecutive turns
 *    - End cleanly on the concrete thought/action without tacking on formulaic summaries
 *    - Never reuse rigid openings, body cliches, or repetitive endings
 * 2. Community `blader/humanizer` (Wikipedia "Signs of AI writing"):
 *    - Ban significance-inflation buzzwords, rule-of-three staccato, em-dash overuse,
 *      and synthetic engagement-bait openers.
 * 3. Platform & payment-compliance guardrails:
 *    - Zero external URLs in X/Threads main body (2026 reach-penalty protection)
 *    - Strict PG-13 / SFW guard (protect Whop merchant standing)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const QUEUE_PATH = path.join(ROOT_DIR, "content", "drip-queue.json");

const AI_SLOP_PATTERNS = [
  { name: "cliche-opener", re: /\b(unpopular opinion|genuine question|nothing beats|in today's|imagine a world|here's the thing)\b/i },
  { name: "ai-buzzword", re: /\b(game[- ]changer|seamless|elevate|delve|tapestry|unleash|revolutionize|supercharge|reimagine|complimentary|testament to|dive into|unlock your)\b/i },
  { name: "rule-of-three-no", re: /\b(no|zero)\s+[^.,;\n]{2,26}[.,]\s+(no|zero)\s+[^.,;\n]{2,26}[.,]\s+(no|zero)\s+/i },
  { name: "em-dash", re: /—/ },
  { name: "whop-pg13-risk", re: /\b(nsfw|18\+|uncensored|blind box|loot box|erotic|explicit)\b/i },
];

export function auditSocialQueue(queue) {
  const errors = [];
  const posts = queue.posts || [];
  const bioCounts = { twitter: 0, threads: 0, instagram: 0 };
  const prevOpeners = { twitter: new Set(), threads: new Set(), instagram: new Set() };

  for (const post of posts) {
    for (const ch of ["twitter", "threads", "instagram"]) {
      const text = String(post[ch] || "").trim();
      if (!text) {
        errors.push(`Day ${post.day} [${ch}]: empty copy`);
        continue;
      }

      if (ch === "twitter" && text.length > 280) {
        errors.push(`Day ${post.day} [twitter]: exceeds 280 chars (${text.length})`);
      }
      if (ch === "threads" && text.length > 500) {
        errors.push(`Day ${post.day} [threads]: exceeds 500 chars (${text.length})`);
      }
      if ((ch === "twitter" || ch === "threads") && /https?:\/\//i.test(text)) {
        errors.push(`Day ${post.day} [${ch}]: main post contains external URL (triggers reach suppression)`);
      }

      for (const rule of AI_SLOP_PATTERNS) {
        const m = text.match(rule.re);
        if (m) {
          errors.push(`Day ${post.day} [${ch}]: hit ${rule.name} ("${m[0]}")`);
        }
      }

      if (/link in bio/i.test(text)) bioCounts[ch]++;

      // Anti-repeat opener check (first 3 normalized words)
      const first3 = text.toLowerCase().replace(/[^a-z0-9\s]/g, "").split(/\s+/).slice(0, 3).join(" ");
      if (first3 && prevOpeners[ch].has(first3)) {
        errors.push(`Day ${post.day} [${ch}]: repeated opener "${first3}"`);
      }
      if (first3) prevOpeners[ch].add(first3);
    }
  }

  // Enforce Mind-Tide anti-repeat ending discipline: don't slap "link in bio" on > 50% of Threads/IG posts
  const maxBioMentions = Math.ceil(posts.length * 0.5);
  for (const ch of ["threads", "instagram"]) {
    if (bioCounts[ch] > maxBioMentions) {
      errors.push(`[${ch}]: repetitive CTA ("link in bio" used in ${bioCounts[ch]}/${posts.length} posts; max ${maxBioMentions})`);
    }
  }

  return errors;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const queue = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const errors = auditSocialQueue(queue);
  if (errors.length > 0) {
    console.error(`[check-social-copy] FAILED (${errors.length} issue(s)):`);
    for (const e of errors) console.error("  -", e);
    process.exit(1);
  }
  console.log(`[check-social-copy] PASS: ${queue.posts.length} days x 3 platforms passed XuJing Gemini anti-slop + humanizer gate.`);
}
