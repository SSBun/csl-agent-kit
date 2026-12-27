"use strict";

const { check, fields, id, text, digest, encode } = require("./model.js");
const evidence = require("../../skills/meta/task-core-lib/shared/lib/workspace-evidence.js");
const actions = ["start", "pause", "block", "cancel", "reopen", "node", "note", "result", "require-review", "assess", "report", "verify", "complete", "adopt", "integrate", "reset", "describe"];

function topology(plan) {
  if (plan.graph) return plan.graph;
  const nodes = plan.steps;
  return { nodes, edges: nodes.slice(1).map((node, i) => ({ from: nodes[i].id, to: node.id, kind: "after" })) };
}
function view(task, plan, child, enabled = true) {
  const { nodes, edges } = topology(plan);
  const parents = new Map(nodes.map(n => [n.id, []]));
  for (const edge of edges) parents.get(edge.to).push(edge.from);
  const rows = nodes.map(node => {
    if (node.taskId) {
      const ref = child(node.taskId);
      return { ...node, title: ref.title, status: ref.status, reason: ref.reason, version: ref.version };
    }
    const state = Object.hasOwn(task.states ?? {}, node.id) ? task.states[node.id] : {};
    const checkpoint = Object.hasOwn(task.checkpoints ?? {}, node.id) ? { checkpoint: task.checkpoints[node.id] } : {};
    return { ...node, title: node.description, status: "pending", ...state, ...checkpoint };
  });
  const byId = new Map(rows.map(row => [row.id, row]));
  const ready = [];
  for (const row of rows) {
    const waiting = parents.get(row.id).filter(key => byId.get(key).status !== "completed");
    if (waiting.length) row.waitingFor = waiting;
    if (!waiting.length && row.status === "pending" && enabled && task.status === "in_progress") {
      row.status = "ready";
      ready.push(row.id);
    }
    if (waiting.length && row.status === "pending") row.reason = `Waiting for ${waiting.join(", ")}`;
  }
  return { nodes: rows, edges, ready, progress: { total: rows.length, completed: rows.filter(n => n.status === "completed").length } };
}
function invalidate(task) {
  if (task.review?.feedback) task.reports = [...task.reports ?? [], task.review.feedback];
  if (task.required === false) delete task.required;
  delete task.review;
  delete task.verification;
  delete task.completedAt;
}
function reset(task) {
  invalidate(task);
  task.states = {};
  task.results = {};
  delete task.integration;
  delete task.deliverables;
  delete task.summary;
  delete task.childVersions;
  delete task.checkpointGeneration;
  delete task.checkpoints;
}
function capture(workspace, files) {
  check(Array.isArray(files) && new Set(files).size === files.length, "Expected distinct workspace files");
  return [...files].sort().map(file => {
    const entry = evidence.resolveEntry(workspace, file);
    const sha256 = evidence.digestFile(entry);
    try { return { file, sha256, git: evidence.gitIdentity(workspace, file) }; }
    catch (error) {
      if (!/not a git repository/i.test(String(error.stderr))) throw error;
      return { file, sha256 };
    }
  });
}
function gates(task, nodes) {
  check(nodes.every(n => n.status === "completed" && !n.waitingFor), "Unfinished nodes");
  check(task.targets.every(t => Object.hasOwn(task.results ?? {}, t.id)), "Missing target evidence");
  if (nodes.some(n => n.taskId)) text(task.integration);
}
function updateLedger(task, report) {
  const prior = task.reviewLedger ?? { entries: [], pass: 0, nextFinding: 1 };
  const open = new Map(prior.entries.map(item => [item.id, item]));
  const accounted = new Set(report.previous.flatMap(line => line.match(/\bTR-[1-9]\d*\b/g) ?? []));
  for (const key of open.keys()) check(accounted.has(key), `Missing disposition for ${key}`);
  let nextFinding = prior.nextFinding;
  const seen = new Set();
  const entries = report.findings.map(finding => {
    const key = finding.match(/\bTR-[1-9]\d*\b/)?.[0];
    check(key && !seen.has(key), "Each finding needs a unique TR-ID");
    if (!open.has(key)) {
      check(key === `TR-${nextFinding}`, `Next unused finding is TR-${nextFinding}`);
      nextFinding++;
    }
    seen.add(key);
    return { id: key, finding, firstPass: open.get(key)?.firstPass ?? prior.pass + 1 };
  });
  task.reviewLedger = { entries, pass: prior.pass + 1, nextFinding };
}
function verifyReview(workspace, task) {
  const review = task.review;
  check(review && review.planRevision === task.planRevision, "Stale assessment");
  evidence.verifyAccess(workspace, review.files);
  if (review.extra) evidence.verifyAccess(workspace, review.extra);
}
function transition(workspace, task, action, input, context) {
  const { nodes } = context;
  const { status, updatedAt: at } = task;
  const from = (...states) => check(states.includes(status), `Cannot ${action} from ${status}`);
  const args = (...names) => fields(input, ["expected", ...names]);
  const note = (kind, value) => {
    text(value);
    task.notes = [...task.notes ?? [], { at, kind, text: value, planRevision: task.planRevision }];
  };
  // Exempt tasks stay editable. A new result or scope needs a new decision.
  if (status === "in_progress" && task.review && ["node", "describe", "note", "result", "integrate", "assess"].includes(action)) invalidate(task);
  if (action === "require-review") {
    args("reason"); from("pending", "in_progress", "paused", "blocked", "in_review");
    check(!task.required, "Independent review already required");
    note("decision", input.reason);
    invalidate(task);
    task.required = true;
    if (status === "in_review") task.status = "in_progress";
  } else if (action === "start") {
    args(); from("pending", "paused", "blocked");
    task.status = "in_progress";
    task.startedAt ??= at;
    // Return interrupted work to the resolver. Never replay provider side effects.
    for (const [key, state] of Object.entries(task.states ?? {})) {
      if (state.pausedByTask) delete task.states[key];
    }
    delete task.reason;
  } else if (["pause", "cancel", "block"].includes(action)) {
    args("reason"); from("pending", "in_progress", "in_review", "paused", "blocked");
    note(action, input.reason);
    task.reason = input.reason;
    task.status = { pause: "paused", cancel: "cancelled", block: "blocked" }[action];
    invalidate(task);
    for (const state of Object.values(task.states ?? {})) {
      if (state.status === "in_progress") Object.assign(state, { status: "paused", pausedByTask: true });
    }
  } else if (action === "reopen" || action === "reset") {
    args("reason", ...(action === "reopen" ? ["goalRepair"] : []));
    if (action === "reopen") from("completed", "cancelled");
    else from("in_review", "in_progress", "blocked", "paused");
    note(action, input.reason);
    if (input.goalRepair !== undefined) {
      check(input.goalRepair === true && status === "completed" && task.required && task.review?.status === "passed" &&
        task.verification?.status === "passed", "Goal repair requires an independently verified task");
      verifyReview(workspace, task);
      // Preserve work and checkpoints, but require fresh acceptance for every target.
      invalidate(task);
      task.results = {};
      delete task.summary;
      delete task.integration;
      // Commit the repair and restart together. No pending state can escape on crash.
      task.status = "in_progress";
    } else {
      reset(task);
      delete task.inputs;
      task.status = "pending";
    }
    delete task.reason;
  } else if (action === "node") {
    args("nodeId", "status", "reason", "result"); from("in_progress");
    const node = nodes.find(row => row.id === input.nodeId);
    check(node && !node.taskId && !node.waitingFor, "Not an eligible local step");
    const state = { status: input.status, startedAt: node.startedAt ?? at };
    if (input.status === "pending") {
      check(["blocked", "paused"].includes(node.status), "Only paused or blocked nodes can be released");
      text(input.reason);
      note("release", `${node.id} — ${input.reason}`);
      delete task.states[node.id];
      return;
    }
    if (input.status === "in_progress") {
      check(node.status === "ready", "Node not ready");
      if (node.tracking) task.checkpointGeneration ??= task.version;
    } else if (input.status === "completed") {
      check(node.status === "in_progress", "Start the node first");
      text(input.result); state.result = input.result; state.finishedAt = at;
    } else {
      check(["blocked", "paused"].includes(input.status) && ["ready", "in_progress"].includes(node.status), "Invalid node transition");
      text(input.reason); state.reason = input.reason;
    }
    task.states = { ...task.states, [node.id]: state };
    task.results = {};
    delete task.integration;
  } else if (action === "describe") {
    args("background", "references", "deliverables", "summary"); from("in_progress");
    const keys = Object.keys(input).filter(k => k !== "expected");
    check(keys.length, "No record fields supplied");
    if (keys.includes("deliverables")) task.results = {};
    for (const key of keys) task[key] = input[key];
  } else if (action === "note") {
    args("kind", "text", "id", "reason", "source", "supersedes"); from("in_progress", "paused", "blocked");
    check(["decision", "progress", "plan", "summary"].includes(input.kind), "Invalid note type");
    if (input.kind !== "decision") args("kind", "text");
    if (input.kind === "summary" && task.createdAt) {
      text(input.text); task.summary = input.text;
      return;
    }
    if (input.kind === "decision" && Object.keys(input).some(k => !["expected", "kind", "text"].includes(k))) {
      id(input.id); text(input.reason); text(input.source);
      const decisions = (task.notes ?? []).filter(n => n.kind === "decision" && n.id);
      check(!decisions.some(n => n.id === input.id), "Duplicate decision");
      if (input.supersedes !== undefined) check(decisions.some(n => n.id === input.supersedes), "Unknown prior decision");
      note(input.kind, input.text);
      Object.assign(task.notes.at(-1), { id: input.id, reason: input.reason, source: input.source, supersedes: input.supersedes });
    } else note(input.kind, input.text);
  } else if (action === "result" || action === "integrate") {
    if (action === "result") args("targetId", "evidence");
    else args("evidence");
    from("in_progress");
    check(nodes.every(n => n.status === "completed"), "Finish nodes first");
    if (action === "integrate") { text(input.evidence); task.integration = input.evidence; }
    else {
      check(task.targets.some(t => t.id === input.targetId), "Unknown target");
      task.results = { ...task.results, [input.targetId]: input.evidence };
    }
  } else if (action === "assess") {
    args("required", "reason", "files"); from("in_progress"); gates(task, nodes);
    text(input.reason);
    const { required } = input;
    check(typeof required === "boolean", "Expected a boolean review decision");
    check(!task.required || required, "Independent review is still required");
    const scopeFiles = input.files ?? [];
    check(Array.isArray(scopeFiles), "Expected files");
    for (const d of task.deliverables ?? []) if (d.path) check(scopeFiles.includes(d.path), `Missing deliverable in review scope: ${d.path}`);
    const files = capture(workspace, scopeFiles);
    check(!required || files.length, "Independent review requires a snapshot");
    task.required = required;
    const fingerprint = digest(encode({ task, files }));
    task.review = { reason: input.reason, status: required ? "required" : "not_required", files,
      planRevision: task.planRevision, fingerprint, snapshot: `snapshot:${task.id}:${fingerprint}` };
    if (required) task.status = "in_review";
  } else if (action === "feedback" || action === "report") {
    if (action === "feedback") args("report");
    else args("runId", "evidence");
    from("in_review");
    const review = task.review;
    const r = action === "feedback" ? input.report : review.feedback;
    verifyReview(workspace, task);
    check(review.status === "required" && r?.taskId === task.id && r.fingerprint === review.fingerprint && r.snapshot === review.snapshot &&
      r.mode === "independent subagent" && JSON.stringify(r.files) === JSON.stringify(review.files.map(f => f.file)), "Review identity mismatch");
    for (const key of ["runId", "model", "checks", "authorEvidence", "limits"]) text(r[key]);
    for (const key of ["findings", "risks", "previous"]) { check(Array.isArray(r[key]), "Invalid review"); r[key].forEach(text); }
    check(!task.reports?.some(old => old.runId === r.runId), "Duplicate review");
    evidence.verifyAccess(workspace, r.workspaceEvidence);
    check(r.findings.length ? r.outcome === "findings" : r.outcome === "no blocking findings", "Incomplete report");
    if (action === "feedback") {
      check(!review.feedback, "Pending feedback already registered");
      updateLedger(task, r);
      review.feedback = r;
      return;
    }
    check(input.runId === r.runId, "Wrong feedback run");
    note("review", input.evidence);
    delete review.feedback;
    task.reports = [...task.reports ?? [], r];
    if (r.findings.length) { invalidate(task); task.status = "in_progress"; task.results = {}; delete task.summary; delete task.integration; }
    else { review.status = "passed"; review.extra = r.workspaceEvidence; }
  } else if (action === "verify" || action === "complete") {
    from("in_review", "in_progress"); gates(task, nodes); verifyReview(workspace, task);
    if (status === "in_progress") check(task.required === false && task.review.status === "not_required", "Missing exemption");
    else check(task.review.status === "passed", "Review not passed");
    if (action === "verify") {
      args("evidence", "checks", "limitations"); text(input.evidence);
      task.verification = { status: "passed", evidence: input.evidence, at, checks: input.checks, limitations: input.limitations };
    } else {
      args(); check(task.verification?.status === "passed", "Final verification required");
      task.status = "completed"; task.completedAt = at;
    }
  } else throw new Error("Unsupported action");
  if (["node", "result", "integrate", "assess"].includes(action)) {
    task.childVersions = Object.fromEntries(nodes.filter(n => n.taskId && n.status === "completed").map(n => [n.taskId, n.version]));
  }
}
module.exports = { actions, transition, view, reset, verifyReview };
