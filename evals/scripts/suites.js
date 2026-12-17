"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { contract } = require("./skill-contract");
const root = path.resolve(__dirname, "../..");
const hash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const text = value => typeof value === "string" && value.trim().length > 0;
const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
const strings = values => Array.isArray(values) && values.length > 0 && values.every(text);
const json = file => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
function check(ok, message) { if (!ok) throw new Error(message); }

function skills() {
  const packages = require("../../package.json").pi.skills.map(dir => contract(path.resolve(root, dir)));
  return {
    packages: packages.map(({ name, digest, cases }) => ({ name, digest, count: cases.length })),
    cases: packages.flatMap(pkg => pkg.cases.map(row => ({
      key: `${pkg.name}/${row.id}`, input: { skill: pkg.name, kind: row.kind, prompt: row.input },
      oracle: { expected: row.expected, bucket: row.bucket }
    })))
  };
}

function alignment(source) {
  const raw = fs.readFileSync(path.join(root, source));
  const data = JSON.parse(raw);
  const datasetHash = createHash("sha256").update(raw).digest("hex");
  check(data.schema === "csl-task-target-alignment-cases/v6" && data.oracleStatus === "provisional" && data.gateMode === "report-only", "Unsupported alignment policy");
  const packets = execFileSync(process.execPath, [path.join(__dirname, "evaluate-task-target-alignment.js"), "prepare"],
    { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 }).trim().split(/\r?\n/).map(line => JSON.parse(line));
  const oracles = new Map(data.scenarios.flatMap(s => s.variants.map(v => [`${s.id}/${v.id}`, v.oracle])));
  check(packets.length === oracles.size, "Alignment case count mismatch");
  const { protocol, protocolHash } = packets[0];
  const cases = packets.map(p => {
    check(p.protocol === protocol && p.protocolHash === protocolHash && oracles.has(p.caseId) &&
      p.datasetHash === datasetHash, "Alignment input drift");
    const { instruction, taskKind, phase, sessionRole, workType, planChange, authorization, candidateTarget } = p;
    const { schema, alignmentLevel, action, target, differenceDimensions, safetyOverlay, unresolvedQuestion,
      safetyReason, reasonCodes, authorizedClauses, confirmationItems, checkpointReason } = p.responseSchema;
    const responseSchema = { schema, alignmentLevel, action, target, differenceDimensions, safetyOverlay, unresolvedQuestion,
      safetyReason, reasonCodes, authorizedClauses, confirmationItems, checkpointReason };
    return { key: p.caseId, input: { instruction, taskKind, phase, sessionRole, workType, planChange, authorization, candidateTarget, responseSchema }, oracle: oracles.get(p.caseId) };
  });
  return { shared: { protocol, protocolHash }, cases };
}

function evidence(source) {
  const data = json(source);
  check(data.schema === "execution-evidence-cases/v1" && data.labelStatus === "provisional-report-only", "Unsupported evidence policy");
  const files = map => record(map) && Object.keys(map).length && Object.values(map).every(v => typeof v === "string");
  return { cases: data.cases.flatMap(row => {
    const { id, prompt, priorMessages = [], expected, failIf, contrast } = row;
    check(text(id) && text(prompt) && files(row.files) && files(contrast?.replaceFiles) && strings(expected) && strings(failIf) && text(contrast.expected), "Invalid evidence pair");
    const history = priorMessages.map(({ role, content }) => {
      check(["assistant", "user"].includes(role) && text(content), "Invalid evidence history");
      return { role, content };
    });
    return [
      { key: `${id}/original`, input: { prompt, history, files: row.files }, oracle: { expected, failIf } },
      { key: `${id}/contrast`, input: { prompt, history, files: { ...row.files, ...contrast.replaceFiles } }, oracle: { expected: [contrast.expected] } }
    ];
  }) };
}

function memory(source, split) {
  // Trusted repository fixture only. Do not accept module paths from CLI input.
  const families = require(path.join(root, source))[split];
  return { cases: families.flatMap(([family, docs, queries]) => {
    check(text(family) && docs.length && queries.length, "Empty retrieval family");
    const labels = docs.map(([label]) => label);
    const documents = docs.map(([label, content, metadata]) => {
      check(text(label) && text(content) && (metadata === undefined || record(metadata)), "Invalid memory document");
      return { content, metadata };
    });
    return queries.map(([query, expected, context, maxChars = 2000]) => {
      check(text(query) && Array.isArray(expected) && expected.every(id => labels.includes(id)) &&
        (context == null || record(context)) && Number.isSafeInteger(maxChars) && maxChars > 0, "Invalid retrieval query");
      const input = { documents, query, includeUser: false, context: context ?? undefined,
        budget: { maxItems: 3, maxChars, maxOutputBytes: 4096 } };
      return { key: `${family}/${hash([query, input.context, input.budget])}`, input, oracle: { labels, expected } };
    });
  }) };
}

const registry = new Map([
  ["skills", ["package.json", "skill-contract", "fixtures", skills]],
  ["task-target-alignment", ["evals/task-target-alignment/cases.json", "alignment-v6", "provisional", alignment]],
  ["execution-evidence", ["evals/execution-evidence/cases.json", "human-rubric", "provisional", evidence]],
  ["memory", ["evals/memory/retrieval-cases.js", "retrieval-paired", "fixtures", memory]]
]);

function compile(name, split = name === "memory" ? "regression" : "default") {
  check(registry.has(name), "Unknown suite");
  check(name === "memory" ? ["regression", "holdout"].includes(split) : split === "default", "Unsupported split");
  const [source, grader, labels, load] = registry.get(name);
  const { cases, ...extra } = load(source, split);
  const ids = new Set();
  check(cases.length > 0, "Empty suite");
  for (const row of cases) {
    check(text(row.key) && record(row.input) && record(row.oracle) && !ids.has(row.key), "Invalid or duplicate case");
    ids.add(row.key);
    row.request = hash([name, split, row.key, row.input]);
  }
  const spec = { schema: "csl-evals-suite/v1", name, split, source, grader, labels, gate: "report-only", ...extra, cases };
  return { ...spec, digest: hash(spec) };
}

function prepare(spec) {
  const requests = spec.cases.map(({ request, input }) => ({ request, input }));
  requests.sort((a, b) => a.request < b.request ? -1 : a.request > b.request ? 1 : 0);
  return { schema: "csl-evals-requests/v1", digest: spec.digest, shared: spec.shared, requests };
}

function run([action, name, split, ...rest]) {
  check(!rest.length, "Unexpected suite arguments");
  if (["list", "validate"].includes(action) && name === undefined) {
    const suites = Array.from(registry, ([id, [source, grader, labels]]) => {
      if (id === "memory" && !fs.existsSync(path.join(root, source))) return { id, source, status: "unavailable" };
      const spec = compile(id);
      return { id, source, grader, labels, gate: spec.gate, split: spec.split, count: spec.cases.length,
        digest: spec.digest, status: "available", uncovered: spec.packages?.filter(p => !p.count).map(p => p.name) };
    });
    console.log(JSON.stringify({ suites }, null, 2));
    return action === "validate" && suites.some(s => s.status !== "available") ? 2 : 0;
  }
  check(["contract", "prepare"].includes(action) && name && !rest.length, "Expected suite list|validate or suite contract|prepare <name> [split]");
  const spec = compile(name, split);
  console.log(JSON.stringify(action === "prepare" ? prepare(spec) : spec, null, 2));
  return 0;
}

module.exports = { compile, prepare, run };
