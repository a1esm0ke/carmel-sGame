# Stage 26 system pass: progress log

Started 2026-11-28. Scope: correctness, robustness/security, Cloudflare cost, iPhone performance.
Off limits (seasons agent): js/art.js, js/features/seasons.js, js/ui/seasons.js, js/features/wardrobe.js, css/style.css, tests/seasons.test.mjs.

## Checked
- Baseline: `node --test tests/` 394/394 green (17 s).
- Read: server/core.js, server/worker.js, server/node.mjs, js/sim.js, js/archive.js, app.js sync + frame loop + live-stream close logic, features/insieme.js (rules look solid: n/k guards against double submits, day caps, sync() closes expired games).
- bigstate 182 days: full state 160 KB, slim broadcast 33 KB (log 9.8 KB, pet 4.4, firsts 3.9, dreams 2.7, notes 2.2). Tool does not exercise yard/calendar/cards/story/insieme.

- ui/insieme.js: guest sees a pending invite from state (frame() polls I.inviteFor every 700 ms), so a missed SSE event is fine after reopen. Inviter: inviteTtl 3 min < LIVE_IDLE 4 min, ok.
- Cloudflare docs (fetched): idle non-hibernateable DO is billed; setInterval/setTimeout/pending I/O/in-flight request block hibernation; hibernates 10 s after idle. `enable_request_signal` is default only from compat date 2026-11-17; wrangler.toml has 2026-11-01, so `req.signal` abort NEVER fires in worker.js: dead SSE clients are found only by the next ping write (<=20 s), then the ping interval clears itself only at the following tick (another <=20 s): up to ~40 s billed per disconnect.
- Cloudflare candidates (to do after correctness): C1 clear ping interval in drop() when no clients; C2 add compatibility_flags enable_request_signal; C3 iOS suspends JS in background so the 15 s hidden timer may never fire -> close the stream synchronously in the visibilitychange hidden handler; C4 nextCheckAt JSON-clones the whole state per alert run (CPU only); C5 runAlerts (with full save) on every SSE open.

- Rules reviewed, look solid (validation, day keys in s.tz, idempotent claims): story.js, collection.js, calendar.js, yard.js.
- Duration math: free tier 13,000 GB-s/day = ~28 h of ONE DO active (per DO, not per connection). 90% means streams were open ~all day: a single forgotten/suspended stream does it. Alarms (<=6 h, 45 min with weather) cost seconds/day: negligible.
- Possible extra safety net (undecided): server-side max SSE lifetime with a {"reconnect":true} message so the client reopens without an offline flash (covers network blackholes / iOS oddities).

## Fixed
- F1 lastSeen only moved on SSE connect, so with the new close/reopen policy a reopen after 30 min of play looked like a 30-min absence ("Mentre eri via" with seen items, "Ciao X!", partner toast "ha aperto Nido"). New `Room.seen(pid)` (core.js) called when a stream closes (worker drop() + save, node.mjs req close + scheduleSave). Test tests/stage26.test.mjs.
- C1 worker: ping interval stopped as soon as the last client leaves (drop/kick -> stopPing), was up to 20 s more of non-hibernateable time per disconnect. Same test.
- C3 app.js: stream closed synchronously in visibilitychange(hidden) (the 15 s timer may never run on a suspended iPhone); removed LIVE_HIDDEN_MS/liveTimer.
- S1 server safety net: LIVE_MAX_MS = 10 min (core.js) + RECONNECT_MSG; worker pingTick() rotates old streams via drop(c, bye) (write bye, close, abort after 5 s if the phone no longer reads); kick() reuses drop. node.mjs same rotation. Client handles {"reconnect":true}: reopen at once if visible and touched recently (no offline flash). Tests in stage26.test.mjs.
- F2 app.js greet(): visit extras (sfilata da votare, domanda del giorno, ospite leggendario...) were repeated at every stream reopen; now the same text is skipped if shown in the last hour, unless the absence was >= 20 min. One-shot texts are unique so never lost.
- NOTE (not mine): seasons agent registered js/features/seasons.js in features/index.js; its onVisit adds a 2nd extra, so tests/bond.test.mjs "regalo del mattino: passa da S.visit..." (expects exactly 1 extra) is red. Re-check at the end; if still red, relax that assertion (bond test is not in their list).
- VERIFIED in browser (server 5185, nest 6CUQAV Ale=localhost tab "seed", Bea=127.0.0.1 tab "tab-1"): hide -> presence drops at once and lastSeen moves; show -> reopens, no toasts; 1 h dev jump while connected -> no "Mentre eri via"/"Ciao"; {"reconnect":true} -> close + immediate reopen, no offline badge; duo nag toast once, not repeated on 2nd reopen.
- F3 app.js: refreshNow() treated 404 (nest gone) as offline and welcome screen showed "Senza connessione, riprovo…" (seen live). lostNest() shared by connect/refreshNow; forget() hides the badge. Verified in browser.
- T1 sim.js tzOffsetMin cached the UTC offset per UTC HOUR: zones that switch at :30 UTC (America/St_Johns, Australia/Lord_Howe) were 30-60 min wrong for up to an hour after the switch (test: 3:01 read as 2:01). Bucket now 15 min. Test in stage26.
- P1 index.html: module graph is 6 levels deep (app.js -> 9 -> 55 -> 3 -> 17 -> 2 files, 87 modules, 2.0 MB raw / ~600 KB gzip) = 7 sequential round trips with the network-first SW. Added 32 modulepreload (level 1 + ui/chef + creature chain) -> 3 round trips. Test checks every preload exists and is still imported. Verified in browser: no duplicate fetches, 32 preloads.
- P2 index.html: Google Fonts CSS was render-blocking (cross-origin, not cached by the SW): now media=print + onload swap (display=swap already). Verified fonts load and media becomes "all".
- Perf numbers: Diario sheets 2-22 ms desktop; heaviest "collezioni:famiglia" 1282 nodes/136 KB (species portraits); raccoglitore 146 nodes (lazy art). S.advance 24 us per simulated minute (72 h = 105-127 ms; hooks: calendar 18, story 16, duo 14, mind 13, life 11, events 10 ms per 72 h). Slim state 33-41 KB (log 10, collection 8.5 incl. its log 6, firsts 4, calendar 3.7, pet 3). Frame timing not measurable now: browser pane hidden -> no rAF.
- R3 core.js: ACTIONS[type] / ARCHIVES[key] looked up without hasOwn: "__proto__" -> 500, "constructor" -> Object(s) returned the WHOLE unslimmed state as result and broadcast it. Fixed + test.
- C2 wrangler.toml: compatibility_flags = ["enable_request_signal"] (req.signal abort now fires on disconnect -> immediate drop()). Not testable locally; flag name from CF docs (default from 2026-11-17).
- R1 duty.js: setSchedule accepted any key present on s.players incl. "__proto__"/"constructor" (Object.prototype) -> that pid became "on duty" and checkAlerts threw (queue[pid].push) -> no notifications ever, retry every 5 min. isPid() with hasOwnProperty in onDuty + setSchedule. Test in stage26.
- R2 worker.js: body read with req.json() BEFORE auth, unbounded (100 MB allowed by CF) -> could exhaust the DO. New readBody(): streams, max 64 KB -> 413; non-object JSON -> {} (body "null" made create throw -> CF 500 page). Front Worker create uses it too. node.mjs readBody normalizes non-objects. Test in stage26.
- Harness (scratchpad/determinism.mjs): 6 seeds x 60 days incl. yard/calendar/cards/story/insieme, phone copy (slim JSON) vs server advanced to same t: no divergence, no NaN, no 500s. Note: an egg cannot hatch with one player (by design), so "solo" nests exist only from old saves.

## Resumed 2026-12-03
- Files intact (nothing half-written). `node --test tests/` 413/413 green: the bond test is green again (seasons agent, active right now, removed its onVisit; the invite now lives in js/ui/seasons.js).
- Local server on 5185 still running (background task btc07xox3); browser tabs "seed"/"tab-1" on nest 6CUQAV.

- worker.js: readBody/MAX_BODY made module-private (only NestDO + default exported from the Worker main module, as before: other named exports could be read as entrypoints by workerd).
- N1 node.mjs: kick() ended the response but left that client's 20 s ping running until req 'close' (possible write-after-end error in the dev server). Client now carries its bye(); kick ends with the kicked message then bye(). Smoke test (scratchpad/kick.mjs): recover -> old stream gets {"kicked":true} and ends; server alive after the ping tick. Server on 5185 restarted with new code (task b720sh3p2).

- Checked state growth: every list in state is capped (log 200, duo.past 200, photos 60, gift shelf 60, collection log 40, calendar recent 6, dreams 40, notes 20, postcards 30, mind reports, shop weeks pruned). Full state bounded ~250 KB.
- Seasons agent files (read only): tests/seasons.test.mjs "passando dal server: il meteo vero…" is flaky: refreshWeather + next action in the same ms -> S.advance no-op -> s.seasons not recorded (reproduced with frozen clock; failed 1 of 3 full runs). Reported, not touched.
- QA-REPORT.md: new section "Giro di sistema, tappa 26 (3 dicembre 2026)" at the top (fixed / not fixed / Cloudflare + WebSocket Hibernation notes / perf numbers / notes for seasons agent).

## Done (2026-12-03)
- Server 5185 stopped, browser viewport reset (tab-1 closed), final `node --test tests/` 413/413 green, report sent.
