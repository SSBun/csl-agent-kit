#!/usr/bin/env node
'use strict';
const fs = require('node:fs'),
  path = require('node:path');
const temporal = require('./bitemporal');
const { runMemory } = require('../memory/core');
function main([op, directory, ...rest]) {
  if (op === '--help')
    return {
      usage:
        'node bin/experimental/temporal-cli.js init|remember|put|read NEW_OR_EXPERIMENTAL_DIRECTORY (JSON via stdin except init)',
    };
  if (
    !directory ||
    rest.length ||
    !['init', 'remember', 'put', 'read'].includes(op)
  )
    throw Error('Invalid arguments. See --help');
  const root = path.resolve(directory),
    home = path.join(root, 'private'),
    file = path.join(home, 'memory/memory.sqlite'),
    marker = path.join(root, 'temporal-project.json');
  process.env.CSL_AGENT_KIT_HOME = home;
  for (const key of Object.keys(process.env))
    if (key.startsWith('GIT_')) delete process.env[key];
  if (op === 'init') {
    fs.mkdirSync(root, { mode: 0o700 });
    try {
      if (
        require('../memory/projects').locate(root).root !==
        fs.realpathSync(root)
      )
        throw Error('Choose a separate workspace outside existing projects');
      fs.mkdirSync(path.dirname(file), { recursive: true });
      temporal.create(file);
      const project = runMemory('init', {}, { workspace: root }).data;
      if (fs.realpathSync(project.root) !== fs.realpathSync(root))
        throw Error('Choose a separate workspace outside existing projects');
      fs.writeFileSync(
        marker,
        JSON.stringify({ projectId: project.projectId }),
        { flag: 'wx' },
      );
      return { projectId: project.projectId };
    } catch (e) {
      fs.rmSync(root, { force: true, recursive: true });
      throw e;
    }
  }
  const { projectId } = JSON.parse(fs.readFileSync(marker, 'utf8'));
  const projects = require('../memory/projects');
  if (projects.readProject(projects.locate(root)).projectId !== projectId)
    throw Error('Project binding changed');
  const input = JSON.parse(fs.readFileSync(0, 'utf8'));
  if (op === 'remember') {
    if (input.scope !== undefined) throw Error('Project only');
    const reply = runMemory(op, input, { workspace: root });
    if (!reply.ok) throw Error(reply.error.code);
    return reply.data;
  }
  const graph = temporal.open(file, projectId);
  try {
    return op === 'read' ? graph.read(input) : { edgeId: graph.put(input) };
  } finally {
    graph.close();
  }
}
try {
  console.log(JSON.stringify(main(process.argv.slice(2))));
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
