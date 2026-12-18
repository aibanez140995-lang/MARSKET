// tests/unit/welcome-modal-mode.test.mjs
// Regresión: control de mensaje de inicio de sesión desde Módulos Activos (always / once / off)
// y persistencia tras cerrar sesión o recargar.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

const read = (rel) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

function setupDomForOnboarding(ctx) {
    const titleEl = { innerText: '' };
    const bodyEl = { innerHTML: '' };
    const overlayEl = {
        classList: new Set(['hidden']),
        querySelector: () => ({ focus: () => {} })
    };
    // Adapt classList Set to DOMTokenList-like API
    const wrapClassList = (set) => ({
        contains: (c) => set.has(c),
        add: (...cs) => cs.forEach(c => set.add(c)),
        remove: (...cs) => cs.forEach(c => set.delete(c))
    });
    overlayEl.classList = wrapClassList(overlayEl.classList);

    ctx.document.getElementById = (id) => {
        if (id === 'onboarding-title') return titleEl;
        if (id === 'onboarding-body') return bodyEl;
        if (id === 'onboarding-overlay') return overlayEl;
        return null;
    };
    return { titleEl, bodyEl, overlayEl };
}

test('WMM-01: state.migrate() normaliza config.welcomeModalMode (always/once/off y fallback a always)', () => {
    const ctx = createMarsketContext();
    const { state } = ctx;

    const mMissing = state.migrate({ config: {} });
    assert.equal(mMissing.config.welcomeModalMode, 'always');

    const mInvalid = state.migrate({ config: { welcomeModalMode: 'bogus' } });
    assert.equal(mInvalid.config.welcomeModalMode, 'always');

    const mOnce = state.migrate({ config: { welcomeModalMode: ' ONCE ' } });
    assert.equal(mOnce.config.welcomeModalMode, 'once');

    const mOff = state.migrate({ config: { welcomeModalMode: 'off' } });
    assert.equal(mOff.config.welcomeModalMode, 'off');
});

test('WMM-02: showOnboarding() respeta always / once / off para alumnado, docentes y VIP, y permite reapertura manual (force=true)', () => {
    const ctx = createMarsketContext();
    const { state, ui, localStorage } = ctx;
    const { overlayEl } = setupDomForOnboarding(ctx);
    ui.pushLayer = () => {};
    ui.closeLayer = () => {};
    ui.getStudentNextStep = () => ({
        coName: 'Astra',
        curPhaseKey: 'I',
        phaseDoneCount: 0,
        activePhaseDefsLength: 4,
        missionLabel: 'Siguiente hito',
        missionValue: 'Presupuesto inicial',
        directScope: 'MY_ROLE',
        directActionView: 'deliverables',
        directActionLabel: 'Ir',
        effectiveRole: 'CEO',
        isUnassignedAux: false,
        dlBadge: null
    });

    state.data = state.migrate({
        config: { welcomeModalMode: 'off' },
        companies: {
            coA: { id: 'coA', name: 'Astra', classGroup: 'A', resetAt: 100 },
            coB: { id: 'coB', name: 'Beta', classGroup: 'B', resetAt: 200 }
        }
    });

    // 1. Modo 'off': no abre automáticamente, pero sí con force = true
    state.user = { admin: false, coId: 'coA', role: 'CEO' };
    ui.showOnboarding();
    assert.equal(overlayEl.classList.contains('hidden'), true);

    ui.showWelcomeModal(true);
    assert.equal(overlayEl.classList.contains('hidden'), false);
    ui.closeOnboarding(true);
    assert.equal(overlayEl.classList.contains('hidden'), true);

    // 2. Modo 'once': abre una vez por (empresa, rol, resetAt) y no vuelve a abrir automáticamente
    state.data.config.welcomeModalMode = 'once';
    ui.showOnboarding();
    assert.equal(overlayEl.classList.contains('hidden'), false);
    ui.closeOnboarding(true);
    assert.equal(overlayEl.classList.contains('hidden'), true);

    // Segunda vez para el mismo alumno: bloqueado
    ui.showOnboarding();
    assert.equal(overlayEl.classList.contains('hidden'), true);

    // Reapertura manual desde Guía: abre sin borrar la marca de visto
    ui.showWelcomeModal(true);
    assert.equal(overlayEl.classList.contains('hidden'), false);
    ui.closeOnboarding(true);
    ui.showOnboarding();
    assert.equal(overlayEl.classList.contains('hidden'), true);

    // Otro rol en la misma empresa sí lo ve una vez
    state.user = { admin: false, coId: 'coA', role: 'TECNICO' };
    ui.showOnboarding();
    assert.equal(overlayEl.classList.contains('hidden'), false);
    ui.closeOnboarding(true);
    ui.showOnboarding();
    assert.equal(overlayEl.classList.contains('hidden'), true);

    // Reset de empresa (cambia resetAt): vuelve a mostrarse al CEO
    state.data.companies.coA.resetAt = 999;
    state.user = { admin: false, coId: 'coA', role: 'CEO' };
    ui.showOnboarding();
    assert.equal(overlayEl.classList.contains('hidden'), false);
    ui.closeOnboarding(true);

    // Docente en modo 'once': abre una vez por rol docente
    state.user = { admin: true, role: 'FYQ' };
    ui.showOnboarding();
    assert.equal(overlayEl.classList.contains('hidden'), false);
    ui.closeOnboarding(true);
    ui.showOnboarding();
    assert.equal(overlayEl.classList.contains('hidden'), true);

    // Otro docente (ECO) sí lo ve una vez
    state.user = { admin: true, role: 'ECO' };
    ui.showOnboarding();
    assert.equal(overlayEl.classList.contains('hidden'), false);
    ui.closeOnboarding(true);

    // 3. Modo 'always': abre siempre aunque exista clave previa
    state.data.config.welcomeModalMode = 'always';
    state.user = { admin: false, coId: 'coA', role: 'CEO' };
    ui.showOnboarding();
    assert.equal(overlayEl.classList.contains('hidden'), false);
    ui.closeOnboarding(true);
    ui.showOnboarding();
    assert.equal(overlayEl.classList.contains('hidden'), false);
    ui.closeOnboarding(true);

    // 4. VIP nunca abre
    state.user = { admin: false, isVip: true, role: 'VIP' };
    ui.showOnboarding();
    assert.equal(overlayEl.classList.contains('hidden'), true);
    assert.equal(localStorage.getItem('marsket_seen_welcome_coA_CEO_100'), '1');
});

test('WMM-03: renderFeatureFlagsPanel() y setWelcomeModalMode() con permisos, guardado y rollback', async () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    const notifications = [];
    ui.notify = (msg, type) => notifications.push({ msg, type });
    ui.render = () => {};

    state.user = { role: 'COORD_MARIO', admin: true, isCoordinator: true };
    state.data = state.migrate({
        config: {
            welcomeModalMode: 'once',
            featureFlags: { medals: 'off', cards: 'off', league: 'off', brent: 'off' }
        }
    });

    const panelHtml = ui.renderFeatureFlagsPanel();
    assert.equal(panelHtml.includes('Mensaje de inicio de sesión'), true);
    assert.equal(panelHtml.includes("ui.setWelcomeModalMode('always')"), true);
    assert.equal(panelHtml.includes("ui.setWelcomeModalMode('once')"), true);
    assert.equal(panelHtml.includes("ui.setWelcomeModalMode('off')"), true);

    // Rechazo si falla servidor -> rollback
    state.saveFeatureFlags = async () => ({ ok: false, error: 'NETWORK' });
    await ui.setWelcomeModalMode('off');
    assert.equal(state.data.config.welcomeModalMode, 'once');
    assert.equal(notifications.some(n => n.type === 'error'), true);

    // Guardado correcto (limpiamos lock anti-doble-clic tras el intento fallido anterior)
    ui._actionLocks = {};
    let capturedOpts = null;
    state.saveFeatureFlags = async (_flags, opts) => {
        capturedOpts = opts;
        return { ok: true, data: { welcomeModalMode: opts.welcomeModalMode } };
    };
    await ui.setWelcomeModalMode('off');
    assert.equal(capturedOpts?.welcomeModalMode, 'off');
    assert.equal(state.data.config.welcomeModalMode, 'off');

    // No coordinador no puede cambiarlo
    state.user = { role: 'FYQ', admin: true, isCoordinator: false };
    await ui.setWelcomeModalMode('always');
    assert.equal(state.data.config.welcomeModalMode, 'off');
});

test('WMM-04: preservación de marsket_seen_welcome_ en logout/resetEpoch, blindaje PHP y HTML sin checkbox', () => {
    const authJs = read('js/auth.js');
    const stateJs = read('js/state.js');
    const indexHtml = read('index.html');
    const apiPhp = read('api/index.php');

    assert.equal(authJs.includes("lk.startsWith('marsket_seen_welcome_')"), true);
    assert.equal(stateJs.includes("lk.startsWith('marsket_seen_welcome_')"), true);
    assert.equal(indexHtml.includes('skip-onboarding'), false);
    assert.equal(indexHtml.includes('No mostrar de nuevo en esta sesión'), false);

    assert.equal(apiPhp.includes("'INVALID_WELCOME_MODAL_MODE'"), true);
    assert.equal(apiPhp.includes("array_key_exists('welcomeModalMode', \$body)"), true);
    assert.equal(apiPhp.includes("array_key_exists('welcomeModalMode', \$patch)"), true);
    assert.equal(apiPhp.includes("welcomeModalModeUpdatedAt"), true);
});
