import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

test('Sub-bloque C: catálogo de 8 desafíos, 3 presets y normalización bonusChallengeIds', () => {
    const ctx = createMarsketContext();
    const { DUEL_GROUP_SIZE, DUEL_CHALLENGES_CATALOG, DUEL_CHALLENGE_PRESETS, gamification, state } = ctx;

    assert.equal(DUEL_GROUP_SIZE, 8);
    assert.equal(DUEL_CHALLENGES_CATALOG.length, 8);
    assert.deepEqual([...DUEL_CHALLENGE_PRESETS.engineering.ids], ['f3_flights', 'eff_boost']);
    assert.deepEqual([...DUEL_CHALLENGE_PRESETS.commercial.ids], ['b2b_trade', 'deliverables_on_time']);
    assert.deepEqual([...DUEL_CHALLENGE_PRESETS.final_sprint.ids], ['mkt_or_orbita', 'deliverables_on_time']);

    // state.migrate sanea IDs inválidos o duplicados y garantiza 2 distintos
    const migrated = state.migrate({
        config: {
            duelWindows: [
                { id: 'w1', opensAt: '2027-02-15T08:00', endsAt: '2027-03-01T23:59', bonusChallengeIds: ['ai_prompts', 'ai_prompts', 'fake_id'] },
                { id: 'w2', opensAt: '2027-03-15T08:00', endsAt: '2027-03-31T23:59', bonusChallengeIds: ['finance_discipline', 'workshop_ops'] }
            ]
        }
    });
    assert.equal(migrated.config.duelWindows[0].bonusChallengeIds.length, 2);
    assert.equal(migrated.config.duelWindows[0].bonusChallengeIds[0], 'ai_prompts');
    assert.notEqual(migrated.config.duelWindows[0].bonusChallengeIds[0], migrated.config.duelWindows[0].bonusChallengeIds[1]);
    assert.deepEqual([...migrated.config.duelWindows[1].bonusChallengeIds], ['finance_discipline', 'workshop_ops']);

    // Hints dinámicos para los nuevos desafíos
    assert.match(gamification.getDuelBonusNextStepHint('engineering', { byChallenge: { ai_prompts: 0, workshop_ops: 0 } }, ['ai_prompts', 'workshop_ops']), /IA/i);
    assert.match(gamification.getDuelBonusNextStepHint('engineering', { byChallenge: { ai_prompts: 2, workshop_ops: 0 } }, ['ai_prompts', 'workshop_ops']), /Taller/i);
    assert.match(gamification.getDuelBonusNextStepHint('engineering', { byChallenge: { finance_discipline: 0, workshop_ops: 2 } }, ['finance_discipline', 'workshop_ops']), /saldo libre/i);

    // Etiquetas de premios dinámicas según tamaño real
    assert.equal(gamification.getDuelPrizesLabelForGroupSize(8, 8), '1.º +60 · 2.º +40 · 3.º +25 · 4.º +15 €v');
    assert.equal(gamification.getDuelPrizesLabelForGroupSize(4, 8), '1.º +60 · 2.º +40 €v');
    assert.equal(gamification.getDuelPrizesLabelForGroupSize(4, 4), '1.º +50 · 2.º +25 €v');
});

test('Sub-bloque C: contratos PHP de IGE puro (sin suavizado), TEST sin bots, K↔K exacto y anti-exploit finance_discipline', () => {
    const php = fs.readFileSync('api/gamification.php', 'utf8');
    const apiIdx = fs.readFileSync('api/index.php', 'utf8');

    // Suavizado anti-monoclase eliminado
    assert.equal(php.includes('heavyCls'), false, 'No debe quedar suavizado anti-monoclase');
    assert.ok(php.includes('$groupSize = 8;'));
    assert.ok(php.includes('prizeEurV') && php.includes('60.0, 40.0, 25.0, 15.0'));
    assert.ok(php.includes('6.0, 4.0, 2.0, 1.0, 0.0, 0.0, -2.0, -4.0'));
    // TEST sin bots artificiales cuando N >= 2
    assert.ok(php.includes('if ($isTestScope)'));
    assert.ok(php.includes('if (count($memberIds) === 1)'));
    // Emparejamiento exacto simétrico K = min(UP_{d+1}, DOWN_d) salvando peor/mejor puesto primero
    assert.ok(php.includes('$upIndicesBelow'));
    assert.ok(php.includes('$pairK = min(count($upIndicesBelow), count($downIndices));'));
    assert.ok(php.includes('$keepDown = array_fill_keys(array_slice($downIndices, 0, $pairK), true);'));
    assert.ok(php.includes('$keepUp = array_fill_keys(array_slice($upIndicesBelow, 0, $pairK), true);'));
    // Anti-exploit de finance_discipline
    assert.ok(php.includes('($deltaIge > 0.0 || $otherChallengePts >= 1)'));
    // Congelación en OPEN_DUEL_WINDOW
    assert.ok(apiIdx.includes("'groupSize' =>"));
    assert.ok(apiIdx.includes("'bonusChallengeIds' => resolveDuelWindowChallengeIdsServer(\$slotDef)"));
    // EXC_06 actualizado
    assert.ok(php.includes('División 1 a 4'));
});

test('Sub-bloque C: UI docente (4×8 + Elegir Desafíos) y alumno (8 equipos + pills de 2 retos) + Tailwind', () => {
    const mgmt = fs.readFileSync('js/ui-docente-management.js', 'utf8');
    const emp = fs.readFileSync('js/ui-empresa-core.js', 'utf8');
    const tw = fs.readFileSync('css/tailwind.css', 'utf8');

    assert.ok(mgmt.includes('4 Divisiones de 8'));
    assert.ok(mgmt.includes('🎯 Elegir Desafíos'));
    assert.ok(mgmt.includes('openDuelChallengesModal'));
    assert.ok(mgmt.includes('_toggleDuelChallengePick'));
    assert.ok(mgmt.includes('_applyDuelChallengePreset'));
    assert.ok(mgmt.includes('saveDuelChallengesFromModal'));
    assert.ok(emp.includes('divisiones de 8 startups'));
    assert.ok(emp.includes('getDuelChallengesForWindow'));
    assert.ok(emp.includes('getDuelPrizesLabelForGroupSize'));

    // Clases Tailwind clave compiladas
    assert.ok(tw.includes('bg-cyan-950\\/50'));
    assert.ok(tw.includes('bg-emerald-950\\/40'));
    assert.ok(tw.includes('bg-slate-950\\/70'));
    assert.ok(tw.includes('border-mars-green\\/60'));
});
