import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

test('MB2-#2 (MARKETING): returnedPressForMkt ignora F-I/III/IV del CEO y sí avisa en F-II (lenAd)', () => {
    const { ui, state } = createMarsketContext();
    state.data.config = {
        ...state.data.config,
        phase: 'I',
        phaseSchedule: {
            I: { start: '2026-09-01T00:00', end: '2026-12-22T23:59' },
            II: { start: '2026-12-23T00:00', end: '2027-02-15T23:59' },
            III: { start: '2027-02-16T00:00', end: '2027-03-31T23:59' },
            IV: { start: '2027-04-01T00:00', end: '2027-04-30T23:59' }
        }
    };
    state.user = { admin: false, isVip: false, role: 'MARKETING', coId: 'CO-01' };
    const coCeoReturned = {
        name: 'Alpha',
        classGroup: 'A',
        deliverables: {},
        pressReleases: {
            I: { status: 'RETURNED', title: 'NP Fase I' },
            III: { status: 'RETURNED', title: 'Reportaje Fase III' },
            IV: { status: 'RETURNED', title: 'Noticia Fase IV' }
        }
    };
    state.data.companies = { 'CO-01': coCeoReturned };
    const step1 = ui.getStudentNextStep(coCeoReturned);
    assert.ok(!String(step1.missionValue || '').includes('Nota de prensa'), 'MARKETING no debe ver Nota de prensa de F-I (CEO)');
    assert.ok(!String(step1.missionValue || '').includes('Reportaje'), 'MARKETING no debe ver Reportaje de F-III (CEO)');
    assert.ok(!String(step1.missionValue || '').includes('Noticia'), 'MARKETING no debe ver Noticia de F-IV (CEO)');

    const coMktReturned = {
        name: 'Alpha',
        classGroup: 'A',
        deliverables: {},
        pressReleases: {
            II: { status: 'RETURNED', title: 'Anuncio Fase II' }
        }
    };
    state.data.companies = { 'CO-01': coMktReturned };
    const step2 = ui.getStudentNextStep(coMktReturned);
    assert.equal(step2.missionLabel, 'Subsanación docente');
    assert.ok(String(step2.missionValue || '').includes('Anuncio publicitario'), 'MARKETING sí debe ver Anuncio publicitario F-II devuelto');
});

test('MB2-#3 (TECNICO): hoja_taller_fyq aparece en Escalón 1 (subsanación docente) y en turno de Técnico, pero no en EN_TALLER_OPERARIO', () => {
    const { ui, state, DELIVERABLES_DEF } = createMarsketContext();
    state.user = { admin: false, isVip: false, role: 'TECNICO', coId: 'CO-01' };
    ui.isDeliverableLocked = () => false;
    const allDelivered = {};
    for (const d of (DELIVERABLES_DEF || [])) {
        allDelivered[d.key] = { status: 'DELIVERED_TO_TEACHER', deliveredAt: Date.now() - 100000 };
    }

    const coTeacherRet = {
        name: 'Beta',
        classGroup: 'A',
        deliverables: {
            ...allDelivered,
            hoja_taller_fyq: {
                status: 'DEVUELTO_A_TECNICO',
                returnByTeacher: true,
                subsanacionDeadline: '2099-05-01T23:59'
            }
        }
    };
    state.data.companies = { 'CO-01': coTeacherRet };
    const stepRet = ui.getStudentNextStep(coTeacherRet);
    assert.equal(stepRet.missionLabel, 'Subsanación docente');
    assert.equal(stepRet.directActionView, 'tech_workshop');
    assert.equal(stepRet.workshopTab, 'hoja');
    assert.equal(stepRet.anchorId, 'tech-hoja-taller-panel');

    const coDraft = {
        name: 'Beta',
        classGroup: 'A',
        deliverables: {
            ...allDelivered,
            hoja_taller_fyq: { status: 'DRAFT_TECNICO' }
        }
    };
    state.data.companies = { 'CO-01': coDraft };
    const stepDraft = ui.getStudentNextStep(coDraft);
    assert.equal(stepDraft.directActionView, 'tech_workshop');
    assert.equal(stepDraft.workshopTab, 'hoja');
    assert.equal(stepDraft.anchorId, 'tech-hoja-taller-panel');

    const coOpsTurn = {
        name: 'Beta',
        classGroup: 'A',
        deliverables: {
            ...allDelivered,
            hoja_taller_fyq: { status: 'EN_TALLER_OPERARIO' }
        }
    };
    state.data.companies = { 'CO-01': coOpsTurn };
    const stepOps = ui.getStudentNextStep(coOpsTurn);
    assert.notEqual(stepOps.anchorId, 'tech-hoja-taller-panel', 'En turno de Operaciones no debe saltar a hoja del Técnico');
});

test('MB2-#4, #7, #8, #15 y #18 (ui-core.js + index.html): doble Salir, I+D special, Seguro Finanzas, alreadyThere 360px y Duelos con league=off', () => {
    const html = fs.readFileSync('index.html', 'utf8');
    assert.match(html, /id="hud-btn-vip-exit"[^>]*title="Cerrar sesión"/, '#hud-btn-vip-exit debe tener title="Cerrar sesión"');

    const { ui, state, document } = createMarsketContext();

    // #4: setHUDVisibility oculta #hud-action-bar en móvil para isStockGuest/isVip y lo muestra en sm:flex
    const actionBar = document.createElement('div');
    actionBar.id = 'hud-action-bar';
    const origGet = document.getElementById.bind(document);
    document.getElementById = (id) => (id === 'hud-action-bar' ? actionBar : origGet(id));

    state.user = { admin: false, isVip: false, isStockGuest: true, role: 'STOCK_GUEST', coId: null };
    ui.setHUDVisibility(true);
    assert.ok(actionBar.classList.contains('hidden'), '#hud-action-bar debe llevar hidden en móvil para isStockGuest');
    assert.ok(actionBar.classList.contains('sm:flex'), '#hud-action-bar debe llevar sm:flex en escritorio para isStockGuest');

    state.user = { admin: false, isVip: true, isStockGuest: false, role: 'VIP_READER', coId: null };
    ui.setHUDVisibility(true);
    assert.ok(actionBar.classList.contains('hidden'), '#hud-action-bar debe llevar hidden en móvil para isVip');
    assert.ok(actionBar.classList.contains('sm:flex'), '#hud-action-bar debe llevar sm:flex en escritorio para isVip');

    state.user = { admin: false, isVip: false, isStockGuest: false, role: 'CEO', coId: 'CO-01' };
    ui.setHUDVisibility(true);
    assert.ok(!actionBar.classList.contains('hidden'), '#hud-action-bar no debe estar oculto para alumno');
    assert.ok(actionBar.classList.contains('grid'), '#hud-action-bar debe usar grid para alumno');

    // #7: handleCompassHereAction no abre modalCheckout si anchorId === 'tech-special-items-panel'
    let checkoutCalled = false;
    let scrolledEl = null;
    const specialPanel = document.createElement('div');
    specialPanel.id = 'tech-special-items-panel';
    document.getElementById = (id) => (id === 'tech-special-items-panel' ? specialPanel : origGet(id));
    state.data.companies = { 'CO-01': { cart: [{ id: 'X1', qty: 1 }] } };
    ui.marketTab = 'SPECIAL';
    ui.modalCheckout = () => { checkoutCalled = true; };
    ui.scrollToElement = (el) => { scrolledEl = el; };
    ui.handleCompassHereAction('market', 'tech-special-items-panel');
    assert.equal(checkoutCalled, false, 'No debe abrir modalCheckout cuando se navega al panel de Especiales I+D');
    assert.equal(scrolledEl, specialPanel, 'Debe hacer scroll suave al panel #tech-special-items-panel');

    // #8: applyInsuranceTask redirige a home para FINANZAS y dashboard para CEO
    const src = fs.readFileSync('js/ui-core.js', 'utf8');
    assert.match(src, /directActionView\s*=\s*\(effectiveRole\s*===\s*'CEO'\)\s*\?\s*'dashboard'\s*:\s*'home';/);

    // #15: alreadyThere en renderNextStepCompass apila en móvil 360px
    assert.match(src, /if \(alreadyThere\) \{\s*return `\s*<div id="student-next-step-compass"[^>]*flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2/s);
    assert.match(src, /onclick="ui\.handleCompassHereAction[\s\S]*?w-full sm:w-auto shrink-0/);

    // #18: alreadyThere en Duelos cuando league='off' y duels='all'
    ui.current = 'contracts';
    ui.contractsSubTab = 'league';
    ui.leagueSubTab = 'ranking';
    state.data.config = { ...(state.data.config || {}), featureFlags: { ...(state.data.config?.featureFlags || {}), league: 'off', duels: 'all' } };
    ui.getStudentNextStep = () => ({
        isWaitingTurn: false,
        missionLabel: 'Duelos',
        missionValue: 'Completa desafío',
        dlBadge: null,
        directActionView: 'contracts',
        subTab: 'league',
        leagueSubTab: 'duels',
        anchorId: 'student-duels-panel',
        directActionLabel: 'Ver Duelos',
        tip: ''
    });
    const rendered = ui.renderNextStepCompass({ name: 'Alpha', classGroup: 'A' });
    assert.ok(rendered.includes('↓ Ir a la tarea'), 'Con league=off y duels=all debe reconocer alreadyThere y mostrar ↓ Ir a la tarea');
});

test('MB2-#9, #10, #11, #16 y notas MB1: truncado Bolsa, grid Órbita, justify-start titulares, tabla PROF-XXXX y guardas MB1', () => {
    const stockUi = fs.readFileSync('js/ui-stock-market.js', 'utf8');
    assert.match(stockUi, /class="w-full max-w-full text-xs text-slate-300 font-sans truncate mt-0\.5"/, '#9 truncado s.reason');

    const orbita = fs.readFileSync('js/ui-orbita.js', 'utf8');
    assert.match(orbita, /hasStockPulseBtn \? '' : 'col-span-2 sm:col-span-1 '/, '#10 col-span-2 condicional en Estudio A3');
    assert.match(orbita, /openWireArticleFullReader[\s\S]*?class="justify-start text-left w-full text-sm font-orbita-serif/, '#11 titular wire justify-start');
    assert.match(orbita, /openSavedArticleFullReader[\s\S]*?class="justify-start text-left block w-full text-2xl sm:text-4xl font-orbita-serif/, '#11 titular portada justify-start');

    const mgmt = fs.readFileSync('js/ui-docente-management.js', 'utf8');
    assert.match(mgmt, /<table class="w-full text-left border-separate border-spacing-0 text-xs" style="min-width: 540px">/, '#16 tabla PROF-XXXX con min-width: 540px inline');
    const guestBtns = mgmt.match(/handle(?:ToggleStockGuest|ResetStockGuestPin|DeleteStockGuest)[\s\S]*?whitespace-nowrap/g) || [];
    assert.equal(guestBtns.length, 3, '#16 los 3 botones de acción PROF-XXXX deben llevar whitespace-nowrap');

    // Mini-notas MB1
    const php = fs.readFileSync('api/stock_market.php', 'utf8');
    assert.match(php, /function toggleStockAdvancedModeServer[\s\S]*?\(\$ctx\['featureMode'\] \?\? ''\) === 'off' && \(\$ctx\['scope'\] \?\? ''\) === 'promo'/);

    const gamif = fs.readFileSync('js/gamification.js', 'utf8');
    assert.match(gamif, /item\.fromDivision != null && Number\.isFinite\(Number\(item\.fromDivision\)\)/);
});
