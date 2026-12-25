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
    assert.equal(dashHtml.includes('Saldo libre'), true);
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

test('V2141-03: Acceso directo del CEO a Contratos, detección multi-fase y globo rojo sin cambiar versión', () => {
    const { ctx, ui, state } = setupCeoContext();
    const pastIso = new Date(Date.now() - 86400000 * 5).toISOString().slice(0, 16);
    const pastEndIso = new Date(Date.now() - 86400000 * 2).toISOString().slice(0, 16);
    const openStartIso = new Date(Date.now() - 3600000).toISOString().slice(0, 16);
    const openEndIso = new Date(Date.now() + 86400000).toISOString().slice(0, 16);

    // 1) Todas las ventanas cerradas -> CEO ve Auxiliar en 4.ª tarjeta y botón 🤝 Contratos sin globo rojo
    state.data.config.contractWindows = {
        I: { openDate: pastIso, closeDate: pastEndIso },
        II: { openDate: pastIso, closeDate: pastEndIso },
        III: { openDate: pastIso, closeDate: pastEndIso },
        IV: { openDate: pastIso, closeDate: pastEndIso }
    };
    assert.deepEqual(Array.from(state.getOpenContractWindowPhases(state.data.companies.astra)), []);

    const dashCeo = makeFakeElement('vp');
    ui.viewDashboard(dashCeo);
    const ceoHtml = dashCeo.children.map(c => c.innerHTML).join('\n');
    // En v2.1.48 la cabecera de Sala de Mando elimina Contratos/Supervisión duplicados y deja solo Auxiliar
    assert.equal(ceoHtml.includes('[ 🤝 Contratos ]'), false);
    assert.equal(ceoHtml.includes('ui.modalCreateAuxRole()'), true);
    assert.equal(ceoHtml.includes('👥 Auxiliar'), true);

    // Cabecera Auxiliar (no ve botón de gestionar Auxiliar)
    state.user = { admin: false, coId: 'astra', role: 'AUXILIAR' };
    state.data.companies.astra.auxRoleDept = 'CEO';
    const dashAux = makeFakeElement('vp');
    ui.viewDashboard(dashAux);
    const auxHtml = dashAux.children.map(c => c.innerHTML).join('\n');
    assert.equal(auxHtml.includes('[ 🤝 Contratos ]'), false);
    assert.equal(auxHtml.includes('ui.modalCreateAuxRole()'), false);

    state.user = { admin: false, coId: 'astra', role: 'CEO' };
    const toolsClosed = ui.getStudentHomeTools(state.data.companies.astra, 'CEO');
    assert.equal(toolsClosed.length, 3);
    assert.equal(toolsClosed.some(t => t.id === 'aux'), true);
    assert.equal(toolsClosed.some(t => t.id === 'contracts'), false);

    const homeClosedVp = makeFakeElement('vp');
    ui.viewStudentHome(homeClosedVp);
    const homeClosedHtml = homeClosedVp.children.map(c => c.innerHTML).join('\n');
    assert.equal(homeClosedHtml.includes('lg:grid-cols-3'), true);
    assert.equal(homeClosedHtml.includes('🤝 Contratos'), false);

    // 2) Ventana Fase I abierta por fecha SIN Presupuesto Inicial entregado -> muestra Contratos ("Falta Presupuesto") + globo rojo 1
    state.data.config.contractWindows.I = { openDate: openStartIso, closeDate: openEndIso };
    delete state.data.companies.astra.deliverables.budgetInitial;
    assert.deepEqual(Array.from(state.getOpenContractWindowPhases(state.data.companies.astra)), ['I']);
    const toolsPhase1NoBudget = ui.getStudentHomeTools(state.data.companies.astra, 'CEO');
    const ctrCard1 = toolsPhase1NoBudget.find(t => t.id === 'contracts');
    assert.ok(ctrCard1);
    assert.equal(ctrCard1.badge, 'Falta Presupuesto');
    assert.equal(ctrCard1.alertCount, 1);

    // 3) Ventana Fase II abierta mientras currentPhase = 'I' -> detecta F-II, muestra "Abierta · F-II" y globo rojo 1 en Inicio, Sala de Mando y #badge-contracts
    state.data.config.contractWindows.I = { openDate: pastIso, closeDate: pastEndIso };
    state.data.config.contractWindows.II = { openDate: openStartIso, closeDate: openEndIso };
    assert.deepEqual(Array.from(state.getOpenContractWindowPhases(state.data.companies.astra)), ['II']);
    const toolsOpenF2 = ui.getStudentHomeTools(state.data.companies.astra, 'CEO');
    assert.equal(toolsOpenF2.length, 3);
    const ctrCard2 = toolsOpenF2.find(t => t.id === 'contracts');
    assert.ok(ctrCard2);
    assert.equal(ctrCard2.badge, 'Abierta · F-II');
    assert.equal(ctrCard2.alertCount, 1);
    assert.equal(toolsOpenF2.some(t => t.id === 'aux'), false);

    const homeOpenVp = makeFakeElement('vp');
    ui.viewStudentHome(homeOpenVp);
    const homeOpenHtml = homeOpenVp.children.map(c => c.innerHTML).join('\n');
    assert.equal(homeOpenHtml.includes('lg:grid-cols-3'), true);
    assert.equal(homeOpenHtml.includes('👥 Auxiliar'), false, 'Inicio CEO ya no duplica el botón Auxiliar (v2.1.67)');
    assert.equal(homeOpenHtml.includes('bg-red-500 text-white'), true);

    const dashOpenVp = makeFakeElement('vp');
    ui.viewDashboard(dashOpenVp);
    const dashOpenHtml = dashOpenVp.children.map(c => c.innerHTML).join('\n');
    assert.equal(dashOpenHtml.includes('ui.modalCreateAuxRole()'), true);

    const badgeContractsEl = makeFakeElement('badge-contracts');
    badgeContractsEl.classList.add('hidden');
    ctx.document.getElementById = (id) => (id === 'badge-contracts' ? badgeContractsEl : null);
    ui.updateBadges();
    assert.equal(badgeContractsEl.innerText, 1);
    assert.equal(badgeContractsEl.classList.contains('hidden'), false);

    // 4) Tras firmar el contrato de Fase II con ventana abierta -> mantiene tarjeta Contratos ("En curso") y desaparece el globo rojo
    state.data.companies.astra.contracts = { II: { contractId: 'F2-C01', status: 'EN_CURSO', title: 'Contrato 2', company: 'AEE', reward: 150 } };
    const toolsSigned = ui.getStudentHomeTools(state.data.companies.astra, 'CEO');
    const ctrCardSigned = toolsSigned.find(t => t.id === 'contracts');
    assert.ok(ctrCardSigned);
    assert.equal(ctrCardSigned.badge, 'En curso');
    assert.equal(ctrCardSigned.alertCount, 0);
    ui.updateBadges();
    assert.equal(badgeContractsEl.classList.contains('hidden'), true);

    // Rol no-CEO (FINANZAS): ya no duplica el botón Contratos en Inicio (vive fijo en la barra superior con #badge-contracts)
    state.user = { admin: false, coId: 'astra', role: 'FINANZAS' };
    state.data.companies.astra.contracts = {};
    const homeFinVp = makeFakeElement('vp');
    ui.viewStudentHome(homeFinVp);
    const homeFinHtml = homeFinVp.children.map(c => c.innerHTML).join('\n');
    assert.equal(homeFinHtml.includes('🤝 Contratos'), false);
    ui.updateBadges();
    assert.equal(badgeContractsEl.innerText, 1);
    assert.equal(badgeContractsEl.classList.contains('hidden'), false);

    // Todas las clases responsive usadas deben existir en css/tailwind.css
    const css = read('css/tailwind.css');
    for (const cls of ['sm\\:grid-cols-2', 'sm\\:grid-cols-3', 'sm\\:col-span-2', 'lg\\:col-span-1', 'lg\\:grid-cols-4', 'lg\\:flex', 'lg\\:flex-row', 'bg-red-500']) {
        assert.equal(css.includes(cls), true, `Falta clase compilada en css/tailwind.css: ${cls}`);
    }
});

test('V2143-01: getCeoDeptPulseData y openTeamPulseReadOnlyModal incluyen entregables abiertos sin enviar por departamento', () => {
    const { ctx, ui, state, co } = setupCeoContext({
        deliverables: {
            preliminaryReport: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/1Prelim/edit' },
            budgetInitial: { status: 'SUBMITTED_TO_CEO', driveUrl: 'https://docs.google.com/spreadsheets/d/1Eco/edit' }
        }
    });
    // Fase I desbloqueada; budgetInitial ya está en SUBMITTED_TO_CEO (no cuenta como pendiente del dpto), preliminaryReport ya entregado
    // Otros entregables abiertos de Fase I (MKT / OPS) deben aparecer como pendientes
    ui.isPhaseUnlocked = (p) => p === 'I';
    ui.isDeliverableLocked = (k) => !['preliminaryReport', 'budgetInitial', 'brandIdentity_dec', 'lenPressRelease', 'mathBudgetCheck', 'opsPlan'].includes(k);

    const pulse1 = ui.getCeoDeptPulseData(co);
    assert.equal(pulse1.TEC.count, 0);
    assert.equal(pulse1.FIN.count, 0);
    assert.equal(pulse1.MKT.count >= 1, true);
    assert.equal(pulse1.MKT.items.some(it => it.label.includes('Entregable MKT pendiente:')), true);

    // Fase III: hoja_taller_fyq sin iniciar debe ir a TEC, no a OPS
    ui.isPhaseUnlocked = (p) => p === 'I' || p === 'III';
    ui.isDeliverableLocked = (k) => k !== 'hoja_taller_fyq';
    const pulse3 = ui.getCeoDeptPulseData(co);
    assert.equal(pulse3.TEC.items.some(it => it.label.includes('Hoja de Taller')), true);
    assert.equal(pulse3.OPS.items.some(it => it.label.includes('Hoja de Taller')), false);

    // Modal openTeamPulseReadOnlyModal muestra "... y X pendiente(s) más" si hay > 3 ítems
    ui.isDeliverableLocked = () => false;
    co.cart = [{ id: 'X1', qty: 1 }];
    co.deliverables = {};
    let modalHtml = '';
    ui.showModal = (_t, html) => { modalHtml = html; };
    ui.openTeamPulseReadOnlyModal('astra');
    assert.equal(modalHtml.includes('Dirección General (CEO)'), true);
    assert.equal(modalHtml.includes('pendiente(s)'), true);
    const pulseAll = ui.getCeoDeptPulseData(co);
    if (pulseAll.TEC.count > 3 || pulseAll.FIN.count > 3 || pulseAll.MKT.count > 3 || pulseAll.OPS.count > 3) {
        assert.equal(modalHtml.includes('pendiente(s) más'), true);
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

    const submitBlk = extractBlock(php, "case 'SUBMIT_DELIVERABLE':", 16500);
    assert.equal(submitBlk.includes("if (\$status === 'SUBMITTED_TO_CEO')"), true);
    assert.equal(submitBlk.includes("\$existingStUpper === 'SUBMITTED_TO_CEO' && !empty(\$existingDoc['submittedToCeoAt'])"), true);

    const ceoRevBlk = extractBlock(php, "case 'CEO_REVIEW_DELIVERABLE':", 16500);
    assert.equal(ceoRevBlk.includes("\$currentDoc['submittedToCeoAt']"), true);

    // Blindaje POST /api/state: B2B_BUY_REQUEST no puede inyectar partialExecuted y deliverables/pressReleases son 100% solo lectura para alumnos
    const postB2bBlk = extractBlock(php, "} elseif ((\$iOrd['type'] ?? '') === 'B2B_BUY_REQUEST') {", 3500);
    assert.equal(postB2bBlk.includes("unset(\$iOrd['partialExecuted'], \$iOrd['lastPartialAt'], \$iOrd['executedAt'], \$iOrd['approvedAt'])"), true);
    assert.equal(postB2bBlk.includes("'PARCIAL_EJECUTADO'"), true);
    assert.equal(postB2bBlk.includes("strtoupper(trim("), true);

    const postDelivBlk = extractBlock(php, "// ledger, balance, launchLicense, deliverables y pressReleases son 100% solo lectura", 600);
    assert.equal(postDelivBlk.includes("\$incCo['deliverables'] = is_array(\$otherCo['deliverables'] ?? null)"), true);
    assert.equal(postDelivBlk.includes("\$incCo['pressReleases'] = is_array(\$otherCo['pressReleases'] ?? null)"), true);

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

test('V2144-01: Opción B — globo flotante en #badge-contracts, pulso <= 48h, auto-apertura fase, franja guía y desaparición al firmar', () => {
    const authSrc = read('js/auth.js');
    assert.equal(authSrc.includes('absolute top-1.5 right-1'), true);
    assert.equal(authSrc.includes('bg-red-500 text-white'), true);
    assert.equal(authSrc.includes('ui.contractsPhaseTab=null'), true);

    const { ctx, ui, state } = setupCeoContext();
    const pastIso = new Date(Date.now() - 86400000 * 5).toISOString().slice(0, 16);
    const pastEndIso = new Date(Date.now() - 86400000 * 2).toISOString().slice(0, 16);
    const openStartIso = new Date(Date.now() - 3600000).toISOString().slice(0, 16);
    const end72hIso = new Date(Date.now() + 72 * 3600000).toISOString().slice(0, 16);
    const end12hIso = new Date(Date.now() + 12 * 3600000).toISOString().slice(0, 16);

    // 1) Ventana > 48h (72h): globo visible SIN animate-pulse
    state.data.config.contractWindows = {
        I: { openDate: pastIso, closeDate: pastEndIso },
        II: { openDate: openStartIso, closeDate: end72hIso },
        III: { openDate: pastIso, closeDate: pastEndIso },
        IV: { openDate: pastIso, closeDate: pastEndIso }
    };
    const badgeEl = makeFakeElement('badge-contracts');
    badgeEl.classList.add('hidden');
    ctx.document.getElementById = (id) => (id === 'badge-contracts' ? badgeEl : null);
    ui.updateBadges();
    assert.equal(badgeEl.classList.contains('hidden'), false);
    assert.equal(badgeEl.classList.contains('animate-pulse'), false);

    // 2) Ventana <= 48h (12h): globo visible SIN animate-pulse (accesibilidad TDAH Fase 1)
    state.data.config.contractWindows.II.closeDate = end12hIso;
    ui.updateBadges();
    assert.equal(badgeEl.classList.contains('hidden'), false);
    assert.equal(badgeEl.classList.contains('animate-pulse'), false);

    // 3) viewContracts auto-selecciona Fase II, muestra globo en subpestaña y fase, y franja guía para CEO vs TECNICO
    ui.contractsSubTab = 'contracts';
    ui.contractsPhaseTab = null;
    ui.isContractPhaseUnlocked = (ph) => ph === 'I' || ph === 'II';
    const vpCeo = makeFakeElement('vp');
    ui.viewContracts(vpCeo);
    const ceoHtml = vpCeo.children.map(c => c.innerHTML).join('\n');
    assert.equal(ui.contractsPhaseTab, 'II');
    assert.equal(ceoHtml.includes('absolute top-1.5 right-1'), true);
    assert.equal(ceoHtml.includes('Elegid y firmad 1 contrato antes del'), true);

    state.user = { admin: false, coId: 'astra', role: 'TECNICO' };
    const vpTec = makeFakeElement('vp');
    ui.viewContracts(vpTec);
    const tecHtml = vpTec.children.map(c => c.innerHTML).join('\n');
    assert.equal(tecHtml.includes('Avisa al CEO para firmarlo antes del'), true);

    // 4) Al firmar, desaparecen globo y franja guía
    state.data.companies.astra.contracts = { II: { contractId: 'F2-C01', status: 'EN_CURSO', title: 'Contrato 2', company: 'AEE', reward: 150 } };
    ui.updateBadges();
    assert.equal(badgeEl.classList.contains('hidden'), true);
    assert.equal(badgeEl.classList.contains('animate-pulse'), false);
    const vpSigned = makeFakeElement('vp');
    ui.viewContracts(vpSigned);
    const signedHtml = vpSigned.children.map(c => c.innerHTML).join('\n');
    assert.equal(signedHtml.includes('Elegid y firmad 1 contrato'), false);
    assert.equal(signedHtml.includes('Avisa al CEO para firmarlo'), false);

    // Clases Tailwind compiladas
    const css = read('css/tailwind.css');
    for (const cls of ['top-1\\.5', 'right-1', 'pr-7', 'pl-3\\.5', 'sm\\:pl-4', 'pl-2', 'bg-red-500', 'bg-red-950\\/60', 'border-red-500\\/70', 'text-red-100', 'animate-pulse']) {
        assert.equal(css.includes(cls), true, `Falta clase compilada en css/tailwind.css: ${cls}`);
    }
});
