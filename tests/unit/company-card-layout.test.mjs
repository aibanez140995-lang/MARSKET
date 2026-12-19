import test from 'node:test';
import assert from 'node:assert/strict';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

test('v2.1.45 Carta Oficial: anverso y reverso aíslan line-height y evitan saltos en hexágono IGE y KPIs', () => {
    const ctx = createMarsketContext();
    const { ui } = ctx;
    const co = {
        id: 'CO-A01',
        name: 'STARMEN CORP.',
        classGroup: 'A',
        slogan: 'We fly in pursuit of our knowledge',
        cardMetrics: {
            tier: 1,
            ige: 22.8,
            igePublic: 22.8,
            bars: { CEO: 45, TEC: 33, FIN: 46, OPS: 30, MKT: 41 },
            bestE: 0,
            maxHeightMm: 0,
            medalsCount: 2,
            activeMedalsTotal: 39
        }
    };

    const frontHtml = ui._buildCompanyCardFaceHtml(co, false, '', true, false);
    const backHtml = ui._buildCompanyCardFaceHtml(co, true, '', true, false);

    assert.equal(frontHtml.includes('line-height:1.1;letter-spacing:normal;'), true, 'Anverso debe aislar line-height heredado del modal');
    assert.equal(backHtml.includes('line-height:1.1;letter-spacing:normal;'), true, 'Reverso debe aislar line-height heredado del modal');

    assert.equal(frontHtml.includes('font-size:clamp(11px,5.8cqw,24px);line-height:1;white-space:nowrap;'), true, 'IGE debe escalar sin salto de línea');
    assert.equal(frontHtml.includes('font-size:clamp(5.5px,2.2cqw,9.5px);line-height:1.05;font-weight:800;letter-spacing:0.03em;white-space:nowrap;'), true, 'Etiqueta IGE · ACERO no debe partirse en dos líneas');

    assert.equal(frontHtml.includes('gap:0.9cqw;line-height:1.05;text-align:center;'), true, 'Cajas KPI deben tener gap proporcional y line-height compacto');
    assert.equal(frontHtml.includes('font-size:clamp(6.5px,2.1cqw,10px);line-height:1.05;white-space:nowrap;text-transform:uppercase;'), true, 'Etiquetas KPI no deben heredar 1.35rem');
});
