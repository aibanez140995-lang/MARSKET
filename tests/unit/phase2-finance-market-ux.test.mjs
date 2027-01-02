import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Phase 2 UX: updateCartToggleLabel preserves sm:hidden and updates draft banner', () => {
    const mkt = read('js/ui-empresa-market.js');
    assert.match(mkt, /updateCartToggleLabel\(count, total, co = null\)/);
    assert.match(mkt, /<span class="sm:hidden inline-flex items-center gap-1">\$\{cartIco\}<span>\$\{safeCount\} \(\$\{safeTotal\.toFixed\(0\)\}€\)<\/span><\/span><span class="hidden sm:inline-flex items-center gap-1">\$\{cartIco\}<span>Carrito \(\$\{safeCount\} · \$\{safeTotal\.toFixed\(2\)\} €v\)<\/span><\/span>/);
    assert.match(mkt, /id="market-cart-draft-banner"/);
    assert.match(mkt, /this\.marketTab !== 'SPECIAL' \|\| cartArrMkt\.length > 0/);
    assert.doesNotMatch(mkt, /toggleBtn\.textContent = `🛒 Carrito/);
    assert.doesNotMatch(mkt, /marketBtn\.textContent = `🛒 Carrito/);
});

test('Phase 2 UX: universal confirmation summary on Finance approvals and keeps approve tab', () => {
    const fin = read('js/ui-empresa-finance.js');
    assert.doesNotMatch(fin, /if \(freeAfter <= 100/);
    const approveOrderIdx = fin.indexOf('async approveOrder(oid, skipLowBalanceConfirm = false)');
    const approveOrderSnip = fin.slice(approveOrderIdx, approveOrderIdx + 3400);
    assert.match(approveOrderSnip, /this\.confirmAction\(/);
    assert.match(approveOrderSnip, /this\.financeSubTab = 'approve';/);

    const approveMktIdx = fin.indexOf('async approveMktCamp(campId, skipLowBalanceConfirm = false)');
    const approveMktSnip = fin.slice(approveMktIdx, approveMktIdx + 2800);
    assert.match(approveMktSnip, /this\.confirmAction\(/);
    assert.match(approveMktSnip, /this\.financeSubTab = 'approve';/);

    const approveSellIdx = fin.indexOf('async approveB2BSell(offerId, skipConfirm = false)');
    const approveSellSnip = fin.slice(approveSellIdx, approveSellIdx + 2200);
    assert.match(approveSellSnip, /this\.confirmAction\(/);
    assert.match(approveSellSnip, /this\.financeSubTab = 'approve';/);

    const approveBuyIdx = fin.indexOf('async approveB2BBuyByFinanzas(orderId, skipLowBalanceConfirm = false)');
    const approveBuySnip = fin.slice(approveBuyIdx, approveBuyIdx + 3600);
    assert.match(approveBuySnip, /this\.confirmAction\(/);
    assert.match(approveBuySnip, /this\.financeSubTab = 'approve';/);
});

test('Phase 2 UX: Finance status banner is above tabs, handles empty/bankrupt states, and moves activeMyB2BHtml to approve', () => {
    const fin = read('js/ui-empresa-finance.js');
    const bannerPos = fin.indexOf('${finStatusBannerHtml}');
    const tabsPos = fin.indexOf('aria-label="Secciones de Finanzas"');
    assert.ok(bannerPos > 0 && tabsPos > 0 && bannerPos < tabsPos, 'finStatusBannerHtml should render above tabs');
    assert.match(fin, /Empresa en Números Rojos/);
    assert.match(fin, /id="finance-pending-empty-state"/);
    assert.match(fin, /Sin autorizaciones pendientes en Finanzas/);
    const approvePanelPos = fin.indexOf('Panel 1: Por aprobar');
    const ledgerPanelPos = fin.indexOf('Panel 2: Movimientos y Sheets');
    const myB2BPos = fin.indexOf('${activeMyB2BHtml}');
    assert.ok(myB2BPos > approvePanelPos && myB2BPos < ledgerPanelPos, 'activeMyB2BHtml should live in approve panel');
});

test('Phase 2 UX: renderAuxParityPill guides unassigned Auxiliar and appears in viewOrders and viewMarket', () => {
    const core = read('js/ui-core.js');
    const fin = read('js/ui-empresa-finance.js');
    const mkt = read('js/ui-empresa-market.js');
    assert.match(core, /Socio Auxiliar sin departamento asignado todavía/);
    assert.match(fin, /const auxOrdersPillHtml = this\.renderAuxParityPill/);
    assert.match(mkt, /this\.current !== 'engineering' && typeof this\.renderAuxParityPill === 'function'/);
});

test('Phase 2 UX: single B2B offer skips double modal and modalBuyB2B shows rescue buttons on low balance', () => {
    const mkt = read('js/ui-empresa-market.js');
    assert.match(mkt, /if \(offers\.length === 1 && canBuyDirect && !isBankrupt && offers\[0\]\.sellerCoId !== myCo\?\.id\)/);
    assert.match(mkt, /el lote sigue disponible para otros equipos hasta que Finanzas lo autorice/);
    assert.match(mkt, /Ver pedidos retenidos/);
    assert.match(mkt, /Ahora mismo no hay lotes de 2\.ª mano en venta/);
});

test('Phase 2 UX: plain Spanish labels, collapsible exports, scroll containers without overscroll-contain, and text decimal input', () => {
    const core = read('js/ui-core.js');
    const fin = read('js/ui-empresa-finance.js');
    const mkt = read('js/ui-empresa-market.js');

    assert.match(core, /marsIcon\('fuel'[\s\S]*?Energía \(Brent\)/);
    assert.doesNotMatch(fin, /\(DOC_9\)/);
    assert.doesNotMatch(fin, /I\+D \(BOM\)/);
    assert.doesNotMatch(fin, />sheets\.new ↗</);
    assert.match(fin, /Abrir hoja nueva ↗/);
    assert.match(fin, /Exportar movimientos para Economía/);
    assert.match(fin, /Exportar tabla para Economía \(opcional\)/);
    assert.match(fin, /type="text" inputmode="decimal" id="b2b-counter-price"/);
    assert.match(fin, /max-h-80 overflow-y-auto/);
    assert.match(fin, /max-h-60 overflow-y-auto/);
    assert.match(mkt, /max-h-\[60vh\] overflow-y-auto/);
    assert.ok(!fin.includes('overscroll-contain'));
    assert.ok(!mkt.includes('overscroll-contain'));
});
