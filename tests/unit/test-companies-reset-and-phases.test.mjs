import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

const read = (rel) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

describe('Empresas TEST por fase (TEST-2222/3333/4444) y hotfix reset stdClass', () => {
    it('api/index.php y api/gamification.php evitan el crash de stdClass en admin/reset-test-company', () => {
        const apiPhp = read('api/index.php');
        const gamPhp = read('api/gamification.php');

        assert.match(gamPhp, /function isBuiltinSandboxCid\(/);
        assert.match(gamPhp, /is_array\(\$oCo\['achievements'\] \?\? null\)/);
        assert.match(gamPhp, /is_array\(\$oCo\['achievements'\] \?\? null\)\s*&&\s*isset\(\$oCo\['achievements'\]\['EXC_04'\]\)/);

        // El endpoint reset-test-company debe aceptar los 5 sandboxes y ejecutar reconcileExclusiveMedalsServer ANTES de finalizeEmptyMapObjectsForJsonServer
        const rstIdx = apiPhp.indexOf("if ($endpoint === 'admin/reset-test-company')");
        assert.notEqual(rstIdx, -1);
        const rstBlock = apiPhp.slice(rstIdx, rstIdx + 24000);
        assert.match(rstBlock, /isBuiltinSandboxCid\(\$targetCid\)/);
        const recPos = rstBlock.indexOf('reconcileExclusiveMedalsServer(');
        const finDirectPos = rstBlock.indexOf('finalizeEmptyMapObjectsForJsonServer(');
        const finStatePos = rstBlock.indexOf('finalizeStateMapsForJsonServer(');
        const finPos = finDirectPos !== -1 ? finDirectPos : finStatePos;
        assert.notEqual(recPos, -1);
        assert.notEqual(finPos, -1);
        assert.equal(recPos < finPos, true, 'finalizeEmptyMapObjectsForJsonServer/finalizeStateMapsForJsonServer debe ir DESPUÉS de reconcileExclusiveMedalsServer');

        // POST /api/state debe proteger simulatedPhase tanto para alumnos como para no-coordinadores
        assert.match(apiPhp, /'unlockAllContracts',\s*'simulatedPhase',\s*'initialBalance'/);
        assert.match(apiPhp, /array_key_exists\('simulatedPhase',\s*\$sCo\)/);
    });

    it('state.migrate() crea TEST-0000, TEST-1111, TEST-2222, TEST-3333 y TEST-4444 con grupo TEST', () => {
        const ctx = createMarsketContext();
        const { state } = ctx;
        state.data.companies = {};
        state.data = state.migrate(state.data);

        const expected = [
            ['sandbox_master', 'TEST-0000', true, undefined],
            ['sandbox_student', 'TEST-1111', false, undefined],
            ['sandbox_phase2', 'TEST-2222', false, 'II'],
            ['sandbox_phase3', 'TEST-3333', false, 'III'],
            ['sandbox_phase4', 'TEST-4444', false, 'IV']
        ];
        for (const [cid, code, unlockAll, simPh] of expected) {
            const co = state.data.companies[cid];
            assert.ok(co, `Falta ${cid}`);
            assert.equal(co.classGroup, 'TEST');
            assert.equal(co.isTestCompany, true);
            assert.equal(co.unlockAllContracts, unlockAll);
            assert.equal(co.simulatedPhase, simPh);
            assert.equal(state.getCompanyCode(co), code);
        }
    });

    it('TEST-2222 (Fase II) trae Fase I completa, BOM activo, saldo consistente y desbloquea solo hasta Fase II', () => {
        const ctx = createMarsketContext();
        const { state, ui } = ctx;
        state.data.companies = {};
        state.data.config = { ...(state.data.config || {}), phaseSchedule: { I: { start: '2026-11-02', end: '2026-12-15' }, II: { start: '2026-12-16', end: '2027-02-15' }, III: { start: '2027-02-16', end: '2027-03-31' }, IV: { start: '2027-04-01', end: '2027-04-30' }, V: { start: '2027-05-19', end: '2027-05-19' } } };
        state.data = state.migrate(state.data);
        state.user = { admin: false, role: 'CEO', coId: 'sandbox_phase2' };

        const co2 = state.data.companies.sandbox_phase2;
        assert.equal(Object.values(co2.deliverables).filter(d => d && d.status === 'DELIVERED_TO_TEACHER').length, 5);
        assert.equal(state.hasCompletedPurchase(co2), true);
        assert.equal(state.calculateBomCost(co2), 285);
        assert.equal(co2.balance, 2115); // 2400 - 435 + 150
        assert.equal(state.isLaunchLicenseUnlocked(co2), true);

        assert.equal(ui.getCurrentPhaseInfo().key, 'II');
        assert.equal(state.isPhaseUnlocked('I', co2), true);
        assert.equal(state.isPhaseUnlocked('II', co2), true);
        assert.equal(state.isPhaseUnlocked('III', co2), false);
        assert.equal(state.isDeliverableLocked('flightDiary_f2', co2), false);
        assert.equal(state.isDeliverableLocked('hoja_taller_fyq', co2), true);
        assert.equal(state.isContractSelectionWindowOpen('II', co2), true);
        assert.equal(state.isContractSelectionWindowOpen('III', co2), false);
    });

    it('TEST-3333 (Fase III) y TEST-4444 (Fase IV) traen sus fases previas, AESA aprobada y vuelos verificados', () => {
        const ctx = createMarsketContext();
        const { state, ui } = ctx;
        state.data.companies = {};
        state.data = state.migrate(state.data);

        const co3 = state.data.companies.sandbox_phase3;
        state.user = { admin: false, role: 'TECNICO', coId: 'sandbox_phase3' };
        assert.equal(Object.values(co3.deliverables).filter(d => d && d.status === 'DELIVERED_TO_TEACHER').length, 12);
        assert.equal(co3.launchLicense?.status, 'APROBADA');
        assert.equal(co3.flightTests.length, 3);
        assert.equal(ui.getCurrentPhaseInfo().key, 'III');
        assert.equal(state.isPhaseUnlocked('III', co3), true);
        assert.equal(state.isPhaseUnlocked('IV', co3), false);

        const co4 = state.data.companies.sandbox_phase4;
        state.user = { admin: false, role: 'CEO', coId: 'sandbox_phase4' };
        assert.equal(Object.values(co4.deliverables).filter(d => d && d.status === 'DELIVERED_TO_TEACHER').length, 18);
        assert.equal(co4.flightTests.length, 5);
        assert.equal(ui.getCurrentPhaseInfo().key, 'IV');
        assert.equal(state.isPhaseUnlocked('IV', co4), true);
    });

    it('v2.1.25: notas semilla en TEST-2222/3333/4444 (JS+PHP), logo con ring-inset, badge HUD TEST y guard en quickLoginTestCompanyRole', async () => {
        const ctx = createMarsketContext(['js/auth.js']);
        const { state, ui, auth } = ctx;
        state.data.companies = {};
        state.data = state.migrate(state.data);

        const co2 = state.data.companies.sandbox_phase2;
        const co3 = state.data.companies.sandbox_phase3;
        const co4 = state.data.companies.sandbox_phase4;
        assert.equal(co2.grades?.FYQ?.scores?.c1, 8.5);
        assert.equal(co2.grades?.ECO?.scores?.c2, 8.0);
        assert.equal(co3.grades?.MAT?.scores?.c4, 8.5);
        assert.equal(co4.grades?.FYQ?.scores?.c_ws, 8.5);
        assert.equal(co4.grades?.ECO?.scores?.c3, 8.5);

        const apiPhp = read('api/index.php');
        assert.match(apiPhp, /\$coT\['grades'\]\['FYQ'\]\['scores'\]\['c_ws'\]\s*=\s*8\.5/);
        assert.match(apiPhp, /\$coT\['grades'\]\['MAT'\]\s*=\s*\['scores'\s*=>\s*\['c1'\s*=>\s*8\.5/);

        // Logo sin recorte
        state.user = { admin: false, role: 'TECNICO', coId: 'sandbox_phase2' };
        ctx.gamification = { isFeatureEnabled: () => true };
        const logoHtml = ui.renderCompanyLogoHtml(co2);
        assert.match(logoHtml, /ring-inset/);
        assert.match(logoHtml, /m-0\.5/);

        // Etiqueta HUD TEST · FASE II
        const sandboxBadgeEl = { className: '', innerText: '', classList: { add() {}, remove() {} } };
        const origGetById = ctx.document.getElementById;
        ctx.document.getElementById = (id) => (id === 'hud-sandbox-badge' ? sandboxBadgeEl : origGetById(id));
        ui.updateHUD();
        assert.equal(sandboxBadgeEl.innerText, '🧪 ENTORNO TEST · FASE II');
        ctx.document.getElementById = origGetById;

        // Guard de acceso rápido: bloqueado si no es Coordinación o si no es sandbox oficial
        state.user = { admin: false, role: 'CEO', coId: 'sandbox_phase2' };
        assert.equal(await auth.quickLoginTestCompanyRole('sandbox_phase2', 'TECNICO'), false);
        state.user = { admin: true, role: 'COORD_FYQ' };
        assert.equal(await auth.quickLoginTestCompanyRole('astromars', 'CEO'), false);
    });
});
