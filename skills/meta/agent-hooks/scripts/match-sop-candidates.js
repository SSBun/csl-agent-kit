#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const { searchSops, formatCandidates } = require("../../agent-sops/scripts/sop-candidates.js");

const { prompt, workspace } = JSON.parse(fs.readFileSync(0, "utf8"));
if (typeof prompt === "string" && prompt.trim()) {
  const { structuredCandidates, seen = [] } = JSON.parse(process.env.AGENT_HOOKS_HOOK_INPUT || "{}");
  const candidates = searchSops({ workspace: workspace?.root, query: prompt })
    .filter(({ file }) => !seen.includes(file)).slice(0, 3);
  if (candidates.length > 0) {
    const output = structuredCandidates === true
      ? JSON.stringify(candidates.map(({ name, when_to_use, do_not_use_when, globs, source, file, reason }) => ({
        name, when_to_use, do_not_use_when, globs, source, file, reason,
      })))
      : formatCandidates(candidates);
    process.stdout.write(output);
  }
}
