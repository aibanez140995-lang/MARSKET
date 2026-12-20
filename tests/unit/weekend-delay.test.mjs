import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const gamPath = path.resolve(process.cwd(), 'js/gamification.js');
const gamSrc = fs.readFileSync(gamPath, 'utf8');

function loadGamification() {
    const sandbox = {
        console,
        Intl,
        Date,
        Math,
        Number,
        String,
        Boolean,
        Array,
        Object,
        Set,
        Map,
        RegExp,
        state: { data: { config: {}, companies: {} } }
    };
    vm.createContext(sandbox);
    vm.runInContext(gamSrc + '\nthis.gamification = gamification;', sandbox);
    return sandbox.gamification;
}

const g = loadGamification();
const HOUR = 3600000;

test('computeEffectiveDelayMs: mismo día entre semana (10 h reales = 10 h efectivas)', () => {
    const start = g._parseMadridIsoToMs('2026-12-16T08:00:00'); // Miércoles
    const end = g._parseMadridIsoToMs('2026-12-16T18:00:00');
    assert.equal(g.computeEffectiveDelayMs(start, end), 10 * HOUR);
});

test('computeEffectiveDelayMs: viernes 23:59 -> sábado 23:59 = 12 h efectivas', () => {
    const start = g._parseMadridIsoToMs('2026-12-18T23:59:59'); // Viernes
    const end = g._parseMadridIsoToMs('2026-12-19T23:59:59');   // Sábado
    assert.equal(Math.round(g.computeEffectiveDelayMs(start, end) / HOUR), 12);
});

test('computeEffectiveDelayMs: viernes 23:59 -> domingo 23:59 = 24 h efectivas', () => {
    const start = g._parseMadridIsoToMs('2026-12-18T23:59:59'); // Viernes
    const end = g._parseMadridIsoToMs('2026-12-20T23:59:59');   // Domingo
    assert.equal(Math.round(g.computeEffectiveDelayMs(start, end) / HOUR), 24);
});

test('computeEffectiveDelayMs: viernes 23:59 -> lunes 23:59 = 48 h efectivas', () => {
    const start = g._parseMadridIsoToMs('2026-12-18T23:59:59'); // Viernes
    const end = g._parseMadridIsoToMs('2026-12-21T23:59:59');   // Lunes
    assert.equal(Math.round(g.computeEffectiveDelayMs(start, end) / HOUR), 48);
});

test('computeEffectiveDelayMs: dos fines de semana consecutivos', () => {
    const start = g._parseMadridIsoToMs('2026-12-18T00:00:00'); // Viernes
    const end = g._parseMadridIsoToMs('2026-12-28T00:00:00');   // Lunes (+10 días reales: 6 lab + 4 finde = 8 d ef.)
    assert.equal(Math.round(g.computeEffectiveDelayMs(start, end) / HOUR), 8 * 24);
});

test('computeEffectiveDelayMs: cero o negativo devuelve 0', () => {
    const ts = g._parseMadridIsoToMs('2026-12-18T12:00:00');
    assert.equal(g.computeEffectiveDelayMs(ts, ts), 0);
    assert.equal(g.computeEffectiveDelayMs(ts + HOUR, ts), 0);
});

test('subtractEffectiveHoursMs: inversa exacta de 48 h desde lunes', () => {
    const monday = g._parseMadridIsoToMs('2026-12-21T23:59:59');
    const cutoff = g.subtractEffectiveHoursMs(monday, 48);
    assert.equal(Math.round(g.computeEffectiveDelayMs(cutoff, monday) / HOUR), 48);
});

test('formatEffectiveDelayLabel: formato legible', () => {
    assert.equal(g.formatEffectiveDelayLabel(0), '0 h');
    assert.equal(g.formatEffectiveDelayLabel(12 * HOUR), '12 h');
    assert.equal(g.formatEffectiveDelayLabel(24 * HOUR), '1 d');
    assert.equal(g.formatEffectiveDelayLabel(30 * HOUR), '1 d 6 h');
    assert.equal(g.formatEffectiveDelayLabel(48 * HOUR), '2 d');
});
