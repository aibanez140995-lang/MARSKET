// tests/unit/gamification-and-science.test.mjs
// Pruebas unitarias de Brent a 2 decimales, estequiometría, trigonometría, cuotas, cartas IGE y paridad PHP.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

test('Brent: apagado devuelve precio base y modo "test" aplica solo a empresas TEST', () => {
    const ctx = createMarsketContext();
    const { gamification } = ctx;
    const itemO03 = { id: 'O03', name: 'Punta de Plástico PET', price: 75, category: 'Estructural' };

    const cfgOff = { featureFlags: { brent: 'off' }, brent: { enabled: true, baseUsd: 80, currentUsd: 88, mode: 'capped15' } };
    assert.equal(gamification.getEffectiveCatalogPrice(itemO03, cfgOff, { id: 'sandbox_master', isTestCompany: true }), 75);

    const cfgTest = { featureFlags: { brent: 'test' }, brent: { enabled: true, baseUsd: 80, currentUsd: 88, mode: 'capped15' } };
    const coTest = { id: 'sandbox_master', classGroup: 'TEST', isTestCompany: true };
    const coReal = { id: 'co_a01', classGroup: 'A', isTestCompany: false };

    assert.equal(gamification.getEffectiveCatalogPrice(itemO03, cfgTest, coTest), 82.5);
    assert.equal(gamification.getEffectiveCatalogPrice(itemO03, cfgTest, coReal), 75);
});

test('Brent 2 decimales: variaciones pequeñas mueven O03, E01 y E02; respeta tope ±15%, suelo 0.01 €v y excluye I+D', () => {
    const ctx = createMarsketContext();
    const { gamification } = ctx;

    // +0.65% de subida (80 -> 80.52)
    const cfgSmallUp = {
        featureFlags: { brent: 'all' },
        brent: { enabled: true, baseUsd: 80, currentUsd: 80.52, mode: 'capped15' }
    };
    assert.equal(gamification.getEffectiveCatalogPrice({ id: 'O03', price: 75 }, cfgSmallUp), 75.49);
    assert.equal(gamification.getEffectiveCatalogPrice({ id: 'E01', price: 2 }, cfgSmallUp), 2.01);
    assert.equal(gamification.getEffectiveCatalogPrice({ id: 'E02', price: 5 }, cfgSmallUp), 5.03);

    // Tope ±15% en modo capped15 aunque el barril suba un 50%
    const cfgHugeUp = {
        featureFlags: { brent: 'all' },
        brent: { enabled: true, baseUsd: 80, currentUsd: 120, mode: 'capped15' }
    };
    const infoCap = gamification.getBrentInfo(cfgHugeUp);
    assert.equal(infoCap.deltaPct, 15);
    assert.equal(gamification.getEffectiveCatalogPrice({ id: 'O03', price: 100 }, cfgHugeUp), 115);

    // Suelo mínimo 0.01 €v
    const cfgMicro = {
        featureFlags: { brent: 'all' },
        brent: { enabled: true, baseUsd: 100, currentUsd: 85, mode: 'capped15' }
    };
    assert.equal(gamification.getEffectiveCatalogPrice({ id: 'E00', price: 0.01 }, cfgMicro), 0.01);

    // Exclusión de materiales I+D / CUST- / Externo / [ESP]
    assert.equal(gamification.getEffectiveCatalogPrice({ id: 'CUST-12', price: 50 }, cfgSmallUp), 50);
    assert.equal(gamification.getEffectiveCatalogPrice({ id: 'X01', category: 'I+D Local', price: 50 }, cfgSmallUp), 50);
    assert.equal(gamification.getEffectiveCatalogPrice({ id: 'X02', category: 'Externo', price: 50 }, cfgSmallUp), 50);
    assert.equal(gamification.getEffectiveCatalogPrice({ id: 'X03', name: '[ESP] Tobera', price: 50 }, cfgSmallUp), 50);
});

test('Ciencia FyQ/MAT: estequiometría sobre reactivo limitante y trigonometría sobre media (h1+h2)/2', () => {
    const ctx = createMarsketContext();
    const { gamification } = ctx;

    // 0.1 mol NaHCO3 (8.4007 g) y 0.1 mol CH3COOH (120.104 ml al 5%) -> 0% desviación
    assert.equal(gamification.calcStoichiometryDeviationPct(8.4007, 120.104, 5), 0);
    assert.equal(gamification.calcStoichiometryDeviationPct(0, 100, 5), null);
    assert.equal(gamification.calcStoichiometryDeviationPct(8, 100, 110), null);

    // Trigonometría
    assert.equal(gamification.calcTrigDeviationPct(10000, 10000), 0);
    assert.equal(gamification.calcTrigDeviationPct(10000, 11000), 9.52);
    assert.equal(gamification.calcTrigDeviationPct(0, 10000), null);
});

test('Cuotas de vuelo, normalización Drive, niveles de carta e IGE público unificado a 1 decimal', () => {
    const ctx = createMarsketContext();
    const { gamification, ui } = ctx;

    assert.deepEqual({ ...gamification.getFlightQuotaForPhase('II') }, { min: 3, max: 10 });
    assert.deepEqual({ ...gamification.getFlightQuotaForPhase('III') }, { min: 2, max: 6 });

    assert.equal(
        gamification.normalizeDriveUrl('https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrSt/edit?usp=sharing'),
        'drive:1abcdefghijklmnopqrst'
    );
    assert.equal(
        gamification.normalizeDriveUrl('https://drive.google.com/drive/folders/9ZyXwVuTsRqPoNmLkJiH'),
        'drive_folder:9zyxwvutsrqponmlkjih'
    );

    assert.equal(gamification.getTierMeta(1).key, 'ACERO');
    assert.equal(gamification.getTierMeta(2).key, 'CIAN');
    assert.equal(gamification.getTierMeta(3).key, 'ORO');
    assert.equal(gamification.getTierMeta(4).key, 'ELITE');

    const cardHtml = ui._buildCompanyCardFaceHtml(
        {
            id: 'CO-A01',
            name: 'AERO NOVA',
            classGroup: 'A',
            cardMetrics: {
                tier: 1,
                ige: 10.0,
                igePublic: 12.8,
                medalsCount: 2,
                activeMedalsTotal: 40,
                bars: { CEO: 35, TEC: 38, FIN: 35, OPS: 35, MKT: 35 },
                academic: { subjectsCount: 1 }
            }
        },
        false,
        ''
    );
    assert.equal(cardHtml.includes('12.8'), true, 'La Carta Oficial debe renderizar igePublic (12.8) con 1 decimal');
});

test('Paridad con servidor PHP (api/gamification.php): Brent a 2 decimales y cortes de nivel 72/58/45', () => {
    const phpGamif = fs.readFileSync(path.join(ROOT_DIR, 'api/gamification.php'), 'utf8');
    assert.equal(
        phpGamif.includes("round(max(0.01, \$basePrice * (float)(\$brentInfo['multiplier'] ?? 1.0)), 2)"),
        true,
        'api/gamification.php debe mantener el redondeo Brent a 2 decimales con suelo 0.01'
    );
    assert.equal(phpGamif.includes('$minBar >= 72'), true);
    assert.equal(phpGamif.includes('$minBar >= 58'), true);
    assert.equal(phpGamif.includes('$minBar >= 45'), true);
});
