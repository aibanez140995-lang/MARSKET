// tests/unit/tanda1-blindaje.test.mjs
// Tanda T1 de blindaje automático (Plan de Auditoría de Bugs post v2.1.00):
// 1) Smoke test de todas las pantallas · 2) Zero-Text · 3) XSS · 4) Ponderaciones 100 %
// 5) Contadores docentes · 6) Filtro de clase TEST · 7) Falso éxito · 8) Bloque Marca del IGE (paridad JS ⇄ PHP)

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

const read = (rel) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

const STUDENT_ROLES = ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA', 'AUXILIAR'];
const TEACHER_ROLES = ['COORD_GENERAL', 'FYQ', 'LYE', 'LEN', 'ECO', 'MAT', 'ING'];
const STUDENT_VIEWS = [
    'viewDashboard', 'viewContracts', 'viewRoleDeliverables', 'viewNewsBoard', 'viewMarket',
    'viewOpsHub', 'viewCart', 'viewOrders', 'viewFinance', 'viewEngineering', 'viewDossier',
    'viewMarketingHub', 'viewBrand', 'viewCampaigns', 'viewTechWorkshop', 'viewAILog',
    'viewTech', 'viewResolutions', 'viewCompany'
];
const ADMIN_RENDERERS = [
    'renderAdminDash', 'renderAdminEval', 'renderAdminContracts', 'renderAdminFinance',
    'renderAdminStartups', 'renderAdminContractWindowsTab', 'renderAdminGamificationTab',
    'renderAdminGamifLeagueSubTab', 'renderAdminGamifMedalsSubTab', 'renderAdminSettings',
    'renderAdminInbox', 'renderAdminTelemetry', 'renderAdminHR', 'renderAdminCatalog',
    'renderAdminSanctions', 'renderAdminGamifAnnouncementSubTab', 'renderAdminContest',
    'renderAdminBackups', 'renderAdminLaunchLicensePanel'
];
// Carga hostil: rompe HTML, atributos y cadenas JS dentro de onclick
const XSS_TAG = '<img src=x onerror=alert(1)>';
const XSS_ATTR = '"><svg onload=alert(2)>';
const XSS_JS = "');alert(3);//";
const XSS_FULL = XSS_TAG + XSS_ATTR + XSS_JS;

// --- Fixture «rica»: pedidos, vuelos, campañas, entregables, sanciones, HR, marca, AESA y B2B ---
function richCompany(id, name, classGroup, extra = {}) {
    const now = Date.now();
    return {
        id, name, slogan: extra.slogan || 'Volamos alto', classGroup, balance: 500,
        ...(classGroup === 'TEST' ? { isTestCompany: true } : {}),
        ledger: [{ id: `TX-${id}`, delta: 500, concept: 'Patrocinio', date: now - 86400000 }],
        orders: [
            { id: 'O1', status: 'PENDIENTE_FINANZAS', total: 20, items: [{ id: 'T01', name: 'Tubo', qty: 1, price: 20 }], createdAt: now },
            { id: 'O2', status: 'APROBADO_FINANZAS', total: 15, items: [{ id: 'T02', name: 'Aleta', qty: 1, price: 15 }], createdAt: now }
        ],
        flightTests: [
            { id: `FL-${id}-1`, verified: false, videoUrl: 'https://drive.google.com/file/d/abc123/view', trigH1Mm: 4000, trigH2Mm: 4200, costEurV: 60 },
            { id: `FL-${id}-2`, verified: true, videoUrl: 'https://drive.google.com/file/d/def456/view', trigH1Mm: 5000, trigH2Mm: 5100, costEurV: 60 }
        ],
        marketingCampaigns: [{
            id: `MK-${id}`, status: 'APROBADO', packageName: 'Despegue Híbrido', price: 375,
            executedActions: [{ id: `ACT-${id}`, status: 'VALIDADO_CEO', teacherScore: 8, driveUrl: 'https://docs.google.com/document/d/zzz/edit' }]
        }],
        deliverables: {
            preliminaryReport: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/pre123/edit' }
        },
        launchLicense: { status: 'PENDIENTE_DOCENTE', driveUrl: 'https://docs.google.com/document/d/aesa1/edit' },
        sanctions: [{ id: `SAN-${id}`, article: 'ART_12', amount: -10, revoked: false, withdrawalRequest: { status: 'PENDIENTE' } }],
        inactivityReports: [{ id: `HR-${id}`, status: 'PENDIENTE', driveUrl: 'https://docs.google.com/document/d/hr1/edit' }],
        brandApproval: { status: 'PENDIENTE', pendingSlogan: extra.slogan || 'Volamos alto', updatedAt: now },
        nameChangeRequest: { status: 'PENDIENTE', newName: name + ' 2' }
    };
}

function buildFixture({ nameA = 'AERO NOVA', sloganA = 'Volamos alto', rivalName = 'RIVAL BETA' } = {}) {
    return {
        config: { currentPhase: 'II', featureFlags: { league: 'all', cards: 'all', brent: 'all', medals: 'all' } },
        companies: {
            'CO-A01': richCompany('CO-A01', nameA, 'A', { slogan: sloganA }),
            'CO-B01': { id: 'CO-B01', name: rivalName, classGroup: 'B', balance: 250, deliverables: {} },
            'CO-T00': richCompany('CO-T00', 'ZZTESTONLYZZ', 'TEST')
        },
        b2bContracts: [
            { id: 'B2B-T', status: 'PENDIENTE_ADUANA', buyerCoId: 'CO-T00', sellerCoId: 'CO-T00', price: 10, itemName: 'Ojiva' }
        ]
    };
}

// --- DOM de prueba: getElementById y querySelector devuelven elementos persistentes que se recorren al recoger el HTML ---
function mkEl(tag = 'div') {
    const el = {
        tagName: String(tag).toUpperCase(), id: '', className: '', innerHTML: '', textContent: '', value: '',
        checked: false, disabled: false, style: {}, dataset: {}, children: [], _q: new Map(), scrollTop: 0,
        classList: { add() {}, remove() {}, toggle() { return false; }, contains: () => false },
        appendChild(ch) { this.children.push(ch); return ch; },
        prepend(ch) { this.children.unshift(ch); },
        insertAdjacentHTML(_pos, h) { this.innerHTML += h; },
        removeChild() {}, remove() {}, setAttribute() {}, getAttribute: () => null, removeAttribute() {},
        addEventListener() {}, removeEventListener() {}, focus() {}, click() {}, closest: () => null,
        querySelector(sel) { if (!this._q.has(sel)) this._q.set(sel, mkEl()); return this._q.get(sel); },
        querySelectorAll: () => []
    };
    return el;
}
function collectHtml(el, seen = new Set()) {
    if (!el || seen.has(el)) return '';
    seen.add(el);
    let out = String(el.innerHTML || '');
    for (const ch of el.children || []) out += collectHtml(ch, seen);
    if (el._q) for (const ch of el._q.values()) out += collectHtml(ch, seen);
    return out;
}

function createCtx(user, fixtureOpts) {
    const ctx = createMarsketContext();
    const errors = [];
    ctx.console = { ...console, error: (...a) => errors.push(a.map(String).join(' ')), warn: () => {}, log: () => {} };
    const byId = new Map();
    ctx.document.getElementById = (id) => { if (!byId.has(id)) byId.set(id, mkEl()); return byId.get(id); };
    ctx.document.createElement = (tag) => mkEl(tag);
    ctx._byId = byId;
    const data = buildFixture(fixtureOpts);
    const migrated = ctx.state.migrate(data);
    ctx.state.data = (migrated && typeof migrated === 'object') ? migrated : data;
    ctx.state.user = user;
    return { ctx, errors };
}

function renderStudentView(role, view, fixtureOpts, uiState = {}) {
    const { ctx, errors } = createCtx({ role, coId: 'CO-A01', admin: false }, fixtureOpts);
    Object.assign(ctx.ui, uiState);
    const c = mkEl();
    ctx.ui[view](c);
    // Algunas vistas escriben en elementos externos (#viewport en Órbita., #dossier-content, …): se recogen todos
    const seen = new Set();
    let html = collectHtml(c, seen);
    for (const el of ctx._byId.values()) html += collectHtml(el, seen);
    return { html, errors, ctx };
}

// Combinaciones de vista + estado interno que abren sub-pestañas no alcanzables con el estado por defecto
const STUDENT_VIEW_VARIANTS = STUDENT_VIEWS.map((v) => [v, {}]).concat([
    ['viewDossier', { dossierTab: 'docs' }],
    ['viewDossier', { dossierTab: 'cronograma' }]
]);

function renderAdmin(role, fn, fixtureOpts, classFilter = 'ALL') {
    const { ctx, errors } = createCtx({ role, admin: true, isCoordinator: role.startsWith('COORD') }, fixtureOpts);
    // Mismo efecto que ui.setClassFilter() (sin disparar render): sincroniza todos los filtros docentes
    Object.assign(ctx.ui, {
        currentClassFilter: classFilter, evalClassFilter: classFilter, adminContractsClassFilter: classFilter,
        selectedKeychainClass: classFilter, telemetryClassFilter: classFilter,
        adminGamifClassFilter: classFilter === 'ALL' ? 'PROMO' : classFilter, _snapshotSelectedClass: classFilter
    });
    const html = ctx.ui[fn]();
    return { html: typeof html === 'string' ? html : '', errors, ctx };
}

// Vistas cuyo HTML mínimo esperado es pequeño por diseño (contenedores de subpestañas o paneles condicionales)
const MIN_HTML = 400;

// ------------------------------------------------------------------------------------------
test('T1-01 Smoke: las 19 vistas de alumno (y sub-pestañas del Dossier) renderizan sin excepción y con contenido en los 6 roles', () => {
    const failures = [];
    for (const role of STUDENT_ROLES) {
        for (const [view, uiState] of STUDENT_VIEW_VARIANTS) {
            const label = `${role}.${view}${uiState.dossierTab ? `[${uiState.dossierTab}]` : ''}`;
            try {
                const { html, errors } = renderStudentView(role, view, undefined, uiState);
                if (errors.length) failures.push(`${label}: console.error → ${errors[0].slice(0, 160)}`);
                else if (html.length < MIN_HTML) failures.push(`${label}: HTML casi vacío (${html.length} car.)`);
            } catch (e) {
                failures.push(`${label}: ${e.message}`);
            }
        }
    }
    assert.deepEqual(failures, [], 'Vistas de alumno con errores:\n' + failures.join('\n'));
});

test('T1-01 Smoke: los paneles docentes y viewAdmin renderizan sin excepción en los 7 roles docentes', () => {
    const failures = [];
    for (const role of TEACHER_ROLES) {
        for (const fn of ADMIN_RENDERERS) {
            try {
                const { html, errors } = renderAdmin(role, fn);
                if (errors.length) failures.push(`${role}.${fn}: console.error → ${errors[0].slice(0, 160)}`);
                // Coordinación ve todos los paneles: deben tener contenido real (los demás roles pueden estar frenados por la guarda de rol)
                else if (role === 'COORD_GENERAL' && html.length < MIN_HTML) failures.push(`${role}.${fn}: HTML casi vacío (${html.length} car.)`);
            } catch (e) {
                failures.push(`${role}.${fn}: ${e.message}`);
            }
        }
        const { ctx, errors } = createCtx({ role, admin: true, isCoordinator: role.startsWith('COORD') });
        try {
            const c = mkEl();
            ctx.ui.viewAdmin(c);
            const html = collectHtml(c);
            if (errors.length) failures.push(`${role}.viewAdmin: console.error → ${errors[0].slice(0, 160)}`);
            else if (html.length < MIN_HTML) failures.push(`${role}.viewAdmin: HTML casi vacío (${html.length} car.)`);
        } catch (e) {
            failures.push(`${role}.viewAdmin: ${e.message}`);
        }
    }
    assert.deepEqual(failures, [], 'Paneles docentes con errores:\n' + failures.join('\n'));
});

// ------------------------------------------------------------------------------------------
// Zero-Text. Tipos de <input> que no permiten texto libre o que la política admite (url = enlace Drive).
const SAFE_INPUT_TYPES = new Set(['checkbox', 'radio', 'number', 'file', 'hidden', 'password', 'range', 'date', 'datetime-local', 'time', 'color', 'url']);
// Lista blanca explícita por id de campos de texto en archivos de alumno
const ZERO_TEXT_ALLOWLIST_IDS = {
    'login-company-code': 'Código de acceso de empresa en el login (no es comunicación)',
    'aux-pin-input': 'PIN numérico de 4 dígitos (inputmode numeric, maxlength 4)',
    'catalog-search-input': 'Buscador local del catálogo (filtra, no se guarda ni se envía)',
    'orbita-who-search': 'Buscador local de Quién es quién en Órbita. (filtra en memoria, no se guarda ni se envía)'
};
// Funciones docentes con texto libre permitido: se verifican además dinámicamente (guarda de acceso)
const TEACHER_ONLY_TEXT_FUNCTIONS = {
    'js/ui-orbita.js': ['modalPublishOfficialNews', 'modalEditOfficialNews'],
    'js/ui-core.js': ['modalSuggestion']
};

function enclosingFunction(src, index) {
    const re = /^\s{4}(?:async\s+)?([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{/gm;
    let name = '(top-level)', m;
    while ((m = re.exec(src)) && m.index <= index) name = m[1];
    return name;
}

function findFreeTextFields(src) {
    const found = [];
    for (const m of src.matchAll(/<textarea\b[^>]*>/gi)) found.push({ index: m.index, tag: m[0], kind: 'textarea' });
    for (const m of src.matchAll(/\bcontenteditable\b(?!\s*=\s*["']?false)/gi)) found.push({ index: m.index, tag: m[0], kind: 'contenteditable' });
    for (const m of src.matchAll(/<input\b[^>]*>/gi)) {
        const tag = m[0];
        const typeMatch = tag.match(/\btype\s*=\s*["']?([a-z-]+)/i);
        const type = typeMatch ? typeMatch[1].toLowerCase() : 'text';
        if (/\btype\s*=\s*["']?\$\{/.test(tag)) { found.push({ index: m.index, tag, kind: 'input-dinamico' }); continue; }
        if (SAFE_INPUT_TYPES.has(type)) continue;
        found.push({ index: m.index, tag, kind: `input-${type}` });
    }
    for (const m of src.matchAll(/createElement\(\s*['"](textarea|input)['"]\s*\)/g)) {
        // Permitido solo como ayuda de portapapeles (se crea, se copia y se elimina)
        const around = src.slice(m.index, m.index + 600);
        if (/execCommand\(\s*['"]copy['"]\s*\)/.test(around)) continue;
        found.push({ index: m.index, tag: m[0], kind: 'createElement' });
    }
    return found;
}

test('T1-02 Zero-Text (estático): ningún campo de texto libre fuera de la lista blanca en archivos de alumno, Órbita. y núcleo', () => {
    const files = fs.readdirSync(path.join(ROOT_DIR, 'js')).filter((f) => /^ui-empresa-.*\.js$/.test(f)).map((f) => `js/${f}`)
        .concat(['js/ui-orbita.js', 'js/ui-core.js']);
    const violations = [];
    for (const rel of files) {
        const src = read(rel);
        for (const f of findFreeTextFields(src)) {
            const fn = enclosingFunction(src, f.index);
            if ((TEACHER_ONLY_TEXT_FUNCTIONS[rel] || []).includes(fn)) continue;
            const idMatch = f.tag.match(/\bid\s*=\s*["']([^"'$]+)["']/i);
            if (idMatch && ZERO_TEXT_ALLOWLIST_IDS[idMatch[1]]) continue;
            // Única excepción sin id: nombre de empresa en solo lectura (disabled) en la ficha de empresa
            if (f.kind === 'input-text' && /\bdisabled\b/.test(f.tag) && /escapeAttr\(co\.name\)/.test(f.tag)) continue;
            violations.push(`${rel} › ${fn}: ${f.kind} → ${f.tag.slice(0, 110)}`);
        }
    }
    assert.deepEqual(violations, [], 'Violaciones Zero-Text:\n' + violations.join('\n'));
});

test('T1-02 Zero-Text (dinámico): ninguna vista renderizada de alumno (incluida Órbita.) contiene texto libre', () => {
    const violations = [];
    for (const role of STUDENT_ROLES) {
        for (const [view, uiState] of STUDENT_VIEW_VARIANTS) {
            const { html } = renderStudentView(role, view, undefined, uiState);
            for (const f of findFreeTextFields(html)) {
                const idMatch = f.tag.match(/\bid\s*=\s*["']([^"']+)["']/i);
                if (idMatch && ZERO_TEXT_ALLOWLIST_IDS[idMatch[1]]) continue;
                // Mismo criterio que el estático: solo el nombre de la propia empresa en solo lectura
                if (f.kind === 'input-text' && /\bdisabled\b/.test(f.tag) && f.tag.includes('value="AERO NOVA"')) continue;
                violations.push(`${role}.${view}: ${f.kind} → ${f.tag.slice(0, 110)}`);
            }
        }
    }
    assert.deepEqual(violations, [], 'Texto libre en vistas de alumno:\n' + violations.join('\n'));
});

test('T1-02 Zero-Text (url): cada campo type="url" de alumno se valida como enlace de Google Drive/Docs', () => {
    const VALIDATORS = /validateStudentDriveUrl|isValidDriveUrl|_isValidDriveUrl|GOOGLE_DRIVE_REGEX|sanitizeDriveUrl|normalizeDriveUrl|checkDriveInputLive|testDriveInputUrl|checkLogoDriveInputLive/;
    const allJs = fs.readdirSync(path.join(ROOT_DIR, 'js')).filter((f) => f.endsWith('.js')).map((f) => read(`js/${f}`)).join('\n');
    const studentFiles = fs.readdirSync(path.join(ROOT_DIR, 'js')).filter((f) => /^ui-empresa-.*\.js$/.test(f));
    const unvalidated = [];
    let checked = 0;
    for (const f of studentFiles) {
        const src = read(`js/${f}`);
        for (const m of src.matchAll(/<input\b[^>]*>/gi)) {
            if (!/\btype\s*=\s*["']?url\b/i.test(m[0])) continue;
            const idMatch = m[0].match(/\bid\s*=\s*["']([^"'$]+)["']/i);
            if (!idMatch) { unvalidated.push(`${f}: input url sin id → ${m[0].slice(0, 100)}`); continue; }
            const id = idMatch[1];
            checked++;
            // El campo debe leerse y pasar por un validador Drive: o bien la variable que lo recoge
            // (const X = document.getElementById('id')) aparece como argumento de un validador en las
            // 6.000 car. siguientes, o bien el validador está en el entorno inmediato (±900 car.) de la lectura.
            const idRe = id.replace(/[-]/g, '\\-');
            let ok = false;
            for (const r of allJs.matchAll(new RegExp(`(?:const|let|var)\\s+([A-Za-z_$][\\w$]*)\\s*=\\s*document\\.getElementById\\(\\s*['"]${idRe}['"]\\s*\\)`, 'g'))) {
                const after = allJs.slice(r.index, r.index + 6000);
                if (new RegExp(`(${VALIDATORS.source})\\s*\\([^;]*\\b${r[1]}\\b`).test(after)) { ok = true; break; }
            }
            if (!ok) {
                // Respaldo: solo cuenta una LECTURA real del campo (getElementById / querySelector), nunca el propio atributo id="…"
                const reads = [...allJs.matchAll(new RegExp(`(?:getElementById\\(\\s*|querySelector(?:All)?\\(\\s*)['"\`]#?${idRe}['"\`]`, 'g'))];
                ok = reads.some((r) => VALIDATORS.test(allJs.slice(Math.max(0, r.index - 900), r.index + 900)));
            }
            if (!ok) unvalidated.push(`${f}: #${id} no se valida como enlace Drive`);
        }
    }
    assert.ok(checked >= 20, `se esperaban ≥ 20 campos url de alumno, hallados ${checked}`);
    assert.deepEqual(unvalidated, [], 'Campos url que podrían usarse como texto libre:\n' + unvalidated.join('\n'));
});

test('T1-02 Zero-Text (guardas): los editores con texto libre solo se abren para docentes autorizados', () => {
    const cases = [
        ['modalSuggestion', [], { student: 'selector', teacher: true }],
        ['modalPublishOfficialNews', [], { student: 'blocked', teacher: true }],
        ['modalEditOfficialNews', ['NEWS-1'], { student: 'blocked', teacher: true }]
    ];
    for (const [fn, args, expect] of cases) {
        for (const role of STUDENT_ROLES) {
            const { ctx } = createCtx({ role, coId: 'CO-A01', admin: false });
            ctx.state.data.news = [{ id: 'NEWS-1', title: 'Hola', section: 'industria', status: 'PUBLISHED' }];
            let modalHtml = '';
            ctx.ui.showModal = (...a) => { modalHtml += a.filter((x) => typeof x === 'string').join(' '); };
            ctx.ui.notify = () => {};
            ctx.ui[fn](...args);
            assert.equal(findFreeTextFields(modalHtml).length, 0, `${fn} abre texto libre para ${role}`);
            if (expect.student === 'selector') assert.equal(modalHtml.includes('id="sugg-topic"'), true, `${fn}: ${role} debe ver el selector tipificado`);
        }
        // Control positivo: Coordinación sí obtiene los campos de redacción
        const { ctx } = createCtx({ role: 'COORD_GENERAL', admin: true, isCoordinator: true });
        ctx.state.data.news = [{ id: 'NEWS-1', title: 'Hola', section: 'industria', status: 'PUBLISHED' }];
        let modalHtml = '';
        ctx.ui.showModal = (...a) => { modalHtml += a.filter((x) => typeof x === 'string').join(' '); };
        ctx.ui.notify = () => {};
        ctx.ui[fn](...args);
        assert.equal(findFreeTextFields(modalHtml).length > 0, expect.teacher, `${fn}: Coordinación debe ver campos de redacción`);
    }
});

// ------------------------------------------------------------------------------------------
function decodeEntities(s) {
    return s.replace(/&#39;|&#x27;/gi, "'").replace(/&quot;|&#34;/gi, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}
function xssLeaks(html) {
    const leaks = [];
    if (html.includes(XSS_TAG)) leaks.push('etiqueta <img> sin escapar');
    if (html.includes('<svg onload=alert(2)>')) leaks.push('salida de atributo con <svg>');
    // Manejadores on*="…": tras decodificar entidades, la carga no debe poder cerrar la cadena JS
    for (const m of html.matchAll(/\son[a-z]+\s*=\s*"([^"]*)"/gi)) {
        const decoded = decodeEntities(m[1]);
        if (decoded.includes("');alert(3)") || decoded.includes('alert(1)') || decoded.includes('alert(2)')) {
            leaks.push(`carga dentro de manejador JS → ${m[0].slice(0, 140)}`);
        }
    }
    return leaks;
}

test('T1-03 XSS: un nombre/eslogan hostil nunca se pinta como HTML ni rompe atributos o manejadores JS', () => {
    const hostile = { nameA: 'N' + XSS_FULL, sloganA: 'S' + XSS_FULL, rivalName: 'R' + XSS_FULL };
    const leaks = [];
    for (const view of STUDENT_VIEWS) {
        for (const role of ['CEO', 'MARKETING', 'FINANZAS']) {
            const { html } = renderStudentView(role, view, hostile);
            for (const l of xssLeaks(html)) leaks.push(`${role}.${view}: ${l}`);
        }
    }
    for (const tab of ['docs', 'cronograma']) {
        const { html } = renderStudentView('CEO', 'viewDossier', hostile, { dossierTab: tab });
        for (const l of xssLeaks(html)) leaks.push(`CEO.viewDossier[${tab}]: ${l}`);
    }
    for (const fn of ADMIN_RENDERERS) {
        const { html } = renderAdmin('COORD_GENERAL', fn, hostile);
        for (const l of xssLeaks(html)) leaks.push(`COORD.${fn}: ${l}`);
    }
    const { ctx } = createCtx({ role: 'CEO', coId: 'CO-A01', admin: false }, hostile);
    const co = ctx.state.data.companies['CO-A01'];
    for (const [isBack, canSeeBack] of [[false, true], [false, false], [true, true]]) {
        for (const l of xssLeaks(ctx.ui._buildCompanyCardFaceHtml(co, isBack, '', canSeeBack) || '')) leaks.push(`Carta(${isBack},${canSeeBack}): ${l}`);
    }
    for (const l of xssLeaks(ctx.ui.renderWhoIsWhoDirectoryView('es') || '')) leaks.push(`Quién es quién: ${l}`);

    assert.deepEqual(leaks, [], 'Inyección posible en:\n' + leaks.join('\n'));
    // Control positivo: el nombre hostil sí aparece, pero escapado
    const { html: dash } = renderStudentView('CEO', 'viewDashboard', hostile);
    assert.equal(dash.includes('N&lt;img'), true, 'el nombre debe mostrarse escapado');
});

test('T1-03 XSS: escapeHTML y escapeAttr neutralizan < > " \' y &', () => {
    const { ctx } = createCtx({ role: 'CEO', coId: 'CO-A01', admin: false });
    const payload = `"'><script>alert(1)</script>&`;
    for (const fn of ['escapeHTML', 'escapeAttr']) {
        const out = ctx.ui[fn](payload);
        assert.equal(/[<>"']/.test(out), false, `${fn} deja caracteres peligrosos: ${out}`);
        assert.equal(out.includes('&amp;'), true, `${fn} debe escapar &`);
        assert.equal(/&#39;|&#x27;|&apos;/.test(out), true, `${fn} debe escapar la comilla simple`);
    }
    assert.equal(ctx.ui.escapeHTML(null), '');
    assert.equal(ctx.ui.escapeHTML(undefined), '');
});

// ------------------------------------------------------------------------------------------
function parsePhpWeightsBlock(src, anchorRegex) {
    const start = src.search(anchorRegex);
    assert.notEqual(start, -1, `No se encontró el bloque PHP ${anchorRegex}`);
    const block = src.slice(start, start + 1500);
    const out = {};
    for (const subj of ['FYQ', 'ECO', 'LYE', 'LEN', 'MAT', 'ING']) {
        const m = block.match(new RegExp(`'${subj}'\\s*=>\\s*\\[([^\\]]+)\\]`));
        assert.ok(m, `Falta ${subj} en el bloque PHP ${anchorRegex}`);
        out[subj] = {};
        for (const pair of m[1].matchAll(/'([a-z0-9_]+)'\s*=>\s*([0-9.]+)/g)) out[subj][pair[1]] = Number(pair[2]);
    }
    return out;
}

test('T1-04 Ponderaciones: cada materia suma 100 %, las 6 materias suman 100 % y la Liga suma 100 puntos', () => {
    const { ctx } = createCtx({ role: 'CEO', coId: 'CO-A01', admin: false });
    const { RUBRIC_CONFIG, GLOBAL_WEIGHTS, DEFAULT_LEAGUE_WEIGHTS } = ctx;
    const close = (a, b) => Math.abs(a - b) < 1e-9;

    // Array.from: los arrays del sandbox vm tienen otro prototipo (otro «realm»)
    assert.deepEqual(Array.from(Object.keys(GLOBAL_WEIGHTS)).sort(), ['ECO', 'FYQ', 'ING', 'LEN', 'LYE', 'MAT']);
    assert.equal(Object.keys(GLOBAL_WEIGHTS).includes('BIO'), false, 'BIO no es materia evaluadora');
    assert.ok(close(Object.values(GLOBAL_WEIGHTS).reduce((s, w) => s + w, 0), 1), 'GLOBAL_WEIGHTS debe sumar 1');

    for (const [subj, def] of Object.entries(RUBRIC_CONFIG)) {
        const sum = def.criteria.reduce((s, c) => s + Number(c.weight), 0);
        assert.ok(close(sum, 1), `${subj} suma ${sum} en lugar de 1`);
    }
    const len = RUBRIC_CONFIG.LEN.criteria;
    assert.deepEqual(Array.from(len.filter((c) => c.weight === 0.025), (c) => c.name), ['Nota de prensa', 'Anuncio publicitario', 'Reportaje', 'Noticia']);
    assert.deepEqual(Array.from(RUBRIC_CONFIG.ECO.criteria, (c) => c.name), ['Presupuesto inicial', 'Presupuesto post-prototipo', 'Ingresos-gastos reales', 'Estudio de Variaciones Previsión vs Realidad']);

    const lw = DEFAULT_LEAGUE_WEIGHTS;
    assert.equal(lw.tech + lw.econ + lw.academic + lw.brand + lw.culture, 100, 'Los 5 bloques del IGE deben sumar 100');
});

test('T1-04 Ponderaciones: las 3 copias (config.js, gamification.php y index.php) coinciden criterio a criterio', () => {
    const { ctx } = createCtx({ role: 'CEO', coId: 'CO-A01', admin: false });
    const jsMap = {};
    for (const [subj, def] of Object.entries(ctx.RUBRIC_CONFIG)) {
        jsMap[subj] = Object.fromEntries(def.criteria.map((c) => [c.id, Number(c.weight)]));
    }
    const gamif = read('api/gamification.php');
    const index = read('api/index.php');
    assert.deepEqual(parsePhpWeightsBlock(gamif, /'criteria'\s*=>\s*\[/), jsMap, 'gamification.php difiere de RUBRIC_CONFIG');
    assert.deepEqual(parsePhpWeightsBlock(index, /function\s+recalculateSubjectFinalGradeServer/), jsMap, 'recalculateSubjectFinalGradeServer difiere de RUBRIC_CONFIG');

    const gw = gamif.match(/'globalWeights'\s*=>\s*\[([^\]]+)\]/);
    assert.ok(gw, 'Falta globalWeights en gamification.php');
    const phpGlobal = Object.fromEntries([...gw[1].matchAll(/'([A-Z]+)'\s*=>\s*([0-9.]+)/g)].map((m) => [m[1], Number(m[2])]));
    assert.deepEqual(phpGlobal, { ...ctx.GLOBAL_WEIGHTS });
});

// ------------------------------------------------------------------------------------------
test('T1-05 Contadores docentes: getTeacherDashboardStats sin doble conteo, excluye TEST en ALL y descarta huérfanos', () => {
    const { ctx } = createCtx({ role: 'COORD_GENERAL', admin: true, isCoordinator: true });
    ctx.state.data = {
        config: { currentPhase: 'II' },
        companies: {
            A1: { id: 'A1', classGroup: 'A', balance: 500, launchLicense: { status: 'PENDIENTE_DOCENTE' },
                flightTests: [
                    { id: 'f1', verified: false, videoUrl: 'https://drive.google.com/file/d/vid1/view' },
                    { id: 'f2', verified: false, trigH1Mm: 3000, trigH2Mm: 3100 },
                    { id: 'f3', verified: false },
                    { id: 'f4', verified: true, videoUrl: 'https://drive.google.com/file/d/vid4/view' }
                ] },
            B1: { id: 'B1', classGroup: 'B', balance: 120, brandApproval: { status: 'PENDIENTE' } },
            T1: { id: 'T1', classGroup: 'TEST', isTestCompany: true, balance: 50, launchLicense: { status: 'PENDIENTE_DOCENTE' } }
        },
        b2bContracts: [
            { id: 'b1', status: 'PENDIENTE_ADUANA', buyerCoId: 'A1', sellerCoId: 'A1' },
            { id: 'b2', status: 'PENDIENTE_ADUANA', buyerCoId: 'A1', sellerCoId: 'B1' },
            { id: 'b3', status: 'PENDIENTE_ADUANA', buyerCoId: 'GHOST-1', sellerCoId: 'GHOST-2' },
            { id: 'b4', status: 'APROBADO', buyerCoId: 'A1', sellerCoId: 'B1' },
            { id: 'b5', status: 'PENDIENTE_ADUANA', buyerCoId: 'T1', sellerCoId: 'T1' }
        ],
        securityIncidents: [{ coId: 'GHOST-9', resolved: false }, { coId: 'T1', resolved: false }, { coId: 'A1', resolved: true }],
        pendingCustom: [{ coId: 'GHOST-9' }]
    };
    const s = ctx.ui.getTeacherDashboardStats();

    assert.equal(s.ALL.companyCount, 2, 'ALL excluye TEST');
    assert.equal(s.TEST.companyCount, 1);
    assert.equal(s.ALL.pendingAesa, 1, 'la AESA de TEST no cuenta en ALL');
    assert.equal(s.TEST.pendingAesa, 1);
    assert.equal(s.A.pendingFlights, 2, 'solo vuelos no verificados con vídeo o trigonometría');
    assert.equal(s.ALL.pendingBrands, 1);
    assert.equal(s.B.pendingBrands, 1);
    assert.equal(s.ALL.pendingB2B, 2, 'huérfano, aprobado y TEST↔TEST no cuentan en ALL');
    assert.equal(s.A.pendingB2B, 2, 'compra interna A→A cuenta 1 vez en A, no 2');
    assert.equal(s.B.pendingB2B, 1);
    assert.equal(s.TEST.pendingB2B, 1, 'TEST↔TEST cuenta 1 vez en TEST');
    assert.equal(s.ALL.pendingIncidents, 0, 'incidencias huérfanas, resueltas o de TEST no cuentan en ALL');
    assert.equal(s.TEST.pendingIncidents, 1);
    assert.equal(s.ALL.pendingCustom, 0, 'solicitudes de empresas huérfanas no cuentan');
    assert.equal(s.ALL.criticalBalanceCount, 1, 'solo B1 (< 300 €v); TEST excluida');
    // Totales esperados calculados a mano (no con la misma suma del código)
    assert.equal(s.ALL.totalPending, 6, 'ALL: AESA 1 + vuelos 2 + marca 1 + B2B 2');
    assert.equal(s.A.totalPending, 5, 'A: AESA 1 + vuelos 2 + B2B 2');
    assert.equal(s.B.totalPending, 2, 'B: marca 1 + B2B 1');
    assert.equal(s.TEST.totalPending, 3, 'TEST: AESA 1 + B2B 1 + incidencia 1');
});

// ------------------------------------------------------------------------------------------
test('T1-06 Filtro de clase: matchesClassFilter excluye TEST en ALL y los paneles docentes no muestran empresas TEST en ALL', () => {
    const { ctx } = createCtx({ role: 'COORD_GENERAL', admin: true, isCoordinator: true });
    const { ui } = ctx;
    const a = { classGroup: 'A' }, t = { classGroup: 'TEST' }, tFlag = { classGroup: 'B', isTestCompany: true }, none = {};
    assert.equal(ui.matchesClassFilter(a, 'ALL'), true);
    assert.equal(ui.matchesClassFilter(t, 'ALL'), false);
    assert.equal(ui.matchesClassFilter(tFlag, 'ALL'), false, 'isTestCompany manda aunque la clase sea B');
    assert.equal(ui.matchesClassFilter(t, 'TEST'), true);
    assert.equal(ui.matchesClassFilter(a, 'B'), false);
    assert.equal(ui.matchesClassFilter(none, 'A'), true, 'sin clase se trata como A');
    assert.equal(ui.matchesClassFilter(null, 'ALL'), false);

    // CO-T00 (TEST) tiene los mismos trámites pendientes que CO-A01, así que solo el filtro puede ocultarla.
    const panels = ['renderAdminDash', 'renderAdminEval', 'renderAdminContracts', 'renderAdminFinance', 'renderAdminStartups',
        'renderAdminGamifLeagueSubTab', 'renderAdminGamifMedalsSubTab', 'renderAdminTelemetry', 'renderAdminSanctions', 'renderAdminContest',
        'renderAdminLaunchLicensePanel'];
    // Excepción documentada: el Concurso Final (Fase V) solo admite finalistas de las clases A–F.
    const TEST_NEVER_LISTED = new Set(['renderAdminContest']);
    const leaks = [], blind = [];
    for (const fn of panels) {
        const all = renderAdmin('COORD_GENERAL', fn, undefined, 'ALL').html;
        const onlyTest = renderAdmin('COORD_GENERAL', fn, undefined, 'TEST').html;
        const onlyA = renderAdmin('COORD_GENERAL', fn, undefined, 'A').html;
        if (all.includes('ZZTESTONLYZZ')) leaks.push(`${fn}: muestra TEST en ALL`);
        if (onlyA.includes('ZZTESTONLYZZ')) leaks.push(`${fn}: muestra TEST con filtro A`);
        // Controles positivos: la empresa de clase A se ve en ALL y la TEST se ve con su filtro
        if (!all.includes('AERO NOVA')) blind.push(`${fn}: no muestra la empresa A en ALL`);
        if (!TEST_NEVER_LISTED.has(fn) && !onlyTest.includes('ZZTESTONLYZZ')) blind.push(`${fn}: no muestra la empresa TEST con filtro TEST`);
    }
    assert.deepEqual(leaks, [], 'Empresas TEST fuera de su filtro:\n' + leaks.join('\n'));
    assert.deepEqual(blind, [], 'Paneles que no muestran ninguna empresa (el test no los cubriría):\n' + blind.join('\n'));
});

// ------------------------------------------------------------------------------------------
const isSuccessNote = (n) => n.type === 'success' || /^\s*(✅|✓|✔)/.test(n.msg);

async function runWithFailingServer(mode, actionFn) {
    const { ctx } = createCtx({ role: 'FINANZAS', coId: 'CO-A01', admin: false, authToken: 'tkn' });
    const notes = [];
    const push = (msg, type) => { notes.push({ msg: String(msg), type: String(type || 'info') }); };
    ctx.ui.notify = push;
    ctx.ui.toast = push;
    ctx.ui.showToast = push;
    ctx.ui.confirmAction = (_t, _m, onOk) => onOk();
    ctx.ui.acquireActionLock = () => true;
    ctx.ui.render = () => {};
    ctx.state.isCloudOnline = false;
    let fetchCalls = 0;
    ctx.fetch = mode === 'network'
        ? async () => { fetchCalls++; throw new Error('Failed to fetch'); }
        : async () => { fetchCalls++; return { ok: false, status: 500, statusText: 'Internal Server Error', headers: { get: () => null }, json: async () => ({ error: 'DB_LOCKED' }), text: async () => '' }; };
    const before = JSON.stringify(ctx.state.data.companies['CO-A01'].orders);
    const ret = await actionFn(ctx);
    return { ctx, notes, ret, before, fetchCalls: () => fetchCalls };
}

test('T1-07 Falso éxito: si el servidor falla, executeAction devuelve error y no marca la nube como online', async () => {
    for (const mode of ['network', 'http500']) {
        const { ret, ctx, fetchCalls } = await runWithFailingServer(mode, (c) => c.state.executeAction('APPROVE_B2C_ORDER', { orderId: 'O1' }));
        assert.equal(fetchCalls(), 1, `${mode}: debe intentar contactar con el servidor`);
        assert.equal(ret.success, false, `${mode}: success debe ser false`);
        assert.equal(ret.ok, false);
        assert.ok(ret.error, `${mode}: debe traer mensaje de error`);
        assert.equal(ctx.state.isCloudOnline, false, `${mode}: no debe marcar la nube como online`);
        assert.equal(ctx.state.isSyncing, false, `${mode}: el indicador de sincronización no debe quedar colgado`);
    }
});

test('T1-07 Falso éxito: aprobar pedido B2C o pack MKT con el servidor caído nunca muestra aviso verde ni cambia el estado', async () => {
    for (const mode of ['network', 'http500']) {
        const r1 = await runWithFailingServer(mode, (c) => c.ui.approveOrder('O1', true));
        assert.equal(r1.fetchCalls(), 1, `${mode}/approveOrder: debe llegar al servidor (no cortarse antes)`);
        assert.equal(r1.notes.some(isSuccessNote), false, `${mode}/approveOrder: aviso de éxito falso`);
        assert.equal(r1.notes.some((n) => n.type === 'error'), true, `${mode}/approveOrder: debe avisar del error`);
        assert.equal(JSON.stringify(r1.ctx.state.data.companies['CO-A01'].orders), r1.before, `${mode}/approveOrder: el pedido no debe cambiar en local`);

        const r2 = await runWithFailingServer(mode, (c) => {
            c.state.data.companies['CO-A01'].marketingCampaigns.push({ id: 'MK-P', status: 'PENDIENTE_FINANZAS', packageName: 'Despegue Híbrido', price: 50 });
            return c.ui.approveMktCamp('MK-P', true);
        });
        assert.equal(r2.fetchCalls(), 1, `${mode}/approveMktCamp: debe llegar al servidor (no cortarse antes)`);
        assert.equal(r2.notes.some(isSuccessNote), false, `${mode}/approveMktCamp: aviso de éxito falso`);
        assert.equal(r2.notes.some((n) => n.type === 'error'), true, `${mode}/approveMktCamp: debe avisar del error`);
        const camp = r2.ctx.state.data.companies['CO-A01'].marketingCampaigns.find((c) => c.id === 'MK-P');
        assert.equal(camp.status, 'PENDIENTE_FINANZAS', `${mode}/approveMktCamp: la campaña no debe avanzar`);
    }
});

// ------------------------------------------------------------------------------------------
function phpBrandCoefficients() {
    const php = read('api/gamification.php');
    const brandLine = php.match(/\$brandRatio\s*=\s*([^;]+);/);
    assert.ok(brandLine, 'Falta $brandRatio en gamification.php');
    return { php, coefs: [...brandLine[1].matchAll(/\(\s*([0-9.]+)\s*\/\s*15\.0\s*\)/g)].map((m) => Number(m[1])) };
}

test('T1-08 Bloque Marca del IGE: 7 + 3,5 + 2,5 + 2 = 15 con los mismos divisores en PHP y JS', () => {
    const { php, coefs } = phpBrandCoefficients();
    assert.deepEqual(coefs, [7, 3.5, 2.5, 2], 'Coeficientes PHP del bloque Marca');
    assert.equal(coefs.reduce((s, c) => s + c, 0), 15);
    assert.match(php, /\$orbitaPubRatio\s*=\s*min\(1\.0,\s*\$prPubCount\s*\/\s*2\.0\)/, 'PHP: 2 notas de prensa = 100 %');
    assert.match(php, /\$orbitaReadsRatio\s*=\s*min\(1\.0,\s*\$readsCnt\s*\/\s*10\.0\)/, 'PHP: 10 lecturas = 100 %');
    assert.match(php, /\$mktBrandReady\s*=\s*\(!empty\(trim\(\(string\)\(\$co\['slogan'\][^;]+0\.5[^;]+\$co\['logo'\][^;]+0\.5/, 'PHP: identidad = 0,5 eslogan + 0,5 logo');

    const js = read('js/ui-empresa-gov-brand.js');
    assert.match(js, /actPts = Math\.round\(7\.0 \*/, 'JS: acciones sobre 7');
    assert.match(js, /pressPts = Math\.round\(3\.5 \* Math\.min\(1, prCnt \/ 2\)/, 'JS: prensa sobre 3,5 con tope en 2');
    assert.match(js, /readsPts = Math\.round\(2\.5 \* Math\.min\(1, rdCnt \/ 10\)/, 'JS: lecturas sobre 2,5 con tope en 10');
    assert.match(js, /idPts = \(\(String\(co\.slogan \|\| ''\)\.trim\(\) \? 1 : 0\) \+ \(String\(co\.logo \|\| ''\)\.trim\(\) \? 1 : 0\)\)/, 'JS: identidad 1 + 1 (.trim)');
});

test('T1-08 Bloque Marca del IGE: el panel de Marketing pinta los puntos del servidor y el cálculo local coincide con la fórmula PHP', () => {
    // a) Con resumen del servidor: se muestran tal cual
    {
        const { ctx } = createCtx({ role: 'MARKETING', coId: 'CO-A01', admin: false });
        ctx.state.data.companies['CO-A01'].cardMetrics = { brandSummary: { actionsPts: 5.6, pressPts: 3.5, readsPts: 1.0, identityPts: 2.0, totalPts: 12.1 } };
        const c = mkEl();
        ctx.ui.viewBrand(c);
        const html = collectHtml(c);
        assert.equal(html.includes('Bloque Marca del IGE: 12.1 / 15 pts'), true);
        assert.equal(html.includes('5.6 / 7'), true);
    }
    // b) Sin resumen del servidor: acciones 8/10 · prensa 2 publicadas · lecturas 4/10 · eslogan + logo
    {
        const { ctx } = createCtx({ role: 'MARKETING', coId: 'CO-A01', admin: false });
        const co = ctx.state.data.companies['CO-A01'];
        co.cardMetrics = { orbitaReads: 4 };
        co.logo = 'https://marsket.example/api/media/logo.png';
        co.slogan = 'Volamos alto';
        co.pressReleases = { I: { status: 'PUBLISHED' }, II: { status: 'PUBLISHED' }, III: { status: 'PENDING_REVIEW' } };
        co.marketingCampaigns = [{ id: 'MK-1', executedActions: [{ id: 'a', teacherScore: 8 }, { id: 'b', teacherScore: 'x' }] }];
        const c = mkEl();
        ctx.ui.viewBrand(c);
        const html = collectHtml(c);
        // Total con los coeficientes leídos del propio PHP: 15 × Σ (coef/15 × ratio)
        const { coefs } = phpBrandCoefficients();
        const ratios = [0.8, Math.min(1, 2 / 2), Math.min(1, 4 / 10), 0.5 + 0.5];
        const phpTotal = Math.round(15 * coefs.reduce((s, cf, i) => s + (cf / 15) * ratios[i], 0) * 10) / 10;
        assert.equal(phpTotal, 12.1);
        assert.equal(html.includes(`Bloque Marca del IGE: ${phpTotal.toFixed(1)} / 15 pts`), true, 'el total local debe coincidir con la fórmula PHP');
    }
});
