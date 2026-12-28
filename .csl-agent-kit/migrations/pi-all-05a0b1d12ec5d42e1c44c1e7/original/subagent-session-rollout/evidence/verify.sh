set -euo pipefail
root=$PWD
e=$root/.csl-agent-kit/tasks/tasks/subagent-session-rollout/evidence
d=$(mktemp -d)
mkdir -p "$d/pi" "$d/tests/fixtures"
cp -R pi/lib pi/extensions "$d/pi/"
cp tests/fixtures/{worker-session,agent-session}.mjs "$d/tests/fixtures/"
for dir in bin skills pi/agents; do ln -s "$root/$dir" "$d/$dir"; done
ln -s /Users/caishilin/.pi/agent/install/releases/1.10.0/node_modules "$d/node_modules"
export DEFAULT_SESSION=1
for folder in "$root" "$d"; do (
cd "$folder"
node -p 'require("./node_modules/@earendil-works/pi-coding-agent/package.json").version'
shasum -a 256 pi/lib/{csl-settings,subagent-session,subagent-delegation,subagent-registry,subagent-runtime}.ts pi/extensions/csl-subagent.ts
for probe in archive reviewer load mcp; do
node --expose-gc --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --input-type=module <"$e/$probe.mjs"
done
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --input-type=module <"$root/.csl-agent-kit/tasks/tasks/subagent-session-explorer/evidence/explorer.mjs"
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --input-type=module -e 'import {workerPilot} from "./tests/fixtures/worker-session.mjs";import {delegatedSession} from "./tests/fixtures/agent-session.mjs";console.log("worker",await workerPilot(),"agent",await delegatedSession())'
if [[ $folder == "$d" && ${LIVE:-0} == 1 ]]; then node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --input-type=module <"$e/live.mjs"; fi
); done
