import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, appendFileSync, rmSync, linkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import register from '../pi/extensions/csl-file-protection.ts';

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'csl-write-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const tools = new Map(), events = new Map();
  register({ registerTool: tool => tools.set(tool.name, tool), on: (event, handler) => events.set(event, handler) });
  const path = join(cwd, 'api.js');
  writeFileSync(path, 'one\ntwo');
  function call(name, args = {}, id = 'direct', parentToolCallId) {
    events.get('tool_call')({ toolCallId: id, parentToolCallId });
    return tools.get(name).execute(id, { path, ...args }, undefined, undefined, { cwd });
  }
  return { call, events, path, text: () => readFileSync(path, 'utf8') };
}
const replace = { content: 'replacement' };
const patch = { edits: [{ oldText: 'one', newText: 'changed' }] };

test('resume and external changes invalidate both mutations, even for an unchanged edit match', async t => {
  const { call, events, path, text } = fixture(t);
  await assert.rejects(call('write', replace), /Write blocked/);
  await call('read');
  appendFileSync(path, '\nexternal');
  await assert.rejects(call('edit', patch), /Write blocked/);
  await assert.rejects(call('write', replace), /Write blocked/);
  await call('read');
  events.get('session_start')();
  await assert.rejects(call('write', replace), /Write blocked/);
  await call('read');
  await call('edit', patch);
  assert.equal(text(), 'changed\ntwo\nexternal');
});

test('pages, creation, hard links and version continuity', async t => {
  const { call, path, text } = fixture(t);
  await call('read', { limit: 1 });
  await assert.rejects(call('write', replace), /Write blocked/);
  await call('read', { offset: 2 });
  await call('write', replace);
  await call('write', { content: 'short' });
  assert.equal(text(), 'short');
  await call('write', { path: path + '.new', content: 'created' });
  linkSync(path, path + '.link');
  await call('read');
  await assert.rejects(call('write', replace), /links/);
});

test('a read in the same model turn or a different nested operation cannot authorize replacement', async t => {
  const { call, events } = fixture(t);
  events.get('turn_start')();
  await call('read');
  await assert.rejects(call('write', replace), /Write blocked/);
  await call('read', {}, 'parent/1', 'parent');
  await assert.rejects(call('write', replace, 'other/1', 'other'), /Write blocked/);
  await call('write', replace, 'parent/2', 'parent');
  events.get('turn_end')();
  events.get('turn_start')();
  await assert.rejects(call('write', replace), /Write blocked/);
});
