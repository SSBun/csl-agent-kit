---
schema: agent-hooks/v1
event: prompt-submit
action: run-script
description: Match SOP candidates for a message delivered to Pi.
enabled: true
script: match-sop-candidates.js
timeout: 5
inject-output: true
when:
  path: /host/name
  op: eq
  value: pi
---
