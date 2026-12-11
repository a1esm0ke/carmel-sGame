// La musica di sottofondo: brani originali scritti per Nido, in stile console portatile a 8 bit (due voci "a impulso",
// un basso a triangolo e un po' di fruscio per il ritmo). Niente file audio: le note le suona il telefono con Web Audio.
//
// Un brano = { bpm, beats (ottavi per battuta), lead, chords, form, … }. lead e chords sono divisi in sezioni (a, b…),
// una battuta per voce: "E5:1.5 G5:.5 _:2" = nota:durata in ottavi (_ è una pausa). Arpeggio, basso e ritmo nascono
// dagli accordi. form = l'ordine delle sezioni; poi si ricomincia da capo.
//
// createMusic({ context, destination }) → { scene(nome), volume(0..1), enable(bool), hold(chi, bool), stop() }.
// Le note si mettono in coda un secondo alla volta (LOOKAHEAD): costa pochissimo anche a telefono fermo.

const A4 = 440, STEP = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
export function freq(n) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(n);
  if (!m) throw new Error(`nota sconosciuta: ${n}`);
  return A4 * 2 ** ((STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] - 4) * 12) / 12);
}
// "E5:1.5 G5:.5 _:2" → [{ n: 'E5' | null, d }]
export const parseBar = (bar) => bar.trim().split(/\s+/).map(x => {
  const [n, d] = x.split(':');
  return { n: n === '_' ? null : n, d: d === undefined ? 1 : +d };
});
// Gli accordi, dal basso: fondamentale, terza, quinta, ottava.
const CHORDS = {
  C: ['C', 'E', 'G'], Dm: ['D', 'F', 'A'], Em: ['E', 'G', 'B'], F: ['F', 'A', 'C'], G: ['G', 'B', 'D'], Am: ['A', 'C', 'E'],
  D: ['D', 'F#', 'A'], A: ['A', 'C#', 'E'], Bm: ['B', 'D', 'F#'], Bb: ['Bb', 'D', 'F'], Gm: ['G', 'Bb', 'D'],
};
export const chordNotes = (c, oct) => {
  const t = CHORDS[c];
  if (!t) throw new Error(`accordo sconosciuto: ${c}`);
  let last = -1e9, o = oct;
  return [...t, t[0]].map(k => { let f = freq(k + o); while (f <= last) f = freq(k + ++o); last = f; return f; });
};

export const TUNES = {
  // In casa: allegro e tranquillo, in do.
  casa: {
    bpm: 112, beats: 8, wave: 'pulse25', arp: [0, 2, 1, 2, 3, 2, 1, 2], bass: 'salta', drums: true,
    chords: {
      a: ['C', 'Am', 'F', 'G', 'C', 'Em', 'F G', 'C'],
      b: ['Am', 'F', 'C', 'G', 'Am', 'D', 'G', 'F G'],
    },
    lead: {
      a: ['E5:1.5 G5:.5 E5 C5 D5 E5 G5:2', 'A5:1.5 G5:.5 E5:2 C5 D5 E5:2', 'F5 A5 C6:2 A5 G5 F5:2', 'G5:3 D5 B4:2 _:2',
        'E5:1.5 G5:.5 E5 C5 E5 G5 C6:2', 'B5:1.5 G5:.5 E5:2 G5 F5 E5:2', 'F5 E5 D5 F5 E5 D5 B4:2', 'C5:4 _:4'],
      b: ['C6:2 B5 A5 E5:2 A5:2', 'A5 G5 F5:2 C5:2 F5:2', 'G5:1.5 E5:.5 C5:2 E5:2 G5:2', 'D5:3 E5 F5:2 D5:2',
        'C6:2 B5 A5 E5 G5 A5:2', 'F#5:2 A5 D6 C6 A5 F#5:2', 'G5:2 B5:2 D6:2 B5:2', 'A5 G5 F5 D5 B4:2 _:2'],
    },
    form: 'aaba',
  },
  // In cortile: più svelto, all'aria aperta, in sol.
  cortile: {
    bpm: 126, beats: 8, wave: 'pulse50', arp: [0, 1, 2, 1, 3, 1, 2, 1], bass: 'marcia', drums: true,
    chords: {
      a: ['G', 'C', 'G', 'D', 'G', 'C', 'D', 'G'],
      b: ['Em', 'Bm', 'C', 'G', 'Em', 'A', 'C', 'D'],
    },
    lead: {
      a: ['D5 G5 B5 G5 A5 B5 G5:2', 'E5 G5 C6:2 B5 A5 G5:2', 'B5 D6 B5 G5 D5:2 G5:2', 'F#5 A5 G5 F#5 D5:2 _:2',
        'D5 G5 B5 G5 A5 B5 D6:2', 'C6 B5 A5 G5 E5:2 G5:2', 'F#5 E5 D5 F#5 A5:2 C6:2', 'B5 A5 G5:2 _:4'],
      b: ['E5:2 G5 B5 B5:2 A5 G5', 'F#5:2 D5 F#5 B5:4', 'C6:2 B5 A5 G5:2 E5:2', 'D5:2 G5:2 B5:2 _:2',
        'E5:2 G5 B5 E6:2 D6 B5', 'C#6:2 A5:2 E5:2 A5:2', 'C6 B5 A5 G5 E5:2 G5:2', 'A5:2 F#5:2 D5:2 _:2'],
    },
    form: 'aabab',
  },
  // Di notte, o quando dorme: una ninna nanna lenta in tre quarti, in fa.
  notte: {
    bpm: 84, beats: 6, wave: 'triangle', arp: [0, 1, 2, 3, 2, 1], bass: 'lungo', drums: false, soft: true,
    chords: {
      a: ['F', 'Dm', 'Bb', 'C', 'F', 'Am', 'Bb C', 'F'],
      b: ['Bb', 'F', 'Gm', 'C', 'Bb', 'Am', 'Gm C', 'F'],
    },
    lead: {
      a: ['A5:3 G5 F5:2', 'D5:3 F5 A5:2', 'Bb5:3 A5 G5:2', 'G5:4 _:2', 'C6:3 Bb5 A5:2', 'E5:3 G5 C6:2', 'Bb5:2 A5 G5 E5:2', 'F5:5 _'],
      b: ['D5:2 F5:2 Bb5:2', 'A5:4 F5:2', 'G5:2 Bb5:2 D6:2', 'C6:4 _:2', 'Bb5:2 A5:2 G5:2', 'A5:2 E5:2 C5:2', 'D5:2 G5 F5 E5:2', 'F5:5 _'],
    },
    form: 'aab',
  },
};

// Tutto il brano come elenco di battute: { lead: [{ f, at, d }], arp: […], bass: […], drums: [{ at, k }] } (at e d in ottavi).
export function compile(tune) {
  const out = [];
  for (const sec of tune.form) tune.lead[sec].forEach((bar, i) => {
    const B = tune.beats, ch = tune.chords[sec][i].split(' '), span = B / ch.length;
    const b = { lead: [], arp: [], bass: [], drums: [] };
    let at = 0;
    for (const { n, d } of parseBar(bar)) { if (n) b.lead.push({ f: freq(n), at, d: d * 0.92 }); at += d; }
    for (let k = 0; k < B; k++) b.arp.push({ f: chordNotes(ch[Math.floor(k / span)], 4)[tune.arp[k]], at: k, d: 0.8 });
    ch.forEach((c, j) => {
      const [r, , q] = chordNotes(c, 2), s = j * span;
      if (tune.bass === 'lungo') b.bass.push({ f: r, at: s, d: span * 0.95 });
      else for (let k = 0; k < span; k += 2) {
        b.bass.push({ f: (k / 2) % 2 ? q : r, at: s + k, d: tune.bass === 'marcia' ? 0.9 : 1.5 });
      }
    });
    if (tune.drums) for (let k = 0; k < B; k++) b.drums.push({ at: k, k: k % 8 === 0 ? 'cassa' : k % 8 === 4 ? 'rullo' : 'piatto' });
    out.push(b);
  });
  return out;
}

const LOOKAHEAD = 1.1, EVERY = 350, FADE = 1.2;
const LEVEL = { lead: 0.05, arp: 0.016, bass: 0.085, cassa: 0.11, rullo: 0.03, piatto: 0.009 };

export function createMusic({ context, destination }) {
  let on = false, want = null, vol = 0.5, cur = null, timer = 0;
  const holds = new Set(), cache = {};
  let noise = null, waves = null, master = null;

  const setup = (ac) => {
    if (master) return;
    master = ac.createGain();
    master.gain.value = vol;
    master.connect(destination(ac));
    const n = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.3), ac.sampleRate), d = n.getChannelData(0);
    let x = 1; // un rumore sempre uguale, come nelle vecchie console
    for (let i = 0; i < d.length; i++) { x = (x * 16807) % 2147483647; d[i] = (x / 2147483647) * 2 - 1; }
    noise = n;
    const pulse = (duty) => {
      const re = new Float32Array(24), im = new Float32Array(24);
      for (let k = 1; k < 24; k++) re[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
      return ac.createPeriodicWave(re, im);
    };
    waves = { pulse25: pulse(0.25), pulse50: pulse(0.5) };
  };
  const tone = (ac, out, wave, f, t, d, v, soft) => {
    const o = ac.createOscillator(), g = ac.createGain();
    if (waves[wave]) o.setPeriodicWave(waves[wave]); else o.type = wave;
    o.frequency.value = f;
    const a = soft ? 0.05 : 0.012, end = t + Math.max(0.06, d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.linearRampToValueAtTime(v * 0.6, t + Math.max(a + 0.01, d * 0.5));
    g.gain.linearRampToValueAtTime(0.0001, end);
    o.connect(g).connect(out);
    o.start(t); o.stop(end + 0.02);
  };
  const hit = (ac, out, kind, t) => {
    if (kind === 'cassa') {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.1);
      g.gain.setValueAtTime(LEVEL.cassa, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
      o.connect(g).connect(out); o.start(t); o.stop(t + 0.15);
      return;
    }
    const s = ac.createBufferSource(), h = ac.createBiquadFilter(), g = ac.createGain(), d = kind === 'rullo' ? 0.1 : 0.035;
    s.buffer = noise; h.type = 'highpass'; h.frequency.value = kind === 'rullo' ? 1800 : 6500;
    g.gain.setValueAtTime(LEVEL[kind], t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(h).connect(g).connect(out); s.start(t); s.stop(t + d + 0.02);
  };
  const playBar = (ac, p, bar, t0) => {
    const e = 30 / p.tune.bpm, m = p.tune.soft ? 1.5 : 1; // la durata di un ottavo
    for (const n of bar.lead) tone(ac, p.out, p.tune.wave, n.f, t0 + n.at * e, n.d * e, LEVEL.lead * m, p.tune.soft);
    for (const n of bar.arp) tone(ac, p.out, p.tune.soft ? 'triangle' : 'pulse50', n.f, t0 + n.at * e, n.d * e, LEVEL.arp * m, p.tune.soft);
    for (const n of bar.bass) tone(ac, p.out, 'triangle', n.f, t0 + n.at * e, n.d * e, LEVEL.bass * (p.tune.soft ? 0.7 : 1), p.tune.soft);
    for (const h of bar.drums) hit(ac, p.out, h.k, t0 + h.at * e);
  };
  const fadeOut = (p, ac, sec = FADE) => {
    const t = ac.currentTime;
    p.out.gain.cancelScheduledValues(t); p.out.gain.setValueAtTime(p.out.gain.value, t); p.out.gain.linearRampToValueAtTime(0.0001, t + sec);
    setTimeout(() => { try { p.out.disconnect(); } catch { /* già staccato */ } }, sec * 1000 + 200);
  };
  const tick = () => {
    const ac = context();
    if (!ac || ac.state !== 'running') return; // su iPhone parte al primo tocco
    const name = on && !holds.size && vol > 0 && TUNES[want] ? want : null;
    if (cur && cur.name !== name) { fadeOut(cur, ac, name ? FADE : 0.35); cur = null; }
    if (!name) return;
    setup(ac);
    if (!cur) {
      const out = ac.createGain(), t = ac.currentTime;
      out.gain.setValueAtTime(0.0001, t); out.gain.linearRampToValueAtTime(1, t + FADE);
      out.connect(master);
      cur = { name, tune: TUNES[name], bars: cache[name] = cache[name] || compile(TUNES[name]), i: 0, next: t + 0.15, out };
    }
    if (cur.next < ac.currentTime) cur.next = ac.currentTime + 0.1; // l'app è rimasta ferma: si riprende da adesso
    while (cur.next < ac.currentTime + LOOKAHEAD) {
      playBar(ac, cur, cur.bars[cur.i % cur.bars.length], cur.next);
      cur.next += cur.tune.beats * 30 / cur.tune.bpm;
      cur.i++;
    }
  };
  const run = () => {
    const need = on && want && !holds.size;
    if (need && !timer) timer = setInterval(tick, EVERY);
    if (!need && timer) { clearInterval(timer); timer = 0; }
    tick();
  };
  return {
    scene(name) { if (name !== want) { want = name; run(); } },
    enable(v) { if (!!v !== on) { on = !!v; run(); } },
    volume(v) { vol = Math.max(0, Math.min(1, +v || 0)); if (master) master.gain.setTargetAtTime(vol, context().currentTime, 0.05); run(); },
    // una funzione con la sua musica (la sfilata, lo xilofono) fa tacere questa finché serve
    hold(who, v) { if (v) holds.add(who); else holds.delete(who); run(); },
    kick: tick,
    get playing() { return cur ? cur.name : null; },
  };
}
