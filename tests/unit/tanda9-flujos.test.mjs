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
    ui.confirmAction = (_t, _m, onConfirm) => onConfirm && onConfirm();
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

    const postBlock = extractBlock(php, "// Proteger nameChangeRequest y brandApproval", 700);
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
    assert.equal(hrBlock.includes('if ($reportedDept === normalizeStudentRawRoleServer((string)$rawRole))'), true);
    assert.equal(hrBlock.includes('strtoupper($effectiveRole)'), false);

    const motionPost = extractBlock(php, "// Proteger votingMotions:", 2200);
    assert.equal(motionPost.includes("count(\$mergedVotes) > 0"), true);

    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    const notifications = [];
    let confirmCalled = false;
    ui.notify = (msg, type) => notifications.push({ msg, type });
    ui.confirmAction = (_t, _m, onConfirm) => onConfirm && onConfirm();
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
    ui.confirmAction = (_t, _m, cb) => cb();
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

    const studentPostBlock = extractBlock(php, '// Whitelist estricta para alumnado en POST /api/state', 1200);
    assert.equal(studentPostBlock.includes("\$payload['companies'][\$studentCoId] = \$otherCo;"), true);

    const motionPost = extractBlock(php, '// Proteger votingMotions:', 6000);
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
    assert.equal(leagueHtml.includes('Próximamente'), true);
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
    state.data.config = { ...(state.data.config || {}), currentPhase: 'I' };
    ui.roleDeliverablesPhase = 'I';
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
    assert.equal(roleHost.innerHTML.includes('ELEVADO POR PLAZO'), true);
    assert.equal(roleHost.innerHTML.includes('En manos del docente'), true);

    ui.dossierShowAll = true;
    const cronoHtml = ui.renderCronogramaSection('CO-A');
    assert.equal(cronoHtml.includes('ELEVADO POR PLAZO'), true);

    const ballHtml = ui.renderDeliverableBallAndCountdown(
        { key: 'preliminaryReport', role: 'TECNICO' },
        null,
        new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10),
        state.data.companies['CO-A']
    );
    assert.equal(ballHtml.includes('Tu turno'), true);
    assert.equal(ballHtml.includes('¡Últimas'), true);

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
    state.data.config = { ...(state.data.config || {}), currentPhase: 'I' };
    ui.roleDeliverablesPhase = 'I';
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

    const phpSub = extractBlock(read('api/index.php'), "case 'SUBMIT_DELIVERABLE':", 11000);
    assert.equal(phpSub.includes('DELIVERABLE_PENDING_CEO'), true);
    assert.equal(phpSub.includes("if (!\$isAdminOverride && in_array(\$existingStUpper, ['DELIVERED_TO_TEACHER',"), true);
});

test('T9-02d [C1-08, C2-04, 3.3a]: Semáforo Precio Justo B2B, step=0.01 en vuelos, DOC_13 catálogo y WITHDRAW_B2B_OFFER TECNICO en PENDIENTE_FINANZAS', () => {
    const php = read('api/index.php');
    const withdrawBlock = extractBlock(php, "} elseif (\$action === 'WITHDRAW_B2B_OFFER') {", 3500);
    assert.equal(withdrawBlock.includes("\$effRoleB2b === 'TECNICO' && \$curOfferSt === 'PENDIENTE_FINANZAS'"), true);
    assert.equal(withdrawBlock.includes("OFFER_LOCKED_IN_CUSTOMS"), true);

    const techSrc = read('js/ui-empresa-tech.js');
    assert.equal(techSrc.includes('inputmode="decimal"'), true);
    assert.equal(techSrc.includes('Ver en el Catálogo (I+D)'), true);

    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.data.catalog = [{ id: 'CAT-1', name: 'Manómetro', price: 10 }];
    const cholloHtml = ui.renderB2BFairPriceBadge('Manómetro', 'CAT-1', 8, 1);
    const similarHtml = ui.renderB2BFairPriceBadge('Manómetro', 'CAT-1', 10.5, 1);
    const caroHtml = ui.renderB2BFairPriceBadge('Manómetro', 'CAT-1', 13, 1);
    assert.equal(cholloHtml.includes('bg-mars-green') && cholloHtml.includes('Chollo'), true);
    assert.equal(similarHtml.includes('bg-mars-yellow') && similarHtml.includes('Precio similar'), true);
    assert.equal(caroHtml.includes('bg-mars-magenta') && caroHtml.includes('Más caro que nuevo'), true);
});

test('T9-03a [DOC_11]: submitBrandProposalToCEO preserva pendingLogo CDMON, renderAdminDash clasifica DEVUELTO_CEO y vista previa Drive en directo', async () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    ui.notify = () => {};
    ui.render = () => {};

    state.user = { role: 'MARKETING', coId: 'CO-A', admin: false };
    state.data.companies = {
        'CO-A': {
            id: 'CO-A',
            name: 'AERO',
            classGroup: 'A',
            brandApproval: { status: 'DRAFT', pendingLogo: '/api/media/logo-aero.png' }
        },
        'CO-B': {
            id: 'CO-B',
            name: 'BETA',
            classGroup: 'A',
            brandApproval: { status: 'DEVUELTO_CEO', driveUrl: 'https://docs.google.com/document/d/1BetaBrand123/edit' }
        }
    };

    state.executeAction = async (act) => (act === 'SUBMIT_BRAND_PROPOSAL' ? { ok: true } : { ok: false });
    ctx.document.getElementById = (id) => {
        if (id === 'brand-slogan-drive-url') return { value: 'https://docs.google.com/document/d/1BrandTest123456/edit' };
        if (id === 'company-logo-drive') return { value: '' };
        if (id === 'brand-slogan-perm-check') return { checked: true };
        return null;
    };
    ui.confirmAction = (_t, _m, cb) => cb();
    await ui.submitBrandProposalToCEO();
    assert.equal(state.data.companies['CO-A'].brandApproval.pendingLogo, '/api/media/logo-aero.png');

    const appendedTags = [];
    const prevEl = {
        innerHTML: '',
        className: '',
        classList: { add() {}, remove() {} },
        appendChild(node) { appendedTags.push({ tag: node.tagName || node._tag || 'node', src: node.src || '', text: node.textContent || '' }); }
    };
    const warnEl = { textContent: '', classList: { add() {}, remove() {} } };
    ctx.document.getElementById = (id) => {
        if (id === 'company-logo-live-preview') return prevEl;
        if (id === 'company-logo-live-warning') return warnEl;
        return null;
    };
    ui.checkLogoDriveInputLive({ value: 'https://drive.google.com/file/d/1LogoTestId987654321/view' });
    assert.equal(appendedTags.some(n => String(n.src).includes('1LogoTestId987654321')), true);

    state.user = { role: 'COORD_FYQ', admin: true };
    ui.dashFilter = 'ALL';
    const adminHtml = ui.renderAdminDash();
    assert.equal(adminHtml.includes('↩ Devuelto por CEO'), true);
});

test('T9-03b [DOC_15 / Órbita.]: CEO Prensa muestra En revisión por Redacción, openMyStartupArticleInOrbita abre Órbita y Quién es quién filtra y destaca TU STARTUP', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { role: 'CEO', coId: 'CO-A', admin: false };
    state.data.config = { openPhases: ['I', 'II'] };
    state.data.news = [{ id: 'ART-1', section: 'marsket', status: 'PUBLISHED', titleEs: 'Nota de AERO', companyId: 'CO-A', doc15Phase: 'I' }];
    state.data.companies = {
        'CO-A': {
            id: 'CO-A',
            name: 'AERO',
            classGroup: 'A',
            pressReleases: {
                I: { status: 'PUBLISHED', driveUrl: 'https://docs.google.com/document/d/1PRTest123456/edit' },
                III: { status: 'PENDING_REVIEW', driveUrl: 'https://docs.google.com/document/d/1PRTest999999/edit' }
            },
            deliverables: {}
        },
        'CO-B': { id: 'CO-B', name: 'BETA', classGroup: 'B' }
    };

    const dashHost = { innerHTML: '', appendChild(n) { this.innerHTML += n.innerHTML || ''; } };
    ui.viewDashboard(dashHost);
    assert.equal(dashHost.innerHTML.includes('⏳ En revisión por Redacción'), true);
    assert.equal(dashHost.innerHTML.includes('Ver en Órbita.'), true);
    assert.equal(dashHost.innerHTML.includes(ctx.MARSKET_ICONS.newspaper), true);

    let navigatedTo = null;
    ui.navigate = (v) => { navigatedTo = v; };
    const openedId = ui.openMyStartupArticleInOrbita('I');
    assert.equal(navigatedTo, 'news');
    assert.equal(openedId, 'ART-1');

    const whoHtml = ui.renderWhoIsWhoDirectoryView('ES');
    assert.equal(whoHtml.includes('id="orbita-who-search"'), true);
    assert.equal(whoHtml.includes('TU STARTUP'), true);
});

test('T9-03c [DOC_4_BITACORA_IA / DOC_2 / DOC_6]: Bitácora IA ordena fichas primero, HR elimina anónimo y exige perm-check al igual que Moción', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { role: 'OPERACIONES_IA', coId: 'CO-A', admin: false };
    state.data.companies = {
        'CO-A': {
            id: 'CO-A',
            name: 'AERO',
            aiLogs: [{ id: 'AI-1', phase: 'I', status: 'APROBADO', category: 'Diseno', driveUrl: 'https://docs.google.com/document/d/1AiLog123456/edit' }],
            deliverables: {}
        }
    };

    const aiHost = { innerHTML: '', appendChild(n) { this.innerHTML += n.innerHTML || ''; } };
    ui.viewAILog(aiHost);
    const idxFichas = aiHost.innerHTML.indexOf('1. Fichas Diarias de Uso de IA');
    const idxTrimestral = aiHost.innerHTML.indexOf('2. Entrega Trimestral');
    assert.equal(idxFichas >= 0 && idxTrimestral > idxFichas, true);

    let modalHtml = '';
    ui.showModal = (_t, html) => { modalHtml = String(html || ''); };
    ui.modalReportInactivity();
    assert.equal(modalHtml.toLowerCase().includes('anónimo'), false);
    assert.equal(modalHtml.includes('inactivity-perm-check'), true);

    state.user = { role: 'CEO', coId: 'CO-A', admin: false };
    ui.modalMotion();
    assert.equal(modalHtml.includes('motion-perm-check'), true);
});

test('T9-03d [Carta y Contratos]: startFlipped, Volver a la Vitrina, barra Acero->Élite, ??? neutro y chips en viewContracts', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { role: 'MARKETING', coId: 'CO-A', admin: false };
    state.data.config = {
        ...state.data.config,
        openPhases: ['I', 'II'],
        featureFlags: { cards: 'all', medals: 'all', contracts: 'all' },
        contractWindows: { active: true, phases: ['II'], closeAt: new Date(Date.now() + 2 * 86400000).toISOString() },
        contractsCatalog: [{
            id: 'CTR-MKT-1',
            title: 'Campaña Estelar',
            phase: 'II',
            type: 'EXTERNAL_CLIENT',
            reward: 300,
            leadDept: 'MARKETING',
            isAutoEval: false,
            desc: 'Reto MKT'
        }]
    };
    state.data.companies = {
        'CO-A': {
            id: 'CO-A',
            name: 'AERO',
            classGroup: 'A',
            balance: 500,
            cardMetrics: { tier: 2, ige: 60, medalsCount: 0, activeMedalsTotal: 32, unlockedMedals: [] }
        }
    };

    let cardModalHtml = '';
    ui.showModal = (_t, html) => { cardModalHtml = String(html || ''); };
    ui.openCompanyCardModal('CO-A', true, true);
    assert.equal(ui._cardModalFlipped, true);
    assert.equal(cardModalHtml.includes('Acero ➔ Cian ➔ Oro ➔ Élite'), true);
    assert.equal(cardModalHtml.includes('60.0 / 72 IGE'), true);
    assert.equal(cardModalHtml.includes('12.0 pts'), true);
    assert.equal(cardModalHtml.includes('≥ 65'), true);
    const ch2112 = ctx.APP_CHANGELOG.find(c => c.version === '2.1.12');
    assert.ok(ch2112);
    assert.equal(ch2112.highlights.every(h => typeof h.type === 'string' && h.type.length > 0), true);

    const coreSrc = read('js/ui-core.js');
    assert.equal(coreSrc.includes('← Volver a la Vitrina'), true);
    assert.equal(coreSrc.includes('Expediente clasificado por la AEE · Sin pistas disponibles. Solo el curso revelará su secreto.'), true);

    const ctrHost = { innerHTML: '', appendChild(n) { this.innerHTML += n.innerHTML || ''; } };
    ui.viewContracts(ctrHost);
    assert.equal(ctrHost.innerHTML.includes('👁️ Valoración del jurado'), true);
    assert.equal(ctrHost.innerHTML.includes('⭐ Tu departamento lidera este reto'), true);
});

test('T9-04a [C1-06, C1-09, C1-13, C2-01]: AESA markDocOpened y APROBADA_DOCENTE, LEN borrador en Órbita sin ED. 0, HR AUXILIAR y 24 Entregables', async () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    ui.notify = () => {};
    ui.render = () => {};
    ui.confirmAction = (_t, _m, onOk) => onOk();

    state.user = { role: 'COORD_FYQ', admin: true };
    state.data.companies = {
        'CO-A': {
            id: 'CO-A',
            name: 'AERO',
            classGroup: 'A',
            launchLicense: { status: 'PENDIENTE_DOCENTE', driveUrl: 'https://docs.google.com/document/d/1AesaDoc123456/edit', appliedDate: '2026-12-01' }
        }
    };
    const licPanel = ui.renderAdminLaunchLicensePanel();
    assert.equal(licPanel.includes('ui.markDocOpened'), true);

    state.data.companies['CO-A'].launchLicense.status = 'APROBADA_DOCENTE';
    const licHtml = ui.buildAesaLicenseHtml('CO-A');
    assert.equal(licHtml.includes('AERO'), true);

    state.user = { role: 'LEN', admin: true };
    state.data.news = [{ id: 'N-DRAFT', section: 'marsket', status: 'DRAFT', authorRole: 'LEN', titleEs: 'Borrador LEN', subtitleEs: 'Sub', bodyEs: 'Cuerpo' }];
    ui.activeFullArticleReader = { kind: 'official', id: 'N-DRAFT' };
    const readerHtml = ui.renderFullArticleReaderHtml('ES');
    assert.equal(readerHtml.includes('Corregir Artículo'), true);
    assert.equal(readerHtml.includes('Retirar'), false);

    const secHtml = ui.renderOrbitaSectionGridHtml ? ui.renderOrbitaSectionGridHtml('marsket', 'ES') : '';
    if (secHtml) assert.equal(secHtml.includes('ED. N.º 0'), false);
    assert.equal(read('js/ui-orbita.js').includes('ED. N.º ${art.editionNumber || 0}'), false);

    let hrPayload = null;
    state.executeAction = async (act, payload) => {
        if (act === 'WARN_HR_REPORT') hrPayload = payload;
        return { ok: true };
    };
    state.data.companies['CO-A'].inactivityReports = [{ id: 'HR-1', targetDept: 'AUXILIAR', status: 'PENDIENTE' }];
    let toastMsg = '';
    ui.notify = (m) => { toastMsg = String(m || ''); };
    await ui.sendHrWarningToDept('CO-A', 'AUXILIAR', 'HR-1', true);
    assert.equal(hrPayload?.reportId, 'HR-1');
    assert.equal(toastMsg.includes('AUXILIAR'), true);

    assert.equal(read('js/ui-core.js').includes('24 entregables oficiales'), true);
    assert.equal(read('js/ui-docente-core.js').includes('24 Entregables'), true);
});

test('T9-04b [C1-07, C1-15, C1-18]: FYQ suelo BOM en ficha, LYE acceso directo IA + colores no-verdes + motivo PHP, FeatureFlags en Settings y confirmación cierre contratos', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    ui.notify = () => {};

    state.user = { role: 'LYE', admin: true };
    state.data.companies = {
        'CO-A': {
            id: 'CO-A',
            name: 'AERO',
            classGroup: 'A',
            aiPrompts: [
                { id: 'AI-1', status: 'RECHAZADO', role: 'TEC', tool: 'ChatGPT', bitacoraUrl: 'https://docs.google.com/document/d/1Ai1234/edit' },
                { id: 'AI-2', status: 'ARCHIVADO_SUBSANADO', role: 'MKT', tool: 'Gemini', bitacoraUrl: 'https://docs.google.com/document/d/1Ai5678/edit' }
            ]
        }
    };
    let modalBody = '';
    ui.showModal = (_t, html) => { modalBody = String(html || ''); };
    ui.modalInspectContractEvidences('CO-A');
    assert.equal(modalBody.includes('bg-red-950/60 border-mars-magenta/50 text-red-300'), true);
    assert.equal(modalBody.includes('bg-slate-900 border-slate-700 text-slate-400'), true);

    const phpInv = extractBlock(read('api/index.php'), "case 'INVALIDATE_AI_PROMPT':", 2000);
    assert.equal(phpInv.includes("invalidatedReason"), true);
    assert.equal(phpInv.includes("pushCompanyNotificationServer($co, 'OPERACIONES_IA'"), true);

    state.user = { role: 'COORD_FYQ', admin: true };
    state.data.config = state.data.config || {};
    ui.adminSettingsSubTab = 'schedule';
    const settingsHtml = ui.renderAdminSettings();
    assert.equal(settingsHtml.includes('Cronograma Maestro'), true);
    const inboxHtml = ui.renderAdminInbox();
    assert.equal(inboxHtml.includes('renderFeatureFlagsPanel'), false);

    let confirmCalled = false;
    ui.confirmAction = () => { confirmCalled = true; };
    ui.quickSetContractWindow('I', 'close', 'ctr', false);
    assert.equal(confirmCalled, true);

    assert.equal(read('js/ui-docente-eval.js').includes('Auditar / Anular Fichas IA'), true);
    assert.equal(read('js/ui-docente-eval.js').includes('const bomCostFyq'), true);
});

test('T9-04c [C1-21, 3.6a]: goToCompanyEval resetea CARDS, navigateRubricGrader mantiene no-entregadas + subsanaciones, pushLayer visor, BIO solo Acta y Consulta Rápida', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    ui.notify = () => {};
    ui.render = () => {};

    state.user = { role: 'FYQ', admin: true };
    state.data.companies = {
        'CO-1': {
            id: 'CO-1',
            name: 'ALPHA',
            classGroup: 'A',
            grades: { FYQ: { scores: { c1: 8 } } },
            deliverables: { preliminaryReport: { status: 'DELIVERED_TO_TEACHER', resubmittedAfterTeacherReturn: true } }
        },
        'CO-2': {
            id: 'CO-2',
            name: 'BETA',
            classGroup: 'A',
            grades: {},
            deliverables: {}
        }
    };
    ui.teacherEvalSubView = 'TABLE';
    ui.goToCompanyEval('CO-1');
    assert.equal(ui.teacherEvalSubView, 'CARDS');

    let pushedLayer = null;
    ui.pushLayer = (t) => { pushedLayer = t; };
    ui.evalClassFilter = 'A';
    ui.openRubricGrader('CO-1', 'FYQ', 'c1');
    assert.equal(pushedLayer, 'rubric_grader');

    // Siguiente Pendiente desde CO-1 debe ir a CO-2 (no entregada y sin nota) y desde CO-2 volver a CO-1 (subsanada con nota previa)
    ui.navigateRubricGrader(1, true);
    assert.equal(ui._rubricGraderState.cid, 'CO-2');
    ui.navigateRubricGrader(1, true);
    assert.equal(ui._rubricGraderState.cid, 'CO-1');

    state.user = { role: 'BIO', admin: true };
    ui.teacherEvalSubView = 'CARDS';
    const bioHost = { innerHTML: '', appendChild(n) { this.innerHTML += n.innerHTML || ''; } };
    ui.renderAdminEval ? ui.renderAdminEval(bioHost) : null;
    assert.equal(read('js/ui-docente-eval.js').includes("const isBioOnly = (activeSubject === 'BIO')"), true);

    let lookupHtml = '';
    ui.showModal = (_t, html) => { lookupHtml = String(html || ''); };
    ui.modalQuickCompanyLookup();
    assert.equal(lookupHtml.includes('id="teacher-quick-lookup-input"'), true);
    assert.equal(lookupHtml.includes('ALPHA'), true);

    state.user = { role: 'CEO', coId: 'CO-1', admin: false };
    lookupHtml = '';
    ui.modalQuickCompanyLookup();
    assert.equal(lookupHtml, '');
});

test('T9-04d [C1-20, C1-22]: Llavero confirmAction + cero PIN en toast, openDate<=deadline, Catálogo B2C sin filtro oculto y Telemetría % máx', async () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    let lastToast = '';
    ui.notify = (m) => { lastToast = String(m || ''); };
    ui.render = () => {};

    state.user = { role: 'COORD_FYQ', admin: true };
    state.data.companies = {
        'CO-A': { id: 'CO-A', name: 'AERO', classGroup: 'A', rolePins: { CEO: '4321' } },
        'CO-B': { id: 'CO-B', name: 'BETA', classGroup: 'B' }
    };
    state.data.pendingCustom = [{ id: 'PC-1', company: 'CO-B', name: 'Tobera B', date: '2026-12-10' }];

    let confirms = 0;
    ui.confirmAction = () => { confirms++; };
    await ui.regenerateCompanyCode('CO-A');
    await ui.regenerateRolePin('CO-A', 'CEO');
    await ui.regenerateCompanyPins('CO-A');
    await ui.batchSetPhaseState('I', true);
    assert.equal(confirms, 4);

    state.updatePin = async () => true;
    state.generateRandomPin = () => '8976';
    await ui.regenerateRolePin('CO-A', 'CEO', true);
    assert.equal(lastToast.includes('8976'), false);
    await ui.updatePIN('CO-A', 'CEO', '5647');
    assert.equal(lastToast.includes('5647'), false);

    ctx.document.getElementById = (id) => {
        if (id === 'sched-open-preliminaryReport') return { value: '2026-12-20', focus() {} };
        if (id === 'sched-dead-preliminaryReport') return { value: '2026-12-10' };
        return null;
    };
    await ui.saveAllDeliverableSchedules();
    assert.equal(lastToast.includes('posterior a su fecha límite'), true);

    ui.currentClassFilter = 'A';
    const catHtml = ui.renderAdminCatalog();
    assert.equal(catHtml.includes('Tobera B'), true);

    const tel = ui.getTelemetryPercentileColor(80, 100);
    assert.equal(tel.tierLabel.includes('del máx.'), true);
});

test('T9-04e [C1-19]: Estudio A3 FINALIZED bloquea mutaciones hasta reopenPrintEditionDraft, autoLayout pide confirmAction y rellena Pág. 5', async () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    let lastMsg = '';
    ui.notify = (m) => { lastMsg = String(m || ''); };
    ui.render = () => {};
    ui._persistPrintStudio = async () => ({ ok: true });

    state.user = { role: 'COORD_FYQ', admin: true };
    state.data.news = [
        { id: 'N1', section: 'nasa', status: 'PUBLISHED', title: 'Noticia 1', body: 'Texto 1' },
        { id: 'N2', section: 'historia', status: 'PUBLISHED', title: 'Historia 1', body: 'Texto H1' },
        { id: 'N3', section: 'historia', status: 'PUBLISHED', title: 'Historia 2 Pág 5', body: 'Texto H2' }
    ];
    state.data.printEditions = [{
        id: 'ED-1',
        issueLabel: 'Edición 1',
        status: 'FINALIZED',
        pages: ui.getPrintEditionDefaultPages()
    }];
    ui.printStudioEditionId = 'ED-1';

    const ed = ui.getActivePrintEdition();
    const initialSlotsP2 = ed.pages[1].slots.length;
    ui.addPrintSlot(1);
    assert.equal(ed.pages[1].slots.length, initialSlotsP2);
    assert.equal(lastMsg.includes('Definitiva'), true);

    await ui.addPrintEditionSheet();
    assert.equal(ed.pages.length, 8);

    await ui.reopenPrintEditionDraft();
    assert.equal(ed.status, 'DRAFT');

    let confirmCalls = 0;
    ui.confirmAction = () => { confirmCalls++; };
    await ui.autoLayoutPrintEdition(false);
    assert.equal(confirmCalls, 1);

    await ui.autoLayoutPrintEdition(false, true);
    assert.equal(ed.pages[4].slots[0].title, 'Historia 2 Pág 5');
});

test('T9-04f [C1-24]: Estudio A3 marca data-print-empty-ad, banner contain con height fijo, checkPrintPagesOverflow ignora placeholder y printA3NewspaperPDF avisa si excede', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { role: 'COORD_FYQ', admin: true };

    const pages = ui.getPrintEditionDefaultPages();
    pages[1].adSlot = { id: 'ad-1', companyName: 'AERO', adLayout: 'banner', adFit: 'contain', adHeightMm: 35, imageUrl: 'https://example.com/ad.png' };
    const ed = { id: 'ED-1', issueLabel: 'Ed. 1', pages };

    const emptyAdHtml = ui.renderPrintStudioPageHtml(ed, pages[2], 2, false);
    assert.equal(emptyAdHtml.includes('data-print-empty-ad="1"'), true);

    const bannerHtml = ui.renderPrintStudioPageHtml(ed, pages[1], 1, false);
    assert.equal(bannerHtml.includes('height:35mm;max-height:35mm;object-fit:contain'), true);

    const printSrc = read('js/ui-print-newspaper.js');
    assert.equal(printSrc.includes("querySelectorAll('[data-print-empty-ad=\"1\"]')"), true);
    assert.equal(printSrc.includes('overflowPages.length > 0 && !skipOverflowConfirm'), true);

    // Simular DOM con 1 página excedida para printA3NewspaperPDF
    ctx.document.querySelectorAll = (sel) => {
        if (sel === '[data-print-page-box]') {
            return [{
                getAttribute: () => '2',
                dataset: { printOverflow: '1' },
                querySelector: () => null,
                querySelectorAll: () => []
            }];
        }
        return [];
    };
    ui.checkPrintPagesOverflow = () => {};
    let overflowWarned = false;
    ui.confirmAction = (t) => { if (String(t).includes('exceden A3')) overflowWarned = true; };
    state.data.config = { ...state.data.config, printStudio: { activeEditionId: 'ED-1', editions: [ed] } };
    ui.printA3NewspaperPDF();
    assert.equal(overflowWarned, true);
});

test('T9-04g [C1-23]: Gala Fase V confirma cambio de finalista, detecta cambios reales en _captureStep2And3FromDOM, excluye 0 mm y avisa empates, cierra fullscreen y 1 hoja por diploma', async () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    let lastMsg = '';
    ui.notify = (m) => { lastMsg = String(m || ''); };
    ui.render = () => {};
    ui.persistContestState = async () => ({ ok: true });

    state.user = { role: 'COORD_FYQ', admin: true };
    state.data.companies = {
        'CO-A': { id: 'CO-A', name: 'AERO', classGroup: 'A' },
        'CO-A2': { id: 'CO-A2', name: 'AERO 2', classGroup: 'A' },
        'CO-B': { id: 'CO-B', name: 'BETA', classGroup: 'B' },
        'CO-C': { id: 'CO-C', name: 'GAMMA', classGroup: 'C' }
    };
    state.data.finalContest = {
        published: true,
        finalists: { A: 'CO-A', B: 'CO-B', C: 'CO-C' },
        launches: {
            'CO-A': { heightMm: 0, costEurV: 100, efficiency: 0 },
            'CO-B': { heightMm: 5000, costEurV: 100, efficiency: 50 },
            'CO-C': { heightMm: 5000, costEurV: 100, efficiency: 50 }
        },
        podium: {},
        roleAwards: {}
    };

    let finalistConfirmed = false;
    ui.confirmAction = () => { finalistConfirmed = true; };
    await ui.setContestFinalist('A', 'CO-A2');
    assert.equal(finalistConfirmed, true);

    // _captureStep2And3FromDOM no debe marcar changed=true si los valores coinciden
    ctx.document.getElementById = (id) => {
        if (id === 'contest-height-CO-B') return { value: '5000' };
        if (id === 'contest-cost-CO-B') return { value: '100' };
        if (id === 'contest-video-CO-B') return { value: '' };
        return null;
    };
    const fc = ui.getContestState();
    assert.equal(ui._captureStep2And3FromDOM(fc), false);

    // suggestContestPodiumFromE excluye CO-A (0 mm) y avisa del empate B vs C
    ctx.document.getElementById = () => null;
    await ui.suggestContestPodiumFromE();
    assert.equal(fc.podium.third, null);
    assert.equal(lastMsg.includes('Empate en E'), true);

    // closeContestProjector sale de pantalla completa
    let exitedFs = false;
    ctx.document.fullscreenElement = { id: 'modal-overlay' };
    ctx.document.exitFullscreen = async () => { exitedFs = true; };
    ui.closeModal = () => {};
    ui.closeContestProjector();
    assert.equal(exitedFs, true);

    // exportContestDiplomasPDF incluye .no-print y altura fija de 185mm
    let diplomaHtml = '';
    ctx.window.open = () => ({
        document: { open() {}, write(h) { diplomaHtml = String(h || ''); }, close() {} }
    });
    await ui.exportContestDiplomasPDF();
    assert.equal(diplomaHtml.includes('.no-print'), true);
    assert.equal(diplomaHtml.includes('height:185mm; max-height:185mm;'), true);
});
