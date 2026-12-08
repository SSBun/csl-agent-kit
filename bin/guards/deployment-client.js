#!/usr/bin/env node
"use strict";

const path = require("node:path");
const readline = require("node:readline");
const r = require("./runtime.js");
const navigation = require("./navigation.js");

async function main(targetId = process.argv[2]) {
  const file = path.join(r.location(targetId), "deployment.json");
  const deployment = r.read(file);
  if (!deployment) r.fail("NOT_FOUND", "Open the Guard deployment window from the main session");
  const input = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: !!process.stdin.isTTY });
  const print = text => process.stdout.write(r.clean(text, 12000));
  let peer, reconnectTimer, closed = false, writable = false, connecting = false, version = 0, snapshot;
  const detach = () => {
    if (closed) return;
    closed = true; version++; writable = false;
    clearTimeout(reconnectTimer); peer?.close(); input.close();
    for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.removeListener(signal, detach);
  };
  const handoff = async guardId => {
    if (closed) return;
    print(`\nGuard 已部署：${guardId}。正在连接现有会话；初始化状态以实际回执为准。\n`);
    detach();
    await require("./client.js").main(targetId, guardId);
  };
  const help = () => print("\nGuard · idle（尚未部署）\n/setup：逐项配置目标、职责与完成条件\n/configure JSON：保存配置；/status：查看配置\n/start 或“启动”：创建并启动监督\n/guard back：返回工作会话；/detach：关闭连接\n配置和打开窗口均不会启动监督。\n");
  const show = value => {
    snapshot = value;
    print(`\n状态：${value.phase}；${writable ? "可配置" : "只读"}\n当前配置：${JSON.stringify(value.draft, null, 2)}\n`);
  };
  const reconnect = () => {
    clearTimeout(reconnectTimer);
    if (!closed) reconnectTimer = setTimeout(() => void attach(), 2000);
  };
  const request = (method, params = {}) => {
    if (!peer || !writable) r.fail("READ_ONLY", "This deployment window is read-only or disconnected");
    return peer.request(method, { ...params, token: deployment.token }, 20000);
  };
  async function attach() {
    if (closed || connecting) return;
    connecting = true;
    try {
      const owner = r.read(path.join(r.location(targetId), "owner.json"));
      const target = r.read(path.join(r.location(targetId), "target.json"));
      if (!owner || owner.instanceId !== deployment.ownerId || target?.phase === "closed" || r.alive(owner) === false) {
        print("\n主会话已退出或更换实例，请从当前主会话重新打开 Guard 入口。\n"); detach(); return;
      }
      const current = ++version;
      peer?.close();
      peer = r.connect(r.credentials({ targetId, owner }, "target"), event => {
        if (closed || current !== version || event.type !== "disconnected") return;
        writable = false; print("\n部署控制连接断开；只重连与检查状态，不重放启动或配置请求。\n"); reconnect();
      });
      const value = await peer.request("deployment_attach", { token: deployment.token, block: process.env.REX_BLOCK || null });
      if (closed) return;
      writable = value.writable;
      clearTimeout(reconnectTimer);
      if (value.guardId) { await handoff(value.guardId); return; }
      show(value); help();
    } catch (error) { if (!closed) { print(`\n${error.message}\n`); reconnect(); } }
    finally { connecting = false; }
  }
  const ask = (label, fallback = "") => new Promise((resolve, reject) => {
    if (closed) { reject(new Error("Deployment window closed")); return; }
    input.question(`${label}${fallback ? ` [${fallback}]` : ""}（/cancel 取消）：`, answer => {
      if (answer.trim() === "/cancel") reject(new Error("配置已取消，原配置保留。"));
      else resolve(answer.trim() || fallback);
    });
  });
  const setup = async () => {
    const current = await request("deployment_inspect");
    const draft = current.draft;
    const name = await ask("Guard 名称", draft.name);
    const role = await ask("角色", draft.role);
    const goal = await ask("监督目标", draft.goal);
    const duties = await ask("职责，用；分隔", draft.responsibilities.join("；") || "检查进度与未满足的完成条件");
    const criteria = await ask("可观察的完成条件，用；分隔", draft.completionCriteria.join("；"));
    const scheduleText = await ask("检查间隔秒数或计划 JSON", draft.schedule.intervalSeconds ? String(draft.schedule.intervalSeconds) : JSON.stringify(draft.schedule));
    const schedule = /^\d+$/.test(scheduleText) ? { intervalSeconds: Number(scheduleText) } : JSON.parse(scheduleText);
    show(await request("deployment_configure", { config: { name, role, goal, responsibilities: duties.split(/[；;]/).filter(Boolean), completionCriteria: criteria.split(/[；;]/).filter(Boolean), schedule } }));
    print("\n配置已保存。输入 /start 或“启动”后才会开始监督。\n");
  };
  let queue = Promise.resolve();
  input.on("line", line => {
    queue = queue.then(async () => {
      const text = line.trim();
      if (!text || closed) return;
      if (text === "/detach") { detach(); return; }
      if (text === "/guard back" || text === "/back") { await navigation.back(snapshot?.targetBlock); return; }
      if (text === "/help" || text === "help" || text === "帮助") { help(); return; }
      if (!writable) r.fail("READ_ONLY", "This deployment window is read-only or disconnected");
      if (text === "/setup") { await setup(); return; }
      if (text === "/status") { show(await request("deployment_inspect")); return; }
      if (text.startsWith("/configure ")) { show(await request("deployment_configure", { config: JSON.parse(text.slice(11)) })); print("\n配置已保存，监督尚未启动。\n"); return; }
      if (/^(?:\/start|start(?:\s+(?:the\s+)?guard)?|启动(?:guard|监督)?|开始监督)[.!。！]?$/i.test(text)) {
        const result = await request("deployment_start");
        await handoff(result.guardId); return;
      }
      print("\n尚未部署。先输入 /setup 配置，完成后输入 /start；启动后可与 Guard 普通对话。\n");
    }).catch(error => print(`\n${error.code ? `${error.code}: ` : ""}${error.message}；结果未知时请先 /status 检查，不要重复启动。\n`));
  });
  input.on("close", detach);
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, detach);
  await attach();
}
if (require.main === module) main().catch(error => { console.error(r.clean(error.message)); process.exitCode = 1; });
module.exports = { main };
