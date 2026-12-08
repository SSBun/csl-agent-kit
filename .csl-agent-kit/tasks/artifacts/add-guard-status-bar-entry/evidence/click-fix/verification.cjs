"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawnSync } = require("node:child_process");
const kit = path.resolve(__dirname, "../../../../../..");
const hash = file => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const command = args => { const result = spawnSync(args[0], args.slice(1), { cwd: kit, encoding: "utf8" }); if (result.status !== 0) throw new Error(result.stdout + result.stderr); };
command([process.execPath, "--check", "bin/guards/navigation.js"]);
command(["tsc", "-p", ".csl-agent-kit/tasks/artifacts/add-guard-status-bar-entry/evidence/typecheck.json"]);
command(["git", "diff", "--check", "--", "pi/GUARDS.md"]);
for (const file of ["pi/lib/guard-status.ts", "pi/extensions/csl-guard.ts"]) if (hash(path.join(kit, file)) !== hash(path.join(__dirname, "before", file))) throw new Error("Unrelated click implementation changed: " + file);
const markdown = require(path.join(kit, "node_modules/markdown-it"))();
const tokens = markdown.parse(fs.readFileSync(path.join(kit, "pi/GUARDS.md"), "utf8"), {});
for (const token of tokens) for (const child of token.children || []) {
  if (child.type !== "link_open") continue;
  const href = child.attrGet("href");
  if (href && !/^(?:[a-z]+:|#)/i.test(href) && !fs.existsSync(path.resolve(kit, "pi", href.split("#")[0]))) throw new Error("Missing Markdown link: " + href);
}
const result = { status: "passed", navigationSyntax: true, strictTypesAgainstPi: "1.8.0", markdownLinks: true, previousMouseBindingUnchanged: true, previousGuardExtensionUnchanged: true, navigationSha256: hash(path.join(kit, "bin/guards/navigation.js")), testsRun: false };
fs.writeFileSync(path.join(__dirname, "verification-result.json"), JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify(result, null, 2));
