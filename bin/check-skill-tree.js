const fs = require("node:fs");
const path = require("node:path");
const { skills } = require("../.claude-plugin/plugin.json");

function assertSkillTree() {
  const root = path.resolve(__dirname, "..");
  const missing = skills.filter((directory) => !fs.existsSync(path.join(root, directory, "SKILL.md")));
  if (missing.length > 0) {
    throw new Error(`The CSL Skills submodule is incomplete. Run git submodule update --init -- skills. First missing skill: ${missing[0]}`);
  }
}

if (require.main === module) {
  try {
    assertSkillTree();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { assertSkillTree };
