#!/usr/bin/env bash
# Ringkasan mutation probe tersembunyi.
set -u
cd "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" || exit 9
node "C:/azhidden/mutate.mjs" > .mu.log 2>&1
rc=$?
python - <<'PY'
import json, io
s = io.open('.mu.log', encoding='utf-8').read()
d = json.loads(s[s.index('{'):])
print('caught', d['caught'], '/', d['mutations'], '| survived', len(d['survived']), '| dead', len(d['deadMutations']), '| green', d['finalSweepGreen'])
for x in d['survived']:
    print('  LOLOS:', x)
PY
exit $rc
