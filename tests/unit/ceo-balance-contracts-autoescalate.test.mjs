// tests/unit/ceo-balance-contracts-autoescalate.test.mjs
// Regresión v2.1.41:
// 1. Claridad de saldo libre y reservado para el CEO (Sala de Mando, HUD y Startup HQ)
// 2. Estado de 1.ª compra en Licencia AESA (PEND. FINANZAS / PEND. OPERACIONES / recepción parcial)
// 3. Acceso directo del CEO a Contratos (Sala de Mando y Startup HQ) con clases responsive compiladas
// 4. Margen de 3 h para el CEO en el visado automático (< 24 h) y anti-spoofing de submittedToCeoAt

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

const read = (rel) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

function extractBlock(src, marker, span = 4000) {
    const idx = src.indexOf(marker);
    assert.notEqual(idx, -1, `No se encontró el marcador: ${marker}`);
    return src.slice(idx, idx + span);
}

function makeFakeElement(id = '') {
    return {
        id,
        innerHTML: '',
        innerText: '',
        className: '',
        title: '',
        dataset: {},
        children: [],
        attributes: {},
        classList: {
            _set: new Set(),
            add(...cs) { cs.forEach(c => this._set.add(c)); },
            remove(...cs) { cs.forEach(c => this._set.delete(c)); },
            contains(c) { return this._set.has(c); },
            toggle(c, f) { if (f === undefined) { this._set.has(c) ? this._set.delete(c) : this._set.add(c); } else if (f) this._set.add(c); else this._set.delete(c); }
        },
        appendChild(ch) { this.children.push(ch); return ch; },
        setAttribute(k, v) { this.attributes[k] = String(v); if (k === 'title') this.title = String(v); },
        removeAttribute(k) { delete this.attributes[k]; if (k === 'title') this.title = ''; }
    };
}

function setupCeoContext(coOverrides = {}, cfgOverrides = {}) {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    const baseCo = {
        id: 'astra',
        name: 'Astra Space',
        classGroup: 'A',
        balance: 2400,
        ledger: [{ id: 'L1', concept: 'Capital inicial', delta: 2400, date: '01/10/2026' }],
        orders: [],
        deliverables: {
            preliminaryReport: {
                status: 'DELIVERED_TO_TEACHER',
                driveUrl: 'https://docs.google.com/document/d/1PrelimTest/edit'
            }
        },
        contracts: {},
        marketingCampaigns: [],
        aiPrompts: [],
        flightTests: [],
        votingMotions: [],
        notifications: [],
        ...coOverrides
    };
    state.data = state.migrate({
        config: {
            currentPhase: 'I',
            featureFlags: { cards: 'off', league: 'off', medals: 'off', brent: 'off' },
            ...cfgOverrides
        },
        companies: { astra: baseCo },
        news: []
    });
    state.user = { admin: false, coId: 'astra', role: 'CEO' };
    return { ctx, state, ui, co: state.data.companies.astra };
}

test('V2141-01: Sala de Mando, HUD y Startup HQ muestran Saldo Libre y Reservado cuando Finanzas aprueba un pedido', () => {
    const { ctx, state, ui, co } = setupCeoContext({
        balance: 2400,
        ledger: [{ id: 'L1', concept: 'Capital inicial', delta: 2400, date: '01/10/2026' }],
        orders: [
            {
                id: 'ORD-101',
                type: 'B2C_ORDER',
                status: 'APROBADO_FINANZAS',
                items: [{ id: 'C1', name: 'Botella', price: 320, qty: 1, executed: false }]
            }
        ]
    });
    // En migrate() el balance se recalcula desde ledger; aseguramos balance=2400 en el objeto resultante
    co.balance = 2400;

    const dashVp = makeFakeElement('viewport');
    ui.viewDashboard(dashVp);
    const dashHtml = dashVp.children.map(c => c.innerHTML).join('\n');
    assert.equal(dashHtml.includes('Tesorería Libre'), true);
    assert.equal(dashHtml.includes('2080.00 €v'), true);
    assert.equal(dashHtml.includes('Caja: 2400.00 €v'), true);
    assert.equal(dashHtml.includes('Reservado: -320.00 €v (pend. Ops)'), true);

    const homeVp = makeFakeElement('viewport');
    ui.viewStudentHome(homeVp);
    const homeHtml = homeVp.children.map(c => c.innerHTML).join('\n');
    assert.equal(homeHtml.includes('2080 €v'), true);
    assert.equal(homeHtml.includes('Saldo libre'), true);

    const balEl = makeFakeElement('hud-balance');
    const infoEl = makeFakeElement('hud-user-info');
    ctx.document.getElementById = (id) => {
        if (id === 'hud-balance') return balEl;
        if (id === 'hud-user-info') return infoEl;
        return null;
    };
    ui.updateHUD();
    assert.equal(balEl.innerHTML.includes('2080.00 €v'), true);
    assert.equal(balEl.innerHTML.includes('(libre)'), true);
    assert.equal(balEl.title.includes('En caja: 2400.00 €v'), true);
    assert.equal(balEl.title.includes('Reservado pendiente de Operaciones: 320.00 €v'), true);
});

test('V2141-02: Licencia AESA distingue PEND. FINANZAS, PEND. OPERACIONES y recepción parcial (partialExecuted)', () => {
    // 1) Pedido en Finanzas
    const c1 = setupCeoContext({
        orders: [{ id: 'ORD-1', type: 'B2C_ORDER', status: 'PENDIENTE_FINANZAS', items: [{ id: 'A', price: 100, qty: 1 }] }]
    });
    const vpFin = makeFakeElement('vp');
    c1.ui.viewDashboard(vpFin);
    const htmlFin = vpFin.children.map(c => c.innerHTML).join('\n');
    assert.equal(htmlFin.includes('PEND. FINANZAS'), true);

    // 2) Pedido aprobado por Finanzas pendiente de Operaciones
    const c2 = setupCeoContext({
        orders: [{ id: 'ORD-2', type: 'B2C_ORDER', status: 'APROBADO_FINANZAS', items: [{ id: 'A', price: 100, qty: 1, executed: false }] }]
    });
    const vpOps = makeFakeElement('vp');
    c2.ui.viewDashboard(vpOps);
    const htmlOps = vpOps.children.map(c => c.innerHTML).join('\n');
    assert.equal(htmlOps.includes('PEND. OPERACIONES'), true);

    // 3) Recepción parcial: hasCompletedPurchase debe devolver true y desbloquear AESA
    const c3 = setupCeoContext({
        orders: [{ id: 'ORD-3', type: 'B2C_ORDER', status: 'APROBADO_FINANZAS', partialExecuted: true, items: [{ id: 'A', price: 100, qty: 1, executed: true }, { id: 'B', price: 50, qty: 1, executed: false }] }]
    });
    assert.equal(c3.state.hasCompletedPurchase(c3.co), true);
    assert.equal(c3.state.isLaunchLicenseUnlocked(c3.co), true);
    const vpPart = makeFakeElement('vp');
    c3.ui.viewDashboard(vpPart);
    const htmlPart = vpPart.children.map(c => c.innerHTML).join('\n');
    assert.equal(htmlPart.includes('Tramitar AESA'), true);

    // Paridad en PHP REQUEST_LAUNCH_LICENSE
    const php = read('api/index.php');
    const aesaPhp = extractBlock(php, "case 'REQUEST_LAUNCH_LICENSE':", 3500);
    assert.equal(aesaPhp.includes("partialExecuted"), true);
    assert.equal(aesaPhp.includes("['executed']"), true);
});

test('V2141-03: Acceso directo del CEO a Contratos en Sala de Mando y Startup HQ sin botones descolgados y clases Tailwind compiladas', () => {
    const { ui, state } = setupCeoContext();

    // Cabecera CEO (3 botones -> sm:grid-cols-3 lg:flex)
    const dashCeo = makeFakeElement('vp');
    ui.viewDashboard(dashCeo);
    const ceoHtml = dashCeo.children.map(c => c.innerHTML).join('\n');
    assert.equal(ceoHtml.includes("ui.contractsSubTab='contracts'; ui.navigate('contracts')"), true);
    assert.equal(ceoHtml.includes('[ 🤝 Contratos ]'), true);
    assert.equal(ceoHtml.includes('sm:grid-cols-3'), true);
    assert.equal(ceoHtml.includes('lg:flex lg:flex-row'), true);

    // Cabecera Auxiliar (2 botones -> sm:grid-cols-2 lg:flex)
    state.user = { admin: false, coId: 'astra', role: 'AUXILIAR' };
    state.data.companies.astra.auxRoleDept = 'CEO';
    const dashAux = makeFakeElement('vp');
    ui.viewDashboard(dashAux);
    const auxHtml = dashAux.children.map(c => c.innerHTML).join('\n');
    assert.equal(auxHtml.includes('[ 🤝 Contratos ]'), true);
    assert.equal(auxHtml.includes('sm:grid-cols-2'), true);

    // Startup HQ tools CEO (5 tarjetas -> lg:grid-cols-5 y última impar sm:col-span-2 lg:col-span-1)
    state.user = { admin: false, coId: 'astra', role: 'CEO' };
    const tools = ui.getStudentHomeTools(state.data.companies.astra, 'CEO');
    assert.equal(tools.length, 5);
    assert.equal(tools.some(t => t.id === 'contracts'), true);

    const homeVp = makeFakeElement('vp');
    ui.viewStudentHome(homeVp);
    const homeHtml = homeVp.children.map(c => c.innerHTML).join('\n');
    assert.equal(homeHtml.includes('lg:grid-cols-5'), true);
    assert.equal(homeHtml.includes('sm:col-span-2 lg:col-span-1'), true);

    // Todas las clases responsive usadas deben existir en css/tailwind.css
    const css = read('css/tailwind.css');
    for (const cls of ['sm\\:grid-cols-2', 'sm\\:grid-cols-3', 'sm\\:col-span-2', 'lg\\:col-span-1', 'lg\\:grid-cols-5', 'lg\\:flex', 'lg\\:flex-row']) {
        assert.equal(css.includes(cls), true, `Falta clase compilada en css/tailwind.css: ${cls}`);
    }
});

test('V2141-04: Margen de 3 h para el CEO en visado automático y blindaje anti-spoofing de submittedToCeoAt', () => {
    const php = read('api/index.php');
    const autoFn = extractBlock(php, 'function autoEscalateCompanyDeliverablesServer(', 2200);
    assert.equal(autoFn.includes('($dlMs - $nowMs) >= 86400000'), true);
    assert.equal(autoFn.includes("submittedToCeoAt"), true);
    assert.equal(autoFn.includes('min($submittedToCeoMs + 10800000, $dlMs)'), true);
    assert.equal(autoFn.includes('if ($nowMs < $graceUntilMs) continue;'), true);

    const maybeFn = extractBlock(php, 'function maybeAutoEscalateDeliverablesServer(', 4000);
    assert.equal(maybeFn.includes("submittedToCeoAt"), true);
    assert.equal(maybeFn.includes('min($subCeoMs + 10800000, $dlMs)'), true);

    const submitBlk = extractBlock(php, "case 'SUBMIT_DELIVERABLE':", 10500);
    assert.equal(submitBlk.includes("if (\$status === 'SUBMITTED_TO_CEO')"), true);
    assert.equal(submitBlk.includes("\$existingStUpper === 'SUBMITTED_TO_CEO' && !empty(\$existingDoc['submittedToCeoAt'])"), true);

    const ceoRevBlk = extractBlock(php, "case 'CEO_REVIEW_DELIVERABLE':", 9000);
    assert.equal(ceoRevBlk.includes("\$currentDoc['submittedToCeoAt']"), true);

    // Blindaje POST /api/state: B2B_BUY_REQUEST no puede inyectar partialExecuted y SUBMITTED_TO_CEO no se puede degradar
    const postB2bBlk = extractBlock(php, "} elseif ((\$iOrd['type'] ?? '') === 'B2B_BUY_REQUEST') {", 3500);
    assert.equal(postB2bBlk.includes("unset(\$iOrd['partialExecuted'], \$iOrd['lastPartialAt'], \$iOrd['executedAt'], \$iOrd['approvedAt'])"), true);
    assert.equal(postB2bBlk.includes("'PARCIAL_EJECUTADO'"), true);
    assert.equal(postB2bBlk.includes("strtoupper(trim("), true);

    const postDelivBlk = extractBlock(php, "\$sLockedAutoEsc = \$sDel && !empty(\$sDel['autoEscalatedByDeadline'])", 900);
    assert.equal(postDelivBlk.includes("\$sLockedCeoQueue"), true);
    assert.equal(postDelivBlk.includes("\$sLockedCeoQueue || \$sDT > \$lDT"), true);

    // Simulación matemática exacta de los 5 escenarios de la ventana de cortesía
    const H = 3600000;
    const dlMs = Date.UTC(2026, 11, 20, 23, 59, 0);
    const shouldAutoEscalate = (nowMs, submittedToCeoMs) => {
        if ((dlMs - nowMs) >= 24 * H) return false;
        if (submittedToCeoMs > 0) {
            const graceUntilMs = Math.min(submittedToCeoMs + 3 * H, dlMs);
            if (nowMs < graceUntilMs) return false;
        }
        return true;
    };
    // 1. Falta > 24 h: nunca escala
    assert.equal(shouldAutoEscalate(dlMs - 25 * H, dlMs - 30 * H), false);
    // 2. Entregado hace 10 h, faltan 20 h: escala inmediatamente al entrar en < 24 h
    assert.equal(shouldAutoEscalate(dlMs - 20 * H, dlMs - 30 * H), true);
    // 3. Entregado a 18 h del cierre, ha pasado 1 h (faltan 17 h): NO escala (en margen CEO de 3 h)
    assert.equal(shouldAutoEscalate(dlMs - 17 * H, dlMs - 18 * H), false);
    // 4. Entregado a 18 h del cierre, han pasado 3 h (faltan 15 h): SÍ escala
    assert.equal(shouldAutoEscalate(dlMs - 15 * H, dlMs - 18 * H), true);
    // 5. Entregado a 1 h del cierre: a los 30 min NO escala; justo al cierre (dlMs) SÍ escala
    assert.equal(shouldAutoEscalate(dlMs - 0.5 * H, dlMs - 1 * H), false);
    assert.equal(shouldAutoEscalate(dlMs, dlMs - 1 * H), true);
});
