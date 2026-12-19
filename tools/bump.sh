#!/usr/bin/env bash
# Aggiorna sw.js con l'hash del contenuto e l'elenco dei file da mettere in cache.
# Va lanciato prima di ogni commit che cambia l'app: se il contenuto non cambia, l'hash resta uguale e non compare nessun banner.
# Con --check non scrive nulla: esce con errore se sw.js non è aggiornato (lo usa `npm test`).
set -euo pipefail
cd "$(dirname "$0")/.."
files=$(find index.html manifest.webmanifest css js icons fonts cerimonia -type f | LC_ALL=C sort)
ver=$(for f in $files; do sha1sum "$f"; done | sha1sum | cut -c1-10)
list="['./'"; for f in $files; do list="$list,'./$f'"; done; list="$list]"
python3 - "${1:-}" "$ver" "$list" <<'PY'
import re,sys
modo,ver,lista=sys.argv[1:4]
s=open('sw.js').read()
n=re.sub(r"const VERSION = '.*?';   // @version","const VERSION = '%s';   // @version"%ver,s)
n=re.sub(r"const FILES = .*?; // @files",lambda m:"const FILES = %s; // @files"%lista,n)
if modo=='--check':
    if n!=s: print('sw.js NON aggiornato: lancia tools/bump.sh prima del commit'); sys.exit(1)
    print('sw.js aggiornato (versione %s)'%ver)
else:
    open('sw.js','w').write(n); print('sw.js -> versione %s'%ver)
PY
