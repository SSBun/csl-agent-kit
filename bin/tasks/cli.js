"use strict";

const fs = require("node:fs");
const { actions } = require("./lifecycle.js");
const { store } = require("./store.js");

const help = `Usage: csl-agent-kit tasks --workspace <existing-directory> <command>
  init                                  Initialize structured storage without importing Markdown
  list task [--proposal <id>]
  assign|unassign task <id> <json-file>  Change ownership using expected and expectedOwnershipRevision (defaults to 0)
  history task <id>                     Inspect the validated event log
  show task <id>                        Read current metadata
  context task <id>                     Include the plan
  record task <id>                      Expand context with events, previous plans and review rounds
  progress task <id> <json-file>        Report cumulative step progress (nodeId, planRevision, generation, attempt and completed or milestoneIds or summary)
  progress-history task <id> [json-file] Read progress history (nodeId, planRevision, generation, before, limit)
  describe task <id> <json-file>        Update background, references, deliverables or summary
  create task <id> <json-file>          Create with steps or graph. Empty steps require atomicReason. Each local node requires tracking (none/count/milestone/open).
  revise task <id> <json-file>          Replace task plan
  link task <id> <json-file>            Attach an execution reference
  report task <id> <json-file>          Process registered feedback (expected, runId, evidence, optional dispositions and affectedTargetIds)
  complete task <id> <json-file>        Close with expected and optional dispositions. Only for a failed attempt without feedback, supply unavailable (reason and owner checks).
  ${actions.filter(a => !["describe", "complete", "report"].includes(a)).join("|")} task <id> <json-file>
  recover                               Finish an interrupted commit
Lifecycle updates require expected (current version). Use - for JSON on stdin. Existing Markdown is ignored.`;

function runCli(args) {
  if (!args.length || args.includes("--help")) { console.log(help); return 0; }
  const [flag, workspace, command, kind, key, input] = args;
  if (flag === "--workspace" && workspace && command === "list" && kind === "task" && key === "--proposal" && input && args.length === 6) {
    return print(store(workspace, command, kind, undefined, { proposalId: input }));
  }
  const valid = flag === "--workspace" && workspace && (
    (["init", "recover"].includes(command) && args.length === 3) ||
    (kind === "task" && (
      (command === "list" && args.length === 4) ||
      (command === "progress-history" && [5, 6].includes(args.length)) ||
      (["record", "context", "show", "history"].includes(command) && args.length === 5) ||
      (["create", "revise", "link", "assign", "unassign", "progress", ...actions].includes(command) && args.length === 6))));
  if (!valid) { console.error(help); return 2; }
  const body = input === undefined ? undefined : JSON.parse(fs.readFileSync(input === "-" ? 0 : input, "utf8"));
  console.log(JSON.stringify(store(workspace, command, kind, key, body), null, 2));
  return 0;
}
function print(data) {
  console.log(JSON.stringify(data, null, 2));
  return 0;
}
function runProposals(args) {
  const usage = `Usage: csl-agent-kit proposals [--workspace <directory>] <command>
  list | search <text> [--tag <tag>]... [--status <state>] [--active]
  recover                              Finish an interrupted proposal write
  tags | show <id> [--version <n>] | context <id> | history <id>
  create|revise <id> <json-file|->    title, body, tags, summary, resources, status; expected on revision`;
  if (!args.length || args.includes("--help")) { console.log(usage); return 0; }
  const workspace = args[0] === "--workspace" ? args.splice(0, 2)[1] : process.cwd();
  if (!workspace) throw new Error(usage);
  const [command, key, arg] = args;
  if (command === "recover" && args.length === 1) return print(store(workspace, "recover", "proposal"));
  if (command === "show" && args.length === 4 && arg === "--version") return print(store(workspace, "version", "proposal", key, Number(args[3])));
  if (command === "tags" && args.length === 1) {
    const counts = new Map();
    for (const p of store(workspace, "list", "proposal")) for (const tag of p.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    return print(Object.fromEntries([...counts].sort()));
  }
  if (command === "list" || command === "search") {
    const tags = [], options = {};
    if (command === "search") {
      if (!key?.trim()) throw new Error(usage);
      options.query = key;
    }
    for (let i = command === "search" ? 2 : 1; i < args.length; i++) {
      if (args[i] === "--tag" && args[i + 1]) tags.push(args[++i]);
      else if (args[i] === "--status" && args[i + 1]) options.status = args[++i];
      else if (args[i] === "--active") options.active = true;
      else throw new Error(usage);
    }
    return print(store(workspace, "list", "proposal", tags.length ? tags.join(",") : undefined, options));
  }
  if (["history", "show", "context"].includes(command) && args.length === 2) return print(store(workspace, command, "proposal", key));
  if (["create", "revise"].includes(command) && args.length === 3) {
    const body = JSON.parse(fs.readFileSync(arg === "-" ? 0 : arg, "utf8"));
    return print(store(workspace, command, "proposal", key, body));
  }
  throw new Error(usage);
}
module.exports = { runCli, runProposals };
