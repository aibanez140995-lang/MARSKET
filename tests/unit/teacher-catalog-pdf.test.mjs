import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = process.cwd();
const mgmtSrc = fs.readFileSync(path.join(root, 'js/ui-docente-management.js'), 'utf8');
const coreSrc = fs.readFileSync(path.join(root, 'js/ui-docente-core.js'), 'utf8');
const evalSrc = fs.readFileSync(path.join(root, 'js/ui-docente-eval.js'), 'utf8');

function extractMethodSource(src, methodName) {
    const marker = `    ${methodName}(`;
    const start = src.indexOf(marker);
    assert.ok(start !== -1, `No se encontró el método ${methodName}`);
    let braceIdx = src.indexOf('{', start);
    assert.ok(braceIdx !== -1, `No se encontró apertura de llave en ${methodName}`);
    let depth = 0;
    let inSingle = false;
    let inDouble = false;
    let inTemplate = false;
    let escaped = false;
    for (let i = braceIdx; i < src.length; i++) {
        const ch = src[i];
        if (escaped) {
            escaped = false;
            continue;
        }
        if (ch === '\\') {
            escaped = true;
            continue;
        }
        if (!inDouble && !inTemplate && ch === "'") {
            inSingle = !inSingle;
            continue;
        }
        if (!inSingle && !inTemplate && ch === '"') {
            inDouble = !inDouble;
            continue;
        }
        if (!inSingle && !inDouble && ch === '`') {
            inTemplate = !inTemplate;
            continue;
        }
        if (inSingle || inDouble || inTemplate) continue;
        if (ch === '{') depth++;
        if (ch === '}') {
            depth--;
            if (depth === 0) return src.slice(start, i + 1);
        }
    }
    throw new Error(`No se cerró la llave de ${methodName}`);
}

function createHarness(user, overrides = {}) {
    const notifications = [];
    const openedDocs = [];
    const modals = [];
    const mockWindow = {
        open() {
            const doc = {
                html: '',
                open() {},
                write(chunk) { this.html += chunk; },
                close() {}
            };
            openedDocs.push(doc);
            return { document: doc };
        }
    };

    const state = {
        user,
        data: {
            deletedCatalogIds: overrides.deletedCatalogIds || ['CAT-DEL'],
            config: {
                featureFlags: { brent: 'on' },
                brent: { enabled: true, baseUsd: 80, currentUsd: 92, mode: 'capped15' }
            },
            catalog: overrides.catalog || [
                { id: 'CAT-01', name: 'Botella PET 1,5 L', category: 'Fuselaje', unit: 'Unidad', origin: 'España', price: 12.5 },
                { id: 'CAT-DEL', name: 'Pieza Borrada', category: 'Fuselaje', unit: 'Unidad', origin: 'España', price: 99 },
                { id: 'CUST-01', name: 'Aleta I+D especial', category: 'Aerodinámica', unit: 'Unidad', origin: 'Externo', price: 40 }
            ]
        },
        getDeletedCatalogItems() {
            return this.data.deletedCatalogIds;
        }
    };

    const sandbox = {
        state,
        window: mockWindow,
        Date,
        Set,
        Array,
        Object,
        String,
        Number,
        Math,
        console,
        DEFAULT_STATE: { catalog: [] },
        ui: null
    };

    const exportPdfMethod = extractMethodSource(mgmtSrc, 'exportOfficialCatalogPDF');
    const openWinMethod = extractMethodSource(mgmtSrc, 'openPrintCatalogWindow');

    vm.runInNewContext(`
        ui = {
            _lastCatalogDocHtml: '',
            notify(msg, type) { __notifications.push({ msg, type }); },
            showModal(title, body, actions) { __modals.push({ title, body, actions }); },
            escapeHTML(v) { return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); },
            isCustomOrIdCatalogItem(item) {
                if (!item) return false;
                return String(item.id || '').startsWith('CUST-') || String(item.origin || '').toLowerCase() === 'externo' || Boolean(item.isCustom);
            },
            checkCoordinatorAccess() {
                const r = String(state.user?.role || '').toUpperCase();
                return Boolean(state.user?.admin && (state.user?.isCoordinator || r.startsWith('COORD')));
            },
            ${openWinMethod},
            ${exportPdfMethod}
        };
    `, Object.assign(sandbox, { __notifications: notifications, __modals: modals }));

    return { ui: sandbox.ui, notifications, openedDocs, modals };
}

test('exportOfficialCatalogPDF y openPrintCatalogWindow bloquean a alumnos/VIP y permiten al claustro docente', () => {
    for (const denied of [null, { role: 'CEO', admin: false }, { role: 'VIP', admin: false }]) {
        const h = createHarness(denied);
        h.ui._lastCatalogDocHtml = '<html><body>secreto</body></html>';
        h.ui.exportOfficialCatalogPDF();
        assert.equal(h.openedDocs.length, 0, `No debe abrir PDF para ${JSON.stringify(denied)}`);
        assert.ok(h.notifications.some(n => n.type === 'error'), `Debe notificar error para ${JSON.stringify(denied)}`);
        h.ui.openPrintCatalogWindow();
        assert.equal(h.openedDocs.length, 0, `No debe reabrir ventana PDF para ${JSON.stringify(denied)}`);
    }

    for (const allowed of [
        { role: 'FYQ', admin: true, isCoordinator: false },
        { role: 'ECO', admin: true, isCoordinator: false },
        { role: 'BIO', admin: true, isCoordinator: false },
        { role: 'COORD_1', admin: true, isCoordinator: true }
    ]) {
        const h = createHarness(allowed);
        h.ui.exportOfficialCatalogPDF();
        assert.equal(h.openedDocs.length, 1, `Debe abrir PDF para ${allowed.role}`);
        h.ui.openPrintCatalogWindow();
        assert.equal(h.openedDocs.length, 2, `Debe permitir reabrir ventana PDF para ${allowed.role}`);
    }
});

test('exportOfficialCatalogPDF aplica Opción B: precios base fijos aunque Brent esté activo, nota informativa y sin I+D/borrados', () => {
    const h = createHarness({ role: 'FYQ', admin: true, isCoordinator: false });
    h.ui.exportOfficialCatalogPDF();
    assert.equal(h.openedDocs.length, 1);
    const html = h.openedDocs[0].html;

    assert.match(html, /Precio Base Oficial/);
    assert.match(html, /12\.50 €v/, 'Debe mostrar siempre el precio base inicial sin multiplicador Brent');
    assert.doesNotMatch(html, /14\.38 €v/, 'No debe aplicar el +15% de Brent en el PDF');
    assert.match(html, /precios iniciales oficiales de referencia/i);
    assert.match(html, /Índice Brent/);
    assert.match(html, /Compras Oficiales \(B2C\)/);
    assert.doesNotMatch(html, /CUST-01/);
    assert.doesNotMatch(html, /Aleta I\+D especial/);
    assert.doesNotMatch(html, /CAT-DEL/);
    assert.doesNotMatch(html, /Pieza Borrada/);
});

test('exportOfficialCatalogCSV mantiene acceso exclusivo de Coordinación', () => {
    const csvMethod = extractMethodSource(mgmtSrc, 'exportOfficialCatalogCSV');
    assert.match(csvMethod, /if \(!this\.checkCoordinatorAccess\(\)\) return;/);
});

test('Menú docente y Visor Split-Screen exponen el Catálogo PDF según la política aprobada', () => {
    const moreMenuStart = coreSrc.indexOf('aria-label="Opciones secundarias docentes"');
    assert.ok(moreMenuStart !== -1, 'No se encontró el menú secundario docente');
    const moreMenuSlice = coreSrc.slice(moreMenuStart, moreMenuStart + 2500);
    assert.match(moreMenuSlice, /ui\.exportOfficialCatalogPDF\(\)/);
    assert.match(moreMenuSlice, /Catálogo Oficial \(PDF A4\)/);
    const catalogBtnPos = moreMenuSlice.indexOf('Catálogo Oficial (PDF A4)');
    const evaluatorGuardPos = moreMenuSlice.indexOf('${isEvaluatorSubject ?');
    assert.ok(catalogBtnPos !== -1 && evaluatorGuardPos !== -1 && catalogBtnPos < evaluatorGuardPos, 'El botón debe estar visible para todo el claustro, fuera de isEvaluatorSubject');

    assert.match(evalSrc, /const canShowCatalogPdfHere = \(st\.subject === 'FYQ' \|\| st\.subject === 'ECO'\);/);
    assert.match(evalSrc, /\$\{canShowCatalogPdfHere \? `<button[^>]+onclick="ui\.exportOfficialCatalogPDF\(\)"[^>]*>📦 Catálogo PDF<\/button>` : ''\}/);
});
