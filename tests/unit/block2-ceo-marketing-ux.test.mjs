import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

function makeEl(id = 'el') {
    const classes = new Set();
    return {
        id,
        className: '',
        innerHTML: '',
        innerText: '',
        title: '',
        children: [],
        classList: {
            add: (...c) => c.forEach((x) => classes.add(x)),
            remove: (...c) => c.forEach((x) => classes.delete(x)),
            contains: (x) => classes.has(x),
            toggle: (x, force) => {
                if (force === undefined) {
                    if (classes.has(x)) { classes.delete(x); return false; }
                    classes.add(x); return true;
                }
                if (force) classes.add(x); else classes.delete(x);
                return Boolean(force);
            }
        },
        setAttribute() {},
        removeAttribute() {},
        appendChild(node) {
            this.children.push(node);
            if (node && typeof node.innerHTML === 'string') {
                this.innerHTML += node.innerHTML;
            }
        }
    };
}

function setupCtx(role = 'CEO', coOverrides = {}, configOverrides = {}) {
    const ctx = createMarsketContext();
    const { state, ui, document } = ctx;
    const origCreate = document.createElement.bind(document);
    document.createElement = (tag) => makeEl(tag);
    state.data = {
        config: {
            currentPhase: 'I',
            phaseSchedule: { I: { start: '2026-09-01', end: '2099-12-31' } },
            featureFlags: { cards: 'all', league: 'all', medals: 'all', brent: 'off' },
            ...configOverrides
        },
        companies: {
            'CO-A01': {
                id: 'CO-A01',
                name: 'ASTRA NOVA',
                classGroup: 'A',
                balance: 200,
                deliverables: {},
                orders: [],
                flightTests: [],
                marketingCampaigns: [],
                pressReleases: {},
                votingMotions: [],
                brandApproval: { status: 'APROBADO', pendingLogo: null, pendingSlogan: '', feedback: '' },
                ...coOverrides
            },
            'CO-A02': {
                id: 'CO-A02',
                name: 'ORION LAB',
                classGroup: 'A',
                balance: 500,
                marketingCampaigns: [{ id: 'MK-PEER', status: 'ACTIVO', price: 300, totalActions: 3, executedActions: [] }]
            }
        },
        news: []
    };
    state.user = { role, coId: 'CO-A01', admin: false };
    ui.notify = () => {};
    return { ctx, state, ui, document, restore: () => { document.createElement = origCreate; } };
}

test('BLK2-CEO: Sala de Mando en 3 zonas limpias (sin duplicados en cabecera, 3 KPIs CEO / 4 Aux, plantillas plegadas, pulso humano, sin button en summary, 2 tarjetas gobernanza)', () => {
    const { ui, restore } = setupCtx('CEO', {
        deliverables: {
            preliminaryReport: { status: 'SUBMITTED_TO_CEO', driveUrl: 'https://docs.google.com/document/d/1AbcDefGhIjKlMnOp/edit' }
        },
        brandApproval: {
            status: 'PENDIENTE_CEO',
            driveUrl: 'https://docs.google.com/document/d/1BrandDocAbcDef/edit',
            pendingLogo: 'https://marsket.example/api/media/logo-prop.png',
            pendingSlogan: 'Hacia Marte'
        }
    });
    const vp = makeEl('viewport');
    ui.viewDashboard(vp);
    restore();
    const html = vp.innerHTML;

    // Cabecera limpia
    assert.equal(html.includes('[ 🤝 Contratos ]'), false);
    assert.equal(html.includes('Supervisión Entregas ]'), false);
    assert.equal(html.includes('👥 Auxiliar'), true);

    // 3 KPIs CEO (sin Visados CEO Pendientes)
    assert.equal(html.includes('grid-cols-1 sm:grid-cols-3'), true);
    assert.equal(html.includes('Visados CEO Pendientes'), false);
    assert.equal(html.includes('Saldo de la empresa'), true);
    assert.equal(html.includes('Gasto neto'), true);
    assert.equal(html.includes('Hitos Fase I'), true);

    // Zona 1: bandeja Por revisar hoy con plantilla plegada y "Logo propuesto"
    assert.equal(html.includes('<span>Por revisar hoy</span>'), true);
    assert.equal(html.includes('Plantilla oficial de referencia'), true);
    assert.equal(html.includes('Logo propuesto'), true);
    assert.equal(html.includes('Escudo propuesto'), false);
    assert.equal(html.includes('overflow-x-auto sm:flex-wrap sm:overflow-visible'), true);

    // Zona 2: pulso de fase con nombres humanos y sin <button> dentro de <summary>
    assert.equal(html.includes('Pulso Departamental:'), false);
    assert.equal(html.includes('Ingeniería ·'), true);
    assert.equal(html.includes('Finanzas ·'), true);
    assert.equal(html.includes('Marketing ·'), true);
    assert.equal(html.includes('Operaciones ·'), true);
    const radarSummaryMatch = html.match(/id="ceo-phase-radar-details"[\s\S]*?<summary[^>]*>([\s\S]*?)<\/summary>/);
    assert.ok(radarSummaryMatch, 'Debe existir summary de ceo-phase-radar-details');
    assert.equal(radarSummaryMatch[1].includes('<button'), false, 'No debe haber <button> anidado en <summary>');

    // Zona 3: 2 tarjetas (Permiso de Vuelo AESA + Prensa CEO con details integrado)
    assert.equal(html.includes('grid-cols-1 md:grid-cols-2'), true);
    assert.equal(html.includes('🤝 Contrato F-'), false);
    assert.equal(html.includes('Permiso de Vuelo (AESA)'), true);
    const pressDetailsMatches = html.match(/id="ceo-press-compact-details"/g) || [];
    assert.equal(pressDetailsMatches.length, 1);

    // Auxiliar sin asignar integra Hitos y Votos en Tu Misión Hoy sin doble cabecera (v2.1.67)
    const auxCtx = setupCtx('AUXILIAR', { auxRoleDept: '' });
    const auxVp = makeEl('viewport');
    auxCtx.ui.viewDashboard(auxVp);
    auxCtx.restore();
    assert.equal(auxVp.innerHTML.includes('Tu Misión Hoy como Socio Auxiliar'), true);
    assert.equal(auxVp.innerHTML.includes('Hitos F-'), true);
    assert.equal(auxVp.innerHTML.includes('Votar en Asamblea'), true);
    assert.equal(auxVp.innerHTML.includes('PANEL AUXILIAR · APOYO GENERAL'), false);
});

test('BLK2-BRAND: Marketing Identidad usa Logo (no Escudo), oculta IGE y Radar Anónimo, conserva placeholders y respeta flags', () => {
    const { ui, restore } = setupCtx('MARKETING', {
        cardMetrics: { brandSummary: { actionsPts: 6.0, pressPts: 3.5, readsPts: 2.0, identityPts: 2.0, totalPts: 13.5 } },
        brandApproval: { status: 'APROBADO', pendingLogo: null, pendingSlogan: '', feedback: '' },
        slogan: 'Volando con ciencia',
        logo: 'https://marsket.example/api/media/logo.png'
    });
    const vp = makeEl('viewport');
    ui.viewBrand(vp);
    restore();
    const html = vp.innerHTML;

    // Sin cálculo IGE ni Radar Anónimo ni Ref. PROP-SLOGAN ni "Escudo"
    assert.equal(html.includes('Bloque Marca del IGE'), false);
    assert.equal(html.includes('/ 15 pts'), false);
    assert.equal(html.includes('Radar Anónimo de Mercado'), false);
    assert.equal(html.includes('Ref.: PROP-SLOGAN'), false);
    assert.equal(/escudo/i.test(html), false, 'viewBrand no debe contener la palabra Escudo');
    assert.equal(html.includes('Cómo funciona el trámite de Eslogan'), false);

    // Layout 7/5, chips Logo, placeholders ocultos y sin tarjeta duplicada Tu Marca en la Liga (v2.1.67)
    assert.equal(html.includes('lg:col-span-7'), true);
    assert.equal(html.includes('lg:col-span-5'), true);
    assert.equal(html.includes('Eslogan y Logo'), true);
    assert.equal(html.includes('Solo Eslogan'), true);
    assert.equal(html.includes('Solo Logo'), true);
    assert.equal(html.includes('id="company-logo-live-warning"'), true);
    assert.equal(html.includes('id="company-logo-live-preview"'), true);
    assert.equal(html.includes('Tu Marca en la Liga'), false);
    assert.equal(html.includes('¿Qué pasa después?'), true);

    // Con flags apagados sigue sin exponer enlaces de Liga/Carta
    const offCtx = setupCtx('MARKETING', {}, { featureFlags: { cards: 'off', league: 'off', medals: 'off', brent: 'off' } });
    const offVp = makeEl('viewport');
    offCtx.ui.viewBrand(offVp);
    offCtx.restore();
    assert.equal(offVp.innerHTML.includes('Ver Clasificación'), false);
    assert.equal(offVp.innerHTML.includes('Ver Mi Carta Oficial'), false);
});

test('BLK2-CAMPAIGNS: catálogo 2x2, bloqueo preventivo por saldo libre, filas compactas sin fuga de motivo y #badge-campaigns limpio', () => {
    // 1) Sin campañas y saldo 200 €v -> packs > 200 €v muestran botón preventivo
    const c1 = setupCtx('MARKETING', { balance: 200, marketingCampaigns: [] });
    const vp1 = makeEl('viewport');
    c1.ui.viewCampaigns(vp1);
    c1.restore();
    const h1 = vp1.innerHTML;
    assert.equal(h1.includes('grid-cols-1 sm:grid-cols-2'), true);
    assert.equal(h1.includes('lg:grid-cols-3'), false);
    assert.equal(h1.includes('Faltan'), true);
    assert.equal(h1.includes('€v libres'), true);
    assert.equal(h1.includes('sumar puntos de Marca (IGE)'), false);

    // 2) Pack PENDIENTE_FINANZAS oculta la caja amarilla duplicada
    const c2 = setupCtx('MARKETING', {
        balance: 500,
        marketingCampaigns: [{ id: 'MK-P', packageId: 'MK-DIG', packageName: 'Pack Digital', status: 'PENDIENTE_FINANZAS', price: 150, totalActions: 2, executedActions: [] }]
    });
    const vp2 = makeEl('viewport');
    c2.ui.viewCampaigns(vp2);
    c2.restore();
    assert.equal(vp2.innerHTML.includes('Circuito Oficial de Acciones Publicitarias'), false);

    // 3) Pack ACTIVO con huecos y acciones: sin workflowTracker, sin fuga de feedback en APROBADO_DOCENTE, y #badge-campaigns = 0
    const c3 = setupCtx('MARKETING', {
        balance: 500,
        marketingCampaigns: [{
            id: 'MK-A',
            packageId: 'MK-DIG',
            packageName: 'Pack Digital',
            title: 'Lanzamiento',
            status: 'ACTIVO',
            price: 150,
            totalActions: 3,
            executedActions: [
                { id: 'A1', title: 'Cartel', desc: 'Acción oficial de marketing: Cartel', status: 'APROBADO_DOCENTE', gradedBy: 'LEN', teacherScore: 9, feedback: 'Antiguo motivo oculto' },
                { id: 'A2', title: 'Vídeo', desc: 'Vídeo corto', status: 'VALIDADO_CEO', feedback: 'Otro motivo oculto' }
            ]
        }]
    });
    const vp3 = makeEl('viewport');
    c3.ui.viewCampaigns(vp3);
    c3.restore();
    const h3 = vp3.innerHTML;
    assert.equal(h3.includes('Creatividad MKT'), false, 'No debe renderizar renderWorkflowTracker en cada fila');
    assert.equal(h3.includes('<span>Aprobada (LEN)</span>'), true);
    assert.equal(h3.includes('2/3 · Revisando profe (LEN/LYE)'), true);
    assert.equal(h3.includes('Acción oficial de marketing: Cartel'), false);
    assert.equal(h3.includes('Antiguo motivo oculto'), false);
    assert.equal(h3.includes('Otro motivo oculto'), false);

    const badgeCamp = makeEl('badge-campaigns');
    badgeCamp.classList.add('hidden');
    c3.document.getElementById = (id) => (id === 'badge-campaigns' ? badgeCamp : null);
    c3.ui.updateBadges();
    assert.equal(badgeCamp.classList.contains('hidden'), true, 'Pack ACTIVO con huecos no debe encender #badge-campaigns');

    // 4) Acción RECHAZADO_CEO sí enciende #badge-campaigns y sí muestra motivo
    c3.state.data.companies['CO-A01'].marketingCampaigns[0].executedActions.push({
        id: 'A3', title: 'Post', status: 'RECHAZADO_CEO', feedback: 'Falta enlace'
    });
    const vp4 = makeEl('viewport');
    c3.document.createElement = (tag) => makeEl(tag);
    c3.ui.viewCampaigns(vp4);
    assert.equal(vp4.innerHTML.includes('<span>Devuelta por el CEO</span>'), true);
    assert.equal(vp4.innerHTML.includes('Falta enlace'), true);
    c3.ui.updateBadges();
    assert.equal(badgeCamp.classList.contains('hidden'), false);
    assert.equal(badgeCamp.innerText, 1);
});

test('BLK2-HYGIENE: HUD student chip usa overflow-hidden y alt="Logo" sin texto Escudo residual en vistas clave', () => {
    const coreJs = fs.readFileSync('js/ui-core.js', 'utf8');
    assert.equal(coreJs.includes('min-w-0 overflow-hidden transition-colors'), true);
    assert.equal(coreJs.includes('alt="Logo ${this.escapeAttr(co.name || \'\')}"'), true);
    assert.equal(coreJs.includes('alt="Escudo '), false);
    assert.equal(coreJs.includes('suma hasta 2 puntos extra en la puntuación de tu Carta (IGE)'), false);
    assert.equal(coreJs.includes('en el bloque Marca (IGE)'), false);
    assert.equal(coreJs.includes('El enlace del escudo debe ser'), false);
    assert.equal(coreJs.includes('eslogan/escudo'), false);
});
