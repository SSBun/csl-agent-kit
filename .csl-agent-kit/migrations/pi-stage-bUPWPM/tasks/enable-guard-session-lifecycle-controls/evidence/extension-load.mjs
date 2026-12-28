import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import * as sdk from "/Users/caishilin/.local/share/mise/installs/node/22.22.3/lib/node_modules/@earendil-works/pi-coding-agent/dist/index.js";

const require = createRequire(import.meta.url);
const kit = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const temp = fs.mkdtempSync("/tmp/gext-");
process.env.CSL_AGENT_KIT_HOME = temp;
let session;
try {
  const agentDir = path.join(temp, "agent");
  fs.mkdirSync(agentDir);
  fs.writeFileSync(path.join(agentDir, "models.json"), JSON.stringify({ providers: { "guard-extension": { baseUrl: "http://127.0.0.1:1/v1", api: "openai-completions", apiKey: "unused-local-only", models: [{ id: "guard-extension", name: "Extension probe", reasoning: false, input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 32000, maxTokens: 1000 }] } } }));
  const models = await sdk.ModelRuntime.create({ authPath: path.join(agentDir, "auth.json"), modelsPath: path.join(agentDir, "models.json"), allowModelNetwork: false });
  const settings = sdk.SettingsManager.inMemory({ compaction: { enabled: false }, retry: { enabled: false } });
  const resources = new sdk.DefaultResourceLoader({ cwd: temp, agentDir, settingsManager: settings, noExtensions: true, noContextFiles: true, noSkills: true, noPromptTemplates: true, noThemes: true, additionalExtensionPaths: [path.join(kit, "pi/extensions/csl-guard.ts")] });
  await resources.reload();
  const errors = resources.getExtensions().errors;
  if (errors.length) throw new Error(JSON.stringify(errors));
  ({ session } = await sdk.createAgentSession({ cwd: temp, agentDir, modelRuntime: models, model: models.getModel("guard-extension", "guard-extension"), thinkingLevel: "off", settingsManager: settings, resourceLoader: resources, sessionManager: sdk.SessionManager.inMemory(temp), tools: ["guard_manage"] }));
  const guard = session.getAllTools().find(tool => tool.name === "guard_manage");
  if (!guard?.parameters?.properties?.action?.enum?.includes("restart")) throw new Error("Restart is not declared in the real SDK tool schema");
  const quality = require(path.join(kit, "skills/meta/skill-quality/scripts/check.js")).checkSkill(path.join(kit, "skills/meta/agent-guard"));
  if (quality.status !== "pass") throw new Error("Skill quality gate did not pass");
  const result = { status: "passed", sdkVersion: sdk.VERSION, extensionErrors: errors, actions: guard.parameters.properties.action.enum, quality, modelCalls: 0, testsRun: false };
  fs.writeFileSync(new URL("./extension-load-result.json", import.meta.url), JSON.stringify(result, null, 2) + "\n");
  console.log(JSON.stringify(result, null, 2));
} finally {
  session?.dispose();
  fs.rmSync(temp, { recursive: true, force: true });
}
