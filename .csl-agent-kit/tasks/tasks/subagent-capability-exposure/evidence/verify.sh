set -euo pipefail
root=$PWD
e=$root/.csl-agent-kit/tasks/tasks/subagent-capability-exposure/evidence
d=$(mktemp -d)
mkdir -p "$d/pi" "$d/tests/fixtures"
cp -R pi/lib pi/extensions "$d/pi/"
cp tests/fixtures/{agent-session,agent-memory-session,worker-session}.mjs "$d/tests/fixtures/"
for dir in bin skills pi/agents; do ln -s "$root/$dir" "$d/$dir"; done
ln -s /Users/caishilin/.pi/agent/install/releases/1.10.0/node_modules "$d/node_modules"
for folder in "$root" "$d"; do (
cd "$folder"
node -p 'require("./node_modules/@earendil-works/pi-coding-agent/package.json").version'
shasum -a256 pi/lib/subagent-{delegation,exposure,registry,runtime}.ts pi/lib/settings-overlay.ts pi/extensions/csl-subagent.ts
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --input-type=module <"$e/settings.mjs"
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --input-type=module -e 'import {delegatedSession} from "./tests/fixtures/agent-session.mjs";import {memoryProbe} from "./tests/fixtures/agent-memory-session.mjs";import {workerPilot} from "./tests/fixtures/worker-session.mjs";console.log("delegation",await delegatedSession(),"memory",await memoryProbe(),"worker",await workerPilot())'
for probe in subagent-session-explorer/evidence/explorer subagent-session-rollout/evidence/reviewer subagent-session-rollout/evidence/mcp; do node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --input-type=module <"$root/.csl-agent-kit/tasks/tasks/$probe.mjs"; done
); done
