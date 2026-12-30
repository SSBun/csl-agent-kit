import {
  symlinkSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  rmSync,
  cpSync,
  realpathSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const repo = fileURLToPath(new URL("../../../", import.meta.url));
const dir = realpathSync(mkdtempSync(join(tmpdir(), "guard-premerge-")));
const sdk = process.env.PI_SDK;
assert(sdk);
const bin = join(dir, "bin");
mkdirSync(bin);
writeFileSync(
  join(bin, "pi"),
  `#!/bin/sh\nexec "${process.execPath}" "${join(dirname(sdk), "cli.js")}" "$@"\n`,
  { mode: 0o755 },
);
const env = {
  PATH: bin + ":" + process.env.PATH,
  HOME: dir,
  PI_SDK: sdk,
  GUARD_LIVE_JUDGE: process.env.GUARD_LIVE_JUDGE === "1" ? "1" : "0",
  PYTHONDONTWRITEBYTECODE: "1",
  PI_CODING_AGENT_DIR: join(dir, "agent"),
  PI_OFFLINE: "1",
  PI_SKIP_VERSION_CHECK: "1",
  CSL_MEMORY_ENABLED: "0",
  CSL_AGENT_KIT_HOME: join(dir, "kit"),
  npm_config_cache: process.env.HOME + "/.npm",
  npm_config_offline: "true",
  npm_config_audit: "false",
  npm_config_fund: "false",
  LANG: "en_US.UTF-8",
};
function run(cwd, cmd, ...args) {
  const live = cmd === 'python3' && env.GUARD_LIVE_JUDGE === '1';
  if (live && !process.env.DEEPSEEK_API_KEY) throw Error('Live acceptance requires DEEPSEEK_API_KEY');
  return execFileSync(cmd, args, {
    env: live ? { ...env, DEEPSEEK_API_KEY: process.env.DEEPSEEK_API_KEY } : env,
    cwd,
    encoding: "utf8",
    timeout: live ? 360000 : 100000,
    maxBuffer: 4e6,
  });
}
function pack(cwd) {
  return JSON.parse(
    run(cwd, "npm", "pack", "--pack-destination", dir, "--json"),
  )[0];
}
try {
  console.log("Pi", run(dir, "pi", "--version").trim());
  const candidate = pack(repo),
    data = JSON.parse(readFileSync(join(repo, "package.json")));
  const files = join(repo, "experiments/guard-v2");
  console.log(
    "Unmodified npm pack",
    candidate.filename,
    candidate.integrity,
    candidate.files.length,
  );
  assert(
    !candidate.files.some((f) =>
      /^(bin\/guards\/|pi\/lib\/guard-(runtime|execution|controller|storage))/.test(
        f.path,
      ),
    ),
  );
  assert.equal(
    candidate.files.filter((f) => f.path === "pi/extensions/csl-guard.ts")
      .length,
    1,
  );
  assert(candidate.files.some((f) => f.path === "pi/guard-v2/runtime.mjs"));
  const output = run(
    dir,
    "npm",
    "install",
    "--offline",
    "--foreground-scripts",
    "--no-save",
    join(dir, candidate.filename),
  );
  assert.match(output, /llama-install\.js/);
  console.log("PASS prepack and postinstall, offline memory disabled");
  const installed = join(dir, "node_modules", data.name);
  for (let i = 0; i < 2; i++) {
    const report = JSON.parse(
      run(
        installed,
        process.execPath,
        "bin/csl-agent-kit.js",
        "install",
        "--json",
      ),
    );
    assert(report.ok);
    const settings = JSON.parse(
      readFileSync(join(env.PI_CODING_AGENT_DIR, "settings.json")),
    );
    console.log("Registration", settings.packages);
    assert.equal(
      settings.packages.filter(
        (x) =>
          realpathSync(join(env.PI_CODING_AGENT_DIR, x.source ?? x)) ===
          installed,
      ).length,
      1,
    );
  }
  console.log("PASS CLI install and repeat registration");
  assert(!existsSync(join(installed, "experiments")));
  const modes = process.argv.slice(2);
  env.GUARD_INSTALLED = installed;
  if (!modes.length) {
    const external = join(dir, "probe");
    const harness = join(external, "experiments/guard-v2");
    mkdirSync(harness, { recursive: true });
    symlinkSync(join(installed, "pi/guard-v2"), join(harness, "src"), "dir");
    symlinkSync(join(installed, "bin"), join(external, "bin"), "dir");
    cpSync(join(files, "test"), join(harness, "test"), { recursive: true });
    const sdkLog = run(
      external,
      process.execPath,
      "--test",
      "--test-concurrency=2",
      ...["goal", "loop", "hybrid-a", "hybrid-b", "hybrid-c", "abort"].map(
        (n) => join(harness, "test", n + ".e2e.mjs"),
      ),
    );
    assert.match(sdkLog, /# pass 8\b/);
    assert.match(sdkLog, /# fail 0\b/);
    console.log("Installed SDK core, separate from CLI host");
    console.log(sdkLog);
  }
  for (const mode of modes.length
    ? modes
    : [
        "goal",
        "loop",
        "hybrid-a",
        "hybrid-b",
        "hybrid-c",
        "esc",
        "parallel",
        "parallel-esc",
        "review",
        "restart",
        "resume",
        "disabled",
      ]) {
    console.log("Installed auto-discovery:", mode);
    console.log(
      run(dir, "python3", join(files, "test/terminal.py"), mode).trim(),
    );
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
