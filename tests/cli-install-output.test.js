const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "..");
const cli = path.join(root, "bin/csl-agent-kit.js");
const { loadSops } = require(path.join(root, "skills", "meta", "agent-sops", "scripts", "sop-candidates.js"));

function discoverProjectOwnedSkills(directory, relative = "skills") {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (!entry.isDirectory()) return [];
    const child = path.join(directory, entry.name);
    const childRelative = path.join(relative, entry.name);
    if (existsSync(path.join(child, "SKILL.md"))) {
      return existsSync(path.join(child, ".repository.json")) ? [] : [`./${childRelative}`];
    }
    return discoverProjectOwnedSkills(child, childRelative);
  });
}

function run(args, env = {}) {
  return spawnSync(process.execPath, [cli, ...args], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, ...env },
  });
}

test("legacy install wrapper returns control and preserves CLI status when sourced", () => {
  const wrapper = path.join(root, "scripts", "install.sh");
  const result = spawnSync("bash", [
    "--noprofile",
    "--norc",
    "-c",
    '. "$1" --dry-run --json >/dev/null 2>&1; success=$?; . "$1" --definitely-invalid >/dev/null 2>&1; failure=$?; printf "alive success=%s failure=%s" "$success" "$failure"',
    "bash",
    wrapper,
  ], { cwd: root, encoding: "utf8" });

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "alive success=0 failure=2");
});

test('user launcher preserves existing commands and supports repeated installation', { skip: process.platform === 'win32' }, t => {
  const home = mkdtempSync(path.join(tmpdir(), 'csl home '));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const install = dry => {
    const child = spawnSync(process.execPath, ['-e', `console.log(JSON.stringify(require('./bin/launcher').installLauncher(${dry})))`],
      { cwd: root, env: { ...process.env, HOME: home }, encoding: 'utf8' });
    assert.equal(child.status, 0, child.stderr);
    return JSON.parse(child.stdout);
  };
  const { destination } = install(true);
  assert.equal(existsSync(destination), false);
  assert.equal(install(false).status, 'create');
  assert.equal(install(false).status, 'current');
  rmSync(destination);
  const fs = require('node:fs');
  const offline = path.join(home, 'offline/bin/commands/csl-agent-kit');
  fs.symlinkSync(offline, destination);
  assert.equal(install(false).status, 'conflict');
  assert.equal(fs.readlinkSync(destination), offline);
  rmSync(destination);
  writeFileSync(destination, 'keep');
  assert.equal(install(false).status, 'conflict');
  assert.equal(readFileSync(destination, 'utf8'), 'keep');
});

function stripAnsi(text) {
  return text.replace(/\u001b\[[0-9;]*m/g, "");
}

test("top-level help reports version, updates and agent-hooks", () => {
  const directory = mkdtempSync(path.join(tmpdir(), "csl-help-"));
  const bin = path.join(directory, "bin");
  const npm = path.join(bin, "npm");
  const currentVersion = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")).version;
  const newerVersion = `${Number(currentVersion.split(".")[0]) + 1}.0.0`;
  mkdirSync(bin);
  writeFileSync(npm, `#!/bin/sh\nprintf '\"${newerVersion}\"\\n'\n`);
  chmodSync(npm, 0o755);
  const env = { PATH: `${bin}${path.delimiter}${process.env.PATH || ""}` };

  try {
    const result = run([], { ...env, NO_COLOR: undefined });
    const plainResult = run(["--no-color"], env);
    const hooksResult = run(["agent-hooks", "help"], env);
    const help = stripAnsi(result.stdout);

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /\u001b\[/);
    assert.equal(help.includes(`CSL Agent Kit CLI v${currentVersion}`), true);
    assert.match(help, new RegExp(`Update\\s+v${newerVersion.replaceAll(".", "\\.")} available`));
    assert.match(help, /csl-agent-kit install \[options\]/);
    assert.match(help, /csl-agent-kit agent-hooks <command>/);
    assert.equal(plainResult.status, 0, plainResult.stderr);
    assert.doesNotMatch(plainResult.stdout, /\u001b\[/);
    assert.equal(hooksResult.status, 0, hooksResult.stderr);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("the Pi installer rejects retired targets even with --all", () => {
  for (const target of ["cursor", "codex-plugin", "claude-code", ""]) {
    assert.equal(run(["install", "--all", "--dry-run", `--target=${target}`]).status, 2);
  }
});

test("default dry run only installs Pi", () => {
  const result = run(["install", "--dry-run", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const [{ launcher, ...registration }] = JSON.parse(result.stdout).results;
  assert.deepEqual(registration, {target: "pi", ok: true, changes: [{action: "command", command: `pi install ${root}`, dryRun: true}]});
  assert.equal(launcher.dryRun, true);
});

test("Pi exports only the current skill set", () => {
  const manifest = require("../package.json").pi;
  const expected = ["agent-guard", "agent-hooks", "agent-memory", "agent-rules", "agent-sops", "archive", "task", "task-grill", "task-mode"].map(name => `./skills/meta/${name}`);

  assert.deepEqual([...manifest.skills].sort(), expected);
});

test("does not ship retired skills", () => {
  const manifest = require("../package.json").pi;

  assert.equal(existsSync(path.join(root, "skills", "deep-explore")), false);
  assert.equal(manifest.skills.includes("./skills/deep-explore"), false);
  assert.equal(existsSync(path.join(root, "skills", "dev", "analyze-project")), false);
  assert.equal(existsSync(path.join(root, "deprecated", "analyze-project", "SKILL.md")), false);
  assert.equal(manifest.skills.includes("./skills/dev/analyze-project"), false);
});

test("project SOPs override user and built-in SOPs in routing and summaries", () => {
  const directory = mkdtempSync(path.join(tmpdir(), "csl-project-sops-"));
  const workspace = path.join(directory, "workspace");
  const userSops = path.join(directory, "user-sops");
  const projectSops = path.join(workspace, ".csl-agent-kit", "sops");
  const summaryScript = path.join(root, "skills", "meta", "agent-sops", "scripts", "sop-summaries.sh");
  const sop = (name, whenToUse) => `---\nname: ${name}\ndescription: Test SOP.\nwhen_to_use: ${whenToUse}\n---\n`;

  mkdirSync(userSops, { recursive: true });
  mkdirSync(projectSops, { recursive: true });
  writeFileSync(path.join(userSops, "user-writing.md"), sop("asd-ste100-writing", "Use the user writing SOP."));
  writeFileSync(path.join(userSops, "user-only.md"), sop("user-only", "Use the user-only SOP."));
  writeFileSync(path.join(projectSops, "project-writing.md"), sop("asd-ste100-writing", "Use the project writing SOP."));
  writeFileSync(path.join(projectSops, "project-swift-api.md"), sop("swift-api-design", "Use the project Swift API SOP."));
  writeFileSync(path.join(projectSops, "project-only.md"), sop("project-only", "Use the project-only SOP."));

  try {
    const loaded = loadSops({ workspace, userSopDir: userSops });
    const byName = new Map(loaded.map((item) => [item.name, item]));
    assert.equal(byName.get("asd-ste100-writing").source, "project");
    assert.equal(byName.get("asd-ste100-writing").when_to_use, "Use the project writing SOP.");
    assert.equal(byName.get("user-only").source, "user");
    assert.equal(byName.get("swift-api-design").source, "project");
    assert.equal(byName.get("swift-api-design").when_to_use, "Use the project Swift API SOP.");

    const summary = spawnSync(summaryScript, [], {
      cwd: workspace,
      encoding: "utf8",
      env: { ...process.env, CSL_AGENT_KIT_SOPS_DIR: userSops },
    });
    assert.equal(summary.status, 0, summary.stderr);
    const writingLines = summary.stdout.split("\n").filter((line) => line.startsWith("- asd-ste100-writing:"));
    assert.equal(writingLines.length, 1);
    assert.match(writingLines[0], /project writing SOP.*\(project:/);
    const swiftApiLines = summary.stdout.split("\n").filter((line) => line.startsWith("- swift-api-design:"));
    assert.equal(swiftApiLines.length, 1);
    assert.match(swiftApiLines[0], /project Swift API SOP.*\(project:/);
    assert.match(summary.stdout, /- user-only:.*\(user:/);
    assert.match(summary.stdout, /- project-only:.*\(project:/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("third-party integration workflow is a tracked project-local skill", () => {
  const localSkills = path.join(root, ".agents", "skills");
  const localSkill = path.join(localSkills, "integrate-third-skills", "SKILL.md");

  assert.equal(lstatSync(localSkills).isSymbolicLink(), false);
  assert.equal(existsSync(localSkill), true);
  assert.equal(existsSync(path.join(root, "skills", "integrate-third-skills")), false);
  assert.match(readFileSync(localSkill, "utf8"), /metadata:\n  internal: true/);
});

test("does not ship Matt Pocock skills", () => {
  assert.equal(existsSync(path.join(root, "skills", "mattpocock")), false);
});

test("--color forces ANSI colors for terminal output", () => {
  const result = run(["install", "--dry-run", "--color"]);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /\u001b\[32m✓\u001b\[0m/);
  assert.match(result.stdout, /\u001b\[1m\u001b\[36mCSL Agent Kit\u001b\[0m\u001b\[0m/);
});

test("--no-color keeps terminal output free of ANSI codes", () => {
  const result = run(["install", "--dry-run", "--no-color"]);

  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout, /\u001b\[/);
});

test("NO_COLOR disables automatic colors", () => {
  const result = run(["install", "--dry-run"], { NO_COLOR: "1" });

  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout, /\u001b\[/);
});

test("JSON output remains valid and color-free when --color is passed", () => {
  const result = run(["install", "--dry-run", "--json", "--color"]);

  assert.equal(result.status, 0, result.stderr);
  const payload = JSON.parse(result.stdout);
  assert.equal(payload.ok, true);
  assert.deepEqual(payload.results.map((item) => item.target), ["pi"]);
  assert.doesNotMatch(result.stdout, /\u001b\[/);
});

test("super-agent install surface is removed without compatibility entrypoints", () => {
  const target = run(["install", "--target", "super-agent", "--dry-run"]);
  const option = run(["install", "--no-super-agent", "--dry-run"]);
  const help = run(["install", "--help"]);
  const manifest = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));

  assert.equal(target.status, 2);
  assert.match(target.stderr, /Unknown install option: --target/);
  for (const flag of ["pi", "--yes", "-y", "all", "--all", "--verbose", "-v", "--target=pi", "--targets"]) {
    assert.equal(run(["install", flag, "--dry-run"]).status, 2);
  }
  assert.equal(option.status, 2);
  assert.match(option.stderr, /Unknown install option: --no-super-agent/);
  assert.equal(help.status, 0, help.stderr);
  assert.doesNotMatch(help.stdout, /super-agent|Default agent instructions|--no-super-agent/);
  assert.equal(manifest.files.includes("super-agent/"), false);
  assert.equal(existsSync(path.join(root, "super-agent")), false);
});
