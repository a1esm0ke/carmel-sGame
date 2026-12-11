// La musica di sottofondo (js/music.js): le note stanno nelle battute, i brani girano, la regia accende e spegne.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TUNES, parseBar, freq, compile, createMusic } from '../js/music.js';

test('ogni battuta dura giusta, ogni nota esiste ed è in una zona comoda', () => {
  assert.equal(Math.round(freq('A4')), 440);
  assert.equal(Math.round(freq('C5')), 523);
  for (const [name, t] of Object.entries(TUNES)) {
    for (const sec of new Set(t.form)) {
      assert.equal(t.lead[sec].length, t.chords[sec].length, `${name} ${sec}: melodia e accordi`);
      t.lead[sec].forEach((bar, i) => {
        const n = parseBar(bar), sum = n.reduce((a, x) => a + x.d, 0);
        assert.equal(sum, t.beats, `${name} ${sec}${i + 1}: ${sum} ottavi invece di ${t.beats}`);
        for (const x of n) if (x.n) { const f = freq(x.n); assert.ok(f > 400 && f < 1400, `${name} ${sec}${i + 1}: ${x.n}`); }
      });
    }
    const bars = compile(t), sec = bars.length * t.beats * 30 / t.bpm;
    assert.ok(sec > 45, `${name}: ${sec.toFixed(0)} secondi prima di ripetersi`);
    for (const b of bars) for (const x of [...b.lead, ...b.arp, ...b.bass]) assert.ok(x.f > 60 && x.f < 1800 && x.at >= 0 && x.at < t.beats && x.d > 0, `${name}: ${JSON.stringify(x)}`);
  }
});

test('la regia: parte solo se accesa, cambia brano, tace quando un gioco ha la sua musica', (tc) => {
  tc.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  const param = () => ({ value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {} });
  let notes = 0;
  const node = () => ({ gain: param(), frequency: param(), connect(x) { return x; }, disconnect() {}, start() { notes++; }, stop() {}, setPeriodicWave() {} });
  const ac = { state: 'running', currentTime: 0, sampleRate: 8000, destination: {}, createGain: node, createOscillator: node, createBufferSource: node, createBiquadFilter: node,
    createBuffer: (c, n) => ({ getChannelData: () => new Float32Array(n) }), createPeriodicWave: () => ({}) };
  const m = createMusic({ context: () => ac, destination: (c) => c.destination });
  m.scene('casa');
  assert.equal(m.playing, null, 'spenta di partenza');
  m.enable(true);
  assert.equal(m.playing, 'casa');
  assert.ok(notes > 10);
  const n0 = notes;
  for (let i = 0; i < 20; i++) { ac.currentTime += 0.35; tc.mock.timers.tick(350); }
  assert.ok(notes > n0, 'va avanti');
  m.scene('notte'); assert.equal(m.playing, 'notte');
  m.hold('sfilata', true); assert.equal(m.playing, null);
  m.hold('sfilata', false); assert.equal(m.playing, 'notte');
  m.volume(0); assert.equal(m.playing, null, 'a zero non consuma niente');
  m.volume(0.5); assert.equal(m.playing, 'notte');
  m.enable(false); assert.equal(m.playing, null);
  ac.state = 'interrupted'; m.enable(true); assert.equal(m.playing, null, 'su iPhone aspetta il tocco');
});
