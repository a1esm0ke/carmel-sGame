// Modulo "duo" ("Voi due"): regole pure (server e telefoni).
// 1) La domanda del giorno: uguale sui due telefoni, mai ripetuta finché la lista non finisce.
//    La risposta dell'altro resta nascosta (nell'interfaccia) finché non avete risposto entrambi.
// 2) Il regalo a sorpresa: lo tiene il cucciolo finché l'altra persona non apre l'app e lo scarta.
// 3) La serie di giorni insieme: conta i giorni in cui vi siete presi cura di lui entrambi.
import * as S from '../sim.js';
import * as R from '../rarity.js';

export const MAX_ANSWER = 200, MAX_MESSAGE = 120, MAX_PAST = 200, MAX_SHELF = 60, MAX_PENDING = 3;

// ---------- la domanda del giorno ----------
// Domande leggere e affettuose: ricordi, gusti, sogni, "chi dei due". Mai invadenti.
// Le parole restano neutre: nessun aggettivo che cambi con chi risponde.
export const QUESTIONS = [
  // ricordi
  'Qual è il primo ricordo che hai di noi due?',
  'Quale canzone ti fa pensare subito a noi?',
  'Qual è la cosa più buffa che ci è successa insieme?',
  'Quale viaggio insieme rifaresti domani mattina?',
  'Quale piatto ti ricorda una serata speciale con me?',
  'Qual è la prima cosa che hai notato di me?',
  'In quale momento hai pensato: "questa persona è speciale"?',
  'Qual è la foto di noi due che preferisci?',
  'Qual è il regalo più bello che ti ho fatto?',
  'Qual è la giornata più bella che abbiamo passato insieme?',
  'Racconta una volta in cui abbiamo riso fino alle lacrime.',
  'Qual è il posto dove ti senti più a casa con me?',
  'Che cosa ricordi del nostro primo incontro?',
  'Qual è una piccola abitudine nostra che ami?',
  'Quale film visto insieme non dimenticherai mai?',
  'Qual è stata la nostra avventura più improvvisata?',
  'Che tempo faceva, secondo te, il giorno in cui ci siamo conosciuti?',
  'Qual è un mio messaggio che ti ha fatto sorridere tanto?',
  'Quale serata tranquilla insieme ricordi con più affetto?',
  'Qual è il ricordo più bello di questa settimana?',
  'Che cosa abbiamo festeggiato nel modo più divertente?',
  'Qual è la prima canzone che abbiamo ascoltato insieme, se te la ricordi?',
  // chi dei due
  'Chi dei due canta più spesso sotto la doccia?',
  'Chi dei due si addormenta prima durante un film?',
  'Chi dei due ruba più coperte di notte?',
  'Chi dei due si perde più facilmente in una città nuova?',
  'Chi dei due mangerebbe dolci a colazione, pranzo e cena?',
  'Chi dei due ride per primo quando si discute?',
  'Chi dei due fa le foto migliori?',
  'Chi dei due ci mette di più a prepararsi?',
  'Chi dei due ha la risata più contagiosa?',
  'Chi dei due dice "ancora cinque minuti" al mattino?',
  'Chi dei due sceglie il film, di solito?',
  'Chi dei due cucina meglio?',
  'Chi dei due fa più spesso i complimenti?',
  'Chi dei due si commuove più facilmente?',
  'Chi dei due ha più pazienza?',
  'Chi dei due farebbe amicizia con chiunque?',
  'Chi dei due ricorda meglio le date importanti?',
  'Chi dei due balla quando nessuno guarda?',
  'Chi dei due resisterebbe più a lungo su un\'isola deserta?',
  'Chi dei due ha più manie buffe?',
  'Chi dei due fa più coccole al nostro cucciolo?',
  'Chi dei due finisce sempre l\'ultimo biscotto?',
  'Chi dei due diventa brontolone quando ha fame?',
  'Chi dei due canticchia senza accorgersene?',
  'Chi dei due organizzerebbe la festa a sorpresa migliore?',
  'Chi dei due fa più il tifo per l\'altra persona?',
  'Chi dei due parla nel sonno?',
  'Chi dei due perde più spesso le chiavi?',
  'Chi dei due vincerebbe un quiz sulla nostra storia?',
  'Chi dei due ha avuto l\'idea più pazza di sempre?',
  'Chi dei due chiede scusa per primo?',
  'Chi dei due guida meglio, o almeno lo pensa?',
  // gusti
  'Mare o montagna, per una vacanza insieme?',
  'Colazione dolce o salata?',
  'Qual è il tuo spuntino di mezzanotte preferito?',
  'Pizza: qual è il gusto perfetto?',
  'Qual è la tua stagione preferita, e perché?',
  'Alba o tramonto?',
  'Che profumo ti mette subito di buonumore?',
  'Come passeresti una domenica piovosa perfetta?',
  'Gatti, cani o cuccioli come il nostro?',
  'Quale gusto di gelato sceglieresti per tutta la vita?',
  'Qual è un libro o una storia che ti è rimasta nel cuore?',
  'Che canzone metti quando hai voglia di ballare?',
  'Che colore ti rappresenta oggi?',
  'Qual è la tua parola italiana preferita?',
  'Quale cartone animato della tua infanzia ami ancora?',
  'Se dovessi mangiare un solo piatto per un mese, quale sceglieresti?',
  'Caffè, tè o cioccolata calda?',
  'Qual è il tuo angolo preferito della casa?',
  'Qual è un piccolo lusso che ti concedi volentieri?',
  'Che suono ti rilassa di più?',
  'Qual è il gioco da tavolo o di carte che preferisci?',
  'Fiori recisi o piante in vaso?',
  'Qual è la festa dell\'anno che aspetti di più?',
  'Città grande o paesino tranquillo?',
  'Qual è l\'emoji che descrive meglio noi due?',
  'Qual è il dolce che prepareresti a occhi chiusi?',
  'Qual è la tua ora preferita della giornata?',
  'Pigiama o tuta, per la serata perfetta sul divano?',
  'Qual è la tua frutta preferita?',
  'Qual è il film che riguarderesti mille volte?',
  'Qual è il tuo modo preferito di festeggiare una bella notizia?',
  // sogni e "se…"
  'Se potessimo vivere ovunque per un anno, dove andremmo?',
  'Se domani avessimo un giorno intero libero, cosa faremmo?',
  'Qual è un posto del mondo che vuoi vedere con me?',
  'Se il nostro cucciolo potesse parlare davvero, cosa direbbe di noi?',
  'Se aprissimo un negozio insieme, cosa venderemmo?',
  'Che superpotere vorresti avere, solo per un giorno?',
  'Se potessimo cenare con una persona famosa, chi inviteresti?',
  'Come immagini una nostra giornata perfetta tra dieci anni?',
  'Se scrivessimo un libro su di noi, che titolo avrebbe?',
  'Se fossimo due animali, quali saremmo?',
  'Qual è una cosa nuova che vorresti imparare insieme a me?',
  'Se vincessimo un viaggio a sorpresa, che meta speri?',
  'Se la nostra storia fosse un film, che genere sarebbe?',
  'Che nome daresti alla nostra casa dei sogni?',
  'Se potessi rivivere un giorno con me, quale sceglieresti?',
  'Qual è un piccolo sogno che ti va di raccontarmi?',
  'Se avessimo una barca, come la chiameremmo?',
  'Quale tradizione vorresti che diventasse "nostra"?',
  'Che cosa cucineremmo per una cena con tutti gli amici?',
  'Se potessimo teletrasportarci adesso, dove saremmo tra un minuto?',
  'Che cosa metteresti in una capsula del tempo di noi due?',
  'Se fossimo una band, come ci chiameremmo?',
  'Che lavoro faresti se i soldi non contassero?',
  'Che avventura vorresti vivere insieme prima o poi?',
  'Se potessimo avere un altro animale vero, quale sceglieresti?',
  'Se il nostro nido avesse un giardino magico, cosa ci cresceresti?',
  // tra noi
  'Qual è una cosa che faccio che ti fa sempre sorridere?',
  'Che cosa ti piace di più delle nostre serate?',
  'Qual è il soprannome più buffo che mi daresti?',
  'In tre parole: come descriveresti noi due?',
  'Qual è il complimento più bello che hai ricevuto?',
  'Che cosa ti ha reso felice oggi, anche una cosa piccola?',
  'Qual è una cosa per cui oggi vuoi dire grazie?',
  'Qual è il gesto che ti fa sentire più al sicuro?',
  'Qual è il modo migliore per tirarti su di morale?',
  'Che cosa vorresti fare insieme questo fine settimana?',
  'Quale canzone mi dedicheresti oggi?',
  'Quale mia mania trovi più tenera?',
  'Qual è una cosa che hai imparato da me?',
  'Se dovessi descrivermi con un cibo, quale sarebbe?',
  'Se dovessi descrivermi con un colore, quale sarebbe?',
  'Che cosa ti manca di più quando non ci vediamo per un po\'?',
  'Qual è la cosa più dolce che ho fatto senza accorgermene?',
  'Cosa ti piacerebbe leggere in una lettera da parte mia?',
  'Qual è il nostro "posto segreto"?',
  'Che cosa ti fa ridere sempre, anche nelle giornate storte?',
  'Qual è la cosa più coraggiosa che hai fatto?',
  'Quale piccola cosa di oggi vorresti raccontarmi?',
  'Che colonna sonora metteresti alla nostra mattina tipo?',
  'Qual è una parola o una frase che usiamo solo noi due?',
  'Qual è la cosa che ti fa venire voglia di abbracciarmi?',
  // oggi, e il cucciolo
  'Cosa hai mangiato di buono oggi?',
  'Qual è la cosa più strana che hai visto oggi?',
  'Se oggi fosse un meteo, che tempo farebbe?',
  'Che voto daresti a oggi, da 1 a 10?',
  'Qual è la prima cosa che hai pensato stamattina?',
  'Che cosa ti ha fatto ridere ultimamente?',
  'Qual è il programma ideale per stasera?',
  'Quale canzone ti è rimasta in testa oggi?',
  'Cosa farebbe il nostro cucciolo se comandasse lui in casa per un giorno?',
  'Che nome daresti a un fratellino del nostro cucciolo?',
  'Quale cibo ruberebbe dal frigo il nostro cucciolo?',
  'Dove porteresti il nostro cucciolo in gita?',
  'Che lavoro farebbe il nostro cucciolo da grande?',
  'Che vestito sceglieresti per il nostro cucciolo a una festa?',
  'Qual è il verso più buffo che fa il nostro cucciolo?',
];

// Un numero da una stringa (FNV-1a): sempre lo stesso sui due telefoni e sul server.
export function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}

const pids = (s) => Object.keys(s.players || {});
const otherOf = (s, pid) => pids(s).find(id => id !== pid) || null;
export const today = (s, t) => S.dateKey(t, s.tz);

// Lo stato del modulo, creato pigramente. Il "sale" non dipende da S.rnd: è uguale ovunque.
export function duoState(s) {
  if (!s.duo) {
    const ids = pids(s).sort().join(':');
    const born = Math.min(...Object.values(s.players || {}).map(p => p.joinedAt || 0), Infinity);
    s.duo = {
      salt: hashStr(`${ids}|${Number.isFinite(born) ? born : 0}|nido`),
      q: null, used: [], cycle: 0, past: [],
      gifts: [], seq: 0,
      streak: { cur: 0, best: 0, last: null, seen: null, miles: {}, party: null },
    };
  }
  return s.duo;
}

// La domanda di quel giorno (non cambia nulla). Se è già stata "aperta" oggi, è quella salvata.
export function questionFor(s, day) {
  const st = duoState(s);
  if (st.q && st.q.day === day) return { idx: st.q.idx, text: QUESTIONS[st.q.idx] || st.q.text, day };
  const used = new Set(st.used);
  let pool = QUESTIONS.map((_, i) => i).filter(i => !used.has(i));
  if (!pool.length) { // lista finita: si ricomincia, ma non con l'ultima uscita
    const last = st.used[st.used.length - 1];
    pool = QUESTIONS.map((_, i) => i).filter(i => i !== last);
  }
  const idx = pool[hashStr(`${day}|${st.salt}|${st.cycle}`) % pool.length];
  return { idx, text: QUESTIONS[idx], day };
}
export const currentQuestion = (s, t) => questionFor(s, today(s, t));

// La domanda del giorno prima passa nei ricordi (con le risposte che ci sono).
export function rollover(s, t) {
  const st = duoState(s), d = today(s, t);
  if (st.q && st.q.day !== d) {
    if (Object.keys(st.q.ans || {}).length) {
      st.past.push({ day: st.q.day, idx: st.q.idx, text: st.q.text, ans: st.q.ans, same: !!st.q.same, comment: st.q.comment || null, doneAt: st.q.doneAt || null });
      if (st.past.length > MAX_PAST) st.past.splice(0, st.past.length - MAX_PAST);
    }
    st.q = null;
  }
}

// Cosa può vedere pid della domanda di oggi: la sua risposta sempre, quella dell'altro solo quando ci sono entrambe.
export function visibleAnswers(s, pid, t) {
  const st = duoState(s);
  const q = st.q && (t === undefined || st.q.day === today(s, t)) ? st.q : null;
  const other = otherOf(s, pid);
  const ans = (q && q.ans) || {};
  const both = !!(q && other && ans[pid] && ans[other]);
  return {
    mine: ans[pid] ? ans[pid].text : null,
    theirs: both ? ans[other].text : null,
    theirsAnswered: !!(other && ans[other]),
    both,
    same: both ? !!q.same : false,
    comment: both ? q.comment || null : null,
  };
}

// ---------- somiglianza delle risposte ----------
const STOP = new Set(('sono siamo siete anche come quando perche della delle dello degli dalla dalle nella nelle nello negli '
  + 'sulla sulle questo questa questi queste quello quella quelli quelle molto tanto tanta tanti tante tutto tutta tutti tutte '
  + 'sempre proprio dove cosa cose fare fatto fatta essere avere ancora dopo prima allora quindi oppure pero niente nulla '
  + 'qualcosa forse credo penso pensavo secondo direi miei tuoi suoi nostro nostra nostri nostre vostro vostra loro '
  + 'sicuramente davvero certo certamente quanto tipo cioe ogni volta volte stato stata stati state fosse sarebbe sarei '
  + 'abbiamo avevamo eravamo hanno aveva avevo erano pure mentre senza sopra sotto insieme ovviamente boh bella bello '
  + 'tantissimo tantissime moltissimo poco pochi mai qualche quale quali chiaramente comunque perchè').split(' '));

export function normText(x) {
  return String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}
// Le parole che contano: almeno 4 lettere, niente parole vuote, una radice semplice (pizza = pizze).
export function keyWords(x) {
  const out = new Set();
  for (const w of normText(x).split(' ')) {
    if (w.length < 4 || STOP.has(w) || /^(ah|ha|eh|he|uh|ih|oh)+h?$/.test(w) || /^\d+$/.test(w)) continue;
    out.add(w.length >= 5 ? w.slice(0, -1) : w);
  }
  return out;
}
function editDistance(a, b) {
  if (a === b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
// "Chi dei due…": io/tu/nomi diventano la persona indicata, così "io" e "tu" detti da due persone diverse coincidono.
export function personOf(s, text, by) {
  const n = normText(text).replace(/^(sicuramente|ovviamente|direi|forse|sempre) /, '').replace(/ (ovviamente|sicuramente|di sicuro|direi)$/, '');
  if (['io', 'me', 'io io', 'sono io', 'io ovvio'].includes(n)) return by;
  if (['tu', 'te', 'tu tu', 'sei tu', 'tu ovvio'].includes(n)) return otherOf(s, by);
  if (['noi', 'entrambi', 'entrambe', 'tutti e due', 'tutte e due', 'pari', 'uguale', 'noi due'].includes(n)) return 'both';
  for (const id of pids(s)) {
    const nm = normText(s.players[id].name);
    if (nm && (n === nm || n === nm.split(' ')[0])) return id;
  }
  return null;
}
// Le due risposte "sono uguali"? byA/byB servono solo per io/tu.
export function similarAnswers(a, b, s, byA, byB) {
  const na = normText(a), nb = normText(b);
  if (!na || !nb) return false;
  if (s && byA && byB) {
    const pa = personOf(s, a, byA), pb = personOf(s, b, byB);
    if (pa && pb) return pa === pb;
  }
  const ca = na.replace(/ /g, ''), cb = nb.replace(/ /g, '');
  if (ca === cb) return true;
  const L = Math.max(ca.length, cb.length);
  if (L >= 4 && 1 - editDistance(ca, cb) / L >= 0.8) return true;
  const ka = keyWords(a), kb = keyWords(b);
  for (const w of ka) if (kb.has(w)) return true;
  return false;
}

export const SAME_COMMENT = 'Avete risposto uguale! Siete proprio una squadra';
export const COMMENTS = [
  'Due risposte diverse, e mi piacciono entrambe!',
  'Che bello leggervi: due teste, un solo nido.',
  'Risposte diverse, cuore uguale.',
  'Me le rileggo stasera prima di dormire.',
  'Adesso so qualcosa di nuovo su di voi!',
  'Mmm, interessante… ci devo pensare su.',
  'Le metto nel cassetto dei ricordi.',
  'Che storie! Domani ne voglio un\'altra.',
  'Ah sì? Questa non la sapevo!',
  'Mi fate sempre sorridere, voi due.',
];
export function commentFor(same, day, idx) {
  return same ? SAME_COMMENT : COMMENTS[hashStr(`${day}#${idx}`) % COMMENTS.length];
}

export function cleanText(x, max) {
  return String(x == null ? '' : x).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

function answer(s, t, args, by) {
  if (!s.players || !s.players[by]) return S.res(false, 'Non fai parte di questo nido.', 'neutral');
  const other = otherOf(s, by);
  if (!other) return S.res(false, 'Serve anche l\'altra persona nel nido.', 'neutral');
  const text = cleanText(args && args.text, MAX_ANSWER);
  if (!text) return S.res(false, 'Scrivi qualcosa, anche una parola sola.', 'neutral');
  rollover(s, t);
  const st = duoState(s), d = today(s, t);
  if (!st.q) {
    const q = questionFor(s, d);
    st.q = { day: d, idx: q.idx, text: q.text, ans: {}, same: false, comment: null, doneAt: null };
    st.used.push(q.idx);
    if (st.used.length >= QUESTIONS.length) { st.used = [q.idx]; st.cycle++; }
  }
  const q = st.q;
  if (q.doneAt) return S.res(false, 'Avete già risposto entrambi: leggete cosa ne pensa!', 'neutral');
  const changed = !!q.ans[by];
  q.ans[by] = { text, at: t };
  countStreak(s, t);
  const p = s.phase === 'pet' && s.pet ? s.pet : null;
  if (!q.ans[other]) {
    if (!changed) S.log(s, t, `${S.whoName(s, by) || 'Qualcuno'} ha risposto alla domanda del giorno.`, 'duo', by);
    return S.res(true, changed ? 'Risposta cambiata. Aspettiamo l\'altra!' : `Che bella! Adesso aspettiamo ${S.whoName(s, other) || 'l\'altra risposta'}.`, 'happy', { both: false, changed });
  }
  // ci sono entrambe: il cucciolo le legge
  const same = similarAnswers(q.ans[by].text, q.ans[other].text, s, by, other);
  q.same = same;
  q.comment = commentFor(same, q.day, q.idx);
  q.doneAt = t;
  st.answered = (st.answered || 0) + 1;
  if (same) st.sameCount = (st.sameCount || 0) + 1;
  const coins = S.earn(s, same ? 5 : 3);
  if (p) p.mood = S.clamp(p.mood + (same ? 12 : 8));
  S.firstTime(s, 'duo.domanda', t, 'La prima domanda del giorno');
  if (same) S.firstTime(s, 'duo.uguale', t, 'La prima risposta uguale');
  const name = p ? p.name : 'Il cucciolo';
  S.log(s, t, same ? `${name} ha letto le vostre risposte: avete risposto uguale!` : `${name} ha letto le vostre risposte alla domanda del giorno.`, 'duo', by);
  return S.res(true, q.comment, same ? 'love' : 'happy', { both: true, same, coins });
}

// ---------- il regalo a sorpresa ----------
export const GIFTS = [
  { id: 'fiore', label: 'Fiore', un: 'un fiore', cost: 3, rarity: R.COMMON },
  { id: 'letterina', label: 'Letterina', un: 'una letterina', cost: 4, rarity: R.COMMON },
  { id: 'cioccolatino', label: 'Cioccolatino', un: 'un cioccolatino', cost: 5, rarity: R.COMMON },
  { id: 'cuore', label: 'Cuore di carta', un: 'un cuore di carta', cost: 6, rarity: R.UNCOMMON },
  { id: 'te', label: 'Tazza di tè', un: 'una tazza di tè', cost: 7, rarity: R.UNCOMMON },
  { id: 'palloncino', label: 'Palloncino', un: 'un palloncino', cost: 8, rarity: R.UNCOMMON },
  { id: 'conchiglia', label: 'Conchiglia', un: 'una conchiglia', cost: 9, rarity: R.RARE },
  { id: 'stellina', label: 'Stellina cadente', un: 'una stellina cadente', cost: 15, rarity: R.VERY_RARE },
];
export const GIFT = Object.fromEntries(GIFTS.map(g => [g.id, g]));

export const pendingFor = (s, pid) => (s.duo ? s.duo.gifts.filter(g => !g.opened && g.to === pid) : []);
export const pendingFrom = (s, pid) => (s.duo ? s.duo.gifts.filter(g => !g.opened && g.from === pid) : []);
export const shelfOf = (s) => (s.duo ? s.duo.gifts.filter(g => g.opened).sort((a, b) => b.openedAt - a.openedAt) : []);

function gift(s, t, args, by) {
  if (!s.players || !s.players[by]) return S.res(false, 'Non fai parte di questo nido.', 'neutral');
  const g = args && Object.prototype.hasOwnProperty.call(GIFT, args.kind) ? GIFT[args.kind] : null; // non "constructor"…
  if (!g) return S.res(false, 'Questo regalo non c\'è.', 'neutral');
  const to = otherOf(s, by);
  if (!to) return S.res(false, 'Serve anche l\'altra persona nel nido.', 'neutral');
  if (s.phase !== 'pet' || !s.pet) return S.res(false, 'Il cucciolo non c\'è ancora: chi lo porta?', 'neutral');
  if (pendingFrom(s, by).length >= MAX_PENDING) return S.res(false, `Ne ho già ${MAX_PENDING} da consegnare!`, 'neutral');
  if (s.coins < g.cost) return S.res(false, 'Non bastano le zampette.', 'sad');
  const st = duoState(s);
  s.coins -= g.cost;
  const item = { id: ++st.seq, kind: g.id, from: by, to, msg: cleanText(args.message, MAX_MESSAGE), at: t, opened: false, openedAt: null };
  st.gifts.push(item);
  S.log(s, t, `${S.whoName(s, by) || 'Qualcuno'} ha affidato a ${s.pet.name} un regalo a sorpresa per ${S.whoName(s, to) || 'l\'altra persona'}.`, 'duo', by);
  return S.res(true, `Lo tengo io, acqua in bocca! Glielo do appena arriva.`, 'happy', { id: item.id, kind: g.id, cost: g.cost });
}

function open(s, t, args, by) {
  const st = duoState(s);
  const id = Math.floor(+(args && args.id));
  const g = st.gifts.find(x => x.id === id);
  if (!g) return S.res(false, 'Questo regalo non c\'è.', 'neutral');
  if (g.to !== by) return S.res(false, 'Questo regalo non è per te!', 'neutral');
  if (g.opened) return S.res(false, 'Già scartato.', 'neutral');
  g.opened = true; g.openedAt = t;
  if (s.phase === 'pet' && s.pet) s.pet.mood = S.clamp(s.pet.mood + 6);
  const d = GIFT[g.kind] || GIFTS[0];
  S.firstTime(s, 'duo.regalo', t, `Il primo regalo a sorpresa: ${d.un}`);
  S.log(s, t, `${S.whoName(s, by) || 'Qualcuno'} ha scartato il regalo di ${S.whoName(s, g.from) || 'qualcuno'}: ${d.un}.`, 'duo', by);
  // lo scaffale tiene gli ultimi MAX_SHELF regali scartati
  const opened = st.gifts.filter(x => x.opened).sort((a, b) => a.openedAt - b.openedAt);
  if (opened.length > MAX_SHELF) {
    const drop = new Set(opened.slice(0, opened.length - MAX_SHELF).map(x => x.id));
    st.gifts = st.gifts.filter(x => !drop.has(x.id));
  }
  return S.res(true, `È da parte di ${S.whoName(s, g.from) || 'qualcuno'}!`, 'love', { id: g.id, kind: g.kind, from: g.from });
}

// ---------- la serie di giorni insieme ----------
export const MILESTONES = [3, 7, 14, 30, 50, 100, 200, 365];
export const MILE_COINS = { 3: 5, 7: 10, 14: 15, 30: 25, 50: 30, 100: 50, 200: 80, 365: 120 };

// Il giorno conta quando entrambi si sono presi cura di lui quel giorno (s.careDay, messo dalla simulazione).
// Idempotente: lo stesso giorno non conta due volte, ogni traguardo si festeggia una volta sola.
export function countStreak(s, t) {
  const ids = pids(s);
  if (ids.length < 2) return false;
  const cd = s.careDay || {};
  const d = cd[ids[0]];
  if (!d || ids.some(id => cd[id] !== d)) return false;
  const st = duoState(s).streak;
  if (st.last && d <= st.last) return false;
  st.cur = (st.cur || 0) + 1;
  st.last = d;
  if (st.cur > st.best) st.best = st.cur;
  for (const m of MILESTONES) {
    if (st.cur < m || st.miles[m]) continue;
    st.miles[m] = { at: t, day: d };
    const coins = S.earn(s, MILE_COINS[m]);
    st.party = { m, at: t, coins };
    if (s.phase === 'pet' && s.pet) s.pet.mood = S.clamp(s.pet.mood + 10);
    S.firstTime(s, `duo.serie.${m}`, t, `${m} giorni di fila insieme`);
    S.log(s, t, `${m} giorni di fila insieme! ${s.pet ? s.pet.name : 'Il cucciolo'} festeggia con ${coins} zampette.`, 'duo');
  }
  return true;
}
// Ogni minuto a casa: conta il giorno e, al cambio di data, ricomincia la serie se ieri non è contato.
// I giorni in cui lui non c'era (dalla nonna, uovo) non contano né in bene né in male.
export function streakTick(s, t) {
  if (pids(s).length < 2) return;
  const st = duoState(s).streak, d = today(s, t);
  countStreak(s, t);
  if (st.seen && st.seen !== d && st.last !== st.seen && st.cur) {
    st.lost = { at: t, n: st.cur };
    st.cur = 0;
  }
  st.seen = d;
}
// Per l'interfaccia: la serie e chi si è già preso cura di lui oggi.
export function streakOf(s, t) {
  const st = (s.duo && s.duo.streak) || { cur: 0, best: 0, last: null, miles: {} };
  const d = today(s, t), cd = s.careDay || {};
  const cared = Object.fromEntries(pids(s).map(id => [id, cd[id] === d]));
  const next = MILESTONES.find(m => m > (st.cur || 0)) || null;
  return { cur: st.cur || 0, best: st.best || 0, counted: st.last === d, cared, next, miles: st.miles || {} };
}

// ---------- ganci ----------
function tick(s, t) {
  if (!s.players || pids(s).length < 2) return;
  rollover(s, t);
  streakTick(s, t);
}

function notify(s, ev, others) {
  const r = ev.result || {};
  if (!r.ok) return [];
  const who = S.whoName(s, ev.by) || 'Qualcuno';
  const pet = (s.pet && s.pet.name) || 'Il cucciolo';
  if (ev.type === 'duo.answer' && !r.changed) {
    return others.map(pid => r.both
      ? { pid, title: 'Domanda del giorno', body: `Ci sono entrambe le risposte: ${pet} le ha lette, venite a vedere!`, tag: 'duo' }
      : { pid, title: 'Domanda del giorno', body: `${who} ha risposto alla domanda del giorno: tocca a te!`, tag: 'duo' });
  }
  if (ev.type === 'duo.gift') {
    return others.map(pid => ({ pid, title: `${pet} ha una sorpresa`, body: `${pet} tiene un pacchetto per te. Apri Nido per scartarlo!`, tag: 'duo-gift' }));
  }
  if (ev.type === 'duo.open') {
    const d = GIFT[r.kind];
    return others.filter(pid => pid === r.from).map(pid => ({ pid, title: 'Regalo scartato', body: `${who} ha aperto il tuo regalo${d ? `: ${d.un}` : ''}.`, tag: 'duo-gift' }));
  }
  return [];
}

function onVisit(s, t, by) {
  if (!s.duo || !s.players || !s.players[by]) return null;
  const other = otherOf(s, by);
  const v = visibleAnswers(s, by, t);
  if (other && v.theirsAnswered && !v.mine) return `${S.whoName(s, other)} ha risposto alla domanda del giorno: tocca a te!`;
  return null;
}

export default {
  id: 'duo',
  actions: { answer, gift, open },
  quiet: [],
  tick,
  notify,
  onVisit,
};
