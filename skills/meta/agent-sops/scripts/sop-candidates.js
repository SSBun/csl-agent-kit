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

function listMarkdown(dir, log = console.error) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (error) {
    if (error.code !== 'ENOENT') log(`Cannot scan SOP directory ${dir}: ${error.message}`);
    return [];
  }

  return entries.sort((a, b) => a.name.localeCompare(b.name)).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== 'references') return listMarkdown(file, log);
    return entry.isFile() && entry.name.endsWith('.md') ? [file] : [];
  });
}

function sopSources({ workspace = process.cwd(), userSopDir = resolveUserSopDir(), scope = 'all' } = {}) {
  const projectSopDir = path.join(path.resolve(workspace), '.csl-agent-kit', 'sops');
  const builtIn = { dir: path.join(repoSkillDir, 'sops'), source: 'built-in' };
  const user = { dir: userSopDir, source: 'user' };
  const project = { dir: projectSopDir, source: 'project' };
  if (scope === 'project') return [project];
  if (scope === 'global') return [builtIn, user];
  return [builtIn, user, project];
}

function scanSource({ dir, source }, log) {
  const groups = new Map();
  for (const file of listMarkdown(dir, log)) {
    try {
      const fm = parseFrontmatter(fs.readFileSync(file, 'utf8'));
      if (!['name', 'description', 'when_to_use'].every((key) =>
        typeof fm[key] === 'string' && fm[key].trim())) continue;
      const name = fm.name.trim();
      const globs = Array.isArray(fm.globs)
        ? fm.globs.filter((glob) => typeof glob === 'string')
        : typeof fm.globs === 'string' ? [fm.globs] : [];
      const category = typeof fm.category === 'string' ? fm.category.trim() : '';
      const sop = { ...fm, file, source, name, globs, category };
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push(sop);
    } catch (error) {
      log(`Cannot load SOP ${file}: ${error.message}`);
    }
  }
  return groups;
}

function loadFromSources(sources, log = console.error) {
  const byName = new Map();

  for (const entry of sources) {
    const groups = scanSource(entry, log);
    for (const [name, matches] of groups) {
      if (matches.length > 1) {
        log(`Duplicate SOP name "${name}" in ${entry.source}: ${matches.map(({ file }) => file).join(', ')}`);
        // Do not select an ambiguous definition or expose a lower-precedence fallback.
        byName.delete(name);
        continue;
      }
      byName.set(name, matches[0]);
    }
  }

  return [...byName.values()];
}

function loadSops({ workspace = process.cwd(), userSopDir = resolveUserSopDir(), scope = 'all', quiet = false } = {}) {
  return loadFromSources(sopSources({ workspace, userSopDir, scope }), quiet ? () => {} : console.error);
}

function loadScopedSops({ scope, workspace = process.cwd(), userSopDir = resolveUserSopDir(), quiet = false } = {}) {
  if (scope !== 'global' && scope !== 'project') throw new Error('scope must be global or project');
  return loadFromSources(sopSources({ workspace, userSopDir, scope }), quiet ? () => {} : console.error);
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

function scoreSop(sop, prompt, { penalizeExclusions = true } = {}) {
  const lower = prompt.toLowerCase();
  let score = 0;

  if (lower.includes(sop.name.toLowerCase())) score += 10;
  if (lower.includes(sop.name.replace(/-/g, ' ').toLowerCase())) score += 8;

  for (const term of terms([sop.name, sop.when_to_use, sop.globs])) {
    if (lower.includes(term.toLowerCase())) score += term.length >= 5 ? 3 : 2;
  }

  if (penalizeExclusions) {
    for (const term of terms(sop.do_not_use_when).filter((item) => item.length >= 6)) {
      if (lower.includes(term.toLowerCase())) score -= 6;
    }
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

const operationTerms = {
  启动: 'launching startup',
  构建: 'build compiling',
  调试: 'debug debugging',
  签名: 'signing codesign entitlements',
  公证: 'notarization notarizing staple',
  打包: 'packaging archive export',
  发布: 'release publishing distribution',
  安装: 'install installer',
  解码: 'decoding Decodable',
  日志: 'logging Logger OSLog',
};

function workspaceFile(workspace, file) {
  if (!file) return '';
  const relative = path.relative(path.resolve(workspace), path.resolve(workspace, file));
  if (!relative || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) return '';
  return relative.split(path.sep).join('/');
}

function normalizeSearchPhrase(value) {
  if (typeof value !== 'string') return '';
  const words = value.normalize('NFKC').toLowerCase()
    .replace(/\p{Script=Han}/gu, ' $& ')
    .match(/[\p{L}\p{N}+#]+/gu);
  return words ? words.join(' ') : '';
}

function matchExplicitQuery(sop, phrase, nameTerms) {
  const name = normalizeSearchPhrase(sop.name);
  if (name === phrase) return { priority: 4, reason: 'normalized SOP name' };

  const alias = [sop.aliases ?? []].flat().find((value) => {
    const normalized = normalizeSearchPhrase(value);
    return normalized && ` ${phrase} `.includes(` ${normalized} `);
  });
  if (alias) return { priority: 3, reason: `alias matches ${alias.trim()}` };

  const nameMatches = name.split(' ').filter((word) => nameTerms.has(word));
  if (nameMatches.length) {
    return { priority: 2, reason: `SOP name matches ${nameMatches.join(', ')}` };
  }

  const description = normalizeSearchPhrase(sop.description);
  if (phrase.length > 1 && ` ${description} `.includes(` ${phrase} `)) {
    return { priority: 1, reason: 'description matches the query phrase' };
  }
  return null;
}

function searchSops({ workspace = process.cwd(), query = '', operation = '', filePath = '', fileEvidence = '', requirePath = false, explicitQuery = false }, sops = loadSops({ workspace })) {
  const request = [query, operation].filter(Boolean).join('\n');
  const lower = request.toLowerCase();
  const names = new Set(lower.match(/[a-z0-9_-]+/g));
  const abbreviations = [...new Set(request.match(/\b[A-Z]{3,}\b/g))];
  const queryPhrase = explicitQuery ? normalizeSearchPhrase(query) : '';
  const queryNameTerms = new Set(queryPhrase.includes(' ') ? terms(queryPhrase) : [queryPhrase]);
  const expanded = [request, ...Object.entries(operationTerms)
    .filter(([phrase]) => request.includes(phrase)).map(([, words]) => words)].join(' ');
  const file = workspaceFile(workspace, filePath);
  const symbols = new Set(fileEvidence.slice(0, 8192).match(/\b[A-Za-z_][A-Za-z0-9_]{4,}\b/g));
  const browsing = !request.trim() && !filePath && !requirePath;
  if (filePath && !file) return [];
  const globRegex = file ? require('../../agent-hooks/scripts/lib/rule.js').globRegex : null;
  const exact = sops.find((sop) => query.trim().toLowerCase() === sop.name.toLowerCase());
  if (exact && !requirePath) return [{ ...exact, score: 100, reason: 'exact SOP name' }];

  const matches = [];
  for (const sop of sops) {
    const named = names.has(sop.name.toLowerCase());
    const matchedGlobs = globRegex ? sop.globs.filter((glob) => globRegex(glob).test(file)) : [];
    const pathMatched = matchedGlobs.length > 0;
    if (requirePath && !pathMatched) continue;
    const specificPath = matchedGlobs.some((glob) => !/^(?:\*\*\/)?\*\.[^/]+$/.test(glob));
    const matchingSymbol = pathMatched && (sop.when_to_use.match(/\b[A-Z][A-Za-z0-9_]*[A-Z][A-Za-z0-9_]*\b/g) || [])
      .find((symbol) => symbols.has(symbol));
    const textScore = scoreSop(sop, expanded, { penalizeExclusions: false });
    const abbreviationScore = abbreviations.reduce((sum, word) => {
      if (sop.name.toLowerCase().split('-').includes(word.toLowerCase())) return sum + 4;
      return sum + (sop.when_to_use.includes(word) ? 2 : 0);
    }, 0);
    const exactName = named ? 100 : 0;
    const score = exactName + textScore + abbreviationScore + (specificPath ? 6 : pathMatched ? 2 : 0) + (matchingSymbol ? 12 : 0);
    const queryMatch = queryPhrase ? matchExplicitQuery(sop, queryPhrase, queryNameTerms) : null;
    if (!browsing && !queryMatch && score < 5 && !(pathMatched && !request.trim() && !requirePath)) continue;
    const reason = named ? 'named in the request' : [
      queryMatch?.reason,
      pathMatched && `path matches ${matchedGlobs[0]}`,
      matchingSymbol && `file uses ${matchingSymbol}`,
      !queryMatch && (textScore > 0 || abbreviationScore > 0) && 'task or operation matches',
    ].filter(Boolean).join(', ') || 'catalog entry';
    matches.push({ sop: { ...sop, score, reason }, queryPriority: queryMatch?.priority ?? 0 });
  }
  return matches.sort((a, b) =>
    b.queryPriority - a.queryPriority || b.sop.score - a.sop.score || a.sop.name.localeCompare(b.sop.name),
  ).map(({ sop }) => sop);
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
      const category = sop.category ? ` [category: ${sop.category}]` : '';
      console.log(`- ${sop.name}: ${sop.when_to_use}${category} [globs: ${globs}] (${sop.source}: ${sop.file})`);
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
  loadScopedSops,
  loadSops,
  parseFrontmatter,
  scoreSop,
  searchSops,
  workspaceFile,
};

if (require.main === module) {
  main();
}
