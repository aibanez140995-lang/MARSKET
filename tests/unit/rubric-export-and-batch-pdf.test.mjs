// tests/unit/rubric-export-and-batch-pdf.test.mjs
// Pruebas del Sub-bloque B (v2.1.91): exportación de rúbricas (Opción A),
// lote de entregables en Coordinación (Opción A) y nuevos iconos SVG.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

test('v2.1.91 Sub-bloque B: iconos printer, trash, image y eye existen en MARSKET_ICONS', () => {
    const ctx = createMarsketContext();
    for (const key of ['printer', 'trash', 'image', 'eye']) {
        assert.ok(Object.prototype.hasOwnProperty.call(ctx.MARSKET_ICONS, key), `Falta icono ${key}`);
        const svg = ctx.marsIcon(key, 'w-4 h-4');
        assert.ok(svg.startsWith('<svg ') && svg.endsWith('</svg>'), `Icono ${key} debe devolver SVG válido`);
    }
});

test('v2.1.91 Sub-bloque B: _sanitizeSpreadsheetCell neutraliza fórmulas peligrosas', () => {
    const ctx = createMarsketContext();
    assert.equal(ctx.ui._sanitizeSpreadsheetCell('=SUM(A1:A5)'), "'=SUM(A1:A5)");
    assert.equal(ctx.ui._sanitizeSpreadsheetCell('+cmd|"/C calc"!A0'), "'+cmd|\"/C calc\"!A0");
    assert.equal(ctx.ui._sanitizeSpreadsheetCell('-10+2'), "'-10+2");
    assert.equal(ctx.ui._sanitizeSpreadsheetCell('@IMPORTXML()'), "'@IMPORTXML()");
    assert.equal(ctx.ui._sanitizeSpreadsheetCell('Línea 1\nLínea\t2'), 'Línea 1 Línea 2');
    assert.equal(ctx.ui._sanitizeSpreadsheetCell('Texto limpio'), 'Texto limpio');
});

test('v2.1.91 Sub-bloque B: exportación de rúbricas (criterio y asignatura) y RBAC docente', async () => {
    const ctx = createMarsketContext();
    ctx.state.data = { config: {}, companies: {} };
    ctx.ui.notify = () => {};

    // Bloqueo para alumno no-admin
    ctx.state.user = { admin: false, role: 'CEO', coId: 'c1' };
    assert.equal(ctx.ui.exportRubricDefinitionCSV('FYQ'), false, 'Alumno no debe poder exportar CSV de rúbricas');
    assert.equal(await ctx.ui.copyRubricDefinitionToSheets('FYQ'), false, 'Alumno no debe poder copiar rúbricas');

    // Bloqueo para BIO fuera de BIO
    ctx.state.user = { admin: true, role: 'BIO' };
    assert.equal(ctx.ui._canExportRubricDefinition('FYQ'), false, 'BIO no debe exportar rúbrica de FYQ');

    // Acceso válido para docente FYQ y COORD
    ctx.state.user = { admin: true, role: 'FYQ' };
    assert.equal(ctx.ui._canExportRubricDefinition('FYQ'), true);

    const subjRows = ctx.ui._buildRubricDefinitionRows('FYQ');
    assert.ok(subjRows.length > 1, 'Debe generar filas para la asignatura FYQ');
    assert.equal(subjRows[0][0], 'Entregable / Bloque');

    // Criterio concreto usando el editor en memoria
    ctx.ui._rubricEditorState = {
        subject: 'FYQ',
        critId: 'preliminary',
        items: [
            { title: 'Boceto técnico', weightPct: 60, isBonus: false, levels: { l1: 'Falta', l2: 'Básico', l3: 'Bien', l4: 'Top' } },
            { title: 'Extra visual', weightPct: 0, isBonus: true, bonusMaxPts: 1, levels: { l1: '', l2: '', l3: '', l4: 'Excelente' } }
        ]
    };
    const critRows = ctx.ui._buildRubricDefinitionRows('FYQ', 'preliminary');
    assert.equal(critRows.length, 3);
    assert.equal(critRows[1][1], '60');
    assert.equal(critRows[2][1], 'Bonus +1 pt');

    // Copia TSV vía fallback execCommand
    let copiedText = '';
    const origCreate = ctx.document.createElement;
    ctx.document.createElement = (tag) => {
        if (tag === 'textarea') {
            return {
                value: '',
                style: {},
                setAttribute() {},
                select() { copiedText = this.value; }
            };
        }
        return origCreate(tag);
    };
    ctx.document.body = { appendChild() {}, removeChild() {} };
    ctx.document.execCommand = () => true;
    ctx.navigator = {};
    const okCopy = await ctx.ui.copyRubricDefinitionToSheets('FYQ', 'preliminary');
    assert.equal(okCopy, true);
    assert.ok(copiedText.includes('Boceto técnico\t60\tFalta\tBásico\tBien\tTop'));
    ctx.document.createElement = origCreate;
});

test('v2.1.91 Sub-bloque B: _getDriveDirectPdfOrDownloadUrl y _collectDeliverableBatchRows', () => {
    const ctx = createMarsketContext();
    const docUrl = 'https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit';
    assert.equal(
        ctx.ui._getDriveDirectPdfOrDownloadUrl(docUrl),
        'https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/export?format=pdf'
    );
    const fileUrl = 'https://drive.google.com/file/d/9ZxYwVuTsRqPoNmLkJiHg/view';
    assert.equal(
        ctx.ui._getDriveDirectPdfOrDownloadUrl(fileUrl),
        'https://drive.google.com/uc?export=download&id=9ZxYwVuTsRqPoNmLkJiHg'
    );
    assert.equal(ctx.ui._getDriveDirectPdfOrDownloadUrl('javascript:alert(1)'), '');

    ctx.state.data = {
        companies: {
            a1: { id: 'a1', name: 'Alpha', classGroup: 'A', deliverables: { preliminaryReport: { status: 'DELIVERED', driveUrl: docUrl } } },
            b1: { id: 'b1', name: 'Beta', classGroup: 'B', deliverables: {} },
            t1: { id: 't1', name: 'Test 1', classGroup: 'TEST', isTestCompany: true, deliverables: { preliminaryReport: { status: 'DELIVERED', driveUrl: fileUrl } } }
        }
    };

    const allInfo = ctx.ui._collectDeliverableBatchRows('preliminaryReport', 'ALL');
    assert.equal(allInfo.totalCount, 2, 'ALL debe excluir empresas TEST');
    assert.equal(allInfo.withFileCount, 1);

    const testInfo = ctx.ui._collectDeliverableBatchRows('preliminaryReport', 'TEST');
    assert.equal(testInfo.totalCount, 1);
    assert.equal(testInfo.withFileCount, 1);

    const bInfo = ctx.ui._collectDeliverableBatchRows('preliminaryReport', 'B');
    assert.equal(bInfo.totalCount, 1);
    assert.equal(bInfo.withFileCount, 0);
});

test('v2.1.91 Sub-bloque B: Lote de Entregables bloqueado para no-COORD y alumnos', () => {
    const ctx = createMarsketContext();
    ctx.ui.notify = () => {};
    ctx.state.data = { companies: {} };

    ctx.state.user = { admin: true, role: 'FYQ' };
    assert.equal(ctx.ui.exportDeliverableBatchIndexPDF('preliminaryReport', 'ALL'), false);
    assert.equal(ctx.ui.downloadDeliverableBatchPdfs('preliminaryReport', 'ALL'), false);

    ctx.state.user = { admin: false, role: 'CEO', coId: 'a1' };
    assert.equal(ctx.ui.exportDeliverableBatchIndexPDF('preliminaryReport', 'ALL'), false);
    assert.equal(ctx.ui.downloadDeliverableBatchPdfs('preliminaryReport', 'ALL'), false);
});

test('v2.1.91 Sub-bloque B: round-trip Bonus en parseRubricTsvText y downloadDeliverableBatchPdfs (0, 1, N)', () => {
    const ctx = createMarsketContext();
    ctx.ui.notify = () => {};

    // Round-trip de criterio Bonus y apóstrofo anti-fórmula
    const parsed = ctx.ui.parseRubricTsvText([
        'Criterio\tPeso (% o +pt)\tNivel 0-5\tNivel 5-7\tNivel 7-9\tNivel 9-10',
        'Diseño\t100\tNo\tBásico\tBien\tTop',
        'Extra visual\tBonus +1.5 pt\t\t\t\tExcelente',
        'Extra 2\t\'+1\t\t\t\tTop'
    ].join('\n'));
    assert.equal(parsed.length, 3);
    assert.equal(parsed[0].isBonus, false);
    assert.equal(parsed[0].weightPct, 100);
    assert.equal(parsed[1].isBonus, true);
    assert.equal(parsed[1].bonusMaxPts, 1.5);
    assert.equal(parsed[2].isBonus, true);
    assert.equal(parsed[2].bonusMaxPts, 1);

    // Flujo 0, 1 y N enlaces en downloadDeliverableBatchPdfs (COORD)
    ctx.state.user = { admin: true, role: 'COORD_FYQ' };
    const opened = [];
    const origOpen = ctx.window.open;
    ctx.window.open = (u, t, f) => { opened.push({ u, t, f }); return { document: { open() {}, write() {}, close() {} }, opener: {} }; };

    // 0 enlaces
    ctx.state.data = { companies: { a1: { id: 'a1', name: 'Alpha', classGroup: 'A', deliverables: {} } } };
    assert.equal(ctx.ui.downloadDeliverableBatchPdfs('preliminaryReport', 'ALL'), false);
    assert.equal(opened.length, 0);

    // 1 enlace -> abre directo sin confirmar
    const d1 = 'https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit';
    ctx.state.data = { companies: { a1: { id: 'a1', name: 'Alpha', classGroup: 'A', deliverables: { preliminaryReport: { driveUrl: d1 } } } } };
    assert.equal(ctx.ui.downloadDeliverableBatchPdfs('preliminaryReport', 'ALL'), true);
    assert.equal(opened.length, 1);
    assert.equal(opened[0].f, 'noopener,noreferrer');

    // N enlaces (>1) -> pide confirmAction posicional (5 args)
    const d2 = 'https://drive.google.com/file/d/9ZxYwVuTsRqPoNmLkJiHg/view';
    ctx.state.data.companies.b1 = { id: 'b1', name: 'Beta', classGroup: 'B', deliverables: { preliminaryReport: { driveUrl: d2 } } };
    let confirmArgs = null;
    ctx.ui.confirmAction = (...args) => { confirmArgs = args; };
    ctx.ui.downloadDeliverableBatchPdfs('preliminaryReport', 'ALL');
    assert.ok(Array.isArray(confirmArgs) && confirmArgs.length === 5, 'confirmAction debe recibir 5 argumentos posicionales');
    assert.equal(typeof confirmArgs[2], 'function');
    assert.equal(confirmArgs[4], false);

    ctx.window.open = origOpen;
});
