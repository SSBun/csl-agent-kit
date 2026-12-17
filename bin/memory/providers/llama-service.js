'use strict';
// Keep native code and GPU resources out of Pi and short-lived CLI processes.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { createHash } = require('node:crypto');
const { spawn } = require('node:child_process');
const weights = require('./llama-install');
const task =
  'Retrieve engineering memories that directly help answer the query, including applicable decisions, facts and verified solutions.';
const model = createHash('sha256')
  .update(
    JSON.stringify([
      weights.sha,
      'node-llama-cpp@3.22.4',
      task,
      'last-eos-1024-v1',
    ]),
  )
  .digest('hex');
const [, , command, socket, idle] = process.argv;

async function serve() {
  process.umask(0o077);
  // The OS releases the writer lock even after SIGKILL. Only its owner removes the socket.
  const lock = new (require('node:sqlite').DatabaseSync)(
    path.join(path.dirname(socket), 'service.lock'),
  );
  try {
    lock.exec('BEGIN IMMEDIATE');
  } catch (e) {
    if (e.errcode === 5) return;
    throw e;
  }
  fs.rmSync(socket, { force: true });
  const file = weights.file();
  await weights.verify(file);
  const { getLlama, LlamaLogLevel } = await import('node-llama-cpp');
  const llama = await getLlama({
    gpu:
      process.platform === 'darwin' && process.arch === 'arm64'
        ? 'metal'
        : false,
    build: 'never',
    logLevel: LlamaLogLevel.error,
  });
  const encoder = await llama.loadModel({
    modelPath: file,
    gpuLayers: llama.gpu ? 'max' : 0,
  });
  const context = await encoder.createEmbeddingContext({
    contextSize: 1088,
    batchSize: 1088,
  });
  const eos = encoder.tokens.eos;
  if (eos !== 151643) throw Error('Unexpected tokenizer');
  async function vector(input) {
    const ids = encoder
      .tokenize(input, false, 'trimLeadingSpace')
      .slice(0, 1023);
    ids.push(eos);
    if (context.calculateInputLength([...ids]) !== ids.length)
      throw Error('Unexpected special tokens');
    const values = Array.from((await context.getEmbeddingFor(ids)).vector);
    if (
      values.length !== 1024 ||
      !values.every(Number.isFinite) ||
      !(Math.hypot(...values) > 0)
    )
      throw Error('Invalid vector');
    return values;
  }
  let timer,
    active = 0;
  function arm() {
    clearTimeout(timer);
    if (!active)
      timer = setTimeout(
        () => server.close(() => process.exit(0)),
        Number(idle) * 1000,
      );
  }
  const server = http.createServer(async (req, res) => {
    res.setHeader('Connection', 'close');
    res.setHeader('Content-Type', 'application/json');
    if (req.method === 'GET' && req.url === '/status') {
      res.end(
        JSON.stringify({
          pid: process.pid,
          model,
          device: llama.gpu || 'cpu',
          engine: 'llama.cpp',
        }),
      );
      return;
    }
    if (req.method !== 'POST' || req.url !== '/infer' || active >= 16) {
      res.writeHead(503).end();
      return;
    }
    active++;
    arm();
    try {
      let body = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 2097152) throw Error('Oversize');
      }
      const { op, query, texts } = JSON.parse(body);
      const inputs = op === 'query' ? [query] : texts;
      if (
        !['documents', 'query', 'queries'].includes(op) ||
        !Array.isArray(inputs) ||
        !inputs.length ||
        inputs.length > 16
      )
        throw Error('Invalid request');
      const values = [];
      for (const text of inputs) {
        if (typeof text !== 'string' || !text.trim())
          throw Error('Invalid input');
        values.push(
          await vector(
            op === 'documents' ? text : `Instruct: ${task}\nQuery: ${text}`,
          ),
        );
      }
      res.end(JSON.stringify({ model, values }));
    } catch {
      res.writeHead(400).end();
    } finally {
      active--;
      arm();
    }
  });
  server.requestTimeout = 15000;
  server.setTimeout(15000);
  server.listen(socket, () => {
    fs.chmodSync(socket, 0o600);
    arm();
  });
  // Keep the SQLite connection reachable for the lifetime of this server.
  server.once('close', () => lock.close());
}
function ensure() {
  const child = spawn(process.execPath, [__filename, 'serve', socket, idle], {
    stdio: 'ignore',
    detached: true,
    cwd: __dirname,
  });
  child.unref();
  child.on('error', () => process.exit(1));
  child.on('exit', (code) => {
    if (code !== 0) process.exit(1);
  });
  const deadline = Date.now() + 45000;
  function retry() {
    if (Date.now() >= deadline) process.exit(1);
    setTimeout(check, 100);
  }
  function check() {
    const req = http.get(
      { socketPath: socket, path: '/status', timeout: 1000 },
      (res) => {
        let data = '';
        res.on('data', (s) => {
          data += s;
        });
        res.on('end', () => {
          if (JSON.parse(data).model === model) process.exit(0);
          else process.exit(1);
        });
      },
    );
    req.on('timeout', () => req.destroy());
    req.on('error', retry);
  }
  check();
}
if (require.main === module) {
  if (command === 'serve') serve().catch(() => process.exit(1));
  else if (command === 'ensure') ensure();
}
module.exports = { model };
