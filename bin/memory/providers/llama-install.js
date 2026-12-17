'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createHash } = require('node:crypto');
const { spawn, execFile } = require('node:child_process');
const run = require('node:util').promisify(execFile);
const revision = '370f27d7550e0def9b39c1f16d3fbaa13aa67728';
const name = 'Qwen3-Embedding-0.6B-Q8_0.gguf';
const url = `https://huggingface.co/Qwen/Qwen3-Embedding-0.6B-GGUF/resolve/${revision}/${name}`;
const sha = '06507c7b42688469c4e7298b0a1e16deff06caf291cf0a5b278c308249c3e439';
const size = 639150592;
const block = 8 * 1024 * 1024;
function progress() {
  // The partial file is preallocated. Count only durable range markers.
  const markers = file() + '.partial.ranges';
  let downloaded = 0;
  try {
    const done = new Set(fs.readFileSync(markers, 'utf8').split('\n'));
    for (let start = 0; start < size; start += block)
      if (done.has(String(start))) downloaded += Math.min(block, size - start);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  return { downloaded, total: size };
}
const dir = () =>
  path.resolve(
    process.env.CSL_AGENT_KIT_HOME || path.join(os.homedir(), '.csl-agent-kit'),
    'memory',
    'models',
    revision,
  );
const file = () => path.join(dir(), name);
const disabled = () =>
  process.env.CSL_MEMORY_ENABLED === '0' ||
  process.env.CSL_MEMORY_EMBEDDING === '0';
const selected = () =>
  !disabled() &&
  !process.env.CSL_MEMORY_SOCKET &&
  !process.env.CSL_MEMORY_EMBEDDING_DIR;
function supported() {
  if (
    process.platform === 'win32' ||
    !process.getBuiltinModule?.('node:sqlite')
  )
    return false;
  try {
    require.resolve('node-llama-cpp');
    return true;
  } catch {
    return false;
  }
}
function installed() {
  const s = fs.lstatSync(file(), { throwIfNoEntry: false });
  return s?.isFile() && s.size === size;
}
async function verify(filename) {
  const digest = createHash('sha256');
  for await (const chunk of fs.createReadStream(filename)) digest.update(chunk);
  if (digest.digest('hex') !== sha) throw Error('MODEL_CHECKSUM');
}
function state() {
  if (!supported()) return 'unsupported';
  if (installed()) return 'installed';
  try {
    const info = JSON.parse(
      fs.readFileSync(path.join(dir(), 'download.json'), 'utf8'),
    );
    if (info.state === 'checksum_failed') return 'checksum_failed';
    if (info.state === 'downloading' && Date.now() - info.at < 3600000)
      return 'downloading';
    return 'download_failed';
  } catch {
    return 'not_installed';
  }
}
function start(args = []) {
  if (!selected() || !supported()) return;
  const child = spawn(process.execPath, [__filename, 'prepare', ...args], {
    cwd: __dirname,
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  child.once('error', () => {});
  child.unref();
}
async function download() {
  fs.mkdirSync(dir(), { mode: 0o700, recursive: true });
  const db = new (require('node:sqlite').DatabaseSync)(
    path.join(dir(), 'install.lock'),
  );
  const report = (state) =>
    fs.writeFileSync(
      path.join(dir(), 'download.json'),
      JSON.stringify({ state, at: Date.now() }),
      { mode: 0o600 },
    );
  const tmp = file() + '.partial';
  try {
    for (let i = 0; ; i++) {
      if (installed()) return;
      try {
        db.exec('BEGIN IMMEDIATE');
        break;
      } catch (e) {
        if (e.errcode !== 5 || i >= 1800) throw e;
        await new Promise((resolve) => setTimeout(resolve, 1000));
        if (state() === 'download_failed') throw Error('MODEL_DOWNLOAD_FAILED');
      }
    }
    if (installed()) return;
    report('downloading');
    const out = fs.openSync(
      tmp,
      fs.constants.O_CREAT | fs.constants.O_RDWR | fs.constants.O_NOFOLLOW,
      0o600,
    );
    const progress = tmp + '.ranges';
    const done = new Set(
      fs.statSync(tmp).size && fs.existsSync(progress)
        ? fs.readFileSync(progress, 'utf8').trim().split('\n')
        : [],
    );
    try {
      fs.ftruncateSync(out, size);
      // Keep bounded ranges in memory. Publish only the complete pinned artifact.
      let next = 0,
        failure;
      async function part() {
        while (!failure && next < size) {
          const from = next,
            to = Math.min(size, (next += block)) - 1;
          if (done.has(String(from))) continue;
          for (let attempt = 0; attempt < 6; attempt++) {
            try {
              const { stdout } = await run(
                'curl',
                [
                  '-q',
                  '--http1.1',
                  '-fsSL',
                  '--proto',
                  '=https',
                  '--proto-redir',
                  '=https',
                  '--connect-timeout',
                  '15',
                  '--max-time',
                  '90',
                  '--range',
                  `${from}-${to}`,
                  `${url}?part=${from}&attempt=${attempt}`,
                ],
                { encoding: 'buffer', maxBuffer: block + 1, timeout: 95000 },
              );
              if (
                stdout.length !== to - from + 1 ||
                fs.writeSync(out, stdout, 0, stdout.length, from) !==
                  stdout.length
              )
                throw Error('MODEL_RANGE');
              fs.appendFileSync(progress, `${from}\n`, { mode: 0o600 });
              break;
            } catch (e) {
              if (attempt === 5) failure = e;
              else
                await new Promise((resolve) =>
                  setTimeout(resolve, 1000 * 2 ** attempt),
                );
            }
          }
        }
      }
      await Promise.all(Array.from({ length: 6 }, part));
      if (failure) throw failure;
      fs.fsyncSync(out);
    } finally {
      fs.closeSync(out);
    }
    await verify(tmp).finally(() => fs.rmSync(progress, { force: true }));
    fs.renameSync(tmp, file());
    report('installed');
  } catch (e) {
    if (db.isTransaction)
      report(
        e.message === 'MODEL_CHECKSUM' ? 'checksum_failed' : 'download_failed',
      );
    throw e;
  } finally {
    db.close();
  }
}
module.exports = {
  start,
  selected,
  disabled,
  supported,
  progress,
  state,
  installed,
  file,
  verify,
  sha,
};
if (require.main === module) {
  if (process.argv[2] === 'prepare') {
    if (selected() && supported())
      download()
        .then(() => {
          if (process.argv[3])
            require('../formation/defaults').index(
              process.argv[3],
              process.argv[4],
            );
        })
        .catch(() => {
          process.exitCode = 1;
        });
  } else if (
    __dirname.split(path.sep).includes('node_modules') &&
    process.env.npm_config_dry_run !== 'true'
  ) {
    try {
      if (!installed()) start();
    } catch {
      /* Retry on first Pi startup. */
    }
  }
}
