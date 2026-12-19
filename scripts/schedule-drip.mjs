/**
 * Schedule or draft platform-native daily drip posts from `content/drip-queue.json`
 * to connected Buffer channels (X/Twitter, Instagram Business, Threads).
 *
 * Zero external dependencies (Node.js 20+).
 *
 * Env:
 *   BUFFER_API_KEY       - Required (unless DRY_RUN=1). Never log or commit.
 *   DRIP_DAYS            - Comma list or range, e.g. "0-7" or "0,1,2" (default: "0-7")
 *   DRIP_CHANNELS        - Comma list: "twitter,instagram,threads" (default: all 3)
 *   DRIP_MODE            - "draft" | "queue" | "schedule" (default: "draft")
 *   DRIP_START_UTC       - ISO start timestamp for Day 0 when DRIP_MODE=schedule
 *                          (default: next 01:00 UTC = 20:00 EST / 09:00 Beijing)
 *   DRY_RUN              - "1" prints payload preview without calling Buffer API
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const QUEUE_PATH = path.join(ROOT_DIR, "content", "drip-queue.json");

const DRY_RUN = process.env.DRY_RUN === "1";
const BUFFER_API_KEY = (process.env.BUFFER_API_KEY || "").trim();
if (!DRY_RUN && !BUFFER_API_KEY) {
  console.error("[drip] BUFFER_API_KEY is required (or set DRY_RUN=1).");
  process.exit(1);
}

const DRIP_MODE = (process.env.DRIP_MODE || "draft").trim().toLowerCase();
const TARGET_SERVICES = new Set(
  (process.env.DRIP_CHANNELS || "twitter,instagram,threads")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
);

function parseDaySet(spec) {
  const out = new Set();
  for (const part of String(spec || "0-7").split(",")) {
    const p = part.trim();
    if (!p) continue;
    const range = p.match(/^(\d+)\s*-\s*(\d+)$/);
    if (range) {
      const a = Number(range[1]);
      const b = Number(range[2]);
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) out.add(i);
    } else if (/^\d+$/.test(p)) {
      out.add(Number(p));
    }
  }
  return out;
}

const SELECTED_DAYS = parseDaySet(process.env.DRIP_DAYS || "0-7");

function nextPrimeSlotUtc() {
  // 01:00 UTC = 20:00 EST (US evening peak) = 09:00 Asia/Shanghai
  const d = new Date();
  d.setUTCMinutes(0, 0, 0);
  if (d.getUTCHours() >= 1) d.setUTCDate(d.getUTCDate() + 1);
  d.setUTCHours(1);
  return d;
}

const START_UTC = process.env.DRIP_START_UTC
  ? new Date(process.env.DRIP_START_UTC)
  : nextPrimeSlotUtc();

async function bufferGql(query, variables = {}) {
  const res = await fetch("https://api.buffer.com", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${BUFFER_API_KEY}`,
    },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (!res.ok || json.errors?.length) {
    const msg = json.errors?.map((e) => e.message).join("; ") || `HTTP ${res.status}`;
    throw new Error(`Buffer GraphQL error: ${msg}`);
  }
  return json.data;
}

async function uploadImageViaTus(orgId, filePath) {
  const buf = fs.readFileSync(filePath);
  const fileName = path.basename(filePath);
  const ext = path.extname(fileName).toLowerCase();
  const mime = ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" : "image/png";
  const b64 = (s) => Buffer.from(s, "utf8").toString("base64");
  const metadata = [
    `filename ${b64(fileName)}`,
    `filetype ${b64(mime)}`,
    `organizationId ${b64(orgId)}`,
  ].join(",");

  const createRes = await fetch("https://uploads.buffer.com/uploads", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${BUFFER_API_KEY}`,
      "Tus-Resumable": "1.0.0",
      "Upload-Length": String(buf.length),
      "Upload-Metadata": metadata,
    },
  });
  if (!createRes.ok) {
    throw new Error(`Buffer tus create failed (${createRes.status}): ${await createRes.text()}`);
  }
  const location = createRes.headers.get("location");
  const headerAssetId = createRes.headers.get("asset-id");
  const patchUrl = location.startsWith("http")
    ? location
    : new URL(location, "https://uploads.buffer.com").toString();

  const patchRes = await fetch(patchUrl, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${BUFFER_API_KEY}`,
      "Tus-Resumable": "1.0.0",
      "Upload-Offset": "0",
      "Content-Type": "application/offset+octet-stream",
    },
    body: buf,
  });
  if (!patchRes.ok) {
    throw new Error(`Buffer tus patch failed (${patchRes.status}): ${await patchRes.text()}`);
  }
  const text = await patchRes.text();
  let parsed = null;
  try { parsed = text ? JSON.parse(text) : null; } catch {}
  const assetId = parsed?.id || headerAssetId;
  if (!assetId) throw new Error("Buffer tus upload returned no asset id");
  return assetId;
}

async function main() {
  const queue = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const posts = (queue.posts || []).filter((p) => SELECTED_DAYS.has(Number(p.day)));
  if (posts.length === 0) {
    console.log("[drip] No matching days in drip-queue.json.");
    return;
  }

  // Validate link-penalty hygiene & length bounds before sending anything
  for (const p of posts) {
    if (p.twitter && p.twitter.length > 280) {
      throw new Error(`Day ${p.day} twitter copy exceeds 280 chars (${p.twitter.length})`);
    }
    if (p.threads && p.threads.length > 500) {
      throw new Error(`Day ${p.day} threads copy exceeds 500 chars (${p.threads.length})`);
    }
    if (/https?:\/\//i.test(p.twitter || "")) {
      console.warn(`[drip] WARN Day ${p.day} twitter main body contains URL (risk of reach penalty)`);
    }
  }

  if (DRY_RUN) {
    for (const p of posts) {
      const due = new Date(START_UTC.getTime() + Number(p.day) * 86400_000).toISOString();
      console.log(`DRY_RUN Day ${p.day} (${p.slug}) mode=${DRIP_MODE} due=${due} img=${p.image} xLen=${p.twitter.length} thLen=${p.threads.length} igLen=${p.instagram.length}`);
    }
    return;
  }

  const acc = await bufferGql(`query { account { organizations { id name } } }`);
  const orgId = acc.account?.organizations?.[0]?.id;
  if (!orgId) throw new Error("No Buffer organization found");

  const chData = await bufferGql(
    `query($orgId: OrganizationId!) { channels(input: { organizationId: $orgId }) { id name service isDisconnected } }`,
    { orgId },
  );
  const channels = (chData.channels || []).filter(
    (c) => !c.isDisconnected && TARGET_SERVICES.has(String(c.service || "").toLowerCase()),
  );
  if (channels.length === 0) {
    throw new Error("No active matching Buffer channels found");
  }

  const assetCache = new Map();
  let createdCount = 0;

  for (const p of posts) {
    const imgAbs = p.image ? path.join(ROOT_DIR, p.image) : null;
    let assetId = null;
    if (imgAbs && fs.existsSync(imgAbs)) {
      if (assetCache.has(imgAbs)) {
        assetId = assetCache.get(imgAbs);
      } else {
        assetId = await uploadImageViaTus(orgId, imgAbs);
        assetCache.set(imgAbs, assetId);
        console.log(`[drip] Uploaded ${path.basename(imgAbs)} -> asset ${assetId}`);
      }
    }

    const dueAtIso = new Date(START_UTC.getTime() + Number(p.day) * 86400_000).toISOString();

    for (const ch of channels) {
      const svc = String(ch.service).toLowerCase();
      const text = p[svc];
      if (!text) continue;
      if (svc === "instagram" && !assetId) {
        console.warn(`[drip] Skip Instagram Day ${p.day}: missing image`);
        continue;
      }

      const saveToDraft = DRIP_MODE === "draft";
      const useCustomTime = DRIP_MODE === "schedule";

      const input = {
        channelId: ch.id,
        text,
        schedulingType: "automatic",
        mode: useCustomTime ? "customScheduled" : "addToQueue",
        ...(useCustomTime ? { dueAt: dueAtIso } : {}),
        needsApproval: false,
        saveToDraft,
        assets: assetId ? [{ image: { id: assetId } }] : [],
        ...(svc === "instagram"
          ? { metadata: { instagram: { type: "post", shouldShareToFeed: true } } }
          : svc === "threads"
            ? { metadata: { threads: { type: "post" } } }
            : {}),
      };

      const res = await bufferGql(
        `mutation CreatePost($input: CreatePostInput!) {
          createPost(input: $input) {
            ... on PostActionSuccess { post { id status dueAt } }
            ... on MutationError { message }
          }
        }`,
        { input },
      );

      const post = res.createPost?.post;
      if (post?.id) {
        createdCount++;
        console.log(`[drip] OK Day ${p.day} ${svc} (@${ch.name}) -> id=${post.id} status=${post.status}${post.dueAt ? " due=" + post.dueAt : ""}`);
      } else {
        console.warn(`[drip] WARN Day ${p.day} ${svc} (@${ch.name}) -> ${res.createPost?.message || JSON.stringify(res.createPost)}`);
      }
    }
  }
  console.log(`[drip] Completed: ${createdCount} posts pushed (${DRIP_MODE}).`);
}

void main().catch((err) => {
  console.error("[drip] Failed:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
