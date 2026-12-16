// tests/unit/locks-balance-and-privacy.test.mjs
// Pruebas unitarias de saldo, números rojos, BOM, candados de fase/entregables, URLs Drive y sanitización Zero-PII.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

test('calculateBalance suma deltas deduplicados por id y respeta deletedLedgerTxIds', () => {
    const ctx = createMarsketContext();
    const { state } = ctx;

    const co = {
        initialBalance: 2400,
        deletedLedgerTxIds: ['tx_del'],
        ledger: [
            { id: 'tx_1', delta: -150.25 },
            { id: 'tx_1', delta: -150.25 }, // duplicado
            { id: 'tx_2', delta: 50.5 },
            { id: 'tx_del', delta: -999 } // tombstone
        ]
    };

    assert.equal(state.calculateBalance(co), 2300.25);
});

test('Números Rojos: bloquea alumnos con balance <= 0 €v y exime a docentes', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;

    state.user = { admin: false, coId: 'co_1', role: 'FINANZAS' };
    state.data.companies = {
        co_1: { id: 'co_1', balance: 0 }
    };
    assert.equal(ui.isCompanyBankrupt(), true);

    state.data.companies.co_1.balance = -25;
    assert.equal(ui.isCompanyBankrupt(), true);

    state.data.companies.co_1.balance = 0.01;
    assert.equal(ui.isCompanyBankrupt(), false);

    state.data.companies.co_1.balance = -50;
    state.user = { admin: true, role: 'COORD_AEE' };
    assert.equal(ui.isCompanyBankrupt(), false);
});

test('calculateBomCost suma ítems recibidos en BOM y excluye ítems puestos o vendidos en B2B', () => {
    const ctx = createMarsketContext();
    const { state } = ctx;

    const co = {
        bom: ['ord1-0', 'ord1-1', 'ord1-2'],
        orders: [
            {
                id: 'ord1',
                status: 'EJECUTADO',
                items: [
                    { id: 'O03', price: 75.49, qty: 1 }, // activo
                    { id: 'E01', price: 2.01, qty: 2, b2bStatus: 'EN_VENTA' }, // excluido
                    { id: 'E02', price: 5.03, qty: 2 } // activo: 10.06
                ]
            }
        ]
    };

    assert.equal(state.calculateBomCost(co), 85.55);
});

test('Candados: Hoja de Taller bloqueada antes de Fase III salvo SUBMITTED_TO_CEO; fase manual desbloquea Fase II; AESA exige preliminar', () => {
    const ctx = createMarsketContext();
    const { state } = ctx;

    state.user = { admin: false, coId: 'co_a1', role: 'TECNICO' };
    state.data.config = state.data.config || {};
    state.data.config.currentPhase = 'II';
    state.data.config.deliverableSchedule = {
        hoja_taller_fyq: { phase: 'III', openDate: '2099-02-15T00:00' }
    };

    const co = {
        id: 'co_a1',
        deliverables: {
            hoja_taller_fyq: { status: 'DRAFT_TECNICO', driveUrl: 'https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQr/edit' }
        }
    };

    // Un borrador de Hoja de Taller NO debe desbloquear Fase III ni saltarse el candado
    assert.equal(state.isDeliverableLocked('hoja_taller_fyq', co), true);

    // Si ya fue elevada al CEO o estamos en Fase III manual, se desbloquea
    co.deliverables.hoja_taller_fyq.status = 'SUBMITTED_TO_CEO';
    assert.equal(state.isDeliverableLocked('hoja_taller_fyq', co), false);

    // Fase II manual desbloquea isPhaseUnlocked('II')
    assert.equal(state.isPhaseUnlocked('II', co), true);

    // Licencia AESA (DOC_14) requiere preliminaryReport en DELIVERED_TO_TEACHER con driveUrl y 1.ª compra válida
    co.orders = [{ id: 'O1', status: 'EJECUTADO' }];
    co.deliverables.preliminaryReport = { status: 'SUBMITTED_TO_CEO', driveUrl: 'https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQr/edit' };
    assert.equal(state.isLaunchLicenseUnlocked(co), false);

    co.deliverables.preliminaryReport.status = 'DELIVERED_TO_TEACHER';
    assert.equal(state.isLaunchLicenseUnlocked(co), true);
});

test('validateStudentDriveUrl acepta Drive/Docs válidos y rechaza webs externas o plantillas oficiales; sanitizeForLocalStorage limpia secretos', () => {
    const ctx = createMarsketContext();
    const { state, ui, OFFICIAL_DOC_TEMPLATES } = ctx;

    const validRes = ui.validateStudentDriveUrl('https://docs.google.com/document/d/1ZxYwVuTsRqPoNmLkJiH/edit', null, { label: 'Acta' });
    assert.equal(validRes.valid, true);

    const invalidDomain = ui.validateStudentDriveUrl('https://example.com/malicious', null, { label: 'Acta' });
    assert.equal(invalidDomain.valid, false);

    if (OFFICIAL_DOC_TEMPLATES && OFFICIAL_DOC_TEMPLATES.statutes) {
        const templateRes = ui.validateStudentDriveUrl(OFFICIAL_DOC_TEMPLATES.statutes.templateUrl, null, { label: 'Estatutos' });
        assert.equal(templateRes.valid, false);
    }

    const sanitized = state.sanitizeForLocalStorage({
        config: {
            teachers: { FYQ: { name: 'Profe', pin: '1234' } }
        },
        companies: {
            co_a1: {
                id: 'co_a1',
                authVault: { CEO: 'VLT_xxx' },
                accessCode: '9999',
                inactivityReports: [{ id: 'hr_1', reason: 'No trabaja' }],
                roles: { CEO: { pin: '1111' } }
            }
        }
    });

    assert.equal(sanitized.config.teachers.FYQ.pin, undefined);
    assert.equal(sanitized.companies.co_a1.authVault, undefined);
    assert.equal(sanitized.companies.co_a1.accessCode, undefined);
    assert.equal(sanitized.companies.co_a1.inactivityReports, undefined);
});
