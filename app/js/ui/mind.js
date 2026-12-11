// Modulo "mind": interfaccia. Il carattere si vede: frasi tutte sue, piccole scenette in stanza,
// reazioni in più ai vostri gesti, e la pagella del mese nel Diario (scheda Lui).
// Qui si può usare Math.random: niente di quello che succede sul telefono cambia lo stato.
import * as M from '../features/mind.js';
import * as H from '../features/home.js';

const CSS = `
.mi-wrap h3 small { font: 800 13px Nunito, sans-serif; color: #6b5674; margin-left: 6px; }
.mi-bars { display: grid; gap: 10px; margin: 6px 0 4px; }
.mi-bar { display: grid; grid-template-columns: 7.2em minmax(0, 1fr) 7.2em; gap: 8px; align-items: center; font-weight: 800; font-size: 13.5px; color: #6b5674; }
.mi-bar > span:first-child { text-align: right; }
.mi-bar .on { color: #2b1838; }
.mi-track { position: relative; height: 14px; border-radius: 99px; background: #f3e6ec; overflow: hidden; }
.mi-track::after { content: ''; position: absolute; left: 50%; top: 2px; bottom: 2px; width: 2px; margin-left: -1px; background: #fff; border-radius: 2px; }
.mi-fill { position: absolute; top: 0; bottom: 0; border-radius: 99px; background: #ff8fa8; }
.mi-fill.neg { background: #8794e0; }
.mi-fill.strong { box-shadow: inset 0 0 0 2px rgba(43,24,56,.18); }
.mi-was { position: absolute; top: 1px; bottom: 1px; width: 3px; margin-left: -1.5px; border-radius: 3px; background: #2b1838; opacity: .35; }
.mi-sum { margin: 8px 0 2px; font-size: 15px; line-height: 1.4; }
.mi-card { margin: 12px 0 6px; background: #fff8e6; border: 2px dashed #ffc23d; border-radius: 18px; padding: 10px 12px 12px; }
.mi-card .mi-head { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
.mi-card .mi-head svg { width: 34px; height: 34px; flex: none; }
.mi-card .mi-head b { font: 600 17px/1.15 Fredoka, Nunito, sans-serif; }
.mi-card .mi-head small { display: block; color: #6b5674; font-weight: 800; font-size: 13px; }
.mi-card .mi-line { font-size: 15px; line-height: 1.35; margin: 8px 0 0; font-style: italic; }
.mi-grades { display: grid; gap: 5px; }
.mi-grade { display: grid; grid-template-columns: 6em 1fr auto; gap: 8px; align-items: center; background: #fff; border-radius: 12px; padding: 6px 10px; font-size: 13.5px; font-weight: 800; color: #6b5674; }
.mi-grade em { font-style: normal; font-variant-numeric: tabular-nums; }
.mi-grade b { font: 600 15px Fredoka, Nunito, sans-serif; color: #2b1838; }
.mi-grade .up { color: #2fa36b; } .mi-grade .down { color: #8a5cf6; }
.mi-old summary { font-weight: 800; color: #6b5674; margin-top: 8px; }
.mi-old ul { list-style: none; padding: 0; margin: 6px 0 0; display: grid; gap: 6px; }
.mi-old li { background: #fff6f8; border-radius: 12px; padding: 7px 10px; font-size: 14px; line-height: 1.3; }
.mi-old li b { font: 600 14px Fredoka, Nunito, sans-serif; text-transform: capitalize; }
.mi-perks { margin: 8px 0 0; padding-left: 18px; font-size: 14px; color: #6b5674; line-height: 1.4; }
#petG.mi-shy { opacity: .5; transition: opacity .5s; }
#petG.mi-shiver { animation: mishiver .14s linear infinite; }
@keyframes mishiver { 0%, 100% { transform: translateX(0); } 50% { transform: translateX(1.6px); } }
`;

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const AX = M.AXIS;

// ---------- la voce: ~150 frasi tra carattere, ora, meteo, chi c'è e umore ----------
// {me} = come chiama te, {other} = come chiama l'altro, {pet} = il suo nome.
const VOICE = {
  'coraggio+': [
    'Se arriva un drago, ci penso io.', 'Ho controllato sotto il letto: tutto a posto.', 'Il buio? Una stanza con la luce spenta, tutto qui.',
    '{me}, io ti proteggo.', 'Oggi mi sento un leone. Un leone piccolo.', 'Chi ha paura del ragno? Non io. Quasi.',
    'Domani andiamo in collina? Fino in cima!', 'Grrr! Ho fatto paura alla mia ombra.', 'Le avventure mi chiamano.', 'Un giorno salirò sul tetto. Forse.',
  ],
  'coraggio-': [
    'Hai sentito anche tu quel rumore?', 'Resto un po\' qui vicino a te, va bene?', 'La lampada fa un\'ombra strana…',
    '{me}, mi tieni la zampa?', 'Il campanello mi fa saltare il cuore.', 'Dietro la tenda si sta così bene…',
    'Sono coraggioso, ma solo con voi.', 'Se chiudo gli occhi non c\'è più niente di strano.', 'Piano piano, va tutto bene.', 'Mi fido di te, {me}.',
  ],
  'gioco+': [
    'Giochiamo? Giochiamo? Giochiamo?', 'Ho nascosto la palla. No, l\'ho persa.', 'Scommetto che non mi prendi!',
    '{me}, facciamo una gara?', 'Sono carico come una molla!', 'Uno, due, tre… salto!', 'Rincorro la coda. Quasi la prendo!',
    'Inventiamo un gioco nuovo?', 'Non sono stanco. Per niente. Zero.', 'La palla mi guarda. Vuole giocare.',
  ],
  'gioco-': [
    'Che bello stare tranquilli…', 'Oggi faccio il cuscino.', 'Guardo le nuvole passare. Una alla volta.',
    'Un pisolino non ha mai fatto male a nessuno.', '{me}, restiamo un po\' così?', 'Piano, piano, che fretta c\'è?',
    'Il mio sport preferito? Il riposo.', 'Ascolto il silenzio. Fa un bel rumore.', 'Mi stiracchio… ahh.', 'Si sta bene qui, vero?',
  ],
  'gola+': [
    'Sento profumo di biscotti… o li sogno?', 'Che si mangia stasera?', 'La pancia dice: merenda!',
    '{me}, hai qualcosa di buono in tasca?', 'Un biscottino piccolo piccolo?', 'Ho sognato una torta grande come la casa.',
    'Snif snif… la dispensa mi chiama.', 'Le fragole sono amiche mie.', 'Mangerei anche le briciole delle briciole.', 'Cuciniamo qualcosa insieme?',
  ],
  'gola-': [
    'Spero non ci sia {hate} per cena…', 'Io mangio solo le cose giuste.', 'Il cibo va annusato tre volte. È la regola.',
    '{me}, oggi cosa mi proponi?', 'Non tutto quello che è nel piatto è cibo.', 'Ho gusti precisi, io.',
    'Una cosa sola, ma buonissima.', 'Il {like}, quello sì che è cibo.', 'Assaggio. Rifletto. Forse.', 'Sono un critico gastronomico.',
  ],
  'coccole+': [
    'Una coccola? Anche mezza va bene.', 'Ti voglio bene, {me}!', 'Mi gratti dietro l\'orecchio?',
    'Abbraccio di gruppo!', 'Posso stare in braccio?', 'Sei il mio cuscino preferito, {me}.',
    'Le coccole sono il mio cibo preferito. Dopo il cibo.', 'Mi manca {other}… mi dai tu una carezza doppia?', 'Stai qui con me?', 'Ancora un pochino di coccole…',
  ],
  'coccole-': [
    'Sto bene anche da solo, eh.', 'Oggi ho tante cose da fare. Da solo.', 'Ti voglio bene. Da qui.',
    'Le carezze? Una alla volta.', '{me}, io vado a pensare nell\'angolo.', 'Ho bisogno dei miei spazi.',
    'Mi faccio compagnia da solo. Sono simpatico.', 'Ci vediamo dopo, va bene?', 'Ti saluto con la zampa. Da lontano.', 'Sono un tipo indipendente.',
  ],
  'curiosita+': [
    'Cosa c\'è fuori dalla finestra?', 'Perché il cielo è azzurro?', 'Quel mobile prima non c\'era… o sì?',
    '{me}, dove andiamo domani?', 'Ho visto una cosa! Era una mosca.', 'Voglio sapere tutto di tutto.',
    'Chissà cosa c\'è dietro la collina.', 'Ogni giorno una scoperta!', 'Che cos\'è quello? E quello?', 'Mi racconti una cosa nuova?',
  ],
  'curiosita-': [
    'Come ieri. Perfetto così.', 'Il mio angolino è il migliore.', 'Le cose al loro posto, così mi piace.',
    '{me}, facciamo come sempre?', 'Prima la pappa, poi il gioco, poi la nanna. Sempre.', 'Novità? No grazie, sto bene.',
    'Questa è la mia ora preferita. Come sempre.', 'Ho le mie abitudini e le adoro.', 'Il solito, per favore.', 'Casa è casa.',
  ],
};
const TIME = {
  mattina: ['Buongiorno, {me}!', 'Che bella mattina per fare cose.', 'Colazione? Colazione!', 'Mi sono svegliato con la voglia di fare.'],
  pomeriggio: ['Pomeriggio perfetto per un giochino.', 'È l\'ora della merenda, lo sento.', 'Il sole entra dalla finestra, guarda!', 'Che facciamo oggi pomeriggio?'],
  sera: ['Sta arrivando la sera…', 'Mi racconti com\'è andata oggi, {me}?', 'Le stelle stanno per uscire.', 'Sera di coccole?'],
  notte: ['È tardi… sei ancora sveglio, {me}?', 'Shh, il mondo dorme.', 'Ho un pochino di sonno.', 'Buonanotte alla luna.'],
};
const WEATHER = {
  rain: ['Piove! Le gocce fanno la gara sul vetro.', 'Pioggia, pioggia… e noi al calduccio.', 'Una pozzanghera mi aspetta là fuori.', 'Senti la pioggia? Fa tic tic tic.'],
  stormBrave: ['Il tuono? Gli abbaio contro!', 'Che lampo! Bellissimo.', 'Temporale, non mi fai paura!'],
  stormShy: ['Il tuono… è vicino?', 'Resto qui sotto, ok?', 'Mi stringi forte finché passa?'],
  snow: ['Neve! Facciamo un pupazzo piccolo?', 'Fuori è tutto bianco!', 'Un fiocco di neve mi ha fatto l\'occhiolino.'],
  fog: ['C\'è la nebbia: il mondo gioca a nascondino.', 'Non si vede niente… mistero!'],
  clear: ['Che sole oggi!', 'Il cielo è tutto pulito.', 'Giornata perfetta per una passeggiata.'],
  cloudy: ['Nuvole, nuvole… quella sembra un biscotto.', 'Il cielo oggi è pensieroso.'],
};
const WHO = {
  both: ['Siete qui tutti e due! Che festa!', '{me} e {other}: la mia squadra preferita.', 'Tutti e tre insieme, come piace a me.', 'Ditemi la verità: chi di voi due mi vuole più bene?', 'Facciamo una foto tutti e tre?'],
  alone: ['Dov\'è {other}? Gli dici che lo aspetto?', 'Quando torna {other}?', 'Salutami {other}, {me}.', 'Stasera raccontiamo tutto a {other}.', 'Senza {other} manca un pezzo.'],
  me: ['{me}! Sei tu!', 'Ciao {me}, ti stavo pensando.', 'Lo sapevo che passavi, {me}.', '{me}, sei il mio preferito. Non dirlo a nessuno.'],
};
const MOOD = {
  happy: ['Oggi è una giornata bellissima!', 'Mi sento leggero come una bolla.', 'Sono felicissimo, {me}!', 'Tutto bene, anzi benissimo.'],
  hungry: ['La pancia brontola…', 'Ho un buco nella pancia.', 'C\'è qualcosa da mangiare, {me}?'],
  tired: ['Che sonno…', 'Gli occhi si chiudono da soli.', 'Una nanna piccola piccola?'],
  sulk: ['Hmpf.', 'Nessuno mi guarda…', 'Faccio l\'offeso. Per un po\'.'],
  sad: ['Mi abbracci, {me}?', 'Oggi sono un po\' giù.'],
};
// Reazioni in più ai gesti, secondo il carattere.
const REACT = {
  feed: { 'gola+': ['Buonissimo! C\'è il bis?', 'Ancora un boccone, {me}?', 'Lecco anche il piatto.'], 'gola-': ['Mmh… questo lo approvo.', 'Va bene. Ma solo perché me l\'hai dato tu.', 'Lo assaggio piano piano.'], 'curiosita+': ['Che sapore nuovo è? Raccontami!'], 'curiosita-': ['Come sempre. Perfetto.'] },
  pet: { 'coccole+': ['Ancora, ancora!', 'Proprio lì, {me}!', 'Non smettere mai.'], 'coccole-': ['Ok, basta così. Grazie.', 'Mi piace… con moderazione.'], 'coraggio-': ['Con te non ho paura.'] },
  play: { 'gioco+': ['Più lontano! Più lontano!', 'Non sono stanco per niente!', 'Un\'altra! Un\'altra!'], 'gioco-': ['Bello… ora un pisolino?', 'Una partita basta e avanza.'] },
  walk: { 'coraggio+': ['Ho esplorato tutto, anche i cespugli!', 'Domani andiamo più lontano?'], 'coraggio-': ['Fuori c\'era un cane grandissimo…', 'Casa! Che bello essere a casa.'], 'curiosita+': ['Quante cose nuove ho visto!'], 'curiosita-': ['Il solito giro: il migliore.'] },
  bath: { 'coraggio-': ['L\'acqua non mi fa più paura… quasi.'], 'coccole+': ['Mi asciughi in braccio?'], 'gola+': ['Dopo il bagno c\'è la merenda, vero?'] },
  cook: { 'gola+': ['Chef {me}, sei il migliore!'], 'curiosita+': ['Una ricetta nuova? Fammi assaggiare!'], 'curiosita-': ['Rifacciamo quella di ieri?'], 'gola-': ['Ci sono troppe cose dentro…'] },
  gym: { 'gioco+': ['Ancora un giro!'], 'gioco-': ['Basta sudare, ok?'], 'coraggio+': ['Sono fortissimo!'] },
};
const IGNORE = ['Ora no, {me}: sto pensando.', 'Mmh? Dopo, dopo.', 'Sono occupatissimo a guardare il muro.', 'Una carezza alla volta, eh.', 'Shh, sto facendo l\'indipendente.'];
const STRONG_SAY = {
  'coraggio+': '{me}, ormai non ho paura di niente!', 'coraggio-': '{me}, sono timido… ma con te sto bene.',
  'gioco+': 'Ho deciso: la vita è un gioco! Giochiamo, {me}?', 'gioco-': 'Ho capito una cosa, {me}: la calma è bellissima.',
  'gola+': 'Sono ufficialmente un goloso. Ci sono biscotti, {me}?', 'gola-': 'Ho gusti raffinati, io. Scegli bene, {me}.',
  'coccole+': 'Sono un coccolone e me ne vanto. Abbraccio, {me}?', 'coccole-': 'Sono indipendente… ma ti voglio bene lo stesso, {me}.',
  'curiosita+': 'Voglio scoprire tutto il mondo, {me}!', 'curiosita-': 'Mi piacciono le mie abitudini, {me}. E mi piaci tu.',
};
const SCENE = {
  hide: ['Il tuono… resto qui dietro.', 'Brr… qui non mi trova.', 'Quando smette mi chiami, {me}?'],
  bark: ['Grrr! Vattene, tuono!', 'Bau! Cioè… grrr!', 'Temporale, non mi fai paura!'],
  window: ['Cosa succede là fuori?', 'Guarda quanta gente!', 'Un uccellino! Ciao!', 'Chissà dove va quella nuvola.'],
  sniff: ['Snif snif… biscotti?', 'Da qui si sente la dispensa…', 'Qualcuno ha detto merenda?'],
  ball: ['Ti ho portato la palla! Giochiamo?', 'Palla! Palla! Me la lanci, {me}?', 'Guarda cosa ho trovato!'],
  cuddle: ['Una coccola, {me}?', 'Eccomi qui!', 'Ti sono mancato?'],
  corner: ['Sto bene qui, nel mio angolo.', 'Un po\' di tempo per me.', 'Penso alle mie cose.'],
  nap: ['*pisolino*', 'Riposo gli occhi… solo un attimo.', 'Zzz… no, sono sveglio.'],
  habit: ['Il mio posto. Sempre questo.', 'Ogni giorno qui, alla stessa ora.'],
  picky: ['Mmh. Ci penso.', 'Speriamo che stasera non ci sia {hate}…'],
};

const st = {
  ready: false, counts: null, walkId: undefined, lastTouch: 0, nextVoice: 0, nextScene: 0, lastReact: 0, lastPetReact: 0,
  ownBusy: false, scene: null, offer: null, celebrated: {}, ignoreAt: 0, repSeen: null,
};

// ---------- utili ----------
function fill(ui, text) {
  const s = ui.s, me = ui.me && ui.me.pid, other = ui.partnerId && ui.partnerId();
  const sp = s && s.pet && ui.S.SPECIES[s.pet.species];
  const food = (id) => (id && ui.S.FOODS[id] ? ui.S.FOODS[id].label.toLowerCase() : 'la zuppa');
  return String(text)
    .replace(/\{me\}/g, me ? ui.callName(me) : 'tu')
    .replace(/\{other\}/g, other ? ui.callName(other) : 'l\'altro')
    .replace(/\{pet\}/g, s && s.pet ? s.pet.name : '')
    .replace(/\{hate\}/g, food(sp && sp.hates[0]))
    .replace(/\{like\}/g, food(sp && sp.likes[0]));
}
const say = (ui, text, ms = 2800) => ui.say(fill(ui, text), ms);
function poles(ui, min = 20) {
  const m = M.peek(ui.s);
  if (!m) return [];
  return M.IDS.filter(k => Math.abs(m.v[k]) >= min).map(k => ({ key: k + (m.v[k] > 0 ? '+' : '-'), id: k, v: m.v[k], w: Math.abs(m.v[k]) / 100 }));
}
function weighted(list) {
  const tot = list.reduce((a, x) => a + x.w, 0);
  if (tot <= 0) return null;
  let r = Math.random() * tot;
  for (const x of list) if ((r -= x.w) < 0) return x;
  return list[list.length - 1];
}
const sheetOpen = () => { const el = document.getElementById('sheet'); return !!(el && !el.hidden); };
function canAct(ui) {
  const s = ui.s, v = ui.view;
  return !!(s && ui.me && s.phase === 'pet' && s.pet && !s.pet.asleep && !s.pet.away && v.mode === 'idle' && !v.busy && !v.capture
    && !v.ball && !v.bowl && !sheetOpen() && !document.hidden && ui.G.pet.style.visibility !== 'hidden');
}
const talking = (ui) => ui.view.say && performance.now() < ui.view.sayUntil;
function partOfDay(ui) {
  const h = ui.S.hourOf(ui.now(), ui.s.tz);
  return h < 5 ? 'notte' : h < 12 ? 'mattina' : h < 18 ? 'pomeriggio' : h < 22 ? 'sera' : 'notte';
}
function weatherKind(ui) { const w = ui.S.currentWeather(ui.s, ui.now()); return w ? w.kind : null; }
function takeBusy(ui) { if (ui.view.busy) return false; ui.view.busy = true; st.ownBusy = true; return true; }
function freeBusy(ui) { if (st.ownBusy) { ui.view.busy = false; st.ownBusy = false; } }
function endScene(ui) {
  const g = ui.G.pet;
  g.classList.remove('mi-shy', 'mi-shiver');
  if (st.scene && st.scene.timer) clearTimeout(st.scene.timer);
  if (st.offer && ui.view.ball && ui.view.ball.carried) ui.view.ball = null;
  st.scene = null; st.offer = null;
  freeBusy(ui);
}

// ---------- la voce ----------
function voiceLine(ui) {
  const s = ui.s, d = ui.S.describe(s, ui.now());
  if (['hungry', 'tired', 'sulk', 'sad'].includes(d.expr) && Math.random() < 0.6) return pick(MOOD[d.expr]);
  const pool = [];
  for (const p of poles(ui)) pool.push({ w: 0.6 + 2.4 * p.w, list: VOICE[p.key] });
  const wk = weatherKind(ui);
  if (wk === 'storm') pool.push({ w: 2, list: (M.peek(s).v.coraggio >= 0 ? WEATHER.stormBrave : WEATHER.stormShy) });
  else if (wk && WEATHER[wk]) pool.push({ w: wk === 'clear' || wk === 'cloudy' ? 0.5 : 1.3, list: WEATHER[wk] });
  pool.push({ w: 0.8, list: TIME[partOfDay(ui)] });
  const other = ui.partnerId && ui.partnerId();
  if (other) pool.push({ w: 0.7, list: ui.presence.includes(other) ? WHO.both : WHO.alone });
  pool.push({ w: 0.4, list: WHO.me });
  if (d.expr === 'happy') pool.push({ w: 0.6, list: MOOD.happy });
  if (pool.length < 4) pool.push({ w: 1, list: VOICE[pick(Object.keys(VOICE))] }); // carattere equilibrato: un po' di tutto
  const x = weighted(pool);
  return x ? pick(x.list) : null;
}

// ---------- le scenette ----------
function floorSpots(ui) {
  return H.hideSpots(H.layoutOf(ui.s)).filter(p => p.y > 380);
}
function goScene(ui, kind) {
  const v = ui.view, s = ui.s;
  if (!takeBusy(ui)) return false;
  st.scene = { kind };
  const guard = setTimeout(() => endScene(ui), 16000);
  const done = (ms) => { if (!st.scene) return; st.scene.timer = setTimeout(() => { clearTimeout(guard); endScene(ui); }, ms); };
  const arrive = (x, speed, fn) => ui.walkTo(x, speed, () => { if (st.scene && st.scene.kind === kind) fn(); });
  if (kind === 'hide') {
    const spot = pick(floorSpots(ui).length ? floorSpots(ui) : [{ x: 330, y: 450 }]);
    arrive(spot.x, 150, () => {
      ui.G.pet.classList.add('mi-shy', 'mi-shiver');
      ui.setAnim('sad', 2500);
      say(ui, pick(SCENE.hide), 3000);
      done(7000);
    });
  } else if (kind === 'bark') {
    arrive(H.WINDOW_AT.x + 20, 120, () => {
      v.look = { x: H.WINDOW_AT.x, y: H.WINDOW_AT.y }; v.lookUntil = performance.now() + 3000;
      ui.setAnim('angry', 900);
      say(ui, pick(SCENE.bark), 2400);
      setTimeout(() => { if (st.scene) { ui.setAnim('happy', 1200); ui.sparkle(H.WINDOW_AT.x, H.WINDOW_AT.y, '#ffc23d'); } }, 1100);
      done(3200);
    });
  } else if (kind === 'window') {
    arrive(H.WINDOW_AT.x + 10, 90, () => {
      v.look = { x: H.WINDOW_AT.x, y: H.WINDOW_AT.y - 10 }; v.lookUntil = performance.now() + 4200;
      say(ui, pick(SCENE.window), 2800);
      done(4200);
    });
  } else if (kind === 'sniff' || kind === 'picky') {
    arrive(55, 90, () => {
      v.look = { x: 0, y: 470 }; v.lookUntil = performance.now() + 3000;
      for (let i = 0; i < 3; i++) setTimeout(() => ui.fxAdd(`<text class="fx-up" x="${v.x - 30 - i * 6}" y="${ui.petBase() - 50}" font-family="Fredoka,sans-serif" font-weight="600" font-size="13" fill="#6b5674">snif</text>`, ui.G.fx2, 1200), i * 450);
      ui.setAnim(kind === 'sniff' ? 'hungry' : 'yuck', 1600);
      say(ui, pick(SCENE[kind]), 2600);
      done(3200);
    });
  } else if (kind === 'ball') {
    const bx = v.x > 195 ? 340 : 50;
    arrive(bx, 130, () => {
      v.ball = { x: bx, y: 478, carried: true };
      st.offer = { until: performance.now() + 6000 };
      arrive(195, 110, () => {
        ui.setAnim('happy', 1500);
        say(ui, pick(SCENE.ball), 3200);
        ui.setHint('Toccalo per giocare a palla');
        done(5000);
        setTimeout(() => ui.setHint(''), 5000);
      });
    });
  } else if (kind === 'cuddle') {
    arrive(195, 110, () => {
      v.look = { x: 195, y: 560 }; v.lookUntil = performance.now() + 2500;
      ui.setAnim('love', 1600); ui.hearts(1, ui.player(ui.me.pid).color);
      say(ui, pick(SCENE.cuddle), 2400);
      done(2600);
    });
  } else if (kind === 'corner' || kind === 'habit') {
    const bed = ui.HM.bedSpot(ui.HM.layoutOf(s));
    const x = kind === 'habit' ? bed.x - 40 : (v.x > 195 ? 52 : 330);
    arrive(ui.clampN(x, 50, 330), 70, () => {
      v.look = { x: x < 195 ? 0 : 390, y: 300 }; v.lookUntil = performance.now() + 3000;
      say(ui, pick(SCENE[kind]), 2600);
      done(3600);
    });
  } else if (kind === 'nap') {
    ui.setAnim('sleep', 3400);
    say(ui, pick(SCENE.nap), 2600);
    done(3400);
  } else { clearTimeout(guard); endScene(ui); return false; }
  return true;
}
function chooseScene(ui) {
  const m = M.peek(ui.s);
  if (!m) return null;
  const v = m.v, wk = weatherKind(ui), pw = M.power;
  if (wk === 'storm') {
    if (v.coraggio <= -20 && Math.random() < 0.75 && !(ui.inYard && ui.inYard())) return 'hide';
    if (v.coraggio >= 20 && Math.random() < 0.6) return 'bark';
  }
  // in cortile non c'è la finestra della stanza né l'odore della dispensa
  const out = !!(ui.inYard && ui.inYard());
  const opts = [
    { k: 'window', w: out ? 0 : pw(v.curiosita, 1) * 3 + 0.15 },
    { k: 'sniff', w: out ? 0 : pw(v.gola, 1) * 3 },
    { k: 'picky', w: pw(v.gola, -1) * 1.5 },
    { k: 'ball', w: pw(v.gioco, 1) * 3 },
    { k: 'nap', w: pw(v.gioco, -1) * 2 },
    { k: 'cuddle', w: pw(v.coccole, 1) * 2.5 },
    { k: 'corner', w: pw(v.coccole, -1) * 2 },
    { k: 'habit', w: pw(v.curiosita, -1) * 1.5 },
  ];
  const x = weighted(opts);
  return x ? x.k : null;
}

// ---------- reazioni ai gesti ----------
const GAMES = ['play', 'tug', 'bubbles', 'hide', 'xylo'];
function snapshot(s) {
  const c = (s.pet && s.pet.counts) || {};
  return { feed: c.feed || 0, cook: c.cook || 0, pet: c.pet || 0, bath: c.bath || 0, gym: c.gym || 0, games: GAMES.reduce((n, k) => n + (c[k] || 0), 0) };
}
function reactTo(ui, kind) {
  const r = performance.now();
  const mine = r - st.lastTouch < 10000;
  if (!mine) return;
  if (kind === 'pet') { if (r - st.lastPetReact < 25000 || Math.random() > 0.2) return; st.lastPetReact = r; }
  else if (r - st.lastReact < 8000 || Math.random() > 0.55) return;
  const table = REACT[kind];
  const cand = poles(ui, 25).filter(p => table[p.key]).map(p => ({ w: p.w, list: table[p.key] }));
  const x = weighted(cand);
  if (!x) return;
  st.lastReact = r;
  const delay = { feed: 3600, cook: 3800, pet: 1100, play: 2300, bath: 2600, gym: 2600, walk: 2800 }[kind] || 2000;
  const line = pick(x.list);
  setTimeout(() => { if (ui.s && ui.s.pet && !ui.s.pet.asleep && !ui.s.pet.away) say(ui, line, 2600); }, delay);
}
function watchCounts(ui) {
  const s = ui.s;
  if (!s || !s.pet || s.phase !== 'pet') { st.counts = null; return; }
  const now = snapshot(s);
  const was = st.counts;
  st.counts = now;
  const wl = s.walk && s.walk.last ? s.walk.last.id : null;
  const prevWalk = st.walkId;
  st.walkId = wl;
  if (!was) return;
  if (now.cook > was.cook) reactTo(ui, 'cook');
  else if (now.feed > was.feed) reactTo(ui, 'feed');
  if (now.pet > was.pet) reactTo(ui, 'pet');
  if (now.games > was.games) reactTo(ui, 'play');
  if (now.bath > was.bath) reactTo(ui, 'bath');
  if (now.gym > was.gym) reactTo(ui, 'gym');
  if (prevWalk !== undefined && wl !== prevWalk && !s.pet.away && s.walk.last.by === ui.me.pid) { st.lastTouch = performance.now(); reactTo(ui, 'walk'); }
}

// ---------- tratto forte: la festa ----------
function celebrate(ui, key) {
  st.celebrated[key] = true;
  const id = key.slice(0, -1), adj = key.endsWith('+') ? AX[id].posAdj : AX[id].negAdj;
  const color = ui.player(ui.me.pid).color, k = ui.petScale(ui.now()), base = ui.petBase();
  ui.sfx.love();
  ui.setAnim('love', 2200);
  ui.hearts(4, color);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    setTimeout(() => ui.star(ui.view.x + Math.cos(a) * 64 * k, base - 60 * k + Math.sin(a) * 54 * k, '#ffc23d'), 150 + i * 80);
  }
  setTimeout(() => say(ui, STRONG_SAY[key], 3800), 500);
  ui.toast(`Il suo carattere: è diventato proprio <b>${ui.esc(adj)}</b>`, '#ffc23d');
  ui.act('mind.seen', { key }, true);
}

// ---------- il Diario: scheda Lui ----------
const CARD_ICON = '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="7" y="5" width="26" height="31" rx="5" fill="#fff" stroke="#2b1838" stroke-width="2.2"/><path d="M13 14h14M13 20h14M13 26h8" stroke="#ff8fa8" stroke-width="2.6" stroke-linecap="round"/><path d="M28 24l1.8 3.6 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6z" fill="#ffc23d" stroke="#a86a00" stroke-width="1.2" stroke-linejoin="round"/></svg>';
function barRow(id, v, was) {
  const a = AX[id], x = Math.max(-100, Math.min(100, v)), w = Math.abs(x) / 2;
  const left = x >= 0 ? 50 : 50 - w;
  const cls = `mi-fill${x < 0 ? ' neg' : ''}${Math.abs(x) >= M.STRONG ? ' strong' : ''}`;
  const mark = was === undefined ? '' : `<i class="mi-was" style="left:${50 + Math.max(-100, Math.min(100, was)) / 2}%"></i>`;
  return `<div class="mi-bar" role="img" aria-label="${a.pos} o ${a.neg}: ${Math.round(x)}"><span class="${x <= -15 ? 'on' : ''}">${a.neg}</span>
    <span class="mi-track"><i class="${cls}" style="left:${left}%;width:${w}%"></i>${mark}</span><span class="${x >= 15 ? 'on' : ''}">${a.pos}</span></div>`;
}
function summary(ui) {
  const tr = M.traits(ui.s).filter(t => Math.abs(t.v) >= 15).sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
  const name = ui.esc(ui.s.pet.name);
  if (!tr.length) return `${name} ha un carattere ancora tutto da scoprire: si forma piano, in settimane, da come lo crescete.`;
  const bits = tr.slice(0, 3).map(t => `${t.word ? t.word + ' ' : ''}${t.adj}`);
  const list = bits.length > 1 ? `${bits.slice(0, -1).join(', ')} e ${bits[bits.length - 1]}` : bits[0];
  return `${name} è ${list}.`;
}
function perks(m) {
  const v = m.v, out = [];
  const on = (k, sign) => M.power(v[k], sign) > 0;
  if (on('gola', 1)) out.push('Da goloso, il cibo lo mette di buon umore un po\' di più.');
  if (on('gola', -1)) out.push('Da schizzinoso, i suoi cibi preferiti valgono doppio.');
  if (on('coccole', 1)) out.push('Da coccolone, ogni carezza conta un po\' di più.');
  if (on('coccole', -1)) out.push('Da indipendente, si sente solo più tardi.');
  if (on('gioco', 1)) out.push('Da giocherellone, giocare lo stanca meno.');
  if (on('gioco', -1)) out.push('Da tranquillo, quando dorme si riposa meglio.');
  if (on('coraggio', 1)) out.push('Da coraggioso, le passeggiate gli piacciono ancora di più.');
  if (on('coraggio', -1)) out.push('Da timido, una carezza di notte o col temporale lo consola tanto.');
  if (on('curiosita', 1)) out.push('Da curioso, ogni prima volta lo rende felice.');
  if (on('curiosita', -1)) out.push('Da abitudinario, i cibi di sempre gli danno gioia.');
  return out;
}
const SHORT = { coraggio: 'Coraggio', gioco: 'Gioco', gola: 'Gola', coccole: 'Coccole', curiosita: 'Curiosità' };
function changes(dv) {
  const rows = M.IDS.map(k => [k, Math.round(dv[k] || 0)]).filter(([, n]) => n !== 0).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  if (!rows.length) return '<p class="muted" style="margin:0">Nessun cambiamento: è rimasto se stesso.</p>';
  return `<div class="mi-grades">${rows.map(([k, n]) => `<div class="mi-grade"><span>${SHORT[k]}</span><b class="${n > 0 ? 'up' : 'down'}">${n > 0 ? '▲' : '▼'} più ${n > 0 ? AX[k].posAdj : AX[k].negAdj}</b><em>${n > 0 ? '+' : ''}${n}</em></div>`).join('')}</div>`;
}
function diaryHtml(ui) {
  const s = ui.s;
  const m = M.peek(s);
  if (!s.pet || !m) return '';
  const esc = ui.esc;
  const reps = m.reports || [];
  const last = reps[reps.length - 1];
  const bars = M.IDS.map(k => barRow(k, m.v[k], m.mstart ? m.mstart[k] : undefined)).join('');
  const from = m.from ? `<p class="muted">Qualcosa l'ha preso da ${esc(m.from.name)}: ${esc(M.adjOf(topOf(m.from.v), m.from.v[topOf(m.from.v)]))} come lui.</p>` : '';
  const card = last ? `<div class="mi-card">
      <div class="mi-head">${CARD_ICON}<div><b>Pagella del carattere</b><small>${esc(M.monthLabel(last.month))}</small></div></div>
      ${changes(last.dv)}
      <p class="mi-line">“${esc(last.line)}”</p></div>`
    : `<p class="muted">Ogni mese arriva la pagella del carattere: come è cambiato e perché.</p>`;
  const old = reps.length > 1 ? `<details class="mi-old"><summary>Le pagelle di prima (${reps.length - 1})</summary><ul>${reps.slice(0, -1).reverse()
    .map(r => `<li><b>${esc(M.monthLabel(r.month))}</b>: ${esc(r.line)}</li>`).join('')}</ul></details>` : '';
  const pk = perks(m);
  return `<div class="mi-wrap"><h3>Il suo carattere <small>si forma piano, da come lo crescete</small></h3>
    <div class="mi-bars">${bars}</div>
    <p class="mi-sum">${summary(ui)}</p>${from}
    ${card}${old}
    ${pk.length ? `<ul class="mi-perks">${pk.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>`;
}
function topOf(v) {
  let best = M.IDS[0];
  for (const k of M.IDS) if (Math.abs(v[k] || 0) > Math.abs(v[best] || 0)) best = k;
  return best;
}

// ---------- l'indipendente che ogni tanto fa finta di niente ----------
function onPointer(ui, e) {
  st.lastTouch = performance.now();
  const s = ui.s, v = ui.view;
  if (!s || !ui.me || s.phase !== 'pet' || !s.pet || s.pet.asleep || s.pet.away || v.mode !== 'idle' || v.capture) return;
  if (!e.target || !e.target.closest || !e.target.closest('#stage') || e.target.closest('button') || sheetOpen()) return;
  let pt;
  try { pt = ui.svgPoint(e); } catch { return; }
  const b = ui.petBox(ui.now());
  if (!(pt.x > b.x0 && pt.x < b.x1 && pt.y > b.y0 && pt.y < b.y1)) return;
  // la palla portata: un tocco e si gioca
  if (st.offer && v.ball && v.ball.carried) {
    e.stopPropagation(); e.preventDefault();
    endScene(ui);
    ui.setHint('');
    ui.setMode('play');
    say(ui, 'Evviva! Lanciala!', 1800);
    return;
  }
  if (v.busy || s.pet.grudgeUntil > ui.now()) return;
  const m = M.peek(s);
  if (!m || m.v.coccole > -30) return;
  const r = performance.now();
  if (r - st.ignoreAt < 150000 || Math.random() > 0.08 + 0.17 * M.power(m.v.coccole, -1)) return;
  st.ignoreAt = r;
  e.stopPropagation(); e.preventDefault();
  v.look = { x: v.x < 195 ? 390 : 0, y: 260 }; v.lookUntil = r + 1600;
  ui.setAnim('neutral', 1200);
  say(ui, pick(IGNORE), 2400);
  setTimeout(() => { if (ui.s && ui.s.pet && !ui.s.pet.asleep) ui.setAnim('happy', 900); }, 1700);
}

export default {
  id: 'mind',
  games: [],
  install(ui) {
    const style = document.createElement('style');
    style.id = 'mind-style';
    style.textContent = CSS;
    document.head.appendChild(style);
    // in cattura sul documento: arriva prima del tocco normale della stanza
    document.addEventListener('pointerdown', (e) => { try { onPointer(ui, e); } catch (err) { console.error(err); } }, true);
    const r = performance.now();
    st.nextVoice = r + 20000 + Math.random() * 20000;
    st.nextScene = r + 30000 + Math.random() * 30000;
  },
  onEvent(ev, ui, mine) {
    if (ev.type !== 'mind.seen' || mine || !ev.result || !ev.result.ok || !ui.s || !ui.s.pet) return;
    st.celebrated[ev.result.key] = true;
    ui.toastBy(ev.by, `ha scoperto che ${ui.s.pet.name} è diventato proprio ${ev.result.adj}`);
    if (!ui.s.pet.asleep && !ui.s.pet.away) { ui.setAnim('happy', 1400); ui.hearts(2, '#ffc23d'); }
  },
  frame(ui) {
    const s = ui.s;
    if (!s || !ui.me) return;
    const r = performance.now();
    watchCounts(ui);
    if (st.scene) {
      const v = ui.view;
      // interrotto (un gioco, un foglio, la nanna): si smette subito
      if (v.mode !== 'idle' || v.capture || !s.pet || s.pet.asleep || s.pet.away || sheetOpen()) endScene(ui);
      return;
    }
    if (!canAct(ui)) return;
    const m = M.peek(s);
    if (!m) return;
    // un tratto appena diventato forte: festa (una volta, su un telefono)
    const pend = M.pendingStrong(s).filter(k => !st.celebrated[k]);
    if (pend.length && !talking(ui)) { celebrate(ui, pend[0]); st.nextVoice = r + 15000; return; }
    // la pagella nuova: un avviso gentile, una volta per telefono
    const last = (m.reports || [])[m.reports.length - 1];
    if (last) {
      const key = `nido.mind.rep.${ui.me.pid}`;
      if (st.repSeen === null) st.repSeen = ui.store.get(key) || '';
      if (st.repSeen !== `${m.born}:${last.month}`) {
        st.repSeen = `${m.born}:${last.month}`;
        ui.store.set(key, st.repSeen);
        ui.toast(`È arrivata la pagella del carattere di ${ui.esc(s.pet.name)}: nel Diario, scheda Lui`, '#ffc23d');
        return;
      }
    }
    if (r > st.nextScene) {
      st.nextScene = r + 45000 + Math.random() * 50000;
      const wk = weatherKind(ui);
      if (wk === 'storm') st.nextScene = r + 25000 + Math.random() * 20000;
      const k = chooseScene(ui);
      if (k && Math.random() < 0.8 && goScene(ui, k)) { st.nextVoice = Math.max(st.nextVoice, r + 12000); return; }
    }
    if (r > st.nextVoice && !talking(ui)) {
      st.nextVoice = r + 30000 + Math.random() * 40000;
      const line = voiceLine(ui);
      if (line) say(ui, line, 2800);
    }
  },
  diary(ui) { return diaryHtml(ui); },
};

// Per le prove: quante frasi ha la sua voce.
export const VOICE_COUNT = [VOICE, TIME, WEATHER, WHO, MOOD].reduce((n, o) => n + Object.values(o).reduce((a, l) => a + l.length, 0), 0)
  + Object.values(REACT).reduce((n, o) => n + Object.values(o).reduce((a, l) => a + l.length, 0), 0) + IGNORE.length;
