# Review livelli / tutorial / sync client: diario

Ambito: js/features/levels.js, js/ui/levels.js, js/ui/tutorial.js, app.js (sync, solo report), sw.js, tools/stamp.mjs,
simulazione lunga (scratchpad, file rv-*). Base test: 488/488 verdi.

## Fatto (tutto)
- Rapporto finale: design/review-livelli.md (L1-L3 corretti, R1-R5 con patch esatte, "controllato e a posto").
- Corretti in js/ui/levels.js: L1 ricorsione con lucchetto vecchio (Casa, foto), L2 scritta della festa (partyTag),
  L3 "E poi: si aprono". Test in tests/levels.test.mjs (+3, rossi sul codice di prima).
- tests/review-sync.test.mjs: 3 test (tre settimane due telefoni con livelli; blackjack fermo; burraco fermo) + 5 todo R1-R5.
- Simulazione lunga rv-longrun.mjs: 3 semi x 8 nidi, 60/75/90 giorni, ~285.000 azioni: nessun problema.
- Script dei bachi (scratchpad): rv-rev, rv-swreload, rv-truncated, rv-secret, rv-walkproto; patch in rv-patches.mjs,
  applicate e provate su copia (rv-apply.mjs → rv-patched/app: script verdi, suite verde, todo che passano).
- walk "__proto__": già corretto dal coordinatore (14:53).
- Suite finale: 513 test, 508 pass, 0 fail, 5 todo.

## In corso
- Niente: consegnato.
