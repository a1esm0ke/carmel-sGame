// Modulo "life": esperienza, livelli e il ciclo della vita. Regole pure (server e telefoni).
//
// Esperienza: ogni cosa fatta per lui (o con lui) dà punti, di più se lo fate in due, con un tetto al giorno:
// conta la costanza, non i tocchi a raffica. Il livello non finisce mai: livello = 1 + √(xp / 33),
// cioè ~liv. 5 in una settimana, 10 in un mese, 20 in 4 mesi, 30 in 8-9 mesi, 50 in circa due anni.
// C'è anche il livello del nido, che somma l'esperienza di tutti i cuccioli e non si azzera mai.
//
// Età (servono il tempo vero E il livello): neonato (0-3 giorni) → cucciolo → adolescente (da 14 giorni e liv. 8)
// → adulto (da 45 giorni e liv. 15; prende la forma da grande, js/sim.js).
//
// Da adulto, ogni tanto la sera chiede di uscire da solo (s.pet.away.kind = 'solo'). Dal liv. 20, dopo tre settimane
// da adulto, a un'uscita può conoscere qualcuno: il partner (una specie a caso) viene a trovarlo qualche volta;
// dopo un po' chiede la vostra benedizione per sposarsi (tutti e due sì). Al matrimonio vanno a vivere insieme
// (nel Diario, "Le loro case"; ogni tanto passano a trovarvi) e vi lasciano un uovo da allevare: spesso della specie
// di uno dei due, a volte un'altra. Ogni specie nata nel nido si sblocca nell'Album delle specie.
//
// Stato: s.pet.xp (di questo cucciolo); s.life = { nest, day, ask, askDay, outings, eligible, partner, visit,
//   visitDay, proposal, nextProposal, wedding, homes: [], homeVisit, homeDay, species: { id: { n, first, seen } } }.
import * as S from '../sim.js';
import * as BD from './bond.js';

const { HOUR, DAY } = S;

export const K = 33;                                   // la curva: xp per arrivare al livello n = K·(n-1)²
export const levelOf = (xp) => Math.floor(Math.sqrt(Math.max(0, xp || 0) / K)) + 1;
export const xpFor = (n) => K * (n - 1) * (n - 1);    // esperienza totale per avere il livello n

export const RULES = {
  daySoft: 120,          // fino a qui l'esperienza conta tutta
  dayHard: 200,          // oltre non si guadagna più, per oggi
  afterSoft: 0.25,       // tra il morbido e il duro conta un quarto
  together: 1.2,         // se oggi ha fatto qualcosa anche l'altro
  duoBonus: 15,          // il primo giorno in cui tutti e due vi siete presi cura di lui
  teenDays: 14, teenLevel: 8,
  adultDays: 45, adultLevel: 15,
  askChance: 0.3,        // ogni sera, la probabilità che chieda di uscire
  askFrom: 18, askTo: 22, askTtl: 3 * HOUR,
  outMin: 2 * HOUR, outMax: 4 * HOUR,
  meetLevel: 20, meetAdultDays: 21,
  meetBase: 0.05, meetStep: 0.03, meetMax: 0.35,
  visitChance: 0.3, visitHours: 3,
  proposeAfter: 5,       // visite + uscite insieme prima di chiedere di sposarsi
  proposeMinDays: 14,
  proposeRetry: 7 * DAY,
  homeVisitChance: 0.08,
  eggOwn: 0.4, eggPartner: 0.3,   // la specie dell'uovo: del cucciolo, del partner, o un'altra a caso
};

// Esperienza di base per ogni azione riuscita (le altre azioni dei moduli valgono 2).
export const XP = {
  // il nucleo
  feed: 4, bath: 6, medicine: 6, poop: 4, lights: 2, play: 3, pet: 0.5, toss: 3, note: 2, comeBack: 4,
  warm: 0, hatch: 0, readNote: 0, removeNote: 0, buy: 0, newEgg: 0, duty: 0, schedule: 0, quiet: 0, escalate: 0, vacation: 0, dates: 0,
  // i moduli (le azioni di gestione valgono 0, quelle "di cura" di più)
  'cook.make': 8, 'cook.bake': 10, 'walk.start': 10, 'walk.call': 2, 'xylo.play': 4, 'tug.start': 2, 'tug.join': 4,
  'bubbles.play': 6, 'hide.result': 6, 'tricks.try': 5, 'photos.take': 3, 'duo.answer': 8, 'duo.gift': 4, 'duo.open': 2,
  'garden.plant': 4, 'garden.water': 4, 'garden.pick': 6, 'gym.session': 8, 'gym.join': 4, 'beauty.apply': 3, 'beauty.show': 6, 'beauty.vote': 2,
  'events.play': 6, 'events.egg': 4, 'events.advent': 4, 'events.gift': 4, 'events.claim': 15, 'secret.found': 25, 'wheel.spin': 3,
  'life.answer': 3, 'life.bless': 5,
  'home.buy': 0, 'home.place': 0, 'home.store': 0, 'home.setWall': 0, 'home.setFloor': 0, 'wardrobe.buy': 0, 'wardrobe.gift': 2, 'wardrobe.wear': 1,
  'shop.buy': 0, 'shop.staple': 0, 'garden.buy': 0, 'garden.buyPot': 0, 'beauty.buy': 0, 'beauty.clear': 0, 'gym.buy': 0, 'gym.equip': 0,
  'gym.start': 0, 'gym.cancel': 0, 'tug.cancel': 0, 'photos.caption': 0, 'photos.pin': 0, 'photos.remove': 0,
  'bond.seen': 0, 'bond.nickname': 0, 'bond.accept': 0, 'bond.decline': 0, 'mind.seen': 0, 'life.call': 0,
};
// Le azioni "a raffica" dei moduli (quiet: tirare la corda, una nota, una bolla…) non danno esperienza: le riempie js/features/index.js.
export const QUIET = new Set();
const xpBase = (type) => (type in XP ? XP[type] : QUIET.has(type) ? 0 : type.includes('.') ? 2 : 1);

export const TITLES = ['Nuovo arrivato', 'Curioso', 'Esploratore', 'Amico di tutti', 'Chef di casa', 'Gran viaggiatore',
  'Saggio', 'Leggenda del quartiere', 'Cuore d\'oro', 'Stella del nido', 'Infinito'];
export const titleOf = (lv) => TITLES[Math.min(TITLES.length - 1, Math.floor(lv / 10))];

export const PARTNER_NAMES = ['Lilla', 'Pepe', 'Nuvoletta', 'Zenzero', 'Mirtillo', 'Fiocco', 'Ciambella', 'Tofu', 'Pistacchio', 'Kiwi',
  'Gelsomino', 'Sole', 'Prugna', 'Cannella', 'Menta', 'Luppolo', 'Mochi', 'Bacca', 'Polpetta', 'Brezza'];

const OUT_STORIES = [
  'È tornato con l\'aria di chi ha visto il mondo. Dice che il quartiere di sera è un\'altra cosa.',
  'Ha fatto tardi al parco a guardare le lucciole. Ha ancora un filo d\'erba in testa.',
  'È passato davanti alla panetteria chiusa e ha annusato per dieci minuti. Torna felice.',
  'Ha incontrato dei vecchi amici della passeggiata. Racconta tutto, ma non si capisce niente.',
  'Ha guardato il tramonto dalla collina. Rientra in silenzio, pensieroso.',
  'Era al lago a contare le papere. Sono sette. Forse otto.',
  'Ha seguito la musica di una festa lontana. Balla ancora un po\' mentre entra.',
];

const no = (say, anim = 'neutral') => S.res(false, say, anim);
const whoN = (s, by) => S.whoName(s, by) || 'Qualcuno';

export function lifeOf(s) {
  if (!s.life || typeof s.life !== 'object') s.life = {};
  const L = s.life;
  L.nest = L.nest || 0;
  L.homes = L.homes || [];
  L.species = L.species || {};
  L.outings = L.outings || 0;
  return L;
}
export const viewOf = (s) => (s && s.life) || { nest: 0, homes: [], species: {}, outings: 0 };

// ---------- età ----------
export function ageOf(s, t) { return s.pet ? (t - s.pet.bornAt) / DAY : 0; }
export function stageKey(s, t) {
  const p = s.pet;
  if (!p) return 'uovo';
  if (p.form) return 'adulto';
  const d = ageOf(s, t), lv = levelOf(p.xp);
  if (d < 3) return 'neonato';
  if (d >= RULES.teenDays && lv >= RULES.teenLevel) return 'adolescente';
  return 'cucciolo';
}
export const STAGE_LABEL = { uovo: 'Uovo', neonato: 'Neonato', cucciolo: 'Cucciolo', adolescente: 'Adolescente', adulto: 'Adulto' };
// Cosa manca per la prossima età: { next, days, level } (days/level = quanto manca, 0 se già fatto) o null.
export function nextStage(s, t) {
  const k = stageKey(s, t), d = ageOf(s, t), lv = levelOf(s.pet && s.pet.xp);
  if (k === 'neonato') return { next: 'cucciolo', days: Math.max(0, 3 - d), level: 0 };
  if (k === 'cucciolo') return { next: 'adolescente', days: Math.max(0, RULES.teenDays - d), level: Math.max(0, RULES.teenLevel - lv) };
  if (k === 'adolescente') return { next: 'adulto', days: Math.max(0, RULES.adultDays - d), level: Math.max(0, RULES.adultLevel - lv) };
  return null;
}
function adultGate(s, t) {
  return ageOf(s, t) >= RULES.adultDays && levelOf(s.pet.xp) >= RULES.adultLevel;
}
function stageName(s, t) {
  if (s.phase !== 'pet' || !s.pet) return null;
  return STAGE_LABEL[stageKey(s, t)];
}

// ---------- esperienza ----------
// Aggiunge esperienza al cucciolo (con il tetto del giorno). Ritorna { gained, level, up } .
export function gain(s, t, amount, by, raw = false) {
  const p = s.pet, L = lifeOf(s);
  if (!p || s.phase !== 'pet' || !(amount > 0)) return { gained: 0, level: levelOf(p && p.xp), up: 0 };
  const day = S.dateKey(t, s.tz);
  if (!L.day || L.day.key !== day) L.day = { key: day, xp: 0, by: {}, duo: false };
  let a = amount;
  if (!raw) {
    const others = Object.keys(L.day.by).filter(id => id !== by && L.day.by[id] > 0);
    if (by && others.length) a *= RULES.together;
    const before = L.day.xp;
    if (before >= RULES.dayHard) a = 0;
    else if (before + a > RULES.daySoft) {
      const full = Math.max(0, RULES.daySoft - before);
      a = full + (a - full) * RULES.afterSoft;
      a = Math.min(a, RULES.dayHard - before);
    }
    L.day.xp += a;
  }
  if (by) L.day.by[by] = (L.day.by[by] || 0) + a;
  const lv0 = levelOf(p.xp);
  p.xp = (p.xp || 0) + a;
  L.nest += a;
  const lv = levelOf(p.xp);
  if (lv > lv0) levelUp(s, t, lv0, lv);
  return { gained: a, level: lv, up: lv - lv0 };
}

function levelUp(s, t, from, to) {
  const p = s.pet;
  let coins = 0;
  for (let n = from + 1; n <= to; n++) coins += 3 + Math.floor(n / 5) * 2;
  S.earn(s, coins);
  S.log(s, t, `${p.name} è salito al livello ${to}!`, 'level');
  for (const m of [5, 10, 15, 20, 30, 50, 75, 100]) if (from < m && to >= m) S.firstTime(s, `life.lv${m}`, t, `${p.name} al livello ${m}`);
  p.levelUps = (p.levelUps || []).concat({ at: t, lv: to, coins }).slice(-5);
}

function onAction(s, t, type, result, by) {
  if (s.phase !== 'pet' || !s.pet || !result || result.ok === false) return;
  const base = result.again ? 0 : xpBase(type); // rifatta (un segreto già trovato, un invito già partito): niente esperienza
  if (base > 0) gain(s, t, base, by);
  // il primo giorno in cui tutti e due vi siete presi cura di lui: un bonus una volta al giorno
  const L = lifeOf(s), ids = Object.keys(s.players || {});
  if (L.day && !L.day.duo && ids.length === 2 && ids.every(id => (L.day.by[id] || 0) > 0)) {
    L.day.duo = true;
    gain(s, t, RULES.duoBonus, null, true);
  }
}

// ---------- specie ----------
function seeSpecies(s, t, id, born) {
  if (!S.SPECIES[id]) return;
  const L = lifeOf(s);
  const e = L.species[id] || (L.species[id] = { n: 0, first: null, seen: t });
  if (born) { e.n++; if (!e.first) e.first = t; }
}
export const unlocked = (s) => Object.values(viewOf(s).species).filter(e => e.n > 0).length;

function onHatch(s, t) {
  if (!s.pet) return;
  seeSpecies(s, t, s.pet.species, true);
  s.pet.xp = s.pet.xp || 0;
  const L = lifeOf(s);
  L.partner = null; L.proposal = null; L.visit = null; L.ask = null; L.eligible = 0; L.lastOut = null;
}

// ---------- ogni minuto simulato (cucciolo a casa) ----------
function tick(s, t) {
  const p = s.pet;
  if (!p) return;
  const L = lifeOf(s);
  if (!L.species[p.species] || !(L.species[p.species].n > 0)) seeSpecies(s, t, p.species, true); // nidi di prima
  const h = S.hourOf(t, s.tz), day = S.dateKey(t, s.tz);
  // scadenze
  if (L.ask && t > L.ask.until) { L.ask = null; }
  if (L.visit && t > L.visit.until) { L.visit = null; }
  if (L.homeVisit && t > L.homeVisit.until) { L.homeVisit = null; }
  const free = !p.asleep && !p.sick && !L.ask && !L.proposal;

  // la sera, da adulto: "posso uscire?"
  // Una volta per sera, ma solo quando sta bene: se alle 18 ha fame o è stanco, ci pensa appena mangia o riposa (entro le 22).
  if (p.form && free && h >= RULES.askFrom && h < RULES.askTo && L.askDay !== day && p.full > 30 && p.energy > 30) {
    L.askDay = day;
    if (S.rnd(s) < RULES.askChance) {
      L.ask = { at: t, until: t + RULES.askTtl };
      S.log(s, t, `${p.name} si è messo davanti alla porta: vorrebbe uscire da solo stasera.`, 'life');
    }
  }
  // il partner passa a trovarlo (di giorno)
  if (L.partner && !L.wedding && !L.visit && free && h >= 11 && h < 19 && L.visitDay !== day) {
    L.visitDay = day;
    if (S.rnd(s) < RULES.visitChance) {
      L.visit = { from: t, until: t + RULES.visitHours * HOUR };
      L.partner.visits = (L.partner.visits || 0) + 1;
      p.mood = S.clamp(p.mood + 8);
      S.log(s, t, `${L.partner.name} è passato a trovare ${p.name}. Stanno sul tappeto a chiacchierare.`, 'life');
    }
  }
  // dopo un po', la domanda
  if (L.partner && !L.proposal && !L.visit && free && t - L.partner.met >= RULES.proposeMinDays * DAY
      && (L.partner.visits || 0) + (L.partner.dates || 0) >= RULES.proposeAfter && t >= (L.nextProposal || 0) && h >= 10 && h < 21) {
    L.proposal = { at: t, yes: {} };
    S.log(s, t, `${p.name} ha qualcosa da chiedervi: vorrebbe sposare ${L.partner.name}.`, 'life');
    S.firstTime(s, 'life.proposta', t, `${p.name} vuole sposare ${L.partner.name}`);
  }
  // gli sposi di una volta passano a trovarvi
  if (L.homes.length && !L.homeVisit && !L.visit && free && h >= 10 && h < 19 && L.homeDay !== day) {
    L.homeDay = day;
    if (S.rnd(s) < RULES.homeVisitChance) {
      const i = Math.floor(S.rnd(s) * L.homes.length);
      L.homeVisit = { i, from: t, until: t + RULES.visitHours * HOUR };
      const hm = L.homes[i];
      hm.visits = (hm.visits || 0) + 1;
      p.mood = S.clamp(p.mood + 6);
      S.log(s, t, `${hm.name} e ${hm.partner.name} sono passati a trovarvi. ${p.name} non li lascia un attimo.`, 'life');
    }
  }
}

// ---------- uscire da solo ----------
function answer(s, t, args, by) {
  const nr = S.petReady(s);
  if (nr) return nr;
  const L = lifeOf(s), p = s.pet;
  if (!L.ask) return no('Non ha chiesto niente, per ora.');
  L.ask = null;
  if (!(args && args.yes)) {
    p.mood = S.clamp(p.mood - 3);
    S.log(s, t, `${whoN(s, by)} ha detto a ${p.name} che stasera si resta a casa. Sbuffa, ma si mette sul cuscino.`, 'life', by);
    return S.res(true, 'Uff. Va bene, resto a casa.', 'sulk', { yes: false });
  }
  const dur = RULES.outMin + Math.floor(S.rnd(s) * (RULES.outMax - RULES.outMin) / (10 * S.MIN)) * 10 * S.MIN;
  p.away = { kind: 'solo', from: t, until: t + dur, by: by || null, label: 'Uscito da solo' };
  p.lightsOff = false;
  S.count(p, 'solo');
  S.log(s, t, `${whoN(s, by)} ha lasciato uscire ${p.name} da solo. "Non fate tardi voi, eh."`, 'life', by);
  S.firstTime(s, 'life.solo', t, `La prima uscita da solo di ${p.name}`);
  return S.res(true, 'Ciao! Torno più tardi.', 'happy', { yes: true, until: p.away.until });
}

function call(s, t, args, by) {
  const p = s.pet;
  if (s.phase !== 'pet' || !p || !p.away || p.away.kind !== 'solo') return no('È già a casa.');
  backFromSolo(s, t, by, true);
  return S.res(true, 'Arrivo, arrivo…', 'neutral', {});
}

function backFromSolo(s, t, by, early) {
  const p = s.pet, a = p.away, L = lifeOf(s);
  p.away = null;
  L.outings++;
  const story = early ? 'L\'avete chiamato e torna subito, un po\' imbronciato: la serata era appena iniziata.' : OUT_STORIES[Math.floor(S.rnd(s) * OUT_STORIES.length)];
  let met = null;
  if (!early) {
    if (L.partner && !L.wedding) {
      L.partner.dates = (L.partner.dates || 0) + 1;
    } else if (!L.partner && levelOf(p.xp) >= RULES.meetLevel && p.adultAt && t - p.adultAt >= RULES.meetAdultDays * DAY) {
      L.eligible = (L.eligible || 0) + 1;
      const chance = Math.min(RULES.meetMax, RULES.meetBase + RULES.meetStep * (L.eligible - 1));
      if (S.rnd(s) < chance) {
        const name = PARTNER_NAMES[Math.floor(S.rnd(s) * PARTNER_NAMES.length)];
        L.partner = { name: name === p.name ? `${name} Secondo` : name, species: S.rollSpecies(s), met: t, visits: 0, dates: 0, tint: Math.floor(S.rnd(s) * 6) };
        seeSpecies(s, t, L.partner.species, false);
        met = L.partner.name;
        S.firstTime(s, 'life.incontro', t, `${p.name} ha conosciuto ${met}`);
      }
    }
  }
  const text = met ? `${p.name} è tornato a casa con gli occhi a cuoricino: ha conosciuto ${met}.` : `${p.name} è tornato dalla sua uscita. ${story}`;
  S.log(s, t, text, 'life', a && a.by);
  L.lastOut = { at: t, story: met ? `Ha conosciuto ${met}!` : story, met, early: !!early };
  gain(s, t, early ? 3 : 12, a && a.by);
  p.mood = S.clamp(p.mood + (early ? -4 : 8));
}

// Mentre è fuori: un po' di fame e di stanchezza, poi torna da solo.
function soloAway(s, t, h) {
  const p = s.pet;
  p.full = S.clamp(p.full - 3 * h);
  p.energy = S.clamp(p.energy - 4 * h);
  if (t >= p.away.until) backFromSolo(s, t, null, false);
}

// ---------- il matrimonio ----------
function bless(s, t, args, by) {
  const nr = S.petReady(s);
  if (nr) return nr;
  const L = lifeOf(s), p = s.pet;
  if (!L.proposal || !L.partner) return no('Non c\'è nessuna domanda, per ora.');
  if (!by || !s.players[by]) return no('Non fai parte di questo nido.');
  if (!(args && args.yes)) {
    L.proposal = null;
    L.nextProposal = t + RULES.proposeRetry;
    S.log(s, t, `"Non ancora", ha detto ${whoN(s, by)}. ${p.name} e ${L.partner.name} aspetteranno un po'.`, 'life', by);
    return S.res(true, 'Va bene. Aspettiamo ancora un po\'.', 'neutral', { step: 'later' });
  }
  L.proposal.yes[by] = t;
  const ids = Object.keys(s.players);
  if (!ids.every(id => L.proposal.yes[id])) return S.res(true, 'Che bello! Ora manca solo l\'altro sì.', 'love', { step: 'waiting' });
  return S.res(true, 'Si sposano!', 'love', { step: 'wedding', ...wed(s, t, by) });
}

// Gli sposi vanno a vivere insieme e vi lasciano un uovo.
function wed(s, t, by) {
  const L = lifeOf(s), p = s.pet, partner = L.partner;
  const gen = (p.family && p.family.gen) || 1;
  const home = {
    name: p.name, species: p.species, form: p.form || null, bornAt: p.bornAt, gen, level: levelOf(p.xp), xp: Math.round(p.xp || 0),
    partner: { name: partner.name, species: partner.species, tint: partner.tint }, since: t, visits: 0,
  };
  L.homes.push(home);
  L.wedding = { at: t, name: p.name, species: p.species, form: p.form || null, partner: { ...home.partner } };
  L.partner = null; L.proposal = null; L.visit = null; L.ask = null; L.eligible = 0; L.nextProposal = 0;
  S.log(s, t, `${p.name} e ${partner.name} si sono sposati! Hanno preso casa insieme, e vi hanno lasciato un uovo da accudire.`, 'birth');
  S.firstTime(s, 'life.matrimonio', t, `Il matrimonio di ${p.name} e ${partner.name}`);
  // la famiglia (il segno di famiglia di js/features/bond.js passa anche da qui)
  const b = s.bond = (s.bond && typeof s.bond === 'object') ? s.bond : {};
  if (!b.family) b.family = { mark: BD.MARKS[Math.floor(S.rnd(s) * BD.MARKS.length)], tint: BD.TINTS[Math.floor(S.rnd(s) * BD.TINTS.length)] };
  S.layEgg(s, t);
  const r = S.rnd(s);
  const species = r < RULES.eggOwn ? home.species : r < RULES.eggOwn + RULES.eggPartner ? partner.species : s.egg.species;
  s.egg.species = species;
  s.egg.inherit = { from: home.name, gen: gen + 1, species, traits: { ...b.family }, trick: null, fav: null, wedding: true };
  return { home: home.name, partner: partner.name };
}

// I nidi che hanno già i nonni (js/features/bond.js) li tengono; qui solo un toast alla prima apertura dopo un'uscita.
function onVisit(s, t, by, prevSeen) {
  const L = s.life;
  if (!L || s.phase !== 'pet') return null;
  if (L.lastOut && L.lastOut.at > (prevSeen || 0) && !(s.pet && s.pet.away)) return `${s.pet.name} è uscito da solo: ${L.lastOut.met ? `ha conosciuto ${L.lastOut.met}!` : 'ora è di nuovo a casa.'}`;
  return null;
}

// L'età adulta arriva in js/sim.js (becomeAdult); qui si segna quando, per contare le settimane da adulto.
function tickAdult(s, t) {
  const p = s.pet;
  if (p && p.form && !p.adultAt) p.adultAt = t;
  if (p && s.phase === 'pet') markGrowth(s, t);
}

// ---------- il metro (tappa 16): quando ha raggiunto ogni età ----------
// L.grow = { born, at: { neonato, cucciolo, adolescente, adulto } }; si ricomincia a ogni cucciolo nuovo.
export function markGrowth(s, t) {
  const p = s.pet, L = lifeOf(s);
  if (!p || !p.bornAt) return null;
  if (!L.grow || L.grow.born !== p.bornAt) L.grow = { born: p.bornAt, at: { neonato: p.bornAt } };
  const at = L.grow.at, k = stageKey(s, t);
  if (k !== 'neonato' && !at.cucciolo) at.cucciolo = Math.min(t, p.bornAt + 3 * DAY);
  if (k === 'adulto' && !at.adulto) at.adulto = p.adultAt || t;
  if (!at[k]) at[k] = t;
  return L.grow;
}
export const growthOf = (s) => {
  const L = s && s.life, p = s && s.pet;
  return L && L.grow && p && L.grow.born === p.bornAt ? L.grow.at : (p ? { neonato: p.bornAt } : {});
};

// Solo per il nido di prova (server/core.js, dev): una tappa alla volta, senza aspettare mesi. Ritorna cosa è successo.
export function skipAhead(s, t) {
  const p = s.pet, L = lifeOf(s);
  if (s.phase !== 'pet' || !p) return 'Prima deve nascere.';
  if (p.away) return 'Adesso è fuori: prima fatelo tornare.';
  const older = (days, lv) => { p.bornAt = Math.min(p.bornAt, t - (days + 0.5) * DAY); p.xp = Math.max(p.xp || 0, xpFor(lv) + 1); };
  Object.assign(p, { asleep: false, lightsOff: false, sleptAt: null, sick: false, grave: false, poops: [], lastCareAt: t, lonely: 0, flags: {} });
  for (const k of ['full', 'clean', 'energy', 'mood', 'health']) p[k] = Math.max(p[k], 85);
  const k = stageKey(s, t);
  if (k === 'neonato') { older(3, 1); markGrowth(s, t); return `${p.name} ora è un cucciolo.`; }
  if (k === 'cucciolo') { older(RULES.teenDays, RULES.teenLevel); markGrowth(s, t); return `${p.name} ora è un adolescente.`; }
  if (k === 'adolescente') { older(RULES.adultDays, RULES.adultLevel); S.becomeAdult(s, t); p.adultAt = t; markGrowth(s, t); return `${p.name} è diventato adulto: ${S.FORMS[p.form].label.toLowerCase()}!`; }
  if (L.proposal) return 'Vuole già sposarsi: rispondete alla sua domanda nella stanza.';
  if (L.partner) {
    L.ask = null; L.visit = null; L.proposal = { at: t, yes: {} };
    return `${p.name} vorrebbe sposare ${L.partner.name}: rispondete nella stanza.`;
  }
  if (!L.outings) {
    if (!L.ask) { L.ask = { at: t, until: t + RULES.askTtl }; L.askDay = S.dateKey(t, s.tz); }
    return `${p.name} vorrebbe uscire da solo: rispondete nella stanza.`;
  }
  older(RULES.adultDays + RULES.meetAdultDays, RULES.meetLevel);
  const name = PARTNER_NAMES.find(n => n !== p.name);
  L.ask = null; L.partner = { name, species: S.rollSpecies(s), met: t, visits: 0, dates: 0, tint: 2 };
  L.visit = { from: t, until: t + RULES.visitHours * HOUR };
  L.partner.visits = 1;
  seeSpecies(s, t, L.partner.species, false);
  return `${p.name} ha conosciuto ${name}, che è passato a trovarlo.`;
}

export default {
  id: 'life',
  actions: { answer, call, bless },
  quiet: [],
  tick(s, t, h) { tickAdult(s, t); tick(s, t, h); },
  away: { solo: soloAway },
  onAction,
  onHatch,
  onVisit,
  adultGate,
  stageName,
};
