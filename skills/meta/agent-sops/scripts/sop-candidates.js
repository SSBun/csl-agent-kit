#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const YAML = require('yaml');

const repoSkillDir = path.resolve(__dirname, '..');

function readStdin() {
  return new Promise((resolve) => {
    let input = '';
    process.stdin.on('data', (chunk) => { input += chunk; });
    process.stdin.on('end', () => resolve(input));
    process.stdin.on('error', () => resolve(input));
    setTimeout(() => resolve(input), 800).unref();
  });
}

function parseFrontmatter(text) {
  const match = text.replace(/^\uFEFF/, '').match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) return {};
  const data = YAML.parse(match[1]);
  return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
}

function listMarkdown(dir) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (error) {
    if (error.code !== 'ENOENT') console.error(`Cannot scan SOP directory ${dir}: ${error.message}`);
    return [];
  }

  return entries.sort((a, b) => a.name.localeCompare(b.name)).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== 'references') return listMarkdown(file);
    return entry.isFile() && entry.name.endsWith('.md') ? [file] : [];
  });
}

function loadSops({ workspace = process.cwd(), userSopDir = resolveUserSopDir() } = {}) {
  const projectSopDir = path.join(path.resolve(workspace), '.csl-agent-kit', 'sops');
  const sources = [
    { dir: path.join(repoSkillDir, 'sops'), source: 'built-in' },
    { dir: userSopDir, source: 'user' },
    { dir: projectSopDir, source: 'project' },
  ];
  const byName = new Map();

  for (const { dir, source } of sources) {
    const groups = new Map();
    for (const file of listMarkdown(dir)) {
      try {
        const fm = parseFrontmatter(fs.readFileSync(file, 'utf8'));
        if (!['name', 'description', 'when_to_use'].every((key) =>
          typeof fm[key] === 'string' && fm[key].trim())) continue;
        const name = fm.name.trim();
        const globs = Array.isArray(fm.globs)
          ? fm.globs.filter((glob) => typeof glob === 'string')
          : typeof fm.globs === 'string' ? [fm.globs] : [];
        const sop = { ...fm, file, source, name, globs };
        if (!groups.has(name)) groups.set(name, []);
        groups.get(name).push(sop);
      } catch (error) {
        console.error(`Cannot load SOP ${file}: ${error.message}`);
      }
    }
    for (const [name, matches] of groups) {
      if (matches.length > 1) {
        console.error(`Duplicate SOP name "${name}" in ${source}: ${matches.map(({ file }) => file).join(', ')}`);
        // Do not select an ambiguous definition or expose a lower-precedence fallback.
        byName.delete(name);
        continue;
      }
      byName.set(name, matches[0]);
    }
  }

  return [...byName.values()];
}

function resolveUserSopDir() {
  const dataDir = process.env.CSL_AGENT_KIT_HOME || path.join(process.env.HOME || '', '.csl-agent-kit');
  return process.env.CSL_AGENT_KIT_SOPS_DIR || path.join(dataDir, 'sops');
}

function terms(value) {
  const text = Array.isArray(value) ? value.join(' ') : String(value || '');
  const stopwords = new Set([
    'use', 'when', 'the', 'and', 'for', 'with', 'this', 'that',
    'app', 'build', 'file', 'files', 'project', 'user', 'version',
    '用于',
  ]);
  const ascii = (text.toLowerCase().match(/[a-z0-9+#.]{3,}/g) || [])
    .filter((term) => !stopwords.has(term));
  const cjk = text.split(/[，。；、,.;:：\s/()（）`"'[\]{}]+/)
    .filter((term) => /[\u4e00-\u9fff]/.test(term) && term.length >= 2);
  return [...new Set([...ascii, ...cjk])];
}

function scoreSop(sop, prompt) {
  const lower = prompt.toLowerCase();
  let score = 0;

  if (lower.includes(sop.name.toLowerCase())) score += 10;
  if (lower.includes(sop.name.replace(/-/g, ' ').toLowerCase())) score += 8;

  for (const term of terms([sop.name, sop.when_to_use, sop.globs])) {
    if (lower.includes(term.toLowerCase())) score += term.length >= 5 ? 3 : 2;
  }

  for (const term of terms(sop.do_not_use_when).filter((item) => item.length >= 6)) {
    if (lower.includes(term.toLowerCase())) score -= 6;
  }

  return score;
}

function findCandidates(prompt, sops = loadSops()) {
  return sops
    .filter((sop) => sop.when_to_use)
    .map((sop) => ({ ...sop, score: scoreSop(sop, prompt) }))
    .filter((sop) => sop.score >= 5)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, 3);
}

function formatCandidates(candidates) {
  if (candidates.length === 0) return '';
  const lines = ['Likely SOP candidates:'];
  for (const sop of candidates) {
    const globs = Array.isArray(sop.globs) && sop.globs.length ? ` [globs: ${sop.globs.join(', ')}]` : '';
    lines.push(`- ${sop.name}: ${sop.when_to_use}${globs} (${sop.source}: ${sop.file})`);
  }
  lines.push('Read the full matching SOP before tool use and verify its completion criteria before final.');
  return lines.join('\n');
}

function printCandidates(candidates) {
  const output = formatCandidates(candidates);
  if (output) console.log(output);
}

async function main() {
  if (process.argv.includes('--summaries')) {
    console.log('Agent SOPs is available.');
    console.log('Apply an SOP only when the user task matches its when_to_use or name.');
    console.log('Available SOP summaries:');
    for (const sop of loadSops()) {
      const globs = sop.globs.length ? sop.globs.join(', ') : 'none';
      console.log(`- ${sop.name}: ${sop.when_to_use} [globs: ${globs}] (${sop.source}: ${sop.file})`);
    }
    console.log('Read the full SOP before following it. SOPs never override higher-priority instructions or tool permissions.');
    return;
  }

  try {
    const raw = await readStdin();
    const data = raw.trim() ? JSON.parse(raw.replace(/^\uFEFF/, '')) : {};
    const prompt = String(data.prompt || '').trim();
    if (!prompt) return;
    printCandidates(findCandidates(prompt));
  } catch {
    // Hook output is advisory; never block the session.
  }
}

module.exports = {
  findCandidates,
  formatCandidates,
  loadSops,
  parseFrontmatter,
  scoreSop,
};

if (require.main === module) {
  main();
}
