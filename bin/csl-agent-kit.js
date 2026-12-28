#!/usr/bin/env node
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { assertSkillTree } = require("./check-skill-tree.js");
const manifest = require("../package.json");
const root = path.resolve(__dirname, "..");

function install(args) {
  const flags = new Set();
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (["--help", "-h"].includes(arg)) {
      console.log(`Usage: csl-agent-kit install [--dry-run] [--json] [--color|--no-color]
Register this package with Pi and link the CLI in ~/.local/bin on persistent POSIX installs. Existing commands are preserved. Memory defaults on for project sessions.
The local embedding download (~639 MB) starts in the background. Set CSL_MEMORY_ENABLED=0 to opt out.
--dry-run previews the command without changing Pi settings.`);
      return 0;
    }
    if (["--dry-run", "--json", "--color", "--no-color"].includes(arg)) {
      flags.add(arg);
      continue;
    }
    return usageError(`Unknown install option: ${arg}`);
  }

  const dryRun = flags.has("--dry-run");
  const json = flags.has("--json");
  const paint = colors(flags);
  const change = { action: "command", command: `pi install ${root}` };
  const result = { target: "pi", ok: false, changes: [change] };
  try {
    assertSkillTree();
    if (!json) console.log(`${paint(1, paint(36, "CSL Agent Kit"))} · ${dryRun ? "install preview" : "installing"}\n  ${change.command}`);
    if (dryRun) change.dryRun = true;
    else {
      const child = spawnSync("pi", ["install", root], { cwd: root, encoding: "utf8" });
      change.status = child.status;
      if (child.error) throw child.error;
      if (child.status !== 0) throw new Error(child.stderr.trim() || child.stdout.trim() || `Pi install failed (${child.status})`);
      try {
        const weights = require('./memory/providers/llama-install');
        if (!weights.installed()) weights.start();
      } catch { /* Pi retries model preparation at session start. */ }
    }
    result.launcher = require('./launcher').installLauncher(dryRun);
    if (!json) {
      console.log(`  CLI ${result.launcher.status} · ${result.launcher.destination}`);
      if (result.launcher.warning) console.error(result.launcher.warning);
    }
    result.ok = true;
  } catch (error) {
    result.error = error.message;
  }
  if (json) console.log(JSON.stringify({ ok: result.ok, results: [result] }, null, 2));
  else if (result.ok) console.log(`${paint(32, "✓")} ${dryRun ? "Pi install preview complete" : "Pi package installed. Run /reload in Pi."}`);
  else console.error(result.error);
  return result.ok ? 0 : 1;
}

function usageError(message) {
  console.error(`Error: ${message}`);
  return 2;
}

function colors(flags) {
  const enabled = !flags.has("--no-color") && (flags.has("--color") || !("NO_COLOR" in process.env));
  return (code, text) => enabled ? `\u001b[${code}m${text}\u001b[0m` : text;
}

function main([command, ...args]) {
  if (command === "proposals") return require("./tasks/cli.js").runProposals(args);
  if (command === "tasks") return require("./tasks/cli.js").runCli(args);
  if (command === "memory") return require("./memory/cli.js").runCli(args);
  if (command === "agent-hooks") {
    assertSkillTree();
    return require("../skills/meta/agent-hooks/scripts/agent-hooks.js").runCli(args);
  }
  if (command === "install") return install(args);
  if (command === "--version" && !args.length) { console.log(manifest.version); return 0; }
  const unknown = [command, ...args].find(arg => arg !== undefined && !["--help", "-h", "--color", "--no-color"].includes(arg));
  if (unknown !== undefined) return usageError(`Unknown command or option: ${unknown}`);
  const paint = colors(new Set([command, ...args]));
  const latest = spawnSync("npm", ["view", `${manifest.name}@latest`, "version", "--json"], { encoding: "utf8", timeout: 3000 });
  let update = "check unavailable";
  if (latest.status === 0) {
    try {
      const version = JSON.parse(latest.stdout);
      const order = version.localeCompare(manifest.version, "en", { numeric: true });
      update = order > 0 ? `v${version} available` : order < 0 ? `ahead of npm latest v${version}` : "up to date";
    } catch { /* Registry metadata is optional. */ }
  }
  console.log(`${paint(1, "CSL Agent Kit CLI")} v${manifest.version} · Pi agent framework
Update  ${update}

Usage:
  csl-agent-kit install [options]
  csl-agent-kit proposals [--workspace <directory>] <command>
  csl-agent-kit tasks --workspace <directory> <command>
  csl-agent-kit memory <command> [options]
  csl-agent-kit agent-hooks <command> [options]
  csl-agent-kit --version

Run "csl-agent-kit install --help" or "csl-agent-kit memory --help" for details.`);
  return 0;
}

function run() {
  try { process.exitCode = main(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { run };
if (require.main === module) run();
