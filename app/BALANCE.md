# Nido – bilanciamento

Come sono tarate rarità, zampette e negozio, perché il gioco duri tanti mesi.
I numeri dei tempi vengono dalla simulazione `node tests/economy.mjs` (un modello di una coppia che gioca,
non una partita vera minuto per minuto) e sono controllati dai test (`tests/economy.test.mjs`, `tests/rarity.test.mjs`).
Le zampette sono solo moneta di gioco: niente soldi veri, niente pubblicità.

## 1. La scala di rarità (una sola per tutto)

| Rarità | Distintivo | Probabilità indicativa | Esempi |
|---|---|---|---|
| Comune | grigio-lilla | più di 1 su 4 | rametto, Briciola/Muschio/Nuvola, cactus, fiocco, macedonia, fiore |
| Non comune | verde | circa 1 su 4 | soffione, bottone perso, Brace, pouf, sciarpa a righe, vellutata, tazza di tè |
| Raro | azzurro, 1 stellina | circa 1 su 8 | quadrifoglio, Perla, letto nuvola, cilindro, torta di mele, conchiglia (regalo), sogni rari |
| Rarissimo | viola, 2 stelline | circa 1 su 25 | moneta antica, Stellino, carillon, cappello da mago, minestrone, il sogno più raro |
| Leggendario | oro che brilla, 3 stelline | 1 su 200 o meno | Stella cadente in un barattolo, Bianca la cerva delle stelle, Volpe argentata, Lanterna di lucciole, Corona di stelle |

Il distintivo compare in ogni lista: negozio (tutti i reparti), casa, armadio, tesori, amici, ricettario, regali, sogni, specie (Diario e nascita).

## 2. Probabilità, una per una

| Cosa | Probabilità | Quanto ci vuole, in media (coppia tipica) |
|---|---|---|
| Specie dall'uovo | pesi su 191: Briciola, Muschio, Nuvola 28 (14,7% ciascuna) · Zeus, Pigiamino 22 (11,5% ciascuna) (comuni) · Brace, Dino, Lupetto, Bongo 10 (5,2% ciascuna) (non comuni) · Perla, Lillo, Pinna 5 (2,6% ciascuna) (rare) · Tic, Volt, Solid 3 (1,6%, circa 1 su 64 ciascuno) (epiche) · Rocco 1 (0,5%, 1 su 191) (rarissimo) · Stellino: segreto, non esce a caso | Epiche: un uovo su 64 ciascuna; Rocco uno su 191 |
| Stellino (rarissimo) | 1 su 5, ma solo se l'uovo è covato di notte da tutti e due | — |
| Tesoro di una passeggiata | comune 58% · non comune 24% · raro 13% · rarissimo 4,6% · leggendario 0,4% (1 su 250) | 2 passeggiate al giorno: primo tesoro leggendario dopo ~4 mesi |
| Oggetto del mese (al Parco) | 30% al primo giro del mese, +20% a ogni giro, fino al 90% | di solito entro 2-3 giri al parco |
| Amica leggendaria (Bianca, la cerva delle stelle) | 1 su 60 degli incontri (che sono 1 passeggiata su 3): ~1 su 200 passeggiate | ~3 mesi |
| Ritrovamento per strada (un pezzo rarissimo o leggendario della vetrina, gratis) | 1 su 250 passeggiate intere | ~4 mesi per il primo |
| Visita leggendaria in casa (Volpe argentata o Cometina, alle 23) | 1 notte su 200; 1 su 60 se alle 23 eravate qui tutti e due da poco (le "scintille" delle ultime 3 ore) | da ~2 a ~6 mesi |
| Sogno raro | 1 su 12 dei sogni | ~2 settimane |
| Sogno rarissimo | 1 su 150 dei sogni | ~5 mesi |
| Vetrina: pezzo leggendario | una settimana su 6, a turno: ognuno dei 4 leggendari torna ogni 24 settimane (2 volte l'anno) | — |
| Vetrina: pezzo di stagione | tutto il mese giusto: zucca (ottobre), palla di neve (dicembre), cerchietto a cuori (febbraio), salvagente (luglio-agosto) | una volta l'anno |

## 3. Zampette al giorno (coppia tipica, 15-25 minuti al giorno a testa)

| Da dove arrivano | Zampette al giorno |
|---|---|
| Prima apertura del giorno (5 a testa) | 9,6 |
| Pulizia, cacche e bagno, nanna | 9,6 |
| Minigiochi (corda 8, bolle 6, nascondino 6, xilofono 4 al massimo al giorno) | 9,7 |
| Palla | 6,0 |
| Pappa e cucina (1 a pasto, bonus alla scoperta di una ricetta) | 5,1 |
| Regalo del mattino (dal livello 2 di legame) | 4,7 |
| Domanda del giorno | 2,8 |
| Passeggiate | 1,7 |
| Trucchi | 1,5 |
| **Totale entrate** | **≈ 51** |
| Cibo comprato (≈ 5 cose al giorno, ~3,6 l'una) | − 21 |
| **Netto da spendere** | **≈ 30** |

Altri profili: gioco leggero (≈ 10 minuti a testa) 39 al giorno, netto 19; gioco appassionato (40 minuti e più) 62 al giorno, netto 41:
i tetti giornalieri dei giochi impediscono di correre troppo. Non contati nel modello (quindi un piccolo extra):
traguardi della serie di giorni insieme (5 → 120 zampette, 335 in tutto il primo anno), anniversario e compleanni (10), rientro dalla nonna.

**Il cibo non manca mai.** Al mercatino ci sono 3 cibi al giorno, ma nel reparto Mercato del Negozio (e nel foglio Cibo)
c'è sempre la **mela di scorta a 2 zampette**, 4 al giorno: bastano le zampette della visita e dei pasti per pagarle.
Se la dispensa è vuota e non avete nemmeno 2 zampette, **la nonna manda una mela gratis** (una volta al giorno).

## 4. Cataloghi e prezzi

| Catalogo | Cosa c'è | Totale |
|---|---|---|
| Casa (catalogo normale, tutti i pezzi fino al massimo + pareti e pavimenti) | 30 oggetti, 5 carte da parati, 4 pavimenti | 1066 zampette |
| Armadio (catalogo normale) | 21 accessori, 3 solo da regalare | 486 zampette |
| Vetrina Rarità (solo lì, o trovati a passeggio) | 3 rari di stagione (zucca, cerchietto, salvagente), 3 rarissimi + 1 rarissimo di stagione (palla di neve), 4 leggendari (2 arredi, 2 accessori) | 1890 zampette |
| **Tutto** | | **3442 zampette** |

Fasce di prezzo: comune 6-15 · non comune 16-40 · raro 45-90 · rarissimo 120-150 · leggendario 260-320.
In vetrina compaiono anche i pezzi rari del catalogo normale (letto nuvola, poltroncina, baldacchino, cilindro, occhiali e sciarpa a cuori) con il 15% di sconto.

Prezzi ritoccati in questa tappa (prima → adesso): letto nuvola 35 → 55, baldacchino 60 → 90, poltroncina 40 → 60, cesta di vimini 25 → 36,
lucine 25 → 38, tende stellate 26 → 40, tende a pois 22 → 30, tende rosa 18 → 26, cesta dei giochi 20 → 30, lampada luna 22 → 32,
foto ricordo 20 → 28, tappeto arcobaleno 20 → 28, lampada fungo 18 → 24, pouf 16 → 22; pareti 20-25 → 28-34, pavimenti 18-20 → 26-30;
armadio: cilindro 40 → 60, sciarpa coi cuori 30 → 50, occhiali a cuore 25 → 45, cuffie 24 → 36, monocolo 22 → 32, cappello da cuoco 20 → 30,
paglia 18 → 26, coroncina e sciarpa 16 → 24, sole e Natale 15 → 22, lana e conchiglie 14 → 20. Le cose comuni (fino a 15) non sono cambiate.

## 5. Quanto ci vuole a completare

| Traguardo | Gioco leggero | Coppia tipica | Gioco appassionato |
|---|---|---|---|
| Casa completa (catalogo normale) | ~101 giorni | ~62 giorni (2 mesi) | ~41 giorni |
| Armadio completo (catalogo normale) | ~95 giorni | ~59 giorni | ~39 giorni |
| Il primo pezzo leggendario dalla vetrina | ~4 mesi | ~2,5-3 mesi | ~2,5-3 mesi |
| Tutte le rarità sempre disponibili (rarissimi e leggendari) | ~8 mesi | ~7 mesi | ~7 mesi |
| Proprio tutto, anche le cose di stagione | ~1 anno | ~1 anno | ~10 mesi |

I tempi lunghi delle rarità non dipendono solo dalle zampette: i leggendari passano in vetrina una settimana ogni tanto,
e le cose di stagione solo nel loro mese. Così c'è sempre qualcosa da aspettare, e ogni pezzo raro resta speciale.

## Aggiunta della tappa 9: trucco, sfilate e allenamenti

| | Trucco e sfilate | Allenamenti |
|---|---|---|
| Cose da comprare | 24 prodotti, 953 zampette in tutto (1 rarissimo, 1 leggendario: "Polvere di stelle", in vetrina 1 settimana su 6) | 13 pezzi di attrezzatura, 775 zampette (1 leggendario: "Guantoni d'oro del campione", 300, serve la cintura d'argento) |
| Zampette guadagnate | al massimo 6 al giorno (sfilate e voti) | al massimo 4 al giorno |
| Tempi | trucco di stagione: zucca a ottobre, brina dicembre-gennaio, San Valentino a febbraio | Forza livello 5 in ~1 mese, livello 10 in ~4 mesi; cinture: bronzo ~5 giorni, argento ~15, oro ~44 |

Effetto sul ritmo: il catalogo totale cresce di circa il 50% (da ~3.200 a ~5.000 zampette tra casa, armadio, trucco e palestra, vetrina esclusa), mentre il guadagno netto di una coppia tipica sale da ~30 a ~36 zampette al giorno. Completare tutto ciò che si compra tutto l'anno passa quindi da ~2 mesi a ~3 mesi e mezzo; le rarità di vetrina e di stagione restano sui tempi di prima (mesi, una volta l'anno). Stima fatta sui massimi giornalieri dei due moduli, non ancora nella simulazione `tests/economy.mjs`.

La forza della palestra rende il cucciolo un avversario un po' più forte a Tira la corda (al massimo +15%).

## Aggiunta della tappa 11: feste, missioni e carattere

- Missioni della settimana: 3 a settimana (facile, media, una "in due"), 5 / 8 / 10 zampette, +10 per la medaglia se le fate tutte: al massimo 33 a settimana. Una settimana su 4 c'è anche un adesivo da collezione.
- Feste: ricordi da collezione (da comune a leggendario, con versioni rare d'oro o con la stellina) e piccoli premi; in media circa 1,5 zampette al giorno sull'anno.
- In tutto circa +6 zampette al giorno per una coppia tipica (da ~36 a ~42 nette): completare tutto ciò che si compra tutto l'anno scende di poco, da ~3 mesi e mezzo a ~3 mesi.
- Carattere: solo piccoli bonus di umore (al massimo +5 per gesto), nessun effetto sulle zampette.

## Aggiunta della tappa 12: l'orto sul davanzale

- Tre vasi (il quarto costa 40 zampette). Si parte con due semi in regalo (margherita e fragole).
- Le piante crescono in ore vere, solo se la terra è umida: un'annaffiatura dura circa 30 ore, dopo 3 giorni a secco la piantina appassisce. Nei giorni in cui annaffiate tutti e due cresce il 25% più in fretta.
- Frutta (conviene sulla dispensa): fragole 4 zampette → 3 fragole in 1,5 giorni; zucca 6 → 3 zuppe in 2,5 giorni; melo nano 8 → 5 mele in 3,5 giorni. Con tre vasi sempre pieni si risparmiano circa 5 zampette al giorno al mercatino.
- Fiori (per l'Erbario, non per guadagnare): margherita 3 → 2 zampette, girasole 5 → 3, tulipano solo febbraio-aprile. Il primo di ogni tipo dà 2 zampette in più.
- Bustina misteriosa (10 zampette, 2,5 giorni): comune 40%, non comune 32%, raro 19%, rarissimo 8,5% (Fiore di luna), leggendario 0,5% (Fiore d'arcobaleno, solo se durante la crescita l'avete annaffiato in due almeno due giorni, altrimenti diventa rarissimo). In media rende ~4,4 zampette: è una scommessa per la collezione, non un guadagno.
- Un fiore sbocciato lasciato nel vaso tiene di buonumore il cucciolo (+0,6 di umore all'ora per fiore, al massimo 3).
- Dalla nonna l'orto si ferma: non cresce e non si secca.

## Aggiunta della tappa 13: la cucina vera

- Il mercatino vende ogni giorno tutti gli ingredienti (3-5 pezzi ciascuno, due offerte da -1): farina 2, uova 2, zucchero 1, burro 2, verdure 2, più mela 3, fragole 4, latte 3. Biscotti e zuppa non si vendono più.
- Biscotti: farina + uova + zucchero + burro (7 zampette) → 4 biscotti (5 con 3 stelle, 3 con 0 stelle), circa 1,75 l'uno invece di 2.
- Zuppa: 2 verdure + latte (7 zampette) → 3 porzioni (4 con 3 stelle), circa 2,3 l'una invece di 5.
- Voto del minigioco: 0-29 = 0 stelle, 30-59 = 1, 60-84 = 2, 85+ = 3. Ricette base: +1 zampetta, +2 se perfette. Piatti speciali: umore -4 / 0 / +3 / +6 e +1 zampetta se perfetti.
- La zucca dell'orto ora dà 3 verdure (prima 3 zuppe).
- Mela, fragole e latte si mangiano anche crudi: il cucciolo non resta mai senza cibo anche se nessuno ha tempo di cucinare (e c'è sempre la mela di scorta).

## Segreti (easter egg)

Otto segreti nel Diario (Collezioni, Segreti), 8-15 zampette ciascuno la prima volta, e mai nei cataloghi normali:
il bigliettino col nome Carmela, il bigliettino femminista, la mimosa dell'8 marzo, la canzone allo xilofono
(do la re mi mi la la), le caramelle mou (zucchero + burro + latte, leggendarie), il tramonto in collina
(lei, partenza tra le 19 e le 20), la C di stelle alla finestra di notte, la spilla viola (mercato dei fiori l'8 marzo).
Dettagli in js/features/secret.js.

## Aggiunta della tappa 14: esperienza, età e matrimonio

- Esperienza: ogni azione di cura o di gioco dà punti (pasto 4, bagnetto 6, cucinare 8-10, passeggiata 10, uscita da solo 12,
  missione 15, segreto 25…; le azioni a raffica dei minigiochi 0). Se oggi ha fatto qualcosa anche l'altro, ×1,2; il primo
  giorno in cui lo curate tutti e due, +15. Tetto: i primi 120 punti del giorno contano interi, poi un quarto, fino a 200.
- Livello = 1 + √(xp / 33), senza fine. Con giornate normali (~110-140 punti): liv. 5 in ~5 giorni, 10 in ~3-4 settimane,
  15 in ~2 mesi, 20 in ~3-4 mesi, 30 in ~8 mesi, 50 in ~2 anni. Ogni livello: 3 zampette + 2 ogni cinque livelli.
- Età: neonato 0-3 giorni, cucciolo, adolescente da 14 giorni e liv. 8, adulto da 45 giorni e liv. 15 (prima erano 35 giorni).
- Da adulto: la sera (18-22) il 30% delle volte chiede di uscire da solo, per 2-4 ore. Dal liv. 20 e dopo 3 settimane da adulto,
  a ogni uscita può conoscere qualcuno: 5%, poi +3% a ogni uscita (al massimo 35%): di solito entro 2-4 settimane.
- Il partner passa a trovarlo (30% al giorno). Dopo 2 settimane e 5 tra visite e uscite, chiede di sposarsi: servono i due sì
  ("non ancora" = riprova tra una settimana). Primo matrimonio, di solito, dopo 4-6 mesi di gioco.
- L'uovo degli sposi: 40% la specie del cucciolo, 30% quella del partner, 30% una a caso. Gli sposi passano a trovarvi
  (8% al giorno). L'uovo nel giardino (il "nonno di casa") è spento; i nonni che c'erano già restano.

## Carte (tappa 20): bustine, polvere di stelle, creare, regalare

69 carte: 51 di specie (17 specie × Normale/Olografica/Arte speciale), 9 luoghi, 9 momenti. Ogni giocatore ha il suo raccoglitore.
Regole in `js/features/collection.js` (parte 2); simulazione del ritmo: un giocatore che apre 1 o 2 bustine al giorno e crea con la polvere.

| Rarità | Carte che escono dalle bustine (senza Stellino) | Polvere per doppione | Costo per crearla (×20) |
|---|---|---|---|
| Comune | 8 | 1 | 20 |
| Non comune | 7 | 2 | 40 |
| Raro | 14 | 5 | 100 |
| Epico | 16 | 12 | 240 |
| Rarissimo | 7 (8 con Stellino) | 24 | 480 |
| Leggendario | 5 (7 con Stellino) | 60 | 1200 |

- **Bustine**: 1 al giorno a testa (mezzanotte della coppia) + 1 bonus quel giorno se tutti e due vi siete presi cura di lui
  (`s.careDay`, o il bonus di coppia di life.js). Non si accumulano: al massimo 1 + 1 al giorno.
- **Dentro una bustina, 5 carte** (mai due uguali, in ordine di rarità, la più rara alla fine):
  slot 1-3 comune 64% / non comune 36%; slot 4 raro 84% / epico 14% / rarissimo 2%;
  slot 5 fortunato: non comune 32% / raro 40% / epico 20% / rarissimo 6% / leggendario 2%. Nella fascia, carta a caso.
  In media per bustina: 1,9 comuni, 1,4 non comuni, 1,24 rare, 0,34 epiche, 0,08 rarissime, 0,02 leggendarie
  (una bustina su 50 ha una leggendaria; una leggendaria precisa 1 su 250).
- Mai i **momenti** (si guadagnano vivendo: nascita, prima ricetta, ai fornelli in due, prima foto, orto in due, sfilata,
  incontro, matrimonio, il segreto) e mai **Stellino** finché non è nato nel nido (poi le sue 3 carte entrano nel mazzo).
- **Doppioni**: la copia resta (si può regalare) e dà polvere. **Creare**: solo carte mancanti, mai momenti né la segreta non nata.
  **Regalare**: una copia all'altro (se ne hai 2, o l'unica se non è un momento); il regalo non fa polvere.

Quanto ci vuole (mediana di 300 giocatori simulati; tra parentesi il 10% più fortunato e il 10% più sfortunato),
per avere tutte le 57 carte da bustina:

| Ritmo | Senza creare | Creando con la polvere |
|---|---|---|
| 1 bustina al giorno | ~17 mesi (10-33) | ~7,5 mesi (5,5-10) |
| 2 bustine al giorno (sempre il bonus) | ~8,5 mesi (5-17) | ~4 mesi (3-5) |

Metà album: dopo ~1-2 settimane; 90%: dopo ~2-4 mesi; prima leggendaria: dopo ~2-5 settimane.
I momenti arrivano con la vita del nido (il matrimonio di solito dopo 4-6 mesi), Stellino solo con l'uovo covato di notte in due:
l'album intero (69) è un traguardo di molti mesi. I regali tra voi due accorciano un po' (i doppioni dell'uno sono le mancanti dell'altro).

## Storia (tappa 24): la storia a capitoli

Otto capitoli, uno a settimana (`js/features/story.js`). Si comincia quando nasce il cucciolo; il capitolo n si apre a mezzanotte
(fuso della coppia) del giorno inizio + 7·(n−1), **e** solo se il capitolo prima è finito. Niente scadenze né punizioni: un capitolo
lasciato a metà aspetta, e quando lo finite il successivo si apre subito se la sua settimana è già arrivata (si recupera, ma uno alla volta).

Ogni capitolo: 3 passi fatti giocando normalmente (passeggiate, cucina, bagno, orto, cortile, xilofono, nanna…), almeno uno a testa.
Il premio si ritira una volta sola, da uno dei due, e vale per tutti e due:

| Capitolo | Zampette | Carta (set "La storia") |
|---|---|---|
| 1 La mappa strappata | 20 | rara |
| 2 Il bosco dei sussurri | 20 | rara |
| 3 Il lago delle lucciole | 25 | epica |
| 4 La panetteria incantata | 25 | epica |
| 5 Il mercato dei mille colori | 30 | epica |
| 6 La collina del vento | 30 | rarissima |
| 7 La grotta dei sogni | 35 | rarissima |
| 8 Il tesoro del nido | 60 | leggendaria |
| **Tutta la storia** | **245** (≈ 4 al giorno per 8 settimane) | 8 carte a testa |

In linea con le missioni della settimana (al massimo 33 a settimana): un capitolo vale come una settimana di missioni senza medaglia,
il finale un po' di più. Sul netto di una coppia tipica (~42 al giorno) è circa il +10% per due mesi, poi finisce.
Le carte della storia hanno `noPack`: non escono dalle bustine, non si creano con la polvere e l'unica copia non si regala
(l'album completo passa da 74 a 82 carte). Il "baule del tesoro" come arredo non c'è (in `js/features/home.js` non esiste
un oggetto così): il finale dà la carta leggendaria e le zampette.

## Giochiamo insieme (tappa 25): la torre di biscotti e il memory a due

Due giochi a turni, ognuno dal suo telefono (`js/features/insieme.js`). Le zampette arrivano solo a fine partita,
con un **tetto di 12 al giorno** per tutto il nido (gli stessi numeri dei minigiochi: corda 8, bolle 6), di cui al massimo
**4 dagli allenamenti** (da soli, o se ha giocato uno solo dei due). Mezzanotte della coppia, come le bustine.

| | In due | Allenamento |
|---|---|---|
| Torre | 1 zampetta ogni 3 biscotti, al massimo 6 a partita | 1 ogni 5 biscotti, al massimo 3 |
| Memory (8 coppie) | tutto il mazzo: 6 entro 10 turni, 5 entro 13, 4 entro 16, poi 3; a metà, 1 ogni 3 coppie | 3 entro 10 turni, 2 entro 14, poi 1; a metà niente |
| Record di coppia battuto | +2 (torre: se il vecchio era almeno 3) | — |

- Una coppia tipica fa 1-2 partite insieme al giorno: circa **+5-8 zampette**, al massimo 12 (circa +15% sul netto di ~42).
- Le prime **6 partite del giorno** (con almeno un biscotto o una coppia) fanno bene al cucciolo: umore +8 in due (+4 da soli),
  legame +2 a testa (+1), e un po' di esperienza a fine partita (6 a testa in due, 3 da soli), dentro il tetto giornaliero di
  life.js. Le mosse (`drop`, `flip`) e l'invito non danno esperienza (`noXp`), così niente esperienza a raffica.
- La torre: il biscotto oscilla tra x = 8 e x = 92 (mondo largo 100, piatto largo 44); quello che sporge si stacca;
  entro 1,6 dal centro è perfetto, e ogni 3 perfetti di fila il biscotto torna 3 più largo. L'oscillazione accelera con l'altezza
  (da 2 secondi a 0,95). Una coppia attenta arriva a 15-25 biscotti; 60 è il cielo (fine in festa).
- Tempi: l'invito vale 3 minuti; una partita ferma da 3 minuti si chiude da sola (con il premio di quello che c'è);
  dopo 40 secondi fermo, il turno lo può giocare l'altro.
- Prime volte nell'album: la prima torre insieme, 10 e 25 biscotti, il primo memory a due, il memory in 10 turni, il primo record di coppia.

## Livelli e sblocchi (tappa 27): si parte dalle basi e si cresce

Le funzioni si aprono con il **livello del nido** (`levelOf(s.life.nest)`: la somma dell'esperienza di tutti i cuccioli,
non si azzera mai, quindi un cucciolo nuovo dopo il matrimonio non richiude niente). La tabella è una sola, in
`js/features/levels.js` (`UNLOCKS`); quello che si apre resta aperto per sempre (`s.levels.open`).

| Livello del nido | Si apre | Quando arriva (coppia tipica) |
|---|---|---|
| 1 | la pappa, il bagnetto, la nanna, le coccole, la palla, la bacheca, l'armadio, il negozio (mercato e accessori), il calendario di coppia, il meteo vero, feste e missioni | subito |
| 2 | la cucina, la passeggiata al parco, la domanda del giorno (e i regali a sorpresa) | il primo giorno |
| 3 | le carte (bustina del giorno), le bolle di sapone, nascondino, la panetteria, il blackjack | il secondo giorno |
| 4 | la storia a capitoli, l'orto sul davanzale, arredare la casa, le foto ricordo | il terzo o quarto giorno |
| 5 | il cortile, giochiamo insieme, il piccolo xilofono, tira la corda, il lago (dopo tre passeggiate), il burraco (dopo una mano a blackjack) | 5-6 giorni |
| 6 | la palestra, il mercato dei fiori, i trucchi | ~una settimana |
| 7 | il trucco allo specchio | 10-13 giorni |
| 8 | la collina (dopo una passeggiata al lago), la Vetrina Rarità | ~2 settimane |
| 9 | le sfilate (dopo il primo trucco e con un accessorio nell'armadio) | 18-23 giorni |

- **Cose propedeutiche** (poche): il lago chiede anche 3 passeggiate fatte; la collina una passeggiata al lago; le sfilate
  un trucco allo specchio e un accessorio nell'armadio; il burraco una mano a blackjack (tappa 30: prima si impara il
  tavolo con il gioco più semplice). Si vede sempre cosa manca ("Manca: 2 passeggiate").
- **La curva** (life.js, invariata): livello = 1 + √(xp / 33). Con le sole cure di base (pappa, bagno, palla, coccole,
  cacche, nanna) una coppia fa già ~90 punti al giorno (misurato sul server di prova); con cucina, passeggiate, domanda del
  giorno e missioni arriva al tetto di ~120. Quindi liv. 2 il primo giorno, 5 in una settimana, 10 in 3-4 settimane, come
  prima. Un gioco leggero (~60 punti al giorno): liv. 5 in ~9 giorni, 9 in ~5 settimane.
- **Il server decide**: un'azione di una funzione chiusa viene rifiutata gentilmente ("La palestra si apre al livello 6 del
  nido.") prima di toccare lo stato; mai chiuse le azioni per tornare indietro (riportarlo a casa, smettere un gioco,
  scartare un regalo, struccarlo, rientrare dal cortile).
- **Sullo schermo**: le prossime 3 cose chiuse si vedono "in arrivo" con un lucchetto morbido (Liv. N); le altre chiuse
  restano nascoste fino a quando si avvicinano. La strada completa è nella scheda Crescita.
- **Nidi che c'erano già**: alla prima lettura del server si apre tutto ciò che risulta usato (prime volte dell'album,
  contatori, passeggiate per posto, stato dei moduli) più ciò che il livello attuale apre. Niente festa per quelle.
- **Storia**: comincia quando si apre (liv. 4). Il capitolo n arriva 7·(n−1) giorni dopo; con il gioco normale le funzioni
  dei suoi passi sono già aperte. Se una non lo è ancora, il passo accetta un'alternativa di base finché resta chiusa
  (es. capitolo 2, i trucchi: "Una carezza per il Custode").
- **Missioni**: non si propongono missioni di funzioni ancora chiuse (resta sempre una facile, una media e una in due).
- **Premi e collezioni**: i ritrovamenti per strada sono solo accessori finché la casa da arredare è chiusa; le carte-momento
  arrivate prima del raccoglitore si annunciano dopo lo sblocco; i segreti di un giorno solo al mercato dei fiori
  (8 marzo, 25 novembre) valgono anche al parco finché il mercato è chiuso. Le carte Novità arrivano dopo lo sblocco.
- Zampette: nessun cambiamento (ogni livello dà ancora 3 zampette + 2 ogni cinque livelli).

## Le carte (tappa 30): blackjack e burraco

Due giochi di carte con lui al tavolo (`js/features/blackjack.js`, `js/features/burraco.js`). **Le zampette non si puntano
e non si perdono mai**: al blackjack si gioca con fiches finte, al burraco con i punti della mano. Il blackjack non dà
zampette (è solo per giocare tra voi); il burraco dà un piccolo premio a chi gioca, con un tetto giornaliero (mezzanotte
della coppia, come le bustine).

**Blackjack: lui fa il banco** (livello 3 del nido).

| | |
|---|---|
| Regole | 4 mazzi, rimescolati quando ne restano meno di 52; il banco tira fino a 17 e sta su ogni 17 (anche con l'asso); blackjack 3:2 (arrotondato in su: 10 → 15); raddoppio sulle prime due carte; divisione una volta, di due carte uguali (gli assi divisi ricevono una carta a testa; 21 dopo una divisione paga 1:1). Alla europea: il banco prende la seconda carta quando tutti hanno finito e, se fa blackjack, si perde solo la puntata iniziale (raddoppi e divisioni tornano indietro). Vantaggio del banco: circa mezzo punto per cento, le fiches salgono e scendono |
| Fiches | **finte, solo per giocare**: 100 a testa quando ci si siede, puntate da 10 a 100 (fiches da 10, 20, 50). Non valgono niente, non diventano zampette e non si comprano. Restano finché il tavolo è aperto (chi si alza e torna ritrova le sue); finite, il banco ne ridà 100 subito, ogni volta |
| Zampette | nessuna: il blackjack è solo un minigioco da fare insieme |
| Il cucciolo | le prime 6 mani del giorno: umore +3 (+5 in due), legame +1, 2 punti di esperienza a testa (dentro il tetto di life.js); le mosse non danno esperienza |
| In due | ognuno dal suo telefono con la sua mano, nello stesso momento; il banco gioca quando tutti hanno finito. Dopo 20 secondi chi ha puntato può dare le carte senza l'altro; dopo 45 secondi fermo, l'altro può far giocare il banco; una mano ferma da 3 minuti la chiude il banco da solo; chi non fa niente da 10 minuti si alza (le puntate tornano) |

**Burraco: voi due e lui, in tre** (livello 5 del nido, dopo una mano a blackjack).

| | |
|---|---|
| Regole | burraco italiano classico, 108 carte: pesca dal tallone oppure prendi tutti gli scarti; tris e scale (l'asso sotto il 2 o sopra il re), al massimo una matta (jolly o pinella; un 2 al suo posto nella scala del suo seme non è matta); burraco = 7+ carte, pulito 200, sporco 100; pozzetto al volo o dopo lo scarto; per chiudere pozzetto, un burraco e l'ultimo scarto (+100); valori jolly 30, pinella 20, asso 15, K-8 10, 7-3 5; a fine mano le carte in mano in negativo, −100 senza pozzetto. Non si scarta la sola carta appena presa dagli scarti (salvo sia l'ultima); con il pozzetto preso e senza burraco si tengono almeno due carte |
| In tre | ognuno per sé, 11 carte e un pozzetto da 11 a testa (tallone di 41 carte); si siede chi invita, poi lui, poi l'altro; chi comincia cambia a ogni partita. In due (tu contro lui): stesse regole, tallone di 63 |
| Durata | una mano per partita: in tre circa 30-35 turni di voi due (15-17 a testa), 10-20 minuti. La mano finisce con la chiusura o quando finisce il tallone; rete di sicurezza: dopo 90 turni in tutto si contano i punti (prendendo sempre gli scarti il tallone non finirebbe mai) |
| Zampette | a fine mano 4 a testa, 6 a chi vince la mano: al massimo **8 al giorno a testa**. Una partita chiusa a metà o ferma da 3 giorni: niente premi né record |
| Il cucciolo | le prime 3 partite del giorno: umore +8 in tre (+6 in due), legame +2 e 8 punti di esperienza a testa |
| Record | record di coppia (la somma dei vostri due punteggi in tre), la mano migliore, le vittorie di ciascuno (anche le sue), le partite |

**Più cresce, più gioca bene** (l'età da `js/features/life.js`, fissata all'inizio della partita). Misurato contro un
"giocatore discreto" simulato (prende gli scarti quando gli servono, cala le combinazioni naturali, scarta la carta meno
legata alle altre), sempre le stesse 200 mani in due:

| Età | Come gioca | Vince | Scarto medio di punti |
|---|---|---|---|
| Neonato | goffo: mosse lecite quasi a caso, prende gli scarti di rado | ~5% | −640 |
| Cucciolo | cala tutto quello che può, prende gli scarti se la carta in cima gli serve | ~35% | −160 |
| Adolescente | tiene coppie e quasi-scale, usa le matte solo per un burraco o per scendere, non scarta carte che servono a chi viene dopo | ~52% | ±0 |
| Adulto | in più ricorda chi ha preso cosa dagli scarti, prende il mazzo quando conviene, chiude quando è avanti | ~55% | +30 |

In tre (120 mani) l'adolescente vince ~23% e l'adulto ~33% (un terzo è la parte giusta). Burraco si apre al livello 5,
quando il cucciolo ha 5-6 giorni: lo trovate da cucciolo, e cresce con voi; un cucciolo nuovo (dopo il matrimonio) riparte goffo.

**Effetto sull'economia**: solo il burraco dà zampette. Nei giorni in cui si gioca una partita: +8-12 per il nido, al
massimo +16 (8 + 8). Sulla media dei giorni, con qualche partita alla settimana, circa +4-6 al giorno sul netto di ~42
(+10-15%). Il blackjack non cambia l'economia.

## La ruota della fortuna (tappa 31)

Regole in `js/features/wheel.js`. Un giro al giorno a testa (mezzanotte della coppia). Lo spicchio lo decide il server con
un numero che dipende da giorno, persona e nido; gli spicchi sono grandi quanto la loro probabilità (su 100):

| Spicchio | Probabilità | Effetto |
|---|---|---|
| 3 zampette | 28% | |
| 5 zampette | 24% | |
| 8 zampette | 14% | |
| Un abbraccio | 12% | umore +10 e un po' di affetto per chi gira |
| Un biscotto | 10% | +1 biscotto in dispensa |
| 15 zampette | 7% | |
| Ancora un giro | 3% | un secondo giro quel giorno (senza questo spicchio: al massimo due giri) |
| 50 zampette | 2% | il premio grosso: in media una volta ogni ~7 settimane a testa |

**Effetto sull'economia**: 5,2 zampette in media al primo giro, ≈ 5,4 contando il giro in più: ≈ +11 al giorno per una
coppia che gira tutti e due (circa +25% sul netto di ~42), più qualche biscotto (≈ 1 ogni 5 giorni in due). È il premio di
ogni giorno, tutto l'anno. Il calendario dell'Avvento (2 zampette a porticina a testa) c'è solo dal 1° al 24 dicembre e
dal 2027: Nido arriva il 25 dicembre 2026, quando le porticine sarebbero già finite. L'albero e il regalo sotto
l'albero del 25 e 26 dicembre ci sono sempre.
