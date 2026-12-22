#!/usr/bin/env node
"use strict";

const path = require("node:path");
const readline = require("node:readline");
const r = require("./runtime.js");
const navigation = require("./navigation.js");
const { combinedRequest } = require("./combined-request.js");
const { createInterpreter, describeAction } = require("./intent.js");

const DISPATCH_REASONS = {
  resume_required: ["monitoring has not resumed", "监督尚未恢复"],
  expired: ["the 15-minute wait expired", "已等待 15 分钟"],
  context_changed: ["the target task or Guard session changed", "目标任务或 Guard 会话已变更"],
  target_input: ["the target received new user input", "目标收到新的用户输入"],
  monitoring_stopped: ["monitoring was paused or stopped", "监督已暂停或停止"],
  viewer_changed: ["the writable viewer changed", "可写查看端已变更"],
  user: ["cancelled by you", "已按你的要求取消"],
  waiting_user: ["the target is waiting for your decision", "目标正在等待你的决定"],
  stopped: ["the target was stopped", "目标已中止"],
  closed: ["the target is closed", "目标已关闭"],
  running: ["the target is busy", "目标繁忙"],
  UNKNOWN_DELIVERY: ["an earlier delivery needs review", "有旧投递需要核对"],
  PENDING_DELIVERY: ["an earlier delivery is still running", "上一条投递仍在处理"],
  REPLAY_HELD: ["this would repeat an earlier instruction", "这会重复发送旧指令"],
  CHECKPOINT_REQUIRED: ["a verified checkpoint is required", "需要可验证的断点"],
};

function combinedReceipt(update, locale) {
  const zh = locale === "zh";
  const resume = {
    monitoring: ["Monitoring resumed.", "监督已恢复。"],
    active: ["Monitoring is already active.", "监督已在运行。"],
    starting: ["Monitoring is starting.", "监督正在启动。"],
    failed: ["Monitoring could not resume", "监督未能恢复"],
    unknown: ["Monitoring status is unconfirmed. Check the current state.", "监督状态未确认，请先核对当前状态。"],
  }[update.resume];
  const reason = (DISPATCH_REASONS[update.reason] || ["check the current Guard and target state", "请核对 Guard 和目标状态"])[zh ? 1 : 0];
  const dispatch = {
    starting: ["Dispatch is waiting for Guard to start.", "派发正在等待 Guard 启动。"],
    checking: ["Checking whether the target can receive the instruction.", "正在检查目标能否接收指令。"],
    queued: ["Dispatch queued — waiting for the target to become idle. Use /cancel-dispatch to cancel.", "已排队，等待目标空闲。可用 /cancel-dispatch 取消。"],
    received: ["Target received the instruction.", "目标已接收指令。"],
    blocked: [`Dispatch blocked — ${reason}.`, `派发受阻：${reason}。`],
    cancelled: [`Dispatch cancelled — ${reason}.`, `派发已取消：${reason}。`],
    unknown: ["Delivery could not be confirmed. Check the target before sending again.", "投递结果未确认。请核对目标后再决定。"],
  }[update.dispatch];
  const resumeMessage = resume?.[zh ? 1 : 0];
  const resumeFailure = { SETUP_INCOMPLETE: ["complete the Guard setup first", "请先补齐 Guard 配置"], ROUND_COMPLETED: ["the round is complete; request a new round", "本轮已完成，请明确开启新一轮"], TARGET_HELD: ["the target is stopped or closed", "目标已中止或关闭"] }[update.resumeCode];
  return [update.resume === "failed" ? `${resumeMessage} — ${resumeFailure?.[zh ? 1 : 0] || update.resumeReason || reason}.` : resumeMessage, dispatch?.[zh ? 1 : 0]].filter(Boolean).join("\n");
}

function lifecycleAction(text) {
  const command = /^\/(pause|resume|stop|restart)$/.exec(text.trim());
  if (command) return command[1];
  const english = /^(?:please\s+)?(pause|resume|stop|restart)(?:\s+(?:(?:the|this)\s+)?guard(?:\s+session)?|\s+yourself)?[.!]?$/i.exec(text.trim());
  if (english) return english[1].toLowerCase();
  const chinese = /^(?:请)?(暂停|恢复|停止|重启)(?:(?:这个|当前的?|此)?(?:guard(?:会话)?|守护会话|监督))?(?:一下)?[。！!]?$/i.exec(text.trim());
  return chinese ? { 暂停: "pause", 恢复: "resume", 停止: "stop", 重启: "restart" }[chinese[1]] : null;
}

function initialStartRequest(text) {
  return /^(?:\/start|(?:请\s*)?(?:(?:你|Guard)\s*)?(?:现在\s*)?(?:可以\s*)?(?:立即\s*)?(?:启动|开始|开启)(?:\s*(?:自动|持续))?\s*(?:监督|监听)(?:\s*(?:目标会话|主会话|目标\s*Agent))?(?:吧|了)?|(?:please\s+)?(?:start|begin|enable)\s+(?:(?:automatic|continuous)\s+)?(?:supervision|monitoring)(?:\s+now)?)[。.!！]?$/i.test(text);
}

async function main(targetId = process.argv[2], guardId = process.argv[3], options = {}) {
  const configFile = path.join(r.location(targetId, guardId), "config.json");
  let config = r.read(configFile);
  if (!config) r.fail("NOT_FOUND", "Guard definition does not exist");
  let peer, ownerPeer, ownerAuth, cursor = 0, reconnectTimer, ping, closed = false, switchingGeneration = false;
  let writable = false, controller = false, controlToken, connecting = false, ended = false, stream = 0, ownerStream = 0, lastPhase, setupRequired, startPending, naturalDispatch = false, canStartNewSupervision = false;
  let display = { status: "idle", configurationReady: false }, displayRevision = 0, detail = "", reviewKey, settledCount, reviewing = false;
  const readSnapshot = () => r.read(path.join(path.dirname(configFile), "snapshot.json"));
  const combinedInputs = new Map();
  const dispatchesChanged = () => options.onDispatchPending?.(combinedInputs.size > 0);
  const conversation = new AbortController();
  const interpret = options.intentMode ? createInterpreter(conversation.signal) : null;
  const intentState = options.intentState || { recentTurns: [] };
  let supportsObservationChat = false;
  const block = Object.hasOwn(options, "block") ? options.block : process.env.REX_BLOCK || null;
  const input = options.input === false ? null : readline.createInterface({ input: process.stdin, output: process.stdout, terminal: !!process.stdin.isTTY });
  const print = text => { const value = r.clean(text, 12000); if (options.print) options.print(value); else process.stdout.write(value); };
  const changed = () => options.onState?.({ writable, controller, phase: lastPhase || "connecting", ...display, detail, canStartNewSupervision, deliveryReview: Boolean(reviewKey) });
  const readDisplay = snapshot => {
    if (!snapshot?.status || snapshot.generation !== config.generation || snapshot.revision < displayRevision) return false;
    displayRevision = snapshot.revision;
    display = { status: snapshot.status, configurationReady: snapshot.configurationReady };
    detail = snapshot.detail || "";
    return true;
  };
  const detach = () => {
    if (closed) return;
    closed = true; stream++; ownerStream++;
    if (!options.intentState) intentState.pending = undefined;
    conversation.abort();
    clearTimeout(reconnectTimer); clearInterval(ping);
    peer?.close(); ownerPeer?.close(); input?.close();
    options.signal?.removeEventListener("abort", detach);
    options.onClose?.();
  };
  const formatTime = value => value ? new Date(value).toLocaleString() : "无";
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
      if (snapshot.hooks) print(`Automatic dispatch: ${r.dispatchHooks(snapshot).join(", ") || "Observation only"}\n`);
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
    print(`目标模式：${snapshot.goalMode === "scheduled" ? "周期" : "单次"}\n`);
  };
  const startWaitMessage = reason => reason === "delivery"
    ? "已收到启动请求，目标投递仍在处理。"
    : "已收到启动请求。Guard 对话处理完后将自动开启监督。";
  const startReceipt = ({ phase, nextWakeAt }) => `监督已开启。${phase === "waiting_user" ? "目标正在等待用户，Guard 暂缓自动介入。" : ""}下次检查：${nextWakeAt ? formatTime(nextWakeAt) : "按目标事件"}。`;
  const showSetup = snapshot => {
    const missing = r.missingSupervisionFields(snapshot);
    if (options.configurationPanel) {
      if (snapshot.startPending) print("Start requested. Guard will start when the pending work settles.\n");
      else if (missing.length) print("Tell me the Goal you want to reach. I’ll summarize how to verify it before starting.\n");
      else print("Setup is ready. Send /start to begin supervision.\n");
      return;
    }
    if (snapshot.startPending) print(`${startWaitMessage(snapshot.startPending)}\n`);
    else if (missing.length) print(`还需设置${missing.join("、")}。可在这里补充，已保存的配置会保留。\n`);
    else print("配置已齐全。发送「继续监督」即可开始。\n");
  };
  let shownSetup;
  const show = snapshot => {
    if (!readDisplay(snapshot)) return;
    options.onMetadata?.(snapshot);
    lastPhase = snapshot.phase;
    setupRequired = snapshot.setupRequired;
    startPending = snapshot.startPending;
    canStartNewSupervision = snapshot.canStartNewSupervision === true || display.status === "completed";
    options.onSnapshot?.(snapshot); changed();
    if (!options.onSnapshot) print(`\nGuard ${snapshot.name} · ${snapshot.role}\n目标：${snapshot.targetSessionId}\n状态：${display.status}${detail ? ` · ${detail}` : ""}；下次唤醒：${formatTime(snapshot.nextWakeAt)}\n${snapshot.lastAction || ""}\n`);
    if (options.history && options.onHistory) {
      if (snapshot.history || !options.configurationPanel) options.onHistory(snapshot.history || []);
    }
    else if (options.history) for (const item of snapshot.history || []) {
      const label = (options.compact ? { user: "› USER · You", assistant: "◆ ASSISTANT · Guard", toolResult: "↙ TOOL RESULT" } : { user: "你", assistant: "Guard", toolResult: "工具结果" })[item.role] || item.role;
      const text = item.role === "user" ? item.text.replace(/^\[Guard (?:direct user input|用户直接输入) \| input=[a-f0-9]{20}\]\n/, "") : item.text;
      print(options.compact ? `\n\n**${label}**\n${text}\n` : `\n${label}: ${text}\n`);
    }
    if (snapshot.error) print(`${options.compact ? "Error: " : "错误："}${snapshot.error}\n`);
    if (options.configurationPanel) {
      const setup = setupRequired ? JSON.stringify([snapshot.startPending, r.missingSupervisionFields(snapshot)]) : canStartNewSupervision ? "completed" : undefined;
      if (setup !== shownSetup) {
        shownSetup = setup;
        if (setupRequired) showSetup(snapshot);
        else if (canStartNewSupervision) print("You can update the next round in chat. Send /start when ready.\n");
      }
    } else if (setupRequired) {
      showConfiguration(snapshot);
      showSetup(snapshot);
    } else if (canStartNewSupervision) {
      print("可以在这里更新下一轮的配置。准备好后发送「开始新一轮」。\n");
    }
  };
  const help = () => {
    changed();
    if (options.compact) return;
    const controls = !controller ? "生命周期控制不可用或只读" : "控制：/pause 暂停 /resume 恢复监督 /stop 停止 /restart 重启进程 /deliveries 核对投递 /resolve 处置投递 /clean 批量处置旧投递 /cancel-dispatch Cancel a pending dispatch";
    const dispatch = !controller || !writable ? "" : naturalDispatch ? "；可直接请 Guard 派发指令，或输入 /send <指令>" : "；/send <指令> 手动派发到目标会话";
    print(`\n${writable ? "可输入消息" : "当前不可输入模型消息"}；${controls}${dispatch}；/status 状态与配置${writable ? " /check 立即监督 /schedule JSON /configure JSON" : ""} /guard back /detach\n`);
  };
  const reconnect = () => {
    clearTimeout(reconnectTimer);
    if (!closed && !ended) reconnectTimer = setTimeout(() => void attach(), 2000);
  };
  const refreshHistory = (reportError = false) => {
    const version = stream;
    void peer.request("inspect").then(snapshot => {
      if (closed || version !== stream || snapshot.seq < cursor) return;
      show(snapshot);
      if (options.history) cursor = snapshot.seq;
    }, error => {
      if (reportError && !closed && version === stream) print(`\n${error.message}\n`);
    });
  };
  // Presentation only. An attach request never submits chat input.
  let attachedOnce = false, lost = false, attachFailures = 0;
  const event = message => {
    if (closed) return;
    if (message.type === "disconnected") {
      intentState.pending = undefined;
      writable = false; clearInterval(ping);
      if (combinedInputs.size && ownerPeer && !switchingGeneration && !ended) void ownerPeer.request("viewer_control", { action: "cancel_dispatch", viewerDisconnected: true }).catch(() => {});
      if (!ended) { lastPhase = "reconnecting"; detail = "查看连接暂时断开，正在重连"; }
      options.onMetadata?.({ chatActivity: null });
      changed();
      if (options.onConnection && !ended) {
        if (!lost) options.onConnection(attachedOnce ? "Reconnecting" : "Starting");
        lost = true;
      } else print(options.compact ? ended ? "\nGuard stopped. Lifecycle control remains available.\n" : "\nConnection lost. Reconnecting without restarting or replaying input.\n" : ended ? "\nGuard 已停止；此窗口保留控制入口，可输入“重启”或“恢复”。\n" : "\n查看连接断开；将重连同一实例，不自动重启或重发输入。\n");
      if (!ended) reconnect();
      return;
    }
    if (message.type === "combined_update") {
      const request = combinedInputs.get(message.requestId);
      if (request) {
        if (request.announced) showCombinedUpdate(message, request);
        else request.updates.push(message);
      }
      return;
    }
    if (message.type === "manual_dispatch") {
      if (naturalDispatch && typeof message.requestId === "string" && r.ID.test(message.requestId)) {
        void dispatch(message.instruction, message.requestId).catch(error => print(`\n${error.code ? `${error.code}: ` : ""}${error.message}\n`));
      }
      return;
    }
    if (message.type !== "event" || !Number.isSafeInteger(message.seq) || message.seq <= cursor) return;
    if (cursor && message.seq !== cursor + 1) { print("\n检测到输出缺口，重新获取快照。\n"); refreshHistory(true); }
    cursor = message.seq;
    options.onActivity?.(message);
    if (message.kind === "chat_activity") {
      options.onMetadata?.({ chatActivity: message.value });
      if (options.history && !message.value) refreshHistory();
    } else if (message.kind === "text") {
      if (options.onMessage) options.onMessage({ kind: "text", text: message.value });
      else print(message.value);
    }
    else if (message.kind === "tool") {
      if (options.onMessage) { options.onMessage({ kind: "tool", value: message.value }); return; }
      const label = message.value.name?.startsWith("mcp") ? "◇ MCP INVOKE" : message.value.state === "running" ? "↗ TOOL CALL" : "↙ TOOL RESULT";
      print(options.compact ? `\n\n**${label} · ${message.value.name}** [${message.value.state.toUpperCase()}]\n` : `\n[${message.value.name}: ${message.value.state}]\n`);
    }
    else if (message.kind === "report") {
      if (options.onMessage) options.onMessage({ kind: "report", value: message.value });
      else print(options.compact ? `\n\n**✓ GUARD REPORT · ${message.value.action}**\n${message.value.evidence}\n` : `\n[${message.value.action}] ${message.value.evidence}\n`);
    }
    else if (message.kind === "configuration") {
      if (options.compact) {
        print(`\nConfiguration updated: ${Object.keys(message.value).join(", ")}. Use /status for details.\n`);
        return;
      }
      const labels = { role: "角色", goal: "监督目标", responsibilities: "职责", completionCriteria: "完成条件", dispatchHooks: "自动派发事件" };
      for (const [key, value] of Object.entries(message.value)) {
        if (labels[key]) print(`\n${labels[key]}已更新：${Array.isArray(value) ? `\n${value.map(item => `- ${item}`).join("\n")}` : value}\n`);
      }
      print(setupRequired ? "配置已保存。输入「查看配置」可核对当前值。\n" : "新配置已保存，后续监督轮次将使用它。\n");
    } else if (message.kind === "error") {
      if (options.onMessage) options.onMessage({ kind: "error", text: message.value });
      else print(`\n${options.compact ? "Error: " : "错误："}${message.value}\n`);
    }
    else if (message.kind === "state") {
      const previousStatus = display.status;
      if (!readDisplay(message.value)) return;
      options.onMetadata?.(message.value);
      lastPhase = message.value.phase;
      if (typeof message.value.setupRequired === "boolean") setupRequired = message.value.setupRequired;
      const startedAfterWait = startPending && message.value.setupRequired === false;
      if (Object.hasOwn(message.value, "startPending")) startPending = message.value.startPending;
      if (startedAfterWait) print(`\n${startReceipt(message.value)}\n`);
      if (typeof message.value.canStartNewSupervision === "boolean") canStartNewSupervision = message.value.canStartNewSupervision;
      if (message.value.phase === "stopped") ended = true;
      changed();
      if (!options.onConnection && previousStatus !== display.status) print(options.configurationPanel ? `\nStatus: ${display.status}\n` : `\n状态：${display.status}\n`);
      if (options.history && !["thinking", "tool_running"].includes(lastPhase)) refreshHistory();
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
        if (closed || version !== ownerStream) return;
        if (message.type !== "disconnected") { event(message); return; }
        controller = false; ownerPeer = null; intentState.pending = undefined; changed();
        for (const requestId of combinedInputs.keys()) {
          const request = combinedInputs.get(requestId);
          showCombinedUpdate({ requestId, dispatch: "unknown" }, request);
        }
        print("\n主会话控制连接已断开，当前不能执行生命周期操作。\n");
      });
    }
    const response = await ownerPeer.request("viewer_attach", { guardToken: config.token, controlToken, block });
    controller = response.writable;
  }
  async function attach() {
    if (closed || connecting) return false;
    connecting = true;
    let waitingForAttach = false;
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
        await registerController().catch(() => {});
        const snapshot = readSnapshot();
        if (!snapshot) r.fail("STATE_UNAVAILABLE", "Open this Guard from the main Pi session to load its state.");
        show(snapshot); help();
        await refreshRecovery().catch(() => {});
        return true;
      }
      const version = ++stream;
      peer?.close();
      peer = r.connect(r.credentials(config), message => { if (version === stream) event(message); });
      waitingForAttach = true;
      // History viewers consume the snapshot only. An out-of-range cursor also
      // requests a snapshot without duplicate replay on older daemons.
      const response = await peer.request("attach", { after: options.history ? Number.MAX_SAFE_INTEGER : cursor, block });
      waitingForAttach = false;
      if (closed || version !== stream) return false;
      writable = response.writable; controlToken = response.controlToken; naturalDispatch = response.supportsDispatch === true;
      supportsObservationChat = response.supportsObservationChat === true;
      ended = response.snapshot.phase === "stopped";
      if (lost && (attachedOnce || attachFailures >= 3) && !ended && response.snapshot.generation === config.generation && response.snapshot.revision >= displayRevision) options.onConnection?.("Restored");
      attachedOnce = true; lost = false; attachFailures = 0;
      if (!options.history || response.snapshot.seq >= cursor) show(response.snapshot);
      if (options.history) cursor = Math.max(cursor, response.snapshot.seq);
      if (writable) {
        try { await registerController(response.controlToken); }
        catch (error) { controller = false; print(`\n生命周期控制未连接：${error.message}。请确认主会话扩展与 Guard 均已加载更新。\n`); }
      } else controller = false;
      if (!options.history) {
        if (response.gap) {
          print("\n输出游标已过期，显示当前会话公开摘要。\n");
          for (const item of response.snapshot.history || []) print(`\n${item.role}: ${item.text}\n`);
          cursor = response.snapshot.seq;
        } else for (const item of response.events) event(item);
      }
      cursor = Math.max(cursor, response.snapshot.seq);
      help(); clearInterval(ping); clearTimeout(reconnectTimer);
      ping = setInterval(() => {
        void peer.request("ping").then(snapshot => {
          const previous = display.status;
          if (!closed && !ended && version === stream && snapshot.seq >= cursor && readDisplay(snapshot)) {
            lastPhase = snapshot.phase;
            options.onMetadata?.(snapshot); changed();
            if (!options.compact && previous !== display.status) print(`\n状态：${display.status}；下次唤醒：${formatTime(snapshot.nextWakeAt)}。\n`);
          }
        }).catch(() => {});
        void refreshRecovery().catch(() => {});
      }, 5000);
      await refreshRecovery().catch(() => {});
      return true;
    } catch (error) {
      if (!options.onConnection || (!waitingForAttach && !ended)) print(`\n${error.message}\n`);
      else if (!closed) {
        const transient = error.message === "Guard IPC disconnected; request outcome may be unknown";
        if (ended) options.onConnection("Disconnected", error.message);
        else if (!transient || ++attachFailures === 3) {
          options.onConnection("Reconnecting", transient ? "Still waiting for Guard. Check its process if this continues." : error.message);
        }
      }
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
  async function refreshRecovery(force = false) {
    if (!controller || !ownerPeer || closed || reviewing) return;
    reviewing = true;
    try {
      const version = stream;
      const overview = await requestControl("review_deliveries");
      if (closed || version !== stream) return;
      const previousSettled = settledCount;
      settledCount = overview.settled;
      if (settledCount > (previousSettled || 0)) print(`\n已按目标历史核对 ${settledCount - (previousSettled || 0)} 条旧投递的结束证据。\n`);
      const previousKey = reviewKey;
      reviewKey = overview.key;
      changed();
      if (overview.count && (force || previousKey !== reviewKey)) {
        const items = overview.entries.map(entry => {
          const summary = entry.prompt?.split(/\r?\n/).find(line => line.trim());
          return `- ${entry.wakeId} · ${formatTime(entry.created)} · ${entry.receipt || entry.observedAt ? "已接收" : "接收未确认"}${summary ? ` · ${r.clean(summary, 140)}` : ""}`;
        });
        const remaining = overview.count > items.length ? `\n另有 ${overview.count - items.length} 条，可在「更多」查看。` : "";
        const next = overview.reviewing === overview.count ? "Guard 会继续核对断点。也可以选择「忽略旧投递」。" : "仍可继续观察。请选「忽略旧投递」或「继续处理旧投递」。";
        print(`\n${overview.count} 条旧投递的结果待核对。\n${items.join("\n")}${remaining}\n${next}\n`);
      } else if (force && !overview.count) print("\n当前 Guard 没有待核对的旧投递。\n");
    } finally { reviewing = false; }
  }
  async function control(action, language, intentScope) {
    const result = await requestControl(action, { intentScope });
    const status = result.snapshot?.status ?? result.status;
    const verb = { pause: "暂停", resume: "继续监督", stop: "停止", restart: "重启" }[action];
    const receipt = language === "en"
      ? result.phase === "starting" || result.startPending ? "Guard startup requested. Waiting for it to finish." : status ? `Guard status is ${status}.` : "Guard state is unavailable."
      : result.startPending ? startWaitMessage(result.startPending) : result.phase === "starting" ? `已请求${verb}。Guard 正在启动。` : status ? `已请求${verb}。当前状态 ${status}。` : "暂时无法读取 Guard 状态。";
    print(`\n${receipt}\n`);
    if (action === "stop") {
      ended = true; writable = false; clearInterval(ping); clearTimeout(reconnectTimer);
      options.onMetadata?.({ chatActivity: null });
      config = r.read(configFile) || config;
    }
    if (result.snapshot?.generation === config.generation) show(result.snapshot);
    if (action === "stop") help();
    await reconnectAfterControl(result);
  }
  async function reconnectAfterControl(result) {
    if (result.generation && result.generation !== config.generation) {
      const current = r.read(configFile);
      if (!current || current.guardId !== guardId || current.targetId !== targetId || current.generation !== result.generation || current.owner.instanceId !== ownerAuth.identity.ownerId) r.fail("INSTANCE_CHANGED", "Guard changed before the confirmed restart could reconnect");
      config = current; ownerAuth.identity.generation = current.generation;
      switchingGeneration = true;
      try {
        ended = false; writable = false; stream++; peer?.close(); clearInterval(ping); clearTimeout(reconnectTimer);
        const deadline = Date.now() + 12000;
        while (!closed && Date.now() < deadline) {
          if (await attach()) return;
          clearTimeout(reconnectTimer);
          await new Promise(resolve => setTimeout(resolve, 100));
        }
        if (ownerPeer && combinedInputs.size) await ownerPeer.request("viewer_control", { action: "cancel_dispatch", viewerDisconnected: true }).catch(() => {});
        print("\nGuard startup was requested. The viewer could not reconnect.\n");
      } finally { switchingGeneration = false; }
    }
  }
  async function dispatch(prompt, requestId = r.id()) {
    r.text(prompt, "指令");
    if (closed || !writable || !controller || !ownerPeer) r.fail("READ_ONLY", "只有已连接的可写 Guard 查看端可以手动派发。");
    const { state } = await ownerPeer.request("viewer_dispatch", { requestId, prompt }, 21000).catch(error => {
      if (error.code && error.code !== "GUARD_ERROR") throw error;
      return { state: "unknown" };
    });
    if (state === "observed" || state === "settled") print(`\nGuard 手动派发已被目标接收。投递编号 ${requestId}。\n`);
    else if (state === "discarded" || state === "proposed") print("\n目标状态发生变化，指令未发送。\n");
    else if (state === "acknowledged") print(`\n投递 ${requestId} 已由用户处置，旧指令保留在账本中。\n`);
    else print(`\nGuard 手动派发结果未确认。请核对目标会话，避免重复提交。投递编号 ${requestId}。\n`);
  }
  function showCombinedUpdate(update, request) {
    const changed = {};
    if (update.resume && update.resume !== request.resume) {
      request.resume = changed.resume = update.resume;
      changed.resumeCode = update.resumeCode;
      changed.resumeReason = update.resumeReason;
    }
    if (update.dispatch && update.dispatch !== request.dispatch) {
      request.dispatch = changed.dispatch = update.dispatch;
      changed.reason = update.reason;
    }
    const message = combinedReceipt(changed, request.locale);
    if (message) print(`\n${message}\n`);
    if (["received", "blocked", "cancelled", "unknown"].includes(request.dispatch) && combinedInputs.delete(update.requestId)) dispatchesChanged();
  }
  async function submitCombined(text, { locale }, intent) {
    const requestId = r.id();
    const request = { locale, updates: [], announced: false };
    combinedInputs.set(requestId, request);
    dispatchesChanged();
    try {
      const receipt = await (intent ? requestControl("intent_dispatch", { requestId, ...intent }) : requestControl("combined", { requestId, text }));
      request.announced = true;
      showCombinedUpdate({ ...receipt, requestId }, request);
      for (const update of request.updates) showCombinedUpdate(update, request);
      request.updates.length = 0;
      await reconnectAfterControl(receipt);
    } catch (error) {
      if (combinedInputs.delete(requestId)) dispatchesChanged();
      throw error;
    }
  }
  const setModel = async settings => {
    if (closed || !writable || !peer) r.fail("READ_ONLY", "请在已连接且可写的 Guard 查看端修改模型。");
    const result = await requestControl("model", { settings });
    config = { ...config, model: result.model, thinkingLevel: result.thinkingLevel };
    options.onMetadata?.(result);
    return result;
  };
  async function runIntent(proposal) {
    const { actions, language, scope } = proposal;
    const zh = language === "zh";
    const dispatch = (action, resume) => submitCombined(null, { locale: language }, {
      intentScope: scope, request: { prompt: action.prompt, waitForIdle: action.waitForIdle, resume, afterResume: resume },
    });
    if (actions.length === 2 && actions[0].type === "resume" && actions[1].type === "dispatch") {
      await dispatch(actions[1], true);
      return;
    }
    for (let index = 0; index < actions.length; index++) {
      const action = actions[index];
      try {
        const context = await requestControl("intent_context");
        if (context.scope !== scope) r.fail("STALE_INTENT", "The target or Guard changed. Request the remaining operation again.");
        switch (action.type) {
          case "resume": case "pause": case "stop": case "restart": await control(action.type, language, scope); break;
          case "start": {
            if (setupRequired) { await control("resume", language, scope); break; }
            if (!canStartNewSupervision) r.fail("ROUND_NOT_COMPLETED", "The previous round must complete before starting a new round.");
            await startRound(language);
            break;
          }
          case "check": {
            const result = await requestControl("check_status");
            const status = zh ? `目标状态 ${result.phase}` : `Target status is ${result.phase}.`;
            print(`\n${status}${result.detail ? `\n${result.detail}` : ""}${result.lastResult ? `\n${r.clean(result.lastResult, 1000)}` : ""}\n`);
            break;
          }
          case "status": await executeLine("/status"); break;
          case "model": {
            if (action.value) {
              await setModel(action.value);
              print(zh ? "\nGuard 模型已更新。\n" : "\nGuard model updated.\n");
            } else {
              if (!options.onChooseModel) r.fail("MODEL_PICKER_UNAVAILABLE", "The Guard model picker is unavailable.");
              await options.onChooseModel();
            }
            break;
          }
          case "configure": case "schedule": {
            if (!writable || !peer) r.fail("READ_ONLY", "Guard settings require a connected, writable Guard.");
            const result = await requestControl(action.type, { settings: action.values ?? action.value, intentScope: scope });
            if (result.snapshot) show(result.snapshot);
            print(zh ? "\n设置已保存。\n" : "\nGuard settings saved.\n");
            break;
          }
          case "dispatch": await dispatch(action, false); break;
          case "cancel_dispatch": {
            const result = await requestControl("cancel_dispatch");
            print(result.cancelled ? (zh ? "\n已取消尚未发送的指令。\n" : "\nPending dispatch cancelled.\n") : (zh ? "\n没有尚未发送的指令。\n" : "\nNo unsent dispatch to cancel.\n"));
            break;
          }
          case "deliveries": await refreshRecovery(true); break;
          case "resolve": await executeLine(`/resolve ${action.wakeId}${action.confirm ? " confirm" : ""}`); break;
          case "ignore_deliveries": case "continue_deliveries": {
            if (!proposal.reviewKey || reviewKey !== proposal.reviewKey) r.fail("REVIEW_REQUIRED", "Review the current delivery list before confirming this choice.");
            await chooseRecovery(action.type === "ignore_deliveries" ? "ignore" : "continue", language, scope);
            break;
          }
          case "close": if (options.closeOverlay) options.closeOverlay(); else detach(); break;
        }
      } catch (error) {
        const remaining = actions.length - index - 1;
        print(`\n${describeAction(action, language).split("\n")[0]} · ${r.clean(error.message, 220)}${remaining ? (zh ? `\n剩余 ${remaining} 项尚未执行。` : `\n${remaining} remaining operation(s) were not submitted.`) : ""}\n`);
        break;
      }
    }
  }
  async function handleIntent(text) {
    const context = await requestControl("intent_context");
    const generation = config.generation;
    const connection = ownerPeer;
    const settingsKey = current => r.hash(JSON.stringify([current.role, current.goal, current.responsibilities, current.completionCriteria, current.schedule, current.model, current.thinkingLevel, current.goalMode, current.dispatchHooks]));
    const pending = intentState.pending;
    const currentSettings = settingsKey(context);
    const previous = pending?.scope === context.scope && pending.settingsKey === currentSettings && (!pending.usesDeliveryReview || pending.reviewKey === reviewKey) ? pending : undefined;
    intentState.pending = undefined;
    const configForModel = r.read(configFile);
    if (!configForModel || configForModel.generation !== generation) r.fail("INSTANCE_CHANGED", "Guard changed. Reopen its chat.");
    let decision;
    try {
      decision = await interpret(configForModel, { userInput: text, recentConversation: intentState.recentTurns, guard: context,
        pending: previous && { id: previous.id, description: previous.description, actions: previous.actions } });
    } catch (error) {
      if (!closed) print(`\nGuard could not interpret the message. Slash commands are still available. ${r.clean(error.message, 180)}\n`);
      return;
    }
    if (closed) return;
    if (generation !== config.generation || connection !== ownerPeer) r.fail("STALE_INTENT", "The Guard connection changed. Request the operation again.");
    const remember = (message = "") => {
      intentState.recentTurns.push({ user: r.clean(text, 800), guard: r.clean(message, 800) });
      if (intentState.recentTurns.length > 4) intentState.recentTurns.shift();
    };
    if (decision.kind === "confirm") {
      if (!previous || decision.proposalId !== previous.id) { print("\nThere is no matching Guard operation to confirm.\n"); return; }
      const latest = await requestControl("intent_context");
      if (latest.scope !== previous.scope || settingsKey(latest) !== previous.settingsKey || previous.usesDeliveryReview && previous.reviewKey !== reviewKey) r.fail("STALE_INTENT", "The target or Guard settings changed. Request the operation again.");
      remember("User confirmed the displayed Guard settings.");
      await runIntent(previous);
      return;
    }
    if (decision.kind === "cancel") {
      const message = decision.message || "No operation was submitted.";
      remember(message); print(`\n${message}\n`);
      return;
    }
    if (decision.kind === "propose") {
      const usesDeliveryReview = decision.actions.some(action => action.type === "ignore_deliveries" || action.type === "continue_deliveries");
      if (usesDeliveryReview) {
        await refreshRecovery(true);
        if (!reviewKey) { remember("No old deliveries were available for this operation."); return; }
      }
      const latest = await requestControl("intent_context");
      if (latest.scope !== context.scope) r.fail("STALE_INTENT", "The target changed. Request the operation again.");
      const settingsChange = decision.actions.some(action => action.type === "configure" || action.type === "schedule" || action.type === "model" && action.value);
      if (!settingsChange) {
        remember(decision.message);
        await runIntent({ ...decision, scope: context.scope, reviewKey });
        return;
      }
      if (settingsKey(latest) !== currentSettings) r.fail("STALE_INTENT", "The Guard settings changed. Request the operation again.");
      const steps = decision.actions.map((action, index) => `${index + 1}. ${describeAction(action, decision.language)}`).join("\n");
      const zh = decision.language === "zh";
      const description = `${decision.message ? `${decision.message}\n` : ""}Guard ${r.clean(context.guardName, 100)}\n${steps}\n${zh ? "确认执行这些操作吗？" : "Would you like me to carry out these operations?"}`;
      if (description.length > 10000) r.fail("PROPOSAL_TOO_LONG", "This proposal is too long to show in chat. Split it into smaller requests.");
      intentState.pending = { ...decision, id: r.id(), scope: context.scope, settingsKey: currentSettings, usesDeliveryReview, reviewKey, description };
      remember(description);
      print(`\n${description}\n`);
      return;
    }
    remember(decision.message);
    if (decision.message) print(`\n${decision.message}\n`);
    else if (writable && peer && supportsObservationChat) return peer.request("chat", { text, observationOnly: true });
    else print("\nGuard chat history is unavailable. You can still request a status check.\n");
  }
  async function chooseRecovery(choice, language, intentScope) {
    if (!reviewKey) r.fail("REVIEW_REQUIRED", "Review the old deliveries first.");
    const { count } = await requestControl("choose_delivery_recovery", { reviewKey, choice, intentScope });
    const message = language === "en"
      ? choice === "ignore" ? `Stopped tracking ${count} old delivery record(s). Outcomes remain unknown.` : `Requested a review of ${count} old delivery record(s).`
      : choice === "ignore" ? `已停止追踪 ${count} 条旧投递，记录和未知结果保留。` : `已请求 Guard 继续核对 ${count} 条旧投递。`;
    print(`\n${message}\n`);
    await refreshRecovery().catch(() => {});
  }
  async function startRound(language) {
    if (!writable && ended && controller) await control("restart", language);
    if (!writable) r.fail("READ_ONLY", "A writable Guard chat is required to start a new round.");
    const result = await requestControl("start_new_supervision");
    if (result.snapshot) show(result.snapshot);
    const time = result.snapshot?.nextWakeAt ? formatTime(result.snapshot.nextWakeAt) : language === "en" ? "on target events" : "按目标事件";
    print(language === "en" ? `\nStarted a new round. Next check ${time}.\n` : `\n已开始新一轮监督。下次检查：${time}。\n`);
  }
  let inputQueue = Promise.resolve();
  async function executeLine(line) {
    const text = line.trim();
    if (!text || closed) return;
    if (interpret && !text.startsWith("/")) return handleIntent(text);
    if (text === "/detach" || text === "/guard detach") { detach(); return; }
    if (text === "/guard back" || text === "/back") { if (options.input === false) detach(); else await navigation.back(config.targetBlock); return; }
    const instruction = /^(?:\/send(?=\s|$)|(?:请)?(?:把以下指令)?发给目标会话[：:])[ \t]*(?:\r?\n)?([\s\S]*)$/.exec(line.trimStart());
    if (instruction) { await dispatch(instruction[1]); return; }
    if (text === "/cancel-dispatch") {
      const { cancelled } = await requestControl("cancel_dispatch");
      if (!cancelled) print("\nNo unsent dispatch to cancel.\n");
      return;
    }
    const combined = combinedRequest(text);
    if (combined) { await submitCombined(text, combined); return; }
    if (/^(?:\/check|立即检查)[。.!！]?$/.test(text)) {
      const result = controller ? await requestControl("check_status") : writable ? await peer.request("check") : null;
      if (!result) r.fail("READ_ONLY", "当前连接不能检查目标会话。");
      const reason = result.detail || { idle: "目标会话当前空闲", running: "目标会话正在运行", closed: "目标会话已关闭", stopped: "目标会话已停止", waiting_user: "目标会话正在等待用户" }[result.phase];
      print(`\n${reason || "已检查目标会话"}。${result.lastResult ? `\n最近公开结果：${r.clean(result.lastResult, 1000)}` : ""}\n`);
      return;
    }
    if (canStartNewSupervision && /^(?:\/start|(?:请\s*)?(?:开始|启动)新一轮(?:监督)?|(?:please\s+)?start (?:a )?new (?:round of )?supervision)[。.!！]?$/i.test(text)) {
      await startRound();
      return;
    }
    if (/^(?:\/review-deliveries|核对旧投递)[。.!！]?$/.test(text)) { await refreshRecovery(true); return; }
    const choice = /^(?:忽略旧投递|ignore old deliveries)[。.!！]?$/i.test(text) ? "ignore" : /^(?:继续处理旧投递|continue processing old deliveries)[。.!！]?$/i.test(text) ? "continue" : null;
    if (choice) { await chooseRecovery(choice); return; }
    if (text === "/deliveries") {
      const { count, entries } = await requestControl("deliveries");
      if (!count) print("\n当前 Guard 没有未确认的投递。\n");
      else {
        print(`\n未确认的投递：${count} 条${count > entries.length ? `，以下为最近 ${entries.length} 条` : ""}。\n`);
        for (const entry of entries) showDelivery(entry);
        print("\n使用 /resolve <投递编号> 核对并处置指定投递，或用 /clean 停止追踪全部旧投递。\n");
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
    if (/^\/clean(?:\s|$)/.test(text)) {
      if (text !== "/clean") r.fail("INVALID_INPUT", "Usage: /clean");
      const { count } = await requestControl("clean_deliveries");
      if (!count) {
        print(options.compact ? "\nNo unconfirmed deliveries for this Guard.\n" : "\n当前 Guard 没有未确认的投递。\n");
        return;
      }
      const message = options.compact
        ? `Closed ${count} unconfirmed ${count === 1 ? "delivery" : "deliveries"}. Outcomes remain unknown and the records are kept. Use /resume or /restart to continue.`
        : `已停止追踪 ${count} 条旧投递。账本保留，结果仍未确认。可用 /resume 或 /restart 继续。`;
      print(`\n${message}\n`);
      return;
    }
    const resume = /^(?:请\s*)?继续监督[。.!！]?$|^(?:please\s+)?continue (?:supervision|monitoring)[.!]?$/i.test(text) || initialStartRequest(text);
    if (resume && !setupRequired) { await control("resume"); return; }
    const action = lifecycleAction(text);
    if (action) { await control(action); return; }
    if (/^(?:\/status|查看(?:监督)?配置)[。!]?$/.test(text)) {
      const current = r.read(configFile);
      if (current?.generation !== config.generation) r.fail("INSTANCE_CHANGED", "Guard 已换代，请重新打开会话。");
      const state = r.read(path.join(r.location(targetId, guardId), "state.json"));
      const stopped = state && (state.spawnFailed === true || r.alive(state.process) === false);
      const snapshot = stopped ? readSnapshot() : await peer?.request("inspect");
      if (!snapshot?.status) r.fail("DISCONNECTED", "当前无法读取 Guard，请等待重连。");
      const { status } = snapshot;
      print(options.compact ? `\nGuard ${snapshot.name} · ${status}\n` : `\nGuard ${snapshot.name} · ${status} · 下次唤醒：${formatTime(snapshot.nextWakeAt)}\n`);
      if (snapshot.error) print(`${options.compact ? "Error: " : "错误："}${snapshot.error}\n`);
      showConfiguration(snapshot);
      if (snapshot.setupRequired && snapshot.phase !== "stopped") showSetup(snapshot);
      return;
    }
    if (setupRequired && resume && !writable && ended && controller) {
      await control(r.missingSupervisionFields(r.read(configFile) || config).length ? "restart" : "resume");
      return;
    }
    if (!writable) r.fail("READ_ONLY", "当前查看端不可聊天。持有控制权时可发送「继续监督」。");
    if (setupRequired && resume) {
      await control("resume");
      return;
    }
    if (text.startsWith("/schedule ") || text.startsWith("/configure ")) {
      const split = text.indexOf(" ");
      const { snapshot, ...result } = await requestControl(text.slice(1, split), { settings: JSON.parse(text.slice(split + 1)) });
      if (snapshot) show(snapshot);
      print(`\n${JSON.stringify(result)}\n`); return;
    }
    if (interpret) r.fail("UNKNOWN_COMMAND", "Unknown Guard command. Use the command menu or describe the operation in chat.");
    await peer.request("chat", { text, supportsDispatch: naturalDispatch && controller });
    print(options.compact ? "\nMessage received; Guard will process it in order.\n" : "\n消息已接收，将由 Guard 按顺序处理。\n");
  }
  const submit = line => {
    const operation = inputQueue.then(async () => {
      if (line.trim().startsWith("/")) intentState.pending = undefined;
      return executeLine(line);
    });
    inputQueue = operation.catch(error => {
      const reason = error.code ? `${error.code}: ${error.message}` : `${error.message}。请先查看当前状态。`;
      print(`\n${reason}\n`);
    });
    return operation;
  };
  input?.on("line", line => { void submit(line).catch(() => {}); });
  input?.on("close", detach);
  if (options.input !== false) for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, detach);
  options.signal?.addEventListener("abort", detach, { once: true });
  if (options.signal?.aborted) detach();
  await attach();
  const clearIntent = () => {
    const hadProposal = Boolean(intentState.pending);
    intentState.pending = undefined;
    return hadProposal;
  };
  return { submit, setModel, clearIntent, close: detach };
}
if (require.main === module) main().catch(error => { console.error(r.clean(error.message)); process.exitCode = 1; });
module.exports = { main };
