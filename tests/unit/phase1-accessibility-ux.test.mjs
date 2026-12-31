import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Phase 1 UX: updateCalmButtonUI and updateZoomButtonUI preserve hidden in student HUD', () => {
    const src = read('js/ui-core.js');
    assert.match(src, /updateCalmButtonUI\(mode\)[\s\S]*?const hideInCompactHud = Boolean\(state\.user && !state\.user\.isVip && !state\.user\.isStockGuest\);[\s\S]*?const calmDisplayCls = hideInCompactHud \? 'hidden' : 'flex';/);
    assert.match(src, /updateZoomButtonUI\(level\)[\s\S]*?const hideInCompactHud = Boolean\(state\.user && !state\.user\.isVip && !state\.user\.isStockGuest\);[\s\S]*?const zoomDisplayCls = hideInCompactHud \? 'hidden' : 'flex';/);
});

test('Phase 1 UX: getWelcomeModalMode defaults to once and onboarding button preserves nav options', () => {
    const src = read('js/ui-core.js');
    const fnMatch = src.match(/getWelcomeModalMode\(\)\s*\{[\s\S]*?\}/);
    assert.ok(fnMatch, 'getWelcomeModalMode should exist');
    assert.match(fnMatch[0], /welcomeModalMode \|\| 'once'/);
    assert.match(fnMatch[0], /: 'once';/);

    assert.match(src, /onbNavOptsParts\.push\(`subTab:/);
    assert.match(src, /onbNavOptsParts\.push\(`phase:/);
    assert.match(src, /onbNavOptsParts\.push\(`anchorId:/);
    assert.match(src, /ui\.closeOnboarding\(\); ui\.navigate\('\$\{this\.escapeJsArg\(step\.directActionView\)\}'\$\{onbNavOptsArg\}\);/);
});

test('Phase 1 UX: renderUnifiedAlertsBar auto-opens details when hasUrgent is true', () => {
    const src = read('js/ui-core.js');
    assert.match(src, /<details id="student-alerts-hub" \$\{hasUrgent \? 'open ' : ''\}class=/);
});

test('Phase 1 UX: openTeamPulseReadOnlyModal includes CEO row and confidential inbox action', () => {
    const src = read('js/ui-empresa-core.js');
    const fnStart = src.indexOf('openTeamPulseReadOnlyModal(coId) {');
    assert.ok(fnStart >= 0, 'openTeamPulseReadOnlyModal should exist');
    const snippet = src.slice(fnStart, fnStart + 5000);
    assert.match(snippet, /name:\s*'Dirección General \(CEO\)'/);
    assert.match(snippet, /getCeoPendingSummary/);
    assert.match(snippet, /getOpenContractWindowPhases/);
    assert.match(snippet, /ui\.closeDrawer\(\); ui\.closeModal\(\); ui\.modalReportInactivity\(\);/);
});

test('Phase 1 UX: earlierPhasesPending normalizes OPERACIONES_IA and hoja_taller_fyq', () => {
    const src = read('js/ui-empresa-core.js');
    assert.match(src, /effectiveRole === 'OPERACIONES_IA' && d\.role === 'OPERACIONES'/);
    assert.match(src, /d\.key === 'hoja_taller_fyq' && \(effectiveRole === 'OPERACIONES_IA' \|\| effectiveRole === 'OPERACIONES'\) && docs\.hoja_taller_fyq\?\.status === 'EN_TALLER_OPERARIO'/);
});

test('Phase 1 UX: renderDeliverableBallAndCountdown shows Turno de for other roles', () => {
    const src = read('js/ui-empresa-core.js');
    const fnStart = src.indexOf('renderDeliverableBallAndCountdown(def, docObj, dlDate, co) {');
    assert.ok(fnStart >= 0, 'renderDeliverableBallAndCountdown should exist');
    const snippet = src.slice(fnStart, fnStart + 2200);
    assert.match(snippet, /⏳ Turno de \$\{this\.escapeHTML\(roleHuman\)\}/);
    assert.match(snippet, /def\.key === 'hoja_taller_fyq' && !st/);
});

test('Phase 1 UX: readable font-sans modals, plain Spanish labels, and no student animate-pulse noise', () => {
    const html = read('index.html');
    const emp = read('js/ui-empresa-core.js');
    const core = read('js/ui-core.js');

    assert.match(html, /id="modal-body"[^>]*font-sans/);
    assert.match(html, /id="hud-drawer-body"[^>]*font-sans/);
    assert.match(html, /Cerrar e ir al Inicio/);

    assert.match(emp, /PRIVACIDAD DEL CENTRO/);
    assert.match(emp, /marsIcon\('shield-check'/);
    assert.match(emp, /Coste de piezas/);
    assert.match(emp, /Mejor Eficiencia/);
    assert.match(emp, /Cambio IGE/);
    assert.match(emp, /flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible gap-2/);
    assert.match(emp, /<span class="sm:hidden">🏅 Próx\.<\/span><span class="hidden sm:inline">🏅 Próximamente<\/span>/);
    assert.doesNotMatch(core, /elContracts\.classList\.toggle\('animate-pulse'/);
});
