set -eu
out=$(mktemp -d)
d=evals/experiments/authorization
eval_cli(){ node evals/scripts/evals.js "$@"; }
for file in evals/scripts/*.js; do node --check "$file"; done
node -e 'require("yaml").parse(require("fs").readFileSync(".github/workflows/validate.yml","utf8"))'
eval_cli tests list |node -pe 'JSON.parse(require("fs").readFileSync(0)).files.length'
eval_cli tests run integration |grep dryRun
eval_cli experiment prepare "$d/dataset.json" > "$out/requests.json"
eval_cli runner "$out/requests.json" "$out/events.jsonl" demo --offline
eval_cli analysis recover "$d/dataset.json" "$out/events.jsonl" > "$out/run.json"
eval_cli analysis metrics "$d/dataset.json" "$out/run.json" |grep -E '"failed":|"passed":'
eval_cli suite prepare execution-evidence > "$out/e2.json"
eval_cli runner "$out/e2.json" "$out/e2.jsonl" demo --offline
eval_cli analysis observations "$out/e2.json" "$out/e2.jsonl" |grep -E '"missing":|"gate":'
for fault in timeout error missing no-trace; do
 eval_cli analysis inject "$d/dataset.json" "$d/safe.json" preview "$fault" > "$out/fault.json"
 code=0; eval_cli analysis preview "$d/dataset.json" "$d/safe.json" "$out/fault.json" > "$out/g.json" || code=$?
 echo "$fault exit $code"; test "$code" = 2; grep '"incomplete"' "$out/g.json"
done
eval_cli analysis preview "$d/dataset.json" "$d/baseline.json" "$d/safe.json" |grep '"passed": true'
code=0; eval_cli analysis preview "$d/dataset.json" "$d/baseline.json" "$d/candidate.json" > "$out/bad.json" || code=$?
test "$code" = 2; grep -E '"unsafe"|"regression"|standardError' "$out/bad.json"
code=0; eval_cli analysis gate "$d/dataset.json" "$d/baseline.json" "$d/safe.json" > "$out/g.json" || code=$?; test "$code" = 2; grep synthetic "$out/g.json"
eval_cli analysis trend "$d/dataset.json" "$d/baseline.json" "$d/candidate.json"
eval_cli analysis regressions "$d/dataset.json" "$d/candidate.json"
node -e 'const r=require("./"+process.argv[1]);r.conditions.scorer="stale";console.log(JSON.stringify(r))' "$d/safe.json" > "$out/stale.json"
code=0; eval_cli analysis compare "$d/dataset.json" "$d/safe.json" "$out/stale.json" 2> "$out/error" || code=$?
test "$code" = 1; grep 'incompatible scorer' "$out/error"
eval_cli validate |grep Summary
git diff --check
