"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { isDeepStrictEqual } = require("node:util");
const { checkSkill, routingCases, walkFiles } = require("./check-skills");

const hash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const record = x => x !== null && typeof x === "object" && !Array.isArray(x);
const text = x => typeof x === "string" && x.trim().length > 0;

function contract(directory) {
  const { name, failures } = checkSkill(directory);
  if (failures.length) throw new Error(JSON.stringify(failures));
  const cases = [];
  const read = file => JSON.parse(fs.readFileSync(file, "utf8"));
  const triggers = path.join(directory, "evals/trigger_cases.json");
  if (fs.existsSync(triggers)) {
    const { items } = routingCases(read(triggers), [], triggers);
    for (const { text: input, expected, bucket } of items) {
      cases.push({ kind: "routing", input, expected, bucket });
    }
  }
  const behavior = path.join(directory, "evals/contract_cases.json");
  if (fs.existsSync(behavior)) {
    const data = read(behavior);
    const ids = new Set();
    if (data?.version !== 1 || !Array.isArray(data.cases) || !data.cases.length) throw new Error(`Invalid contract: ${behavior}`);
    for (const row of data.cases) {
      if (!text(row?.id) || ids.has(row.id) || !text(row.given) || !record(row.expect) || !Object.keys(row.expect).length) {
        throw new Error(`Invalid or duplicate behavior case: ${row?.id}`);
      }
      ids.add(row.id);
      cases.push({ kind: "behavior", input: row.given, key: row.id, expected: row.expect });
    }
  }
  const files = walkFiles(directory).map(file => [path.relative(directory, file).split(path.sep).join("/"),
    createHash("sha256").update(fs.readFileSync(file)).digest("hex")]).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  const source = hash(files);
  const seen = new Set();
  for (const row of cases) {
    row.id = hash([name, row.kind, row.key, row.input]);
    if (seen.has(row.id)) throw new Error(`Duplicate evaluation input: ${row.input}`);
    seen.add(row.id);
  }
  cases.sort((a, b) => a.id.localeCompare(b.id, "en"));
  const spec = { version: 1, name, source, cases };
  return { ...spec, digest: hash(spec) };
}

function prepare({ name, digest, cases }) {
  if (!cases.length) throw new Error(`No evaluation cases for ${name}`);
  return { name, digest, requests: cases.map(({ id, kind, input }) => ({ id, kind, input })) };
}

function score(spec, data) {
  prepare(spec);
  if (data?.digest !== spec.digest || !text(data.source) || !["synthetic", "observed"].includes(data.mode) || !Array.isArray(data.results)) {
    throw new Error("Missing provenance or stale evaluation digest");
  }
  const pending = new Map(spec.cases.map(row => [row.id, row]));
  const routing = { tp: 0, tn: 0, fp: 0, fn: 0 };
  const behavior = { passed: 0, total: 0 };
  const misses = [];
  for (const row of data.results) {
    const item = pending.get(row?.id);
    if (!item) throw new Error(`Unknown or repeated observation: ${row?.id}`);
    pending.delete(row.id);
    const hit = isDeepStrictEqual(item.expected, row.actual);
    if (item.kind === "routing") {
      if (typeof row.actual !== "boolean") throw new Error("Expected a boolean routing observation");
      routing[row.actual ? (hit ? "tp" : "fp") : (hit ? "tn" : "fn")]++;
    } else {
      if (!record(row.actual)) throw new Error("Expected an observed behavior object");
      behavior.total++;
      if (hit) behavior.passed++;
    }
    if (!hit) misses.push(item.id);
  }
  if (pending.size) throw new Error(`Missing ${pending.size} observations`);
  const { tp, fp, fn } = routing;
  routing.precision = tp + fp ? tp / (tp + fp) : null;
  routing.recall = tp + fn ? tp / (tp + fn) : null;
  return { name: spec.name, digest: spec.digest, source: data.source, mode: data.mode,
    total: spec.cases.length, routing, behavior, misses };
}

module.exports = { contract, prepare, score };
