'use strict';
// Post-hoc reader evaluation. Reconstruct only synthetic text, never real memories.
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os'),
  assert = require('node:assert/strict'),
  crypto = require('node:crypto');
const { options, modelConfig } = require('../../bin/memory/formation/agent');
const hash = (b) => crypto.createHash('sha256').update(b).digest('hex');
const raw = fs.readFileSync(
  path.join(__dirname, 'unified-results.jsonl'),
  'utf8',
);
assert.equal(
  hash(raw),
  'a796182ea8e061b1323e423ebd2db32ef536efd060e60f51d2c3cf553c267dc6',
);
const rows = raw.trim().split('\n').slice(1).map(JSON.parse);
const names = [
    'Orchard',
    'Beacon',
    'Glacier',
    'Meadow',
    'Thimble',
    'Anchor',
    'Neon',
    'Current',
    'Fern',
    'Opal',
    'Strand',
  ],
  peers = [
    'Fence',
    'Puma',
    'Haven',
    'Tulip',
    'Kite',
    'Monsoon',
    'Loft',
    'Bronze',
    'Waffle',
    'Garden',
    'Frost',
  ],
  reasons = [
    'seasonal traffic',
    'ticket validation',
    'urgent dispatch',
    'camera calibration',
    'archival checksums',
    'delayed billing',
    'barcode generation',
    'audio compression',
    'overnight replication',
    'image export',
    'warehouse coordination',
  ];
function text(key) {
  const [i, t] = key.split('-'),
    a = names[i],
    b = peers[i];
  return (
    {
      route: `${a} relies on ${b} for handoff.`,
      sink: `${b} archives into Spool${String.fromCharCode(65 + Number(i))}.`,
      old: `${a} default database is Flint.`,
      new: `${a} default database is Jasper.`,
      reason: `The ${a} rollout was requested for ${reasons[i]}.`,
    }[t] || `${a} ${t} documentation references a separate planning worksheet.`
  );
}
const ids = [0, 1, 12, 13, 24, 25, 36, 37];
const order = ids.flatMap((j, i) =>
  [...['AC', 'CA', 'CA', 'AC'][i % 4]].map((arm) => [j, arm]),
);
const lock = {
  source: hash(raw),
  reader: hash(fs.readFileSync(__filename)),
  model: 'magpie/codex/gpt-6.3-astra',
  sdk: '1.10.0',
  order,
};
function score(file) {
  const [header, ...records] = fs
    .readFileSync(file, 'utf8')
    .trim()
    .split('\n')
    .map(JSON.parse);
  assert.deepEqual(header, lock);
  assert.deepEqual(
    records.map((x) => [x.j, x.arm]),
    order,
  );
  for (const arm of 'AC') {
    let pass = 0,
      tokens = 0;
    const missed = [];
    for (const x of records.filter((x) => x.arm === arm)) {
      tokens += x.tokens || 0;
      const r = rows.find((y) => x.j === y.j && y.arm === arm);
      const expected =
        x.j % 4 === 0
          ? 'Jasper'
          : 'Spool' + String.fromCharCode(66 + Math.floor(x.j / 4));
      const citations = x.answer?.sources;
      if (
        !x.error &&
        x.answer?.value === expected &&
        Array.isArray(citations) &&
        citations.length === r.want.length &&
        r.want.every((k) =>
          citations.some(
            (n) => Number.isInteger(n) && r.items[n - 1]?.[1] === k,
          ),
        )
      )
        pass++;
      else missed.push(x.j);
    }
    console.log({ arm, pass, missed, tokens });
  }
}
async function main([file, sdkPath]) {
  if (file === 'score') return score(sdkPath);
  const sdk = await import(require('node:url').pathToFileURL(sdkPath).href);
  assert.equal(sdk.VERSION, lock.sdk);
  const agentDir =
    process.env.PI_CODING_AGENT_DIR || path.join(os.homedir(), '.pi/agent');
  const model = modelConfig('show', undefined, agentDir);
  assert.equal(model.provider + '/' + model.id, lock.model);
  const runtime = await sdk.ModelRuntime.create({
    authPath: path.join(agentDir, 'auth.json'),
    modelsPath: path.join(agentDir, 'models.json'),
    allowModelNetwork: false,
  });
  const actual = runtime.getModel(model.provider, model.id);
  assert(actual);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'u18-reader-'));
  try {
    fs.writeFileSync(file, JSON.stringify(lock) + '\n', { flag: 'wx' });
    for (const [j, arm] of order) {
      const r = rows.find((x) => x.j === j && x.arm === arm);
      const a = names[1 + Math.floor(j / 4)];
      const input = {
        question:
          j % 4 === 0
            ? `What is the current default database of ${a}?`
            : `Where are ${a} records archived through its handoff dependency? Give the ultimate destination.`,
        records: r.items.map(([, k], i) => ({ id: i + 1, text: text(k) })),
      };
      const config = options(
        sdk,
        runtime,
        actual,
        { root },
        agentDir,
        () => {},
      );
      config.tools = [];
      config.customTools = [];
      config.resourceLoader.getSystemPrompt = () =>
        `Use only the provided records. Return JSON {"value":"exact name", "sources":[1]} with the minimum set of numeric record IDs proving every link. If conflicting or incomplete use {"value":"unknown","sources":[]}. Order alone is not evidence.`;
      const { session, modelFallbackMessage } =
        await sdk.createAgentSession(config);
      const x = { j, arm, inputHash: hash(JSON.stringify(input)) };
      const timer = setTimeout(() => void session.abort(), 90000);
      try {
        assert(
          !modelFallbackMessage &&
            !session.sessionFile &&
            !session.getActiveToolNames().length,
        );
        await session.prompt(JSON.stringify(input));
        const m = session.messages.at(-1);
        assert.equal(m.provider + '/' + m.model, lock.model);
        x.tokens = m.usage.totalTokens;
        assert.equal(m.stopReason, 'stop');
        x.answer = JSON.parse(session.getLastAssistantText());
      } catch (e) {
        x.error = e.code || 'invalid-response';
      } finally {
        clearTimeout(timer);
        await session.dispose();
      }
      fs.appendFileSync(file, JSON.stringify(x) + '\n');
    }
    score(file);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}
main(process.argv.slice(2)).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
