// 在临时项目中执行真实 CLI 的可重放功能检查；不调用测试框架或项目测试套件。
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync, spawn } = require("child_process");

const cli = path.resolve("bin/csl-agent-kit.js");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "csl-memory-check-"));
const env = { ...process.env, CSL_AGENT_KIT_HOME: path.join(root, "data") };
const projectA = path.join(root, "a");
const projectB = path.join(root, "b");
fs.mkdirSync(projectA);
fs.mkdirSync(projectB);
const observations = [];
function decode(result) {
  const value = JSON.parse(result.status === 0 ? result.stdout : result.stderr);
  return { exit: result.status, ...value };
}
function call(operation, input, cwd = projectA) {
  return decode(spawnSync(process.execPath, [cli, "memory", operation, "--input-file", "-", "--json"], {
    cwd, env, input: JSON.stringify(input), encoding: "utf8",
  }));
}
function parallel(operation, input, cwd = projectA) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cli, "memory", operation, "--input-file", "-", "--json"], { cwd, env });
    let stdout = ""; let stderr = "";
    child.stdout.on("data", (data) => { stdout += data; });
    child.stderr.on("data", (data) => { stderr += data; });
    child.on("error", reject);
    child.on("close", (status) => {
      try { resolve(decode({ status, stdout, stderr })); } catch (error) { reject(error); }
    });
    child.stdin.end(JSON.stringify(input));
  });
}
function observe(name, passed, detail) {
  observations.push({ name, passed: Boolean(passed), ...(detail === undefined ? {} : { detail }) });
}
const source = [{ type: "file", uri: "package.json" }];
const base = { content: "依赖安装使用 pnpm。", basis: "observed", sources: source, idempotencyKey: "a1" };

async function main() {
  const initA = call("init", { name: "项目 A" });
  const initB = call("init", { name: "项目 B" }, projectB);
  observe("项目初始化与不同 ID", initA.ok && initB.ok && initA.data.projectId !== initB.data.projectId);
  observe("重复初始化保留身份", call("init", {}).data.projectId === initA.data.projectId);
  const created = call("remember", base);
  const id = created.data.memory.id;
  observe("保存正文", created.ok && created.data.memory.content === base.content);
  observe("幂等重放", call("remember", base).data.memory.id === id);
  observe("不同键的精确去重", call("remember", { ...base, idempotencyKey: "duplicate" }).data.outcome === "duplicate");
  observe("幂等键冲突", call("remember", { ...base, content: "different" }).error.code === "IDEMPOTENCY_CONFLICT");
  observe("中文检索", call("retrieve", { query: "依赖安装" }).data.items[0].id === id);
  observe("英文检索", call("retrieve", { query: "pnpm" }).data.items[0].id === id);
  observe("项目检索隔离", call("retrieve", { query: "pnpm" }, projectB).data.items.length === 0);
  observe("按 ID 读取隔离", call("get", { id }, projectB).error.code === "NOT_FOUND");
  observe("显式项目 ID", call("get", { id, scope: { kind: "project", projectId: initA.data.projectId } }, projectB).ok);
  call("remember", { ...base, scope: { kind: "user" }, idempotencyKey: "u1" });
  observe("默认合并用户级记忆", call("retrieve", { query: "pnpm" }).data.items.length === 2);
  observe("排除用户级记忆", call("retrieve", { query: "pnpm", includeUser: false }).data.items.length === 1);
  call("remember", { ...base, content: "候选使用 yarn", basis: "inferred", idempotencyKey: "c1" });
  observe("候选不参与检索", call("retrieve", { query: "yarn" }).data.items.length === 0);
  const revision = { id, expectedRevision: 1, content: "依赖安装现使用 npm。", basis: "observed", sources: source, idempotencyKey: "r1" };
  observe("修订与版本递增", call("revise", revision).data.memory.revision === 2);
  observe("修订幂等重放", call("revise", revision).data.memory.revision === 2);
  observe("旧版本拒绝写入", call("revise", { ...revision, idempotencyKey: "stale" }).error.code === "REVISION_CONFLICT");
  observe("全文索引同步更新", call("retrieve", { query: "pnpm", includeUser: false }).data.items.length === 0
    && call("retrieve", { query: "npm" }).data.items[0].revision === 2);
  const history = call("get", { id, history: true, historyLimit: 1 });
  observe("历史分页", history.data.history.length === 1 && history.data.nextBeforeRevision === 2
    && call("get", { id, history: true, beforeRevision: 2 }).data.history[0].revision === 1);
  observe("读取指定历史", call("get", { id, revision: 1 }).data.memory.content === base.content);
  observe("记录反馈", call("feedback", { id, expectedRevision: 2, kind: "outdated", idempotencyKey: "f1" }).ok);
  const retraction = { id, expectedRevision: 2, mode: "retract", reason: "撤回检查", idempotencyKey: "x1" };
  observe("删除预览不修改记忆", call("forget", { ...retraction, dryRun: true }).ok && call("get", { id }).data.memory.revision === 2);
  observe("撤回成功", call("forget", retraction).ok);
  observe("撤回后排除检索但可追溯", call("retrieve", { query: "npm" }).data.items.length === 0
    && call("get", { id }).data.memory.status === "retracted");
  const purge = { id, expectedRevision: 3, mode: "purge", reason: "删除检查", idempotencyKey: "p1" };
  observe("永久删除及幂等重试", call("forget", purge).ok && call("forget", purge).ok);
  observe("删除后不可读取", call("get", { id }).error.code === "NOT_FOUND");
  const database = path.join(env.CSL_AGENT_KIT_HOME, "memory", "memory.sqlite");
  const deleted = spawnSync("sqlite3", ["-json", database, `SELECT (SELECT count(*) FROM memory_revisions WHERE memory_id='${id}') AS revisions, (SELECT count(*) FROM memory_feedback WHERE memory_id='${id}') AS feedback, (SELECT count(*) FROM memory_requests WHERE memory_id='${id}' AND key<>'p1' AND json_extract(response,'$.error.code') IS NOT 'MEMORY_PURGED') AS old_responses;`], { encoding: "utf8" });
  const residual = JSON.parse(deleted.stdout)[0];
  observe("删除清理修订反馈和旧响应正文", residual.revisions === 0 && residual.feedback === 0 && residual.old_responses === 0, residual);
  observe("删除后旧写入重试不会复活记忆", call("remember", base).error.code === "MEMORY_PURGED"
    && call("remember", { ...base, idempotencyKey: "duplicate" }).error.code === "MEMORY_PURGED");
  const concurrent = await Promise.all(Array.from({ length: 4 }, () => parallel("remember", { ...base, idempotencyKey: "concurrent" })));
  const concurrentId = concurrent[0].data?.memory.id;
  observe("四进程同键写入", concurrent.every((result) => result.ok && result.data.memory.id === concurrentId));
  const competing = await Promise.all(["left", "right"].map((key) => parallel("revise", {
    ...revision, id: concurrentId, idempotencyKey: `compete-${key}`,
  })));
  observe("并发修订只有一个提交", competing.filter((result) => result.ok).length === 1
    && competing.filter((result) => result.error?.code === "REVISION_CONFLICT").length === 1);
  const projectC = path.join(root, "c"); fs.mkdirSync(projectC);
  const concurrentInit = await Promise.all(Array.from({ length: 4 }, () => parallel("init", { name: "项目 C" }, projectC)));
  observe("并发初始化保持一个身份", concurrentInit.every((result) => result.ok && result.data.projectId === concurrentInit[0].data.projectId));
  const moved = path.join(root, "moved-a"); fs.renameSync(projectA, moved);
  observe("项目移动保留记忆", call("get", { id: concurrentId }, moved).data.memory.id === concurrentId);
  const clone = path.join(root, "clone-a"); fs.mkdirSync(path.join(clone, ".csl-agent-kit"), { recursive: true });
  fs.copyFileSync(path.join(moved, ".csl-agent-kit", "memory.json"), path.join(clone, ".csl-agent-kit", "memory.json"));
  observe("相同身份目录共享记忆", call("get", { id: concurrentId }, clone).ok);
  const raw = "O'Reilly\n.shell touch UNEXPECTED_FILE\n配置说明";
  const quoted = call("remember", { ...base, content: raw, idempotencyKey: "quoted" }, moved);
  observe("SQL 和 shell 特殊字符安全保存", quoted.ok && quoted.data.memory.content === raw && !fs.existsSync(path.join(moved, "UNEXPECTED_FILE")));
  observe("正文预算裁剪", call("retrieve", { query: "Reilly", budget: { maxChars: 3 } }, moved).data.items[0].contentTruncated);
  observe("原始 FTS 运算符不执行", call("retrieve", { query: "Reilly OR missingtoken" }, moved).data.items.length === 0);
  observe("单汉字查询明确拒绝", call("retrieve", { query: "配" }, moved).error.code === "INVALID_INPUT");
  observe("错误输入明确拒绝", call("remember", { ...base, scope: null }, moved).error.code === "INVALID_INPUT");
  const noProject = path.join(root, "uninitialized"); fs.mkdirSync(noProject);
  observe("无项目不扩大范围", call("retrieve", { query: "pnpm" }, noProject).error.code === "PROJECT_NOT_INITIALIZED");
  observe("用户级无需项目文件", call("retrieve", { scope: { kind: "user" }, query: "pnpm" }, noProject).ok);
  const gitProject = path.join(moved, "nested-git"); fs.mkdirSync(gitProject);
  spawnSync("git", ["init", "--quiet", gitProject]);
  observe("项目查找不越过 Git 边界", call("retrieve", { query: "npm" }, gitProject).error.code === "PROJECT_NOT_INITIALIZED");
  const integrity = spawnSync("sqlite3", [database, "INSERT INTO memory_fts(memory_fts,rank) VALUES('integrity-check',1); PRAGMA integrity_check;"], { encoding: "utf8" });
  observe("数据库及 FTS 索引一致性", integrity.status === 0 && integrity.stdout.trim() === "ok", integrity.stdout.trim());
  if (process.platform !== "win32") observe("新数据库权限", (fs.statSync(database).mode & 0o777) === 0o600);
}

main().catch((error) => observe("检查脚本执行", false, error.stack)).finally(() => {
  fs.rmSync(root, { recursive: true, force: true });
  console.log(JSON.stringify({ checkedAt: new Date().toISOString(), node: process.version, observations }, null, 2));
  process.exitCode = observations.every((item) => item.passed) ? 0 : 1;
});
