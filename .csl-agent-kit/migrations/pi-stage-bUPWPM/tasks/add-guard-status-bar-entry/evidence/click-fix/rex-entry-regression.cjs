"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { promisify } = require("node:util");
const { execFile } = require("node:child_process");
const exec = promisify(execFile);
const kit = path.resolve(__dirname, "../../../../../..");
const r = require(path.join(kit, "bin/guards/runtime.js"));
const { TargetBridge } = require(path.join(kit, "bin/guards/bridge.js"));
const navigation = require(path.join(kit, "bin/guards/navigation.js"));
const check = (value, message) => { if (!value) throw new Error(message); };
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function rex(args) { const { stdout } = await exec("rex", ["--timeout", "5s", ...args], { timeout: 7000 }); return stdout.trim() ? JSON.parse(stdout) : null; }
async function until(read, accept) {
  const deadline = Date.now() + 10000; let value;
  while (Date.now() < deadline) { value = await read(); if (accept(value)) return value; await pause(100); }
  throw new Error("Rex 观察超时");
}
async function main() {
  const temp = fs.mkdtempSync("/tmp/grexentry-"); process.env.CSL_AGENT_KIT_HOME = temp;
  let sessionId, bridge;
  try {
    const created = await rex(["new", "guard-entry-probe", "--window", "Synthetic target", "--shell=none", "-c", temp, "--json", "--", process.execPath, "-e", "setInterval(() => {}, 1000)"]);
    sessionId = created.session_id;
    const block = created.initial_windows[0].block_ids[0];
    const source = await rex(["block", "inspect", block, "-s", block, "--json"]);
    check(!source.block.owner, "Refuse a fixture attached to the user app; do not change its UI");
    bridge = new TargetBridge({ cwd: temp, sessionId: r.id(), sessionFile: path.join(temp, "synthetic.jsonl"), targetBlock: block, history: () => [], status: () => ({ idle: true, pending: false }), sendPrompt() { throw new Error("禁止业务投递"); } });
    const opened = await Promise.all([navigation.openDeployment(bridge), navigation.openDeployment(bridge)]);
    check(opened[0].blockId === opened[1].blockId, "并发点击产生多个窗口");
    await until(() => bridge.deployment.data, value => value?.viewerBlock === opened[0].blockId);
    const { stdout } = await exec("rex", ["--timeout", "5s", "capture", "-s", block, "-b", opened[0].blockId, "--trim"], { timeout: 7000 });
    check(stdout.includes("Guard · idle") && stdout.includes("/setup") && stdout.includes("/start") && bridge.configs().length === 0, "真实部署窗口不满足 idle 条件");
    const reused = await navigation.openDeployment(bridge);
    check(reused.reused && reused.blockId === opened[0].blockId, "未复用已连接窗口");
    await rex(["block", "close", opened[0].blockId, "-s", block]);
    await until(() => bridge.deployment.viewer, value => !value);
    const reopened = await navigation.openDeployment(bridge);
    check(reopened.blockId !== opened[0].blockId, "关闭后没有重新打开配置窗口");
    await until(() => bridge.deployment.data, value => value?.viewerBlock === reopened.blockId);
    check(bridge.configs().length === 0, "开窗创建了 Guard");
    const result = { status: "passed", actualRexWindow: true, concurrentOpenDeduplicated: true, idleCommandsVisible: true, connectedWindowReused: true, closedWindowReopened: true, noGuardCreated: true, modelCalls: 0, realUserGuardOperations: 0, testsRun: false };
    fs.writeFileSync(path.join(__dirname, "rex-entry-result.json"), JSON.stringify(result, null, 2) + "\n");
    console.log(JSON.stringify(result, null, 2));
  } finally {
    await bridge?.shutdown("exit");
    if (sessionId) await rex(["kill", sessionId]);
    fs.rmSync(temp, { recursive: true, force: true });
  }
}
main().catch(error => { console.error(error.stack); process.exitCode = 1; });
