// tests/unit/tech-benchmarks-and-fin-progressive.test.mjs
// Sub-bloque A: baremo técnico progresivo con suelo mínimo (v3_floor_p90 + Opción B),
// liquidez progresiva en Finanzas y endpoint atómico POST /api/config/tech-benchmarks.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

function hybridFloorRatio(value, positiveValues, floor = 0, formulaVersion = 'v3_floor_p90') {
    if (!Number.isFinite(value) || value <= 0) return 0;
    const vals = positiveValues.map(Number).filter(v => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
    const n = vals.length;
    const maxVal = n > 0 ? vals[n - 1] : 0;
    const useFloor = (formulaVersion === 'v3_floor_p90' && floor > 0) ? floor : 0;
    const effMax = Math.max(useFloor, maxVal);
    if (formulaVersion === 'v1_max' || n < 5) {
        return effMax > 0 ? Math.min(1, value / effMax) : 0;
    }
    const idx = 0.9 * (n - 1);
    const lo = Math.floor(idx);
    const hi = Math.ceil(idx);
    const p90 = lo === hi ? vals[lo] : vals[lo] + (idx - lo) * (vals[hi] - vals[lo]);
    const effP90 = Math.max(useFloor, p90);
    const rP90 = effP90 > 0 ? Math.min(1, value / effP90) : 0;
    const rMax = effMax > 0 ? Math.min(1, value / effMax) : rP90;
    return Math.min(1, 0.9 * rP90 + 0.1 * rMax);
}

test('Sub-bloque A (Matemática real): primer vuelo de 2,9 m no dispara 25/25 ni 84, y distribución 8/18/38 m escala limpio', () => {
    const floorH = 8000;
    const floorE = 20;
    const flightsTarget = 3;

    // 1. Caso real del aula: 1 vuelo de 2905 mm, E = 6.98, hitos = 100%
    const hRatio1 = hybridFloorRatio(2905, [2905], floorH, 'v3_floor_p90');
    const eRatio1 = hybridFloorRatio(6.98, [6.98], floorE, 'v3_floor_p90');
    const vRatio1 = Math.min(1, 1 / flightsTarget);
    const techRatio1 = 0.48 * hRatio1 + 0.27 * eRatio1 + 0.15 * vRatio1 + 0.10 * 1.0;
    const techPts1 = 25 * techRatio1;
    const barTec1 = Math.round(30 + 69 * 0.75 * (0.45 * hRatio1 + 0.25 * eRatio1 + 0.15 * vRatio1 + 0.15 * 1.0));

    assert.ok(techPts1 > 9 && techPts1 < 12, `IGE Técnico con 2,9 m debe rondar ~10.5/25 (obtenido: ${techPts1.toFixed(2)})`);
    assert.ok(barTec1 >= 50 && barTec1 <= 58, `Barra TEC con 2,9 m debe rondar ~53-55 (obtenido: ${barTec1})`);

    // 2. Rival vuela 6500 mm (todavía por debajo del suelo 8000 mm): NO baja al primer equipo
    const hRatioAfterRival = hybridFloorRatio(2905, [2905, 6500], floorH, 'v3_floor_p90');
    assert.equal(hRatioAfterRival, hRatio1, 'Un rival por debajo del suelo de 8 m no puede bajar la barra del primer equipo');

    // 3. Distribución real del curso pasado: mayoría ~8 m, 2.º puesto ~18 m, récord 38 m
    const sampleH = [6000, 7500, 8000, 8000, 8500, 9000, 10000, 12000, 18000, 38000];
    const r38 = hybridFloorRatio(38000, sampleH, floorH, 'v3_floor_p90');
    const r18 = hybridFloorRatio(18000, sampleH, floorH, 'v3_floor_p90');
    const r8 = hybridFloorRatio(8000, sampleH, floorH, 'v3_floor_p90');
    assert.equal(r38, 1.0, 'Récord 38 m obtiene 100 %');
    assert.ok(r18 > 0.80 && r18 < r38, `2.º puesto (18 m) se mantiene alto sin ser aplastado por 38 m (obtenido: ${r18.toFixed(3)})`);
    assert.ok(r8 > 0.35 && r8 < 0.55, `Media del aula (8 m) queda proporcional (obtenido: ${r8.toFixed(3)})`);
});

test('Sub-bloque A (Finanzas): purchaseActivityFactor progresivo elimina salto a ~88 % con 1 compra de 300 €v', () => {
    const calcFactor = (compras, gasto) => Math.min(1, 0.5 * Math.min(1, compras / 4) + 0.5 * Math.min(1, gasto / 600));
    const f1 = calcFactor(1, 300);
    const f2 = calcFactor(2, 400);
    const f4 = calcFactor(4, 600);
    assert.ok(Math.abs(f1 - 0.375) < 1e-9, `1 compra de 300 €v debe dar factor 0.375 (obtenido: ${f1})`);
    assert.ok(f2 > f1 && f2 < f4, 'El factor crece suavemente con más compras y gasto');
    assert.equal(f4, 1.0, 'Al llegar a 4 compras y 600 €v alcanza 1.0');

    // Liquidez con saldo 700 + 0.6*300 = 880 -> 0.88 * 0.375 = 0.33
    const liq1 = Math.min(1, (700 + 0.6 * Math.min(600, 300)) / 1000) * f1;
    assert.ok(Math.abs(liq1 - 0.33) < 1e-9, `Liquidez con 1 compra de 300 €v debe rondar 0.33 (obtenido: ${liq1})`);
});

test('Sub-bloque A (Cliente state.js + Object.seal): migrate, mergeData LWW y saveTechBenchmarks', () => {
    const ctx = createMarsketContext();
    const { state, DEFAULT_LEAGUE_WEIGHTS } = ctx;

    assert.equal(DEFAULT_LEAGUE_WEIGHTS.techFloorH, 8000);
    assert.equal(DEFAULT_LEAGUE_WEIGHTS.techFloorE, 20);
    assert.equal(DEFAULT_LEAGUE_WEIGHTS.techFlightsTarget, 3);
    assert.equal(typeof state.saveTechBenchmarks, 'function');

    // migrate() preserva y acota valores fuera de rango
    const migrated = state.migrate({
        config: {
            leagueWeights: { tech: 25, econ: 20, academic: 20, brand: 15, culture: 20, sanctionCap: 15, techFloorH: 12000, techFloorE: 25, techFlightsTarget: 4 },
            leagueWeightsUpdatedAt: 1700000500000
        }
    });
    assert.equal(migrated.config.leagueWeights.techFloorH, 12000);
    assert.equal(migrated.config.leagueWeights.techFloorE, 25);
    assert.equal(migrated.config.leagueWeights.techFlightsTarget, 4);
    assert.equal(migrated.config.leagueWeightsUpdatedAt, 1700000500000);

    const clamped = state.migrate({
        config: {
            leagueWeights: { techFloorH: 100, techFloorE: 999, techFlightsTarget: 0 }
        }
    });
    assert.equal(clamped.config.leagueWeights.techFloorH, 1000);
    assert.equal(clamped.config.leagueWeights.techFloorE, 200);
    assert.equal(clamped.config.leagueWeights.techFlightsTarget, 1);

    // Paridad is_numeric PHP: false, "", "   " y null caen en defaults (no en min)
    for (const badVal of [false, '', '   ', null]) {
        const migBad = state.migrate({
            config: {
                leagueWeights: {
                    tech: badVal,
                    econ: badVal,
                    academic: badVal,
                    brand: badVal,
                    culture: badVal,
                    sanctionCap: badVal,
                    techFloorH: badVal,
                    techFloorE: badVal,
                    techFlightsTarget: badVal
                }
            }
        });
        assert.equal(migBad.config.leagueWeights.tech, 25);
        assert.equal(migBad.config.leagueWeights.econ, 20);
        assert.equal(migBad.config.leagueWeights.academic, 20);
        assert.equal(migBad.config.leagueWeights.brand, 15);
        assert.equal(migBad.config.leagueWeights.culture, 20);
        assert.equal(migBad.config.leagueWeights.sanctionCap, 15);
        assert.equal(migBad.config.leagueWeights.techFloorH, 8000);
        assert.equal(migBad.config.leagueWeights.techFloorE, 20);
        assert.equal(migBad.config.leagueWeights.techFlightsTarget, 3);
    }

    // mergeData(serverData, localData) respeta leagueWeightsUpdatedAt para Coordinación
    state.user = { admin: true, isCoordinator: true, role: 'COORD_FYQ' };
    const localState = {
        companies: {},
        config: {
            updatedAt: 1000,
            leagueWeights: { tech: 25, econ: 20, academic: 20, brand: 15, culture: 20, sanctionCap: 15, techFloorH: 10000, techFloorE: 22, techFlightsTarget: 4 },
            leagueWeightsUpdatedAt: 5000
        }
    };
    const serverOld = {
        companies: {},
        config: {
            updatedAt: 9000,
            leagueWeights: { tech: 25, econ: 20, academic: 20, brand: 15, culture: 20, sanctionCap: 15, techFloorH: 8000, techFloorE: 20, techFlightsTarget: 3 },
            leagueWeightsUpdatedAt: 2000
        }
    };
    const mergedCoord = state.mergeData(serverOld, localState);
    assert.equal(mergedCoord.config.leagueWeights.techFloorH, 10000, 'COORD con leagueWeightsUpdatedAt más reciente conserva su valor');
    assert.equal(mergedCoord.config.leagueWeightsUpdatedAt, 5000);

    const serverNewer = {
        companies: {},
        config: {
            updatedAt: 9000,
            leagueWeights: { tech: 25, econ: 20, academic: 20, brand: 15, culture: 20, sanctionCap: 15, techFloorH: 15000, techFloorE: 30, techFlightsTarget: 5 },
            leagueWeightsUpdatedAt: 8000
        }
    };
    const mergedSrv = state.mergeData(serverNewer, localState);
    assert.equal(mergedSrv.config.leagueWeights.techFloorH, 15000, 'Servidor más reciente gana por LWW');
    assert.equal(mergedSrv.config.leagueWeightsUpdatedAt, 8000);

    // Caso hostil LWW: pestaña vieja con leagueWeightsUpdatedAt = 0 pero updatedAt = 9999 editando otro campo
    const localStaleTab = {
        companies: {},
        config: {
            updatedAt: 9999,
            leagueWeights: { tech: 25, econ: 20, academic: 20, brand: 15, culture: 20, sanctionCap: 15, techFloorH: 8000, techFloorE: 20, techFlightsTarget: 3 },
            leagueWeightsUpdatedAt: 0
        }
    };
    const serverCoordA = {
        companies: {},
        config: {
            updatedAt: 2000,
            leagueWeights: { tech: 25, econ: 20, academic: 20, brand: 15, culture: 20, sanctionCap: 15, techFloorH: 12000, techFloorE: 25, techFlightsTarget: 4 },
            leagueWeightsUpdatedAt: 2000
        }
    };
    const mergedNoClobber = state.mergeData(serverCoordA, localStaleTab);
    assert.equal(mergedNoClobber.config.leagueWeights.techFloorH, 12000, 'Pestaña vieja con leagueWeightsUpdatedAt=0 no debe pisar techFloorH del servidor');
    assert.equal(mergedNoClobber.config.leagueWeightsUpdatedAt, 2000, 'No debe falsificar leagueWeightsUpdatedAt con updatedAt');

    // Caso alumno: siempre gana serverData.config.leagueWeights
    state.user = { admin: false, isCoordinator: false, role: 'TECNICO', coId: 'co1' };
    const mergedStudent = state.mergeData(serverCoordA, localState);
    assert.equal(mergedStudent.config.leagueWeights.techFloorH, 12000, 'Alumno siempre adopta leagueWeights del servidor');
});

test('Sub-bloque A (Contratos PHP api/index.php y api/gamification.php): seguridad, rangos, LWW y coordBreakdown', () => {
    const iPhp = fs.readFileSync(path.join(ROOT_DIR, 'api', 'index.php'), 'utf8');
    const gPhp = fs.readFileSync(path.join(ROOT_DIR, 'api', 'gamification.php'), 'utf8');

    // Endpoint atómico exclusivo de Coordinación con decodeJsonArray y validación de rangos
    assert.match(iPhp, /if \(\$endpoint === 'config\/tech-benchmarks'\)/);
    assert.match(iPhp, /empty\(\$auth\['isCoordinator'\]\)/);
    assert.match(iPhp, /\$body = decodeJsonArray\(\$rawInput\);/);
    assert.match(iPhp, /INVALID_TECH_FLOOR_H/);
    assert.match(iPhp, /INVALID_TECH_FLOOR_E/);
    assert.match(iPhp, /INVALID_TECH_FLIGHTS_TARGET/);
    assert.match(iPhp, /leagueWeightsUpdatedAt/);
    assert.match(iPhp, /if \(!\$includeContestDraft\)[\s\S]*?unset\(\$state\['config'\]\['leagueWeightsUpdatedAt'\]\);[\s\S]*?techFloorH/);

    // Claves nuevas de transparencia en coordBreakdown
    for (const k of ['techFloorH', 'techFloorE', 'techFlightsTarget', 'tecVideoRatio']) {
        assert.ok(gPhp.includes(`'${k}'`), `Falta '${k}' en api/gamification.php`);
    }
});

test('Sub-bloque A (PHP CLI si disponible): verifica en vivo computeAllCardMetricsServer con v3_floor_p90', (t) => {
    let hasPhp = false;
    try {
        execFileSync('php', ['-v'], { stdio: 'pipe' });
        hasPhp = true;
    } catch (e) {
        hasPhp = false;
    }
    if (!hasPhp) {
        t.skip('PHP CLI no disponible en este entorno');
        return;
    }
    const gamifPath = path.join(ROOT_DIR, 'api', 'gamification.php').replace(/\\/g, '/');
    const phpCode = `
        if (!function_exists('parseMsTimestamp')) {
            function parseMsTimestamp($v): int { return is_numeric($v) ? (int)$v : 0; }
        }
        require_once '${gamifPath}';
        $state = [
            'config' => [
                'currentPhase' => 'II',
                'featureFlags' => ['medals' => 'off', 'cards' => 'all'],
                'leagueWeights' => ['tech' => 25, 'econ' => 20, 'academic' => 20, 'brand' => 15, 'culture' => 20, 'sanctionCap' => 15, 'techFloorH' => 8000, 'techFloorE' => 20, 'techFlightsTarget' => 3]
            ],
            'companies' => [
                'co1' => [
                    'name' => 'Alpha',
                    'classGroup' => 'A',
                    'balance' => 700,
                    'deliverables' => ['preliminaryReport' => ['status' => 'DELIVERED_TO_TEACHER', 'driveUrl' => 'https://docs.google.com/document/d/abc123']],
                    'orders' => [['status' => 'EJECUTADO', 'total' => 300]],
                    'flightTests' => [['verified' => true, 'heightVerifiedMm' => 2905, 'costVerifiedEurV' => 416.19, 'videoUrl' => 'https://drive.google.com/file/d/v0000000001/view']]
                ]
            ],
            'b2bContracts' => [],
            'news' => []
        ];
        $m1 = computeAllCardMetricsServer(null, $state);
        $tech1 = $m1['co1']['coordBreakdown']['blocks'][0];
        $econ1 = $m1['co1']['coordBreakdown']['blocks'][1];

        // Añadir rival con vuelo 6500 mm (bajo suelo 8000 mm): co1 NO debe bajar
        $state['companies']['co2'] = [
            'name' => 'Beta',
            'classGroup' => 'A',
            'balance' => 1000,
            'flightTests' => [['verified' => true, 'heightVerifiedMm' => 6500, 'costVerifiedEurV' => 350, 'videoUrl' => 'https://drive.google.com/file/d/v0000000002/view']]
        ];
        $m2 = computeAllCardMetricsServer(null, $state);
        $tech2 = $m2['co1']['coordBreakdown']['blocks'][0];

        echo json_encode([
            'techPts1' => $tech1['points'],
            'techPts2' => $tech2['points'],
            'barTec1' => $m1['co1']['private']['bars']['TEC'],
            'floorH' => $tech1['detail']['techFloorH'],
            'floorE' => $tech1['detail']['techFloorE'],
            'flightsTarget' => $tech1['detail']['techFlightsTarget'],
            'purchaseFactor' => $econ1['detail']['purchaseActivityFactor'],
            'liqRatio' => $econ1['detail']['liquidityRatio']
        ]);
    `;
    const out = execFileSync('php', ['-r', phpCode], { encoding: 'utf8' });
    const res = JSON.parse(out);
    assert.ok(res.techPts1 < 12, `IGE Técnico con 2,9 m debe ser < 12 pts (obtenido: ${res.techPts1})`);
    assert.equal(res.techPts1, res.techPts2, 'Rival por debajo de 8 m no debe bajar a co1');
    assert.ok(res.barTec1 < 60, `Barra TEC con 2,9 m debe ser < 60 (obtenido: ${res.barTec1})`);
    assert.equal(res.floorH, 8000);
    assert.equal(res.floorE, 20);
    assert.equal(res.flightsTarget, 3);
    assert.equal(res.purchaseFactor, 0.375);
});

test('Sub-bloque B (UI Coordinación): tarjeta editable Baremo Técnico, validación, RBAC y Desglose IGE', async () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    const origGet = ctx.document.getElementById;

    state.data = {
        config: {
            leagueWeights: { tech: 25, econ: 20, academic: 20, brand: 15, culture: 20, sanctionCap: 15, techFloorH: 10000, techFloorE: 25, techFlightsTarget: 4 }
        },
        companies: {
            CO1: {
                id: 'CO1',
                name: 'NOVA',
                classGroup: 'A',
                cardMetrics: {
                    ige: 40.5,
                    igeBreakdown: {
                        rawIge: 40.5,
                        finalIge: 40.5,
                        penalties: { totalPts: 0, capPts: 15, items: [] },
                        blocks: [{
                            key: 'tech',
                            label: 'Técnico (E y Altura)',
                            weight: 25,
                            ratio: 0.42,
                            points: 10.5,
                            maxPoints: 25.0,
                            detail: {
                                bestE: 6.98,
                                maxHeightMm: 2905,
                                verifiedFlights: 1,
                                pendingVideoFlights: 0,
                                tecEarlyRatio: 1,
                                tecVideoRatio: 0.3333,
                                techFloorH: 8000,
                                techFloorE: 20,
                                techFlightsTarget: 3,
                                promoP90H: 2905,
                                promoMaxH: 2905,
                                sampleSizeH: 1,
                                techNormModeH: 'max_fallback',
                                promoP90E: 6.98,
                                promoMaxE: 6.98,
                                sampleSizeE: 1,
                                techNormModeE: 'max_fallback',
                                techFormulaVersion: 'v3_floor_p90'
                            }
                        }]
                    }
                }
            }
        }
    };

    // 1. Docente NO-COORD no ve la tarjeta editable
    state.user = { admin: true, isCoordinator: false, role: 'FYQ' };
    const teacherHtml = ui.renderAdminGamifLeagueSubTab();
    assert.equal(teacherHtml.includes('coord-tech-benchmarks-details'), false, 'Docente no-COORD no debe ver editor de baremo técnico');

    // 2. Coordinación sí la ve con valores actuales, min-h-[44px], text-base sm:text-xs y SVG
    state.user = { admin: true, isCoordinator: true, role: 'COORD_FYQ' };
    const coordHtml = ui.renderAdminGamifLeagueSubTab();
    assert.ok(coordHtml.includes('coord-tech-benchmarks-details'));
    assert.ok(coordHtml.includes('value="10"'), 'Debe mostrar 10 m en coord-tech-floor-h-m');
    assert.ok(coordHtml.includes('value="25"'), 'Debe mostrar 25 en coord-tech-floor-e');
    assert.ok(coordHtml.includes('value="4"'), 'Debe mostrar 4 en coord-tech-flights-target');
    assert.ok(coordHtml.includes('min-h-[44px]') && coordHtml.includes('text-base sm:text-xs'));
    assert.ok(coordHtml.includes('<svg '), 'Tarjeta Baremo Técnico debe usar iconos SVG');

    // 3. openIgeBreakdownModal muestra Vuelos verif.: 1/3 y Suelo: 8,0 m / E 20
    let modalHtml = '';
    ui.showModal = (_t, h) => { modalHtml = String(h || ''); };
    ui.openIgeBreakdownModal('CO1');
    assert.ok(modalHtml.includes('Vuelos verif.: 1/3'), 'Desglose IGE debe mostrar vuelos/meta');
    assert.ok(modalHtml.includes('Suelo: 8,0 m / E 20'), 'Desglose IGE debe mostrar suelo aplicado');

    // 4. Validación y guardado en saveTechBenchmarksFromUI()
    const els = {
        'coord-tech-floor-h-m': { value: '0.5' },
        'coord-tech-floor-e': { value: '25' },
        'coord-tech-flights-target': { value: '4' },
        'btn-save-tech-benchmarks': { disabled: false }
    };
    ctx.document.getElementById = (id) => els[id] || null;
    let lastNotice = null;
    ui.notify = (msg, type) => { lastNotice = { msg, type }; };
    let sentPayload = null;
    let mockOk = true;
    state.saveTechBenchmarks = async (p) => {
        sentPayload = p;
        return mockOk ? { ok: true } : { ok: false, message: 'Error servidor' };
    };
    ui.acquireActionLock = () => true;

    // Altura inválida (0.5 m < 1 m)
    await ui.saveTechBenchmarksFromUI();
    assert.equal(sentPayload, null, 'No debe enviar al servidor si altura < 1 m');
    assert.equal(lastNotice.type, 'warning');

    // Meta vuelos no entera (2.5)
    els['coord-tech-floor-h-m'].value = '12';
    els['coord-tech-flights-target'].value = '2.5';
    await ui.saveTechBenchmarksFromUI();
    assert.equal(sentPayload, null, 'No debe enviar al servidor si meta de vuelos no es entera');
    assert.equal(lastNotice.type, 'warning');

    // Guardado válido OK
    els['coord-tech-flights-target'].value = '4';
    await ui.saveTechBenchmarksFromUI();
    assert.deepEqual({ ...sentPayload }, { techFloorH: 12000, techFloorE: 25, techFlightsTarget: 4 });
    assert.equal(lastNotice.type, 'success');
    assert.equal(els['btn-save-tech-benchmarks'].disabled, false, 'Botón debe reactivarse tras guardar');

    // Fallo de servidor -> cero falso éxito
    mockOk = false;
    await ui.saveTechBenchmarksFromUI();
    assert.equal(lastNotice.type, 'error');
    assert.equal(els['btn-save-tech-benchmarks'].disabled, false);

    // No-COORD bloqueado
    sentPayload = null;
    state.user = { admin: true, isCoordinator: false, role: 'FYQ' };
    ui.checkCoordinatorAccess = () => false;
    await ui.saveTechBenchmarksFromUI();
    assert.equal(sentPayload, null);

    // Restaurar COORD para pruebas de coma decimal española, límites superiores y reset defaults (GF-2190-05)
    state.user = { admin: true, isCoordinator: true, role: 'COORD_FYQ' };
    ui.checkCoordinatorAccess = () => true;
    mockOk = true;
    sentPayload = null;
    els['coord-tech-floor-h-m'].value = '12,5';
    els['coord-tech-floor-e'].value = '22,5';
    els['coord-tech-flights-target'].value = '3';
    await ui.saveTechBenchmarksFromUI();
    assert.deepEqual({ ...sentPayload }, { techFloorH: 12500, techFloorE: 22.5, techFlightsTarget: 3 });

    // Límite superior altura (> 50 m)
    sentPayload = null;
    els['coord-tech-floor-h-m'].value = '51';
    await ui.saveTechBenchmarksFromUI();
    assert.equal(sentPayload, null, 'No debe enviar si altura > 50 m');
    assert.equal(lastNotice.type, 'warning');

    // Límite superior E (> 200)
    sentPayload = null;
    els['coord-tech-floor-h-m'].value = '10';
    els['coord-tech-floor-e'].value = '201';
    await ui.saveTechBenchmarksFromUI();
    assert.equal(sentPayload, null, 'No debe enviar si E > 200');
    assert.equal(lastNotice.type, 'warning');

    // resetTechBenchmarksDefaults
    if (typeof ui.resetTechBenchmarksDefaults === 'function') {
        ui.resetTechBenchmarksDefaults();
        assert.equal(els['coord-tech-floor-h-m'].value, '8');
        assert.equal(els['coord-tech-floor-e'].value, '20');
        assert.equal(els['coord-tech-flights-target'].value, '3');
    }

    ctx.document.getElementById = origGet;
});

test('v2.1.91 Sub-bloque C: contratos GF-2190-01..04 y GF-2184-01 (PHP + JS)', () => {
    const read = (rel) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
    const apiPhp = read('api/index.php');
    const gamPhp = read('api/gamification.php');
    const stateJs = read('js/state.js');
    const gamJs = read('js/gamification.js');
    const contractsPhp = read('api/contracts.php');

    assert.ok(apiPhp.includes('floor($flightsTargetFloat) !== $flightsTargetFloat'), 'GF-2190-01: techFlightsTarget debe exigir entero estricto');
    assert.ok(gamPhp.includes('is_finite($rawFH)') && gamPhp.includes('is_finite($rawFE)') && gamPhp.includes('is_finite($rawFT)'), 'GF-2190-02: computeTechBenchmarksFromSamplesServer debe usar is_finite()');
    assert.ok(apiPhp.includes('$maxAllowedLwTs = (int)round(microtime(true) * 1000) + 300000;'), 'GF-2190-03: leagueWeightsUpdatedAt debe acotarse contra reloj adelantado');
    assert.ok(stateJs.includes('async saveTechBenchmarks(payload)') && stateJs.includes('clearTimeout(this.syncTimer)'), 'GF-2190-04: saveTechBenchmarks debe cancelar syncTimer');
    assert.ok(gamJs.includes('Análisis y reflexión económica'), 'GF-2184-01: JS F4-C02 actualizado');
    assert.ok(contractsPhp.includes('Análisis y reflexión económica'), 'GF-2184-01: PHP F4-C02 actualizado');
    assert.equal(gamJs.includes('Cierre Fiscal ECO'), false, 'GF-2184-01: JS sin texto antiguo Cierre Fiscal ECO');
    assert.equal(contractsPhp.includes('Cierre Fiscal ECO'), false, 'GF-2184-01: PHP sin texto antiguo Cierre Fiscal ECO');
});
