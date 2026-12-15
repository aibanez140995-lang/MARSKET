import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

const read = (rel) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

describe('Visibilidad de fases actuales/pasadas, doble candado AESA y aviso 1ª compra Técnico', () => {
    it('printStudentRoleCheatSheetPDF filtra entregables hasta activePhaseNum (sin fases futuras)', () => {
        const ctx = createMarsketContext();
        const { state, ui } = ctx;
        state.user = { admin: false, role: 'CEO', coId: 'CO-1' };
        state.data = {
            companies: { 'CO-1': { id: 'CO-1', name: 'AERO', classGroup: 'A' } },
            config: {
                phaseSchedule: {
                    I: { start: '2026-11-01', end: '2026-12-31' },
                    II: { start: '2027-01-01', end: '2027-02-28' },
                    III: { start: '2027-03-01', end: '2027-04-15' },
                    IV: { start: '2027-04-16', end: '2027-05-10' },
                    V: { start: '2027-05-11', end: '2027-05-20' }
                },
                deliverableSchedule: {}
            }
        };
        ui.getCurrentPhaseInfo = () => ({ key: 'I', name: 'Fase I: Fundación y Viabilidad' });
        let writtenHtml = '';
        ctx.window.open = () => ({
            document: {
                open() {},
                write(html) { writtenHtml = String(html || ''); },
                close() {}
            },
            focus() {},
            print() {}
        });

        ui.printStudentRoleCheatSheetPDF('CEO');
        assert.match(writtenHtml, /Fase I ★/);
        assert.doesNotMatch(writtenHtml, /Fase II(?!\w)|Fase III|Fase IV/);
        assert.doesNotMatch(writtenHtml, /Informe Técnico Final Comparativo/);
    });

    it('viewRoleDeliverables oculta las pestañas bloqueadas de fases futuras', () => {
        const ctx = createMarsketContext();
        const { state, ui } = ctx;
        state.user = { admin: false, role: 'TECNICO', coId: 'CO-1' };
        state.data = {
            companies: { 'CO-1': { id: 'CO-1', name: 'AERO', classGroup: 'A', deliverables: {}, ledger: [] } },
            config: { phaseSchedule: { I: { start: '2026-11-01', end: '2026-12-31' }, II: { start: '2027-01-01', end: '2027-02-28' } } }
        };
        ui.getCurrentPhaseKey = () => 'I';
        ui.isPhaseUnlocked = (p) => p === 'I';
        const host = { innerHTML: '', appendChild(n) { this.innerHTML += n.innerHTML || ''; } };
        ui.viewRoleDeliverables(host);
        assert.match(host.innerHTML, /Fase I/);
        assert.doesNotMatch(host.innerHTML, /🔒 Fase II/);
        assert.doesNotMatch(host.innerHTML, /🔒 Fase III/);
    });

    it('isLaunchLicenseUnlocked exige preliminar entregado Y compra EJECUTADO/PARCIAL_EJECUTADO (cliente + PHP)', () => {
        const ctx = createMarsketContext();
        const { state } = ctx;
        state.user = { admin: false, role: 'CEO', coId: 'CO-1' };
        const co = {
            id: 'CO-1',
            deliverables: { preliminaryReport: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/abc/edit' } },
            orders: [{ id: 'ORD-1', status: 'APROBADO_FINANZAS' }]
        };
        assert.equal(state.hasPreliminaryDelivered(co), true);
        assert.equal(state.hasCompletedPurchase(co), false);
        assert.equal(state.isLaunchLicenseUnlocked(co), false);

        co.orders.push({ id: 'ORD-2', status: 'EJECUTADO' });
        assert.equal(state.hasCompletedPurchase(co), true);
        assert.equal(state.isLaunchLicenseUnlocked(co), true);

        const php = read('api/index.php');
        assert.match(php, /case 'REQUEST_LAUNCH_LICENSE':[\s\S]*?EJECUTADO[\s\S]*?PARCIAL_EJECUTADO[\s\S]*?AESA_PURCHASE_REQUIRED/);
    });

    it('viewEngineering muestra #tech-first-purchase-banner si Técnico tiene 0 pedidos válidos y lo oculta cuando ya compró', () => {
        const ctx = createMarsketContext();
        const { state, ui } = ctx;
        state.user = { admin: false, role: 'TECNICO', coId: 'CO-1' };
        const co = { id: 'CO-1', name: 'AERO', classGroup: 'A', orders: [], catalog: [], cart: [] };
        state.data = { companies: { 'CO-1': co }, config: {} };
        ui.viewMarket = () => {};
        ui.viewTech = () => {};
        ui.viewTechWorkshop = () => {};

        const vp1 = { innerHTML: '', children: [], appendChild(n) { this.children.push(n); this.innerHTML += n.innerHTML || ''; } };
        ui.viewEngineering(vp1);
        assert.match(vp1.innerHTML, /PRIMERA COMPRA OBLIGATORIA/);

        co.orders = [{ id: 'ORD-1', status: 'PENDIENTE_FINANZAS' }];
        const vp2 = { innerHTML: '', children: [], appendChild(n) { this.children.push(n); this.innerHTML += n.innerHTML || ''; } };
        ui.viewEngineering(vp2);
        assert.doesNotMatch(vp2.innerHTML, /PRIMERA COMPRA OBLIGATORIA/);
    });
});
