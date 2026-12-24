import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

const read = (p) => fs.readFileSync(p, 'utf8');

test('P4-1: Orden Drive (validateStudentDriveUrl antes que requireDrivePermCheck) en los 6 envíos de gov-brand y submitPressRelease', () => {
    const gov = read('js/ui-empresa-gov-brand.js');
    const core = read('js/ui-empresa-core.js');

    const assertOrder = (src, fnSig, label) => {
        const start = src.indexOf(fnSig);
        assert.notEqual(start, -1, `No se encontró ${fnSig}`);
        const slice = src.slice(start, start + 1800);
        const valIdx = slice.indexOf('this.validateStudentDriveUrl');
        const permIdx = slice.indexOf('this.requireDrivePermCheck');
        assert.ok(valIdx > 0, `${label}: falta validateStudentDriveUrl`);
        assert.ok(permIdx > 0, `${label}: falta requireDrivePermCheck`);
        assert.ok(valIdx < permIdx, `${label}: validateStudentDriveUrl debe ejecutarse ANTES que requireDrivePermCheck`);
    };

    assertOrder(gov, 'async executeStatutoryNameChange(', 'executeStatutoryNameChange');
    assertOrder(gov, 'async submitMeetingMinute()', 'submitMeetingMinute');
    assertOrder(gov, 'async submitInactivityReport(', 'submitInactivityReport');
    assertOrder(gov, 'async submitMotion(', 'submitMotion');
    assertOrder(gov, 'async confirmConsumeMktAction(', 'confirmConsumeMktAction');
    assertOrder(gov, 'async confirmResubmitMktAction(', 'confirmResubmitMktAction');
    assertOrder(core, 'async submitPressRelease(', 'submitPressRelease');

    assert.ok(gov.includes('ceo-brand-return-perm-check'));
    assert.ok(gov.includes('this._brandDraftPermChecked'));
});

test('P4-2: Saldo insuficiente deshabilita botón SIN añadir botón de liquidez/Contratos', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { role: 'CEO', coId: 'CO-LOW' };
    state.data = {
        companies: {
            'CO-LOW': { id: 'CO-LOW', name: 'LowCo', balance: 20, orders: [], marketingCampaigns: [] }
        }
    };
    state.getFreeVirtualBalance = () => 20;

    let capturedHtml = '';
    let capturedActions = '';
    ui.showModal = (_t, html, actions) => {
        capturedHtml = html;
        capturedActions = actions;
    };

    ui.modalStatutoryNameChange();
    assert.ok(capturedActions.includes('disabled'));
    assert.ok(capturedHtml.includes('Saldo libre insuficiente'));
    assert.ok(!capturedHtml.includes('Conseguir liquidez'));
    assert.ok(!capturedActions.includes('Conseguir liquidez'));

    state.user = { role: 'MARKETING', coId: 'CO-LOW' };
    ui.modalRequestMktPackage();
    assert.ok(capturedActions.includes('disabled'));
    assert.ok(!capturedHtml.includes('Conseguir liquidez'));
    assert.ok(!capturedActions.includes('Conseguir liquidez'));
});

test('P4-3: Confirmación universal (confirmAction) en los envíos críticos de Fase 4', async () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    const co = {
        id: 'CO-P4',
        name: 'Ares',
        balance: 500,
        orders: [],
        votingMotions: [],
        marketingCampaigns: [{ id: 'MK-1', packageId: 'MK-DIG', packageName: 'Pack Digital', status: 'ACTIVO', price: 150, totalActions: 3, executedActions: [] }],
        brandApproval: { status: 'DRAFT' }
    };
    state.user = { role: 'CEO', coId: 'CO-P4' };
    state.data = { companies: { 'CO-P4': co } };
    state.getFreeVirtualBalance = () => 500;
    ui.validateStudentDriveUrl = (v) => ({ valid: true, url: v });
    ui.requireDrivePermCheck = () => true;
    ui.notify = () => {};
    ui.render = () => {};

    let confirms = [];
    ui.confirmAction = (title, msg, cb, btnLabel) => confirms.push({ title, msg, cb, btnLabel });

    // 1. executeStatutoryNameChange
    ctx.document.getElementById = (id) => {
        if (id === 'statutory-name-reason') return { value: 'Pivotaje' };
        if (id === 'statutory-drive-url') return { value: 'https://docs.google.com/document/d/1Stat/edit' };
        return null;
    };
    await ui.executeStatutoryNameChange();
    assert.equal(confirms.length, 1);
    assert.ok(confirms[0].msg.includes('-50.00 €v'));

    // 2. submitAuxRole
    confirms = [];
    ctx.document.getElementById = (id) => {
        if (id === 'aux-pin-input') return { value: '5566' };
        if (id === 'aux-dept-select') return { value: 'TECNICO' };
        return null;
    };
    await ui.submitAuxRole();
    assert.equal(confirms.length, 1);
    assert.ok(confirms[0].msg.includes('5566'));

    // 3. submitMotion
    confirms = [];
    ctx.document.getElementById = (id) => {
        if (id === 'motion-type') return { value: 'MEDIACION_DOCENTE' };
        if (id === 'motion-drive-url') return { value: 'https://docs.google.com/document/d/1Mot/edit' };
        return null;
    };
    await ui.submitMotion();
    assert.equal(confirms.length, 1);
    assert.ok(confirms[0].title.includes('Confirmar nueva votación'));

    // 4. submitInactivityReport
    confirms = [];
    ctx.document.getElementById = (id) => {
        if (id === 'inactivity-dept') return { value: 'FINANZAS' };
        if (id === 'inactivity-reason') return { value: 'Sin avance' };
        if (id === 'inactivity-drive-url') return { value: '' };
        return null;
    };
    await ui.submitInactivityReport();
    assert.equal(confirms.length, 1);
    assert.ok(confirms[0].msg.includes('100 % confidencial'));

    // 5. submitPressRelease
    confirms = [];
    ui.isPressReleaseUnlocked = () => true;
    ctx.document.getElementById = (id) => {
        if (id === 'press-release-drive-url') return { value: 'https://docs.google.com/document/d/1Press/edit' };
        return null;
    };
    await ui.submitPressRelease('I');
    assert.equal(confirms.length, 1);
    assert.ok(confirms[0].title.includes('Confirmar envío a Órbita.'));

    // 6. confirmConsumeMktAction & submitBrandProposalToCEO
    state.user = { role: 'MARKETING', coId: 'CO-P4' };
    confirms = [];
    ctx.document.getElementById = (id) => {
        if (id === 'mkt-action-type') return { value: 'Cartel digital' };
        if (id === 'mkt-drive-url') return { value: 'https://docs.google.com/document/d/1Act/edit' };
        return null;
    };
    await ui.confirmConsumeMktAction('MK-1');
    assert.equal(confirms.length, 1);
    assert.ok(confirms[0].msg.includes('2 de 3'));

    confirms = [];
    ctx.document.getElementById = (id) => {
        if (id === 'brand-slogan-drive-url') return { value: 'https://docs.google.com/document/d/1Brand/edit' };
        return null;
    };
    await ui.submitBrandProposalToCEO();
    assert.equal(confirms.length, 1);
    assert.ok(confirms[0].title.includes('Confirmar envío de marca'));
});

test('P4-4: Buzón confidencial oculta propio rol, nota Auxiliar y contadores en Asamblea', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { role: 'AUXILIAR', coId: 'CO-A' };
    state.data = {
        companies: {
            'CO-A': { id: 'CO-A', name: 'Nova', auxRoleDept: 'CEO', roles: { AUXILIAR: '1234' } }
        }
    };
    let hrHtml = '';
    ui.showModal = (_t, html) => { hrHtml = html; };
    ui.modalReportInactivity();
    assert.ok(!hrHtml.includes('<option value="AUXILIAR">'));
    assert.ok(hrHtml.includes('puedes reportar de forma confidencial a tu titular'));

    const gov = read('js/ui-empresa-gov-brand.js');
    assert.ok(gov.includes('pendingGestionesCount'));
    assert.ok(gov.includes('activeSanctionsCount'));
    assert.ok(gov.includes('👉 Te toca votar'));
    assert.ok(gov.includes('renderAuxParityPill'));
});

test('P4-5: Órbita. — slot parcial de Liga, startups primero, filtro clase, Hemeroteca salto mes y accesibilidad', () => {
    const orb = read('js/ui-orbita.js');
    const core = read('js/ui-empresa-core.js');
    const gov = read('js/ui-empresa-gov-brand.js');

    assert.ok(orb.includes('id="orbita-portada-league-slot"'));
    assert.ok(orb.includes("getElementById('orbita-portada-league-slot')"));
    assert.ok(orb.includes('id="orbita-who-startups-section"'));
    assert.ok(orb.indexOf('id="orbita-who-startups-section"') < orb.indexOf('id="orbita-who-agencies-section"'));
    assert.ok(orb.includes("ui.whoIsWhoClassFilter="));
    assert.ok(orb.includes('this.filterWhoIsWhoDirectory(this.whoIsWhoSearchQuery)'));
    assert.ok(orb.includes('matchingMonths'));
    assert.ok(orb.includes('text-base sm:text-xs font-mono font-bold text-[#111111]'));
    assert.ok(orb.includes('Siguiente artículo ➔'));
    assert.ok(!orb.includes('text-[9px]'));
    assert.ok(!orb.includes('>Spaceflight News API v4<'));
    assert.ok(orb.includes('Prensa aeroespacial internacional'));
    assert.ok(orb.includes("String(state.user.coId || '').toUpperCase() !== 'VIP-0000'"));

    // Modales en font-sans y sin corchetes en botones actualizados
    assert.ok(core.includes('space-y-4 font-sans text-xs'));
    assert.ok(!core.includes('[ 📰 Enviar a Redacción de Órbita. ]'));
    assert.ok(!gov.includes('[ 📓 Registrar Acta Oficial ]'));
    assert.ok(!gov.includes('[ ✅ 2. Avalar y Elevar a Coordinación Docente ]'));
    assert.ok(!gov.includes('[ ↩️ Devolver a Marketing ]'));
    assert.ok(!gov.includes('hover:bg-mars-pink hover:text-black'));
    assert.ok(!orb.includes('hover:bg-mars-pink hover:text-black'));
});

test('P4-6: Regresión confirmAction — ejecutar el callback tras limpiar el DOM del modal envía el payload capturado', async () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    const co = {
        id: 'CO-REG',
        name: 'Orión',
        balance: 500,
        orders: [],
        votingMotions: [],
        marketingCampaigns: [{ id: 'MK-1', packageId: 'MK-DIG', packageName: 'Pack Digital', status: 'ACTIVO', price: 150, totalActions: 3, executedActions: [] }]
    };
    state.user = { role: 'CEO', coId: 'CO-REG' };
    state.data = { companies: { 'CO-REG': co } };
    state.getFreeVirtualBalance = () => 500;
    ui.validateStudentDriveUrl = (v) => ({ valid: true, url: v });
    ui.requireDrivePermCheck = () => true;
    ui.notify = () => {};
    ui.render = () => {};
    ui.closeModal = () => {};
    ui.updateHUD = () => {};

    const sent = [];
    state.executeAction = async (act, payload) => { sent.push({ act, payload }); return { ok: true }; };
    state.pushToCloud = async () => true;
    state.saveLocalOnly = () => {};
    state.save = () => {};

    let pendingCb = null;
    ui.confirmAction = (_t, _m, cb) => {
        pendingCb = cb;
        // Simular que showModal/closeModal destruyó los inputs del modal
        ctx.document.getElementById = () => null;
    };

    // executeStatutoryNameChange
    ctx.document.getElementById = (id) => (id === 'statutory-name-reason' ? { value: 'Pivotaje' } : (id === 'statutory-drive-url' ? { value: 'https://docs.google.com/document/d/1Stat/edit' } : null));
    await ui.executeStatutoryNameChange();
    assert.ok(typeof pendingCb === 'function');
    await pendingCb();
    assert.equal(sent.some(s => s.act === 'REQUEST_NAME_CHANGE' && s.payload.reason === 'Pivotaje'), true);

    // confirmRequestMktPackage
    state.user = { role: 'MARKETING', coId: 'CO-REG' };
    const cfgSrc = read('js/config.js');
    const firstReasonMatch = cfgSrc.match(/MKT_PACK_REQUEST_REASONS_DEF\s*=\s*\[\s*['"]([^'"]+)['"]/);
    const reqReason = firstReasonMatch ? firstReasonMatch[1] : 'Dar a conocer nuestra marca y producto en MARS-KET';
    ctx.document.getElementById = (id) => (id === 'campaign-tier' ? { value: 'MK-SAT' } : (id === 'campaign-reason' ? { value: reqReason } : null));
    pendingCb = null;
    await ui.confirmRequestMktPackage('MK-SAT');
    assert.ok(typeof pendingCb === 'function');
    await pendingCb();
    assert.equal(sent.some(s => s.act === 'UPDATE_MARKETING' && s.payload.requestReason === reqReason), true);

    // submitMotion
    state.user = { role: 'CEO', coId: 'CO-REG' };
    ctx.document.getElementById = (id) => (id === 'motion-type' ? { value: 'MEDIACION_DOCENTE' } : (id === 'motion-drive-url' ? { value: 'https://docs.google.com/document/d/1Mot/edit' } : null));
    pendingCb = null;
    await ui.submitMotion();
    assert.ok(typeof pendingCb === 'function');
    await pendingCb();
    assert.equal(co.votingMotions.length, 1);

    // submitInactivityReport
    ctx.document.getElementById = (id) => (id === 'inactivity-dept' ? { value: 'FINANZAS' } : (id === 'inactivity-reason' ? { value: 'Sin avance' } : (id === 'inactivity-drive-url' ? { value: '' } : null)));
    pendingCb = null;
    await ui.submitInactivityReport();
    assert.ok(typeof pendingCb === 'function');
    await pendingCb();
    assert.equal(sent.some(s => s.act === 'SUBMIT_HR_REPORT' && s.payload.reportedDept === 'FINANZAS'), true);
});
