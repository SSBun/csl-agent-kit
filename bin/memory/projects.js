const fs = require("fs");
const path = require("path");
const { randomUUID } = require("crypto");
const { spawnSync } = require("child_process");
const { MemoryError, text } = require("./store.js");

const projectPattern = /^prj_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function projectId(value) {
  if (typeof value !== "string" || !projectPattern.test(value)) {
    throw new MemoryError("INVALID_PROJECT", "projectId 必须是 memory init 生成的项目 ID。");
  }
  return value;
}

function locate(workspace) {
  const directory = fs.realpathSync(workspace);
  if (!fs.statSync(directory).isDirectory()) throw new MemoryError("INVALID_PROJECT", "workspace 必须是目录。");
  const git = spawnSync("git", ["-C", directory, "rev-parse", "--show-toplevel"], { encoding: "utf8" });
  const boundary = git.status === 0 ? fs.realpathSync(git.stdout.trim()) : path.parse(directory).root;
  let current = directory;
  while (true) {
    const file = path.join(current, ".csl-agent-kit", "memory.json");
    if (fs.existsSync(file)) return { root: current, file };
    if (current === boundary || current === path.dirname(current)) break;
    current = path.dirname(current);
  }
  const root = git.status === 0 ? boundary : directory;
  return { root, file: path.join(root, ".csl-agent-kit", "memory.json") };
}

function readProject(location) {
  let value;
  try {
    value = JSON.parse(fs.readFileSync(location.file, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") throw new MemoryError("PROJECT_NOT_INITIALIZED", "当前项目未初始化，请先运行 memory init。");
    throw new MemoryError("INVALID_PROJECT", "项目 memory.json 无法读取或不是有效 JSON。");
  }
  if (!value || value.schemaVersion !== 1 || typeof value.name !== "string" || !value.name.trim()) {
    throw new MemoryError("INVALID_PROJECT", "项目 memory.json 的版本或名称无效。");
  }
  projectId(value.projectId);
  return { ...location, projectId: value.projectId, name: value.name };
}

function initializeProject(workspace, name) {
  const location = locate(workspace);
  if (fs.existsSync(location.file)) return readProject(location);
  const value = {
    schemaVersion: 1,
    projectId: `prj_${randomUUID()}`,
    name: name || path.basename(location.root),
  };
  if (typeof value.name !== "string" || !value.name.trim() || value.name.length > 200) {
    throw new MemoryError("INVALID_INPUT", "项目名称必须为 1 到 200 个字符。");
  }
  fs.mkdirSync(path.dirname(location.file), { recursive: true });
  const temporary = `${location.file}.${randomUUID()}.tmp`;
  try {
    fs.writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, { flag: "wx", mode: 0o644 });
    // A hard link publishes complete bytes without replacing a concurrent initializer.
    try { fs.linkSync(temporary, location.file); } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
  } finally {
    fs.rmSync(temporary, { force: true });
  }
  return readProject(location);
}

function resolveScope(input, workspace, store, readOnly = false) {
  const scope = input.scope === undefined ? { kind: "project" } : input.scope;
  if (!scope || typeof scope !== "object" || Array.isArray(scope) || !["user", "project"].includes(scope.kind)) {
    throw new MemoryError("INVALID_INPUT", "scope.kind 必须是 user 或 project。");
  }
  if (Object.keys(scope).some((key) => !["kind", "projectId"].includes(key))) {
    throw new MemoryError("INVALID_INPUT", "scope 含未知字段。");
  }
  if (scope.kind === "user") {
    if (scope.projectId !== undefined) throw new MemoryError("INVALID_INPUT", "用户级范围不能包含 projectId。");
    return { kind: "user", projectId: null };
  }
  if (scope.projectId !== undefined) {
    const id = projectId(scope.projectId);
    if (!store.query(`SELECT id FROM projects WHERE id=${text(id)};`).length) {
      throw new MemoryError("PROJECT_NOT_FOUND", "该项目尚未在本机登记，请在项目目录运行 memory init。");
    }
    return { kind: "project", projectId: id };
  }
  const project = readProject(locate(workspace));
  const registered = store.query(`SELECT project_id FROM project_locations WHERE path=${text(project.root)};`)[0];
  if (registered && registered.project_id !== project.projectId) {
    throw new MemoryError('PROJECT_MISMATCH', 'Workspace identity changed. Check memory.json and explicitly run init to rebind.');
  }
  if (!registered && !readOnly) registerProject(store, project);
  return { kind: 'project', projectId: project.projectId };
}

function registerProject(store, project) {
  store.query(`BEGIN IMMEDIATE;
    INSERT INTO projects(id,name,created_at) VALUES(${text(project.projectId)},${text(project.name)},${text(new Date().toISOString())})
      ON CONFLICT(id) DO UPDATE SET name=excluded.name;
    INSERT INTO project_locations(path,project_id) VALUES(${text(project.root)},${text(project.projectId)})
      ON CONFLICT(path) DO UPDATE SET project_id=excluded.project_id;
    COMMIT;`);
}

module.exports = { initializeProject, resolveScope, registerProject, locate, readProject };
