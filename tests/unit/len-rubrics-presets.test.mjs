// tests/unit/len-rubrics-presets.test.mjs
// Regresión: rúbricas oficiales de Lengua Castellana (LEN:c3..c6) en Opción A (puntos directos 1,25 y 2,5)

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

const read = (rel) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

test('LEN-RUB-01: existen los 4 presets LEN:c3..c6, suman 100%, mantienen ECO:c2 intacto y tienen sus textos específicos', () => {
    const ctx = createMarsketContext();
    const { STRUCTURED_RUBRICS_PRESETS } = ctx;

    const expected = {
        'LEN:c3': ['Objetividad y 3.ª persona', 'Pirámide invertida y cierre', 'boilerplate'],
        'LEN:c4': ['Persuasión y beneficio', 'Elementos comerciales', 'Call to Action'],
        'LEN:c5': ['Profundidad e investigación', 'Riqueza narrativa y fuentes', 'testimonios'],
        'LEN:c6': ['Veracidad e imparcialidad', 'Jerarquía informativa', 'entradilla']
    };

    for (const [key, needles] of Object.entries(expected)) {
        const rub = STRUCTURED_RUBRICS_PRESETS[key];
        assert.ok(rub, `Falta preset ${key}`);
        assert.equal(rub.items.length, 6);
        assert.equal(Array.isArray(rub.globalScale), true);
        assert.equal(rub.globalScale.length, 4);
        const sum = rub.items.reduce((acc, it) => acc + Number(it.weightPct || 0), 0);
        assert.equal(sum, 100);
        const fullText = JSON.stringify(rub);
        for (const n of needles) {
            assert.equal(fullText.includes(n), true, `${key} debe contener "${n}"`);
        }
    }

    const eco = STRUCTURED_RUBRICS_PRESETS['ECO:c2'];
    assert.ok(eco);
    assert.equal(eco.items[0].inputMode, undefined);
    assert.equal(eco.globalScale, undefined);
});

test('LEN-RUB-02: conversión directa pts <-> 0-10, cálculo de nota y controles del Visor Docente', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { role: 'LEN', admin: true };
    state.data = state.migrate({
        companies: {
            coA: { id: 'coA', name: 'AstraRocket', classGroup: 'A', deliverables: {}, grades: {} }
        }
    });

    const rub = ui.getStructuredRubric('LEN', 'c3');
    const c0 = rub.items[0]; // 1.25 max
    const b0 = rub.items[4]; // 2.5 max

    assert.equal(ui._rubricDisplayPtsToScore10(c0, 1.25), 10);
    assert.equal(ui._rubricDisplayPtsToScore10(c0, 0.75), 6);
    assert.equal(ui._rubricDisplayPtsToScore10(c0, 0.25), 2);
    assert.equal(ui._rubricScoreToDisplayPts(c0, 6), 0.75);
    assert.equal(ui._rubricDisplayPtsToScore10(b0, 2.0), 8);
    assert.equal(ui._rubricScoreToDisplayPts(b0, 8), 2.0);

    // Máximo: 4 * 1.25 + 2 * 2.5 = 10
    const maxMap = {};
    rub.items.slice(0, 4).forEach(it => { maxMap[it.id] = { level: 'l4', score: ui._rubricDisplayPtsToScore10(it, 1.25) }; });
    rub.items.slice(4, 6).forEach(it => { maxMap[it.id] = { level: null, score: ui._rubricDisplayPtsToScore10(it, 2.5) }; });
    assert.equal(ui.computeStructuredRubricGrade(rub, maxMap).totalScore, 10);

    // Bien (0.75) + 1.5 -> 6.00
    const midMap = {};
    rub.items.slice(0, 4).forEach(it => { midMap[it.id] = { level: 'l2', score: ui._rubricDisplayPtsToScore10(it, 0.75) }; });
    rub.items.slice(4, 6).forEach(it => { midMap[it.id] = { level: null, score: ui._rubricDisplayPtsToScore10(it, 1.5) }; });
    assert.equal(ui.computeStructuredRubricGrade(rub, midMap).totalScore, 6);

    // Mejorable (0.25) + 0.5 -> 2.00
    const lowMap = {};
    rub.items.slice(0, 4).forEach(it => { lowMap[it.id] = { level: 'l1', score: ui._rubricDisplayPtsToScore10(it, 0.25) }; });
    rub.items.slice(4, 6).forEach(it => { lowMap[it.id] = { level: null, score: ui._rubricDisplayPtsToScore10(it, 0.5) }; });
    assert.equal(ui.computeStructuredRubricGrade(rub, lowMap).totalScore, 2);

    // Simulación interactiva en _rubricGraderState (sin DOM completo)
    ui.renderRubricGraderOverlay = () => {};
    ui.pushLayer = () => {};
    ui.openRubricGrader('coA', 'LEN', 'c4');
    ui.selectRubricLevel('c_struct', 'l4'); // 1.25
    ui.selectRubricLevel('c_clarity', 'l2'); // 0.75
    ui.selectRubricLevel('c_headline', 'l4'); // 1.25
    ui.selectRubricQuickPoints('b_a', 2); // 2.0
    ui.selectRubricQuickPoints('b_b', 1.5); // 1.5
    // Parcial: 1.25 + 0.75 + 1.25 + 2.0 + 1.5 = 6.75
    assert.equal(ui.computeStructuredRubricGrade(ui.getStructuredRubric('LEN', 'c4'), ui._rubricGraderState.draftItems).totalScore, 6.75);

    // Toggle off al volver a pulsar el mismo botón rápido
    ui.selectRubricQuickPoints('b_a', 2);
    assert.equal(ui._rubricGraderState.draftItems.b_a.score, '');

    // Clamping en input numérico (superior al máx 2.5 -> 2.5)
    ui.onRubricScoreInput('b_a', '99');
    assert.equal(ui._rubricScoreToDisplayPts(b0, ui._rubricGraderState.draftItems.b_a.score), 2.5);
});

test('LEN-RUB-03: renderizado en Visor Docente, Vista Alumno y _buildCriterionCorrectionData', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;

    const overlayEl = {
        classList: { contains: () => true, remove: () => {}, add: () => {} },
        dataset: {},
        innerHTML: '',
        querySelector: () => null
    };
    ctx.document.getElementById = (id) => (id === 'rubric-grader-overlay' ? overlayEl : null);
    ui.pushLayer = () => {};

    state.user = { role: 'LEN', admin: true };
    state.data = state.migrate({
        companies: {
            coA: {
                id: 'coA',
                name: 'AstraRocket',
                classGroup: 'A',
                deliverables: {},
                grades: {
                    LEN: {
                        scores: { c3: 6.75 },
                        feedback: 'Buen enfoque',
                        rubricBreakdowns: {
                            c3: {
                                rubricVersion: 1,
                                totalScore: 6.75,
                                items: {
                                    c_struct: { level: 'l4', score: 10 },
                                    c_clarity: { level: 'l2', score: 6 },
                                    c_headline: { level: 'l4', score: 10 },
                                    b_a: { level: null, score: 8 },
                                    b_b: { level: null, score: 6 }
                                }
                            }
                        }
                    }
                }
            }
        }
    });

    ui.openRubricGrader('coA', 'LEN', 'c3');
    assert.equal(overlayEl.innerHTML.includes('PARTE 1 · CRITERIOS COMUNES'), true);
    assert.equal(overlayEl.innerHTML.includes('PARTE 2 · CRITERIOS ESPECÍFICOS: NOTA DE PRENSA'), true);
    assert.equal(overlayEl.innerHTML.includes('Mejorable · 0,25'), true);
    assert.equal(overlayEl.innerHTML.includes('Escala de valoración global'), true);
    assert.equal(overlayEl.innerHTML.includes('ui.selectRubricQuickPoints'), true);

    const corr = ui._buildCriterionCorrectionData('coA', 'LEN', 'c3');
    assert.ok(corr);
    assert.equal(corr.rows[0].displayScoreText, '1,25 / 1,25 pt');
    assert.equal(corr.rows[0].levelLabel, 'Excelente');
    assert.equal(corr.rows[4].displayScoreText, '2,00 / 2,50 pt');
    assert.equal(Array.isArray(corr.globalScale), true);

    const studentHtml = ui.buildStudentRubricModalHtml(state.data.companies.coA, 'LEN', 'c3');
    assert.equal(studentHtml.includes('1,25 / 1,25 pt'), true);
    assert.equal(studentHtml.includes('2,00 / 2,50 pt'), true);
    assert.equal(studentHtml.includes('Mejorable (0,25 pt)'), true);
    assert.equal(studentHtml.includes('Escala de valoración global'), true);
});

test('LEN-RUB-04: api/index.php conserva customLevels, quickPoints, inputMode, maxPoints y globalScale', () => {
    const apiPhp = read('api/index.php');
    assert.equal(apiPhp.includes('sanitizeStructuredRubricExtrasServer'), true);
    assert.equal(apiPhp.includes('sanitizeStructuredRubricScaleServer'), true);
    assert.equal(apiPhp.includes("'customLevels'"), true);
    assert.equal(apiPhp.includes("'quickPoints'"), true);
    assert.equal(apiPhp.includes("'globalScale'"), true);
});

test('LEN-RUB-05: editor LEN sincroniza customLevels/description/maxPoints y helpers PHP están fuera del try', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    let capturedBody = '';
    ui.showModal = (_title, body) => { capturedBody = body; };
    state.user = { role: 'LEN', admin: true };
    state.data = state.migrate({});

    ui.openRubricEditorModal('LEN', 'c3');
    assert.equal(capturedBody.includes('Texto en bloque'), true);
    assert.equal(capturedBody.includes('autobombo'), true);
    assert.equal(capturedBody.includes('Nivel 0–5'), false);

    assert.equal(ui._getRubricItemMaxPoints({ weightPct: 20, maxPoints: 1.25, isBonus: false }), 2);

    const apiPhp = read('api/index.php');
    const fnPos = apiPhp.indexOf('function sanitizeStructuredRubricExtrasServer');
    const dispPos = apiPhp.indexOf('// 5. Despacho Atómico de Endpoints');
    assert.notEqual(fnPos, -1);
    assert.notEqual(dispPos, -1);
    assert.equal(fnPos < dispPos, true);
    assert.equal(apiPhp.includes("if (!function_exists('sanitizeStructuredRubricExtrasServer'))"), true);
});
