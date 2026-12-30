#!/usr/bin/env bash
# Run from the repository root with the newest installed Pi SDK selected explicitly.
set -euo pipefail
: "${PI_SDK:?Set PI_SDK to the installed dist/index.js}"
sdk=$(cd "$(dirname "$PI_SDK")/.." && pwd -P)
node -e 'const p=require(process.argv[1]); if(p.name!=="@earendil-works/pi-coding-agent")process.exit(1);console.log("Pi",p.version,"Node",process.version)' "$sdk/package.json"
root=$PWD
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
cp -R skills pi tests evals bin package.json "$scratch/"
mkdir -p "$scratch/node_modules/@earendil-works" "$scratch/home"
for f in "$root"/node_modules/* "$sdk"/node_modules/*; do
  [[ ! -e "$f" || -e "$scratch/node_modules/${f##*/}" ]] || ln -s "$f" "$scratch/node_modules/"
done
ln -s "$sdk"/node_modules/@earendil-works/* "$sdk" "$scratch/node_modules/@earendil-works/"
cd "$scratch"
export HOME="$scratch/home" CSL_AGENT_KIT_HOME="$scratch/home/kit" PI_CODING_AGENT_DIR="$scratch/home/pi" PI_OFFLINE=1 PI_SKIP_VERSION_CHECK=1
# No bundled roles, Task storage, Guard, skills or extension entrypoints.
mkdir -p bare/pi bare/tests bare/evals
cp -R pi/lib bare/pi/
cp tests/subagent-environment.e2e.mjs bare/tests/
cp evals/faux-registry.mjs bare/evals/
node --experimental-strip-types --test --test-name-pattern='bare SDK' bare/tests/subagent-environment.e2e.mjs
if [[ -n "${TSC_JS:-}" ]]; then
  node "$TSC_JS" --noEmit --allowImportingTsExtensions --skipLibCheck --module preserve --target es2023 pi/extensions/csl-subagent.ts pi/lib/settings-overlay.ts
  echo 'TypeScript passed'
fi
node --experimental-strip-types --test tests/subagent-{components,faults}.test.mjs tests/subagent-{main,cli,environment}.e2e.mjs tests/pi-subagent*.test.mjs
if [[ ${SUBAGENT_PTY:-0} == 1 ]]; then
  PI_SDK="$sdk/dist/index.js" python3 tests/subagent-terminal.py
fi
if [[ ${SUBAGENT_LIVE:-0} == 1 ]]; then
  status=0
  for mode in --extract --choose-role --arithmetic; do
    node tests/subagent-model.live.mjs "$mode" || status=1
  done
  exit "$status"
fi
