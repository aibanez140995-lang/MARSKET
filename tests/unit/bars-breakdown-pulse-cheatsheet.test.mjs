import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('api/gamification.php incluye barsBreakdown en coordBreakdown y api/index.php solo lo entrega a Coordinación', () => {
    const gam = read('api/gamification.php');
    const idx = read('api/index.php');

    assert.match(gam, /\$barsBreakdown\s*=\s*\[\]/, 'Debe inicializar $barsBreakdown');
    assert.match(gam, /'barsBreakdown'\s*=>\s*\$barsBreakdown/, 'coordBreakdown debe incluir barsBreakdown');
    for (const rk of ['CEO', 'TEC', 'FIN', 'OPS', 'MKT']) {
        assert.match(gam, new RegExp(`'${rk}'\\s*=>`), `Debe definir el rol ${rk} en los mapas de barras`);
    }
    assert.match(idx, /if\s*\(\s*\$isCoordReader\b[\s\S]*?'coordBreakdown'/m, 'coordBreakdown solo debe entregarse cuando $isCoordReader es true');
});

test('js/ui-docente-management.js renderiza barsBreakdown en openIgeBreakdownModal()', () => {
    const src = read('js/ui-docente-management.js');
    assert.match(src, /const barsBd\s*=\s*\(bd\.barsBreakdown/);
    assert.match(src, /Desglose de las 5 Barras Departamentales/);
    assert.match(src, /<details\s+class="/);
    assert.match(src, /this\.escapeHTML\(c\.label\)/);
    assert.match(src, /this\.escapeHTML\(acadText\)/);
});

test('js/ui-empresa-core.js usa getCeoDeptPulseData() como fuente única para chips y modal openCeoDeptPulseModal()', () => {
    const src = read('js/ui-empresa-core.js');
    assert.match(src, /const pulse\s*=\s*this\.getCeoDeptPulseData\(co\);/);
    assert.match(src, /ui\.openCeoDeptPulseModal\('/);
    assert.match(src, /getCeoDeptPulseData\(co\)\s*\{/);
    assert.match(src, /openCeoDeptPulseModal\(deptKey\)\s*\{/);
    assert.match(src, /hasDeliverables/);
    assert.match(src, /hasOrders/);
    assert.match(src, /Ver en Entregables/);
    assert.match(src, /Ver en Seguimiento de Órdenes/);
});

test('js/ui-core.js incluye los 4 flujos paso a paso por rol y permiso Drive obligatorio en printStudentRoleCheatSheetPDF()', () => {
    const src = read('js/ui-core.js');
    const roles = ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA'];
    for (const r of roles) {
        const re = new RegExp(`${r}:\\s*\\{[\\s\\S]*?flows:\\s*\\[([\\s\\S]*?)\\]`);
        const m = src.match(re);
        assert.ok(m, `Falta array flows en roleMeta.${r}`);
        const titles = m[1].match(/title:\s*'/g) || [];
        assert.equal(titles.length, 4, `roleMeta.${r}.flows debe tener exactamente 4 flujos`);
    }
    assert.match(src, /3\. Tus flujos clave paso a paso \(quién hace qué\)/);
    assert.match(src, /Fomento centros de enseñanza \(Lector\)/);

    const pdfFn = src.slice(src.indexOf('printStudentRoleCheatSheetPDF(roleOrAll = null) {'));
    assert.match(pdfFn, /this\.getStudentCheatSheetData\(/, 'El PDF debe reutilizar getStudentCheatSheetData como única fuente de verdad');
    assert.doesNotMatch(pdfFn, /const roleMeta\s*=/, 'printStudentRoleCheatSheetPDF no debe duplicar roleMeta');
    assert.doesNotMatch(src, /Mi Startup y Contratos/, 'No deben quedar referencias obsoletas a "Mi Startup y Contratos"');
    assert.match(src, /🤝 Contratos/, 'La chuleta debe referenciar la pestaña actual "🤝 Contratos"');
    assert.match(src, /1A\/1B Marca/, 'La chuleta debe reflejar el flujo unificado 1A/1B Marca');
});

test('Archivos críticos de servidor y PWA (.htaccess, api/*.php, index.html, sw.js, js/config.js) no contienen UTF-8 BOM', () => {
    for (const rel of ['.htaccess', 'api/index.php', 'api/gamification.php', 'index.html', 'sw.js', 'js/config.js']) {
        const buf = fs.readFileSync(path.join(root, rel));
        const hasBom = buf.length >= 3 && buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF;
        assert.equal(hasBom, false, `${rel} no debe tener UTF-8 BOM (EF BB BF)`);
    }
});
