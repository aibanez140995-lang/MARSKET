// tests/unit/tanda15-integration-fixes.test.mjs
// Pruebas de regresión de Tanda 15 (v2.1.57): ITV de integración 15A + 15B.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

const read = (rel) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

test('15A: contratos servidor y despliegue (AEE_INDEX_VIRTUAL, achievements, VIP/duels, W2/W3 defaultDate, RECALCULATE_MEDALS, reset-test-company, deploy abort)', () => {
    const gPhp = read('api/gamification.php');
    const cPhp = read('api/contracts.php');
    const iPhp = read('api/index.php');
    const deployJs = read('tools/deploy-cdmon.mjs');

    // 1. IGE público === privado desde la 1.ª materia
    assert.match(gPhp, /\$canShowAcadPublic\s*=\s*true;/);
    assert.match(gPhp, /\$igePublic\s*=\s*\$igePrivate;/);

    // 2. Desempate AEE_INDEX_VIRTUAL en Duelos (real siempre por delante del virtual)
    assert.match(gPhp, /if\s*\(!empty\(\$a\['isVirtual'\]\)\s*!==\s*!empty\(\$b\['isVirtual'\]\)\)/);

    // 3. F3-C05 lee config.phaseSchedule.III.end
    assert.match(cPhp, /\$config\['phaseSchedule'\]\['III'\]/);
    assert.match(cPhp, /\$p3Sched\['end'\]/);

    // 4. achievements y medalsCount 100% server-authoritative en POST /api/state
    assert.match(iPhp, /'duelWins',\s*'achievements',\s*'medalsCount'/);
    assert.doesNotMatch(iPhp, /\$mergedAch\s*=\s*\$iAch;/);

    // 5. Privacidad VIP-0000 y respeto de featureFlags.duels para alumnado (manteniendo deltaIgeCause para alumnos rivales)
    assert.match(gPhp, /\$ffDuels\s*=\s*normalizeFeatureFlagsServer/);
    assert.match(gPhp, /if\s*\(\$isVip\s*&&\s*\$wStatus\s*!==\s*'SETTLED'\)\s*continue;/);
    assert.match(gPhp, /unset\(\$copy\['prizeEurV'\],\s*\$copy\['stockDeltaPct'\],\s*\$copy\['stockBridgeKey'\],\s*\$copy\['deltaIgeCause'\],\s*\$copy\['tieBreakLabel'\]\);/);
    assert.match(gPhp, /'activeWindowId'\s*=>\s*\$isVip\s*\?\s*null\s*:/);

    // 6. Duelos W2/W3 fallback a defaultDate y fases dinámicas
    assert.match(gPhp, /getDeliverableOwnerMapServer/);
    assert.match(gPhp, /getDeliverablesPhaseMapServer/);
    assert.match(gPhp, /\$dlOwnerMap\[\$dk\]\['defaultDate'\]/);

    // 7. RECALCULATE_MEDALS reconcilia EXC_06/EXC_07
    assert.match(gPhp, /reconcileExclusiveMedalsServer\(\$state,\s*\$isTestCo,\s*\$nowMs,\s*\$nowIso,\s*\$curPhase,\s*\$triggerEvent\s*===\s*'RECALCULATE_MEDALS'\)/);

    // 8. reset-test-company reconcilia company_state de otras empresas TEST antes de redistribuir medallas
    assert.match(iPhp, /csCidReset\s*===\s*\$targetCid/);
    const occurrences = (iPhp.match(/csStmtReset/g) || []).length;
    assert.ok(occurrences >= 2 && occurrences <= 5, 'csStmtReset solo debe existir dentro de reset-test-company');

    // 9. deploy-cdmon.mjs aborta inmediatamente si falla un archivo antes de index.html/sw.js
    assert.match(deployJs, /\[ABORT\] Despliegue detenido tras fallo/);
    assert.match(deployJs, /failCount\+\+;[\s\S]*?break;/);
});

test('15B: F3-C05 usa phaseSchedule.III.end y DST 2-pass Europe/Madrid es exacto en 2027-03-28', () => {
    const ctx = createMarsketContext();
    const { gamification, state } = ctx;

    // F3-C05 con phaseSchedule.III.end personalizado
    const dlMs = gamification._getContractDeadlineMs('phase3Close', {
        phaseSchedule: { III: { end: '2027-04-07' } },
        phaseDeadlines: { III: { closeDate: '2027-03-31' } }
    });
    const expectedMs = state._parseMadridDateMs('2027-04-07', true);
    assert.equal(dlMs, expectedMs);

    // DST primavera Europe/Madrid (2027-03-28): 01:30 CET = 00:30 UTC; 03:30 CEST = 01:30 UTC
    assert.equal(
        gamification._parseMadridIsoToMs('2027-03-28T01:30:00'),
        Date.parse('2027-03-28T00:30:00Z'),
        '01:30 CET del cambio de hora debe ser 00:30 UTC'
    );
    assert.equal(
        gamification._parseMadridIsoToMs('2027-03-28T03:30:00'),
        Date.parse('2027-03-28T01:30:00Z'),
        '03:30 CEST del cambio de hora debe ser 01:30 UTC'
    );
    assert.equal(
        state._parseMadridDateMs('2027-03-28T01:30', false),
        Date.parse('2027-03-28T00:30:00Z')
    );

    // Pista W3 menciona "sin devolución"
    assert.match(gamification.getDuelBonusNextStepHint('final_sprint', { mktOrOrbitaPts: 2, deliverablesPts: 1 }), /sin devoluci/i);
});

test('15B: getStudentNextStep devuelve phase en entregas atrasadas y prioriza entrega real de Operaciones', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;

    // 1. Aula en Fase II con entrega atrasada de Fase I para Técnico
    state.data = { config: {}, companies: {} };
    state.data.config.currentPhase = 'II';
    state.data.config.phaseSchedule = {
        I: { start: '2026-11-01', end: '2026-12-15', locked: false },
        II: { start: '2026-12-16', end: '2027-02-15', locked: false },
        III: { start: '2027-02-16', end: '2027-03-31', locked: true },
        IV: { start: '2027-04-01', end: '2027-04-23', locked: true }
    };
    state.user = { admin: false, role: 'TECNICO', coId: 'CO_1' };
    state.data.companies = {
        CO_1: {
            id: 'CO_1',
            name: 'Vega Lab',
            classGroup: 'A',
            deliverables: {},
            orders: [],
            cart: [],
            aiPrompts: []
        }
    };
    const stepTec = ui.getStudentNextStep(state.data.companies.CO_1);
    assert.equal(stepTec.directActionView, 'role_deliverables');
    assert.equal(stepTec.phase, 'I', 'Debe abrir directamente Fase I para la entrega atrasada');

    // 2. Operaciones en Fase III con hoja_taller_fyq en DRAFT_TECNICO pero decisionDiary_dec de Fase I pendiente
    state.data.config.phaseSchedule.III.locked = false;
    state.data.config.currentPhase = 'III';
    state.user = { admin: false, role: 'OPERACIONES_IA', coId: 'CO_1' };
    state.data.companies.CO_1.deliverables = {
        hoja_taller_fyq: { status: 'DRAFT_TECNICO' }
    };
    state.data.companies.CO_1.orders = [{ id: 'O1', status: 'APROBADO_FINANZAS', type: 'B2C' }];
    const stepOps = ui.getStudentNextStep(state.data.companies.CO_1);
    assert.equal(stepOps.directActionView, 'role_deliverables', 'No debe ocultar la entrega atrasada propia de Operaciones');
    assert.equal(stepOps.phase, 'I');
});

test('15B: textos de docente no-COORD en Carta/IGE, icono SECRET_LOCKED.svg, modalAEEFine y manifest v2.1.57', () => {
    const uiCore = read('js/ui-core.js');
    const uiEmp = read('js/ui-empresa-core.js');
    const uiDoc = read('js/ui-docente-management.js');
    const manifest = read('manifest.json');

    // SECRET_LOCKED.svg (no locked.svg)
    assert.doesNotMatch(uiCore, /assets\/medals\/locked\.svg/);
    assert.match(uiCore, /assets\/medals\/SECRET_LOCKED\.svg/);

    // Botón Ver IGE para docentes no-COORD
    assert.match(uiCore, /state\.user\?\.admin \? '📊 Ver IGE' : '📊 Mi IGE'/);
    assert.match(uiCore, /state\.user\?\.admin \? '← Volver a la Carta' : '← Volver a mi Carta'/);

    // Ancla ceo-slogan-approval-panel eliminada para no-CEO
    assert.doesNotMatch(uiCore, /return \{ view: 'resolutions', subTab: 'gestiones', anchorId: 'ceo-slogan-approval-panel' \};/);

    // modalAEEFine usa Date.now() si el doc aún no llegó al docente
    assert.match(uiDoc, /const isDeliveredDoc = isLegacyDeliveredStr \|\| \['DELIVERED_TO_TEACHER', 'EVALUATED', 'GRADED', 'APPROVED'\]\.includes\(docStUpper\);/);

    // checkCoordinatorAccess en modalDenySpecialItem / confirmDenySpecialItem
    assert.match(uiDoc, /modalDenySpecialItem\(pid\)\s*\{\s*if \(!this\.checkCoordinatorAccess \|\| !this\.checkCoordinatorAccess\(\)\) return;/);
    assert.match(uiDoc, /async confirmDenySpecialItem\(pid\)\s*\{\s*if \(!this\.checkCoordinatorAccess \|\| !this\.checkCoordinatorAccess\(\)\) return;/);

    // ui-empresa-core limpieza
    assert.doesNotMatch(uiEmp, /const ceoSpecialItemsHtml = '';/);
    assert.match(uiEmp, /phaseFilter !== 'ALL' && earlierPhasesPending\.length > 0/);
    assert.match(uiEmp, /ui\.scrollToAnchor\('ceo-executive-tray'\)/);
    assert.match(uiEmp, /ui\.scrollToAnchor\('ceo-phase-radar-details'\)/);
    assert.match(uiEmp, /myRes\.qualified === false/);

    // manifest.json con query de versión actualizada
    assert.match(manifest, /\/logo\.jpg\?v=2\.1\.\d+/);
    assert.doesNotMatch(manifest, /2\.0\.33/);
});
