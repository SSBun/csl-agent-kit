const fs = require("node:fs");
const path = require("node:path");
const { skills } = require("../package.json").pi;

function assertSkillTree() {
  const root = path.resolve(__dirname, "..");
  if (!Array.isArray(skills) || !skills.length || new Set(skills).size !== skills.length) {
    throw new Error("Expected a non-empty Pi skill list without duplicates.");
  }
  const missing = skills.filter((directory) => !fs.existsSync(path.join(root, directory, "SKILL.md")));
  if (missing.length > 0) {
    throw new Error(`The built-in core skill tree is incomplete. Restore this package's skills/meta directory. First missing skill: ${missing[0]}`);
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
