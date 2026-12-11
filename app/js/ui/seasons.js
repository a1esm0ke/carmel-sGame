// Modulo "seasons": le stagioni vere sul telefono (tappa 26). Regole in js/features/seasons.js, disegni in js/art.js.
// - Il tempo da disegnare (envOf: tempo vero o finto, pozzanghere, neve, brina, arcobaleno) va ad art.js con
//   A.setEnvSource: stanza e cortile lo usano senza che js/app.js cambi. Solo per "adesso": le foto del passato
//   (js/ui/photos.js) restano col loro tempo.
// - Lo strato "meteo" sul cucciolo (petOverlay): fuori, e per qualche secondo quando torna dalla passeggiata.
//   Questo modulo è registrato prima di wardrobe in js/ui/index.js: l'armadio si disegna sopra e vince.
// - In casa l'attaccapanni (drawItems) con quello che si è tolto, in un posto libero del muro.
// - In cortile pochi fiocchi, gocce o foglie davanti al cucciolo (un gruppo in G.fx, cambiato solo quando serve).
// - Reazioni rare (pozzanghere, fiocchi con la lingua, si scrolla l'acqua, un po' di paura dei tuoni) e una frase
//   ogni tanto sul tempo; l'invito a scegliere la città, una volta sola su questo telefono.
// Batteria: l'ambiente si ricalcola al massimo ogni 15 secondi; frame() non chiede fotogrammi in più (le animazioni
// del tempo sono CSS), tranne il mezzo secondo di un saltello.
import * as SE from '../features/seasons.js';
import { ITEMS as HOME_ITEMS } from '../features/home.js';

const ENV_MS = 15e3, BACK_MS = 6000, NOW_MS = 10 * 60e3;
const INVITE_KEY = 'nido.seasons.invite';
const st = {
  ui: null, env: null, envAt: 0, envS: null, visKey: '', gearKey: '', gearSvg: '', partyAt: -1e9, party: false,
  rackKey: '', rackSvg: '', spotKey: '', spot: null, front: null, frontKey: '',
  wasAway: null, backAt: -1e9, bootAt: 0, nextReact: 0, nextLine: 0, shookFor: null, rainbowFor: null, wearSaid: '',
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const sheetOpen = () => { const el = document.getElementById('sheet'); return !!(el && !el.hidden); };
const wet = (e) => !!e && (e.wk === 'rain' || e.wk === 'storm');

// ---------- l'ambiente di adesso (in cache) ----------
function envNow(ui) {
  const t = ui.now(), s = ui.s;
  if (!st.env || st.envS !== s || Math.abs(t - st.envAt) > ENV_MS) {
    st.env = s ? SE.envOf(s, t) : null;
    st.envAt = t; st.envS = s;
  }
  return st.env;
}
const petHome = (s) => !!(s && s.phase === 'pet' && s.pet && !s.pet.away);
// Quello che metterebbe per uscire adesso (senza guardare l'armadio): serve all'attaccapanni.
function outGear(env, s) {
  const g = SE.gearFor(env, { outside: true, species: s.pet && s.pet.species }) || {};
  delete g.shades; // gli occhiali non si appendono
  // dopo la pioggia l'impermeabile e l'ombrello restano ad asciugare
  if (!wet(env) && env.puddles >= 0.3) { g.coat = true; g.umbrella = true; }
  return Object.keys(g).length ? g : null;
}
function party(ui) {
  const r = performance.now();
  if (r - st.partyAt > 30e3) { st.partyAt = r; try { st.party = ui.S.specialDay(ui.s, ui.now()).length > 0; } catch { st.party = false; } }
  return st.party;
}

// ---------- l'attaccapanni: un posto libero sul muro, sotto il corrimano ----------
// Sul telefono la scena è tagliata ai lati (circa 26 punti per parte): niente posti troppo vicini al bordo.
// Il guinzaglio della passeggiata (js/ui/walk.js) è appeso fisso tra x 60 e 98: accanto, come un ingresso.
const SPOTS = [[132, 322], [218, 330], [176, 330], [262, 330], [300, 324]];
const FIXED = [{ x0: 58, y0: 288, x1: 100, y1: 394 }];
const hit = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
function rackSpot(ui) {
  const h = ui.HM.layoutOf(ui.s);
  const key = `${h.rev}|${(h.items || []).length}`; // ogni spostamento dei mobili alza rev (js/features/home.js)
  if (key === st.spotKey) return st.spot;
  st.spotKey = key;
  const boxes = (h.items || []).filter(it => HOME_ITEMS[it.id] && HOME_ITEMS[it.id].zone !== 'rug').map(it => ui.HM.absBox(it)).concat(FIXED);
  st.spot = null;
  for (const [x, y] of SPOTS) {
    const wall = { x0: x - 28, y0: y - 8, x1: x + 26, y1: y + 68 }, floor = { x0: x - 14, y0: 418, x1: x + 48, y1: 448 };
    if (boxes.some(b => hit(b, wall) || hit(b, floor))) continue;
    st.spot = { x, y };
    break;
  }
  return st.spot;
}

// ---------- reazioni ----------
function calm(ui) {
  const s = ui.s, v = ui.view;
  return petHome(s) && !s.pet.asleep && !s.pet.sick && v.mode === 'idle' && !v.busy && !v.capture && !v.placeMove && !sheetOpen() && !document.hidden
    && !(v.say && performance.now() < v.sayUntil);
}
function petClass(ui, cls, ms) {
  const g = ui.G.pet;
  if (!g || g.getAttribute('transform')) return; // sull'altalena il gruppo è già mosso da js/ui/yard.js
  g.classList.remove('ss-shake', 'ss-hop', 'ss-shiver');
  void g.getBoundingClientRect();
  g.classList.add(cls);
  setTimeout(() => g.classList.remove(cls), ms);
  ui.wake(ms);
}
function drops(ui, x, y, n, spread) {
  for (let i = 0; i < n; i++) {
    const dx = (Math.random() - 0.5) * spread, dy = Math.random() * 24;
    ui.fxAdd(`<path class="fx-up" d="M${(x + dx).toFixed(0)} ${(y - dy).toFixed(0)}q3 6 0 9q-3 -3 0 -9Z" fill="#8fd3ff"/>`, ui.G.fx2, 1100);
  }
}
function look(ui, x, y, ms = 2000) { ui.view.look = { x, y }; ui.view.lookUntil = performance.now() + ms; }
function puddleJump(ui) {
  const [px, py] = ui.A.YARD_PUDDLES[0];
  ui.walkTo(px, 120, () => {
    if (!calmish(ui)) return;
    petClass(ui, 'ss-hop', 650);
    setTimeout(() => { drops(ui, px, py, 10, 70); ui.sfx.splash(); }, 260);
    ui.setAnim('happy', 1400);
    ui.say(pick(['Splash! Che bella pozzanghera!', 'Ciaf! Gli stivaletti servono a questo!', 'Ancora! Un\'altra pozzanghera!']), 2200);
  });
}
const calmish = (ui) => petHome(ui.s) && !ui.s.pet.asleep && !ui.view.capture && ui.inYard();
function react(ui, env) {
  const s = ui.s, v = ui.view, out = ui.inYard();
  const k = performance.now(), sp = s.pet.species;
  const rain = s.seasons && s.seasons.rain; // per scrollarsi l'acqua una volta sola a pioggia finita
  const endKey = env.fake ? `${env.day}:${Math.floor(env.h / 3)}` : rain ? rain.to : null;
  if (env.wk === 'storm') {
    ui.setAnim('sad', 1600); petClass(ui, 'ss-shiver', 900); look(ui, 110, 120);
    ui.say(pick(out ? ['Che tuono! Rientriamo?', 'Brr… tenetemi l\'ombrellino stretto!'] : ['Che tuoni… resto qui con voi.', 'Mi tenete vicino? C\'è il temporale.']), 2400);
    return;
  }
  if (out) {
    if (env.rainbow > 0 && st.rainbowFor !== env.day + Math.floor(env.h)) {
      st.rainbowFor = env.day + Math.floor(env.h);
      look(ui, 250, 160, 2600); ui.setAnim('love', 1600);
      ui.say('Guardate! L\'arcobaleno!', 2600);
      return;
    }
    if (env.snowing) {
      look(ui, v.x + 10, 120, 1800); ui.setAnim('happy', 1800);
      ui.fxAdd(`<circle class="fx-up" style="animation-direction:reverse" cx="${(v.x + 4).toFixed(0)}" cy="${(ui.petBase() - 120 * ui.petScale(ui.now())).toFixed(0)}" r="3" fill="#fff"/>`, ui.G.fx2, 1100);
      ui.say(pick(['Mmm, un fiocco di neve sulla lingua!', 'Prendo i fiocchi con la lingua!', 'La neve sa di… freddo!']), 2400);
      return;
    }
    if (!wet(env) && env.puddles >= 0.45 && endKey && st.shookFor !== endKey) {
      st.shookFor = endKey;
      petClass(ui, 'ss-shake', 750); drops(ui, v.x, ui.petBase() - 50 * ui.petScale(ui.now()), 12, 110);
      ui.say(pick(['Brrr! Mi scrollo l\'acqua di dosso!', 'Scrollo, scrollo… asciutto!']), 2200);
      return;
    }
    if (env.puddles >= 0.25 && env.wk !== 'snow' && !env.ice && Math.random() < 0.7) { puddleJump(ui); return; }
    if (wet(env)) { look(ui, v.x + 20, 100); ui.say(pick(['Plic, ploc! Sento la pioggia sull\'ombrellino.', 'Con l\'impermeabile non mi bagno!', sp === 'muschio' ? 'La pioggia! Il mio muschio è felicissimo!' : 'Che bello saltellare sotto la pioggia!']), 2400); return; }
    if (env.snow >= 0.4) { petClass(ui, 'ss-hop', 650); ui.setAnim('happy', 1200); ui.say(pick(['Faccio un angelo di neve!', 'Che bella la neve fresca!', 'Guardate le mie impronte!']), 2200); return; }
    if (env.season === 'autumn' && env.wind >= 0.7) { ui.walkTo(v.x + (v.x > 195 ? -90 : 90), 140); ui.say(pick(['Una foglia! La prendo!', 'Che vento! Le foglie ballano!']), 2200); return; }
    if (env.wk === 'fog') { look(ui, Math.random() < 0.5 ? 40 : 350, 380); ui.say(pick(['Che nebbia… vi vedo appena!', 'Dove sono finiti gli alberi?']), 2200); return; }
    if (env.temp !== null && env.temp < SE.COLD) { petClass(ui, 'ss-shiver', 900); ui.say(pick(['Brr! Per fortuna ho la sciarpa.', 'Che freddino! Il cappellino è caldo caldo.']), 2200); return; }
    if (env.temp !== null && env.temp >= SE.HOT && env.wk === 'clear' && env.sun) { ui.say(pick(['Che caldo! Ci vorrebbe un tuffo.', 'Sole sole sole!']), 2000); return; }
    if (env.season === 'spring' && env.phase === 'day' && env.wk !== 'rain') { look(ui, 110, 140); ui.say(pick(['Che profumo di fiori!', 'Guarda, l\'albero è tutto fiorito!']), 2200); return; }
    if (env.season === 'summer' && (env.phase === 'dusk' || env.phase === 'night') && !wet(env)) { ui.say('Le lucciole! Sembrano stelline.', 2200); return; }
    return;
  }
  // in casa: una frase sul tempo che fa fuori
  look(ui, 110, 150, 2200);
  const line = env.snowing ? pick(['Fuori nevica! Posso uscire?', 'Guardate, nevica! Facciamo un pupazzo?'])
    : env.rainbow > 0 ? 'C\'è l\'arcobaleno! Andiamo a vederlo?'
      : wet(env) ? pick(['Piove: stivaletti e ombrellino, e si esce!', 'Senti le gocce sul vetro?'])
        : env.snow >= 0.4 ? 'Fuori è tutto bianco…'
          : env.wk === 'fog' ? 'Che nebbia, fuori non si vede niente!'
            : env.frost >= 0.6 ? 'Il vetro è tutto ghiacciato!'
              : env.season === 'autumn' && env.wind >= 0.7 ? 'Guardate come volano le foglie!'
                : env.season === 'winter' && (env.phase === 'dusk' || env.phase === 'night') ? 'Si sta bene qui al calduccio.'
                  : env.season === 'spring' && env.phase === 'day' && env.wk === 'clear' ? 'È fiorito l\'albero qui fuori!'
                    : env.temp !== null && env.temp >= SE.HOT && env.wk === 'clear' ? 'Che caldo… ci vorrebbe la piscinetta!' : null;
  if (line) ui.say(line, 2600);
}

// ---------- lo strato davanti in cortile ----------
function frontLayer(ui, env) {
  const G = ui.G;
  if (!st.front || st.front.parentNode !== G.fx) {
    st.front = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    st.front.setAttribute('class', 'ss-front');
    G.fx.appendChild(st.front);
    st.frontKey = '';
  }
  const on = ui.inYard() && petHome(ui.s) && env;
  const key = on ? `${env.wk}|${env.season}|${env.wind >= 0.7}|${env.snowing}` : '';
  if (key === st.frontKey) return;
  st.frontKey = key;
  st.front.innerHTML = on ? ui.A.yardFrontMarkup(env) : '';
}

export default {
  id: 'seasons',
  games: [],
  install(ui) {
    st.ui = ui;
    st.bootAt = performance.now();
    st.nextReact = st.bootAt + 30e3 + Math.random() * 30e3;
    st.nextLine = st.bootAt + 90e3 + Math.random() * 60e3;
    // la stanza e il cortile di adesso vedono il tempo del nido; le foto del passato no
    ui.A.setEnvSource((t) => (ui.s && Math.abs(t - ui.now()) < NOW_MS ? SE.envOf(ui.s, t) : null));
  },
  petOverlay(ui, p, expr) {
    const s = ui.s;
    if (!s || !p || p.away) return '';
    const outside = ui.inYard() || performance.now() - st.backAt < BACK_MS;
    if (!outside) { st.gearKey = ''; return ''; }
    const env = envNow(ui);
    const w = (s.wardrobe && s.wardrobe.wearing) || {};
    const g = SE.gearFor(env, { outside: true, asleep: p.asleep, wearing: w, party: party(ui), species: p.species });
    // in acqua nella piscinetta: via impermeabile, stivaletti e ombrello
    if (g && (ui.view.yardLift || 0) < -20 && Math.abs(ui.view.x - ui.HM.YARD.pool.x) < 50) { delete g.coat; delete g.boots; delete g.umbrella; }
    const key = `${SE.gearKey(g)}|${p.species}|${expr}|${ui.petAge}`;
    if (key !== st.gearKey) { st.gearKey = key; st.gearSvg = g && Object.keys(g).length ? ui.A.weatherWearMarkup(p.species, expr, g, { age: ui.petAge }) : ''; }
    return st.gearSvg;
  },
  drawItems(ui) {
    const s = ui.s;
    if (!petHome(s) || ui.inYard() || performance.now() - st.backAt < BACK_MS) return ''; // appena tornato ce l'ha ancora addosso
    const env = envNow(ui);
    const g = env && outGear(env, s);
    const spot = g && rackSpot(ui);
    if (!spot) return '';
    const key = `${SE.gearKey(g)}|${spot.x},${spot.y}|${wet(env)}`;
    if (key !== st.rackKey) { st.rackKey = key; st.rackSvg = ui.A.coatRackMarkup(g, spot.x, spot.y, { wet: wet(env) || env.puddles >= 0.6 }); }
    return st.rackSvg;
  },
  frame(ui) {
    const s = ui.s;
    if (!s) return false;
    const env = envNow(ui);
    // tornato dalla passeggiata: per qualche secondo ha ancora addosso impermeabile, sciarpa…
    const away = !!(s.pet && s.pet.away && s.pet.away.kind);
    if (st.wasAway && !away && s.pet) st.backAt = performance.now();
    st.wasAway = away;
    if (env) {
      frontLayer(ui, env);
      // se il tempo da disegnare cambia (pioggia che smette, arcobaleno, neve che si scioglie) si ridisegna la scena
      const vis = `${env.wk}|${env.season}|${Math.round(env.puddles * 5)}|${Math.round(env.snow * 5)}|${env.rainbow > 0}|${Math.round(env.frost * 3)}|${env.wind >= 0.7}`;
      if (st.visKey && vis !== st.visKey) ui.redrawRoom();
      st.visKey = vis;
    }
    const r = performance.now();
    if (!env || !calm(ui)) return false;
    // la prima volta in cortile col tempo che chiede qualcosa addosso: lo dice
    if (ui.inYard()) {
      const g = SE.gearKey(SE.gearFor(env, { outside: true, species: s.pet.species, wearing: (s.wardrobe && s.wardrobe.wearing) || {} }));
      if (g && g !== st.wearSaid && r - st.bootAt > 4000) {
        st.wearSaid = g;
        const line = g.includes('umbrella') ? 'Impermeabile, stivaletti e ombrellino: pronto!' : g.includes('beanie') || g.includes('scarf') ? 'Cappellino e sciarpa: fuori fa freddo!'
          : g.includes('straw') ? 'Cappello di paglia: c\'è il sole!' : g.includes('shades') ? 'Occhiali da sole: si vede tutto meglio!' : g.includes('boots') ? 'Stivaletti per le pozzanghere!' : '';
        if (line) { ui.say(line, 2200); ui.setAnim('happy', 1000); st.nextReact = Math.max(st.nextReact, r + 20e3); return false; }
      } else if (!g) st.wearSaid = '';
    }
    // l'invito a scegliere la città, una volta sola su questo telefono
    if (r - st.bootAt > 25e3 && !ui.store.get(INVITE_KEY) && SE.inviteDue(s, ui.now()) && !ui.inYard()) {
      ui.store.set(INVITE_KEY, Date.now());
      ui.say('Che tempo fa da voi?', 2400);
      setTimeout(() => ui.toast(ui.esc(SE.INVITE), '#5b8def'), 1800);
      st.nextLine = Math.max(st.nextLine, r + 120e3);
      return false;
    }
    // le reazioni: rare, fuori ogni minuto circa, in casa ogni qualche minuto
    const due = ui.inYard() ? st.nextReact : st.nextLine;
    if (r < due) return false;
    if (ui.inYard()) st.nextReact = r + 45e3 + Math.random() * 45e3;
    else st.nextLine = r + 150e3 + Math.random() * 150e3;
    try { react(ui, env); } catch (err) { console.error(err); }
    return false;
  },
};
