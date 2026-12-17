"use strict";

const fs = require("node:fs");
const { actions } = require("./lifecycle.js");
const { store } = require("./store.js");

const help = `Usage: csl-agent-kit tasks --workspace <existing-directory> <command>
  init                                  Initialize structured storage without importing Markdown
  list task [--proposal <id>] | list proposal [tag,tag]
  assign|unassign task <id> <json-file>  Change ownership using expected and expectedOwnershipRevision (defaults to 0)
  history <task|proposal> <id>          Inspect the validated event log
  show <task|proposal> <id>             Read current metadata
  context <task|proposal> <id>          Include the plan or linked tasks
  record task <id>                      Expand context with events, previous plans and review rounds
  checkpoint task <id> <json-file>      Save verified progress for an active tracked step
  checkpoints task <id> [json-file]     Read a page of checkpoint history (nodeId, planRevision, generation, before, limit)
  describe task <id> <json-file>        Update background, references, deliverables or summary
  create <task|proposal> <id> <json-file>  Create a task or proposal (title, tags, body)
  revise <task|proposal> <id> <json-file>  Replace task plan or patch proposal
  link task <id> <json-file>            Attach an execution reference
  list topic | context topic <id>       Read legacy topics
  ${actions.filter(a => a !== "adopt").join("|")} task <id> <json-file>
  migrate scan|preview                  Inspect legacy Markdown without importing
  migrate apply <id> <preview-hash>     Import a verified snapshot without replacing files
  migrate status|resume|verify|rollback <id>
  recover                               Finish an interrupted commit
All updates require expected (current version). Use - for JSON on stdin. Existing Markdown is ignored.`;

function runCli(args) {
  if (!args.length || args.includes("--help")) { console.log(help); return 0; }
  const [flag, workspace, command, kind, key, input] = args;
  if (flag === "--workspace" && workspace && command === "migrate" && args.length >= 4 && args.length <= 6) {
    console.log(JSON.stringify(require("./migrate.js").migrate(workspace, kind, key, input), null, 2));
    return 0;
  }
  if (flag === "--workspace" && workspace && command === "list" && kind === "task" && key === "--proposal" && input && args.length === 6) {
    return print(store(workspace, command, kind, undefined, { proposalId: input }));
  }
  const valid = flag === "--workspace" && workspace && (
    (["init", "recover"].includes(command) && args.length === 3) ||
    (["task", "proposal", "topic"].includes(kind) && (
      (command === "list" && (args.length === 4 || (kind !== "topic" && args.length === 5))) ||
      (kind === "task" && command === "checkpoints" && (args.length === 5 || args.length === 6)) ||
      (kind === "task" && command === "record" && args.length === 5) ||
      (["context", "show", "history"].includes(command) && args.length === 5) ||
      (kind !== "topic" && (["create", "revise"].includes(command) || (kind === "task" && ["link", "assign", "unassign", "checkpoint", ...actions].includes(command))) && args.length === 6))));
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
  tags | show <id> [--version <n>] | context <id> | history <id>
  create|revise <id> <json-file|->    title, body, tags, summary, resources, status; expected on revision
  migrate-topics preview | migrate-topics apply|verify <preview-hash>`;
  if (!args.length || args.includes("--help")) { console.log(usage); return 0; }
  const workspace = args[0] === "--workspace" ? args.splice(0, 2)[1] : process.cwd();
  if (!workspace) throw new Error(usage);
  const [command, key, arg] = args;
  if (command === "migrate-topics" && args.length === (key === "preview" ? 2 : 3)) return print(store(workspace, command, "proposal", key, arg));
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
  if (["create", "revise", "history", "show", "context"].includes(command)) return runCli(["--workspace", workspace, command, "proposal", ...args.slice(1)]);
  throw new Error(usage);
}
module.exports = { runCli, runProposals };
