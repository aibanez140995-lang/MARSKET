// tests/unit/ui-noise-reduction.test.mjs
// Pruebas del Bloque B: HUD móvil limpio, Centro de Avisos Unificado, Rescate Números Rojos y etiquetas humanas.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');

test('index.html incluye #hud-btn-mobile-more sin punto verde animate-pulse decorativo', () => {
    const html = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    assert.equal(html.includes('id="hud-btn-mobile-more"'), true, 'Falta #hud-btn-mobile-more en index.html');
    assert.equal(html.includes('bg-mars-green shadow-[0_0_8px_#00ff66] animate-pulse'), false, 'El punto verde parpadeante decorativo debe haberse eliminado');
});

test('renderUnifiedAlertsBar devuelve vacío sin alertas y colapsa avisos/vencimientos en #student-alerts-hub', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { coId: 'co_b1', role: 'FINANZAS', admin: false, isVip: false };
    const co = {
        id: 'co_b1',
        name: 'AstraTest',
        balance: 500,
        deliverables: {
            budgetInitial: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/spreadsheets/d/abc123' }
        },
        notifications: []
    };
    state.data.config = state.data.config || {};
    state.data.config.deliverableSchedule = {
        budgetInitial: { deadline: '2099-12-31' },
        preliminaryReport: { deadline: '2099-12-31' },
        brandIdentity_dec: { deadline: '2099-12-31' },
        investorDossier: { deadline: '2099-12-31' },
        decisionDiary_dec: { deadline: '2099-12-31' },
        lenPressRelease: { deadline: '2099-12-31' }
    };
    state.data.companies = { co_b1: co };

    assert.equal(ui.renderUnifiedAlertsBar(co), '', 'Sin avisos ni vencimientos no debe renderizar caja');

    co.notifications.push({
        id: 'NOTIF-ERR-1',
        role: 'ALL',
        type: 'error',
        message: '⚖️ NUEVA SANCIÓN AEE: -100 €v',
        date: '11/12/2026',
        read: false
    });
    const html = ui.renderUnifiedAlertsBar(co);
    assert.equal(html.includes('id="student-alerts-hub"'), true, 'Debe renderizar #student-alerts-hub');
    assert.equal(html.includes('1 aviso'), true, 'Debe indicar contador de avisos');
    assert.equal(html.includes('border-red-500/80'), true, 'Los avisos error deben destacarse en rojo');
    assert.equal(html.includes('NUEVA SANCIÓN AEE'), true, 'Debe mostrar vista previa de la sanción');
});

test('formatOrderStatusLabel traduce estados crudos sin guiones bajos visibles', () => {
    const ctx = createMarsketContext();
    const { ui } = ctx;
    const rawStates = [
        'PENDIENTE_FINANZAS',
        'APROBADO_FINANZAS',
        'EJECUTADO',
        'PENDIENTE_CEO',
        'SUBMITTED_TO_CEO',
        'DEVUELTO_A_TECNICO',
        'EN_TALLER_OPERARIO'
    ];
    for (const st of rawStates) {
        const label = ui.formatOrderStatusLabel(st);
        assert.equal(label.includes('_'), false, `La etiqueta de ${st} no debe contener guiones bajos: ${label}`);
        assert.notEqual(label, st, `${st} debe traducirse a lenguaje humano`);
    }
});

test('viewResolutions colapsa 0 sanciones en <details> y lo deja abierto si hay sanciones', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { coId: 'co_c1', role: 'FINANZAS', admin: false, isVip: false };
    const co = {
        id: 'co_c1',
        name: 'NovaRocket',
        balance: 1000,
        sanctions: [],
        executiveResolutions: [],
        votingMotions: [],
        deliverables: {},
        contracts: {}
    };
    state.data.companies = { co_c1: co };

    const elClean = ctx.document.createElement('div');
    ui.viewResolutions(elClean);
    const cleanHtml = elClean.children[0]?.innerHTML || '';
    assert.equal(cleanHtml.includes('<details id="crisis-resolutions-panel"'), true, 'Con 0 sanciones debe colapsar en <details>');
    assert.equal(cleanHtml.includes('Sin sanciones (0 multas)'), true);

    co.sanctions.push({ id: 'SANC-1', agency: 'AESA', article: 'Art. 1', reason: 'Retraso', amount: -100, date: '11/12/2026' });
    const elWithSanc = ctx.document.createElement('div');
    ui.viewResolutions(elWithSanc);
    const sancHtml = elWithSanc.children[0]?.innerHTML || '';
    assert.equal(sancHtml.includes('<div id="crisis-resolutions-panel"'), true, 'Con sanciones debe mostrarse abierto');
    assert.equal(sancHtml.includes('Historial de Sanciones de la Startup'), true);
});

test('renderCatalog en modo consulta muestra 1 único banner y cero repeticiones de Solo Dpto. Técnico', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { coId: 'co_c2', role: 'MARKETING', admin: false, isVip: false };
    state.data.companies = { co_c2: { id: 'co_c2', name: 'AstroMkt', balance: 500, cart: [] } };
    state.data.catalog = [
        { id: 'P01', name: 'Botella', category: 'Fuselaje', price: 10, unit: 'ud', origin: 'Local' },
        { id: 'P02', name: 'Paracaídas', category: 'Recuperación', price: 20, unit: 'ud', origin: 'Local' }
    ];

    const html = ui.renderCatalog();
    assert.equal(html.includes('Modo consulta:'), true, 'Debe mostrar 1 banner único de modo consulta');
    assert.equal(html.includes('Solo Dpto. Técnico'), false, 'No debe repetir Solo Dpto. Técnico por tarjeta');
});

test('isTemplateDriveUrl detecta URLs /copy en tiempo real para checkDriveInputLive', () => {
    const ctx = createMarsketContext();
    const { ui } = ctx;
    const res = ui.isTemplateDriveUrl('https://docs.google.com/document/d/1ZZXK7bWALAII8XjB2hXyg4aLYzgDKxrEkNMklySDk4I/copy');
    assert.equal(res.isTemplate, true, 'Debe detectar /copy como plantilla oficial');
    const cleanRes = ui.isTemplateDriveUrl('https://docs.google.com/document/d/1MiDocumentoPropio1234567890/edit');
    assert.equal(cleanRes.isTemplate, false, 'Un enlace propio no debe marcarse como plantilla');
});

test('approveOrder exige confirmAction universal (saldo holgado y ajustado) y ejecuta al confirmar (v2.1.61)', async () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { coId: 'co_c3', role: 'FINANZAS', admin: false, isVip: false };
    let confirmCalls = 0;
    let lastConfirmCb = null;
    let executedCalls = 0;
    ui.confirmAction = (_title, _msg, cb) => { confirmCalls++; lastConfirmCb = cb; };
    state.executeAction = async () => { executedCalls++; return { success: true }; };

    state.data.companies = {
        co_c3: {
            id: 'co_c3',
            name: 'FinTest',
            balance: 500,
            orders: [
                { id: 'ORD-1', status: 'PENDIENTE_FINANZAS', total: 50, items: [{ id: 'P01', name: 'Pieza', price: 50, qty: 1 }], timestamp: Date.now() },
                { id: 'ORD-2', status: 'PENDIENTE_FINANZAS', total: 450, items: [{ id: 'P02', name: 'Motor', price: 450, qty: 1 }], timestamp: Date.now() }
            ],
            ledger: []
        }
    };

    await ui.approveOrder('ORD-1');
    assert.equal(confirmCalls, 1, 'Con saldo holgado también muestra resumen de confirmación (v2.1.61)');
    assert.equal(executedCalls, 0, 'No debe ejecutar hasta confirmar');
    await lastConfirmCb();
    assert.equal(executedCalls, 1, 'Debe aprobar tras confirmar ORD-1');

    await ui.approveOrder('ORD-2');
    assert.equal(confirmCalls, 2, 'Con freeAfter <= 100 €v también pide confirmación');
    await lastConfirmCb();
    assert.equal(executedCalls, 2, 'Debe aprobar tras confirmar ORD-2');
});
