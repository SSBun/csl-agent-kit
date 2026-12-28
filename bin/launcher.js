const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const commands = path.join(__dirname, 'commands');
const entry = path.join(commands, 'csl-agent-kit');

function installLauncher(dryRun) {
  const directory = path.join(os.homedir(), '.local', 'bin');
  const destination = path.join(directory, 'csl-agent-kit');
  const result = { destination, entry, dryRun };
  if (process.platform === 'win32' || __dirname.split(path.sep).includes('_npx')) {
    return { ...result, status: 'skipped', warning: 'Use a persistent POSIX installation for the user launcher.' };
  }
  try {
    fs.accessSync(entry, fs.constants.X_OK);
    const existing = fs.lstatSync(destination, { throwIfNoEntry: false });
    if (existing) {
      const target = existing.isSymbolicLink() && fs.readlinkSync(destination);
      if (target === entry) result.status = 'current';
      else {
        return { ...result, status: 'conflict', warning: `Preserved existing command at ${destination}` };
      }
    } else {
      result.status = 'create';
      if (!dryRun) {
        fs.mkdirSync(directory, { recursive: true });
        fs.symlinkSync(entry, destination);
      }
    }
    if (!(process.env.PATH || '').split(path.delimiter).includes(directory)) {
      result.warning = `Add ${directory} to PATH to use the launcher.`;
    }
    return result;
  } catch (error) {
    return { ...result, status: 'unavailable', warning: error.message };
  }
}

function loadCli() {
  // Only expose the package's dedicated command directory to this Pi process.
  if (process.platform !== 'win32' && !commands.includes(path.delimiter)) {
    const search = process.env.PATH?.split(path.delimiter) ?? [];
    process.env.PATH = [commands, ...search.filter(dir => dir !== commands)].join(path.delimiter);
  }
  const quote = value => `'${value.replaceAll("'", "'\\''")}'`;
  return `Use ${quote(process.execPath)} ${quote(path.join(__dirname, 'csl-agent-kit.js'))} as the csl-agent-kit command for this session. If task setup fails, resolve the error before doing task work.`;
}

module.exports = { installLauncher, loadCli };
