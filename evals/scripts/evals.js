#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { runCli, discoverSkillDirs } = require("./check-skills");
const { contract, prepare, score } = require("./skill-contract");
const root = path.resolve(__dirname, "../..");
const usage = `Usage: node evals/scripts/evals.js
  check <skill-dir> [--json] | check --all [--workspace <dir>] [--json]
  tests list | tests run <group|basename> [--execute]
  runner <prepared.json> <new.jsonl> <revision> --offline | --live <provider> <model>
  analysis observations|recover|metrics|compare|trend|regressions|gate|preview|inject <dataset.json> <files...>
  suite list | suite validate
  suite contract|prepare <skills|task-target-alignment|execution-evidence|memory> [regression|holdout]
  experiment prepare <dataset.json>
  experiment score <dataset.json> <run.json>
  experiment compare <dataset.json> <baseline.json> <candidate.json>
  validate | unit
  contract <skill-dir> | prepare <skill-dir> | score <skill-dir> <observations.json>`;

async function run([command, ...args]) {
  const modules = new Map([['tests', './test-manager'], ['runner', './pi-runner'], ['analysis', './pipeline']]);
  if (modules.has(command)) {
    const result = await require(modules.get(command)).run(args);
    console.log(typeof result === 'string' ? result : JSON.stringify(result, null, 2));
    return result.passed === false ? 2 : 0;
  }
  if (!command || command === "--help") { console.log(usage); return 0; }
  if (command === "suite") return require("./suites").run(args);
  if (command === "experiment") {
    const engine = require("./experiment");
    const [action, ...files] = args;
    const count = ["prepare", "score", "compare"].indexOf(action) + 1;
    if (!count || files.length !== count) throw new Error(usage);
    const [dataset, ...runs] = files.map(file => JSON.parse(fs.readFileSync(file, "utf8")));
    const spec = engine.compile(dataset);
    const reports = runs.map(run => engine.evaluate(spec, run));
    const result = action === "prepare" ? engine.prepare(spec) : action === "score" ? reports[0] : engine.compare(...reports);
    console.log(JSON.stringify(result, null, 2));
    return result.passed === false ? 2 : 0;
  }
  if (command === "check") return runCli(args);
  if (command === "unit" && !args.length) {
    const child = spawnSync(process.execPath, ["--test", "tests/skill-quality.test.mjs", "tests/evals.test.mjs", "tests/subagent-delegation.test.mjs"], { cwd: root, stdio: "inherit" });
    if (child.error) throw child.error;
    return child.status ?? 1;
  }
  if (command === "validate" && !args.length) {
    const status = runCli(["--all", "--workspace", root, "--no-color"]);
    if (status) return status;
    const link = path.join(root, ".agents/skills/csl-evals");
    if (!fs.lstatSync(link).isSymbolicLink() || fs.realpathSync(link) !== fs.realpathSync(path.join(root, "evals/skills/csl-evals"))) {
      throw new Error("Invalid csl-evals discovery link");
    }
    const dirs = discoverSkillDirs(path.join(root, "skills/meta"));
    const registered = require("../../package.json").pi.skills.map(dir => path.resolve(root, dir));
    if (new Set(registered).size !== dirs.length || registered.length !== dirs.length || dirs.some(dir => !registered.includes(dir))) {
      throw new Error("Pi skill manifest differs from built-in packages");
    }
    for (const base of ["skills", ".agents/skills", "evals/skills"]) {
      for (const dir of discoverSkillDirs(path.join(root, base))) {
        const spec = contract(dir);
        console.log(`${spec.name}: ${spec.cases.length || "no"} evaluation cases`);
      }
    }
    return 0;
  }
  if (!(["contract", "prepare"].includes(command) && args.length === 1 || command === "score" && args.length === 2)) {
    throw new Error(usage);
  }
  const spec = contract(args[0]);
  const result = command === "contract" ? spec : command === "prepare" ? prepare(spec) : score(spec, JSON.parse(fs.readFileSync(args[1], "utf8")));
  console.log(JSON.stringify(result, null, 2));
  return result.misses?.length ? 2 : 0;
}

run(process.argv.slice(2)).then(code => { process.exitCode = code; }).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
