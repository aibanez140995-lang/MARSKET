// tests/unit/tanda9-flujos.test.mjs
// Pruebas de regresión del Sub-bloque 9.1 (v2.1.10): B2B, DOC_1 50/10 €v y reembolso, DOC_12 LEN/LYE, DOC_3/6/2, Cartas/Medallas y Drive/429.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

const read = (rel) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

function extractBlock(source, marker, length = 3500) {
    const idx = source.indexOf(marker);
    assert.notEqual(idx, -1, `No se encontró el marcador ${marker}`);
    return source.slice(idx, idx + length);
}

test('T9-01a [C1-01]: ui.approveB2BSell aprueba ofertas B2B sin ReferenceError counterPrice', async () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    const notifications = [];
    ui.notify = (msg, type) => notifications.push({ msg, type });
    ui.render = () => {};
    state.user = { role: 'FINANZAS', coId: 'CO-A', admin: false };
    let b2bCall = null;
    state.executeB2BAction = async (action, payload) => {
        b2bCall = { action, payload };
        return { ok: true };
    };
    state.data = {
        companies: { 'CO-A': { id: 'CO-A', name: 'AERO', balance: 500 } },
        b2bMarket: [{ id: 'OFF-1', sellerCoId: 'CO-A', itemName: 'Botella 2L', qty: 2, price: 8, status: 'PENDIENTE_FINANZAS' }]
    };

    await ui.approveB2BSell('OFF-1');
    assert.equal(b2bCall?.action, 'REVIEW_B2B_OFFER');
    assert.equal(b2bCall?.payload?.offerId, 'OFF-1');
    assert.equal(b2bCall?.payload?.decision, 'APPROVE');
    assert.equal(notifications.some(n => n.type === 'success'), true);
});

test('T9-01b [C1-14]: DOC_1 cobra 50/10 €v, reembolsa al retirar pendiente, no reembolsa al denegar y DOC_3 muestra gradePenalty + Art. 12-B', () => {
    const php = read('api/index.php');
    const reqBlock = extractBlock(php, "case 'REQUEST_NAME_CHANGE':", 6500);
    assert.equal(reqBlock.includes('$isResubStat'), true);
    assert.equal(reqBlock.includes('$feeStat = $isResubStat ? 10.0 : 50.0;'), true);
    assert.equal(reqBlock.includes("'lastFeePaid' => \$feeStat"), true);

    const cancelBlock = extractBlock(php, "case 'CANCEL_NAME_CHANGE':", 4500);
    assert.equal(cancelBlock.includes('$refundStat'), true);
    assert.equal(cancelBlock.includes('Reembolso Registro Mercantil'), true);
    assert.equal(cancelBlock.includes("['hasDeniedBefore'] = \$hadDeniedDismiss"), true);

    const resBlock = extractBlock(php, "case 'RESOLVE_NAME_CHANGE':", 4500);
    assert.equal(resBlock.includes("['hasDeniedBefore'] = true"), true);
    assert.equal(resBlock.includes('10 €v'), true);

    const postBlock = extractBlock(php, "// Proteger nameChangeRequest (DOC_1)", 600);
    assert.equal(postBlock.includes("\$incCo['nameChangeRequest'] = \$srvNcr;"), true);

    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    assert.equal(ctx.AEE_SANCTION_ARTICLES_DEF.some(a => a.code === 'Art. 12-B'), true);

    state.user = { role: 'CEO', coId: 'CO-A', admin: false };
    state.data.companies = {
        'CO-A': {
            id: 'CO-A',
            name: 'AERO',
            balance: 300,
            sanctions: [{
                id: 'S-1',
                article: 'Art. 12-B',
                reason: 'Drive cerrado',
                amount: -100,
                gradePenalty: -0.5,
                subject: 'FYQ',
                critName: 'Preliminar'
            }],
            nameChangeRequest: { status: 'RECHAZADO', hasDeniedBefore: true, rejectReason: 'No cumple' }
        }
    };
    const host = { innerHTML: '', appendChild(node) { this.innerHTML += node.innerHTML || ''; } };
    ui.viewResolutions(host);
    assert.equal(host.innerHTML.includes('Liga IGE: -3 pts'), true);
    assert.equal(host.innerHTML.includes('Nota: -0,50 pt en FYQ'), true);
    assert.equal(host.innerHTML.includes('-10 €v'), true);
});

test('T9-01c [C1-11]: LEN y LYE aprueban directamente acciones DOC_12 en cliente y servidor', async () => {
    const php = read('api/index.php');
    const mktBlock = extractBlock(php, "case 'GRADE_MKT_ACTION':", 1600);
    assert.equal(mktBlock.includes("in_array(\$actorUpper, ['LEN', 'LYE'], true)"), true);
    assert.equal(mktBlock.includes('$approveM = $canGradeMkt && !empty($inner[\'approve\']);'), true);

    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    ui.notify = () => {};
    ui.render = () => {};
    let sentPayload = null;
    state.user = { role: 'LYE', admin: true, isCoordinator: false };
    state.executeAction = async (_action, payload) => {
        sentPayload = payload;
        return { success: true };
    };
    await ui.gradeMktActionScore('CO-A', 'CMP-1', 'ACT-1', 8);
    assert.equal(sentPayload?.approve, true);
    assert.equal(sentPayload?.score, 8);
});

test('T9-01d [C1-16]: DOC_6 pide confirmación al votar, bloquea cierre 0-0 y AUXILIAR puede reportar a su titular en HR', async () => {
    const php = read('api/index.php');
    const hrBlock = extractBlock(php, "case 'SUBMIT_HR_REPORT':", 1200);
    assert.equal(hrBlock.includes('if ($reportedDept === strtoupper($rawRole))'), true);
    assert.equal(hrBlock.includes('strtoupper($effectiveRole)'), false);

    const motionPost = extractBlock(php, "// Proteger votingMotions:", 2200);
    assert.equal(motionPost.includes("count(\$mergedVotes) > 0"), true);

    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    const notifications = [];
    let confirmCalled = false;
    ui.notify = (msg, type) => notifications.push({ msg, type });
    ui.render = () => {};
    ui.confirmHUD = () => { confirmCalled = true; };

    state.user = { role: 'CEO', coId: 'CO-A', admin: false };
    state.data.companies = {
        'CO-A': {
            id: 'CO-A',
            name: 'AERO',
            auxRoleDept: 'FINANZAS',
            votingMotions: [{ id: 'MOT-1', title: 'Cambio plan', status: 'ABIERTA', votes: {} }]
        }
    };

    await ui.voteMotion('MOT-1', 'A_FAVOR');
    assert.equal(confirmCalled, true);

    await ui.resolveMotion('MOT-1', true);
    assert.equal(notifications.some(n => n.msg.includes('sin ningún voto')), true);

    // AUXILIAR vinculado a FINANZAS puede reportar a FINANZAS (titular), pero no a AUXILIAR
    state.user = { role: 'AUXILIAR', coId: 'CO-A', admin: false };
    let hrActionSent = null;
    state.executeAction = async (act, payload) => { hrActionSent = { act, payload }; return { ok: true }; };
    ctx.document.getElementById = (id) => {
        if (id === 'inactivity-dept') return { value: 'FINANZAS' };
        if (id === 'inactivity-reason') return { value: 'Sin avance' };
        if (id === 'inactivity-drive-url') return { value: 'https://docs.google.com/document/d/1234567890abcdefg/edit' };
        return null;
    };
    ui.closeModal = () => {};
    await ui.submitInactivityReport();
    assert.equal(hrActionSent?.act, 'SUBMIT_HR_REPORT');
    assert.equal(hrActionSent?.payload?.reportedDept, 'FINANZAS');
});

test('T9-01e [C1-17]: cardMetrics se calculan con medals activo y Carta/Liga muestran Próximamente cuando medals=off', () => {
    const php = read('api/index.php');
    const getBlock = extractBlock(php, '$needCardMetrics =', 500);
    assert.equal(getBlock.includes("\$ffRaw['medals'] !== 'off'"), true);
    const ownBlock = extractBlock(php, '$ownCardsOn =', 500);
    assert.equal(ownBlock.includes("isFeatureEnabledServer('medals'"), true);

    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { role: 'CEO', coId: 'CO-A', admin: false };
    state.data.config = {
        ...state.data.config,
        featureFlags: { cards: 'all', league: 'all', medals: 'off', brent: 'off' }
    };
    const co = {
        id: 'CO-A',
        name: 'AERO',
        classGroup: 'A',
        cardMetrics: { ige: 50, igePublic: 50, tier: 2, tierPublic: 2, activeMedalsTotal: 0, medalsCount: 0 }
    };
    state.data.companies = { 'CO-A': co };
    const frontHtml = ui._buildCompanyCardFaceHtml(co, false, '', false, false);
    assert.equal(frontHtml.includes('Próximamente'), true);
    assert.equal(frontHtml.includes('0/32'), false);
});

test('T9-01f [C1-04 & C1-05]: auth.verify gestiona HTTP 429 en Paso 2 y isTemplateDriveUrl detecta deliverableSchedule', async () => {
    const ctx = createMarsketContext();
    const { state, auth, ui } = ctx;
    const notifications = [];
    ui.notify = (msg, type) => notifications.push({ msg, type });
    auth.clear = () => {};

    state.data.config = {
        ...state.data.config,
        deliverableSchedule: {
            technicalReport: { guideDocUrl: 'https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/copy' }
        }
    };
    const tplRes = ui.isTemplateDriveUrl('https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/edit');
    assert.equal(tplRes.isTemplate, true);

    const folderInput = {
        value: 'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz',
        classList: { add() {}, remove() {} },
        closest() { return { parentElement: { querySelector() { return null; } }, insertAdjacentElement() {} }; }
    };
    assert.equal(ui.checkDriveInputLive(folderInput), false);

    ctx.fetch = async () => ({ ok: false, status: 429, json: async () => ({}) });
    ctx.document.getElementById = (id) => {
        if (id === 'login-role') return { value: 'FYQ' };
        return null;
    };
    ui.renderLoginStep2 = () => {};
    auth.activateTeacherLogin();
    state.pin = '9999';
    await auth.verify();
    assert.equal(notifications.some(n => n.msg.includes('5 minutos')), true);
});

test('T9-01g [Tribunal Goldfish 9.1]: legados DOC_1, bloqueo GRADE_MKT_ACTION sin CEO, inactivityReports, votingMotions Zero-Text, cardMetrics en mergeData, Liga docente medals=off, viewBrand y 429 maestro', async () => {
    const php = read('api/index.php');
    const reqBlock = extractBlock(php, "case 'REQUEST_NAME_CHANGE':", 6500);
    assert.equal(reqBlock.includes('$legacyDeniedStat'), true);
    assert.equal(reqBlock.includes("substr(md5(uniqid('', true)), 0, 5)"), true);

    const mktBlock = extractBlock(php, "case 'GRADE_MKT_ACTION':", 3200);
    assert.equal(mktBlock.includes('MKT_ACTION_NOT_VALIDATED_BY_CEO'), true);

    const studentPostBlock = extractBlock(php, "'executiveResolutions', 'inactivityReports'", 600);
    assert.equal(studentPostBlock.includes("'inactivityReports'"), true);

    const motionPost = extractBlock(php, '// Proteger votingMotions:', 4200);
    assert.equal(motionPost.includes('$allowedMotionTypesServer'), true);
    assert.equal(motionPost.includes('isValidDriveUrlServer($motDriveUrl)'), true);

    const ctx = createMarsketContext();
    const { state, auth, ui } = ctx;

    // 1. DOC_1 legado ARCHIVADO sin hasDeniedBefore muestra -10 €v en viewResolutions
    state.user = { role: 'CEO', coId: 'CO-A', admin: false };
    state.data.companies = {
        'CO-A': {
            id: 'CO-A',
            name: 'AERO',
            balance: 300,
            nameChangeRequest: { status: 'ARCHIVADO', rejectReason: 'Nombre no permitido' }
        }
    };
    const resHost = { innerHTML: '', appendChild(node) { this.innerHTML += node.innerHTML || ''; } };
    ui.viewResolutions(resHost);
    assert.equal(resHost.innerHTML.includes('-10 €v'), true);

    // 2. viewBrand oculta "Ver Mi Carta Oficial" cuando cards=off y medals=off
    state.data.config = { ...state.data.config, featureFlags: { cards: 'off', league: 'off', medals: 'off', brent: 'off' } };
    state.user = { role: 'MARKETING', coId: 'CO-A', admin: false };
    const brandHost = { innerHTML: '', appendChild(node) { this.innerHTML += node.innerHTML || ''; } };
    ui.viewBrand(brandHost);
    assert.equal(brandHost.innerHTML.includes('Ver Mi Carta Oficial'), false);

    // 3. renderAdminGamifLeagueSubTab muestra Próximamente cuando medals=off
    state.user = { role: 'COORD_1', admin: true, isCoordinator: true };
    state.data.companies['CO-A'].cardMetrics = { ige: 52.3, tier: 2, bestE: 1.5, medalsCount: 0, activeMedalsTotal: 32 };
    const leagueHtml = ui.renderAdminGamifLeagueSubTab();
    assert.equal(leagueHtml.includes('🏅 Próximamente'), true);
    assert.equal(leagueHtml.includes('0 / 32'), false);

    // 4. state.mergeData preserva cardMetrics del servidor cuando lTime > sTime
    const merged = state.mergeData(
        {
            config: { updatedAt: 1000 },
            companies: { 'CO-A': { id: 'CO-A', updatedAt: 500, cardMetrics: { ige: 61.2, tier: 3 } } }
        },
        {
            config: { updatedAt: 900 },
            companies: { 'CO-A': { id: 'CO-A', updatedAt: 900 } }
        }
    );
    assert.equal(merged.companies['CO-A'].cardMetrics?.ige, 61.2);

    // 5. verifyMasterCode corta fallback local ante HTTP 429
    const notifications = [];
    ui.notify = (msg, type) => notifications.push({ msg, type });
    ctx.fetch = async () => ({ ok: false, status: 429, json: async () => ({}) });
    ctx.document.getElementById = (id) => (id === 'teacher-master-code-input' ? { value: 'WRONG_OR_RATE_LIMITED' } : null);
    const okMaster = await auth.verifyMasterCode();
    assert.equal(okMaster, false);
    assert.equal(notifications.some(n => n.msg.includes('5 minutos')), true);
});

test('T9-02a [C2-03/02]: teclado PIN ⌫, aviso <4 dígitos, VIP-0000 limpio y textos sin jerga interna', async () => {
    const html = read('index.html');
    assert.equal(html.includes('id="hud-btn-vip-exit"'), true);
    assert.equal(html.includes('Menú'), true);
    assert.equal(html.includes('portadora'), false);

    const uiCoreSrc = read('js/ui-core.js');
    assert.equal(uiCoreSrc.includes('Buzón Dev'), false);
    assert.equal(uiCoreSrc.includes('Buzón Alex'), false);

    const ctx = createMarsketContext();
    const { state, auth, ui } = ctx;
    const notifications = [];
    ui.notify = (msg, type) => notifications.push({ msg, type });
    state.pin = '123';
    auth.backspace();
    assert.equal(state.pin, '12');
    await auth.verify();
    assert.equal(notifications.some(n => n.msg.includes('4 cifras')), true);
});

test('T9-02b [C1-02 & 3.2a/b]: ⚡ ELEVADO POR PLAZO en 5 vistas, semáforo 3-Checks y pelota/cuenta atrás', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { role: 'TECNICO', coId: 'CO-A', admin: false };
    state.data.companies = {
        'CO-A': {
            id: 'CO-A',
            name: 'AERO',
            deliverables: {
                preliminaryReport: {
                    status: 'DELIVERED_TO_TEACHER',
                    autoEscalatedByDeadline: true,
                    driveUrl: 'https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/edit'
                }
            }
        }
    };

    const roleHost = { innerHTML: '', appendChild(n) { this.innerHTML += n.innerHTML || ''; } };
    ui.viewRoleDeliverables(roleHost);
    assert.equal(roleHost.innerHTML.includes('⚡ ELEVADO POR PLAZO'), true);
    assert.equal(roleHost.innerHTML.includes('🟢 En manos del docente'), true);

    ui.dossierShowAll = true;
    const cronoHtml = ui.renderCronogramaSection('CO-A');
    assert.equal(cronoHtml.includes('⚡ ELEVADO POR PLAZO'), true);

    const ballHtml = ui.renderDeliverableBallAndCountdown(
        { key: 'technicalReport', role: 'TECNICO' },
        null,
        new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10),
        state.data.companies['CO-A']
    );
    assert.equal(ballHtml.includes('🔵 Tu turno'), true);
    assert.equal(ballHtml.includes('🚨 ¡Últimas'), true);

    const chkUrl = { className: '', textContent: '' };
    const chkTpl = { className: '', textContent: '' };
    const chkPerm = { className: '', textContent: '' };
    ctx.document.getElementById = (id) => {
        if (id === 'deliverable-drive-input') return { value: 'https://docs.google.com/document/d/1ValidDocId1234567890/edit' };
        if (id === 'deliverable-drive-perm-check') return { checked: true };
        if (id === 'deliv-chk-url') return chkUrl;
        if (id === 'deliv-chk-tpl') return chkTpl;
        if (id === 'deliv-chk-perm') return chkPerm;
        return null;
    };
    ui.updateDeliverablePrecheckUI();
    assert.equal(chkUrl.textContent.startsWith('✅'), true);
    assert.equal(chkTpl.textContent.startsWith('✅'), true);
    assert.equal(chkPerm.textContent.startsWith('✅'), true);
});

test('T9-02c [C1-03, C1-03b, 3.3b, 3.3c]: chip OPS, DOC_10 sin bucle en Fase III, Reabrir en Carrito y Lista de Recados sin €v', async () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    ui.notify = () => {};
    ui.closeModal = () => {};
    ui.render = () => {};
    ui.navigate = () => {};

    state.user = { role: 'CEO', coId: 'CO-A', admin: false };
    state.data.catalog = [{ id: 'CAT-1', name: 'Botella 1.5L', unit: 'ud', price: 2.5 }];
    state.data.companies = {
        'CO-A': {
            id: 'CO-A',
            name: 'AERO',
            orders: [
                { id: 'ORD-OPS-1', status: 'APROBADO_FINANZAS', total: 5, items: [{ id: 'CAT-1', name: 'Botella 1.5L', qty: 2, price: 2.5, executed: false }] },
                { id: 'ORD-REJ-1', status: 'RECHAZADO', total: 5, rejectReason: 'Ajustar', items: [{ id: 'CAT-1', name: 'Botella 1.5L', qty: 2, price: 2.5 }] }
            ],
            cart: [],
            deliverables: {
                hoja_taller_fyq: {
                    status: 'CEO_REVISION',
                    driveUrl: 'https://docs.google.com/document/d/1HojaTallerDoc123456789/edit',
                    history: []
                }
            }
        }
    };

    ui.ordersDeptFilter = 'OPERACIONES';
    ui.ordersFilterTab = 'EN_PROCESO';
    const ordHost = { innerHTML: '', appendChild(n) { this.innerHTML += n.innerHTML || ''; } };
    ui.viewOrders(ordHost);
    assert.equal(ordHost.innerHTML.includes('ORD-OPS-1'), true);

    const errands = await ui.copyOpsErrandsList('ORD-OPS-1');
    assert.equal(errands.includes('Botella 1.5L x2'), true);
    assert.equal(errands.includes('€v'), false);

    state.user = { role: 'TECNICO', coId: 'CO-A', admin: false };
    state.syncCartAtomic = async () => true;
    await ui.reopenRejectedOrderInCart('ORD-REJ-1');
    assert.equal(state.data.companies['CO-A'].cart.length, 1);
    assert.equal(state.data.companies['CO-A'].cart[0].qty, 2);

    state.user = { role: 'OPERACIONES_IA', coId: 'CO-A', admin: false };
    state.data.config = { ...state.data.config, openPhases: ['I', 'II', 'III'], deliverableSchedule: { hoja_taller_fyq: { openDate: '2020-01-01', deadline: '2027-05-01' } } };
    let submittedPayload = null;
    state.executeAction = async (act, payload) => {
        if (act === 'SUBMIT_DELIVERABLE') submittedPayload = payload;
        return { ok: true };
    };
    ctx.document.getElementById = (id) => {
        if (id === 'deliverable-drive-input') return { value: 'https://docs.google.com/document/d/1HojaTallerDoc123456789/edit' };
        if (id === 'deliverable-drive-perm-check') return { checked: true };
        return null;
    };
    await ui.submitRoleDeliverable('hoja_taller_fyq');
    assert.equal(submittedPayload?.key, 'hoja_taller_fyq');
    assert.equal(submittedPayload?.status, 'SUBMITTED_TO_CEO');
    assert.equal(Array.isArray(submittedPayload?.history) && submittedPayload.history.some(h => h.action === 'ELEVADO_A_CEO'), true);
    assert.equal(submittedPayload?.doc, undefined);
    assert.equal(ui.formatOrderStatusLabel('PARCIAL_EJECUTADO'), '🟡 Recepción Parcial');

    const phpSub = extractBlock(read('api/index.php'), "case 'SUBMIT_DELIVERABLE':", 6500);
    assert.equal(phpSub.includes('DELIVERABLE_PENDING_CEO'), true);
    assert.equal(phpSub.includes("if (!\$isAdminOverride && in_array(\$existingStUpper, ['DELIVERED_TO_TEACHER',"), true);
});

test('T9-02d [C1-08, C2-04, 3.3a]: Semáforo Precio Justo B2B, step=0.01 en vuelos, DOC_13 catálogo y WITHDRAW_B2B_OFFER TECNICO en PENDIENTE_FINANZAS', () => {
    const php = read('api/index.php');
    const withdrawBlock = extractBlock(php, "} elseif (\$action === 'WITHDRAW_B2B_OFFER') {", 3500);
    assert.equal(withdrawBlock.includes("\$effRoleB2b === 'TECNICO' && \$curOfferSt === 'PENDIENTE_FINANZAS'"), true);
    assert.equal(withdrawBlock.includes("OFFER_LOCKED_IN_CUSTOMS"), true);

    const techSrc = read('js/ui-empresa-tech.js');
    assert.equal(techSrc.includes('step="0.01"'), true);
    assert.equal(techSrc.includes('Ir al Catálogo (Externo)'), true);

    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.data.catalog = [{ id: 'CAT-1', name: 'Manómetro', price: 10 }];
    assert.equal(ui.renderB2BFairPriceBadge('Manómetro', 'CAT-1', 8, 1).includes('🟢 Chollo'), true);
    assert.equal(ui.renderB2BFairPriceBadge('Manómetro', 'CAT-1', 10.5, 1).includes('🟡 Precio similar'), true);
    assert.equal(ui.renderB2BFairPriceBadge('Manómetro', 'CAT-1', 13, 1).includes('🔴 Más caro que nuevo'), true);
});
