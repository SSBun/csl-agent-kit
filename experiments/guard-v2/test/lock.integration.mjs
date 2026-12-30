import { acquireSession } from "../src/session-lock.mjs";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
import test from "node:test";
import assert from "node:assert/strict";
test(
  "exclusive session lease across processes, reacquire after crash",
  { timeout: 10000 },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), "lease-")),
      path = join(dir, "parent.db");
    const child = spawn(process.execPath, [
      "--input-type=module",
      "-e",
      `import {acquireSession} from '${new URL("../src/session-lock.mjs", import.meta.url)}';globalThis.release=acquireSession(${JSON.stringify(path)});console.log('ready');setInterval(()=>{},1000)`,
    ]);
    t.after(() => {
      if (child.exitCode === null && !child.killed) child.kill();
      rmSync(dir, { recursive: true, force: true });
    });
    const [out] = await once(child.stdout, "data");
    assert.match(String(out), /ready/);
    assert.throws(() => acquireSession(path), /locked/);
    acquireSession(join(dir, "other.db"))();
    const exited = once(child, "exit");
    child.kill("SIGKILL");
    await exited;
    const release = acquireSession(path);
    release();
    release();
    acquireSession(path)();
  },
);
