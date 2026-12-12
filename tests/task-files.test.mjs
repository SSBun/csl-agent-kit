import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const taskDir = path.join(root, "tasks", "tasks");
const artifactDir = path.join(root, "tasks", "artifacts");
const skillsDir = path.join(root, "skills");
const cslTasksDir = path.join(root, "skills", "meta");
const cslTasksSharedDir = path.join(cslTasksDir, "task-core-lib", "shared");
const require = createRequire(import.meta.url);
const { checkTaskIndex } = require(path.join(cslTasksSharedDir, "lib", "task-core.js"));

function readMarkdown(dir) {
  return new Map(readdirSync(dir)
    .filter((file) => file.endsWith(".md"))
    .map((file) => [file, readFileSync(path.join(dir, file), "utf8")]));
}

function readReviewReports(dir) {
  const reports = new Map();
  for (const taskId of readdirSync(dir)) {
    const report = path.join(dir, taskId, "reports", "adversarial-review.md");
    if (existsSync(report)) reports.set(taskId, readFileSync(report, "utf8"));
  }
  return reports;
}

function writeTaskIndexFixture(t, { entry, status = "Status: In Progress (2026-07-29 13:43)", legacyEntry = "" }) {
  const workspace = mkdtempSync(path.join(os.tmpdir(), "task-index-"));
  const recordsDir = path.join(workspace, "tasks", "tasks");
  const taskFile = path.join(recordsDir, "task-a.md");
  mkdirSync(recordsDir, { recursive: true });
  writeFileSync(taskFile, `# 任务 A\n\n${status}\n`, "utf8");
  writeFileSync(path.join(workspace, "tasks", "tasks.md"), `# 任务索引\n\n${entry}${legacyEntry ? `\n${legacyEntry}` : ""}\n`, "utf8");
  t.after(() => rmSync(workspace, { recursive: true, force: true }));
  return { workspace, taskFile };
}

function validateReviewReport(markdown, { task, cycles, dialogue = [] } = {}) {
  const match = markdown.match(/^---\n([\s\S]*?)\n---\n\n([\s\S]+)$/);
  assert.ok(match, "missing report frontmatter");

  const metadata = Object.fromEntries(match[1].split("\n").map((line) => line.split(/:\s+/, 2)));
  assert.deepEqual(Object.keys(metadata).sort(), ["created", "review_cycles", "task"]);
  assert.match(metadata.created, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(Number.isInteger(Number(metadata.review_cycles)) && Number(metadata.review_cycles) > 0);
  if (cycles !== undefined) assert.equal(Number(metadata.review_cycles), cycles);
  assert.equal(metadata.task, task);

  const body = match[2];
  assert.equal((body.match(/^---$/gm) ?? []).length, 1, "report must have one body divider");
  const divider = body.search(/^---$/m);
  const discussion = body.slice(0, divider).trim();
  const decision = body.slice(divider + 3).trim();
  assert.deepEqual(decision.split("\n").filter(Boolean).map((line) => line.match(/^\*\*([^:]+):\*\*/)?.[1]), ["Final decision", "Outcome", "Remaining"]);
  assert.match(decision, /^\*\*Final decision:\*\* `(?:APPROVED|NEEDS_USER|BLOCKED|STALLED|USER_STOP|SUPERSEDED)`$/m);
  assert.match(decision, /^\*\*Outcome:\*\* .+$/m);
  assert.match(decision, /^\*\*Remaining:\*\* .+$/m);
  assert.equal(/^(?:Topic:|> |\*\*Conclusion:)/m.test(decision), false);

  for (const forbidden of ["Discussion results", "Reviewer position", "Editor response", "Reviewer:", "Reviewer identity", "Finding:", "Required outcome:", "Gate:", "Review state:", "Stop reason:", "Round history", "Technical appendix", "Verification", "INITIAL", "RE-REVIEW", "CONTINUE", "BLOCKER", "QUESTION", "fingerprint"]) {
    assert.equal(discussion.includes(forbidden), false, `internal report metadata remains: ${forbidden}`);
  }
  assert.equal(/^##+ /m.test(discussion), false, "extra discussion heading remains");
  assert.equal(/^\|.*\|$/m.test(discussion), false, "report table remains");
  assert.equal(/\p{Extended_Pictographic}/u.test(discussion), false, "report emoji remains");
  assert.equal(/(?:^|\s)(?:\/|\.\.\/|\.\/)[^\s]+/m.test(discussion), false, "routine path remains");

  const topics = [...discussion.matchAll(/^Topic: .+$/gm)];
  assert.equal(topics.length, dialogue.length);
  if (topics.length === 0) {
    const lines = discussion.split("\n").filter(Boolean);
    assert.match(lines[0], /^# /);
    assert.equal(lines.slice(1).length, 1, "clean approval must use one sentence");
    return;
  }

  topics.forEach((topic, index) => {
    const end = topics[index + 1]?.index ?? discussion.length;
    const block = discussion.slice(topic.index, end).trim();
    assert.equal((block.match(/^\*\*Conclusion:\*\* .+$/gm) ?? []).length, 1);
    assert.match(block, /^Topic: .+[\s\S]*\n\*\*Conclusion:\*\* .+$/);
    const quoted = block.slice(block.indexOf("\n") + 1, block.search(/^\*\*Conclusion:/m)).trim();
    assert.ok(quoted.split("\n").every((line) => line.startsWith(">")), "topic has multiple quote blocks");

    const labels = [...quoted.matchAll(/^> \*\*([ER]\d+):\*\*(?: .+)?$/gm)].map((item) => item[1]);
    assert.deepEqual(labels, dialogue[index]);

    const lines = quoted.split("\n");
    for (const [lineIndex, line] of lines.entries()) {
      if (!/^> \*\*[ER]\d+:\*\*/.test(line)) continue;
      const nextLabel = lines.findIndex((candidate, candidateIndex) => candidateIndex > lineIndex && /^> \*\*[ER]\d+:\*\*/.test(candidate));
      const turn = lines.slice(lineIndex + 1, nextLabel === -1 ? lines.length : nextLabel);
      const listItems = turn.filter((candidate) => /^> - /.test(candidate));
      if (/^> \*\*[ER]\d+:\*\*$/.test(line)) {
        assert.ok(listItems.length >= 2, "multi-viewpoint turn needs a list");
        assert.ok(turn.every((candidate) => candidate === ">" || /^> - /.test(candidate)), "multi-viewpoint turn contains non-list content");
      } else {
        assert.ok(turn.every((candidate) => candidate === ">"), "single-viewpoint turn must stay inline");
      }
    }
  });
}

function validateTaskGraph(index, tasks, reports) {
  const entries = index.split("\n").slice(2).filter(Boolean).map((line) => {
    const current = line.match(/^- \[(.+)]\(tasks\/([a-z0-9-]+\.md)\) — (.+)$/);
    if (current) return { title: current[1], file: current[2], status: current[3] };

    const historical = line.match(/^- (.+) — (Status \(\d{4}-\d{2}-\d{2} \d{2}:\d{2}\): (?:Pending|In Progress|In Review|Completed|Blocked)) — \[[^\]]+]\(tasks\/([a-z0-9-]+\.md)\)$/);
    assert.ok(historical, `invalid task index entry: ${line}`);
    return { title: historical[1], status: historical[2], file: historical[3] };
  });
  const linkedReports = new Set();

  assert.equal(index.startsWith("# 任务索引\n\n"), true);
  assert.equal(new Set(entries.map(({ file }) => file)).size, entries.length);
  assert.deepEqual(entries.map(({ file }) => file).sort(), [...tasks.keys()].sort());

  for (const entry of entries) {
    const body = tasks.get(entry.file);
    assert.equal(body.match(/^# (.+)$/m)?.[1], entry.title, entry.file);
    const status = body.match(/^(Status \(\d{4}-\d{2}-\d{2} \d{2}:\d{2}\): (?:Pending|In Progress|In Review|Completed|Blocked))$/m)?.[1]
      ?? body.match(/^状态：\s*(.+)$/m)?.[1]
      ?? body.match(/^- 状态：\s*(.+)$/m)?.[1]
      ?? body.match(/^- \*\*Status:\*\*\s*(.+)$/m)?.[1]
      ?? body.match(/^\*\*Status:\*\*\s*(.+)$/m)?.[1]
      ?? body.match(/^Status:\s*(.+)$/m)?.[1]
      ?? body.match(/^\| Status \| (.+) \|$/m)?.[1]
      ?? "未标注";
    assert.equal(entry.status, status.trim(), entry.file);
    const reportLink = body.match(/^- .*\[[^\]]+]\(\.\.\/artifacts\/([a-z0-9-]+)\/reports\/adversarial-review\.md\)$/m);
    if (reportLink) {
      assert.equal(`${reportLink[1]}.md`, entry.file, `task/report slug mismatch: ${entry.file}`);
      assert.ok(reports.has(reportLink[1]), `missing report: ${reportLink[1]}`);
      linkedReports.add(reportLink[1]);
    }
  }

  assert.deepEqual([...linkedReports].sort(), [...reports.keys()].sort());
  for (const [taskId, report] of reports) {
    const taskFile = report.match(/^task:\s*([a-z0-9-]+)$/m)?.[1]?.concat(".md")
      ?? report.match(/^- Task: \[[^\]]+]\(\.\.\/\.\.\/\.\.\/tasks\/([a-z0-9-]+\.md)\)/m)?.[1];
    assert.ok(taskFile, `missing task link: ${taskId}`);
    assert.equal(taskFile, `${taskId}.md`, `report/task slug mismatch: ${taskId}`);
    assert.ok(tasks.has(taskFile), `missing task: ${taskFile}`);
  }
}

test("task index and review reports resolve to isolated same-slug files", () => {
  validateTaskGraph(
    readFileSync(path.join(root, "tasks", "tasks.md"), "utf8"),
    readMarkdown(taskDir),
    readReviewReports(artifactDir),
  );
});

test("task index checker accepts the current format without migrating legacy siblings", (t) => {
  const fixture = writeTaskIndexFixture(t, {
    entry: "- [任务 A](tasks/task-a.md) — In Progress (2026-07-29 13:43)",
    legacyEntry: "- 旧任务 — Status (2026-07-01 09:00): Completed — [任务记录](tasks/legacy-task.md)",
  });
  assert.doesNotThrow(() => checkTaskIndex(fixture.workspace, "task-a"));
});

test("task index checker rejects incompatible paths and canonical mismatches", (t) => {
  const cases = [
    "- 任务 A — Status (2026-07-29 13:43): In Progress — [任务记录](tasks/task-a.md)",
    "- [任务 A](tasks/task-a.md) — Completed (2026-07-29 13:43)",
    "- [任务 B](tasks/task-a.md) — In Progress (2026-07-29 13:43)",
    "- [任务 A](tasks/task-a.md) — In Progress (2026-07-29 25:61)",
  ];

  for (const entry of cases) {
    const fixture = writeTaskIndexFixture(t, { entry });
    assert.throws(() => checkTaskIndex(fixture.workspace, "task-a"));
  }
});

test("task links to deleted reports fail validation", () => {
  const index = "# 任务索引\n\n- [任务 A](tasks/task-a.md) — 进行中\n";
  const tasks = new Map([["task-a.md", "# 任务 A\n\n状态：进行中\n\n- Report: [Adversarial review report](../artifacts/task-a/reports/adversarial-review.md)\n"]]);
  assert.throws(() => validateTaskGraph(index, tasks, new Map()), /missing report: task-a/);
});

test("cross-linked task and report slugs fail validation", () => {
  const index = "# 任务索引\n\n- [任务 A](tasks/task-a.md) — 进行中\n";
  const tasks = new Map([["task-a.md", "# 任务 A\n\n状态：进行中\n\n- Report: [Adversarial review report](../artifacts/report-b/reports/adversarial-review.md)\n"]]);
  const reports = new Map([["report-b", "# Review\n\n- Task: [tasks/tasks/task-a.md](../../../tasks/task-a.md) — 任务 A\n"]]);
  assert.throws(() => validateTaskGraph(index, tasks, reports), /task\/report slug mismatch: task-a\.md/);
});

test("task artifact producers use stable task-owned paths", () => {
  const task = readFileSync(path.join(cslTasksDir, "task-execute", "references", "artifacts.md"), "utf8");
  const taskPlan = readFileSync(path.join(root, "skills", "meta", "task-plan", "SKILL.md"), "utf8");
  const brainstorming = readFileSync(path.join(root, "skills", "dev", "brainstorming", "SKILL.md"), "utf8");
  const deliberate = readFileSync(path.join(root, "deprecated", "deliberate", "SKILL.md"), "utf8");
  const review = readFileSync(path.join(root, "deprecated", "adversarial-review", "references", "final-review-report.md"), "utf8");

  assert.match(task, /tasks\/artifacts\/<task-id>\/<category>\/<name>/);
  for (const category of ["discussions", "specs", "reports", "evidence"]) {
    assert.ok(task.includes("| " + category + " |"));
  }
  assert.match(taskPlan, /do not mirror the canonical record/);
  assert.match(brainstorming, /tasks\/artifacts\/<task-id>\/specs\/YYYY-MM-DD-<topic>-design\.md/);
  assert.equal(brainstorming.includes("tasks/plans/"), false);
  assert.match(deliberate, /tasks\/artifacts\/<task-id>\/discussions\//);
  assert.equal(deliberate.includes("tasks/thinking/"), false);
  assert.match(review, /tasks\/artifacts\/<task-id>\/reports\/adversarial-review\.md/);
  assert.equal(review.includes("`reports/adversarial-review/"), false);
});

test("task workflow skills own canonical records and routes", () => {
  const contract = readFileSync(path.join(cslTasksDir, "agent-hooks", "references", "csl-agent-kit-contract.md"), "utf8");
  const entry = readFileSync(path.join(cslTasksDir, "task", "SKILL.md"), "utf8");
  const record = readFileSync(path.join(cslTasksDir, "task-execute", "references", "record-contract.md"), "utf8");
  assert.match(record, /tasks\/tasks\/<id>\.md/);
  assert.match(record, /tasks\/tasks\.md/);
  assert.match(entry, /## Core Concepts/);
  assert.match(entry, /## Select the Operating Skill/);
  assert.doesNotMatch(entry, /no-progress=|task-review-ledger\/v1|## Task and Memory/);
  assert.equal(existsSync(path.join(cslTasksDir, "topic")), false);
  assert.equal(existsSync(path.join(cslTasksDir, "task-maintenance")), false);
  const manifest = JSON.parse(readFileSync(path.join(root, ".claude-plugin", "plugin.json"), "utf8"));
  for (const name of ["task-execute", "task-plan", "task-queue", "task-review", "task-topic", "task-mode"]) {
    assert.ok(entry.includes(`../${name}/SKILL.md`), `missing entry route: ${name}`);
    assert.ok(manifest.skills.includes(`./skills/meta/${name}`), `missing distribution: ${name}`);
    assert.ok(existsSync(path.join(cslTasksDir, name, "SKILL.md")), `missing ${name}`);
  }
  assert.match(contract, /Use `task-execute` for one execution outcome/);
  assert.match(contract, /Use `task-plan` when the current outcome is an implementation-ready plan/);
  assert.match(contract, /Use `task-queue` when the user wants multiple independently acceptable outcomes/);
  const protocolDir = path.join(cslTasksSharedDir, "protocols");
  const entryGuidance = readFileSync(path.join(protocolDir, "task-entry-guidance.md"), "utf8");
  assert.match(entryGuidance, /load `task-topic`/);
  const alignment = readFileSync(path.join(protocolDir, "task-target-alignment.md"), "utf8");
  const presentation = readFileSync(path.join(protocolDir, "task-target-presentation.md"), "utf8");
  const evaluation = readFileSync(path.join(protocolDir, "task-alignment-evaluation.md"), "utf8");
  assert.doesNotMatch(alignment, /^---/);
  assert.match(alignment, /sole detailed authority/);
  assert.match(alignment, /Authorization Ledger/);
  assert.match(alignment, /Could the candidate pass while the user's requirement fails/);
  assert.match(alignment, /Could the user accept the request but reasonably reject the candidate/);
  assert.match(alignment, /complete displayed proposal and the later user acceptance/);
  assert.match(alignment, /Do not combine separately accepted clauses/);
  assert.match(alignment, /generic low confidence/);
  for (const action of ["continue_exploration", "continue_unchanged", "continue_solo", "continue_delegated", "return_to_main", "show_checkpoint"]) {
    assert.ok(alignment.includes(action), `missing alignment action: ${action}`);
  }
  for (const level of ["L0", "L1", "L2", "L3", "L4"]) assert.ok(alignment.includes(level));
  for (const reason of ["goal_recheck", "user_requested", "plan_graph_change", "acceptance_unavailable", "trivial_display"]) {
    assert.ok(alignment.includes(reason), `missing checkpoint reason: ${reason}`);
  }
  assert.match(alignment, /Exploration never supplies accepted-target evidence/);
  assert.match(alignment, /planning acceptance alone is not permission/);
  assert.match(alignment, /Children never choose user-facing L-levels/);
  assert.match(alignment, /Goal acceptance does not clear S1/);
  assert.match(alignment, /never authorization packets, guard levels, acceptance flags/);
  assert.match(presentation, /^\*\*Task Target\*\*$/m);
  for (const label of ["Outcome", "Done when", "Boundaries"]) assert.ok(presentation.includes(`**${label}**`));
  assert.match(presentation, /End the turn and wait/);
  assert.match(presentation, /SOLO displays the complete Target and continues immediately/);
  assert.match(evaluation, /authorizedClauses/);
  assert.match(evaluation, /confirmationItems/);
  assert.match(evaluation, /Source-role\/index checks alone never prove semantics/);

  for (const name of ["task-execute", "task-plan", "task-queue"]) {
    const skill = readFileSync(path.join(cslTasksDir, name, "SKILL.md"), "utf8");
    assert.ok(skill.includes("task-core-lib/shared/protocols/task-target-alignment.md"));
    assert.ok(skill.includes("task-core-lib/shared/protocols/task-entry-guidance.md"));
    assert.ok(skill.includes("task-core-lib/shared/protocols/task-engineering-guidance.md"));
    if (name !== "task-plan") {
      assert.ok(skill.includes("task-core-lib/shared/protocols/task-completion-guidance.md"));
    }
    assert.match(skill, /The shared protocol owns all Task Target alignment semantics/);
  }
  const queue = readFileSync(path.join(cslTasksDir, "task-queue", "SKILL.md"), "utf8");
  const finalGate = queue.split("## Parent Final Gate")[1];
  assert.ok(finalGate.indexOf("`verify <parent-id> passed") < finalGate.indexOf("`complete <parent-id>`"));
  assert.match(queue, /Pausing the parent neither pauses children nor stops running Agents/);
  assert.match(queue, /Completed children do not prove integration/);
  assert.match(queue, /a stalled|A stall Blocks/);
});

test("injected CSL Agent Kit contract defines behavior without runtime mechanics", () => {
  const contract = readFileSync(path.join(root, "skills", "meta", "agent-hooks", "references", "csl-agent-kit-contract.md"), "utf8");
  const task = readFileSync(path.join(cslTasksDir, "task-execute", "references", "review-loop.md"), "utf8");
  const protocolDir = path.join(cslTasksSharedDir, "protocols");
  const grading = readFileSync(path.join(protocolDir, "task-review-grading.md"), "utf8");
  const entryGuidance = readFileSync(path.join(protocolDir, "task-entry-guidance.md"), "utf8");
  const engineering = readFileSync(path.join(protocolDir, "task-engineering-guidance.md"), "utf8");
  const completion = readFileSync(path.join(protocolDir, "task-completion-guidance.md"), "utf8");
  assert.equal(existsSync(path.join(root, "super-agent")), false);
  assert.ok(existsSync(path.join(root, "skills", "meta", "agent-hooks", "hooks", "csl-agent-kit-contract.md")));
  assert.equal(existsSync(path.join(root, "skills", "meta", "agent-hooks", "hooks", "workspace-workflow-gates.md")), false);
  const order = [
    "1. **Orient**",
    "2. **Align**",
    "3. **Prepare**",
    "4. **Execute**",
    "5. **Verify**",
    "6. **Review**",
  ];

  let previous = -1;
  for (const step of order) {
    const current = contract.indexOf(step, previous + 1);
    assert.ok(current > previous, `missing or out-of-order behavior step: ${step}`);
    previous = current;
  }

  assert.match(contract, /^CSL AGENT KIT CONTRACT ACTIVE/);
  assert.match(contract, /# CSL Agent Kit Task Workflow Contract/);
  assert.match(contract, /owns only stable task-family routing and cross-workflow gates/);
  assert.doesNotMatch(contract, /Persistence and Priority|AGENTS\.md/);
  assert.doesNotMatch(contract, /## Task Workflow Adoption/);
  assert.match(contract, /Use Task workflows automatically for every eligible request/);
  assert.match(contract, /users should not need to know Skill names or internal lifecycle mechanics/);
  assert.match(contract, /Use Task Target to let the user recheck implementation goals before substantive work; exploration-only work proceeds without a generic Target confirmation/);
  assert.match(entryGuidance, /A clear request or complete authorization coverage is not user acceptance/);
  assert.match(entryGuidance, /end the turn and wait/);
  assert.match(contract, /Do not append workflow, mode, rule-source or protocol explanations/);
  assert.match(contract, /## Task-Family Routing/);
  assert.match(contract, /Use `task-plan` when the current outcome is an implementation-ready plan/);
  assert.match(contract, /Use `task-queue` when the user wants multiple independently acceptable outcomes/);
  assert.match(contract, /Complexity, step count, or file count alone does not make a Queue/);
  assert.match(entryGuidance, /activate and focus its owning record before task-direct exploration or requested deliverable changes/);
  assert.match(entryGuidance, /Lifecycle writes needed for activation and alignment may happen first, but they never authorize execution/);
  assert.match(entryGuidance, /Apply the selected task-family Skill, including its required Task Target alignment gate/);
  assert.match(entryGuidance, /Only the main interaction owner handles user-facing alignment and independent safety gates/);
  assert.match(entryGuidance, /Do not repeat confirmation when the previously displayed Target has recoverable user acceptance/);
  assert.match(entryGuidance, /Delegated work covered by the current aligned Plan inherits its bounded scope/);
  assert.match(entryGuidance, /missing coverage, material changes, user decisions, or safety boundaries return to the main session/);
  assert.doesNotMatch(contract, /The Task Target states:|L0|L1|L2|L3|L4|Authorization Ledger|Changes requiring approval/);
  assert.doesNotMatch(contract, /## Task and Memory|per-entry user approval|Memory service/);
  assert.match(contract, /### Execution Evidence/);
  assert.match(engineering, /Start from first principles/);
  assert.match(engineering, /Implement the minimum solution that fully satisfies the aligned outcome/);
  assert.match(engineering, /Touch only what the aligned outcome requires/);
  assert.match(completion, /## Mandatory Modification Review/);
  assert.match(completion, /## Verification Before Done/);
  assert.match(completion, /mark Required, enter In Review and dispatch one read-only `task-review` pass/);
  assert.match(completion, /The main Agent compares original requirements, effective revisions and accepted constraints/);
  assert.match(completion, /using an actual fresh subagent/);
  assert.match(completion, /Unavailable or failed mandatory review Blocks the task/);
  assert.match(completion, /Self-review cannot substitute or justify Passed/);
  assert.match(completion, /Bind assessment, self-check, review and final verification to actual content and evidence/);
  assert.match(completion, /a suspected false positive needs counterevidence checked by a fresh pass/);
  assert.match(completion, /Direct task specification edits require sync, which invalidates assessment, terminal review and Verification evidence/);
  assert.match(completion, /Any confirmed finding returns the task to In Progress for remediation/);
  assert.doesNotMatch(contract, /task-review-ledger\/v1|no-progress=|At two|Resume is rejected while any stalled item remains at two/);
  assert.match(task, /Duplicate, unknown-schema, or malformed ledger-like sections fail closed/);
  assert.match(task, /stable increasing TR-ID/);
  assert.match(task, /At `no-progress=2`, stop dispatching/);
  assert.match(task, /Text churn, repeated checks, restatement, and unsupported relabeling are not progress/);
  assert.match(task, /the core rejects stalled ledgers/);
  assert.match(completion, /stall guard stops further passes, Blocks with the stalled IDs and an observable unblock condition/);
  assert.match(completion, /Never disguise no progress, bypass the unblock condition or convert a stall to Passed/);
  assert.match(completion, /Those Skills own ledger schemas, counters, resolution and resume rules/);
  assert.match(completion, /The Reviewer is feedback-only: it never grants approval or changes task state/);
  assert.match(grading, /Historical Approved states follow/);
  assert.match(grading, /required independent review never becomes Skipped/);
  assert.match(completion, /Historical Approved states remain readable without authorizing a new approval workflow/);
  assert.match(contract, /Keep this contract behavioral and stable\. Skills retain operational detail\./);
  assert.doesNotMatch(contract, /\$(?:task|task-plan|task-queue|task-context|task-lessons)/);
  assert.doesNotMatch(contract, /Task Target Alignment Protocol/);
  assert.doesNotMatch(contract, /task_focus/);
  assert.doesNotMatch(contract, /tasks\/tasks/);
  assert.doesNotMatch(contract, /SKILL\.md/);
});

test("legacy Context and Lessons skills stay retired", () => {
  for (const name of ["task-context", "task-lessons"]) assert.equal(existsSync(path.join(cslTasksDir, name)), false);
});

test("task workflows use event logs without turning history into authorization or a resume cursor", () => {
  const record = readFileSync(path.join(cslTasksDir, "task-execute", "references", "record-contract.md"), "utf8");
  const plan = readFileSync(path.join(cslTasksDir, "task-plan", "SKILL.md"), "utf8");
  const queue = readFileSync(path.join(cslTasksDir, "task-queue", "SKILL.md"), "utf8");
  const log = record.split("## Execution Log\n")[1].split("\n## ")[0];
  for (const invariant of [
    /Append promptly/,
    /stable increasing ordinals/,
    /unfinished or unknown outcome/,
    /never private reasoning, role transcripts, secrets/,
    /cannot amend requirements or grant authorization/,
    /absence of an entry does not prove an action did not happen/,
    /Check unknown external outcomes before retries/,
    /participate in the task fingerprint/,
    /there is no append-only exemption/,
    /freeze it during review/,
    /Neither projection proves current progress/,
  ]) assert.match(log, invariant);
  for (const consumer of [plan, queue]) {
    assert.ok(consumer.includes("../task-execute/references/record-contract.md#execution-log"));
    assert.doesNotMatch(consumer, /\.\.\/task\/SKILL\.md#execution-log/);
  }
  assert.match(plan, /Do not record implementation Results/);
  assert.match(queue, /child discoveries and execution results stay in that child's log/);
  assert.match(queue, /Log order does not select a child/);
});

test("CSL task contract keeps acceptance, evidence, and review gates explicit", () => {
  const skillDir = path.join(cslTasksDir, "task-execute");
  const skill = readFileSync(path.join(skillDir, "SKILL.md"), "utf8");
  const record = readFileSync(path.join(skillDir, "references", "record-contract.md"), "utf8");
  const loop = readFileSync(path.join(skillDir, "references", "review-loop.md"), "utf8");
  const finalize = readFileSync(path.join(skillDir, "references", "finalize.md"), "utf8");
  const scorecard = readFileSync(path.join(skillDir, "references", "self-assessment.md"), "utf8");
  for (const name of ["Target", "Plan", "Execution Log", "Task Summary", "Result", "Review Assessment", "Verification", "Block"]) {
    assert.ok(record.includes(`| ${name} |`), `missing record field: ${name}`);
  }
  assert.match(record, /The only checkbox list/);
  assert.match(record, /Never check manually; use `result`/);
  assert.match(record, /Reopen Completed work before specification edits/);
  assert.match(record, /required review obligations survive/);
  assert.match(skill, /Immediately emit the real host `task_focus/);
  assert.match(skill, /resume that exact record/);
  assert.match(skill, /do not create another record or prompt the user/);
  assert.match(skill, /R2 and explicit ordinary review use the Owner Review Loop/);
  assert.match(skill, /Every assessment or review write clears Verification/);
  assert.match(loop, /actual fresh subagent with read-only tools/);
  assert.match(loop, /Fix known Target failures or required-check failures before dispatch/);
  assert.match(loop, /Disclose remaining uncertainty without marking an unproven Target complete/);
  assert.match(loop, /never remove an unresolved finding unilaterally/);
  assert.match(loop, /without a total round limit/);
  assert.match(loop, /no-progress=2/);
  assert.match(loop, /passed --resolve-ledger --snapshot/);
  assert.match(loop, /Do not hand-delete the final ledger then sync/);
  assert.match(loop, /Never record Passed to escape a stall/);
  assert.match(loop, /Infrastructure failure does not increment finding streaks/);
  assert.match(finalize, /--final-verification <actual-final-observation>/);
  assert.match(finalize, /does not execute checks, select risk, infer a conversational review request/);
  for (const dimension of ["Simplicity", "Stability", "Completeness"]) assert.ok(scorecard.includes(dimension));
  assert.match(scorecard, /Any B\/C requires remediation/);
  assert.match(scorecard, /CLI does not mechanically validate scorecard presence/);
  assert.deepEqual(readdirSync(skillDir).sort(), ["SKILL.md", "agents", "evals", "references"]);
  assert.deepEqual(readdirSync(cslTasksSharedDir).sort(), ["lib", "protocols", "scripts"]);
});

test("owning tasks persist review feedback separately from the active finding ledger", () => {
  const owner = readFileSync(path.join(cslTasksDir, "task-execute", "references", "review-loop.md"), "utf8");
  const reviewer = readFileSync(path.join(cslTasksDir, "task-review", "SKILL.md"), "utf8");
  const workflow = readFileSync(path.join(cslTasksDir, "task-review", "references", "review_workflow.md"), "utf8");
  const queue = readFileSync(path.join(cslTasksDir, "task-queue", "SKILL.md"), "utf8");
  assert.match(owner, /artifacts\/<id>\/reviews\/round-<NN>\.md/);
  assert.match(owner, /Never overwrite or renumber/);
  assert.match(owner, /Index-only bookkeeping is excluded from the fingerprint and needs no sync/);
  assert.match(owner, /task-review-reports\/v1/);
  assert.match(owner, /--existing-round/);
  assert.match(owner, /The index survives completion/);
  assert.match(reviewer, /Reviewer never writes the report or task index/);
  assert.match(workflow, /If the process stops between saving and indexing/);
  assert.match(queue, /under that owning task's ID before terminal gates/);
});

test("workspace task ownership defaults independent and ambiguous outcomes to new records", () => {
  const fixture = JSON.parse(readFileSync(path.join(cslTasksDir, "task-execute", "evals", "task_ownership_cases.json"), "utf8"));
  const outcomes = new Set();

  for (const item of fixture.cases) {
    const reopen = item.corrects_completes_or_reverifies_existing_outcome
      && item.leaving_existing_result_unchanged_would_be_misleading
      && !item.independently_acceptable_outcome
      && !item.ambiguous;
    const actual = reopen ? "Reopen" : "New";
    assert.equal(actual, item.expected, item.id);
    outcomes.add(actual);
  }

  assert.deepEqual([...outcomes].sort(), ["New", "Reopen"]);
  const byId = Object.fromEntries(fixture.cases.map((item) => [item.id, item]));
  assert.equal(byId["release-ci-failure"].expected, "Reopen");
  assert.equal(byId["completed-document-correction"].expected, "Reopen");
  assert.equal(byId["same-skill-new-behavior"].expected, "New");
  assert.equal(byId["same-component-new-feature"].expected, "New");
  assert.equal(byId["new-session-independent-improvement"].expected, "New");
  assert.equal(byId["ambiguous-relationship"].expected, "New");
});

test("workspace review-gate cases distinguish R0, R1, R2 and explicit review", () => {
  const fixture = JSON.parse(readFileSync(path.join(cslTasksDir, "task-execute", "evals", "review_gate_cases.json"), "utf8"));
  const terminalOutcomes = new Set();

  for (const item of fixture.cases) {
    const exempt = item.simple && ["clarity", "impact", "risk", "verification"].every((key) => item.r1_grounds?.[key] === true);
    const level = !item.deliverable_files_changed ? "R0" : exempt ? "R1" : "R2";
    const taskReview = level === "R2" || Boolean(item.user_requested_ordinary_review);
    const entry = taskReview || item.user_requested_adversarial_review ? "Required" : "Skipped";
    const terminal = item.user_requested_adversarial_review ? "Approved" : taskReview ? "Passed" : "Skipped";
    assert.equal(level, item.expected_level, `${item.id}: level`);
    assert.equal(entry, item.expected_entry, `${item.id}: entry`);
    assert.equal(taskReview, item.expected_task_review, `${item.id}: task-review`);
    assert.equal(terminal, item.expected_terminal, `${item.id}: terminal`);
    terminalOutcomes.add(terminal);
  }

  assert.deepEqual([...terminalOutcomes].sort(), ["Approved", "Passed", "Skipped"]);
  const byId = Object.fromEntries(fixture.cases.map((item) => [item.id, item]));
  assert.equal(byId["simple-file-change"].expected_terminal, "Skipped");
  assert.equal(byId["small-logic-change"].expected_level, "R1");
  assert.equal(byId["many-mechanical-files"].expected_level, "R1");
  assert.equal(byId["uncertain-consumers"].expected_level, "R2");
  assert.equal(byId["syntax-only-evidence"].completion_requires_missing_evidence, true);
  assert.equal(byId["explicit-adversarial-low-risk"].expected_task_review, false);
  assert.equal(byId["critical-file-change"].expected_task_review, true);
  assert.equal(byId["workflow-mandated-review"].expected_entry, "Required");
  assert.equal(byId["ordinary-one-pass-review"].expected_terminal, "Skipped");
  assert.equal(byId["explicit-adversarial-file-change"].expected_terminal, "Approved");
  assert.equal(byId["explicit-adversarial-no-file-result"].expected_task_review, false);
  assert.equal(byId["explicit-adversarial-no-file-result"].expected_terminal, "Approved");
  assert.equal(byId["explicit-adversarial-no-file-queue"].expected_task_review, false);
  assert.equal(byId["explicit-adversarial-no-file-queue"].expected_terminal, "Approved");
});

test("review grading has one shared authority and keeps evidence and safety boundaries", () => {
  const protocol = readFileSync(path.join(cslTasksSharedDir, "protocols", "task-review-grading.md"), "utf8");
  assert.match(protocol, /R1 may include small logic changes/);
  assert.match(protocol, /All four conditions must have concrete, task-specific grounds/);
  assert.match(protocol, /A missing required check or unproven Target blocks completion/);
  assert.match(protocol, /required independent review never becomes Skipped/);
  assert.match(protocol, /select semantic risk, or prove isolation/);
  assert.match(protocol, /check-evidence <id>/);
  assert.match(protocol, /untouched historical records remain readable/);
  assert.match(protocol, /no parent-owned changes is R0, not an integration exemption/);
  assert.match(protocol, /Reopen a Completed child before relationship changes/);
  assert.match(protocol, /identical reciprocal link is a no-op/);
  assert.match(protocol, /removes the ledger and records Passed atomically/);
  for (const name of ["task-execute", "task-queue"]) {
    const skill = readFileSync(path.join(cslTasksDir, name, "SKILL.md"), "utf8");
    assert.match(skill, /task-review-grading\.md/);
    assert.match(skill, /assess-review/);
  }
});

test("workspace task-review stall cases block after two per-finding no-progress re-reviews", () => {
  const fixture = JSON.parse(readFileSync(path.join(cslTasksDir, "task-execute", "evals", "review_stall_cases.json"), "utf8"));
  const actions = new Set();

  for (const item of fixture.cases) {
    let noProgress;
    let action;
    if (!item.tracked) {
      noProgress = null;
      action = "Ignore";
    } else if (item.resolved) {
      noProgress = null;
      action = "Remove";
    } else {
      noProgress = !item.same_required_outcome || item.substantive_progress
        ? 0
        : item.previous_no_progress + 1;
      action = noProgress >= fixture.stall_threshold ? "Blocked" : "In Progress";
    }
    assert.equal(noProgress, item.expected_no_progress, `${item.id}: streak`);
    assert.equal(action, item.expected_action, `${item.id}: action`);
    actions.add(action);
  }

  assert.equal(fixture.stall_threshold, 2);
  assert.deepEqual([...actions].sort(), ["Blocked", "Ignore", "In Progress", "Remove"]);

  for (const item of fixture.ledger_cases) {
    const ledger = new Map(item.previous.map(({ id, no_progress: noProgress }) => [id, noProgress]));
    for (const update of item.updates) {
      if (update.progress === "new" || update.progress === "substantive progress") ledger.set(update.id, 0);
      else if (update.progress === "no progress") ledger.set(update.id, (ledger.get(update.id) || 0) + 1);
      else if (update.progress === "resolved") ledger.delete(update.id);
      else assert.fail(`${item.id}: unknown progress ${update.progress}`);
    }
    const actual = [...ledger].sort(([left], [right]) => left.localeCompare(right)).map(([id, noProgress]) => ({ id, no_progress: noProgress }));
    const action = actual.some(({ no_progress: noProgress }) => noProgress >= fixture.stall_threshold) ? "Blocked" : "In Progress";
    assert.deepEqual(actual, item.expected, `${item.id}: ledger`);
    assert.equal(action, item.expected_action, `${item.id}: action`);
  }

  const byId = Object.fromEntries(fixture.cases.map((item) => [item.id, item]));
  assert.equal(byId["first-appearance"].expected_no_progress, 0);
  assert.equal(byId["second-no-progress-re-review"].expected_action, "Blocked");
  assert.equal(byId["artifact-progress-resets"].expected_no_progress, 0);
  assert.equal(byId["unsupported-reclassification-does-not-reset"].expected_action, "Blocked");
  assert.equal(byId["nonblocking-risk-is-not-tracked"].expected_action, "Ignore");
  const ledgerById = Object.fromEntries(fixture.ledger_cases.map((item) => [item.id, item]));
  assert.deepEqual(ledgerById["new-finding-preserves-stalled-peer"].expected, [
    { id: "TR-1", no_progress: 2 },
    { id: "TR-2", no_progress: 0 },
  ]);
  assert.equal(ledgerById["new-finding-preserves-stalled-peer"].expected_action, "Blocked");
  assert.equal(ledgerById["progress-resets-only-one-finding"].expected_action, "Blocked");
});

test("adversarial review report presents compact human-readable dialogue", () => {
  const contract = readFileSync(path.join(root, "deprecated", "adversarial-review", "references", "final-review-report.md"), "utf8");
  const report = readFileSync(path.join(artifactDir, "optimize-workspace-capture-lessons", "reports", "adversarial-review.md"), "utf8");
  const cases = JSON.parse(readFileSync(path.join(root, "deprecated", "adversarial-review", "evals", "report_contract_cases.json"), "utf8"));

  for (const field of ["created", "task", "review_cycles"]) {
    assert.match(contract, new RegExp(`^${field}:`, "m"), `missing report metadata: ${field}`);
  }
  assert.match(contract, /preserve `created`/);
  assert.match(contract, /update `review_cycles` cumulatively/);
  assert.match(contract, /single viewpoint on the same line/);
  assert.match(contract, /multiple independent viewpoints, place list items below the label/);
  assert.match(contract, /Use one quote block and one `Conclusion` per topic/);

  const caseById = Object.fromEntries(cases.cases.map((item) => [item.id, item.expect]));
  assert.deepEqual(caseById["terminal-report-shape"].frontmatter, ["created", "task", "review_cycles"]);
  assert.equal(caseById["terminal-report-shape"].decision_in_frontmatter, false);
  assert.equal(caseById["material-discussion-only"].dialogue_uses_one_quote_block, true);
  assert.equal(caseById["material-discussion-only"].multiple_viewpoints_use_list, true);
  assert.equal(caseById["clean-approval"].invented_discussion, false);
  assert.equal(caseById["approval-invalidated"].created_preserved, true);
  assert.equal(caseById["approval-invalidated"].review_cycles_updated_cumulatively, true);
  assert.equal(caseById["missing-owning-task"].report_created_or_updated, false);

  validateReviewReport(report, {
    task: "optimize-workspace-capture-lessons",
    cycles: 3,
    dialogue: [["E1", "R1", "E2", "R2", "E3", "R3"]],
  });

  validateReviewReport(`---
created: 2026-07-21
task: clean-review
review_cycles: 1
---

# Clean review

No material discussion occurred.

---

**Final decision:** \`APPROVED\`

**Outcome:** The artifact satisfies the request.

**Remaining:** \`none\`
`, { task: "clean-review", cycles: 1 });

  validateReviewReport(`---
created: 2026-07-21
task: sample-task
review_cycles: 1
---

# Multi-viewpoint review

Topic: Boundary coverage

> **E1:**
>
> - Added the required metadata.
> - Kept the final decision in the body.
>
> **R1:** The format satisfies the contract.

**Conclusion:** The report is complete.

---

**Final decision:** \`APPROVED\`

**Outcome:** The format is readable.

**Remaining:** \`none\`
`, { task: "sample-task", cycles: 1, dialogue: [["E1", "R1"]] });
});
