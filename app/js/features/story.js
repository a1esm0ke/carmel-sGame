// Modulo "story": la storia a capitoli (tappa 24). Regole pure (server e telefoni): niente Date.now, niente Math.random.
// Contratto: js/features/story.md. L'interfaccia (mappa, scene, lettura, feste) è in js/ui/story.js.
//
// Il cucciolo trova una mappa strappata del "Paese di Nido". Ogni settimana si apre un capitolo: una piccola storia
// (pagine da leggere) e 3 passi da fare giocando normalmente. Finito il capitolo: zampette, un pezzo di mappa e una carta
// esclusiva (set 'storia' in js/features/collection.js) a tutti e due. Niente punizioni: un capitolo aspetta quanto serve.
//
// STATO (pigro: nasce appena c'è un cucciolo nato; robusto ai salvataggi vecchi o rovinati):
//   s.story = {
//     v: 1,
//     startedAt,                // quando è cominciata (il primo momento con un cucciolo nato)
//     day,                      // il giorno d'inizio, 'AAAA-MM-GG' nel fuso della coppia (S.dateKey): da qui contano le settimane
//     chapter: n,               // l'ultimo capitolo sbloccato (1..8)
//     done:  { [n]: { at, claimedAt?, claimedBy? } },     // capitoli finiti (e premio ritirato)
//     steps: { [n]: { [stepId]: { by, at, with? } } },    // with: altri giocatori che hanno fatto (o rifatto) quel passo
//     seen:  { [pid]: n },      // l'ultimo capitolo letto da quel giocatore (story.read)
//     party: { [pid]: n },      // l'ultimo premio ritirato di cui quel giocatore ha già visto la festa
//   }
//
// SBLOCCO: il capitolo n si apre quando sono passate (n−1) settimane di calendario dal giorno d'inizio (7·(n−1) giorni,
// a mezzanotte della coppia) E il capitolo n−1 è finito. Se saltate una settimana, il capitolo vi aspetta; quando lo finite,
// il prossimo si apre subito se la sua settimana è già arrivata.
//
// PASSI: 3 per capitolo, riconosciuti dopo le azioni vere del gioco (S.actionHooks, solo sul server). Ogni azione completa al
// massimo UN passo nuovo; se rifate un passo già fatto da un altro, contate anche voi (with). Un capitolo è finito quando
// i 3 passi sono fatti e TUTTI i giocatori del nido hanno contribuito ad almeno uno (se nel nido c'è uno solo, basta lui).
// I passi "insieme" (together: true) danno il passo a tutti e due quando il gioco sa già che l'avete fatto in due
// (cucinare a quattro mani, annaffiare lo stesso giorno, l'altalena spinta in due, la domanda del giorno con due risposte).
//
// AZIONI (prefisso story.; niente esperienza, noXp):
//   story.read  { n }  → segna letto il capitolo n (e vista la sua festa, se il premio è già stato ritirato). quiet.
//   story.claim { n }  → ritira il premio del capitolo finito, una volta sola: zampette (COINS) + la carta storia:<n>
//                        a tutti i giocatori + S.firstTime(s, 'story.<n>'). Ritorna { n, coins, card, rarity, pids, finale }.
//                        L'altro telefono riceve l'evento 'story.claim' (e una push se è chiuso); a chi apre dopo,
//                        unseenFor(s, pid) dà { kind: 'festa' }.
//
// LIVELLI (tappa 27, js/features/levels.js): la storia si apre al livello 4 del nido e comincia quel giorno (prima non
// nasce s.story e i passi non contano). Un passo che chiede una funzione ancora chiusa per il nido (feature) accetta la sua
// alternativa (alt: label, hint, match) finché resta chiusa: con un gioco normale non serve quasi mai (il capitolo n si apre
// dopo 7·(n−1) giorni), ma così nessun capitolo resta bloccato da uno sblocco. Le alternative usano solo funzioni di base.
import * as S from '../sim.js';
import * as CL from './collection.js';
import * as LV from './levels.js';

const { DAY, HOUR, MIN } = S;
export const WEEK_DAYS = 7;
// Zampette per capitolo (BALANCE.md, "Storia"): in tutto 245 in 8 settimane, circa 4 al giorno.
export const COINS = [20, 20, 25, 25, 30, 30, 35, 60];

// ---------- i passi ----------
// match(c) con c = { s, t, type, r, by, others, solo } → false, true, oppure { with: [pid] } (il passo fatto insieme).
// solo = nel nido c'è un giocatore solo (i passi che chiedono l'altro telefono hanno un'alternativa: soloLabel/soloHint).
const walkTo = (dest) => (c) => c.type === 'walk.start' && c.r.dest === dest;
const cooked = (c) => c.type === 'cook.make' || c.type === 'cook.bake';
const together = (c, yes) => ({ with: yes ? c.others : [] });
// Le alternative di base (per i passi di una funzione ancora chiusa: vedi LIVELLI in cima).
const cuddle = (c) => c.type === 'pet' && c.r.anim === 'love';
const fed = (c) => c.type === 'feed';
const ball = (c) => c.type === 'play' || c.type === 'toss';
const bathed = (c) => c.type === 'bath';
const asleep = (c) => c.type === 'lights' && !!c.s.pet && !!c.s.pet.asleep && c.s.pet.sleptAt === c.t;
const noted = (c) => c.type === 'note';

// ---------- i capitoli ----------
// Nei testi: {pet} = il nome del cucciolo, {a} e {b} = i nomi dei due giocatori, {noi} = "A e B" (o solo A se è da solo).
// cardId = la carta esclusiva del capitolo (catalogo in js/features/collection.js, STORY_CARDS).
export const CHAPTERS = [
  {
    id: 'mappa', n: 1, title: 'La mappa strappata', place: 'La stanza, sotto il cuscino',
    pages: [
      'Una mattina {pet} infila il muso sotto il cuscino e tira fuori qualcosa: un foglio vecchio, piegato in quattro, che sa di polvere e di biscotto.',
      'È una mappa. In alto, con una scrittura tutta tonda, c\'è scritto: «Il Paese di Nido». Ma è strappata, e ne resta solo un angolo.',
      'Sull\'angolo c\'è disegnata una stanza, con una lampada, un tappeto e un letto viola. {pet} spalanca gli occhi: è proprio casa vostra.',
      'Sotto, una riga piccola piccola: «Gli altri pezzi si trovano in due». {pet} guarda {noi}, fa un saltello e si mette in cammino.',
    ],
    steps: [
      { id: 'coccole', label: 'Le coccole del buongiorno', hint: 'Accarezzatelo piano nella stanza: basta un tocco gentile.',
        match: (c) => c.type === 'pet' && c.r.anim === 'love' },
      { id: 'pappa', label: 'Una pappa per partire', hint: 'Dal foglio Cibo, qualcosa di buono da mangiare.',
        match: (c) => c.type === 'feed' },
      { id: 'palla', label: 'Una partita a palla', hint: 'Dal menu Gioca, la palla. Vale anche lanciarla sul telefono dell\'altro.',
        match: (c) => c.type === 'play' || c.type === 'toss' },
    ],
  },
  {
    id: 'bosco', n: 2, title: 'Il bosco dei sussurri', place: 'Il parco',
    pages: [
      'Il secondo pezzo di mappa porta al parco, dove gli alberi sono così vecchi che le foglie parlano piano.',
      'Tra le radici di una quercia abita un riccio con gli occhiali. Tutti lo chiamano il Custode, e parla sottovoce per non svegliare il bosco.',
      '«Il pezzo che cercate ce l\'ho io», sussurra. «Ma prima voglio vedere se sapete giocare, e se sapete cercarvi.»',
      '{pet} si nasconde dietro un tronco e ride così forte che si fa trovare subito. Il Custode sorride sotto i baffi: forse ha già capito tutto.',
    ],
    steps: [
      { id: 'parco', label: 'Una passeggiata al parco', hint: 'Dal pulsante Passeggiata, scegliete il Parco.',
        match: walkTo('parco'),
        feature: 'parco', alt: { label: 'Una merenda per il bosco', hint: 'Dal foglio Cibo, qualcosa di buono: il bosco è lontano.', match: fed } },
      { id: 'nascondino', label: 'Una partita a nascondino', hint: 'Dal menu Gioca, Nascondino.',
        match: (c) => c.type === 'hide.result',
        feature: 'nascondino', alt: { label: 'Una partita a palla', hint: 'Dal menu Gioca, la palla: il Custode vuole vedere se sapete giocare.', match: ball } },
      { id: 'trucco', label: 'Un trucco per il Custode', hint: 'Dal menu Gioca, Trucchi: provate a insegnargliene uno.',
        match: (c) => c.type === 'tricks.try',
        feature: 'trucchi', alt: { label: 'Una carezza per il Custode', hint: 'Accarezzatelo piano nella stanza: il Custode guarda quanto gli volete bene.', match: cuddle } },
    ],
  },
  {
    id: 'lago', n: 3, title: 'Il lago delle lucciole', place: 'Il lago, di sera',
    pages: [
      'Il terzo pezzo luccica. Quando lo avvicinate alla lampada compare un lago e, sopra, tanti puntini d\'oro.',
      'Al lago, di sera, le lucciole si accendono una alla volta. {pet} prova a contarle, ma arrivato a sette si confonde e ricomincia.',
      'Una lucciola più piccola delle altre si posa sul suo naso. «Abbiamo perso la strada di casa», dice. «Ci fate un po\' di luce?»',
      'Bastano due bolle di sapone e un po\' d\'acqua tiepida: le lucciole ci si specchiano dentro e ritrovano la via. Prima di andare, lasciano cadere un pezzo di mappa.',
    ],
    steps: [
      { id: 'lago', label: 'Una passeggiata al lago', hint: 'Dal pulsante Passeggiata, scegliete il Lago.',
        match: walkTo('lago'),
        feature: 'lago', alt: { label: 'Le lucciole al buio', hint: 'Spegnete la luce quando ha sonno: al buio le lucciole si vedono meglio.', match: asleep } },
      { id: 'bolle', label: 'Le bolle di sapone', hint: 'Dal menu Gioca, Acchiappa le bolle. Di sera sono ancora più belle.',
        match: (c) => c.type === 'bubbles.play',
        feature: 'bolle', alt: { label: 'Una partita a palla', hint: 'Dal menu Gioca, la palla: rotola come una bolla.', match: ball } },
      { id: 'bagno', label: 'Un bagno tiepido', hint: 'Dal pulsante Bagno, con la spugna.',
        match: (c) => c.type === 'bath' },
    ],
  },
  {
    id: 'panetteria', n: 4, title: 'La panetteria incantata', place: 'I fornelli',
    pages: [
      'Il pezzo nuovo profuma di pane. Sopra c\'è disegnata una panetteria, con un camino che fa il fumo a forma di cuore.',
      'La fornaia è una signora gentile che impasta da cent\'anni. «La mia ricetta migliore non riesce mai a una persona sola», dice.',
      '«Uno rompe le uova, l\'altro mescola. E chi assaggia?» {pet} alza la zampa più in alto che può.',
      'Il forno si accende da solo. Quando la teglia esce, sotto c\'è un foglio ancora caldo: il quarto pezzo della mappa.',
    ],
    steps: [
      { id: 'panetteria', label: 'Un giro in panetteria', hint: 'Dal pulsante Passeggiata, scegliete la Panetteria.',
        match: walkTo('panetteria'),
        feature: 'panetteria', alt: { label: 'Una merenda dalla dispensa', hint: 'Dal foglio Cibo, qualcosa di buono: profuma come in panetteria.', match: fed } },
      { id: 'ricetta', label: 'Una ricetta ai fornelli', hint: 'Dal foglio Cibo, i Fornelli: una ricetta qualsiasi.',
        match: cooked,
        feature: 'cucina', alt: { label: 'Una pappa preparata con cura', hint: 'Dal foglio Cibo: la fornaia vuole vedere come lo nutrite.', match: fed } },
      { id: 'quattro-mani', label: 'A quattro mani', together: true,
        hint: 'Cucinate tutti e due a pochi minuti di distanza: uno comincia, l\'altro raggiunge i fornelli.',
        soloLabel: 'Un\'altra ricetta', soloHint: 'Ancora una ricetta ai fornelli.',
        match: (c) => cooked(c) && (c.solo || !!c.r.together) && together(c, !!c.r.together),
        feature: 'cucina', alt: { label: 'Un bagnetto profumato', hint: 'Dal pulsante Bagno, con la spugna: profuma come il pane appena sfornato.', match: bathed } },
    ],
  },
  {
    id: 'mercato', n: 5, title: 'Il mercato dei mille colori', place: 'Il mercato dei fiori',
    pages: [
      'Il quinto pezzo è tutto macchie di colore: rosso papavero, giallo limone, blu come il cielo alle sei di sera.',
      'Al mercato dei fiori ogni bancarella ha un campanello. Quello del venditore di semi è minuscolo, e suona solo per chi ha pazienza.',
      '«Un seme non si compra e basta», spiega. «Si pianta, si aspetta, si annaffia. Meglio se in due: cresce più contento.»',
      '{pet} porta a casa un seme stretto nella zampa, come un segreto. Accanto al vaso, sotto un po\' di terra, spunta il pezzo di mappa.',
    ],
    steps: [
      { id: 'mercato', label: 'Una passeggiata al mercato dei fiori', hint: 'Dal pulsante Passeggiata, scegliete il Mercato dei fiori.',
        match: walkTo('mercato'),
        feature: 'mercato', alt: { label: 'Un bigliettino a colori', hint: 'Appendete un bigliettino in bacheca: il venditore di semi ama i messaggi.', match: noted } },
      { id: 'semina', label: 'Un seme nell\'orto', hint: 'Toccate un vaso vuoto sul davanzale. I semi sono nel Negozio, reparto Orto.',
        match: (c) => c.type === 'garden.plant',
        feature: 'orto', alt: { label: 'Una pappa di frutta', hint: 'Dal foglio Cibo, qualcosa di buono: i colori del mercato.', match: fed } },
      { id: 'annaffia', label: 'L\'acqua all\'orto', together: true,
        hint: 'Annaffiate un vaso quando la terra è asciutta. Se lo fate tutti e due nello stesso giorno, vale per entrambi.',
        match: (c) => c.type === 'garden.water' && {
          with: c.others.filter(o => c.s.garden && c.s.garden.wday && c.s.garden.wday[o] === S.dateKey(c.t, c.s.tz)),
        },
        feature: 'orto', alt: { label: 'Un bagnetto', hint: 'Dal pulsante Bagno: un po\' d\'acqua anche per lui.', match: bathed } },
    ],
  },
  {
    id: 'collina', n: 6, title: 'La collina del vento', place: 'La collina',
    pages: [
      'Il sesto pezzo si muove da solo, come se qualcuno ci soffiasse dentro. Sopra c\'è una collina e un aquilone a forma di pesce.',
      'In cima alla collina il vento fa il solletico. {pet} apre le zampe e per un attimo gli sembra di volare.',
      'L\'aquilone è rimasto impigliato tra i rami. «Più in alto!», dice {pet}. Ma per arrivare lassù serve una spinta, anzi due.',
      'Una spinta da una parte, una dall\'altra, e l\'aquilone si libera. Sulla coda, legato con un nastro, c\'è il pezzo di mappa.',
    ],
    steps: [
      { id: 'collina', label: 'Una passeggiata in collina', hint: 'Dal pulsante Passeggiata, scegliete la Collina.',
        match: walkTo('collina'),
        feature: 'collina', alt: { label: 'Una corsa dietro la palla', hint: 'Dal menu Gioca, la palla: il vento della collina arriva fino a casa.', match: ball } },
      { id: 'altalena', label: 'Una spinta sull\'altalena', together: true,
        hint: 'Uscite in cortile e spingete l\'altalena. Se la spingete in due, vale per tutti e due.',
        match: (c) => c.type === 'yard.push' && together(c, !!c.r.duo),
        feature: 'cortile', alt: { label: 'Una coccola lunga', hint: 'Accarezzatelo piano nella stanza: una spinta di affetto.', match: cuddle } },
      { id: 'lancio', label: 'La palla che vola', hint: 'Dal menu Gioca, la palla: lanciatela fino al telefono dell\'altro.',
        soloLabel: 'Una partita a palla', soloHint: 'Dal menu Gioca, la palla.',
        match: (c) => c.type === 'toss' || (c.solo && c.type === 'play') },
    ],
  },
  {
    id: 'grotta', n: 7, title: 'La grotta dei sogni', place: 'La nanna',
    pages: [
      'Il settimo pezzo è blu scuro, pieno di stelline. Si legge solo al buio, con la lampada spenta.',
      'Racconta di una grotta dove vanno i sogni quando nessuno li sogna. Ci si entra in un modo solo: dormendo.',
      'Per arrivarci servono tre cose: una ninna nanna, una buonanotte scritta piano e la luce spenta al momento giusto.',
      'Quella notte {pet} sogna una grotta piena di lucine. In fondo, su un cuscino di muschio, c\'è l\'ultimo pezzo prima del tesoro.',
    ],
    steps: [
      { id: 'ninna', label: 'Una ninna nanna allo xilofono', hint: 'Dal menu Gioca, il Piccolo xilofono: qualche nota dolce.',
        match: (c) => c.type === 'xylo.play' && (c.r.count >= 4 || !!c.r.melody),
        feature: 'xilofono', alt: { label: 'Una ninna nanna di carezze', hint: 'Accarezzatelo piano nella stanza, prima della nanna.', match: cuddle } },
      { id: 'buonanotte', label: 'Un bigliettino della buonanotte', hint: 'Appendete un bigliettino in bacheca, nella stanza.',
        match: (c) => c.type === 'note' },
      { id: 'nanna', label: 'A nanna con la luce spenta', hint: 'Spegnete la luce quando ha sonno: di sera è più facile.',
        match: (c) => c.type === 'lights' && !!c.s.pet && !!c.s.pet.asleep && c.s.pet.sleptAt === c.t },
    ],
  },
  {
    id: 'tesoro', n: 8, title: 'Il tesoro del nido', place: 'Il nido',
    pages: [
      'Con l\'ultimo pezzo la mappa è finalmente intera. Il sentiero passa dal parco, dal lago, dalla collina… e torna indietro, fino a una piccola X.',
      'La X è proprio qui, in cortile, sotto la sabbia. {pet} scava con tutto l\'impegno che ha.',
      'Esce un baule piccolo, di legno chiaro. Dentro non ci sono monete né gioielli: c\'è uno specchio.',
      'Nello specchio ci sono {noi}, e in mezzo {pet}. Il Custode del bosco l\'aveva detto: certi tesori si trovano solo in due.',
      'Adesso la mappa è appesa in camera, tutta intera. Ogni tanto {pet} la guarda e indica un punto: lì c\'eravate voi.',
    ],
    steps: [
      { id: 'domanda', label: 'La domanda del giorno', together: true,
        hint: 'Rispondete tutti e due alla domanda del giorno: quando ci sono le due risposte, vale per entrambi.',
        soloLabel: 'Una coccola lunga', soloHint: 'Accarezzatelo piano nella stanza.',
        match: (c) => (c.solo ? c.type === 'pet' && c.r.anim === 'love' : c.type === 'duo.answer' && together(c, !!c.r.both)),
        feature: 'domanda', alt: { label: 'Una coccola lunga', hint: 'Accarezzatelo piano nella stanza.', match: cuddle } },
      { id: 'scava', label: 'Si scava in cortile', hint: 'Uscite in cortile e scavate nella sabbiera.',
        match: (c) => c.type === 'yard.dig',
        feature: 'cortile', alt: { label: 'Si cerca in casa', hint: 'Dal menu Gioca, la palla: magari rotola fino al tesoro.', match: ball } },
      { id: 'foto', label: 'Una foto tutti insieme', hint: 'Toccate la macchina fotografica e scattate una foto ricordo.',
        match: (c) => c.type === 'photos.take',
        feature: 'foto', alt: { label: 'Un abbraccio tutti insieme', hint: 'Accarezzatelo piano nella stanza: un ricordo anche senza foto.', match: cuddle } },
    ],
  },
];
export const N = CHAPTERS.length;
for (const ch of CHAPTERS) ch.cardId = `storia:${ch.n}`;
export const chapterOf = (n) => CHAPTERS[n - 1] || null;

// ---------- aiuti ----------
const no = (say) => S.res(false, say, 'neutral');
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isPlayer = (s, pid) => typeof pid === 'string' && isObj(s.players) && has(s.players, pid);
// I giocatori in ordine di arrivo (A = chi ha preparato il nido).
export function playersOf(s) {
  const P = isObj(s && s.players) ? s.players : {};
  return Object.keys(P).sort((x, y) => ((P[x] && P[x].joinedAt) || 0) - ((P[y] && P[y].joinedAt) || 0) || (x < y ? -1 : x > y ? 1 : 0));
}
const validN = (n) => Number.isInteger(n) && n >= 1 && n <= N;

// Giorni di calendario: 'AAAA-MM-GG' ↔ numero del giorno.
const dnum = (k) => { const [y, m, d] = String(k).split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / DAY); };
const keyOfNum = (n) => new Date(n * DAY).toISOString().slice(0, 10);
// La mezzanotte (fuso della coppia) del giorno 'AAAA-MM-GG'.
export function midnightOf(key, tz) {
  const x = dnum(key) * DAY;
  const k = S.dateKey(x, tz), h = S.hourOf(x, tz);
  let m = k === key ? x - h * HOUR : k < key ? x + (24 - h) * HOUR : x - (24 + h) * HOUR;
  m = Math.round(m / MIN) * MIN;
  for (let i = 0; i < 3 && S.dateKey(m - MIN, tz) === key; i++) m -= HOUR; // ora legale
  for (let i = 0; i < 3 && S.dateKey(m, tz) !== key; i++) m += HOUR;
  return m;
}

// ---------- stato ----------
const EMPTY = Object.freeze({ v: 1, started: false, startedAt: null, day: null, chapter: 0,
  done: Object.freeze({}), steps: Object.freeze({}), seen: Object.freeze({}), party: Object.freeze({}) });

// Sola lettura, con i valori di default (non modificarlo). started = la storia è cominciata (c'è stato un cucciolo nato).
export function storyOf(s) {
  const X = s && isObj(s.story) ? s.story : null;
  if (!X || typeof X.day !== 'string') return EMPTY;
  return {
    v: 1, started: true, startedAt: X.startedAt || null, day: X.day,
    chapter: validN(X.chapter) ? X.chapter : 1,
    done: isObj(X.done) ? X.done : EMPTY.done, steps: isObj(X.steps) ? X.steps : EMPTY.steps,
    seen: isObj(X.seen) ? X.seen : EMPTY.seen, party: isObj(X.party) ? X.party : EMPTY.party,
  };
}
const petBorn = (s) => !!(s && s.phase === 'pet' && s.pet);

// Crea o ripara s.story (solo quando c'è un cucciolo nato, o se la storia era già cominciata). Ritorna null se non ancora.
function ensure(s, t) {
  if (!isObj(s.story) || typeof s.story.day !== 'string') {
    if (!petBorn(s) || !LV.unlocked(s, 'storia')) return null; // la storia comincia quando si apre (livelli)
    s.story = { v: 1, startedAt: t, day: S.dateKey(t, s.tz), chapter: 1, done: {}, steps: {}, seen: {}, party: {} };
  }
  const X = s.story;
  X.v = 1;
  if (!validN(X.chapter)) X.chapter = 1;
  for (const k of ['done', 'steps', 'seen', 'party']) if (!isObj(X[k])) X[k] = {};
  return X;
}

// Il giorno d'inizio (anche "virtuale": sul telefono, nel minuto prima che il server crei s.story).
function startDay(s, t) {
  const X = storyOf(s);
  if (X.started) return X.day;
  return petBorn(s) && LV.unlocked(s, 'storia') ? S.dateKey(t, s.tz) : null;
}
// Il passo di una funzione ancora chiusa per il nido: vale la sua alternativa (vedi LIVELLI in cima).
const altOn = (s, d) => !!(d.feature && d.alt && !LV.unlocked(s, d.feature));
const unlockDay = (start, n) => keyOfNum(dnum(start) + WEEK_DAYS * (n - 1));
// Il capitolo n è aperto? (la sua settimana è arrivata e il precedente è finito; una volta aperto resta aperto)
function openAt(s, t, n, X = storyOf(s)) {
  if (!validN(n)) return false;
  const start = startDay(s, t);
  if (!start) return false;
  if (X.started && n <= X.chapter) return true;
  const timeOk = dnum(S.dateKey(t, s.tz)) >= dnum(start) + WEEK_DAYS * (n - 1);
  return timeOk && (n === 1 || !!X.done[n - 1]);
}
// L'ultimo capitolo aperto (0 se la storia non è cominciata).
export function unlockedUpTo(s, t) {
  let k = 0;
  for (let n = 1; n <= N && openAt(s, t, n); n++) k = n;
  return k;
}

// Chi ha contribuito a un passo / a un capitolo.
const stepPids = (st) => (st ? [st.by, ...(Array.isArray(st.with) ? st.with : [])].filter(Boolean) : []);
function contributors(X, n) {
  const out = new Set(), S0 = isObj(X.steps[n]) ? X.steps[n] : {};
  for (const ch of chapterOf(n).steps) for (const p of stepPids(S0[ch.id])) out.add(p);
  return out;
}

// ---------- per l'interfaccia ----------
// { n, id, title, place, locked, unlockAt, unlockDay, days, needs, steps: [{ id, label, hint, alt, done, by, with, at, together }],
//   complete, claimed, completedAt, claimedAt, claimedBy, missing: [pid], reward: { coins, card, rarity } }
//   locked: non ancora aperto. unlockAt: la mezzanotte (ms) in cui si apre per tempo (null se la storia non è cominciata);
//   days: quanti giorni mancano a quella data (0 = la data c'è già); needs: n−1 se bisogna prima finire il capitolo prima.
//   missing: chi non ha ancora fatto nessun passo di questo capitolo (servono tutti e due; vuoto se è finito).
//   alt (di un passo): la sua funzione è ancora chiusa per il nido, quindi label/hint sono quelli dell'alternativa.
export function chapterState(s, t, n) {
  const ch = chapterOf(n);
  if (!ch) return null;
  const X = storyOf(s), start = startDay(s, t), ids = playersOf(s), solo = ids.length < 2;
  const locked = !openAt(s, t, n, X);
  const uDay = start ? unlockDay(start, n) : null;
  const days = start ? Math.max(0, dnum(uDay) - dnum(S.dateKey(t, s.tz))) : null;
  const needs = n > 1 && !X.done[n - 1] && !(X.started && n <= X.chapter) ? n - 1 : null;
  const S0 = isObj(X.steps[n]) ? X.steps[n] : {};
  const steps = ch.steps.map(d => {
    const st = isObj(S0[d.id]) ? S0[d.id] : null;
    const alt = !st && altOn(s, d);
    return {
      id: d.id, label: alt ? d.alt.label : solo && d.soloLabel ? d.soloLabel : d.label, hint: alt ? d.alt.hint : solo && d.soloHint ? d.soloHint : d.hint, alt,
      done: !!st, by: st ? st.by || null : null, with: st && Array.isArray(st.with) ? st.with.slice() : [], at: st ? st.at || null : null,
      together: !!d.together && !solo,
    };
  });
  const D = isObj(X.done[n]) ? X.done[n] : null;
  const who = contributors(X, n);
  const card = CL.cardById(ch.cardId);
  return {
    n, id: ch.id, title: ch.title, place: ch.place, locked,
    unlockAt: uDay ? midnightOf(uDay, s.tz) : null, unlockDay: uDay, days, needs,
    steps, complete: !!D, claimed: !!(D && D.claimedAt), completedAt: D ? D.at || null : null,
    claimedAt: D && D.claimedAt ? D.claimedAt : null, claimedBy: D && D.claimedBy ? D.claimedBy : null,
    missing: D ? [] : ids.filter(p => !who.has(p)),
    reward: { coins: COINS[n - 1], card: ch.cardId, rarity: card ? card.rarity : null },
  };
}
export const chapters = (s, t) => CHAPTERS.map(ch => chapterState(s, t, ch.n));

// Il capitolo da mostrare adesso (chapterState) o null se la storia non è cominciata:
// prima un premio da ritirare, poi il capitolo aperto da finire, altrimenti l'ultimo aperto (e il prossimo è in arrivo).
export function current(s, t) {
  const k = unlockedUpTo(s, t);
  if (!k) return null;
  const X = storyOf(s);
  for (let n = 1; n <= k; n++) if (isObj(X.done[n]) && !X.done[n].claimedAt) return chapterState(s, t, n);
  for (let n = 1; n <= k; n++) if (!X.done[n]) return chapterState(s, t, n);
  return chapterState(s, t, k);
}
// La storia è tutta finita (e l'ultimo premio ritirato)?
export const finished = (s) => { const D = storyOf(s).done[N]; return !!(D && D.claimedAt); };

// Le novità per quel giocatore (per il pallino sull'icona della mappa), in ordine di capitolo:
//   { n, kind: 'nuovo' }  capitolo aperto e non ancora letto (story.read)
//   { n, kind: 'premio' } capitolo finito, premio da ritirare (story.claim)
//   { n, kind: 'festa' }  premio ritirato (anche dall'altro) di cui non ha ancora visto la festa (story.read lo segna)
// Usa l'ultimo capitolo aperto salvato nello stato (s.story.chapter, aggiornato dal server).
export function unseenFor(s, pid) {
  const X = storyOf(s);
  if (!X.started || !isPlayer(s, pid)) return [];
  const seen = X.seen[pid] >= 0 ? X.seen[pid] : 0, party = X.party[pid] >= 0 ? X.party[pid] : 0, out = [];
  for (let n = 1; n <= X.chapter; n++) {
    const D = isObj(X.done[n]) ? X.done[n] : null;
    if (n > seen) out.push({ n, kind: 'nuovo' });
    if (D && !D.claimedAt) out.push({ n, kind: 'premio' });
    if (D && D.claimedAt && n > party) out.push({ n, kind: 'festa' });
  }
  return out;
}

// I testi con i nomi veri. {pet}: il cucciolo; {a}, {b}: i giocatori; {noi}: "A e B" (o A da solo).
export function fill(s, text) {
  const ids = playersOf(s), nm = ids.map(id => S.whoName(s, id) || 'Qualcuno');
  const pet = (s && s.pet && s.pet.name) || 'il cucciolo';
  const noi = nm.length >= 2 ? `${nm[0]} e ${nm[1]}` : nm[0] || 'voi';
  return String(text).replace(/\{(pet|a|b|noi)\}/g, (_, k) => (k === 'pet' ? pet : k === 'a' ? nm[0] || 'voi' : k === 'b' ? nm[1] || nm[0] || 'voi' : noi));
}
export const pagesOf = (s, n) => { const ch = chapterOf(n); return ch ? ch.pages.map(p => fill(s, p)) : []; };

// ---------- il motore (solo server: tick, azioni, ganci) ----------
// Allinea lo stato: crea la storia appena c'è un cucciolo, aggiorna l'ultimo capitolo aperto. Ritorna i capitoli appena aperti.
export function sync(s, t) {
  if (!LV.unlocked(s, 'storia')) return [];
  const X = ensure(s, t);
  if (!X) return [];
  const opened = [];
  for (let n = X.chapter + 1; n <= N; n++) {
    if (!openAt(s, t, n)) break;
    X.chapter = n;
    opened.push(n);
  }
  return opened;
}

// Il capitolo aperto e non ancora finito (ce n'è al massimo uno), o 0.
function openChapter(s, t) {
  const X = storyOf(s);
  for (let n = 1; n <= X.chapter; n++) if (!X.done[n]) return openAt(s, t, n) ? n : 0;
  return 0;
}

// Dopo ogni azione riuscita: il passo è fatto? il capitolo è finito?
export function onAction(s, t, type, r, by) {
  if (typeof type !== 'string' || type.startsWith('story.') || !isPlayer(s, by) || !LV.unlocked(s, 'storia')) return null;
  sync(s, t);
  const X = s.story;
  if (!X) return null;
  const n = openChapter(s, t);
  if (!n) return null;
  const ids = playersOf(s), others = ids.filter(p => p !== by);
  const c = { s, t, type, r: isObj(r) ? r : {}, by, others, solo: ids.length < 2 };
  const S0 = isObj(X.steps[n]) ? X.steps[n] : (X.steps[n] = {});
  let fresh = null;
  for (const d of chapterOf(n).steps) {
    let m = false;
    try { m = d.match(c) || (altOn(s, d) && d.alt.match(c)); } catch { m = false; }
    if (!m) continue;
    const extra = (isObj(m) && Array.isArray(m.with) ? m.with : []).filter(p => p !== by && isPlayer(s, p));
    const st = isObj(S0[d.id]) ? S0[d.id] : null;
    if (!st) {
      if (fresh) continue; // un'azione, al massimo un passo nuovo
      S0[d.id] = extra.length ? { by, at: t, with: extra } : { by, at: t };
      fresh = d.id;
    } else {
      const had = new Set(stepPids(st));
      const add = [by, ...extra].filter(p => !had.has(p));
      if (add.length) st.with = [...(Array.isArray(st.with) ? st.with : []), ...add];
    }
  }
  return checkDone(s, t, n) ? { n, step: fresh, done: true } : fresh ? { n, step: fresh, done: false } : null;
}

// Il capitolo è finito se i 3 passi sono fatti e tutti i giocatori hanno contribuito.
function checkDone(s, t, n) {
  const X = s.story;
  if (X.done[n]) return false;
  const S0 = X.steps[n] || {};
  if (!chapterOf(n).steps.every(d => isObj(S0[d.id]))) return false;
  const who = contributors(X, n);
  if (!playersOf(s).every(p => who.has(p))) return false;
  X.done[n] = { at: t };
  const ch = chapterOf(n), pet = (s.pet && s.pet.name) || 'Il cucciolo';
  S.log(s, t, `La storia: «${ch.title}» è finita! ${pet} ha trovato un pezzo di mappa.`, 'story');
  sync(s, t);
  return true;
}

// I giocatori arrivati dopo ricevono anche loro le carte dei capitoli già ritirati (controllo leggero, con firma).
const _sig = new WeakMap();
function catchUpCards(s, t) {
  const X = s.story;
  if (!X) return;
  const ids = playersOf(s), claimed = Object.keys(X.done).filter(k => isObj(X.done[k]) && X.done[k].claimedAt);
  const sig = `${ids.join(',')}:${claimed.join(',')}`;
  const prev = _sig.get(s);
  if (prev && prev.sig === sig && prev.c === s.collection) return;
  for (const k of claimed) CL.grantStory(s, t, +k, null);
  _sig.set(s, { sig, c: s.collection });
}

// ---------- azioni ----------
const nOf = (args) => (isObj(args) && Number.isInteger(args.n) ? args.n : null);

function read(s, t, args, by) {
  if (!isPlayer(s, by)) return no('Non fai parte di questo nido.');
  const n = nOf(args);
  if (!validN(n)) return no('Quale capitolo?');
  sync(s, t);
  const X = s.story;
  if (!X || n > X.chapter) return no('Questo capitolo non si è ancora aperto.');
  X.seen[by] = Math.max(X.seen[by] >= 0 ? X.seen[by] : 0, n);
  if (isObj(X.done[n]) && X.done[n].claimedAt) X.party[by] = Math.max(X.party[by] >= 0 ? X.party[by] : 0, n);
  return S.res(true, '', 'neutral', { n, seen: X.seen[by], party: X.party[by] || 0 });
}

function claim(s, t, args, by) {
  if (!isPlayer(s, by)) return no('Non fai parte di questo nido.');
  const n = nOf(args);
  if (!validN(n)) return no('Quale capitolo?');
  sync(s, t);
  const X = s.story;
  if (!X || n > X.chapter) return no('Questo capitolo non si è ancora aperto.');
  const D = X.done[n];
  if (!isObj(D)) return no('Il capitolo non è ancora finito: mancano dei passi.');
  if (D.claimedAt) return no('Il premio di questo capitolo l\'avete già ritirato.');
  const ch = chapterOf(n);
  D.claimedAt = t; D.claimedBy = by;
  const coins = S.earn(s, COINS[n - 1]);
  const got = CL.grantStory(s, t, n, by);
  X.seen[by] = Math.max(X.seen[by] >= 0 ? X.seen[by] : 0, n);
  X.party[by] = Math.max(X.party[by] >= 0 ? X.party[by] : 0, n);
  S.firstTime(s, `story.${n}`, t, `La storia, capitolo ${n}: ${ch.title}`);
  const finale = n === N;
  S.log(s, t, finale
    ? `${S.whoName(s, by) || 'Qualcuno'} ha aperto il baule del tesoro: la mappa del Paese di Nido è completa.`
    : `${S.whoName(s, by) || 'Qualcuno'} ha messo al suo posto un pezzo di mappa: «${ch.title}».`, 'story', by);
  const card = CL.cardById(ch.cardId);
  return S.res(true, finale ? 'Il tesoro era qui, con voi.' : `Un pezzo di mappa e ${coins} zampette!`, 'love',
    { n, coins, card: ch.cardId, rarity: card ? card.rarity : null, pids: got ? got.pids : [], finale });
}

// ---------- notifiche ----------
function notify(s, ev, others) {
  const r = ev.result || {};
  if (ev.type !== 'story.claim' || !r.ok) return [];
  const ch = chapterOf(r.n);
  return others.map(pid => ({ pid, title: r.finale ? 'Il tesoro del nido' : 'Un pezzo di mappa!',
    body: `${S.whoName(s, ev.by) || 'Qualcuno'} ha ritirato il premio di «${ch ? ch.title : 'un capitolo'}»: c'è una carta nuova anche per te.`, tag: 'story' }));
}

export default {
  id: 'story',
  actions: { read, claim },
  quiet: ['read'],
  noXp: ['read', 'claim'],
  tick(s, t) { sync(s, t); catchUpCards(s, t); },
  onAction(s, t, type, r, by) { onAction(s, t, type, r, by); },
  onHatch(s, t) { sync(s, t); },
  notify,
};
