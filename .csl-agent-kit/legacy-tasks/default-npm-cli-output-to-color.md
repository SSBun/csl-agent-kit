---
legacy: true
task_id: default-npm-cli-output-to-color
reason: historical
source_sha256: 8e6a227f5506fbccdf83069c69442c5f47c3e9f693990e533e043431578815e2
---

# Default NPM CLI Output To Color

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/default-npm-cli-output-to-color/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/default-npm-cli-output-to-color/original.md)

```
# Default NPM CLI Output To Color

## Plan

- [x] Add a regression test proving default non-JSON output contains ANSI colors.
- [x] Change automatic color mode to default-on while preserving explicit opt-out.
- [x] Keep JSON output color-free and update documentation.
- [x] Run CLI tests, package checks, and diff verification.

## Review

Changed human-readable CLI output to use ANSI colors by default, including non-TTY output.

Behavior:

- Default: colors enabled.
- `--color`: colors explicitly enabled, overriding `NO_COLOR`.
- `--no-color`: colors disabled.
- `NO_COLOR=1`: default colors disabled.
- `--json`: always valid color-free JSON.

TDD verification:

- RED: the new default-color test failed because non-TTY output was previously plain text.
- GREEN: all six CLI output tests pass after changing color auto-mode to default-on.

Verification performed:

- `npm run test:cli`
- `node bin/csl-agent-kit.js install --yes --dry-run`
- `NO_COLOR=1 node bin/csl-agent-kit.js install --yes --dry-run`
- `npm run check:cli`
- `npm pack --dry-run --json`
- `git diff --check -- bin/csl-agent-kit.js tests/cli-install-output.test.js README.md tasks/lessons.md tasks/todo.md`
```

## 计划

```
[
  {
    "id": "s1",
    "description": "Add a regression test proving default non-JSON output contains ANSI colors."
  },
  {
    "id": "s2",
    "description": "Change automatic color mode to default-on while preserving explicit opt-out."
  },
  {
    "id": "s3",
    "description": "Keep JSON output color-free and update documentation."
  },
  {
    "id": "s4",
    "description": "Run CLI tests, package checks, and diff verification."
  }
]
```
