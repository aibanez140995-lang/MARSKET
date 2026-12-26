// tests/unit/duels-engine.test.mjs
// Pruebas unitarias del Sub-bloque A de Duelos Generales de Fase III (config, flags, medallas EXC_06/EXC_07, state.migrate y helpers).

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

test('Duelos: config por defecto, flag duels apagado y EXC_06/EXC_07 condicionales a requiresFeature', () => {
    const ctx = createMarsketContext();
    const { FEATURE_FLAGS_DEFAULT, DUEL_WINDOWS_DEFAULT, DUEL_REWARDS_DEF, DUEL_BONUS_RULES, ACHIEVEMENTS_DEF, gamification } = ctx;

    assert.equal(FEATURE_FLAGS_DEFAULT.duels, 'off');
    assert.ok(gamification.IMPLEMENTED_FEATURES.includes('duels'));

    assert.equal(DUEL_WINDOWS_DEFAULT.length, 3);
    assert.equal(DUEL_WINDOWS_DEFAULT[0].themeKey, 'engineering');
    assert.equal(DUEL_WINDOWS_DEFAULT[1].themeKey, 'commercial');
    assert.equal(DUEL_WINDOWS_DEFAULT[2].optional, true);
    assert.equal(DUEL_WINDOWS_DEFAULT[2].enabled, false);

    assert.deepEqual([...DUEL_REWARDS_DEF.prizeEurV], [60, 40, 25, 15, 0, 0, 0, 0]);
    assert.deepEqual([...DUEL_REWARDS_DEF.stockDeltaPct], [6, 4, 2, 1, 0, 0, -2, -4]);
    assert.deepEqual([...DUEL_REWARDS_DEF.movement], ['UP', 'UP', 'STAY', 'STAY', 'STAY', 'STAY', 'DOWN', 'DOWN']);
    assert.equal(DUEL_BONUS_RULES.maxBonusPts, 4);
    assert.equal(DUEL_BONUS_RULES.minB2bPriceEurV, 10);
    assert.equal(DUEL_BONUS_RULES.f3DeliverableKeys.length, 6);
    assert.equal(DUEL_BONUS_RULES.f4DeliverableKeys.length, 6);

    const exc06 = ACHIEVEMENTS_DEF.find(a => a.code === 'EXC_06');
    const exc07 = ACHIEVEMENTS_DEF.find(a => a.code === 'EXC_07');
    assert.ok(exc06 && exc07);
    assert.equal(exc06.stealable, true);
    assert.equal(exc07.stealable, true);
    assert.equal(exc06.requiresFeature, 'duels');
    assert.equal(exc07.requiresFeature, 'duels');

    const coReal = { id: 'co_a01', classGroup: 'A', isTestCompany: false };
    const coTest = { id: 'sandbox_master', classGroup: 'TEST', isTestCompany: true };

    const activeOff = gamification.getActiveAchievementsDef({ featureFlags: { medals: 'all', duels: 'off' } }, coReal, coReal.id).map(a => a.code);
    assert.ok(!activeOff.includes('EXC_06') && !activeOff.includes('EXC_07'));

    const activeTestForReal = gamification.getActiveAchievementsDef({ featureFlags: { medals: 'all', duels: 'test' } }, coReal, coReal.id).map(a => a.code);
    assert.ok(!activeTestForReal.includes('EXC_06') && !activeTestForReal.includes('EXC_07'));

    const activeTestForSandbox = gamification.getActiveAchievementsDef({ featureFlags: { medals: 'all', duels: 'test' } }, coTest, coTest.id).map(a => a.code);
    assert.ok(activeTestForSandbox.includes('EXC_06') && activeTestForSandbox.includes('EXC_07'));

    const activeAll = gamification.getActiveAchievementsDef({ featureFlags: { medals: 'all', duels: 'all' } }, coReal, coReal.id).map(a => a.code);
    assert.ok(activeAll.includes('EXC_06') && activeAll.includes('EXC_07'));
});

test('Duelos: helpers puros de estado efectivo, formato ΔIGE, ámbito y siguiente paso', () => {
    const ctx = createMarsketContext();
    const { gamification } = ctx;

    assert.equal(gamification.getDuelScopeKeyForCompany({ classGroup: 'TEST', isTestCompany: true }), 'test');
    assert.equal(gamification.getDuelScopeKeyForCompany({ classGroup: 'A', isTestCompany: false }), 'promo');
    assert.equal(gamification.getDuelDivisionLabel(1), 'División 1');
    assert.equal(gamification.getDuelDivisionLabel(8), 'División 8');

    assert.equal(gamification.formatSignedDeltaIge(3.24), '+3,2');
    assert.equal(gamification.formatSignedDeltaIge(-1.26), '-1,3');
    assert.equal(gamification.formatSignedDeltaIge(0), '0,0');
    assert.equal(gamification.formatSignedDeltaIge(-0.01), '0,0');

    const nowMs = Date.parse('2027-03-02T10:00:00+01:00');
    assert.equal(gamification.getDuelWindowEffectiveStatus({ status: 'OPEN', endsAt: '2027-03-01T23:59:00+01:00' }, nowMs), 'PENDING_SETTLEMENT');
    assert.equal(gamification.getDuelWindowEffectiveStatus({ status: 'OPEN', endsAt: '2027-03-05T23:59:00+01:00' }, nowMs), 'OPEN');
    assert.equal(gamification.getDuelWindowEffectiveStatus({ status: 'SETTLED', endsAt: '2027-03-01T23:59:00+01:00' }, nowMs), 'SETTLED');

    // Zona horaria explícita Europe/Madrid (CET UTC+1 en febrero, CEST UTC+2 en abril)
    assert.equal(gamification.parseDuelMadridMs('2027-02-15T08:00'), Date.parse('2027-02-15T07:00:00Z'));
    assert.equal(gamification.parseDuelMadridMs('2027-04-15T08:00'), Date.parse('2027-04-15T06:00:00Z'));
    assert.equal(gamification.getDuelWindowEffectiveStatus({ status: 'OPEN', endsAt: '2027-02-15T08:00' }, Date.parse('2027-02-15T06:59:59Z')), 'OPEN');
    assert.equal(gamification.getDuelWindowEffectiveStatus({ status: 'OPEN', endsAt: '2027-02-15T08:00' }, Date.parse('2027-02-15T07:00:00Z')), 'PENDING_SETTLEMENT');

    assert.match(gamification.getDuelBonusNextStepHint('engineering', { flightsPts: 1, efficiencyPts: 0 }), /vuelo/i);
    assert.match(gamification.getDuelBonusNextStepHint('commercial', { b2bPts: 0, deliverablesPts: 0 }), /B2B/i);
    assert.match(gamification.getDuelBonusNextStepHint('final_sprint', { mktOrOrbitaPts: 2, deliverablesPts: 1 }), /Fase IV/i);
});

test('Duelos: state.migrate normaliza scopes estancos, duelWindows y co.duelWins sin romper Object.seal(state)', () => {
    const ctx = createMarsketContext();
    const { state } = ctx;
    Object.seal(state);

    state.data = {
        config: { featureFlags: { medals: 'all', duels: 'invalid_mode' } },
        companies: { co_a: { name: 'Alpha', classGroup: 'A', duelWins: -3 } }
    };
    state.data = state.migrate(state.data);

    assert.equal(state.data.config.featureFlags.duels, 'off');
    assert.equal(state.data.config.duelWindows.length, 3);
    assert.deepEqual(JSON.parse(JSON.stringify(state.data.duels.scopes.promo)), { activeWindowId: null, windows: [] });
    assert.deepEqual(JSON.parse(JSON.stringify(state.data.duels.scopes.test)), { activeWindowId: null, windows: [] });
    assert.equal(state.data.companies.co_a.duelWins, 0);
    assert.equal(typeof state.saveDuelConfig, 'function');
    assert.equal(typeof state.openDuelWindow, 'function');
    assert.equal(typeof state.closeDuelWindow, 'function');
    assert.equal(typeof state.extendDuelWindow, 'function');
    assert.equal(typeof state.resetTestDuels, 'function');
});

test('Duelos: assets EXC_06 y EXC_07 existen en disco y están en deploy-cdmon.mjs', () => {
    const deploySrc = fs.readFileSync(path.join(ROOT_DIR, 'tools', 'deploy-cdmon.mjs'), 'utf8');
    for (const rel of ['assets/medals/EXC_06.jpg', 'assets/medals/EXC_07.jpg']) {
        const full = path.join(ROOT_DIR, rel);
        assert.ok(fs.existsSync(full), `Falta asset ${rel}`);
        assert.ok(fs.statSync(full).size > 10000, `Asset demasiado pequeño: ${rel}`);
        assert.ok(deploySrc.includes(`'${rel}'`), `Falta ${rel} en tools/deploy-cdmon.mjs`);
    }
});
