---
schema: agent-hooks/v1
event: before-tool
action: run-script
description: Enforce commit-guard review-marker rules. Block temporary notes in staged content while permitting working-tree notes.
enabled: true
script: check-code-review-commit.js
timeout: 30
on-error: block
---
