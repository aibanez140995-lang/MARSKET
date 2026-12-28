import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

test('F-03: inspectOrderDrawer muestra Pedido directo a Finanzas en B2C sin DOC_9 y sin jerga RGPD', () => {
    const ctx = createMarsketContext();
    const { ui, state } = ctx;
    state.user = { role: 'FINANZAS', coId: 'CO-A01', admin: false };
    state.data = {
        companies: {
            'CO-A01': {
                id: 'CO-A01',
                name: 'TEST CORP',
                orders: [{
                    id: 'ORD-B2C-1',
                    type: 'B2C_ORDER',
                    status: 'PENDIENTE_FINANZAS',
                    date: '11/12/2026',
                    total: 42.5,
                    driveUrl: '',
                    items: [{ id: 'B01', name: 'Botella', qty: 2, price: 21.25 }]
                }]
            }
        }
    };

    let drawerTitle = '';
    let drawerHtml = '';
    ui.openDrawer = (t, h) => { drawerTitle = t; drawerHtml = h; };
    ui.inspectOrderDrawer('CO-A01', 'ORD-B2C-1', false);

    assert.equal(drawerTitle.includes('ORD-B2C-1'), true);
    assert.equal(drawerHtml.includes('Pedido directo a Finanzas'), true);
    assert.equal(drawerHtml.includes('legacy archivada por RGPD'), false);
});

test('M-02: _buildCompanyCardFaceHtml mantiene visible el eslogan aprobado durante una revision PENDIENTE_CEO', () => {
    const ctx = createMarsketContext();
    const { ui } = ctx;
    const html = ui._buildCompanyCardFaceHtml({
        id: 'CO-A01',
        name: 'AERO NOVA',
        classGroup: 'A',
        slogan: 'Volamos Mas Alto',
        brandApproval: { status: 'PENDIENTE_CEO' },
        cardMetrics: {
            tier: 1,
            ige: 40,
            igePublic: 40,
            medalsCount: 1,
            activeMedalsTotal: 34,
            bars: { CEO: 30, TEC: 30, FIN: 30, OPS: 30, MKT: 30 }
        }
    }, false, '');
    assert.equal(html.includes('Volamos Mas Alto'), true);
});

test('M-02: checkLogoDriveInputLive avisa ante Google Docs o carpetas y se oculta con Drive /file/d/', () => {
    const ctx = createMarsketContext();
    const { ui, document } = ctx;
    const warnEl = {
        textContent: '',
        _hidden: true,
        classList: {
            add(c) { if (c === 'hidden') warnEl._hidden = true; },
            remove(c) { if (c === 'hidden') warnEl._hidden = false; },
            contains(c) { return c === 'hidden' ? warnEl._hidden : false; }
        }
    };
    const origGetById = document.getElementById.bind(document);
    document.getElementById = (id) => id === 'company-logo-live-warning' ? warnEl : origGetById(id);

    ui.checkLogoDriveInputLive({ value: 'https://docs.google.com/document/d/12345/edit' });
    assert.equal(warnEl.classList.contains('hidden'), false);
    assert.equal(warnEl.textContent.includes('Google Doc o una carpeta'), true);

    ui.checkLogoDriveInputLive({ value: 'https://drive.google.com/drive/folders/abc123' });
    assert.equal(warnEl.classList.contains('hidden'), false);

    ui.checkLogoDriveInputLive({ value: 'https://drive.google.com/file/d/1AbCdEf/view' });
    assert.equal(warnEl.classList.contains('hidden'), true);
});

test('M-05 y F-05: contratos MKT asignados a MARKETING y nombres oficiales de Economia en config.js', () => {
    const cfgCode = fs.readFileSync(path.join(ROOT_DIR, 'js/config.js'), 'utf8');
    const contracts = vm.runInNewContext(`${cfgCode}\nCONTRACTS_CATALOG_DEF;`, {});
    const byId = Object.fromEntries(contracts.map(c => [c.id, c]));

    assert.equal(byId['F2-C06'].dept, 'MARKETING');
    assert.equal(byId['F3-C04'].dept, 'MARKETING');
    assert.equal(byId['F4-C03'].dept, 'MARKETING');
    assert.equal(byId['F4-C04'].dept, 'MARKETING');
    assert.equal(byId['F3-C05'].verification.includes('LyE / Coordinación'), true);
    assert.equal(byId['F3-C02'].requirements.includes('Libro de registro de ingresos y gastos FIII'), true);
    assert.equal(byId['F4-C02'].requirements.includes('Análisis y reflexión económica'), true);
});

test('E3-Ledger: buildLedgerBalanceMap usa capital inicial 2400, filtra borrados/duplicados, ordena por timestamp y conserva saldo 0.00', () => {
    const ctx = createMarsketContext();
    const { ui, state } = ctx;
    const tx1 = { id: 'TX-1', delta: -1400, timestamp: 1000, concept: 'Compra 1' };
    const tx2 = { id: 'TX-2', delta: -1000, timestamp: 2000, concept: 'Compra 2 (deja 0)', final: 0 };
    const txDup = { id: 'TX-1', delta: -1400, timestamp: 1000, concept: 'Duplicado' };
    const txDel = { id: 'TX-DEL', delta: -500, timestamp: 1500, concept: 'Borrado' };
    const tx3 = { id: 'TX-3', delta: 250, timestamp: 3000, concept: 'Dividendo sin final' };
    const co = {
        id: 'CO-A01',
        initialBalance: 2400,
        deletedLedgerTxIds: ['TX-DEL'],
        // Orden intencionalmente desordenado (tx1 aparece antes que su duplicado txDup)
        ledger: [tx3, tx1, txDel, tx2, txDup]
    };

    const balMap = ui.buildLedgerBalanceMap(co);
    assert.equal(balMap.get(tx1), 1000);
    assert.equal(balMap.get(tx2), 0);
    assert.equal(balMap.get(tx3), 250);
    assert.equal(balMap.has(txDup), false);
    assert.equal(balMap.has(txDel), false);
    assert.equal(balMap.get(tx3), state.calculateBalance(co));
});

test('E3-IEEE754: getCommittedB2CBalance y getFreeVirtualBalance redondean a 2 decimales sin ruido flotante', () => {
    const ctx = createMarsketContext();
    const { state } = ctx;
    const co = {
        id: 'CO-A01',
        balance: 100.3,
        orders: [{
            id: 'ORD-1',
            status: 'APROBADO_FINANZAS',
            type: 'B2C_ORDER',
            items: [
                { id: 'A', price: 0.1, qty: 1, executed: false },
                { id: 'B', price: 0.2, qty: 1, executed: false }
            ]
        }]
    };
    assert.equal(state.getCommittedB2CBalance(co), 0.3);
    assert.equal(state.getFreeVirtualBalance(co), 100);
});

test('E3-Contratos: getContractsCatalogServer en api/index.php sincronizado con config.js en los 7 contratos', () => {
    const cfgCode = fs.readFileSync(path.join(ROOT_DIR, 'js/config.js'), 'utf8');
    const contracts = vm.runInNewContext(`${cfgCode}\nCONTRACTS_CATALOG_DEF;`, {});
    const phpCode = fs.readFileSync(path.join(ROOT_DIR, 'api/index.php'), 'utf8');
    const m = phpCode.match(/function getContractsCatalogServer\(\): array \{([\s\S]*?)\n\}/);
    assert.ok(m, 'Debe existir getContractsCatalogServer en api/index.php');
    const body = m[1];

    for (const id of ['F2-C06', 'F3-C04', 'F4-C03', 'F4-C04']) {
        const lineMatch = body.match(new RegExp(`'${id}'\\s*=>\\s*\\[[^\\n]+\\]`));
        assert.ok(lineMatch, `Debe existir ${id} en PHP`);
        assert.equal(lineMatch[0].includes("'dept' => 'MARKETING'"), true, `${id} debe tener dept MARKETING en PHP`);
    }
    const f3c02 = body.match(/'F3-C02'\s*=>\s*\[[^\n]+\]/);
    assert.equal(f3c02[0].includes('Libro de registro de ingresos y gastos FIII'), true);
    const f3c05 = body.match(/'F3-C05'\s*=>\s*\[[^\n]+\]/);
    assert.equal(f3c05[0].includes('LyE / Coordinación'), true);
    const f4c02 = body.match(/'F4-C02'\s*=>\s*\[[^\n]+\]/);
    assert.equal(f4c02[0].includes('Análisis y reflexión económica'), true);
});
