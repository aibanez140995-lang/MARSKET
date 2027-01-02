import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('UX-2167-01: HUD docente/coord 1 fila con Menú y #hud-nav oculto para todo admin', () => {
    const authSrc = read('js/auth.js');
    const coreSrc = read('js/ui-core.js');
    assert.match(authSrc, /if\s*\(isAdmin\)\s*\{\s*if\s*\(popover\)[^}]*nav\.innerHTML\s*=\s*'';\s*if\s*\(mainNav\)\s*mainNav\.classList\.add\('hidden'\);/);
    assert.match(coreSrc, /hudHeaderEl\.dataset\.hudMode\s*=\s*'admin'/);
    assert.match(coreSrc, /const\s+isAdminHud\s*=\s*Boolean\(state\.user\s*&&\s*state\.user\.admin\)/);
    assert.match(coreSrc, /if\s*\(nav\)\s*nav\.classList\.toggle\('hidden',\s*isAdminHud\)/);
    assert.match(coreSrc, /if\s*\(state\.user\?\.admin\s*&&\s*\['news',\s*'dossier',\s*'market'\]\.includes\(view\)\)/);
});

test('UX-2167-02: Radar de clases no sticky, sin micro-iconos secundarios y oculto en Dividendos F2', () => {
    const docCore = read('js/ui-docente-core.js');
    const radarStart = docCore.indexOf('renderClassRadarBar(stats)');
    const radarEnd = docCore.indexOf('matchesClassFilter(co,', radarStart);
    const radarBody = docCore.slice(radarStart, radarEnd);
    assert.ok(radarStart > 0 && radarEnd > radarStart);
    assert.doesNotMatch(radarBody, /sticky-below-hud/);
    assert.doesNotMatch(radarBody, /💸/);
    assert.doesNotMatch(radarBody, /⏰/);
    assert.match(docCore, /hideRadar\s*=\s*\[[^\]]*'gamif_dividends'/);
});

test('UX-2167-03: Profesorado barra única + Evaluación compacta (desplegable + 4 pastillas) + históricos plegables', () => {
    const docCore = read('js/ui-docente-core.js');
    const docEval = read('js/ui-docente-eval.js');
    assert.match(docCore, /const\s+roadmapHtml\s*=\s*'';/);
    assert.match(docCore, /AESA y Vuelos/);
    assert.match(docCore, /Inspeccionar Dossiers/);
    assert.match(docCore, /Inspeccionar Mercado/);
    assert.match(docCore, /Histórico resuelto \(\$\{resolvedCount\}\)/);
    assert.match(docEval, /id="eval-deliverable-select"/);
    assert.match(docEval, /Corregir siguiente/);
    assert.match(docEval, /⋯ Actas, Rúbrica y PDFs/);
    assert.match(docEval, /TO_GRADE/);
    assert.match(docEval, /Histórico resuelto \(\$\{resolvedRows\.length\}\)/);
    assert.match(docEval, /Herramientas y PDFs/);
    assert.match(docEval, /Filtrar por estado de firma de contrato/);
});

test('UX-2167-04: Coordinación limpia + Startups y PINs y Verificador Drive v2.1.66 intactos', () => {
    const docCore = read('js/ui-docente-core.js');
    const docMgmt = read('js/ui-docente-management.js');
    // gamif_flags moved to sistema
    const sistemaIdx = docCore.indexOf("key: 'sistema'");
    const flagsInSistema = docCore.indexOf("id: 'gamif_flags'", sistemaIdx);
    assert.ok(sistemaIdx > 0 && flagsInSistema > sistemaIdx, 'gamif_flags debe estar bajo sistema');
    // no · Panel de Coordinación subtitle, no 7 quick-access buttons in renderAdminHome
    assert.doesNotMatch(docCore, /· Panel de Coordinación/);
    assert.doesNotMatch(docCore, /3 fijos \+ 4 carpetas en el menú/);
    assert.doesNotMatch(docCore, /Accesos rápidos:/);
    // Verificador Drive preserved in renderAdminSettings
    assert.match(docMgmt, /🔐 Verificador Drive/);
    assert.match(docMgmt, /renderAdminDriveVerifierSubTab/);
    // Startups y PINs preserved
    assert.match(docMgmt, /renderAdminStartups\(\)/);
    // Brent shortcut removed from Catálogo B2C and pendingCustom uses catalogScopeFilter (A–F global, TEST isolated)
    assert.doesNotMatch(docMgmt, /Gestionar Brent en Gamificación/);
    assert.match(docMgmt, /const catalogScopeFilter = activeFilter === 'TEST' \? 'TEST' : 'ALL';/);
    // Cronograma cards fold Plantilla y Rúbrica into <details>
    assert.match(docMgmt, /<span>📄 Plantilla y Rúbrica<\/span>/);
});

test('UX-2167-06: Blindajes Goldfish (Órbita. preserva marco docente, Corregir siguiente desde índice 0 + CARDS, HUD 360px y Tailwind compilado)', () => {
    const orbitaSrc = read('js/ui-orbita.js');
    const docEval = read('js/ui-docente-eval.js');
    const coreSrc = read('js/ui-core.js');
    const docCore = read('js/ui-docente-core.js');
    const tailwindCss = read('css/tailwind.css');

    // Órbita. respeta targetEl / #admin-subtab-container para no borrar la barra docente
    assert.match(orbitaSrc, /viewNewsBoard\(targetEl = null\)/);
    assert.match(orbitaSrc, /document\.getElementById\('admin-subtab-container'\)/);

    // Corregir siguiente empieza en índice 0 si evalSelectedCo === '' y fuerza teacherEvalSubView = 'CARDS'
    assert.match(docEval, /const startOffset = curIdx < 0 \? 0 : 1;/);
    assert.match(docEval, /this\.teacherEvalSubView = 'CARDS';/);
    assert.match(docEval, /this\.teacherPhaseGuideExpanded \? 'Ocultar Guía de Fases' : 'Guía de Fases'/);

    // HUD docente 360px oculta marca y nube en < sm, sin display:inline-flex fijo en CSS, y coordActaToolsMenuOpen se resetea en navigateAdmin
    assert.match(coreSrc, /brandBlockEl\.classList\.add\('hidden', 'sm:flex'\)/);
    assert.match(coreSrc, /brandBlockEl\.classList\.remove\('flex', 'sm:flex'\)/);
    assert.match(coreSrc, /const cloudDisp = state\.user\?\.admin \? 'hidden sm:inline-flex' : 'hidden'/);
    assert.match(coreSrc, /this\.coordActaToolsMenuOpen = false;/);
    const indexHtml = read('index.html');
    const cloudCssStart = indexHtml.indexOf('#hud-cloud-status {');
    const cloudCssEnd = indexHtml.indexOf('}', cloudCssStart);
    assert.ok(cloudCssStart > 0 && !indexHtml.slice(cloudCssStart, cloudCssEnd).includes('display: inline-flex'), '#hud-cloud-status CSS no debe forzar display: inline-flex sobre .hidden');

    // Sin bucles huérfanos en ui-docente-core.js
    assert.doesNotMatch(docCore, /fyqDeliverablesPendDash/);
    assert.match(docCore, /class="relative ml-auto" data-teacher-more-menu="1"/);

    // Clases Tailwind nuevas existen en css/tailwind.css
    assert.ok(tailwindCss.includes('sm\\:w-72'), 'sm:w-72 debe existir en css/tailwind.css');
    assert.ok(tailwindCss.includes('border-emerald-500\\/40'), 'border-emerald-500/40 debe existir en css/tailwind.css');
    assert.doesNotMatch(docEval, /sm:min-w-\[280px\]/);
});

test('UX-2167-05: 6 Roles de alumnado limpios y SUPER-MARSKET intacto', () => {
    const empCore = read('js/ui-empresa-core.js');
    const empFin = read('js/ui-empresa-finance.js');
    const empTech = read('js/ui-empresa-tech.js');
    const empOps = read('js/ui-empresa-ops.js');
    const empBrand = read('js/ui-empresa-gov-brand.js');
    // Common deliverables: ¿Qué pasa ahora? for Revisión CEO
    assert.match(empCore, /¿Qué pasa ahora\?/);
    // CEO: no duplicate Sala de Mando y Radar card in home tools
    assert.doesNotMatch(empCore, /title:\s*'Sala de Mando y Radar'/);
    // Auxiliar: duplicate header skipped when isUnassignedAux
    assert.match(empCore, /\$\{isUnassignedAux\s*\?\s*''\s*:/);
    // Finanzas empty state in Por aprobar (0)
    assert.match(empFin, /id="finance-pending-empty-state"/);
    // Técnico: no 3rd-level tabs, Hoja de Taller collapsible below, flight next step toast
    assert.doesNotMatch(empTech, /role="tablist"\s+aria-label="Secciones del Taller"/);
    assert.match(empTech, /id="tech-hoja-collapsible"/);
    assert.match(empTech, /espera la validación de FyQ \/ MAT/);
    // Operaciones: 3-step AI log strip + next-step approval toast + Recepción copy
    assert.match(empOps, /1\. Compañero envía/);
    assert.match(empOps, /pulsa «Copiar Índice» y pégalo en vuestra Bitácora 4A\/4B/);
    assert.match(empOps, /<span>Recepción de Compras<\/span>/);
    // Marketing: no duplicate Tu Marca en la Liga card, folded rocket data, next-step guidance
    assert.doesNotMatch(empBrand, /🃏 Tu Marca en la Liga/);
    assert.match(empBrand, /pasa primero al CEO para su visto bueno y después a Coordinación/);
});
