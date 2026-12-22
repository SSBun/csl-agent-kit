"use strict";

const path = require("node:path");
const { promisify } = require("node:util");
const { execFile } = require("node:child_process");
const r = require("./runtime.js");
const exec = promisify(execFile);
const BLOCK = /^block:[a-f0-9-]{36}$/;

async function rex(args) {
  const { stdout } = await exec("rex", ["--timeout", "5s", ...args], { timeout: 7000, maxBuffer: 128 * 1024 });
  return stdout.trim() ? JSON.parse(stdout) : null;
}
async function back(block) {
  if (!BLOCK.test(block || "")) r.fail("NO_TARGET_TERMINAL", "No verified Rex target terminal is available");
  await exec("rex", ["--timeout", "5s", "focus", "-s", block, block], { timeout: 7000 });
}
async function open(bridge, guardId) {
  if (bridge.opening.has(guardId)) return bridge.opening.get(guardId);
  const operation = (async () => {
    await bridge.start();
    const config = bridge.guard(guardId);
    const state = r.read(path.join(r.location(bridge.targetId, guardId), "state.json"));
    const stopped = state && (state.spawnFailed === true || r.alive(state.process) === false);
    const snapshot = stopped ? { phase: "stopped", viewerBlock: null } : await r.request(r.credentials(config), "inspect");
    if (!BLOCK.test(config.targetBlock || "")) r.fail("NO_REX", "Guard viewing requires a Rex target block; the daemon can still be inspected from /guard inspect");
    bridge.clientBlocks ||= new Map();
    const cached = bridge.clientBlocks.get(guardId);
    const viewer = bridge.viewers.get(guardId);
    const block = snapshot.viewerBlock || (viewer?.generation === config.generation ? viewer.block : null) || (cached?.generation === config.generation && Date.now() - cached.created < 5000 ? cached.block : null);
    if (BLOCK.test(block || "")) {
      try { await rex(["block", "inspect", block, "--json"]); await back(block); return { blockId: block, reused: true }; }
      catch { bridge.clientBlocks.delete(guardId); }
    }
    const created = await rex(["window", "new", `Guard ${r.clean(config.name, 80)}`, "-s", config.targetBlock, "-c", config.cwd, "--shell=none", "--env", `CSL_AGENT_KIT_HOME=${path.dirname(r.root())}`, "--json", "--", process.execPath, path.join(__dirname, "client.js"), bridge.targetId, guardId]);
    const createdBlock = created?.block_ids?.[0];
    if (!BLOCK.test(createdBlock || "")) r.fail("NAVIGATION_UNKNOWN", "Rex did not return a terminal ID; inspect the new tab before retrying");
    bridge.clientBlocks.set(guardId, { block: createdBlock, generation: config.generation, created: Date.now() });
    return { blockId: createdBlock, reused: false };
  })();
  bridge.opening.set(guardId, operation);
  try { return await operation; } finally { bridge.opening.delete(guardId); }
}
async function openDeployment(bridge) {
  const key = "deployment";
  if (bridge.opening.has(key)) return bridge.opening.get(key);
  const operation = (async () => {
    const deployment = await bridge.deployment.prepare();
    if (!BLOCK.test(bridge.adapter.targetBlock || "")) r.fail("NO_REX", "The Guard deployment window requires a Rex target terminal");
    const cached = bridge.deploymentBlock;
    const block = deployment.viewerBlock || (cached && Date.now() - cached.created < 5000 ? cached.block : null);
    if (BLOCK.test(block || "")) {
      try { await rex(["block", "inspect", block, "-s", bridge.adapter.targetBlock, "--json"]); await back(block); return { blockId: block, reused: true }; }
      catch { bridge.deploymentBlock = null; }
    }
    const created = await rex(["window", "new", "Guard · idle", "-s", bridge.adapter.targetBlock, "-c", bridge.adapter.cwd, "--shell=none", "--env", `CSL_AGENT_KIT_HOME=${path.dirname(r.root())}`, "--json", "--", process.execPath, path.join(__dirname, "deployment-client.js"), bridge.targetId]);
    const createdBlock = created?.block_ids?.[0];
    if (!BLOCK.test(createdBlock || "")) r.fail("NAVIGATION_UNKNOWN", "Rex did not return a deployment terminal ID; inspect before retrying");
    bridge.deploymentBlock = { block: createdBlock, created: Date.now() };
    return { blockId: createdBlock, reused: false };
  })();
  bridge.opening.set(key, operation);
  try { return await operation; } finally { bridge.opening.delete(key); }
}
module.exports = { open, openDeployment, back, BLOCK };
