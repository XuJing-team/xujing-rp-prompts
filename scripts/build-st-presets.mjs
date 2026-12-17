import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const profilesDir = path.join(rootDir, "profiles");
const outDir = path.join(rootDir, "dist", "sillytavern");

fs.mkdirSync(outDir, { recursive: true });

function buildSillyTavernPreset(profile) {
  const customPrompts = profile.modules.map((mod) => {
    const content = fs.readFileSync(path.join(rootDir, mod.file), "utf8").trim();
    return {
      identifier: mod.identifier,
      name: mod.name,
      system_prompt: false,
      marker: false,
      role: mod.role || "system",
      content,
      injection_position: mod.injection_position ?? 0,
      injection_depth: mod.injection_depth ?? 4,
      forbid_overrides: false,
    };
  });

  const markers = [
    { identifier: "worldInfoBefore", name: "World Info (before)", system_prompt: true, marker: true, role: "system", content: "" },
    { identifier: "personaDescription", name: "Persona Description", system_prompt: true, marker: true, role: "system", content: "" },
    { identifier: "charDescription", name: "Char Description", system_prompt: true, marker: true, role: "system", content: "" },
    { identifier: "charPersonality", name: "Char Personality", system_prompt: true, marker: true, role: "system", content: "" },
    { identifier: "scenario", name: "Scenario", system_prompt: true, marker: true, role: "system", content: "" },
    { identifier: "worldInfoAfter", name: "World Info (after)", system_prompt: true, marker: true, role: "system", content: "" },
    { identifier: "dialogueExamples", name: "Chat Examples", system_prompt: true, marker: true, role: "system", content: "" },
    { identifier: "chatHistory", name: "Chat History", system_prompt: true, marker: true, role: "system", content: "" },
  ];

  const topModules = profile.modules.filter((m) => (m.injection_position ?? 0) === 0);
  const inChatModules = profile.modules.filter((m) => (m.injection_position ?? 0) !== 0);

  const order = [
    ...topModules.map((m) => ({ identifier: m.identifier, enabled: m.enabled })),
    { identifier: "worldInfoBefore", enabled: true },
    { identifier: "personaDescription", enabled: true },
    { identifier: "charDescription", enabled: true },
    { identifier: "charPersonality", enabled: true },
    { identifier: "scenario", enabled: true },
    { identifier: "worldInfoAfter", enabled: true },
    { identifier: "dialogueExamples", enabled: true },
    { identifier: "chatHistory", enabled: true },
    ...inChatModules.map((m) => ({ identifier: m.identifier, enabled: m.enabled })),
  ];

  return {
    _meta: {
      generator: "xujing-rp-prompts",
      source: "https://xujing.org/",
      profileId: profile.id,
      displayName: profile.displayName,
      modelFamily: profile.modelFamily,
      summary: profile.summary,
      regenerateNote: profile.sampling.regenerate_note,
      sizingTip: "上下文窗口 (openai_max_context) 与单轮回复上限 (openai_max_tokens) 默认已面向酒馆长剧情放宽，请根据自身 API 渠道上限、费用预算与剧情篇幅在面板中自由调节。",
    },
    chat_completion_source: "openai",
    temperature: profile.sampling.temperature,
    top_p: profile.sampling.top_p,
    frequency_penalty: profile.sampling.frequency_penalty ?? 0,
    presence_penalty: profile.sampling.presence_penalty ?? 0,
    openai_max_context: profile.sampling.max_context ?? 128000,
    openai_max_tokens: profile.sampling.max_tokens ?? 16384,
    stream_openai: true,
    squash_system_messages: true,
    prompts: [...customPrompts, ...markers],
    prompt_order: [
      {
        character_id: 100001,
        order,
      },
    ],
  };
}

const profileFiles = fs
  .readdirSync(profilesDir)
  .filter((name) => name.endsWith(".json"))
  .sort();

const generated = [];
for (const file of profileFiles) {
  const profile = JSON.parse(fs.readFileSync(path.join(profilesDir, file), "utf8"));
  const preset = buildSillyTavernPreset(profile);
  const outFile = path.join(outDir, `${profile.id}.json`);
  fs.writeFileSync(outFile, `${JSON.stringify(preset, null, 2)}\n`, "utf8");
  generated.push(path.basename(outFile));
}

console.log(`Built ${generated.length} SillyTavern presets:`, generated.join(", "));
