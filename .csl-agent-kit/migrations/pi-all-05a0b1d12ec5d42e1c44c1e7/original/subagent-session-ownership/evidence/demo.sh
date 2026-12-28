set -eu
D=$(dirname "$0")
export DEMO_DIR=$(mktemp -d)
wait_marker(){ for i in {1..200}; do if test -f "$DEMO_DIR/$1"; then return; fi; sleep .05; done; exit 1; }
node "$D/owner.mjs" create & owner=$!
wait_marker ready
node "$D/owner.mjs" reader
touch "$DEMO_DIR/stop"
wait "$owner"
node "$D/owner.mjs" crash & owner=$!
wait_marker crash
node "$D/owner.mjs" reader
kill -KILL "$owner"
wait "$owner" || true
node "$D/owner.mjs" recover
