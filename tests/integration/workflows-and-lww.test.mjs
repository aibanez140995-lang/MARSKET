// tests/integration/workflows-and-lww.test.mjs
// Pruebas de integración de flujos B2C/B2B/BOM, fusión LWW (state.mergeData), tombstones y privacidad.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

test('Flujo integrado B2C con Brent 2 decimales -> Reserva Finanzas -> Recepción -> BOM -> Suelo de coste en vuelo', () => {
    const ctx = createMarsketContext();
    const { state, gamification } = ctx;

    const cfg = {
        featureFlags: { brent: 'all' },
        brent: { enabled: true, baseUsd: 80, currentUsd: 80.52, mode: 'capped15' }
    };
    const pO03 = gamification.getEffectiveCatalogPrice({ id: 'O03', name: 'Punta de Plástico PET', price: 75 }, cfg);
    const pE01 = gamification.getEffectiveCatalogPrice({ id: 'E01', name: 'Vinagre', price: 2 }, cfg);
    assert.equal(pO03, 75.49);
    assert.equal(pE01, 2.01);

    const co = {
        id: 'co_int_1',
        initialBalance: 2400,
        balance: 2400,
        ledger: [],
        bom: [],
        orders: [
            {
                id: 'ORD-100',
                status: 'APROBADO_FINANZAS',
                total: 77.50,
                items: [
                    { id: 'O03', name: 'Punta PET', price: pO03, qty: 1 },
                    { id: 'E01', name: 'Vinagre', price: pE01, qty: 1 }
                ]
            }
        ]
    };

    // Durante APROBADO_FINANZAS el saldo libre descuenta el pedido comprometido
    assert.equal(state.getCommittedB2CBalance(co), 77.5);
    assert.equal(state.getFreeVirtualBalance(co), 2322.5);

    // Pasa a EJECUTADO (Aduana + Recepción Ops) y se registra en Ledger + BOM
    co.orders[0].status = 'EJECUTADO';
    co.ledger.push({ id: 'tx_ord_100', delta: -77.50 });
    co.balance = state.calculateBalance(co);
    co.bom = ['ORD-100-0', 'ORD-100-1'];

    assert.equal(co.balance, 2322.5);
    assert.equal(state.getCommittedB2CBalance(co), 0);

    const bomCost = state.calculateBomCost(co);
    assert.equal(bomCost, 77.5);

    // Suelo de coste en Banco de Pruebas
    const declaredCost = 40;
    const effectiveFlightCost = Math.max(declaredCost, bomCost);
    assert.equal(effectiveFlightCost, 77.5);
});

test('Flujo integrado B2B parcial: separar lote de 4 unidades en 2 activas + 2 en venta excluye del BOM las puestas en venta', () => {
    const ctx = createMarsketContext();
    const { state } = ctx;

    const co = {
        id: 'co_b2b',
        bom: ['ORD-200-0', 'ORD-200-1'],
        orders: [
            {
                id: 'ORD-200',
                status: 'EJECUTADO',
                items: [
                    { id: 'E02', name: 'Bicarbonato', price: 5.03, qty: 2 },
                    { id: 'E02', name: 'Bicarbonato', price: 5.03, qty: 2, b2bStatus: 'EN_VENTA' }
                ]
            }
        ]
    };

    assert.equal(state.calculateBomCost(co), 10.06);
});

test('mergeData: tombstones evitan resurrección, alumno no pisa deliverableSchedule, pedido EJECUTADO no retrocede y vuelo verificado persiste', () => {
    const ctx = createMarsketContext();
    const { state } = ctx;

    state.user = { admin: false, coId: 'co_a1', role: 'TECNICO' };

    const serverData = {
        config: {
            updatedAt: 2000,
            currentPhase: 'II',
            deliverableSchedule: { hoja_taller_fyq: { phase: 'III', openDate: '2027-02-15T00:00' } },
            teachers: { FYQ: { name: 'Profe FyQ' } }
        },
        deletedCompanyIds: ['co_deleted'],
        companies: {
            co_a1: {
                id: 'co_a1',
                deletedLedgerTxIds: ['tx_bad'],
                ledger: [{ id: 'tx_ok', delta: -10, timestamp: 2000 }],
                orders: [{ id: 'ord1', status: 'EJECUTADO', updatedAt: 2000, items: [{ id: 'O03', price: 75, qty: 1, executed: true }] }],
                flightTests: [{ id: 'fl_1', updatedAt: 1500, verified: true, heightVerifiedMm: 18500, verifiedBy: 'MAT' }]
            }
        }
    };

    const localData = {
        config: {
            updatedAt: 9999999999999,
            currentPhase: 'III',
            deliverableSchedule: { hoja_taller_fyq: { phase: 'I', openDate: '2026-01-01T00:00' } },
            teachers: { FYQ: { name: 'Profe FyQ', pin: '1234', pinUpdatedAt: 5000 } }
        },
        deletedCompanyIds: [],
        companies: {
            co_deleted: { id: 'co_deleted', name: 'Fantasma' },
            co_a1: {
                id: 'co_a1',
                deletedLedgerTxIds: [],
                ledger: [
                    { id: 'tx_ok', delta: -10, timestamp: 2000 },
                    { id: 'tx_bad', delta: 500, timestamp: 3000 }
                ],
                orders: [{ id: 'ord1', status: 'APROBADO_DOCENTE', updatedAt: 2500, items: [{ id: 'O03', price: 75, qty: 1, executed: false }] }],
                flightTests: [{ id: 'fl_1', updatedAt: 2500, verified: false, heightVerifiedMm: null }]
            }
        }
    };

    const merged = state.mergeData(serverData, localData);

    // Tombstone de empresa y de ledger
    assert.equal(merged.companies.co_deleted, undefined);
    assert.equal(merged.companies.co_a1.ledger.some((tx) => tx.id === 'tx_bad'), false);

    // Alumno no puede sobreescribir el cronograma del servidor con caché local vieja
    assert.equal(merged.config.deliverableSchedule.hoja_taller_fyq.phase, 'III');

    // Pedido EJECUTADO en servidor no retrocede a APROBADO_DOCENTE
    assert.equal(merged.companies.co_a1.orders[0].status, 'EJECUTADO');

    // Verificación oficial de vuelo en servidor persiste frente a edición local sin verificar
    assert.equal(merged.companies.co_a1.flightTests[0].verified, true);
    assert.equal(merged.companies.co_a1.flightTests[0].heightVerifiedMm, 18500);

    // PIN docente local nunca se borra por una respuesta sanitizada sin pin
    assert.equal(merged.config.teachers.FYQ.pin, '1234');
});

test('showModal() limpia max-w-md y cualquier max-w-* previo al abrir modales anchos (p. ej. max-w-5xl)', () => {
    const clsSet = new Set(['terminal-border', 'bg-mars-card', 'max-w-lg', 'w-full']);
    const modalBox = {
        classList: {
            [Symbol.iterator]: () => clsSet.values(),
            add: (...args) => args.forEach(a => clsSet.add(a)),
            remove: (...args) => args.forEach(a => clsSet.delete(a)),
            contains: (c) => clsSet.has(c)
        }
    };
    const ctx = createMarsketContext();
    const prevQuerySelector = ctx.document.querySelector;
    ctx.document.querySelector = (sel) => (sel === '#modal-overlay > div' ? modalBox : prevQuerySelector(sel));
    ctx.ui.showModal('Carta', '<p>Test</p>', '', 'max-w-md');
    assert.equal(modalBox.classList.contains('max-w-md'), true);

    ctx.ui.showModal('Redacción Órbita.', '<p>Editor</p>', '', 'max-w-5xl');
    assert.equal(modalBox.classList.contains('max-w-md'), false, 'max-w-md no debe quedar pegada');
    assert.equal(modalBox.classList.contains('max-w-5xl'), true, 'Debe aplicarse max-w-5xl');
});

test('mergeData conserva brandApproval con timestamp monotónico más reciente', () => {
    const ctx = createMarsketContext();
    const { state } = ctx;
    state.user = { admin: false, coId: 'co_a1', role: 'MARKETING' };

    const serverData = {
        config: { updatedAt: 1000 },
        companies: {
            co_a1: {
                id: 'co_a1',
                updatedAt: 3000,
                brandUpdatedAt: 3000,
                brandApproval: { status: 'PENDIENTE', driveUrl: 'https://docs.google.com/document/d/123', updatedAt: 3000 }
            }
        }
    };
    const localData = {
        config: { updatedAt: 1000 },
        companies: {
            co_a1: {
                id: 'co_a1',
                updatedAt: 2000,
                brandUpdatedAt: 2000,
                brandApproval: { status: 'PENDIENTE_CEO', driveUrl: 'https://docs.google.com/document/d/123', updatedAt: 2000 }
            }
        }
    };
    const merged = state.mergeData(serverData, localData);
    assert.equal(merged.companies.co_a1.brandApproval.status, 'PENDIENTE');
    assert.equal(merged.companies.co_a1.brandUpdatedAt, 3000);
});
