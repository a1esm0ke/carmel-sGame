# Review sicurezza e robustezza: diario

Ambito: server (core.js, worker.js, node.mjs, push.js), stato condiviso, XSS nel client (app.js, js/ui/*), sw.js.
Posso modificare solo js/ui/*.js (tranne blackjack, burraco, deck, levels, tutorial) e il nuovo
tests/review-security.test.mjs. Per il resto: patch esatte (vecchio -> nuovo) nel rapporto.
Script di prova nella scratchpad della sessione
(C:\Users\olivi\AppData\Local\Temp\claude\32f622e169a0f32a\d80e728e-475d-475d-80b6-5e46af6ecbc9\scratchpad\):
patches.mjs, apply-patches.mjs, verify.mjs (prima/dopo su orig/ e patched/), fuzz-actions.mjs, fuzz2.mjs, fuzz3.mjs,
targeted.mjs, impact.mjs, gate-bypass.mjs, push-badpoint.mjs, node-files.mjs, growth.mjs, sealed.mjs, ui-hostile.mjs,
ui-hostile2.mjs, scan-interp.mjs, scan-attr.mjs.

## Fatto (tutto)
- P1 worker.js /create aggira GateDO; P2 push con chiavi rotte spegne le notifiche; P3 argomenti "__proto__"… in
  tricks/cook/walk/duo/gym (500, coins NaN, passeggiata infinita); P4 .md pubblici con i segreti; P5 node.mjs su Windows
  serve server/ (anche server/data). Tutti CONFERMATI, con patch esatte applicate a una copia: verify.mjs prima/dopo ok,
  test interi sulla copia: 502, 497 + 5 todo superati, 0 falliti.
- Basse/note: busta chiusa e messaggio del regalo nello stato, seed, blocco del recupero, IPv6 in GateDO, rid senza tipo
  (P6), città senza tetto (P7), token nell'URL della diretta, intestazioni, diretta preparata senza client.
- XSS: nessun punto sfruttabile in app.js e js/ui (scanner + revisione + 65 hook con stato ostile + 204 eventi finti).
- sw.js a posto.
- tests/review-security.test.mjs: 5 test che passano + 5 todo (P1–P5).
- design/review-sicurezza.md scritto.
- node --test tests/ sull'app vera: 502 test, 497 superati, 0 falliti, 5 todo (exit 0).

## Prossimo
- Niente: rapporto consegnato al coordinatore. Dopo le patch: togliere i { todo } in tests/review-security.test.mjs.
