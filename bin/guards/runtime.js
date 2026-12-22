"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const net = require("node:net");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");
const VERSION = require("../../package.json").version;
const PROTOCOL = 1;
const MAX_FRAME = 128 * 1024;
const ID = /^[a-f0-9]{20}$/;

function fail(code, message) { throw Object.assign(new Error(message), { code }); }
function hash(value) { return crypto.createHash("sha256").update(value).digest("hex").slice(0, 20); }
function id() { return crypto.randomBytes(10).toString("hex"); }
function text(value, name, max = 8000) {
  if (typeof value !== "string" || !value.trim() || value.length > max) fail("INVALID_INPUT", `${name} must contain 1-${max} characters`);
  return value.trim();
}
function goalMode(value) {
  if (value !== "single" && value !== "scheduled") fail("INVALID_CONFIG", "goalMode must be single or scheduled");
  return value;
}
const GUARD_HOOKS = ["timer", "target_settled", "target_error"];
function normalizeDispatchHooks(value, hooks = GUARD_HOOKS) {
  if (!Array.isArray(value) || value.length > GUARD_HOOKS.length || value.some(hook => !GUARD_HOOKS.includes(hook) || !hooks.includes(hook))) {
    fail("INVALID_HOOK", "Dispatch hooks must be enabled Guard hooks: timer, target_settled, or target_error.");
  }
  return [...new Set(value)];
}
function dispatchHooks(config) {
  const hooks = config.hooks ?? [];
  return config.dispatchHooks ?? (hooks.includes("timer") ? ["timer"] : hooks);
}
function normalizedInstruction(text) {
  return text.normalize("NFKC").trim().toLowerCase().replace(/[\s\p{P}]+/gu, " ").trim();
}
function missingSupervisionFields(config) {
  return config.goal?.trim() ? [] : ["监督目标"];
}
function clean(value, max = 2000) { return String(value ?? "").replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, " ").replace(/\bBearer\s+\S+/gi, "Bearer [redacted]").replace(/\bsk-[A-Za-z0-9_-]+/g, "[redacted-key]").slice(0, max); }
function root() { return path.resolve(process.env.CSL_AGENT_KIT_HOME || path.join(os.homedir(), ".csl-agent-kit"), "guards"); }
function privateDir(dir) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const stat = fs.lstatSync(dir);
  if (!stat.isDirectory() || stat.isSymbolicLink() || typeof process.getuid === "function" && stat.uid !== process.getuid()) fail("UNSAFE_PATH", `Not a private directory: ${dir}`);
  fs.chmodSync(dir, 0o700);
  return dir;
}
function location(targetId, guardId) {
  if (!ID.test(targetId) || guardId !== undefined && !ID.test(guardId)) fail("INVALID_ID", "Invalid Guard or target identity");
  const base = path.join(root(), "targets", targetId);
  return guardId ? path.join(base, "guards", guardId) : base;
}
function socketPath(key) {
  if (!ID.test(key)) fail("INVALID_ID", "Invalid socket identity");
  const endpoint = path.join(root(), "s", `${key}.sock`);
  if (Buffer.byteLength(endpoint) > 100) fail("SOCKET_PATH_LONG", "Guard Unix socket path exceeds 100 bytes; use a shorter CSL_AGENT_KIT_HOME");
  return endpoint;
}
function read(file) {
  try {
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 2 * 1024 * 1024 || typeof process.getuid === "function" && stat.uid !== process.getuid()) fail("UNSAFE_PATH", `Unsafe Guard file: ${file}`);
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) { if (error.code === "ENOENT") return null; throw error; }
}
function write(file, value) {
  privateDir(path.dirname(file));
  const temporary = `${file}.${id()}.tmp`;
  const fd = fs.openSync(temporary, "wx", 0o600);
  try { fs.writeFileSync(fd, `${JSON.stringify(value, null, 2)}\n`); fs.fsyncSync(fd); }
  finally { fs.closeSync(fd); }
  try { fs.renameSync(temporary, file); } finally { if (fs.existsSync(temporary)) fs.unlinkSync(temporary); }
}
function processIdentity(pid = process.pid) {
  if (!Number.isSafeInteger(pid) || pid < 1) return null;
  try {
    process.kill(pid, 0);
    const started = execFileSync("ps", ["-p", String(pid), "-o", "lstart="], { encoding: "utf8", timeout: 2000 }).trim();
    return started ? { pid, started } : null;
  } catch { return null; }
}
function alive(owner) {
  if (!Number.isSafeInteger(owner?.pid) || owner.pid < 1 || !owner.started) return null;
  try { process.kill(owner.pid, 0); } catch (error) { return error.code === "ESRCH" ? false : null; }
  const current = processIdentity(owner.pid);
  return current === null ? null : current.started === owner.started;
}
function acquire(file, owner, { reconnect = false } = {}) {
  privateDir(path.dirname(file));
  let bytes = `${JSON.stringify(owner)}\n`;
  const create = () => { const fd = fs.openSync(file, "wx", 0o600); try { fs.writeFileSync(fd, bytes); fs.fsyncSync(fd); } finally { fs.closeSync(fd); } };
  try { create(); } catch (error) {
    if (error.code !== "EEXIST") throw error;
    const existing = read(file);
    if (reconnect && existing?.instanceId === owner.instanceId && existing.pid === owner.pid && existing.started === owner.started) return () => {
      const current = read(file);
      if (current?.instanceId === owner.instanceId && current.pid === owner.pid && current.started === owner.started) fs.unlinkSync(file);
    };
    if (alive(existing) !== false) fail("LOCKED", "This target or Guard already has a live or unverifiable owner");
    const reaper = `${file}.reaper`;
    const fd = fs.openSync(reaper, "wx", 0o600);
    try {
      if (alive(read(file)) !== false) fail("LOCKED", "Guard lock owner changed or cannot be verified");
      fs.unlinkSync(file); create();
    } finally { fs.closeSync(fd); fs.unlinkSync(reaper); }
  }
  return () => { if (fs.existsSync(file) && fs.readFileSync(file, "utf8") === bytes) fs.unlinkSync(file); };
}
function list(targetId) {
  const dir = path.join(location(targetId), "guards");
  try { return fs.readdirSync(dir).filter(name => ID.test(name)).map(name => read(path.join(dir, name, "config.json"))).filter(Boolean); }
  catch (error) { if (error.code === "ENOENT") return []; throw error; }
}
function credentials(config, side = "guard") {
  return side === "target" ? { endpoint: config.owner.endpoint, token: config.owner.token, identity: { targetId: config.targetId, ownerId: config.owner.instanceId } }
    : { endpoint: config.endpoint, token: config.token, identity: { targetId: config.targetId, ownerId: config.owner.instanceId, guardId: config.guardId, generation: config.generation } };
}
function envelope(auth, value) { return { v: PROTOCOL, version: VERSION, token: auth.token, ...auth.identity, ...value }; }
function authenticate(auth, message) {
  const supplied = Buffer.from(typeof message.token === "string" ? message.token : "");
  const expected = Buffer.from(auth.token);
  if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) fail("UNAUTHORIZED", "Guard IPC authentication failed");
  if (message.v !== PROTOCOL || message.version !== VERSION) fail("VERSION_MISMATCH", "Guard IPC package/protocol mismatch; stop old instances before using a different package");
  for (const [key, value] of Object.entries(auth.identity)) if (message[key] !== value) fail("IDENTITY_MISMATCH", "Guard IPC instance does not match");
}
function frame(socket, value) {
  const bytes = `${JSON.stringify(value)}\n`;
  if (Buffer.byteLength(bytes) > MAX_FRAME) fail("TOO_LARGE", "Guard IPC frame exceeds 128 KiB");
  if (socket.writableLength > 1024 * 1024) { socket.destroy(); return; }
  socket.write(bytes);
}
function receive(socket, onMessage) {
  let pending = Buffer.alloc(0);
  socket.on("data", chunk => {
    pending = Buffer.concat([pending, chunk]);
    for (;;) {
      const end = pending.indexOf(10);
      // The wire limit includes the newline. One read can contain several frames.
      if ((end < 0 ? pending.length : end) >= MAX_FRAME) { socket.destroy(new Error("Guard IPC frame too large")); return; }
      if (end < 0) break;
      const line = pending.subarray(0, end); pending = pending.subarray(end + 1);
      try { onMessage(JSON.parse(line.toString("utf8"))); } catch { socket.destroy(); return; }
    }
  });
}
async function listen(auth, handler) {
  privateDir(path.dirname(auth.endpoint));
  if (fs.existsSync(auth.endpoint)) fail("SOCKET_EXISTS", "Guard endpoint already exists; do not overwrite an unverified socket");
  const sockets = new Set();
  const server = net.createServer(socket => {
    if (sockets.size >= 32) { socket.destroy(); return; }
    sockets.add(socket);
    const closeHandlers = [];
    const connection = { send: value => frame(socket, value), onClose: callback => closeHandlers.push(callback) };
    socket.on("error", () => {});
    socket.on("close", () => { sockets.delete(socket); for (const callback of closeHandlers) callback(); });
    let authorized = false;
    const handshake = setTimeout(() => { if (!authorized) socket.destroy(); }, 3000);
    socket.on("close", () => clearTimeout(handshake));
    receive(socket, message => {
      try { authenticate(auth, message); authorized = true; clearTimeout(handshake); }
      catch (error) { frame(socket, { id: message.id, error: { code: error.code, message: error.message } }); socket.end(); return; }
      if (typeof message.id !== "string" || message.id.length > 100 || typeof message.method !== "string") { socket.destroy(); return; }
      Promise.resolve().then(() => handler(message.method, message.params || {}, connection, message)).then(
        result => { if (!socket.destroyed) frame(socket, { id: message.id, result }); },
        error => { if (!socket.destroyed) frame(socket, { id: message.id, error: { code: error.code || "GUARD_ERROR", message: clean(error.message) } }); },
      ).catch(() => socket.destroy());
    });
  });
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(auth.endpoint, resolve); });
  fs.chmodSync(auth.endpoint, 0o600);
  return async () => {
    for (const socket of sockets) socket.destroy();
    await new Promise(resolve => server.close(resolve));
  };
}
function connect(auth, onEvent = () => {}) {
  const socket = net.createConnection(auth.endpoint);
  const pending = new Map();
  socket.on("error", () => {});
  socket.on("close", () => {
    for (const item of pending.values()) { clearTimeout(item.timer); item.reject(new Error("Guard IPC disconnected; request outcome may be unknown")); }
    pending.clear(); onEvent({ type: "disconnected" });
  });
  receive(socket, message => {
    const item = pending.get(message.id);
    if (!item) { onEvent(message); return; }
    pending.delete(message.id); clearTimeout(item.timer);
    if (message.error) item.reject(Object.assign(new Error(message.error.message), { code: message.error.code })); else item.resolve(message.result);
  });
  return {
    request(method, params = {}, timeout = 5000) {
      if (socket.destroyed) return Promise.reject(new Error("Guard IPC is disconnected"));
      const requestId = id();
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => { pending.delete(requestId); reject(new Error("Guard IPC timed out; inspect state before retry")); }, timeout);
        pending.set(requestId, { resolve, reject, timer });
        try { frame(socket, envelope(auth, { id: requestId, method, params })); } catch (error) { clearTimeout(timer); pending.delete(requestId); reject(error); }
      });
    },
    close() { socket.destroy(); },
  };
}
async function request(auth, method, params, timeout) {
  const peer = connect(auth);
  try { return await peer.request(method, params, timeout); } finally { peer.close(); }
}
module.exports = { VERSION, PROTOCOL, MAX_FRAME, ID, fail, hash, id, text, goalMode, normalizeDispatchHooks, dispatchHooks, normalizedInstruction, missingSupervisionFields, clean, root, privateDir, location, socketPath, read, write, processIdentity, alive, acquire, list, credentials, listen, connect, request };
