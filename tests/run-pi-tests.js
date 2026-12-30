const { spawnSync } = require("node:child_process");

const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 19)) {
  console.log(`Skipping Pi tests on Node ${process.versions.node}; Node 22.19+ is required.`);
  process.exit(0);
}

const result = spawnSync(process.execPath, [
  "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
  "--experimental-strip-types",
  "--test",
  "tests/pi-context-hooks.test.mjs",
  ...require('node:fs').readdirSync('experiments/guard-v2/test').filter(file => /\.(test|integration)\.mjs$/.test(file)).map(file => `experiments/guard-v2/test/${file}`),
  "tests/pi-model-presets.test.mjs",
  "tests/pi-settings.test.mjs",
  "tests/subagent-components.test.mjs",
  "tests/subagent-faults.test.mjs",
  "tests/subagent-environment.e2e.mjs",
  "tests/subagent-main.e2e.mjs",
  "tests/subagent-cli.e2e.mjs",
  "tests/pi-subagent.test.mjs",
  "tests/pi-subagent-storage.test.mjs",
  "tests/pi-subagent-overlay.test.mjs",
  "tests/pi-subagent-worker.test.mjs",
  "tests/pi-subagent-apply.test.mjs",
  "tests/pi-skill-commands.test.mjs",
  "tests/pi-task-overlay.test.mjs",
], { stdio: "inherit" });

process.exit(result.status ?? 1);
