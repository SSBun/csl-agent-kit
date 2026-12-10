#!/usr/bin/env node
"use strict";

const path = require("node:path");
const readline = require("node:readline");
const r = require("./runtime.js");
const navigation = require("./navigation.js");

function lifecycleAction(text) {
  const command = /^\/(pause|resume|stop|restart)$/.exec(text.trim());
  if (command) return command[1];
  const english = /^(?:please\s+)?(pause|resume|stop|restart)(?:\s+(?:(?:the|this)\s+)?guard(?:\s+session)?|\s+yourself)?[.!]?$/i.exec(text.trim());
  if (english) return english[1].toLowerCase();
  const chinese = /^(?:请)?(暂停|恢复|停止|重启)(?:(?:这个|当前的?|此)?(?:guard(?:会话)?|守护会话|监督))?(?:一下)?[。！!]?$/i.exec(text.trim());
  return chinese ? { 暂停: "pause", 恢复: "resume", 停止: "stop", 重启: "restart" }[chinese[1]] : null;
}

async function main(targetId = process.argv[2], guardId = process.argv[3], options = {}) {
  const configFile = path.join(r.location(targetId, guardId), "config.json");
  let config = r.read(configFile);
  if (!config) r.fail("NOT_FOUND", "Guard definition does not exist");
  let peer, ownerPeer, ownerAuth, cursor = 0, reconnectTimer, ping, closed = false;
  let writable = false, controller = false, controlToken, connecting = false, ended = false, stream = 0, ownerStream = 0, lastPhase, setupRequired, naturalDispatch = false, canStartNewSupervision = false;
  const block = Object.hasOwn(options, "block") ? options.block : process.env.REX_BLOCK || null;
  const input = options.input === false ? null : readline.createInterface({ input: process.stdin, output: process.stdout, terminal: !!process.stdin.isTTY });
  const print = text => { const value = r.clean(text, 12000); if (options.print) options.print(value); else process.stdout.write(value); };
  const changed = () => options.onState?.({ writable, controller, phase: lastPhase || "connecting", canStartNewSupervision });
  const detach = () => {
    if (closed) return;
    closed = true; stream++; ownerStream++;
    clearTimeout(reconnectTimer); clearInterval(ping);
    peer?.close(); ownerPeer?.close(); input?.close();
    options.signal?.removeEventListener("abort", detach);
    options.onClose?.();
  };
  const formatTime = value => value ? new Date(value).toLocaleString() : "无";
  const formatLimit = value => value === null ? "已关闭" : `${value} 次`;
  const showDelivery = entry => {
    print(`\n投递 ${entry.wakeId} · ${formatTime(entry.created)} · ${entry.source === "manual" ? "手动派发" : "自动触发"}\n`);
    if (entry.reason) print(`保留原因：${entry.reason}\n`);
    if (entry.prompt) print(`旧指令摘录：\n${entry.prompt.split("\n").map(line => `> ${line}`).join("\n")}\n\n`);
    if (entry.receipt) print(`主会话历史已记录接收 · ${formatTime(entry.receipt.at)} · 消息 ${entry.receipt.id}\n`);
    else if (entry.observedAt) print(`账本已观察到接收 · ${formatTime(entry.observedAt)}\n`);
    else print("未找到可核验的接收记录。\n");
    if (entry.result) {
      print(`该轮结束证据 · ${formatTime(entry.result.at)} · 消息 ${entry.result.id}\n`);
      if (entry.result.text) print(`${entry.result.text.split("\n").map(line => `> ${line}`).join("\n")}\n\n`);
    } else {
      print("当前目标历史没有该轮的结束证据。\n");
      for (const item of entry.activity || []) {
        print(`相关活动 · ${formatTime(item.at)} · ${item.role === "toolResult" ? "工具结果" : "主会话回复"} ${item.id}\n${item.text.split("\n").map(line => `> ${line}`).join("\n")}\n\n`);
      }
    }
  };
  const showConfiguration = snapshot => {
    if (options.compact) {
      const schedule = snapshot.schedule?.intervalSeconds ? `Every ${snapshot.schedule.intervalSeconds}s` : `${snapshot.schedule?.cron || "Not configured"} (${snapshot.schedule?.timeZone || "UTC"})`;
      print(`\nGoal: ${snapshot.goal || "Not configured"}\nRole: ${snapshot.role || "Not configured"}\n`);
      for (const [label, items] of [["Responsibilities", snapshot.responsibilities], ["Completion criteria", snapshot.completionCriteria]]) print(`${label}:\n${items?.length ? items.map(item => `- ${item}`).join("\n") : "Not configured"}\n`);
      print(`Model: ${snapshot.model?.provider || "—"}/${snapshot.model?.id || "—"} · Thinking: ${snapshot.thinkingLevel || "—"}\nSchedule: ${schedule}\n`);
      return;
    }
    const schedule = snapshot.schedule?.intervalSeconds ? `每 ${snapshot.schedule.intervalSeconds} 秒` : `${snapshot.schedule?.cron} (${snapshot.schedule?.timeZone})`;
    print(`\n监督目标：${snapshot.goal || "待填写"}\n`);
    for (const [label, items] of [["职责", snapshot.responsibilities], ["完成条件", snapshot.completionCriteria]]) {
      print(`${label}：${items?.length ? "" : "待填写"}\n`);
      for (const item of items || []) print(`- ${item}\n`);
    }
    print(`模型：${snapshot.model?.provider || "—"}/${snapshot.model?.id || "—"} · thinking：${snapshot.thinkingLevel || "—"}\n`);
    print(`检查间隔：${schedule}\n`);
    if (snapshot.noProgressLimit !== undefined) print(`连续无进展上限：${formatLimit(snapshot.noProgressLimit)}\n`);
  };
  const show = snapshot => {
    options.onMetadata?.(snapshot);
    lastPhase = snapshot.phase;
    setupRequired = snapshot.setupRequired;
    canStartNewSupervision = snapshot.canStartNewSupervision === true && lastPhase !== "stopped";
    options.onSnapshot?.(snapshot); changed();
    if (!options.onSnapshot) print(`\nGuard ${snapshot.name} · ${snapshot.role}\n目标：${snapshot.targetSessionId}\n状态：${snapshot.phase}；下次唤醒：${snapshot.nextWakeAt ? new Date(snapshot.nextWakeAt).toLocaleString() : "无"}\n${snapshot.lastAction || ""}\n`);
    if (options.history) for (const item of snapshot.history || []) {
      const label = (options.compact ? { user: "› USER · You", assistant: "◆ ASSISTANT · Guard", toolResult: "↙ TOOL RESULT" } : { user: "你", assistant: "Guard", toolResult: "工具结果" })[item.role] || item.role;
      const text = item.role === "user" ? item.text.replace(/^\[Guard (?:direct user input|用户直接输入) \| input=[a-f0-9]{20}\]\n/, "") : item.text;
      print(options.compact ? `\n\n**${label}**\n${text}\n` : `\n${label}: ${text}\n`);
    }
    if (snapshot.error) print(`${options.compact ? "Error: " : "错误："}${snapshot.error}\n`);
    if (setupRequired) {
      showConfiguration(snapshot);
      print(options.compact ? "Describe the goal, responsibilities and completion criteria. Use /status to inspect and /start when ready.\n" : "通过对话告诉我监督目标、职责和完成条件。输入「查看配置」可核对；准备好后输入「启动监督」。\n");
    } else if (canStartNewSupervision) {
      print(options.compact ? "Configure the next supervision round here, then use /start.\n" : "可以在这里配置新的监督任务。准备好后输入「开始新一轮监督」或 /start。\n");
    }
  };
  const help = () => {
    changed();
    if (options.compact) return;
    const controls = !controller ? "生命周期控制不可用或只读" : "控制：/pause 暂停 /resume 恢复监督 /stop 停止 /restart 重启进程 /deliveries 核对投递 /resolve 处置投递";
    const dispatch = !controller || !writable ? "" : naturalDispatch ? "；可直接请 Guard 派发指令，或输入 /send <指令>" : "；/send <指令> 手动派发到目标会话";
    print(`\n${writable ? "可输入消息" : "当前不可输入模型消息"}；${controls}${dispatch}；/status 状态与配置${writable ? " /check 立即监督 /schedule JSON /configure JSON" : ""} /guard back /detach\n`);
  };
  const reconnect = () => {
    clearTimeout(reconnectTimer);
    if (!closed && !ended) reconnectTimer = setTimeout(() => void attach(), 2000);
  };
  const event = message => {
    if (closed) return;
    if (message.type === "disconnected") {
      writable = false; clearInterval(ping); changed();
      print(options.compact ? ended ? "\nGuard stopped. Lifecycle control remains available.\n" : "\nConnection lost. Reconnecting without restarting or replaying input.\n" : ended ? "\nGuard 已停止；此窗口保留控制入口，可输入“重启”或“恢复”。\n" : "\n查看连接断开；将重连同一实例，不自动重启或重发输入。\n");
      if (!ended) reconnect();
      return;
    }
    if (message.type === "manual_dispatch") {
      if (naturalDispatch && typeof message.requestId === "string" && r.ID.test(message.requestId)) {
        void dispatch(message.instruction, message.requestId).catch(error => print(`\n${error.code ? `${error.code}: ` : ""}${error.message}\n`));
      }
      return;
    }
    if (message.type !== "event" || !Number.isSafeInteger(message.seq) || message.seq <= cursor) return;
    if (cursor && message.seq !== cursor + 1) { print("\n检测到输出缺口，重新获取快照。\n"); void peer.request("inspect").then(show, error => print(`\n${error.message}\n`)); }
    cursor = message.seq;
    if (message.kind === "text") print(message.value);
    else if (message.kind === "tool") {
      const label = message.value.name?.startsWith("mcp") ? "◇ MCP INVOKE" : message.value.state === "running" ? "↗ TOOL CALL" : "↙ TOOL RESULT";
      print(options.compact ? `\n\n**${label} · ${message.value.name}** [${message.value.state.toUpperCase()}]\n` : `\n[${message.value.name}: ${message.value.state}]\n`);
    }
    else if (message.kind === "report") print(options.compact ? `\n\n**✓ GUARD REPORT · ${message.value.action}**\n${message.value.evidence}\n` : `\n[${message.value.action}] ${message.value.evidence}\n`);
    else if (message.kind === "configuration") {
      options.onMetadata?.(message.value);
      if (options.compact) {
        print(`\nConfiguration updated: ${Object.keys(message.value).join(", ")}. Use /status for details.\n`);
        return;
      }
      const labels = { role: "角色", goal: "监督目标", responsibilities: "职责", completionCriteria: "完成条件" };
      for (const [key, value] of Object.entries(message.value)) {
        if (key === "noProgressLimit") print(`\n连续无进展上限已更新：${formatLimit(value)}\n`);
        else if (labels[key]) print(`\n${labels[key]}已更新：${Array.isArray(value) ? `\n${value.map(item => `- ${item}`).join("\n")}` : value}\n`);
      }
      print(setupRequired ? "配置已保存。输入「查看配置」可核对当前值。\n" : "新配置已保存，后续监督轮次将使用它。\n");
    } else if (message.kind === "error") print(`\n${options.compact ? "Error: " : "错误："}${message.value}\n`);
    else if (message.kind === "state") {
      options.onMetadata?.(message.value);
      lastPhase = message.value.phase;
      if (typeof message.value.canStartNewSupervision === "boolean") canStartNewSupervision = message.value.canStartNewSupervision;
      if (message.value.phase === "stopped") { ended = true; canStartNewSupervision = false; }
      changed();
      print(options.compact ? `\nState: ${message.value.phase}\n` : `\n状态：${message.value.phase}\n`);
      if (options.history && !["thinking", "tool_running"].includes(lastPhase)) {
        const version = stream;
        void peer.request("inspect").then(snapshot => { if (!closed && version === stream && snapshot.seq >= cursor) { show(snapshot); cursor = snapshot.seq; } }, () => {});
      }
    }
  };
  async function registerController(controlToken) {
    if (closed) r.fail("DETACHED", "Guard viewer was closed");
    if (!ownerPeer) {
      const owner = r.read(path.join(r.location(targetId), "owner.json"));
      if (!owner) r.fail("OWNER_GONE", "Main-session lifecycle controller is unavailable");
      ownerAuth = r.credentials({ ...config, owner }, "target");
      ownerAuth.identity.guardId = guardId; ownerAuth.identity.generation = config.generation;
      const version = ++ownerStream;
      ownerPeer = r.connect(ownerAuth, message => {
        if (closed || version !== ownerStream || message.type !== "disconnected") return;
        controller = false; ownerPeer = null; changed();
        print("\n主会话控制连接已断开，当前不能执行生命周期操作。\n");
      });
    }
    const response = await ownerPeer.request("viewer_attach", { guardToken: config.token, controlToken, block });
    controller = response.writable;
  }
  async function attach() {
    if (closed || connecting) return false;
    connecting = true;
    try {
      const current = r.read(configFile);
      if (!current || current.generation !== config.generation) {
        ended = true; controller = false; writable = false;
        r.fail("INSTANCE_CHANGED", "Guard instance changed outside this viewer; reopen it explicitly");
      }
      config = current;
      const state = r.read(path.join(r.location(targetId, guardId), "state.json"));
      if (state && (state.spawnFailed === true || r.alive(state.process) === false)) {
        ended = true; writable = false; naturalDispatch = false;
        await registerController();
        show({ ...config, ...state, phase: "stopped", nextWakeAt: null, noProgressLimit: r.noProgressLimit(config.noProgressLimit) }); help();
        return true;
      }
      const version = ++stream;
      peer?.close();
      peer = r.connect(r.credentials(config), message => { if (version === stream) event(message); });
      const response = await peer.request("attach", { after: cursor, block });
      if (closed || version !== stream) return false;
      writable = response.writable; controlToken = response.controlToken; naturalDispatch = response.supportsDispatch === true;
      ended = response.snapshot.phase === "stopped"; show(response.snapshot);
      if (writable) {
        try { await registerController(response.controlToken); }
        catch (error) { controller = false; print(`\n生命周期控制未连接：${error.message}。请确认主会话扩展与 Guard 均已加载更新。\n`); }
      } else controller = false;
      if (options.history) cursor = response.snapshot.seq;
      else if (response.gap) {
        print("\n输出游标已过期，显示当前会话公开摘要。\n");
        for (const item of response.snapshot.history || []) print(`\n${item.role}: ${item.text}\n`);
        cursor = response.snapshot.seq;
      } else for (const item of response.events) event(item);
      cursor = Math.max(cursor, response.snapshot.seq);
      help(); clearInterval(ping); clearTimeout(reconnectTimer);
      ping = setInterval(() => {
        void peer.request("ping").then(snapshot => {
          if (!closed && !ended && version === stream && snapshot.seq >= cursor) options.onMetadata?.(snapshot);
          if (!closed && !ended && version === stream && snapshot.seq >= cursor && snapshot.phase !== lastPhase) {
            lastPhase = snapshot.phase;
            changed();
            if (!options.compact) print(`\n状态：${snapshot.phase}；下次唤醒：${formatTime(snapshot.nextWakeAt)}。\n`);
          }
        }).catch(() => {});
      }, 5000);
      return true;
    } catch (error) {
      print(`\n${error.message}\n`);
      peer?.close();
      if (!ended && !closed) reconnect();
      return false;
    } finally { connecting = false; }
  }
  async function requestControl(action, params = {}) {
    if (r.read(configFile)?.generation !== config.generation) r.fail("INSTANCE_CHANGED", "Guard changed outside this viewer; reopen it before controlling the new instance");
    if (!controller || !ownerPeer) {
      const state = r.read(path.join(r.location(targetId, guardId), "state.json"));
      if (writable && controlToken) await registerController(controlToken);
      else if (state && (state.spawnFailed === true || r.alive(state.process) === false)) await registerController();
      changed();
    }
    if (!controller || !ownerPeer) r.fail("READ_ONLY", "Lifecycle control is unavailable for this viewer");
    return ownerPeer.request("viewer_control", { action, ...params }, 20000);
  }
  async function control(action, reconnectViewer = true) {
    const result = await requestControl(action);
    const message = options.compact ? `${action} request completed. State: ${result.phase}.` : `${{ pause: "暂停", resume: "恢复", stop: "停止", restart: "重启" }[action]}请求完成；当前状态：${result.phase}。`;
    if (!reconnectViewer) return message;
    print(`\n${message}\n`);
    if (action === "stop") { ended = true; writable = false; clearInterval(ping); clearTimeout(reconnectTimer); help(); }
    if (result.generation !== config.generation) {
      const current = r.read(configFile);
      if (!current || current.guardId !== guardId || current.targetId !== targetId || current.generation !== result.generation || current.owner.instanceId !== ownerAuth.identity.ownerId) r.fail("INSTANCE_CHANGED", "Guard changed before the confirmed restart could reconnect");
      config = current; ownerAuth.identity.generation = current.generation;
      ended = false; writable = false; stream++; peer?.close(); clearInterval(ping); clearTimeout(reconnectTimer);
      const deadline = Date.now() + 12000;
      while (!closed && Date.now() < deadline) {
        if (await attach()) return;
        clearTimeout(reconnectTimer);
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      print("\n新实例已提交启动，查看连接尚未确认；不会重复重启。\n");
    }
  }
  async function performTargetAction(run, reopen = false) {
    if (options.onTargetAction) options.onTargetAction(run, reopen);
    else print(`\n${(await run()).message}\n`);
  }
  async function dispatch(prompt, requestId = r.id()) {
    r.text(prompt, "指令");
    if (closed || !writable || !controller || !ownerPeer) r.fail("READ_ONLY", "只有已连接的可写 Guard 查看端可以手动派发。");
    const recipient = ownerPeer;
    const send = async () => {
      const { state } = await recipient.request("viewer_dispatch", { requestId, prompt }, 21000).catch(error => {
        if (error.code && error.code !== "GUARD_ERROR") throw error;
        return { state: "unknown" };
      });
      if (state === "observed" || state === "settled") return { message: `Guard 手动派发已被目标接收。投递编号 ${requestId}。`, type: "info" };
      if (state === "discarded" || state === "proposed") return { message: "目标状态发生变化，指令未发送。", type: "warning" };
      if (state === "acknowledged") return { message: `投递 ${requestId} 已由用户处置，旧指令保留在账本中。`, type: "info" };
      return { message: `Guard 手动派发结果未确认。请核对目标会话，避免重复提交。投递编号 ${requestId}。`, type: "warning" };
    };
    await performTargetAction(send);
  }
  const setModel = async settings => {
    if (closed || !writable || !peer) r.fail("READ_ONLY", "请在已连接且可写的 Guard 查看端修改模型。");
    const result = await peer.request("model", settings, 20000);
    config = { ...config, model: result.model, thinkingLevel: result.thinkingLevel };
    options.onMetadata?.(result);
    return result;
  };
  let inputQueue = Promise.resolve();
  const submit = line => {
    const operation = inputQueue.then(async () => {
      const text = line.trim();
      if (!text || closed) return;
      if (text === "/detach" || text === "/guard detach") { detach(); return; }
      if (text === "/guard back" || text === "/back") { if (options.input === false) detach(); else await navigation.back(config.targetBlock); return; }
      const instruction = /^(?:\/send(?=\s|$)|(?:请)?(?:把以下指令)?发给目标会话[：:])[ \t]*(?:\r?\n)?([\s\S]*)$/.exec(line.trimStart());
      if (instruction) { await dispatch(instruction[1]); return; }
      if (text === "/check") {
        if (!writable) r.fail("READ_ONLY", "请在可写且已连接的 Guard 聊天中请求立即监督。");
        const guardPeer = peer;
        await performTargetAction(async () => {
          const result = await guardPeer.request("check");
          return { message: `已请求立即监督；${result.pending ? "已加入 Guard 队列，按顺序执行" : "无需等待下次计划时间"}。原检查计划保持不变。`, type: "info" };
        });
        return;
      }
      if (canStartNewSupervision && /^(?:\/start|(?:请\s*)?(?:(?:重新|再)?(?:启动|开始)(?:新一轮)?监督|重启监督)|(?:please\s+)?(?:start (?:a )?(?:new (?:round of )?)?supervision|restart supervision))[。.!！]?$/i.test(text)) {
        if (!writable) r.fail("READ_ONLY", "请在可写的 Guard 聊天中开始新一轮监督。");
        const guardPeer = peer;
        await performTargetAction(async () => {
          const result = await guardPeer.request("start_new_supervision");
          canStartNewSupervision = false;
          changed();
          return { message: `已开始新一轮监督。下次检查：${result.nextWakeAt ? new Date(result.nextWakeAt).toLocaleString() : "按目标事件"}。`, type: "info" };
        });
        return;
      }
      if (text === "/deliveries") {
        const { count, entries } = await requestControl("deliveries");
        if (!count) print("\n当前 Guard 没有未确认的投递。\n");
        else {
          print(`\n未确认的投递：${count} 条${count > entries.length ? `，以下为最近 ${entries.length} 条` : ""}。\n`);
          for (const entry of entries) showDelivery(entry);
          print("\n使用 /resolve <投递编号> 核对并处置指定投递。\n");
        }
        return;
      }
      if (/^\/resolve(?:\s|$)/.test(text)) {
        const match = /^\/resolve\s+(\S+)(?:\s+(confirm))?$/.exec(text);
        if (!match) r.fail("INVALID_INPUT", "用法：/resolve <投递编号> [confirm]");
        const result = await requestControl("resolve_delivery", { wakeId: match[1], confirmed: match[2] === "confirm" });
        if (result.confirmationRequired) {
          showDelivery(result);
          print(`\n核对目标和实际影响后，输入 /resolve ${result.wakeId} confirm 可记录人工处置，并放弃重发旧指令。\n`);
        } else {
          const outcome = result.state === "settled" ? "已根据该轮结束证据结算" : "已记录人工处置，结束结果仍未证实";
          print(`\n投递 ${result.wakeId} ${outcome}。如需恢复监督，使用 /resume 或 /restart。\n`);
        }
        return;
      }
      const action = lifecycleAction(text);
      if (action === "restart" && options.onTargetAction) {
        await performTargetAction(async () => ({ message: await control(action, false), type: "info" }), true);
        return;
      }
      if (action) { await control(action); return; }
      if (/^(?:\/status|查看(?:监督)?配置)[。!]?$/.test(text)) {
        const current = r.read(configFile);
        if (current?.generation !== config.generation) r.fail("INSTANCE_CHANGED", "Guard 已换代，请重新打开会话。");
        const state = r.read(path.join(r.location(targetId, guardId), "state.json"));
        const stopped = state && (state.spawnFailed === true || r.alive(state.process) === false);
        const snapshot = stopped ? { ...current, ...state, phase: "stopped", nextWakeAt: null, noProgressLimit: r.noProgressLimit(current.noProgressLimit) } : await peer?.request("inspect");
        if (!snapshot) r.fail("DISCONNECTED", "当前无法读取 Guard，请等待重连。");
        print(options.compact ? `\nGuard ${snapshot.name} · ${snapshot.phase}\n` : `\nGuard ${snapshot.name} · ${snapshot.phase} · 下次唤醒：${formatTime(snapshot.nextWakeAt)}\n`);
        if (snapshot.error) print(`${options.compact ? "Error: " : "错误："}${snapshot.error}\n`);
        showConfiguration(snapshot);
        return;
      }
      if (!writable) r.fail("READ_ONLY", "Current client cannot chat; use restart or resume if lifecycle control is available");
      if (setupRequired && /^(?:\/start|(?:请\s*)?(?:启动|开始)监督|(?:please\s+)?start supervision)[。.!！]?$/i.test(text)) {
        const result = await peer.request("activate");
        setupRequired = false;
        print(`\n监督已开启。${result.phase === "waiting_user" ? "回到主会话可结束当前等待。" : ""}下次检查：${result.nextWakeAt ? new Date(result.nextWakeAt).toLocaleString() : "按目标事件"}。\n`);
        return;
      }
      if (text.startsWith("/schedule ") || text.startsWith("/configure ")) {
        const split = text.indexOf(" ");
        const result = await peer.request(text.slice(1, split), JSON.parse(text.slice(split + 1)));
        options.onMetadata?.(result);
        print(`\n${JSON.stringify(result)}\n`); return;
      }
      await peer.request("chat", { text, supportsDispatch: naturalDispatch && controller });
      print(options.compact ? "\nMessage received; Guard will process it in order.\n" : "\n消息已接收，将由 Guard 按顺序处理。\n");
    });
    inputQueue = operation.catch(error => print(`\n${error.code ? `${error.code}: ` : ""}${error.message}${options.compact ? "; do not repeat a request whose result is unknown." : "；请求结果未知时不要重复提交。"}\n`));
    return operation;
  };
  input?.on("line", line => { void submit(line).catch(() => {}); });
  input?.on("close", detach);
  if (options.input !== false) for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, detach);
  options.signal?.addEventListener("abort", detach, { once: true });
  if (options.signal?.aborted) detach();
  await attach();
  return { submit, setModel, close: detach };
}
if (require.main === module) main().catch(error => { console.error(r.clean(error.message)); process.exitCode = 1; });
module.exports = { main };
