/**
 * Publish GitHub Release / update announcements to connected Buffer channels
 * (Instagram Business, Threads, X/Twitter) via Buffer's official GraphQL + tus API.
 *
 * Zero external dependencies (Node.js 20+).
 *
 * Env:
 *   BUFFER_API_KEY       - Required. Buffer personal API key (never log or commit).
 *   RELEASE_TAG          - e.g. "v4.9.10"
 *   RELEASE_NAME         - e.g. "v4.9.10 — SillyTavern Card Import"
 *   RELEASE_URL          - Release HTML URL
 *   RELEASE_SUMMARY_EN   - Short natural-voice English summary (optional)
 *   BUFFER_IMAGE_PATH    - Local image path to attach (default: assets/loomvale-ig-showcase.png)
 *   BUFFER_CHANNELS      - Comma-separated services to target, e.g. "instagram,threads,twitter"
 *                          (default: "instagram,threads,twitter")
 *   BUFFER_DELIVERY_MODE - "draft" | "queue" | "now" (default: "queue")
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

const BUFFER_API_KEY = (process.env.BUFFER_API_KEY || "").trim();
if (!BUFFER_API_KEY) {
  console.log("[buffer] BUFFER_API_KEY not configured, skipping social fan-out.");
  process.exit(0);
}

const RELEASE_TAG = (process.env.RELEASE_TAG || "latest").trim();
const RELEASE_NAME = (process.env.RELEASE_NAME || `Loomvale ${RELEASE_TAG}`).trim();
const RELEASE_URL = (
  process.env.RELEASE_URL ||
  "https://github.com/XuJing-team/xujing-rp-prompts/releases"
).trim();
const DELIVERY_MODE = (process.env.BUFFER_DELIVERY_MODE || "queue").trim().toLowerCase();
const TARGET_SERVICES = new Set(
  (process.env.BUFFER_CHANNELS || "instagram,threads,twitter")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
);

const DEFAULT_IMAGE = path.join(ROOT_DIR, "assets", "loomvale-ig-showcase.png");
const FALLBACK_IMAGE = path.join(ROOT_DIR, "assets", "xujing-x-benchmark-card-v110.png");
const IMAGE_PATH = process.env.BUFFER_IMAGE_PATH
  ? path.resolve(ROOT_DIR, process.env.BUFFER_IMAGE_PATH)
  : fs.existsSync(DEFAULT_IMAGE)
    ? DEFAULT_IMAGE
    : FALLBACK_IMAGE;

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
  if (!location) throw new Error("Buffer tus create response missing Location header");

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
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }
  const assetId = parsed?.id || headerAssetId;
  if (!assetId) throw new Error("Buffer tus upload succeeded without returning asset id");
  return assetId;
}

function buildCopy(service) {
  const custom = (process.env.RELEASE_SUMMARY_EN || "").trim();
  const headline = custom || RELEASE_NAME.replace(/\s+/g, " ").trim();

  if (service === "instagram") {
    return [
      `Loomvale ${RELEASE_TAG} is live.`,
      "",
      headline,
      "",
      "Trilingual UI (English / 繁體 / 简体), long-term memory, character Moments, custom themes, and 1-click SillyTavern PNG V2/CCv3 card import.",
      "",
      "Try Web, Android & iOS TestFlight — link in bio (xujing.org).",
      "",
      "#Loomvale #InteractiveFiction #AICharacter #Bookstagram #DarkRomance #FantasyRomance",
    ].join("\n");
  }

  if (service === "threads") {
    const raw = [
      `Loomvale ${RELEASE_TAG} just shipped ✨`,
      "",
      headline,
      "",
      "Full English / Traditional Chinese / Simplified Chinese UI, 800+ adapted characters & multi-character Worlds, plus 1-click SillyTavern PNG V2/CCv3 card import.",
      "",
      "Web / Android / iOS TestFlight: https://xujing.org",
    ].join("\n");
    return raw.slice(0, 495);
  }

  // twitter / x (<= 280 chars)
  const xBase = `Loomvale ${RELEASE_TAG} is out ✨\n\n${headline}\n\nTry Web / Android / iOS: https://xujing.org\n#Loomvale #InteractiveFiction`;
  if (xBase.length <= 275) return xBase;
  const budget = Math.max(40, 275 - (`Loomvale ${RELEASE_TAG} is out ✨\n\n\n\nhttps://xujing.org #Loomvale`).length);
  return `Loomvale ${RELEASE_TAG} is out ✨\n\n${headline.slice(0, budget)}…\n\nhttps://xujing.org #Loomvale`;
}

async function main() {
  const acc = await bufferGql(`
    query {
      account {
        organizations {
          id
          name
        }
      }
    }
  `);
  const orgs = acc.account?.organizations || [];
  if (orgs.length === 0) throw new Error("No Buffer organization found");
  const orgId = orgs[0].id;

  const chData = await bufferGql(
    `
    query($orgId: OrganizationId!) {
      channels(input: { organizationId: $orgId }) {
        id
        name
        service
        type
        isDisconnected
      }
    }
    `,
    { orgId },
  );
  const channels = (chData.channels || []).filter(
    (c) => !c.isDisconnected && TARGET_SERVICES.has(String(c.service || "").toLowerCase()),
  );
  if (channels.length === 0) {
    console.log("[buffer] No active matching channels found for:", [...TARGET_SERVICES].join(", "));
    return;
  }

  let assetId = null;
  if (IMAGE_PATH && fs.existsSync(IMAGE_PATH)) {
    assetId = await uploadImageViaTus(orgId, IMAGE_PATH);
    console.log(`[buffer] Uploaded showcase image (${path.basename(IMAGE_PATH)}) -> asset ${assetId}`);
  }

  const saveToDraft = DELIVERY_MODE === "draft";
  const shareMode = DELIVERY_MODE === "now" ? "shareNow" : "addToQueue";

  for (const ch of channels) {
    const svc = String(ch.service).toLowerCase();
    if (svc === "instagram" && !assetId) {
      console.warn(`[buffer] Skipping Instagram (${ch.name}): image asset required.`);
      continue;
    }
    const text = buildCopy(svc);
    const input = {
      channelId: ch.id,
      text,
      schedulingType: "automatic",
      mode: shareMode,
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
      `
      mutation CreatePost($input: CreatePostInput!) {
        createPost(input: $input) {
          ... on PostActionSuccess {
            post {
              id
              status
              dueAt
            }
          }
          ... on MutationError {
            message
          }
        }
      }
      `,
      { input },
    );

    const payload = res.createPost;
    if (payload?.post?.id) {
      console.log(
        `[buffer] OK ${svc} (@${ch.name}) -> postId=${payload.post.id} status=${payload.post.status} mode=${DELIVERY_MODE}`,
      );
    } else {
      console.warn(`[buffer] WARN ${svc} (@${ch.name}) -> ${payload?.message || JSON.stringify(payload)}`);
    }
  }
}

void main().catch((err) => {
  console.error("[buffer] Publish failed:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
