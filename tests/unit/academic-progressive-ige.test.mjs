import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const DEFAULT_GLOBAL_WEIGHTS = { FYQ: 0.25, LYE: 0.40, LEN: 0.15, ECO: 0.10, MAT: 0.05, ING: 0.05 };
const DEFAULT_CRITERIA_WEIGHTS = {
    FYQ: { c1: 0.10, c_ws: 0.10, c2: 0.30, c3: 0.30, c4: 0.10, c5: 0.10 },
    ECO: { c2: 0.25, c4: 0.25, c3: 0.25, c5: 0.25 },
    LYE: { c1: 0.10, c2: 0.10, c3: 0.25, c4: 0.15, c5: 0.10, c6: 0.10, c7: 0.20 },
    LEN: { c1: 0.50, c2: 0.40, c3: 0.025, c4: 0.025, c5: 0.025, c6: 0.025 },
    MAT: { c1: 0.25, c2: 0.25, c3: 0.25, c4: 0.25 },
    ING: { c1: 0.70, c2: 0.30 }
};

// Espejo matemático exacto de computeCompanyAcademicSummaryServer() + IGE público + barras académicas (v2.1.56)
function computeAcademicMirror(grades = {}, customWeights = null) {
    const gw = customWeights || DEFAULT_GLOBAL_WEIGHTS;
    const allSubjWeight = Math.max(0.0001, Object.values(gw).reduce((a, b) => a + b, 0));
    const bySubject = {};
    const coverageBySubject = {};
    const effectiveBySubject = {};
    let totalWeighted = 0;
    let totalSubjWeight = 0;
    let totalEffectiveWeighted = 0;
    let totalCoverageWeighted = 0;
    let evaluatedSubjects = 0;

    for (const [subj, sw] of Object.entries(gw)) {
        const g = grades[subj];
        if (!g || typeof g !== 'object') continue;
        const critW = DEFAULT_CRITERIA_WEIGHTS[subj] || {};
        const totalCritW = Math.max(0.0001, Object.values(critW).reduce((a, b) => a + b, 0));
        let evalSum = 0;
        let evalW = 0;
        for (const [cid, rawSc] of Object.entries(g.scores || {})) {
            if (rawSc === null || rawSc === '' || Number.isNaN(Number(rawSc))) continue;
            const w = Number(critW[cid] || 0);
            if (w <= 0) continue;
            const sc = Math.max(0, Math.min(10, Number(rawSc)));
            evalSum += sc * w;
            evalW += w;
        }
        let subjScore = null;
        let subjCoverage = 0;
        if (evalW > 0) {
            subjScore = Math.max(0, Math.min(10, evalSum / evalW));
            subjCoverage = Math.min(1, evalW / totalCritW);
        } else if (g.final !== undefined && g.final !== null && !Number.isNaN(Number(g.final)) && Number(g.final) > 0) {
            subjScore = Math.max(0, Math.min(10, Number(g.final)));
            subjCoverage = 1.0;
        }
        if (subjScore !== null) {
            bySubject[subj] = Number(subjScore.toFixed(2));
            coverageBySubject[subj] = Number(subjCoverage.toFixed(4));
            effectiveBySubject[subj] = (subjScore / 10) * subjCoverage;
            evaluatedSubjects++;
            totalWeighted += subjScore * sw;
            totalSubjWeight += sw;
            totalEffectiveWeighted += effectiveBySubject[subj] * sw;
            totalCoverageWeighted += subjCoverage * sw;
        }
    }

    const avg10 = totalSubjWeight > 0 ? totalWeighted / totalSubjWeight : 0;
    const ratio = Math.max(0, Math.min(1, totalEffectiveWeighted / allSubjWeight));
    const coveragePct = Number((Math.max(0, Math.min(1, totalCoverageWeighted / allSubjWeight)) * 100).toFixed(1));

    const weightedRoleAcad = (subjs) => {
        if (!subjs.some(s => Object.prototype.hasOwnProperty.call(bySubject, s))) return { ratio: null, coverage: 0 };
        let pairW = subjs.reduce((acc, s) => acc + Math.max(0, Number(gw[s] || 0)), 0);
        const useEqual = pairW <= 0;
        if (useEqual) pairW = subjs.length;
        let effSum = 0;
        let covSum = 0;
        for (const s of subjs) {
            const w = useEqual ? 1 : Math.max(0, Number(gw[s] || 0));
            if (Object.prototype.hasOwnProperty.call(bySubject, s)) {
                effSum += effectiveBySubject[s] * w;
                covSum += coverageBySubject[s] * w;
            }
        }
        return { ratio: effSum / pairW, coverage: covSum / pairW };
    };

    return {
        avg10: Number(avg10.toFixed(2)),
        ratio,
        acadPts20: Number((20 * ratio).toFixed(1)),
        coveragePct,
        evaluatedSubjects,
        bySubject,
        coverageBySubject,
        roleAcad: {
            CEO: weightedRoleAcad(['LEN', 'LYE']),
            TEC: weightedRoleAcad(['FYQ', 'MAT']),
            FIN: weightedRoleAcad(['ECO']),
            OPS: weightedRoleAcad(['FYQ', 'LYE']),
            MKT: weightedRoleAcad(['LYE', 'LEN'])
        }
    };
}

function computeIgePrivPub(nonAcadPts, acad, penaltyPts = 0) {
    const rawPriv = nonAcadPts + (20 * acad.ratio);
    const igePrivate = Number(Math.max(0, Math.min(100, rawPriv - penaltyPts)).toFixed(1));
    const igePublic = acad.evaluatedSubjects >= 2
        ? igePrivate
        : Number(Math.max(0, Math.min(100, nonAcadPts - penaltyPts)).toFixed(1));
    return { igePrivate, igePublic };
}

test('v2.1.56 api/gamification.php implementa Opción C, monotonía pública y blockSummary solo en private', () => {
    const php = read('api/gamification.php');
    assert.match(php, /'coverageBySubject'\s*=>\s*\$coverageBySubject/);
    assert.match(php, /'effectiveBySubject'\s*=>\s*\$effectiveBySubject/);
    assert.match(php, /'coveragePct'\s*=>\s*round\(\$coverageRatio \* 100\.0, 1\)/);
    assert.match(php, /'subjectWeights'\s*=>\s*\$subjectWeightsMap/);
    assert.match(php, /\$canShowAcadPublic\s*=\s*\(\$acad\['evaluatedSubjects'\]\s*>=\s*2\);/);
    assert.doesNotMatch(php, /\$wNoAcad/, 'No debe renormalizar el IGE público sin académico para evitar bajadas al pasar de 1 a 2 materias');
    assert.match(php, /\$rawIgePublic\s*=\s*\([\s\S]*?\)\s*\*\s*\(100\.0\s*\/\s*\$wTotal\);/);
    assert.match(php, /\$weightedRoleAcad\s*=\s*function/);
    assert.match(php, /'acadCoveragePct'\s*=>/);
    assert.match(php, /'acadSubjectCoverage'\s*=>/);

    const outStart = php.indexOf("'private' => [");
    const pubStart = php.indexOf("'public' => [", outStart);
    const pubEnd = php.indexOf("'private']['bestE']", pubStart);
    assert.ok(outStart !== -1 && pubStart !== -1 && pubEnd !== -1);
    const privateBlock = php.slice(outStart, pubStart);
    const publicBlock = php.slice(pubStart, pubEnd);
    assert.match(privateBlock, /'blockSummary'\s*=>\s*\[/, 'private debe incluir blockSummary');
    assert.doesNotMatch(publicBlock, /blockSummary/, 'public NUNCA debe incluir blockSummary');
});

test('v2.1.56 Matemática Opción C: progresión real por fases, nota 0, final heredado y monotonía', () => {
    // 1. Dos notas pequeñas de Fase I (ECO c2=10 y LEN c3=10) -> ~0.6 pt, NO 20 pt
    const f1Small = computeAcademicMirror({
        ECO: { scores: { c2: 10 } },
        LEN: { scores: { c3: 10 } }
    });
    assert.equal(f1Small.evaluatedSubjects, 2);
    assert.equal(f1Small.coveragePct, 2.9);
    assert.equal(f1Small.acadPts20, 0.6);
    assert.ok(f1Small.acadPts20 < 2, 'Dos notas pequeñas jamás deben dar 20 pt de golpe');

    // 2. Progresión F-I -> F-IV hasta 20.0 pt exactos con dieces y 17.0 pt con 8.5
    const f1 = computeAcademicMirror({
        ECO: { scores: { c2: 8.5 } },
        LEN: { scores: { c3: 8.5 } },
        FYQ: { scores: { c1: 8.5 } },
        LYE: { scores: { c1: 8.5 } }
    });
    const f4Ten = computeAcademicMirror({
        FYQ: { scores: { c1: 10, c_ws: 10, c2: 10, c3: 10, c4: 10, c5: 10 } },
        ECO: { scores: { c2: 10, c4: 10, c3: 10, c5: 10 } },
        LYE: { scores: { c1: 10, c2: 10, c3: 10, c4: 10, c5: 10, c6: 10, c7: 10 } },
        LEN: { scores: { c1: 10, c2: 10, c3: 10, c4: 10, c5: 10, c6: 10 } },
        MAT: { scores: { c1: 10, c2: 10, c3: 10, c4: 10 } },
        ING: { scores: { c1: 10, c2: 10 } }
    });
    const f4EightFive = computeAcademicMirror({
        FYQ: { final: 8.5 },
        ECO: { final: 8.5 },
        LYE: { final: 8.5 },
        LEN: { final: 8.5 },
        MAT: { final: 8.5 },
        ING: { final: 8.5 }
    });
    assert.ok(f1.acadPts20 < f4EightFive.acadPts20);
    assert.equal(f4Ten.coveragePct, 100.0);
    assert.equal(f4Ten.acadPts20, 20.0);
    assert.equal(f4EightFive.coveragePct, 100.0);
    assert.equal(f4EightFive.acadPts20, 17.0);

    // 3. Nota 0 evaluada incrementa cobertura y evaluatedSubjects sin NaN
    const zeroGrade = computeAcademicMirror({
        ECO: { scores: { c2: 0 } }
    });
    assert.equal(zeroGrade.evaluatedSubjects, 1);
    assert.equal(zeroGrade.coveragePct, 2.5);
    assert.equal(zeroGrade.acadPts20, 0.0);
    assert.equal(Number.isFinite(zeroGrade.ratio), true);

    // 4. Monotonía del IGE público al pasar de 1 a 2 materias evaluadas
    const oneSubj = computeAcademicMirror({ ECO: { scores: { c2: 10 } } });
    const twoSubj = computeAcademicMirror({ ECO: { scores: { c2: 10 } }, LEN: { scores: { c3: 10 } } });
    const ige1 = computeIgePrivPub(40, oneSubj);
    const ige2 = computeIgePrivPub(40, twoSubj);
    assert.ok(ige1.igePublic <= ige1.igePrivate, 'IGE público nunca debe superar al privado con 1 materia');
    assert.ok(ige2.igePublic >= ige1.igePublic, 'Al recibir un 10 en la 2.ª materia, el IGE público nunca debe bajar');

    // 5. Barras departamentales: ECO c2=10 añade +4.3 pt a FIN (no +17.3 pt); añadir nota en 2.ª materia nunca baja barra
    const finPtsOneEco = Number((69 * 0.25 * oneSubj.roleAcad.FIN.ratio).toFixed(1));
    assert.equal(finPtsOneEco, 4.3);

    const tecFyqOnly = computeAcademicMirror({ FYQ: { scores: { c2: 10, c3: 10 } } });
    const tecFyqPlusMat = computeAcademicMirror({ FYQ: { scores: { c2: 10, c3: 10 } }, MAT: { scores: { c1: 8 } } });
    assert.ok(tecFyqPlusMat.roleAcad.TEC.ratio >= tecFyqOnly.roleAcad.TEC.ratio, 'Añadir nota de MAT no debe bajar la barra TEC');

    const ceoLyeOnly = computeAcademicMirror({ LYE: { scores: { c1: 9 } } });
    const ceoLyePlusLen = computeAcademicMirror({ LYE: { scores: { c1: 9 } }, LEN: { scores: { c3: 7 } } });
    assert.ok(ceoLyePlusLen.roleAcad.CEO.ratio >= ceoLyeOnly.roleAcad.CEO.ratio, 'Añadir nota de LEN no debe bajar la barra CEO');
});

test('v2.1.56 UI: openStudentIgeBreakdownModal muestra 5 bloques limpios sin pistas y bloquea rivales', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { admin: false, isCoordinator: false, role: 'CEO', coId: 'CO_OWN' };
    state.data.companies = {
        CO_OWN: {
            id: 'CO_OWN',
            name: 'Vega Aerospace',
            classGroup: 'A',
            cardMetrics: {
                ige: 32.4,
                penaltyPts: 1.0,
                blockSummary: [
                    { key: 'tech', points: 6.2, maxPoints: 25 },
                    { key: 'econ', points: 8.5, maxPoints: 20 },
                    { key: 'acad', points: 3.2, maxPoints: 20 },
                    { key: 'brand', points: 7.0, maxPoints: 15 },
                    { key: 'culture', points: 8.5, maxPoints: 20 }
                ]
            }
        },
        CO_RIVAL: {
            id: 'CO_RIVAL',
            name: 'Rival Corp',
            classGroup: 'A',
            cardMetrics: { igePublic: 41.0 }
        }
    };

    let capturedHtml = '';
    ui.showModal = (_title, html) => { capturedHtml = String(html || ''); };

    ui.openStudentIgeBreakdownModal('CO_OWN');
    assert.equal(capturedHtml.includes('6.2 / 25.0 pt'), true);
    assert.equal(capturedHtml.includes('3.2 / 20.0 pt'), true);
    assert.equal(capturedHtml.includes('-1.0 pt'), true);
    assert.equal(capturedHtml.includes('progresivo por fases'), true);
    assert.equal(capturedHtml.includes('Acero ➔ Cian ➔ Oro ➔ Élite'), true);
    // Sin pistas ni sub-métricas
    assert.equal(capturedHtml.includes('0.58'), false);
    assert.equal(capturedHtml.includes('coveragePct'), false);
    assert.equal(capturedHtml.includes('FYQ'), false);

    // Bloqueo para rivales
    capturedHtml = 'UNCHANGED';
    ui.openStudentIgeBreakdownModal('CO_RIVAL');
    assert.equal(capturedHtml, 'UNCHANGED', 'Un alumno no puede abrir el desglose IGE de una startup rival');
});

test('v2.1.56 UI Coordinación: openIgeBreakdownModal muestra Cobertura Acta y % por materia', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { admin: true, isCoordinator: true, role: 'COORD_ALEX', coId: null };
    state.data.companies = {
        CO_COORD: {
            id: 'CO_COORD',
            name: 'Ares Lab',
            classGroup: 'B',
            cardMetrics: {
                ige: 40.2,
                igeBreakdown: {
                    rawIge: 40.2,
                    finalIge: 40.2,
                    finalIgePublic: 40.2,
                    canShowAcadPublic: true,
                    penalties: { totalPts: 0, capPts: 15, items: [] },
                    blocks: [
                        {
                            key: 'acad',
                            label: 'Académico LOMLOE',
                            weight: 20,
                            points: 0.6,
                            maxPoints: 20,
                            detail: {
                                evaluatedSubjects: 2,
                                coveragePct: 2.9,
                                avg10: 10.0,
                                bySubject: { ECO: 10, LEN: 10 },
                                coverageBySubject: { ECO: 0.25, LEN: 0.025 }
                            }
                        }
                    ],
                    barsBreakdown: {
                        FIN: {
                            role: 'FIN',
                            label: 'Finanzas (ECO)',
                            value: 42,
                            base: 30,
                            opPts: 7.7,
                            acadPts: 4.3,
                            acadCoveragePct: 25.0,
                            acadSubjectCoverage: { ECO: 25.0 },
                            acadSubjects: ['ECO'],
                            acadGrades: { ECO: 10.0 },
                            medalsCount: 0,
                            medalPts: 0,
                            components: []
                        }
                    }
                }
            }
        }
    };

    let capturedHtml = '';
    ui.showModal = (_title, html) => { capturedHtml = String(html || ''); };
    ui.openIgeBreakdownModal('CO_COORD');
    assert.equal(capturedHtml.includes('Cobertura Acta: 2.9%'), true);
    assert.equal(capturedHtml.includes('ECO: 10.0 (25%)'), true);
    assert.equal(capturedHtml.includes('Cobertura rol: 25%'), true);
});
