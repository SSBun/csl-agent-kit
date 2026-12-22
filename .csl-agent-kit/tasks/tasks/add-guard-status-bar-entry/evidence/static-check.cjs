"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawnSync } = require("node:child_process");
const { createRequire } = require("node:module");
const evidence = __dirname;
const kit = path.resolve(evidence, "../../../../..");
const files = ["pi/extensions/csl-guard.ts", "pi/lib/guard-status.ts", "pi/GUARDS.md", "bin/guards/bridge.js", "bin/guards/deployment.js", "bin/guards/deployment-client.js", "bin/guards/navigation.js", "bin/guards/client.js"];
const check = (value, message) => { if (!value) throw new Error(message); };
for (const entry of JSON.parse(fs.readFileSync(path.join(evidence, "before-manifest.json"), "utf8"))) check(crypto.createHash("sha256").update(fs.readFileSync(path.join(evidence, "before", entry.path))).digest("hex") === entry.sha256, "基线变动：" + entry.path);
for (const file of files) {
  const text = fs.readFileSync(path.join(kit, file), "utf8");
  check(!text.split("\n").some(line => /[\t ]+$/.test(line)), "行尾空白：" + file);
  if (file.endsWith(".js")) { const result = spawnSync(process.execPath, ["--check", path.join(kit, file)], { encoding: "utf8" }); check(result.status === 0, result.stderr); }
}
const typecheck = spawnSync("tsc", ["-p", path.join(evidence, "typecheck.json")], { cwd: kit, encoding: "utf8" });
check(typecheck.status === 0, typecheck.stdout + typecheck.stderr);
const MarkdownIt = createRequire(__filename)(path.join(kit, "node_modules/markdown-it"));
const markdown = fs.readFileSync(path.join(kit, "pi/GUARDS.md"), "utf8");
const tokens = new MarkdownIt().parse(markdown, {});
let localLinks = 0, jsonExamples = 0;
for (const token of tokens) {
  if (token.type === "fence" && token.info.trim() === "json") { JSON.parse(token.content); jsonExamples++; }
  for (const child of token.children || []) {
    if (child.type !== "link_open") continue;
    const href = child.attrGet("href");
    if (!href || /^(?:[a-z]+:|#)/i.test(href)) continue;
    check(fs.existsSync(path.resolve(kit, "pi", decodeURIComponent(href.split("#")[0]))), "本地链接失效：" + href); localLinks++;
  }
}
check(!fs.readFileSync(path.join(kit, "pi/extensions/csl-guard.ts"), "utf8").includes("registerShortcut"), "Guard 快捷键未移除");
const result = { status: "passed", files, baselineFiles: 5, javascriptSyntax: "passed", strictTypecheckAgainstPi: "1.8.0", localMarkdownLinks: localLinks, jsonExamples, guardShortcutsRemoved: true, testsRun: false };
fs.writeFileSync(path.join(evidence, "static-check.json"), JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify(result, null, 2));
