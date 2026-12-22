const fs = require("fs");
const path = require("path");
const { runMemory } = require("./core.js");
const { MemoryError } = require("./store.js");

const help = `用法：
  csl-agent-kit memory embedding status --json
  csl-agent-kit memory model show|set <provider/model>|reset --json
  csl-agent-kit memory agent status|enable <projectId>|disable --json
  csl-agent-kit memory agent show|retry <jobId> --json
  csl-agent-kit memory agent approve|reject <proposalDigest> --json
  csl-agent-kit memory init [--name <名称>] [--workspace <目录>] --json
  csl-agent-kit memory <命令> --input-file <文件|-> --json
  csl-agent-kit memory plan|propose --input-file <request.json|-> --json
  csl-agent-kit memory entity --input-file <request.json|-> [--dry-run] --json
  csl-agent-kit memory retrieve --input-file <request.json|-> --json
  csl-agent-kit memory sync [--scope user|project] --json
  csl-agent-kit memory reindex [--scope user|project] --json
  csl-agent-kit memory retrieve --query <查询> [--search fts5|vector|hybrid|rerank] [--scope user|project] --json
  csl-agent-kit memory get --id <ID> [--scope user|project] --json

命令：init、plan、propose、remember、retrieve、entity、sync、reindex、get、revise、update、forget、feedback、inspect、maintenance

选项：
  --input-file <文件|->     从文件或标准输入读取 JSON 请求（最多 1 MiB）
  --workspace <目录>       项目解析起点，默认当前目录
  --scope user|project     指定记忆范围，默认当前项目
  --project <ID>           指定已在本机登记的项目
  --query <文本>           retrieve 查询
  --id <ID>                get 或写操作的记忆 ID
  --name <名称>            init 项目名称
  --dry-run                Preview forget or maintenance
  --json                   输出版本化 JSON；错误写入 stderr
  --help                   显示帮助

Use built-in SQLite when available, or sqlite3 >=3.35 with FTS5 and JSON.
默认存储：$CSL_AGENT_KIT_HOME/memory/memory.sqlite；未设置时使用用户 .csl-agent-kit 目录。
项目身份：.csl-agent-kit/memory.json。所有操作均不弹出交互提示。
完整请求格式见 agent-memory Skill 的 references/cli.md。
`;

function parse(args) {
  const options = { json: args.includes("--json"), workspace: process.cwd(), values: {} };
  const valueFlags = new Set(["--input-file", "--workspace", "--scope", "--project", "--query", "--id", "--name", "--search"]);
  const seen = new Set();
  for (let i = 0; i < args.length; i += 1) {
    const flag = args[i];
    if (seen.has(flag)) throw new MemoryError("INVALID_INPUT", `重复参数：${flag}`);
    seen.add(flag);
    if (flag === "--json") continue;
    if (flag === "--dry-run") { options.dryRun = true; continue; }
    if (!valueFlags.has(flag)) throw new MemoryError("INVALID_INPUT", `未知参数：${flag}`);
    const value = args[++i];
    if (!value || value.startsWith("--")) throw new MemoryError("INVALID_INPUT", `${flag} 缺少值。`);
    if (flag === "--input-file") options.inputFile = value;
    else if (flag === "--workspace") options.workspace = path.resolve(value);
    else options.values[flag.slice(2)] = value;
  }
  return options;
}

function request(options) {
  let input = {};
  if (options.inputFile) {
    const content = fs.readFileSync(options.inputFile === "-" ? 0 : options.inputFile, "utf8");
    if (Buffer.byteLength(content) > 1024 * 1024) throw new MemoryError("INVALID_INPUT", "请求不能超过 1 MiB。");
    try { input = JSON.parse(content); } catch { throw new MemoryError("INVALID_INPUT", "请求不是有效 JSON。"); }
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new MemoryError("INVALID_INPUT", "请求必须是 JSON 对象。");
  }
  const { scope, project, ...values } = options.values;
  for (const [key, value] of Object.entries(values)) {
    if (Object.hasOwn(input, key)) throw new MemoryError("INVALID_INPUT", `${key} 同时出现在 JSON 和命令参数中。`);
    input[key] = value;
  }
  if (scope !== undefined || project !== undefined) {
    if (Object.hasOwn(input, "scope")) throw new MemoryError("INVALID_INPUT", "scope 同时出现在 JSON 和命令参数中。");
    input.scope = { kind: scope || "project", ...(project ? { projectId: project } : {}) };
  }
  if (options.dryRun) {
    if (Object.hasOwn(input, "dryRun")) throw new MemoryError("INVALID_INPUT", "dryRun 重复指定。");
    input.dryRun = true;
  }
  return input;
}

function runCli(args) {
  if (!args.length || args[0] === "help" || args.includes("--help")) {
    console.log(help);
    return 0;
  }
  const [operation, ...flags] = args;
  const json = flags.includes("--json");
  try {
    const admin = ['model','agent','embedding'].includes(operation);
    const params = [];
    if (admin) while (flags.length && !flags[0].startsWith('--')) params.push(flags.shift());
    const options = parse(flags);
    if (admin && (options.inputFile || options.dryRun || Object.keys(options.values).length)) throw new MemoryError('INVALID_INPUT','Use positional arguments for administrative commands');
    if(operation==='embedding'&&(params.length!==1||params[0]!=='status'))throw new MemoryError('INVALID_INPUT','Use memory embedding status');
    const response = admin ? {ok:true,data:operation==='embedding'?require('./providers/lifecycle').status():require('./formation/control.js').control(operation,params,options.workspace)}
      : runMemory(operation, request(options), {...options,onIndexPending:code=>{
          console.error(`Memory saved. Vector index pending (${code}). Run memory sync for this scope.`);
        }});
    const result = { apiVersion: 1, ...response };
    if (result.ok) fs.writeFileSync(1,JSON.stringify(result)+'\n');
    else console.error(JSON.stringify(result, null, 2));
    return result.ok ? 0 : 1;
  } catch (error) {
    const result = {
      apiVersion: 1,
      ok: false,
      error: {
        code: error instanceof MemoryError ? error.code : "IO_ERROR",
        message: error.message,
      },
    };
    console.error(json ? JSON.stringify(result, null, 2) : `${result.error.code}: ${result.error.message}`);
    return 1;
  }
}

module.exports = { runCli };
