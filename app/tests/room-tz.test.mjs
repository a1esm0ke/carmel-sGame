// La stanza si disegna con l'ora della coppia (s.tz), non con quella del telefono (tappa 21).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../js/art.js';

// 12:00 UTC del 15 gennaio: a Roma è giorno (13:00), a Tokyo è notte (21:00), a Los Angeles mattina presto (4:00).
const noonUTC = Date.UTC(2026, 0, 15, 12, 0);

test('cielo e lampada seguono il fuso dato, non quello del telefono', () => {
  assert.equal(A.lampOnAt(noonUTC, 'Europe/Rome'), false);
  assert.equal(A.lampOnAt(noonUTC, 'Asia/Tokyo'), true);
  assert.equal(A.lampOnAt(noonUTC, 'America/Los_Angeles'), true);
  const rome = A.roomMarkup(noonUTC, { tz: 'Europe/Rome' });
  const tokyo = A.roomMarkup(noonUTC, { tz: 'Asia/Tokyo' });
  assert.ok(rome.includes('#8fd0ff'), 'a Roma il cielo è di giorno');
  assert.ok(tokyo.includes('#171437'), 'a Tokyo il cielo è di notte');
  assert.ok(!tokyo.includes('undefined') && !rome.includes('undefined'));
});

test('la stagione (decorazioni di dicembre) segue il mese del fuso', () => {
  // 30 novembre 23:30 UTC = 1 dicembre a Tokyo, ancora novembre a Los Angeles
  const t = Date.UTC(2026, 10, 30, 23, 30);
  assert.ok(A.roomMarkup(t, { tz: 'Asia/Tokyo' }).includes('class="bulb"'));
  assert.ok(!A.roomMarkup(t, { tz: 'America/Los_Angeles' }).includes('class="bulb"'));
});

test('l\'orologio da parete segna l\'ora del fuso', () => {
  const t = Date.UTC(2026, 0, 15, 12, 30);
  const rome = A.itemMarkup('orologio', { now: t, tz: 'Europe/Rome' });   // 13:30
  const tokyo = A.itemMarkup('orologio', { now: t, tz: 'Asia/Tokyo' });   // 21:30
  assert.ok(rome.includes(`rotate(${((13.5 % 12) / 12 * 360).toFixed(1)})`));
  assert.ok(tokyo.includes(`rotate(${((21.5 % 12) / 12 * 360).toFixed(1)})`));
  assert.ok(rome.includes('rotate(180.0)')); // la lancetta dei minuti sulle 30
});
