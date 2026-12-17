#!/usr/bin/env node
"use strict";

const { runCli } = require("./lib/cli.js");
const {
  HOST_CAPABILITIES,
  createEvent,
  runEvent,
} = require("./lib/runtime.js");
const {
  evaluateCondition,
  globRegex,
  parseMarkdown,
  safeRegexTest,
  validateCondition,
} = require("./lib/rule.js");

if (require.main === module) {
  const [command, ...args] = process.argv.slice(2);
  process.exit(runCli([command || "help", ...args]));
}

module.exports = {
  HOST_CAPABILITIES,
  createEvent,
  evaluateCondition,
  globRegex,
  parseMarkdown,
  runCli,
  runEvent,
  safeRegexTest,
  validateCondition,
};
