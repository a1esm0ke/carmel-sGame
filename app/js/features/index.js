// Registro dei moduli di gioco. Ogni modulo vive in js/features/<id>.js (regole, server e telefoni)
// e js/ui/<id>.js (interfaccia). Contratto in js/features/README.md.
import * as S from '../sim.js';
import home from './home.js';
import tug from './tug.js';
import bubbles from './bubbles.js';
import hide from './hide.js';
import xylo from './xylo.js';
import tricks from './tricks.js';
import walk from './walk.js';
import wardrobe from './wardrobe.js';
import photos from './photos.js';
import cook from './cook.js';
import duo from './duo.js';
import bond from './bond.js';
import shop from './shop.js';
import rare from './rare.js';
import beauty from './beauty.js';
import gym from './gym.js';
import guide from './guide.js';
import events from './events.js';
import mind from './mind.js';
import garden from './garden.js';
import secret from './secret.js';
import collection from './collection.js';
import calendar from './calendar.js';
import yard from './yard.js';
import story from './story.js';
import insieme from './insieme.js';
import blackjack from './blackjack.js';
import burraco from './burraco.js';
import seasons from './seasons.js';
import wheel from './wheel.js';
import life, { QUIET as LIFE_QUIET } from './life.js';
import levels from './levels.js';

// levels dopo life: i suoi ganci vedono già l'esperienza dell'azione (un livello nuovo apre subito le funzioni).
export const FEATURES = [home, tug, bubbles, hide, xylo, tricks, walk, wardrobe, photos, cook, duo, bond, shop, rare, beauty, gym, guide, events, mind, garden, secret, collection, calendar, yard, story, insieme, blackjack, burraco, seasons, wheel, life, levels];
for (const f of FEATURES) for (const q of f.quiet || []) LIFE_QUIET.add(`${f.id}.${q}`);
// noXp: azioni che non danno esperienza ma non sono "quiet" per il server (si salvano subito e possono mandare notifiche).
for (const f of FEATURES) for (const q of f.noXp || []) LIFE_QUIET.add(`${f.id}.${q}`);
for (const f of FEATURES) if (f.tick) S.tickHooks.push(f.tick);
for (const f of FEATURES) for (const [kind, fn] of Object.entries(f.away || {})) S.awayHandlers[kind] = fn;
for (const f of FEATURES) if (f.onHatch) S.hatchHooks.push(f.onHatch);
for (const f of FEATURES) if (f.onVisit) S.visitHooks.push(f.onVisit);
for (const f of FEATURES) if (f.adultGate) S.adultGates.push(f.adultGate);
for (const f of FEATURES) if (f.stageName) S.stageNames.push(f.stageName);
for (const f of FEATURES) if (f.onAction) S.actionHooks.push(f.onAction);
for (const f of FEATURES) if (f.guard) S.actionGuards.push(f.guard);
