#!/usr/bin/env node
"use strict";

const path = require("node:path");
const readline = require("node:readline");
const r = require("./runtime.js");
const navigation = require("./navigation.js");

async function main() {
  const [targetId, guardId] = process.argv.slice(2);
  const config = r.read(path.join(r.location(targetId, guardId), "config.json"));
  if (!config) r.fail("NOT_FOUND", "Guard definition does not exist");
  let peer, cursor = 0, reconnectTimer, ping, closed = false, writable = false, connecting = false, ended = false;
  const input = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: !!process.stdin.isTTY });
  const print = text => { process.stdout.write(r.clean(text, 12000)); };
  const detach = () => { if (closed) return; closed = true; clearTimeout(reconnectTimer); clearInterval(ping); peer?.close(); input.close(); };
  const show = snapshot => {
    print(`\nGuard ${snapshot.name} · ${snapshot.role}\n目标：${snapshot.targetSessionId}\n状态：${snapshot.phase}；下次唤醒：${snapshot.nextWakeAt ? new Date(snapshot.nextWakeAt).toLocaleString() : "无"}\n${snapshot.lastAction || ""}\n`);
  };
  const event = message => {
    if (closed) return;
    if (message.type === "disconnected") {
      writable = false; clearInterval(ping);
      print(ended ? "\nGuard 已停止，查看连接已关闭。\n" : "\n连接断开；将连接同一 Guard，不会重新启动 daemon 或重发输入。\n");
      if (!ended) reconnectTimer = setTimeout(() => void attach(), 2000);
      return;
    }
    if (message.type !== "event" || !Number.isSafeInteger(message.seq) || message.seq <= cursor) return;
    if (cursor && message.seq !== cursor + 1) { print("\n检测到输出缺口，重新获取快照。\n"); void peer.request("inspect").then(show, error => print(`\n${error.message}\n`)); }
    cursor = message.seq;
    if (message.kind === "text") print(message.value);
    else if (message.kind === "tool") print(`\n[${message.value.name}: ${message.value.state}]\n`);
    else if (message.kind === "report") print(`\n[${message.value.action}] ${message.value.evidence}\n`);
    else if (message.kind === "configuration") {
      const labels = { role: "角色", goal: "监督目标", responsibilities: "职责", completionCriteria: "完成条件" };
      for (const [key, value] of Object.entries(message.value)) {
        if (!labels[key]) continue;
        print(`\n${labels[key]}已更新：${Array.isArray(value) ? `\n${value.map(item => `- ${item}`).join("\n")}` : value}\n`);
      }
      print("新配置已保存，后续监督轮次将使用它。\n");
    }
    else if (message.kind === "error") print(`\n错误：${message.value}\n`);
    else if (message.kind === "state") { if (message.value.phase === "stopped") ended = true; print(`\n状态：${message.value.phase}\n`); }
  };
  async function attach() {
    if (closed || connecting) return;
    connecting = true;
    try {
      const current = r.read(path.join(r.location(targetId, guardId), "config.json"));
      if (!current || current.generation !== config.generation) { ended = true; r.fail("INSTANCE_CHANGED", "Guard instance changed; reopen explicitly from the main session"); }
      peer = r.connect(r.credentials(config), event);
      const response = await peer.request("attach", { after: cursor, block: process.env.REX_BLOCK || null });
      writable = response.writable; show(response.snapshot);
      if (response.gap) {
        print("\n输出游标已过期，显示当前会话公开摘要。\n");
        for (const item of response.snapshot.history || []) print(`\n${item.role}: ${item.text}\n`);
        cursor = response.snapshot.seq;
      } else for (const item of response.events) event(item);
      cursor = Math.max(cursor, response.snapshot.seq);
      print(`\n${writable ? "可输入消息" : "只读客户端"}；/pause /resume /schedule JSON /configure JSON /guard back /detach /stop\n`);
      clearInterval(ping);
      ping = setInterval(() => { void peer.request("ping").catch(() => {}); }, 5000);
    } catch (error) {
      print(`\n${error.message}\n`);
      const state = r.read(path.join(r.location(targetId, guardId), "state.json"));
      if (state?.phase === "stopped" || state?.process && r.alive(state.process) === false) ended = true;
      peer?.close();
      if (ended) { clearTimeout(reconnectTimer); print("\nGuard 执行者已结束；请从目标终端显式检查或恢复。\n"); }
    } finally { connecting = false; }
  }
  input.on("line", line => {
    void (async () => {
      const text = line.trim();
      if (!text) return;
      if (text === "/detach" || text === "/guard detach") { detach(); return; }
      if (text === "/guard back" || text === "/back") { await navigation.back(config.targetBlock); return; }
      if (!writable) r.fail("READ_ONLY", "Current client is read-only or disconnected");
      if (text === "/pause" || text === "/resume" || text === "/stop") {
        if (text === "/resume") r.fail("MAIN_SESSION_REQUIRED", "Use /guard resume from the target session to clear its hold explicitly");
        print(`\n${JSON.stringify(await peer.request(text.slice(1)))}\n`); return;
      }
      if (text.startsWith("/schedule ") || text.startsWith("/configure ")) {
        const split = text.indexOf(" ");
        print(`\n${JSON.stringify(await peer.request(text.slice(1, split), JSON.parse(text.slice(split + 1))))}\n`); return;
      }
      await peer.request("chat", { text });
      print("\n消息已接收，将由 Guard 按顺序处理。\n");
    })().catch(error => print(`\n${error.message}；请求结果未知时不要重复提交。\n`));
  });
  input.on("close", detach);
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, detach);
  await attach();
}
if (require.main === module) main().catch(error => { console.error(r.clean(error.message)); process.exitCode = 1; });
module.exports = { main };
