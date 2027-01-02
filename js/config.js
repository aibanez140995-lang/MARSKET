// js/config.js
// --- CONFIGURACIÓN GLOBAL, CATÁLOGO, PONDERACIONES Y CRONOGRAMA MAESTRO (v3.0.7) ---

const APP_VERSION = "3.0.7";

const SPONSOR_TIERS_DEF = Object.freeze({
    ORO: { id: 'ORO', name: 'Nivel ORO', amount: 500, points: 100, colorHex: '#FFD700', badgeClass: 'text-[#ffd700] border-[#ffd700]', emoji: '🥇' },
    PLATA: { id: 'PLATA', name: 'Nivel PLATA', amount: 400, points: 80, colorHex: '#E2E8F0', badgeClass: 'text-[#c0c0c0] border-[#c0c0c0]', emoji: '🥈' },
    BRONCE: { id: 'BRONCE', name: 'Nivel BRONCE', amount: 250, points: 55, colorHex: '#CD7F32', badgeClass: 'text-[#cd7f32] border-[#cd7f32]', emoji: '🥉' },
    COBRE: { id: 'COBRE', name: 'Nivel COBRE', amount: 150, points: 35, colorHex: '#E04F33', badgeClass: 'text-[#e04f33] border-[#e04f33]', emoji: '🔶' },
    COLABORADOR: { id: 'COLABORADOR', name: 'Nivel COLABORADOR', amount: 100, points: 20, colorHex: '#00F0FF', badgeClass: 'text-mars-cyan border-mars-cyan', emoji: '🤝' }
});

const FEATURE_FLAGS_DEFAULT = Object.freeze({
    medals: 'off',
    cards: 'off',
    league: 'off',
    brent: 'off',
    duels: 'off',
    stockMarket: 'off'
});

const STOCK_MARKET_CONFIG_DEFAULT = Object.freeze({
    engine: 'mixed',
    demandWeightPct: 15,
    demandCapPct: 2.0,
    selfInvestPolicy: 'forbid',
    diversificationCapPct: 40,
    supplyMode: 'unlimited',
    supplyTotalShares: 1000,
    duelScale: 'zerosum',
    feePct: 1.0,
    minBuysForRanking: 2,
    minInvestedUsdForRanking: 500
});

const DUEL_GROUP_SIZE = 8;

const DUEL_CHALLENGES_CATALOG = Object.freeze([
    Object.freeze({
        id: 'f3_flights',
        icon: '🚀',
        title: 'Vuelos F3 verificados',
        shortLabel: 'Vuelos F3',
        rule: '+1 pt por cada vuelo nuevo verificado de Fase III con vídeo Drive único (máx. +2 pt).',
        maxPts: 2
    }),
    Object.freeze({
        id: 'eff_boost',
        icon: '📈',
        title: 'Salto de Eficiencia E',
        shortLabel: 'Salto E',
        rule: '+2 pt si mejoras tu mejor eficiencia verificada E un ≥ 10 % (o logras E ≥ 15 en tu 1.er vuelo).',
        maxPts: 2
    }),
    Object.freeze({
        id: 'b2b_trade',
        icon: '♻️',
        title: 'Operación B2B',
        shortLabel: 'B2B ≥10 €v',
        rule: '+2 pt por cerrar al menos 1 compraventa B2B válida (≥ 10 €v) en Aduana.',
        maxPts: 2
    }),
    Object.freeze({
        id: 'deliverables_on_time',
        icon: '📄',
        title: 'Entregables en plazo (F3/F4)',
        shortLabel: 'Entregas en plazo',
        rule: '+1 pt por cada entregable nuevo de F3 o F4 entregado al Claustro en plazo y sin devolución (máx. +2 pt).',
        maxPts: 2
    }),
    Object.freeze({
        id: 'mkt_or_orbita',
        icon: '📣',
        title: 'Marketing u Órbita.',
        shortLabel: 'MKT / Órbita',
        rule: '+2 pt por lograr al menos 1 acción de Marketing aprobada o 1 publicación nueva en Órbita.',
        maxPts: 2
    }),
    Object.freeze({
        id: 'ai_prompts',
        icon: '🤖',
        title: 'Bitácora IA validada',
        shortLabel: 'IA validada',
        rule: '+1 pt por cada ficha nueva de uso ético de IA validada con enlace Drive único (máx. +2 pt).',
        maxPts: 2
    }),
    Object.freeze({
        id: 'finance_discipline',
        icon: '💰',
        title: 'Disciplina Financiera',
        shortLabel: 'Disciplina €v',
        rule: '+2 pt si mantienes saldo libre > 0 €v, 0 sanciones AEE nuevas y actividad verificada en la ventana.',
        maxPts: 2
    }),
    Object.freeze({
        id: 'workshop_ops',
        icon: '🛠️',
        title: 'Actividad de Taller (DOC_10)',
        shortLabel: 'Taller / Órdenes',
        rule: '+2 pt por registrar al menos 1 nueva iteración en Hoja de Taller o ejecutar 1 compra sin rechazos.',
        maxPts: 2
    })
]);

const DUEL_CHALLENGE_PRESETS = Object.freeze({
    engineering: Object.freeze({ id: 'engineering', label: 'Ingeniería', icon: '🚀', ids: Object.freeze(['f3_flights', 'eff_boost']) }),
    commercial: Object.freeze({ id: 'commercial', label: 'Comercial', icon: '♻️', ids: Object.freeze(['b2b_trade', 'deliverables_on_time']) }),
    final_sprint: Object.freeze({ id: 'final_sprint', label: 'Sprint Final', icon: '📣', ids: Object.freeze(['mkt_or_orbita', 'deliverables_on_time']) })
});

const DUEL_WINDOWS_DEFAULT = Object.freeze([
    Object.freeze({
        id: 'w1',
        label: 'Ventana 1 · Desafío de Ingeniería y Taller',
        themeKey: 'engineering',
        bonusChallengeIds: Object.freeze(['f3_flights', 'eff_boost']),
        opensAt: '2027-02-15T08:00',
        endsAt: '2027-03-01T23:59',
        optional: false,
        enabled: true
    }),
    Object.freeze({
        id: 'w2',
        label: 'Ventana 2 · Desafío Comercial y de Gestión',
        themeKey: 'commercial',
        bonusChallengeIds: Object.freeze(['b2b_trade', 'deliverables_on_time']),
        opensAt: '2027-03-15T08:00',
        endsAt: '2027-03-31T23:59',
        optional: false,
        enabled: true
    }),
    Object.freeze({
        id: 'w3',
        label: 'Ventana 3 · Sprint Rumbo a la Final',
        themeKey: 'final_sprint',
        bonusChallengeIds: Object.freeze(['mkt_or_orbita', 'deliverables_on_time']),
        opensAt: '2027-04-15T08:00',
        endsAt: '2027-04-30T23:59',
        optional: true,
        enabled: false
    })
]);

const DUEL_REWARDS_DEF = Object.freeze({
    prizeEurV: Object.freeze([60, 40, 25, 15, 0, 0, 0, 0]),
    stockDeltaPct: Object.freeze([6, 4, 2, 1, 0, 0, -2, -4]),
    movement: Object.freeze(['UP', 'UP', 'STAY', 'STAY', 'STAY', 'STAY', 'DOWN', 'DOWN'])
});

const DUEL_BONUS_RULES = Object.freeze({
    maxBonusPts: 4,
    minB2bPriceEurV: 10,
    minEfficiencyDeltaPct: 10,
    firstFlightMinE: 15,
    f3DeliverableKeys: Object.freeze(['hoja_taller_fyq', 'flightDiary_f3', 'brandIdentity_apr', 'businessModelDoc', 'lenReportage', 'balanceSheet']),
    f4DeliverableKeys: Object.freeze(['technicalReport', 'businessModelCanvas', 'decisionDiary_apr', 'investorDossier', 'lenNews', 'incomeStatement'])
});

const FLIGHT_QUOTAS_DEF = Object.freeze({
    II: Object.freeze({ min: 3, max: 10 }),
    III: Object.freeze({ min: 2, max: 6 })
});

const DEFAULT_LEAGUE_WEIGHTS = Object.freeze({
    tech: 25,
    econ: 20,
    academic: 20,
    brand: 15,
    culture: 20,
    sanctionCap: 15,
    techFloorH: 8000,
    techFloorE: 20,
    techFlightsTarget: 3
});

const ACHIEVEMENTS_DEF = Object.freeze([
    // 1. Medallas por Rol (21 logros — 4 CEO, 4 TEC, 4 FIN, 4 OPS, 5 MKT; descripciones exactas servidas por backend al desbloquear)
    { code: 'CEO_01', dept: 'CEO', roleBonusDept: 'CEO', category: 'ROL', name: 'Puntualidad Suiza', desc: 'Logro de departamento desbloqueable en el simulador.', hint: 'El reloj del control de misión nunca espera; algunos siempre llegan antes del silencio.', icon: 'assets/medals/CEO_01.svg', repeatable: true, stealable: false, requiresFeature: null },
    { code: 'CEO_02', dept: 'CEO', roleBonusDept: 'CEO', category: 'ROL', name: 'Desbloqueo Ejecutivo (HR)', desc: 'Logro de departamento desbloqueable en el simulador.', hint: 'Cuando una pieza invisible chirría dentro de la cabina, solo quien sabe escuchar evita que se pare el motor.', icon: 'assets/medals/CEO_02.svg', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'CEO_03', dept: 'CEO', roleBonusDept: 'CEO', category: 'ROL', name: 'Sello de Calidad', desc: 'Logro de departamento desbloqueable en el simulador.', hint: 'El mejor filtro no está al final del viaje, sino en la puerta de salida.', icon: 'assets/medals/CEO_03.svg', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'CEO_04', dept: 'CEO', roleBonusDept: 'CEO', category: 'ROL', name: 'Toque de Campana (IPO)', desc: 'Logro de departamento desbloqueable en el simulador.', hint: 'Solo unas pocas naves hacen ruido de verdad el día que estrenan bandera.', icon: 'assets/medals/CEO_04.svg', repeatable: false, stealable: false, requiresFeature: 'stockMarket' },
    { code: 'TEC_01', dept: 'TEC', roleBonusDept: 'TEC', category: 'ROL', name: 'Cero Peso Muerto', desc: 'Logro de departamento desbloqueable en el simulador.', hint: 'En órbita, cada gramo que no empuja estorba.', icon: 'assets/medals/TEC_01.svg', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'TEC_02', dept: 'TEC', roleBonusDept: 'TEC', category: 'ROL', name: 'Cazador de Chollos B2B', desc: 'Logro de departamento desbloqueable en el simulador.', hint: 'Lo que sobra en otro hangar puede ser el corazón de tu nave.', icon: 'assets/medals/TEC_02.svg', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'TEC_03', dept: 'TEC', roleBonusDept: 'TEC', category: 'ROL', name: 'Laboratorio Secreto', desc: 'Logro de departamento desbloqueable en el simulador.', hint: 'Los mejores ingenieros miran más allá de la lista oficial.', icon: 'assets/medals/TEC_03.svg', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'TEC_04', dept: 'TEC', roleBonusDept: 'TEC', category: 'ROL', name: 'Plano Maestro', desc: 'Logro de departamento desbloqueable en el simulador.', hint: 'Antes de pedir permiso para cruzar el cielo, el boceto de la nave debe brillar sin tachones.', icon: 'assets/medals/TEC_04.svg', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'FIN_01', dept: 'FIN', roleBonusDept: 'FIN', category: 'ROL', name: 'Tiburón del Brent y Ofertas', desc: 'Logro de departamento desbloqueable en el simulador.', hint: 'Las mareas suben y bajan; el estratega espera a que baje el agua antes de zarpar.', icon: 'assets/medals/FIN_01.svg', repeatable: false, stealable: false, requiresFeature: 'brent' },
    { code: 'FIN_02', dept: 'FIN', roleBonusDept: 'FIN', category: 'ROL', name: 'Dividendo Estelar', desc: 'Logro de departamento desbloqueable en el simulador.', hint: 'A veces, mirar desde lo alto hace llover combustible en la caja.', icon: 'assets/medals/FIN_02.svg', repeatable: true, stealable: false, requiresFeature: 'league' },
    { code: 'FIN_03', dept: 'FIN', roleBonusDept: 'FIN', category: 'ROL', name: 'Cuentas Claras', desc: 'Logro de departamento desbloqueable en el simulador.', hint: 'Dos travesías seguidas con la brújula contable sin manchas ni correcciones demuestran quién manda en la caja.', icon: 'assets/medals/FIN_03.svg', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'FIN_04', dept: 'FIN', roleBonusDept: 'FIN', category: 'ROL', name: 'Reserva Estratégica', desc: 'Logro de departamento desbloqueable en el simulador.', hint: 'Quien guarda oxígeno de sobra tras cruzar la tormenta puede mirar al siguiente tramo sin vértigo.', icon: 'assets/medals/FIN_04.svg', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'OPS_01', dept: 'OPS', roleBonusDept: 'OPS', category: 'ROL', name: 'Francotirador Trigonométrico', desc: 'Logro de departamento desbloqueable en el simulador.', hint: 'Dos ojos bien calibrados ven la misma estrella desde esquinas distintas.', icon: 'assets/medals/OPS_01.svg', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'OPS_02', dept: 'OPS', roleBonusDept: 'OPS', category: 'ROL', name: 'Cadena de Montaje', desc: 'Logro de departamento desbloqueable en el simulador.', hint: 'Del muelle al taller sin polvo en las estanterías: el ritmo es media victoria.', icon: 'assets/medals/OPS_02.svg', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'OPS_03', dept: 'OPS', roleBonusDept: 'OPS', category: 'ROL', name: '¿Eres humano o IA?', desc: 'Logro de departamento desbloqueable en el simulador.', hint: 'Una máquina responde rápido, pero solo una mente crítica sabe si dice la verdad.', icon: 'assets/medals/OPS_03.svg', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'OPS_04', dept: 'OPS', roleBonusDept: 'OPS', category: 'ROL', name: 'Diario de Hangar', desc: 'Logro de departamento desbloqueable en el simulador.', hint: 'Cada ajuste que pasa de mano en mano entre planos y tornillos prepara el despegue perfecto.', icon: 'assets/medals/OPS_04.svg', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'MKT_01', dept: 'MKT', roleBonusDept: 'MKT', category: 'ROL', name: 'Ronda de Financiación', desc: 'Logro de departamento desbloqueable en el simulador.', hint: 'Un buen relato convence a terceros de apostar por tu bandera.', icon: 'assets/medals/MKT_01.svg', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'MKT_02', dept: 'MKT', roleBonusDept: 'MKT', category: 'ROL', name: 'Impacto Supernova', desc: 'Logro de departamento desbloqueable en el simulador.', hint: 'No basta con encender una chispa: hay que hacer que se vea desde otra galaxia.', icon: 'assets/medals/MKT_02.svg', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'MKT_03', dept: 'MKT', roleBonusDept: 'MKT', category: 'ROL', name: 'Imán de Inversores', desc: 'Logro de departamento desbloqueable en el simulador.', hint: 'Antes del último despegue, las gradas ya tienen a su favorito.', icon: 'assets/medals/MKT_03.svg', repeatable: false, stealable: false, requiresFeature: 'quiniela' },
    { code: 'MKT_04', dept: 'MKT', roleBonusDept: 'MKT', category: 'ROL', name: 'Portada en Órbita.', desc: 'Logro de departamento desbloqueable en el simulador.', hint: 'Quien sabe contar su historia acaba impreso en tinta negra.', icon: 'assets/medals/MKT_04.svg', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'MKT_05', dept: 'MKT', roleBonusDept: 'MKT', category: 'ROL', name: 'Identidad Estelar', desc: 'Logro de departamento desbloqueable en el simulador.', hint: 'Primero se lanza el lema al cosmos; luego, la Agencia estampa el escudo definitivo en el fuselaje.', icon: 'assets/medals/MKT_05.svg', repeatable: false, stealable: false, requiresFeature: null },

    // 2. Logros Globales de Ecosistema y Fases (13 logros de equipo)
    { code: 'GLB_01', dept: 'GLB', roleBonusDept: null, category: 'GLOBAL', name: 'Primer Encendido', desc: 'Logro global desbloqueable durante la misión.', hint: 'La teoría pesa cero hasta que despega del suelo por primera vez.', icon: 'assets/medals/GLB_01.svg', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'GLB_02', dept: 'GLB', roleBonusDept: null, category: 'GLOBAL', name: 'Salto de Troposfera (10 m)', desc: 'Logro global desbloqueable durante la misión.', hint: 'El primer escalón del cielo parece lejos hasta que lo miras desde arriba.', icon: 'assets/medals/GLB_02.svg', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'GLB_03', dept: 'GLB', roleBonusDept: null, category: 'GLOBAL', name: 'Vuelo Estratosférico (20 m)', desc: 'Logro global desbloqueable durante la misión.', hint: 'A mitad de camino hacia las nubes solo llegan las naves que no tiemblan.', icon: 'assets/medals/GLB_03.svg', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'GLB_04', dept: 'GLB', roleBonusDept: null, category: 'GLOBAL', name: 'Frontera Kármán (35 m)', desc: 'Logro global desbloqueable durante la misión.', hint: 'Donde el aire empieza a escasear, solo sobreviven los diseños casi perfectos.', icon: 'assets/medals/GLB_04.svg', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'GLB_05', dept: 'GLB', roleBonusDept: null, category: 'GLOBAL', name: 'Récord Jove · Mayo 2026 (38 m)', desc: 'Logro global desbloqueable durante la misión.', hint: 'Una vieja marca grabada en la historia del proyecto espera a quien se atreva a desafiarla.', icon: 'assets/medals/GLB_05.webp', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'GLB_06', dept: 'GLB', roleBonusDept: null, category: 'GLOBAL', name: 'Eficiencia Orbital', desc: 'Logro global desbloqueable durante la misión.', hint: 'Llegar lejos con mucho es fuerza; llegar lejos con poco es ciencia.', icon: 'assets/medals/GLB_06.svg', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'GLB_07', dept: 'GLB', roleBonusDept: null, category: 'GLOBAL', name: 'Superviviente del Evento AEE', desc: 'Logro global desbloqueable durante la misión.', hint: 'Cuando sople tormenta solar en la economía, aguantar el timón tendrá recompensa.', icon: 'assets/medals/GLB_07.svg', repeatable: false, stealable: false, requiresFeature: 'marketEvents' },
    { code: 'GLB_08', dept: 'GLB', roleBonusDept: null, category: 'GLOBAL', name: 'Liquidez Activa', desc: 'Logro global desbloqueable durante la misión.', hint: 'Ninguna nave vuela si se queda sin oxígeno en los depósitos.', icon: 'assets/medals/GLB_08.svg', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'GLB_09', dept: 'GLB', roleBonusDept: null, category: 'GLOBAL', name: 'Unicornio de Aula (IPO)', desc: 'Logro global desbloqueable durante la misión.', hint: 'Existen criaturas mitológicas que aparecen volando muy por encima del pelotón.', icon: 'assets/medals/GLB_09.webp', repeatable: false, stealable: false, requiresFeature: 'stockMarket' },
    { code: 'GLB_10', dept: 'GLB', roleBonusDept: null, category: 'GLOBAL', name: 'Línea de Vida Completa', desc: 'Logro global desbloqueable durante la misión.', hint: 'Palabra dada, palabra cumplida: ni una sola promesa rota en todo el viaje.', icon: 'assets/medals/GLB_10.svg', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'GLB_11', dept: 'GLB', roleBonusDept: null, category: 'GLOBAL', name: 'Sinergia Departamental', desc: 'Logro global desbloqueable durante la misión.', hint: 'Cinco instrumentos afinados suenan distinto a cinco solistas.', icon: 'assets/medals/GLB_11.svg', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'GLB_12', dept: 'GLB', roleBonusDept: null, category: 'GLOBAL', name: 'Billete a la Final', desc: 'Logro global desbloqueable durante la misión.', hint: 'De cada hangar solo despega un elegido hacia la cita de mayo.', icon: 'assets/medals/GLB_12.webp', repeatable: false, stealable: false, requiresFeature: 'final' },
    { code: 'GLB_13', dept: 'GLB', roleBonusDept: null, category: 'GLOBAL', name: 'Leyenda MarsKet Gold', desc: 'Logro global desbloqueable durante la misión.', hint: 'Al final del mapa solo hay un trono dorado.', icon: 'assets/medals/GLB_13.webp', repeatable: false, stealable: false, requiresFeature: 'final' },

    // 3. Logros Exclusivos y Competitivos (7 logros)
    { code: 'EXC_01', dept: 'EXC', roleBonusDept: null, category: 'EXCLUSIVO', name: 'Primer Contacto (First Flight)', desc: 'Logro competitivo de promoción.', hint: 'La huella del pionero solo se puede pisar una vez.', icon: 'assets/medals/EXC_01.webp', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'EXC_02', dept: 'EXC', roleBonusDept: null, category: 'EXCLUSIVO', name: 'Monopolio del Récord (King of the Hill)', desc: 'Logro competitivo robable de promoción.', hint: 'La corona más codiciada cambia de dueño en cuanto alguien apunta más alto.', icon: 'assets/medals/EXC_02.webp', repeatable: false, stealable: true, requiresFeature: null },
    { code: 'EXC_03', dept: 'EXC', roleBonusDept: null, category: 'EXCLUSIVO', name: 'Ingeniero de Reacción Exprés', desc: 'Logro competitivo de clase.', hint: 'En cada aula, una sola fórmula reina sobre las demás.', icon: 'assets/medals/EXC_03.webp', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'EXC_04', dept: 'EXC', roleBonusDept: null, category: 'EXCLUSIVO', name: 'Edición Especial (Portada n.º 1)', desc: 'Logro competitivo de promoción.', hint: 'Solo un titular merece abrir la primera página de toda la promoción.', icon: 'assets/medals/EXC_04.webp', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'EXC_05', dept: 'EXC', roleBonusDept: null, category: 'EXCLUSIVO', name: 'Oro Olimpo', desc: 'Logro exclusivo de excelencia.', hint: 'Una cumbre reservada a quienes no bajan el nivel en ningún frente.', icon: 'assets/medals/EXC_05.webp', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'EXC_06', dept: 'EXC', roleBonusDept: null, category: 'EXCLUSIVO', name: 'Corona de los Duelos', desc: 'Logro competitivo robable de promoción.', hint: 'Quien encadena más victorias cara a cara hereda la corona de toda la flota.', icon: 'assets/medals/EXC_06.jpg', repeatable: false, stealable: true, requiresFeature: 'duels' },
    { code: 'EXC_07', dept: 'EXC', roleBonusDept: null, category: 'EXCLUSIVO', name: 'Trono de División 1', desc: 'Logro competitivo robable de élite.', hint: 'Solo quien reina en la cima de la Primera División conserva este trono.', icon: 'assets/medals/EXC_07.jpg', repeatable: false, stealable: true, requiresFeature: 'duels' },

    // 4. Logros Secretos ??? (6 logros ocultos)
    { code: 'SEC_01', dept: 'SEC', roleBonusDept: null, category: 'SECRETO', name: '¿Qué hace este botón?', desc: 'Logro secreto (???) desbloqueable durante el curso.', hint: 'Expediente clasificado por la AEE · Sin pistas disponibles. Solo el curso revelará su secreto.', icon: 'assets/medals/SEC_01.webp', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'SEC_02', dept: 'SEC', roleBonusDept: null, category: 'SECRETO', name: 'Resiliencia Apolo 13', desc: 'Logro secreto (???) desbloqueable durante el curso.', hint: 'Expediente clasificado por la AEE · Sin pistas disponibles. Solo el curso revelará su secreto.', icon: 'assets/medals/SEC_02.webp', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'SEC_03', dept: 'SEC', roleBonusDept: null, category: 'SECRETO', name: 'Broker de Wall Street', desc: 'Logro secreto (???) desbloqueable durante el curso.', hint: 'Expediente clasificado por la AEE · Sin pistas disponibles. Solo el curso revelará su secreto.', icon: 'assets/medals/SEC_03.webp', repeatable: false, stealable: false, requiresFeature: 'brent' },
    { code: 'SEC_04', dept: 'SEC', roleBonusDept: null, category: 'SECRETO', name: 'Equipo Sin Fisuras', desc: 'Logro secreto (???) desbloqueable durante el curso.', hint: 'Expediente clasificado por la AEE · Sin pistas disponibles. Solo el curso revelará su secreto.', icon: 'assets/medals/SEC_04.webp', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'SEC_05', dept: 'SEC', roleBonusDept: null, category: 'SECRETO', name: 'Búho Orbital', desc: 'Logro secreto (???) desbloqueable durante el curso.', hint: 'Expediente clasificado por la AEE · Sin pistas disponibles. Solo el curso revelará su secreto.', icon: 'assets/medals/SEC_05.webp', repeatable: false, stealable: false, requiresFeature: null },
    { code: 'SEC_06', dept: 'SEC', roleBonusDept: null, category: 'SECRETO', name: 'A quien madruga, Dios le ayuda', desc: 'Logro secreto (???) desbloqueable durante el curso.', hint: 'Expediente clasificado por la AEE · Sin pistas disponibles. Solo el curso revelará su secreto.', icon: 'assets/medals/SEC_06.webp', repeatable: false, stealable: false, requiresFeature: null }
]);

const CONTEST_CLASSES = Object.freeze(['A', 'B', 'C', 'D', 'E', 'F']);

const CONTEST_INSURANCE_DEF = Object.freeze({
    STANDARD: Object.freeze({
        id: 'STANDARD',
        label: 'Seguro Estándar (Doble o Nada)',
        shortLabel: '🛡️ Estándar',
        defaultPrice: 500,
        desc: 'Desbloquea un 2.º lanzamiento en Ronda 2. Si lo activas, el 1.º queda descartado irreversiblemente y solo cuenta el 2.º intento.'
    }),
    PREMIUM: Object.freeze({
        id: 'PREMIUM',
        label: 'Seguro Premium (Mejor de 2)',
        shortLabel: '⭐ Premium',
        defaultPrice: 900,
        desc: 'Desbloquea un 2.º lanzamiento en Ronda 2 y conserva automáticamente la mejor Eficiencia E entre tus 2 intentos.'
    })
});

const CONTEST_WILDCARD_SUBSTITUTE_REASONS = Object.freeze([
    Object.freeze({ id: 'AVERIA_COHETE', label: 'Avería del cohete o imposibilidad técnica' }),
    Object.freeze({ id: 'RENUNCIA_EQUIPO', label: 'Renuncia del equipo clasificado' })
]);

const CONTEST_AWARDS_DEF = Object.freeze({
    GOLD: {
        id: 'GOLD',
        podiumKey: 'first',
        title: 'Trofeo «MarsKet Gold»',
        subtitle: 'Campeón Absoluto del Concurso Final',
        roleLabel: 'CAMPEÓN ABSOLUTO',
        emoji: '🏆',
        colorHex: '#FFD700'
    },
    ROLE_AWARDS: [
        {
            id: 'CEO',
            title: 'Premio a la Excelencia en Dirección General',
            shortTitle: 'Excelencia en Dirección General',
            roleLabel: 'CEO',
            emoji: '🎖️',
            colorHex: '#00F0FF'
        },
        {
            id: 'TECNICO',
            title: 'Premio a la Innovación Técnica',
            shortTitle: 'Innovación Técnica',
            roleLabel: 'Técnico',
            emoji: '🚀',
            colorHex: '#38BDF8'
        },
        {
            id: 'FINANZAS',
            title: 'Premio a la Excelencia Financiera y Control de Costes',
            shortTitle: 'Excelencia Financiera y Control de Costes',
            roleLabel: 'Finanzas',
            emoji: '💰',
            colorHex: '#00FF66'
        },
        {
            id: 'MARKETING',
            title: 'Premio a la Mejor Estrategia de Marketing',
            shortTitle: 'Mejor Estrategia de Marketing',
            roleLabel: 'Marketing',
            emoji: '🎨',
            colorHex: '#FF0055'
        },
        {
            id: 'OPERACIONES',
            title: 'Premio a la Excelencia Operativa y Ética en IA',
            shortTitle: 'Excelencia Operativa y Ética en IA',
            roleLabel: 'Operaciones',
            emoji: '⚙️',
            colorHex: '#FFB703'
        }
    ]
});

// Registro maestro de las 11 secciones de «Órbita.» (fuente única para UI digital, state.js y Estudio A3)
const ORBITA_SECTIONS = Object.freeze([
    {
        id: 'portada',
        shortLabelEs: 'Portada',
        shortLabelEn: 'Front Page',
        titleEs: 'Portada',
        titleEn: 'Front Page',
        subtitleEs: 'Selección principal del número, lecturas destacadas y acceso al resto de secciones.',
        subtitleEn: 'Lead story, most-read digest, and highlights from every section.',
        kind: 'front',
        wireQuery: null,
        allowDrafts: false,
        iconKey: 'portada'
    },
    {
        id: 'nasa',
        shortLabelEs: 'NASA',
        shortLabelEn: 'NASA',
        titleEs: 'NASA',
        titleEn: 'NASA',
        subtitleEs: 'Misiones científicas, exploración planetaria, astronautas y observatorios de la NASA.',
        subtitleEn: 'Science missions, planetary exploration, astronauts, and NASA observatories.',
        kind: 'articles',
        wireQuery: 'nasa',
        allowDrafts: true,
        iconKey: 'nasa'
    },
    {
        id: 'lanzamientos',
        shortLabelEs: 'Lanzamientos',
        shortLabelEn: 'Launches',
        titleEs: 'Lanzamientos',
        titleEn: 'Launches',
        subtitleEs: 'Despegues orbitales, cohetes, pruebas de motores y cuentas atrás.',
        subtitleEn: 'Orbital liftoffs, launch vehicles, static fires, and countdowns.',
        kind: 'articles',
        wireQuery: 'launch',
        allowDrafts: true,
        iconKey: 'lanzamientos'
    },
    {
        id: 'tecnologia',
        shortLabelEs: 'Tecnología',
        shortLabelEn: 'Technology',
        titleEs: 'Tecnología Aeroespacial',
        titleEn: 'Aerospace Technology',
        subtitleEs: 'Satélites, comunicaciones ópticas, radar, robótica y medicina en órbita.',
        subtitleEn: 'Satellites, optical links, radar, robotics, and orbital medicine.',
        kind: 'articles',
        wireQuery: 'technology',
        allowDrafts: true,
        iconKey: 'tecnologia'
    },
    {
        id: 'industria',
        shortLabelEs: 'Industria',
        shortLabelEn: 'Industry',
        titleEs: 'Industria Aeroespacial',
        titleEn: 'Aerospace Industry',
        subtitleEs: 'Economía espacial, contratos orbitales y proveedores europeos del sector.',
        subtitleEn: 'Space economy, orbital contracts, and European aerospace suppliers.',
        kind: 'articles',
        wireQuery: 'industry',
        allowDrafts: true,
        iconKey: 'industria'
    },
    {
        id: 'marsket',
        shortLabelEs: 'MARS-KET 2.0',
        shortLabelEn: 'MARS-KET 2.0',
        titleEs: 'MARS-KET 2.0',
        titleEn: 'MARS-KET 2.0',
        subtitleEs: 'Crónicas, notas de prensa e hitos de las startups del proyecto.',
        subtitleEn: 'Dispatches, press releases, and classroom startup milestones.',
        kind: 'articles',
        wireQuery: null,
        allowDrafts: true,
        iconKey: 'marsket'
    },
    {
        id: 'quien',
        shortLabelEs: 'Quién es quién',
        shortLabelEn: "Who's Who",
        titleEs: 'Quién es quién',
        titleEn: "Who's Who",
        subtitleEs: 'Compañías y agencias aeroespaciales reales junto a las Startups Navarras del programa.',
        subtitleEn: 'Real aerospace agencies and companies alongside Navarra classroom startups.',
        kind: 'directory',
        wireQuery: null,
        allowDrafts: false,
        iconKey: 'quien'
    },
    {
        id: 'inventos',
        shortLabelEs: 'En tu casa',
        shortLabelEn: 'Space at Home',
        titleEs: 'Del espacio a tu casa',
        titleEn: 'From Space to Your Home',
        subtitleEs: 'Inventos nacidos para misiones espaciales que hoy forman parte de tu vida diaria.',
        subtitleEn: 'Inventions engineered for spaceflight that now power everyday life.',
        kind: 'articles',
        wireQuery: null,
        allowDrafts: true,
        iconKey: 'inventos'
    },
    {
        id: 'historia',
        shortLabelEs: 'Un poco de Historia',
        shortLabelEn: 'A Bit of History',
        titleEs: 'Un poco de Historia',
        titleEn: 'A Bit of History',
        subtitleEs: 'Hitos, pioneras e ingeniería histórica que construyeron la era espacial.',
        subtitleEn: 'Milestones, pioneers, and historic engineering that built the space age.',
        kind: 'articles',
        wireQuery: null,
        allowDrafts: true,
        iconKey: 'historia'
    },
    {
        id: 'juguetes',
        shortLabelEs: 'Juguetes en el espacio',
        shortLabelEn: 'Toys in Space',
        titleEs: 'Juguetes en el espacio',
        titleEn: 'Toys in Space',
        subtitleEs: 'Maquetas, LEGO espacial, cohetería educativa, Playmobil y juguetes que viajaron a órbita.',
        subtitleEn: 'Scale models, space LEGO, educational rocketry, Playmobil, and toys flown to orbit.',
        kind: 'articles',
        wireQuery: 'toys',
        allowDrafts: true,
        iconKey: 'juguetes'
    },
    {
        id: 'entrevistas',
        shortLabelEs: 'Entrevistas',
        shortLabelEn: 'Interviews',
        titleEs: 'Entrevistas',
        titleEn: 'Interviews',
        subtitleEs: 'Conversaciones y perfiles en profundidad con protagonistas de la misión.',
        subtitleEn: 'In-depth conversations and profiles from the mission.',
        kind: 'articles',
        wireQuery: null,
        allowDrafts: true,
        iconKey: 'entrevistas'
    },
    {
        id: 'hemeroteca',
        shortLabelEs: 'Hemeroteca',
        shortLabelEn: 'Archive',
        titleEs: 'Hemeroteca',
        titleEn: 'Archive',
        subtitleEs: 'Calendario mensual e historial de ediciones digitales publicadas.',
        subtitleEn: 'Monthly calendar and back catalog of published digital editions.',
        kind: 'archive',
        wireQuery: null,
        allowDrafts: false,
        iconKey: 'hemeroteca'
    }
]);

// Iconos vectoriales SVG monocromos (cero emojis dentro de «Órbita.»)
const ORBITA_ICONS = Object.freeze({
    portada: '<svg viewBox="0 0 24 24" class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v14H4z"/><path d="M8 9h8M8 13h5M8 17h8"/></svg>',
    nasa: '<svg viewBox="0 0 24 24" class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="7"/><ellipse cx="12" cy="12" rx="11" ry="4" transform="rotate(-20 12 12)"/></svg>',
    lanzamientos: '<svg viewBox="0 0 24 24" class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2c3 3 4 7 4 11l-4 3-4-3c0-4 1-8 4-11z"/><path d="M8 13l-3 3v3l3-2M16 13l3 3v3l-3-2M10 19l2 3 2-3"/></svg>',
    tecnologia: '<svg viewBox="0 0 24 24" class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="1"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/></svg>',
    industria: '<svg viewBox="0 0 24 24" class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18M4 21V9l6 4V9l6 4V4h4v17"/></svg>',
    marsket: '<svg viewBox="0 0 24 24" class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/></svg>',
    quien: '<svg viewBox="0 0 24 24" class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14c2.8.3 5 2.5 5 5.5"/></svg>',
    inventos: '<svg viewBox="0 0 24 24" class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
    historia: '<svg viewBox="0 0 24 24" class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    juguetes: '<svg viewBox="0 0 24 24" class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/></svg>',
    entrevistas: '<svg viewBox="0 0 24 24" class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="10" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/></svg>',
    hemeroteca: '<svg viewBox="0 0 24 24" class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="1"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>',
    search: '<svg viewBox="0 0 24 24" class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="17" rx="1"/><path d="M16 2v4M8 2v4M3 9h18"/></svg>',
    book: '<svg viewBox="0 0 24 24" class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z"/><path d="M20 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z"/></svg>',
    star: '<svg viewBox="0 0 24 24" class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15 9 22 9.5 16.5 14 18.5 21 12 17 5.5 21 7.5 14 2 9.5 9 9"/></svg>',
    edit: '<svg viewBox="0 0 24 24" class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>'
});

const AEE_SANCTION_ARTICLES_DEF = Object.freeze([
    {
        id: 'ART_09',
        code: 'Art. 09',
        title: 'Uso de lenguaje no profesional o vulneración del filtro léxico',
        shortTitle: 'Filtro Léxico y Tono Formal',
        desc: 'Expresiones inapropiadas o comunicaciones que no respeten el tono formal corporativo de la misión.',
        criteria: 'Falta Leve (-10 €v) o Moderada (-100 €v) según reiteración o gravedad del término empleado.',
        amounts: [-10, -100]
    },
    {
        id: 'ART_12',
        code: 'Art. 12',
        title: 'Incumplimiento de cronograma y plazos oficiales de entrega',
        shortTitle: 'Incumplimiento de Plazos',
        desc: 'Retraso en la entrega oficial de entregables curriculares (Google Drive) o en la presentación del micro-pitch.',
        scheduleBreakdown: [
            { tier: 'Leve (-10 €v)', condition: 'Retraso inferior o igual a 24 horas efectivas respecto al límite oficial de entrega.' },
            { tier: 'Moderada (-100 €v)', condition: 'Retraso de entre 24 horas y 7 días efectivos sin justificación previa validada.' },
            { tier: 'Grave (-200 €v)', condition: 'Retraso superior a 7 días efectivos (o sin entrega pasados 7 días del cierre).' }
        ],
        amounts: [-10, -100, -200]
    },
    {
        id: 'ART_12B',
        code: 'Art. 12-B',
        title: 'Documento de Google Drive inaccesible o sin permisos de lectura del centro',
        shortTitle: 'Documento Drive Inaccesible / Sin Permisos',
        desc: 'Entregar enlaces de Google Drive privados, rotos o sin permiso de lectura para «Fomento centros de enseñanza (Lector)» que impidan la revisión docente.',
        criteria: 'Leve (-10 €v), Moderada (-100 €v) o Grave (-200 €v), con posible ajuste en la nota del entregable (-0,25 a -1,00 pt).',
        amounts: [-10, -100, -200]
    },
    {
        id: 'ART_18',
        code: 'Art. 18',
        title: 'Inconsistencia o falta de justificación en la memoria técnica',
        shortTitle: 'Defecto en Memoria Técnica',
        desc: 'Presentar datos técnicos o cálculos sin justificar, omisión de unidades de medida o falta de rigor en la documentación técnica entregada.',
        criteria: 'Leve (-10 €v), Moderada (-100 €v) o Grave (-200 €v) según el impacto en la viabilidad del subsistema.',
        amounts: [-10, -100, -200]
    },
    {
        id: 'ART_24',
        code: 'Art. 24',
        title: 'Anomalía en balance o trazabilidad contable',
        shortTitle: 'Anomalía Contable',
        desc: 'Descuadre en el libro contable de Finanzas, transferencias no registradas o incurrir en saldo negativo sin autorización previa.',
        criteria: 'Moderada (-100 €v) o Grave (-200 €v) con obligación de subsanación de balance.',
        amounts: [-100, -200]
    },
    {
        id: 'ART_31',
        code: 'Art. 31',
        title: 'Falta de rigor en protocolos de seguridad técnica y de vuelo',
        shortTitle: 'Seguridad Técnica y de Vuelo',
        desc: 'Incumplimiento de las especificaciones y normativas de seguridad establecidas en la guía del proyecto aeroespacial.',
        criteria: 'Moderada (-100 €v) o Grave (-200 €v) por vulneración de parámetros de lanzamiento o carga útil.',
        amounts: [-100, -200]
    }
]);

const COMMERCIAL_SHOPS_DEF = [
  { id: 'mercadona', name: 'Mercadona' },
  { id: 'carrefour', name: 'Carrefour' },
  { id: 'eroski', name: 'Eroski' },
  { id: 'dia', name: 'Dia' },
  { id: 'ferreteria', name: 'Ferretería' },
  { id: 'bazar', name: 'Bazar' },
  { id: 'comercio_generico', name: 'Comercio genérico' },
  { id: 'casa_reciclado', name: 'Material de casa / Reciclado' }
];

const GOOGLE_DRIVE_REGEX = /^https:\/\/(docs|drive)\.google\.com\/((document|spreadsheets|presentation|file)\/(u\/\d+\/)?(d\/)?[a-zA-Z0-9_-]+(\/[a-zA-Z0-9_.-]*)*|drive\/(u\/\d+\/)?folders\/[a-zA-Z0-9_-]+|open\?id=[a-zA-Z0-9_-]+)(\?[^"'\s<>]*)?(#[^"'\s<>]*)?$/;

// Diccionario Oficial Inmutable de los 12 Modelos de Google Docs (/copy)
const OFFICIAL_DOC_TEMPLATES = Object.freeze({
    DOC_1_DENOMINACION: {
        id: 'DOC_1_DENOMINACION',
        title: 'SOLICITUD DE CAMBIO DE DENOMINACIÓN SOCIAL',
        flow: 'CEO ➔ Coordinación Docente',
        copyUrl: 'https://docs.google.com/document/d/1nm5JLGaYqZCstS7NVyeHtnN3R1KTGO1Lgt8DdpetcCI/copy'
    },
    DOC_2_INACTIVIDAD_HR: {
        id: 'DOC_2_INACTIVIDAD_HR',
        title: 'EXPEDIENTE HR: REPORTE DE INACTIVIDAD DEPARTAMENTAL',
        flow: 'Cualquier Dpto. ➔ Coordinación Docente',
        copyUrl: 'https://docs.google.com/document/d/1ZZXK7bWALAII8XjB2hXyg4aLYzgDKxrEkNMklySDk4I/copy'
    },
    DOC_4_BITACORA_IA: {
        id: 'DOC_4_BITACORA_IA',
        title: 'PLANTILLA DE PROMPT / USO DE IA',
        flow: 'Todos los Dptos. ➔ Dpto. Operaciones e IA',
        copyUrl: 'https://docs.google.com/document/d/1QDzumCcDHLWcQJlkPSaA1Q16Kj0Ff9wsHiPf_clLau8/copy'
    },
    DOC_5_BRIEF_MKT: {
        id: 'DOC_5_BRIEF_MKT',
        title: 'BRIEF CREATIVO DE CAMPAÑA Y JUSTIFICACIÓN ROI',
        flow: 'Marketing ➔ Financiero',
        copyUrl: 'https://docs.google.com/document/d/1WA1dkWqsVmuwhXf2wnCvR4xWalJGIN3pi5WRH3h4XCo/copy'
    },
    DOC_6_MOCION_ASAMBLEA: {
        id: 'DOC_6_MOCION_ASAMBLEA',
        title: 'ACTA DE MOCIÓN ASAMBLEARIA',
        flow: 'Dptos. Proponentes ➔ Todos los departamentos',
        copyUrl: 'https://docs.google.com/document/d/1K6fmTDUxH7NNHsfoCIrB9vmMzhU0N0k7ROin13D6kvo/copy'
    },
    DOC_7_B2B_DESINVERSION: {
        id: 'DOC_7_B2B_DESINVERSION',
        title: 'ADUANA DOCENTE & MERCADO B2B — MEMORIA TÉCNICA DE DESINVERSIÓN Y DECLARACIÓN DE EXCEDENTES',
        flow: 'Técnico ➔ Mercado B2B & Aduana Docente',
        copyUrl: 'https://docs.google.com/document/d/1V1amJQa0GkogTC2r8HPAJRUCVj3UlG0HIvjgHx4Csas/copy'
    },
    DOC_9_ORDEN_ADQUISICION: {
        id: 'DOC_9_ORDEN_ADQUISICION',
        title: 'ORDEN DE ADQUISICIÓN B2B (2.ª MANO) E INFORME TÉCNICO',
        flow: 'Técnico Solicitante (Mercado B2B) ➔ Finanzas ➔ Aduana Docente',
        copyUrl: 'https://docs.google.com/document/d/1WrkvVwEEi0uJ9pKNI6U2nlvRrxDbt75SU1oh6gUqM_o/copy'
    },
    DOC_10_HOJA_TALLER: {
        id: 'DOC_10_HOJA_TALLER',
        title: 'HOJA OFICIAL DE TALLER, BOM Y CONTROL DE CALIDAD [FYQ]',
        flow: 'Técnico, Operario de Taller, CEO ➔ Evaluación Docente',
        copyUrl: 'https://docs.google.com/document/d/1ehTeMTmHzY5Jl8dcVjvF-2AkfQQBNRR0tctTWdqSI1o/copy'
    },
    DOC_11_SLOGAN: {
        id: 'DOC_11_SLOGAN',
        title: 'REGISTRO MERCANTIL // SOLICITUD DE APROBACIÓN DE SLOGAN CORPORATIVO',
        flow: 'Marketing ➔ CEO ➔ Coordinación Docente',
        copyUrl: 'https://docs.google.com/document/d/1D_YeV9yiJX4Lr_yRA6fB8ew0DMCr54MYRXB0JXiDUdU/copy'
    },
    DOC_12_ACCION_MKT: {
        id: 'DOC_12_ACCION_MKT',
        title: 'FICHA TÉCNICA Y CONTROL DE ACCIÓN PUBLICITARIA',
        flow: 'Marketing ➔ CEO ➔ Lengua (LEN) o Liderazgo (LYE)',
        copyUrl: 'https://docs.google.com/document/d/18ApF6IytTExv4wGGkID1W2w0W_iXAAgw5UxuLB41Mkc/copy'
    },
    DOC_13_SOLICITUD_ID: {
        id: 'DOC_13_SOLICITUD_ID',
        title: 'SOLICITUD OFICIAL DE MATERIAL ESPECIAL I+D A COORDINACIÓN',
        flow: 'Técnico ➔ CEO ➔ Coordinación Docente',
        copyUrl: 'https://docs.google.com/document/d/1HigoiUvPfZQhMu67MR7cGyiW8XecIQlAW_29kp3LfDc/copy'
    },
    DOC_14_LICENCIA_AESA: {
        id: 'DOC_14_LICENCIA_AESA',
        title: 'SOLICITUD DE PERMISO OFICIAL DE LANZAMIENTO Y SEGURIDAD AESA',
        flow: 'CEO ➔ Claustro Docente / AESA',
        copyUrl: 'https://docs.google.com/document/d/1NZU7849Zts-fQEv4AhqbQdxrP0sAp44_PaYj2JOosOU/copy'
    },
    DOC_15_NOTA_PRENSA: {
        id: 'DOC_15_NOTA_PRENSA',
        title: 'NOTA DE PRENSA CORPORATIVA // COMUNICADO OFICIAL',
        flow: 'CEO ➔ Profesor de Lengua y Coordinación Docente',
        copyUrl: 'https://docs.google.com/document/d/1BQVeds2j0lCe4AG6N2ciYDv5XqrSxb5i3wlsyAMUm2Y/copy'
    },
    DOC_16_ACTA_COMITE: {
        id: 'DOC_16_ACTA_COMITE',
        title: 'ACTA DE COMITÉ DE DIRECCIÓN // DIARIO DE REUNIONES',
        flow: 'CEO ➔ Gobernanza y Claustro',
        copyUrl: 'https://docs.google.com/document/d/1lvpFHohpJPN-AlhU1jCLWYdx6tDYzljbTyKXcGBxmR0/copy'
    },
    DOC_17_BALANCE_FASE: {
        id: 'DOC_17_BALANCE_FASE',
        deprecated: true,
        title: 'BALANCE CONTABLE Y ESTADO FINANCIERO DE CIERRE DE FASE (Legado)',
        flow: 'Finanzas ➔ CEO / Coordinación de Economía',
        copyUrl: 'https://docs.google.com/document/d/1HigoiUvPfZQhMu67MR7cGyiW8XecIQlAW_29kp3LfDc/copy'
    }
});

const LAUNCH_LICENSE_FEE = 50;
const LAUNCH_LICENSE_RESUBMISSION_FEE = 10;
const NAME_CHANGE_FEE = 50;

const PRESS_RELEASE_PHASES = Object.freeze([
    {
        phase: 'I',
        deliverableKey: 'lenPressRelease',
        role: 'CEO',
        shortName: 'Nota de prensa',
        pieceDefinite: 'la Nota de prensa',
        pieceEn: 'Press Release',
        phaseName: 'Fase I: Fundación y Viabilidad',
        phaseCutoff: '2026-12-01T00:00',
        phaseCutoffLabel: '01/12/2026',
        deadline: '2026-12-22T23:59',
        deadlineLabel: '22/12/2026',
        title: 'Nota de prensa — Cierre Fase I',
        requiredContent: 'Presentación del concepto de cohete, capital obtenido por patrocinio y objetivos corporativos.',
        docKey: 'DOC_15_NOTA_PRENSA'
    },
    {
        phase: 'II',
        deliverableKey: 'lenAd',
        role: 'MARKETING',
        shortName: 'Anuncio publicitario',
        pieceDefinite: 'el Anuncio publicitario',
        pieceEn: 'Advertising Piece',
        phaseName: 'Fase II: I+D y Prototipado Aeroespacial',
        phaseCutoff: '2026-12-22T00:00',
        phaseCutoffLabel: '22/12/2026',
        deadline: '2027-02-15T23:59',
        deadlineLabel: '15/02/2027',
        title: 'Anuncio publicitario — Fase II (Marketing)',
        requiredContent: 'Anuncio publicitario corporativo elaborado por Marketing (con visado del CEO) sobre avances técnicos y propuesta de valor.',
        docKey: null
    },
    {
        phase: 'III',
        deliverableKey: 'lenReportage',
        role: 'CEO',
        shortName: 'Reportaje',
        pieceDefinite: 'el Reportaje',
        pieceEn: 'Feature Report',
        phaseName: 'Fase III: Producción y Finanzas B2B',
        phaseCutoff: '2027-02-15T00:00',
        phaseCutoffLabel: '15/02/2027',
        deadline: '2027-03-31T23:59',
        deadlineLabel: '31/03/2027',
        title: 'Reportaje — Cierre Fase III',
        requiredContent: 'Conclusiones de taller, dificultades de montaje superadas y preparación para el Pitch final.',
        docKey: null
    },
    {
        phase: 'IV',
        deliverableKey: 'lenNews',
        role: 'CEO',
        shortName: 'Noticia',
        pieceDefinite: 'la Noticia',
        pieceEn: 'News Article',
        phaseName: 'Fase IV: Validación Científica y Comercialización',
        phaseCutoff: '2027-04-23T00:00',
        phaseCutoffLabel: '23/04/2027',
        deadline: '2027-04-30T23:59',
        deadlineLabel: '30/04/2027',
        title: 'Noticia — Cierre Fase IV',
        requiredContent: 'Validación científica final, rendimiento de propelentes y propuesta de valor para el Gran Concurso Aeroespacial.',
        docKey: null
    }
]);

// Ventanas temporales oficiales de selección de contratos (5 días lectivos por fase)
const CONTRACTS_PHASE_WINDOWS = Object.freeze({
    'I': {
        phase: 'I',
        phaseName: 'Fase I: Fundación y Viabilidad',
        selectionStart: '2026-11-21T00:00',
        selectionEnd: '2026-11-27T23:59',
        windowLabel: '21/11/2026 – 27/11/2026 (5 días lectivos con Presupuesto Inicial entregado)',
        evalCutoff: '2026-12-15T23:59',
        evalCutoffLabel: '15/12/2026'
    },
    'II': {
        phase: 'II',
        phaseName: 'Fase II: I+D y Prototipado Aeroespacial',
        selectionStart: '2026-12-15T00:00',
        selectionEnd: '2026-12-21T23:59',
        windowLabel: '15/12/2026 – 21/12/2026 (Primeros 5 días lectivos de Fase II)',
        evalCutoff: '2027-02-15T23:59',
        evalCutoffLabel: '15/02/2027'
    },
    'III': {
        phase: 'III',
        phaseName: 'Fase III: Producción y Finanzas B2B',
        selectionStart: '2027-02-15T00:00',
        selectionEnd: '2027-02-19T23:59',
        windowLabel: '15/02/2027 – 19/02/2027 (Primeros 5 días lectivos de Fase III)',
        evalCutoff: '2027-03-31T23:59',
        evalCutoffLabel: '31/03/2027'
    },
    'IV': {
        phase: 'IV',
        phaseName: 'Fase IV: Validación Científica y Comercialización',
        selectionStart: '2027-03-31T00:00',
        selectionEnd: '2027-04-06T23:59',
        windowLabel: '31/03/2027 – 06/04/2027 (Primeros 5 días lectivos de Fase IV)',
        evalCutoff: '2027-04-23T23:59',
        evalCutoffLabel: '23/04/2027'
    }
});

// Catálogo Oficial de los 24 Contratos Comerciales y Misiones del CEO (6 por fase)
const CONTRACTS_CATALOG_DEF = Object.freeze([
    // --- FASE 1: Concepto de Negocio, Presupuesto y Captación (02/11/2026 – 15/12/2026) ---
    {
        id: 'F1-C01',
        phase: 'I',
        company: 'Siemens Energy',
        title: 'Iniciativa Aero-Eco Sostenible',
        requirements: 'Diseñar un prototipo con coste de catálogo menor o igual a 280 €v.',
        reward: 150,
        penalty: 50,
        verification: 'Validación de Hoja de Registro y Presupuesto por FyQ y Economía.',
        dept: 'TECNICO'
    },
    {
        id: 'F1-C02',
        phase: 'I',
        company: 'PLD Space',
        title: 'Fondo Semilla NewSpace DeepTech',
        requirements: 'Obtener el nivel Oro (+500 €v) o Plata (+400 €v) en el micro-pitch de patrocinio en lengua inglesa.',
        reward: 200,
        penalty: 75,
        verification: 'Rúbrica oficial de expresión oral en Inglés y LyE.',
        dept: 'CEO'
    },
    {
        id: 'F1-C03',
        phase: 'I',
        company: 'Airbus Defence and Space',
        title: 'Licitación Industrial Speed-to-Market',
        requirements: 'Registrar la Identidad Corporativa inicial completa (Logo, Misión, Visión, Valores) al menos 48 horas antes de la fecha límite oficial (antes del 13/12/2026).',
        reward: 120,
        penalty: 40,
        verification: 'Marca temporal de registro de Marketing en la app MARS-KET.',
        dept: 'MARKETING'
    },
    {
        id: 'F1-C04',
        phase: 'I',
        company: 'Microsoft Azure AI',
        title: 'Certificación de Transparencia Algorítmica',
        requirements: 'Registrar un mínimo de 4 consultas a IA completas en la Bitácora de Diciembre, con prompt, output y método explícito de contrastación teórica y empírica.',
        reward: 100,
        penalty: 50,
        verification: 'Auditoría docente de la Bitácora Central de IA (Operaciones).',
        dept: 'OPERACIONES'
    },
    {
        id: 'F1-C05',
        phase: 'I',
        company: 'Deimos Space',
        title: 'Reto de Precisión Presupuestaria Previa',
        requirements: 'Desviación inferior al 5% entre el presupuesto inicial del 20/11/2026 y los costes reales computados en el prototipo del 15/12/2026.',
        reward: 140,
        penalty: 60,
        verification: 'Comparativa de hojas de cálculo de costes en Economía.',
        dept: 'FINANZAS'
    },
    {
        id: 'F1-C06',
        phase: 'I',
        company: 'Financial Times',
        title: 'Difusión Global: Top 3 Notas de Prensa F1',
        requirements: 'La nota de prensa emitida por el CEO al cierre de la Fase 1 es seleccionada por el jurado entre las 3 mejores del curso y publicada en la edición internacional.',
        reward: 180,
        penalty: 60,
        verification: 'Selección del comité docente y publicación en el tablón oficial de MARS-KET.',
        dept: 'CEO'
    },

    // --- FASE 2: Medición Trigonométrica, Ajuste y Banco de Pruebas (15/12/2026 – 15/02/2027) ---
    {
        id: 'F2-C01',
        phase: 'II',
        company: 'Hispasat',
        title: 'Misión Telecom Apogeo 8 Metros',
        requirements: 'Alcanzar o superar los 8 metros de altura real en al menos un lanzamiento registrado en vídeo continuo y medido con goniómetro.',
        reward: 250,
        penalty: 100,
        verification: 'Altura calculada en informe de Matemáticas respaldada por metraje audiovisual.',
        dept: 'TECNICO'
    },
    {
        id: 'F2-C02',
        phase: 'II',
        company: 'GMV Aerospace',
        title: 'Triangulación Geodésica y Telemetría',
        requirements: 'Registrar un mínimo de 3 lanzamientos de prueba completos, tabulando los ángulos medidos desde dos estaciones terrestres independientes con distancia conocida.',
        reward: 200,
        penalty: 80,
        verification: 'Datos brutos y cálculos trigonométricos en informe técnico de Matemáticas.',
        dept: 'TECNICO'
    },
    {
        id: 'F2-C03',
        phase: 'II',
        company: 'DJI Technologies',
        title: 'Registro Audiovisual y Análisis Fotogramétrico',
        requirements: 'Adjuntar al informe técnico grabaciones completas en plano continuo (despegue, apogeo y aterrizaje) de al menos 2 vuelos, con análisis segundo a segundo.',
        reward: 160,
        penalty: 70,
        verification: 'Validación de enlaces de vídeo y marcas de tiempo por docente de FyQ.',
        dept: 'OPERACIONES'
    },
    {
        id: 'F2-C04',
        phase: 'II',
        company: 'SAP Enterprise',
        title: 'Control Contable y Registro de Fase II',
        requirements: 'Entregar a tiempo el Libro de registro de ingresos y gastos FII (15/02/2027) reflejando de forma exacta la inyección del patrocinio obtenido y compras sin descuadres.',
        reward: 100,
        penalty: 20,
        verification: 'Auditoría de la entrega de Economía por el profesorado.',
        dept: 'FINANZAS'
    },
    {
        id: 'F2-C05',
        phase: 'II',
        company: 'Dassault Systèmes',
        title: 'Modelado Cinemático de Vuelo',
        requirements: 'Incluir en el informe comparativo final el cálculo analítico de velocidad media de ascenso y aceleración inicial a partir del análisis del metraje de vídeo.',
        reward: 170,
        penalty: 60,
        verification: 'Parámetros complementarios evaluados en informe de Matemáticas y FyQ.',
        dept: 'TECNICO'
    },
    {
        id: 'F2-C06',
        phase: 'II',
        company: 'MIT Technology Review',
        title: 'Campaña Científica: Top 3 Anuncios Publicitarios F2',
        requirements: 'El anuncio publicitario de la Fase 2 (análisis de pruebas de vuelo y avances técnicos) es elegido entre los 3 mejores de la promoción para portada internacional.',
        reward: 200,
        penalty: 70,
        verification: 'Rúbrica de comunicación y selección en el Top 3 por el profesorado.',
        dept: 'MARKETING'
    },

    // --- FASE 3: Taller de Montaje, Balance y Modelo de Negocio (15/02/2027 – 31/03/2027) ---
    {
        id: 'F3-C01',
        phase: 'III',
        company: 'Aernnova Aerospace',
        title: 'Certificación Aeronáutica Taller Cero Defectos',
        requirements: 'Completar la Hoja de Taller conjunta justificando tolerancias mecánicas, centro de gravedad y seguridad estructural sin devoluciones del docente.',
        reward: 80,
        penalty: 20,
        verification: 'Calificación mayor o igual a 8/10 en el entregable de Taller para FyQ.',
        dept: 'TECNICO'
    },
    {
        id: 'F3-C02',
        phase: 'III',
        company: 'BBVA Spark',
        title: 'Línea de Liquidez y Solvencia Corporativa',
        requirements: 'Presentar el Libro de registro de ingresos y gastos FIII al 31/03/2027 con Fondo de Maniobra positivo y tesorería disponible superior a 650 €v libres en caja.',
        reward: 150,
        penalty: 45,
        verification: 'Cuadre contable y ratios auditados por el profesor de Economía.',
        dept: 'FINANZAS'
    },
    {
        id: 'F3-C03',
        phase: 'III',
        company: 'Wallapop PRO',
        title: 'Licitación de Logística y Economía Circular',
        requirements: 'Ingresar un mínimo de 90 €v vendiendo componentes o excedentes de stock a otras empresas de la clase mediante transferencias de la app.',
        reward: 150,
        penalty: 50,
        verification: 'Registro oficial de transferencias B2B auditadas en Aduana.',
        dept: 'TECNICO'
    },
    {
        id: 'F3-C04',
        phase: 'III',
        company: 'Wayra Telefónica',
        title: 'Programa de Escalamiento Corporativo',
        requirements: 'Entregar el Business Model Doc integrando un modelo de negocio con escalabilidad y un organigrama ejecutivo donde cada miembro haya cumplido sus misiones.',
        reward: 180,
        penalty: 60,
        verification: 'Evaluación docente de la memoria de emprendimiento en LyE.',
        dept: 'MARKETING'
    },
    {
        id: 'F3-C05',
        phase: 'III',
        company: 'Meta / Google Marketing',
        title: 'Campaña de Alto Impacto Auditada',
        requirements: 'Contratar el Pack \'Prensa Tradicional\' (300 €v) o \'Despegue Híbrido\' (375 €v) y justificar en un documento de Drive la ejecución del 100% de las acciones antes del 31/03/2027.',
        reward: 90,
        penalty: 30,
        verification: 'Aprobación de la Ficha Técnica de Campaña por el docente de LyE / Coordinación.',
        dept: 'MARKETING'
    },
    {
        id: 'F3-C06',
        phase: 'III',
        company: 'The Wall Street Journal',
        title: 'Reportaje Corporativo: Top 3 Reportajes F3',
        requirements: 'El reportaje de la Fase 3 (economía circular y preparación comercial) es elegido entre los 3 mejores para la sección global de mercados.',
        reward: 220,
        penalty: 80,
        verification: 'Selección del jurado docente evaluador de comunicación (LEN/ING).',
        dept: 'CEO'
    },

    // --- FASE 4: Validación Científica y Comercialización (31/03/2027 – 23/04/2027) ---
    {
        id: 'F4-C01',
        phase: 'IV',
        company: 'BASF Chemical',
        title: 'Optimización Estequiométrica Avanzada',
        requirements: 'Obtener una calificación superior a 8,5 en el informe técnico final de FyQ, justificando la relación molar y rendimiento de propelentes.',
        reward: 300,
        penalty: 120,
        verification: 'Nota asignada por el profesor de Física y Química en el entregable.',
        dept: 'TECNICO'
    },
    {
        id: 'F4-C02',
        phase: 'IV',
        company: 'KPMG / PwC',
        title: 'Auditoría y Cierre Económico',
        requirements: 'Obtener una calificación superior a 8,5 en el Análisis y reflexión económica presentado al profesor de Economía, justificando las desviaciones y decisiones con datos propios.',
        reward: 250,
        penalty: 100,
        verification: 'Auditoría económica y calificación oficial en Economía.',
        dept: 'FINANZAS'
    },
    {
        id: 'F4-C03',
        phase: 'IV',
        company: 'Kibo Ventures',
        title: 'Inversión Serie A para Startups Tecnológicas',
        requirements: 'Obtener al menos un 85% de la puntuación máxima en el Dossier de Inversores evaluado por Lengua Castellana y Literatura (mínimo 8,5/10).',
        reward: 280,
        penalty: 110,
        verification: 'Acta de evaluación de Lengua del documento final.',
        dept: 'MARKETING'
    },
    {
        id: 'F4-C04',
        phase: 'IV',
        company: 'Amazon Web Services (AWS)',
        title: 'Despliegue de Business Model Canvas Cuantitativo',
        requirements: 'Presentar el Canvas de Modelo de Negocio el 23/04/2027 con métricas clave cuantitativas y calificación igual o superior a 8,5/10.',
        reward: 220,
        penalty: 80,
        verification: 'Rúbrica de modelo de negocio evaluada por LyE/Economía.',
        dept: 'MARKETING'
    },
    {
        id: 'F4-C05',
        phase: 'IV',
        company: 'Apple Enterprise',
        title: 'Campaña Publicitaria de Calidad Máxima',
        requirements: 'Alcanzar una media superior a 8,5 en todas las campañas de Marketing y contenido audiovisual entregado.',
        reward: 240,
        penalty: 80,
        verification: 'Puntuación de Marketing auditada por el Coordinador.',
        dept: 'MARKETING'
    },
    {
        id: 'F4-C06',
        phase: 'IV',
        company: 'The New York Times (Science & Tech)',
        title: 'Exclusiva Aeroespacial: Top 3 Noticias F4',
        requirements: 'La noticia final de la Fase 4 es clasificada entre las 3 mejores de la promoción por el jurado del Pitch y publicada en primera plana.',
        reward: 250,
        penalty: 90,
        verification: 'Votación del jurado del Concurso Final.',
        dept: 'CEO'
    }
]);

const FINANCIAL_PHASE_BALANCES_DEF = Object.freeze([
    {
        phase: 'I',
        phaseName: 'Fase I: Fundación y Viabilidad',
        cutoffDate: '2026-12-15T23:59',
        cutoffLabel: '15/12/2026',
        windowEndLabel: '29/12/2026',
        deadlineLabel: '29/12/2026 (Corte: 15/12 + 14 días)',
        title: 'Balance Contable de Cierre — Fase I',
        desc: 'Cierre de tesorería, registro de patrocinios captados y gastos iniciales de constitución.',
        docKey: 'DOC_17_BALANCE_FASE'
    },
    {
        phase: 'II',
        phaseName: 'Fase II: I+D y Prototipado Aeroespacial',
        cutoffDate: '2027-02-15T23:59',
        cutoffLabel: '15/02/2027',
        windowEndLabel: '01/03/2027',
        deadlineLabel: '01/03/2027 (Corte: 15/02 + 14 días)',
        title: 'Balance Contable de Cierre — Fase II',
        desc: 'Inversión en prototipado, materiales I+D, tasa de licencia AESA y telemetría de costes.',
        docKey: 'DOC_17_BALANCE_FASE'
    },
    {
        phase: 'III',
        phaseName: 'Fase III: Producción y Finanzas B2B',
        cutoffDate: '2027-03-31T23:59',
        cutoffLabel: '31/03/2027',
        windowEndLabel: '14/04/2027',
        deadlineLabel: '14/04/2027 (Corte: 31/03 + 14 días)',
        title: 'Balance Contable de Cierre — Fase III',
        desc: 'Costes de taller, transacciones del mercado B2B, campañas publicitarias y Libro de registro de ingresos y gastos FIII.',
        docKey: 'DOC_17_BALANCE_FASE'
    },
    {
        phase: 'IV',
        phaseName: 'Fase IV: Validación Científica y Comercialización',
        cutoffDate: '2027-04-23T23:59',
        cutoffLabel: '23/04/2027',
        windowEndLabel: '07/05/2027',
        deadlineLabel: '07/05/2027 (Corte: 23/04 + 14 días)',
        title: 'Balance Contable de Cierre — Fase IV',
        desc: 'Liquidación final, Análisis y reflexión económica, solvencia y preparación del Pitch.',
        docKey: 'DOC_17_BALANCE_FASE'
    }
]);

const MEETING_MINUTE_SESSIONS_DEF = Object.freeze([
    { id: 'ORD_1_FASE_I', label: 'Sesión Ordinaria nº 1 — Planificación y Constitución (Fase I)' },
    { id: 'ORD_2_FASE_I', label: 'Sesión Ordinaria nº 2 — Asignación de Roles y Presupuesto (Fase I)' },
    { id: 'CIERRE_FASE_I', label: 'Sesión de Cierre de Fase I — Evaluación de Hitos y Patrocinios' },
    { id: 'ORD_3_FASE_II', label: 'Sesión Ordinaria nº 3 — Planificación de Ensayos I+D (Fase II)' },
    { id: 'ORD_4_FASE_II', label: 'Sesión Ordinaria nº 4 — Análisis Matemático y Licencia AESA (Fase II)' },
    { id: 'CIERRE_FASE_II', label: 'Sesión de Cierre de Fase II — Estado Financiero y Pruebas de Vuelo' },
    { id: 'ORD_5_FASE_III', label: 'Sesión Ordinaria nº 5 — Coordinación de Taller y Montaje (Fase III)' },
    { id: 'ORD_6_FASE_III', label: 'Sesión Ordinaria nº 6 — Negociación y Mercado B2B (Fase III)' },
    { id: 'CIERRE_FASE_III', label: 'Sesión de Cierre de Fase III — Balance de Taller y Cuentas' },
    { id: 'ORD_7_FASE_IV', label: 'Sesión Ordinaria nº 7 — Ensayo General del Pitch Final (Fase IV)' },
    { id: 'EXTRA_INTERDEPT', label: 'Sesión Extraordinaria de Coordinación Interdepartamental' },
    { id: 'EXTRA_GOBERNANZA', label: 'Sesión Extraordinaria de Mediación y Acuerdos de Gobernanza' }
]);

const NAME_CHANGE_REASONS_DEF = Object.freeze([
    { id: 'REORIENTACION_ESTRATEGICA', label: 'Reorientación estratégica y pivotaje del modelo de negocio' },
    { id: 'FUSION_DEPARTAMENTAL', label: 'Fusión o reestructuración de departamentos internos' },
    { id: 'ALINEACION_AEE', label: 'Alineación con nuevos objetivos de la misión aeroespacial AEE' },
    { id: 'MARCA_INTERNACIONAL', label: 'Homogeneización de identidad de marca y denominación internacional' },
    { id: 'ASAMBLEA_SOCIOS', label: 'Resolución aprobada por mayoría en Asamblea General de Socios' }
]);

const INACTIVITY_REASONS_DEF = Object.freeze([
    { id: 'AUSENCIA_SESIONES', label: 'Ausencia continuada o falta de conexión en sesiones de trabajo' },
    { id: 'BLOQUEO_ENTREGABLES', label: 'Bloqueo en la entrega de memorias y documentación obligatoria' },
    { id: 'FALTA_RESPUESTA_INTERNA', label: 'Falta de respuesta reiterada en canales internos de coordinación' },
    { id: 'RETRASO_PRESUPUESTO', label: 'Negativa o retraso injustificado en la aprobación de órdenes/presupuestos' },
    { id: 'INCUMPLIMIENTO_PLAZOS', label: 'Incumplimiento de los plazos establecidos en el cronograma maestro' }
]);

const BOTTLE_TYPES_DEF = Object.freeze([
    "PET 1.5L Lisa Cilíndrica",
    "PET 1.5L Acanalada Reforzada",
    "PET 2.0L Alta Capacidad",
    "PET 1.0L Estándar",
    "PET 0.5L Ligera Suborbital",
    "Fuselaje Bietapa / Empalmado"
]);

const STUDENT_SUGGESTION_TOPICS_DEF = Object.freeze([
    { id: 'TELEMETRIA_SIMULADOR', label: 'Incidencia o duda en el cálculo de telemetría y simulador' },
    { id: 'NORMATIVA_AEE', label: 'Consulta sobre normativa AEE, rúbricas o reglas de competición' },
    { id: 'DRIVE_DOCS', label: 'Problema al vincular o visualizar enlace de Google Drive / Docs' },
    { id: 'UI_ERGONOMIA', label: 'Propuesta de mejora en la interfaz o usabilidad de la plataforma' },
    { id: 'CONTABILIDAD_LEDGER', label: 'Duda sobre Libro Mayor, contabilidad o compras de materiales' },
    { id: 'BUG_SISTEMA', label: 'Reporte de error técnico o comportamiento inesperado del sistema' }
]);

const BRAND_DENIAL_REASONS_DEF = Object.freeze([
    { id: "SIMILITUD_MARCA", label: "Similitud o conflicto con marcas comerciales existentes" },
    { id: "FILTRO_LEXICO", label: "Incumplimiento del filtro léxico o valores del centro educativo" },
    { id: "DOC_11_ACCESO", label: "Modelo oficial DOC_11 en Google Drive sin permisos o inaccesible" },
    { id: "DEFICIT_ARGUMENTAL", label: "Falta de justificación estratégica o lingüística en el dossier" },
    { id: "FORMATO_INADECUADO", label: "Resolución o formato gráfico del logotipo no apto para el HUD" }
]);

const CEO_RETURN_REASONS = [
  { id: "ENLACE_INVALIDO", label: "Enlace a Google Drive inexistente o con formato incorrecto" },
  { id: "PERMISOS_BLOQUEADOS", label: "Documento sin permisos de acceso/lectura para el equipo docente" },
  { id: "PLANTILLA_INCORRECTA", label: "No se ha utilizado la plantilla oficial corporativa/curricular" },
  { id: "CHECKLIST_INCOMPLETO", label: "Faltan apartados obligatorios según la guía de la materia" },
  { id: "DISCREPANCIA_DATOS", label: "Discrepancia entre datos de la app y el documento adjunto" },
  { id: "REVISION_PENDIENTE", label: "Requiere subsanación técnica interna antes de elevar a evaluación" }
];

const WORKSHOP_INCIDENCE_REASONS = Object.freeze([
  { id: "INCOMPATIBILIDAD_PIEZAS", label: "Piezas que no encajan por tamaño o forma (incompatibilidad mecánica)" },
  { id: "FALLO_ESTRUCTURAL_PROPULSOR", label: "Fallo o debilidad en la boquilla/tobera o botella propulsora" },
  { id: "FALTA_ESTANQUEIDAD", label: "Fugas de presión o mal sellado (falta de estanqueidad)" },
  { id: "DESVIACION_CENTRO_MASAS", label: "Cohete desequilibrado: centro de gravedad o aletas torcidas" },
  { id: "BOM_DISCREPANTE", label: "Las piezas físicas en taller no coinciden con la lista BOM de Técnico" },
  { id: "RIESGO_SEGURIDAD_TALLER", label: "Riesgo de seguridad en el montaje antes de ir al banco de pruebas" }
]);

const B2B_SELL_REASONS_DEF = Object.freeze([
  "Cambio de diseño del prototipo (ya no lo necesitamos)",
  "Sobrante de unidades tras ajustar el BOM",
  "Necesitamos liquidez (€v) para otras piezas o trámites",
  "Sustituido por otro componente más eficiente",
  "Pedido duplicado o exceso de compra",
  "Material recuperado en buen estado tras pruebas"
]);

const B2B_CUSTOMS_DENIAL_REASONS_DEF = Object.freeze([
  "Posible práctica antimonopolio o acaparamiento de mercado",
  "Precio desproporcionado o fuera de valor de mercado (especulación)",
  "Indicios de colusión o traspaso de fondos encubierto entre startups",
  "Material incompatible o inadecuado por criterios técnicos o de seguridad",
  "Operación irregular, duplicada o fuera del calendario operativo",
  "No se acredita disponibilidad real o buen estado físico de la pieza"
]);

const MKT_PRINT_ONLY_REASON = "Publicar un anuncio en la edición impresa de «Órbita.»";

const MKT_PACK_REQUEST_REASONS_DEF = Object.freeze([
  "Dar a conocer nuestra marca y producto en MARS-KET",
  "Cumplir un contrato comercial o patrocinio",
  MKT_PRINT_ONLY_REASON,
  "Subir puntuación en Marca y Comunicación (IGE)",
  "Lanzar nuestra primera campaña y sumar acciones",
  "Optimizar el precio por acción (€v/acción) del pack",
  "Reforzar la visibilidad antes de cerrar fase o la final",
  "Promocionar la startup tras el prototipo o los vuelos"
]);

const MKT_PACK_REJECT_REASONS_DEF = Object.freeze([
  "Saldo insuficiente o reservado para materiales críticos de I+D",
  "El paquete supera el límite recomendable para esta fase",
  "El motivo o tipo de pack elegido no encaja ahora con el plan",
  "Conviene esperar a ingresar contrato comercial o patrocinio"
]);

const AUTHORIZED_AI_PROVIDERS = [
  "Google Gemini", "OpenAI ChatGPT", "Anthropic Claude", "Microsoft Copilot", "Perplexity AI", "DeepSeek", "Otro autorizado por Coordinación"
];

const GOVERNANCE_MOTION_TYPES = Object.freeze([
  { id: "DISCREPANCIA_DEPT", label: "[DISCREPANCIA] Discrepancia de criterio entre departamentos" },
  { id: "CONSULTA_EQUIPO", label: "[CONSULTA] Consulta general al equipo para toma de decisión" },
  { id: "PROPUESTA_ALTERNATIVA", label: "[ALTERNATIVA] Propuesta alternativa de diseño, presupuesto o enfoque" },
  { id: "MODIFICAR_HOJA_RUTA", label: "[HOJA DE RUTA] Modificación de la hoja de ruta o plazos internos" },
  { id: "IDEA_DEBATIR", label: "[IDEA A DEBATIR] Nueva propuesta o mejora para debatir en asamblea" },
  { id: "REPARTO_TAREAS", label: "[ORGANIZACIÓN] Reajuste o apoyo en el reparto de tareas interdepartamentales" },
  { id: "SOLICITUD_MEDIACION", label: "[MEDIACIÓN] Solicitud de orientación o mediación al equipo docente" }
]);

const REGULATORY_AGENCIES = {
    FYQ: "Agencia Estatal de Seguridad Aérea (AESA)",
    ECO: "Ministerio de Hacienda",
    LYE: "Comisión Nacional de los Mercados y la Competencia (CNMC)",
    LEN: "Ministerio de Justicia",
    ING: "Asuntos Internos",
    MAT: "Agencia Espacial Española (AEE)",
    COORD_MARIO: "Tribunal Supremo de la AEE",
    COORD_ALEX: "Tribunal Supremo de la AEE"
};

const GLOBAL_WEIGHTS = {
    FYQ: 0.25, LYE: 0.40, LEN: 0.15, ECO: 0.10, MAT: 0.05, ING: 0.05
};

const RUBRIC_CONFIG = {
    FYQ: { name: "Física y Química", criteria: [
        {id: 'c1', name: '1. Informe Preliminar, Boceto y Foto', weight: 0.10}, 
        {id: 'c_ws', name: '2. Hoja Oficial de Taller, BOM y Control de Calidad', weight: 0.10},
        {id: 'c2', name: '3. Informe Técnico Final Exhaustivo', weight: 0.30}, 
        {id: 'c3', name: '4. Prototipo Físico y Lanzamiento', weight: 0.30}, 
        {id: 'c4', name: '5A. Diario de Vuelo (Fase II)', weight: 0.10},
        {id: 'c5', name: '5B. Diario de Vuelo (Fase III)', weight: 0.10}
    ] },
    ECO: { name: "Economía", criteria: [
        {id: 'c2', name: 'Presupuesto inicial', weight: 0.25}, 
        {id: 'c4', name: 'Libro de registro de ingresos y gastos FII', weight: 0.25}, 
        {id: 'c3', name: 'Libro de registro de ingresos y gastos FIII', weight: 0.25}, 
        {id: 'c5', name: 'Análisis y reflexión económica', weight: 0.25}
    ] },
    LYE: { name: "Liderazgo y Emprend.", criteria: [
        {id: 'c1', name: 'Identidad y Misión Dic', weight: 0.10}, 
        {id: 'c2', name: 'Identidad y Misión Abr', weight: 0.10}, 
        {id: 'c3', name: 'Business Model Escrito', weight: 0.25}, 
        {id: 'c4', name: 'Business Model Canvas', weight: 0.15}, 
        {id: 'c5', name: 'Diario Decisiones e IA Dic', weight: 0.10}, 
        {id: 'c6', name: 'Diario Decisiones e IA Abr', weight: 0.10}, 
        {id: 'c7', name: 'Defensas Orales', weight: 0.20}
    ] },
    LEN: { name: "Lengua Castellana", criteria: [
        {id: 'c1', name: 'Pitch de Ventas (Exposición Oral)', weight: 0.50},
        {id: 'c2', name: 'Dossier de Inversores', weight: 0.40},
        {id: 'c3', name: 'Nota de prensa', weight: 0.025},
        {id: 'c4', name: 'Anuncio publicitario', weight: 0.025},
        {id: 'c5', name: 'Reportaje', weight: 0.025},
        {id: 'c6', name: 'Noticia', weight: 0.025}
    ] },
    MAT: { name: "Matemáticas", criteria: [
        {id: 'c1', name: 'Elaboración Goniómetro', weight: 0.25}, 
        {id: 'c2', name: 'Informe Dist. Conocida', weight: 0.25}, 
        {id: 'c3', name: 'Informe Dos Puntos', weight: 0.25}, 
        {id: 'c4', name: 'Informe Final', weight: 0.25}
    ] },
    ING: { name: "Inglés", criteria: [
        {id: 'c1', name: 'Expresión Oral (Presentación)', weight: 0.70}, 
        {id: 'c2', name: 'Redacciones Escritas', weight: 0.30}
    ] }
};

const LEN_GENRE_GLOBAL_SCALE = Object.freeze([
    Object.freeze({ min: 9, max: 10, label: '9 – 10 pts', text: 'Listo para publicar / difundir sin cambios' }),
    Object.freeze({ min: 7, max: 8.99, label: '7 – 8,5 pts', text: 'Buen trabajo; pequeños ajustes de estilo' }),
    Object.freeze({ min: 5, max: 6.99, label: '5 – 6,5 pts', text: 'Aprobado justo; revisar estructura o tono' }),
    Object.freeze({ min: 0, max: 4.99, label: '< 5 pts', text: 'Rehacer siguiendo la plantilla del género' })
]);

const LEN_GENRE_COMMON_ITEMS = [
    {
        id: "c_struct",
        section: "PARTE 1 · CRITERIOS COMUNES (HASTA 5 PT)",
        title: "1. Estructura y orden",
        weightPct: 12.5,
        isBonus: false,
        inputMode: "points",
        maxPoints: 1.25,
        customLevels: [
            { key: "l1", label: "Mejorable", pts: 0.25, desc: "Texto en bloque, sin jerarquía clara o faltan partes esenciales del formato." },
            { key: "l2", label: "Bien", pts: 0.75, desc: "Mantiene el orden general, aunque algún párrafo es demasiado largo o desordenado." },
            { key: "l4", label: "Excelente", pts: 1.25, desc: "Estructura clara, lógica y visualmente limpia (párrafos breves de 3-4 líneas)." }
        ],
        levels: {
            l1: "Texto en bloque, sin jerarquía clara o faltan partes esenciales del formato.",
            l2: "Mantiene el orden general, aunque algún párrafo es demasiado largo o desordenado.",
            l3: "",
            l4: "Estructura clara, lógica y visualmente limpia (párrafos breves de 3-4 líneas)."
        }
    },
    {
        id: "c_clarity",
        section: "PARTE 1 · CRITERIOS COMUNES (HASTA 5 PT)",
        title: "2. Claridad y estilo",
        weightPct: 12.5,
        isBonus: false,
        inputMode: "points",
        maxPoints: 1.25,
        customLevels: [
            { key: "l1", label: "Mejorable", pts: 0.25, desc: "Redacción confusa, ambigua o con un tono totalmente erróneo para el género." },
            { key: "l2", label: "Bien", pts: 0.75, desc: "Se entiende bien, pero abusa de jerga técnica sin explicar o pierde el tono adecuado en algún tramo." },
            { key: "l4", label: "Excelente", pts: 1.25, desc: "Redacción fluida, directa y perfectamente adaptada al público y al tono del formato." }
        ],
        levels: {
            l1: "Redacción confusa, ambigua o con un tono totalmente erróneo para el género.",
            l2: "Se entiende bien, pero abusa de jerga técnica sin explicar o pierde el tono adecuado en algún tramo.",
            l3: "",
            l4: "Redacción fluida, directa y perfectamente adaptada al público y al tono del formato."
        }
    },
    {
        id: "c_headline",
        section: "PARTE 1 · CRITERIOS COMUNES (HASTA 5 PT)",
        title: "3. Titular / Gancho",
        weightPct: 12.5,
        isBonus: false,
        inputMode: "points",
        maxPoints: 1.25,
        customLevels: [
            { key: "l1", label: "Mejorable", pts: 0.25, desc: "No refleja el contenido, es demasiado extenso o carece de interés." },
            { key: "l2", label: "Bien", pts: 0.75, desc: "Cumple su función informativa o comercial, pero es algo largo o poco llamativo." },
            { key: "l4", label: "Excelente", pts: 1.25, desc: "Breve, atractivo y resume la idea principal con fuerza (usa verbos de acción o gancho claro)." }
        ],
        levels: {
            l1: "No refleja el contenido, es demasiado extenso o carece de interés.",
            l2: "Cumple su función informativa o comercial, pero es algo largo o poco llamativo.",
            l3: "",
            l4: "Breve, atractivo y resume la idea principal con fuerza (usa verbos de acción o gancho claro)."
        }
    },
    {
        id: "c_ortho",
        section: "PARTE 1 · CRITERIOS COMUNES (HASTA 5 PT)",
        title: "4. Ortografía y gramática",
        weightPct: 12.5,
        isBonus: false,
        inputMode: "points",
        maxPoints: 1.25,
        customLevels: [
            { key: "l1", label: "Mejorable", pts: 0.25, desc: "Presenta múltiples faltas de ortografía, errores gramaticales o mala puntuación." },
            { key: "l2", label: "Bien", pts: 0.75, desc: "Contiene 1 o 2 errores leves de puntuación o tildes que no impiden la lectura." },
            { key: "l4", label: "Excelente", pts: 1.25, desc: "Sin faltas de ortografía, puntuación impecable y uso correcto de comillas o recursos gráficos." }
        ],
        levels: {
            l1: "Presenta múltiples faltas de ortografía, errores gramaticales o mala puntuación.",
            l2: "Contiene 1 o 2 errores leves de puntuación o tildes que no impiden la lectura.",
            l3: "",
            l4: "Sin faltas de ortografía, puntuación impecable y uso correcto de comillas o recursos gráficos."
        }
    }
];

function buildLenGenreRubricPreset(title, formatUpper, blockATitle, blockADesc, blockBTitle, blockBDesc) {
    const part2Section = `PARTE 2 · CRITERIOS ESPECÍFICOS: ${formatUpper} (HASTA 5 PT)`;
    return {
        version: 1,
        title,
        globalScale: LEN_GENRE_GLOBAL_SCALE.map(s => ({ ...s })),
        items: [
            ...JSON.parse(JSON.stringify(LEN_GENRE_COMMON_ITEMS)),
            {
                id: "b_a",
                section: part2Section,
                title: blockATitle,
                weightPct: 25,
                isBonus: false,
                inputMode: "points",
                maxPoints: 2.5,
                description: blockADesc,
                quickPoints: [0, 0.5, 1, 1.5, 2, 2.5],
                levels: { l1: "", l2: "", l3: "", l4: "" }
            },
            {
                id: "b_b",
                section: part2Section,
                title: blockBTitle,
                weightPct: 25,
                isBonus: false,
                inputMode: "points",
                maxPoints: 2.5,
                description: blockBDesc,
                quickPoints: [0, 0.5, 1, 1.5, 2, 2.5],
                levels: { l1: "", l2: "", l3: "", l4: "" }
            }
        ]
    };
}

// Rúbricas Estructuradas Oficiales por Defecto (4 tramos 0-5, 5-7, 7-9, 9-10 + soporte Bonus)
const STRUCTURED_RUBRICS_PRESETS = {
    "ECO:c2": {
        version: 1,
        title: "Rúbrica — Presupuesto inicial (ECO)",
        items: [
            {
                id: "b1",
                title: "Bloque Técnico completo",
                weightPct: 25,
                isBonus: false,
                levels: {
                    l1: "Falta el bloque técnico o está muy incompleto / sin coherencia con el cohete.",
                    l2: "Incluye materiales principales pero faltan cantidades, costes o conceptos clave.",
                    l3: "Bloque técnico completo y coherente con leves ajustes de detalle.",
                    l4: "Bloque técnico exhaustivo, desglosado al detalle y 100% coherente con el diseño."
                }
            },
            {
                id: "b2",
                title: "Bloque de ingresos por patrocinio y gastos de campaña bien hecho",
                weightPct: 25,
                isBonus: false,
                levels: {
                    l1: "No diferencia ingresos y gastos de campaña o contiene errores graves de cálculo.",
                    l2: "Recoge patrocinios y campaña de forma básica con algún desajuste.",
                    l3: "Ingresos por patrocinio y gastos de marketing bien planteados y equilibrados.",
                    l4: "Cálculo impecable de patrocinios, campañas y relación coste-retorno."
                }
            },
            {
                id: "b3",
                title: "Bloque de sanciones",
                weightPct: 25,
                isBonus: false,
                levels: {
                    l1: "No contempla el bloque de sanciones o está vacío.",
                    l2: "Incluye el apartado pero con importes o previsiones incompletas.",
                    l3: "Bloque de sanciones correctamente incorporado y estimado.",
                    l4: "Bloque de sanciones completo, realista y bien integrado en la previsión financiera."
                }
            },
            {
                id: "b4",
                title: "% de gasto de cada bloque",
                weightPct: 25,
                isBonus: false,
                levels: {
                    l1: "No calcula los porcentajes de gasto por bloque o los cálculos son erróneos.",
                    l2: "Calcula algunos porcentajes pero no suman el 100% o tienen errores parciales.",
                    l3: "Porcentajes por bloque correctos y claros con fórmula propia.",
                    l4: "Cálculo exacto del % de cada bloque (suma 100%) con presentación clara y ordenada."
                }
            },
            {
                id: "bonus1",
                title: "Gráfico de quesitos (Extra)",
                weightPct: 0,
                isBonus: true,
                bonusMaxPts: 1,
                levels: {
                    l1: "No incluye gráfico circular.",
                    l2: "Gráfico básico o sin etiquetas claras (+0,5 pt).",
                    l3: "Gráfico circular correcto con porcentajes (+0,75 pt).",
                    l4: "Gráfico de quesitos completo, claro y bien rotulado (+1,0 pt hasta nota máx. 10)."
                }
            }
        ]
    },
    "ECO:c5": {
        version: 1,
        title: "Rúbrica — Análisis y reflexión económica (ECO)",
        items: [
            {
                id: "b1",
                title: "1. Interpretación del presupuesto y saldo final",
                weightPct: 25,
                isBonus: false,
                levels: {
                    l1: "No compara los importes previstos y reales, o la respuesta es incorrecta o muy incompleta. No interpreta las diferencias ni identifica el saldo.",
                    l2: "Compara algunos importes o identifica el saldo, pero omite datos relevantes o explica de forma superficial las diferencias.",
                    l3: "Compara ingresos y gastos, identifica el saldo final y explica las principales diferencias con datos propios. Presenta algún detalle mejorable.",
                    l4: "Compara correctamente ingresos y gastos previstos y reales con cifras, explica las causas de las desviaciones e interpreta el saldo final de forma coherente."
                }
            },
            {
                id: "b2",
                title: "2. Compras, precios y mercado de segunda mano",
                weightPct: 25,
                isBonus: false,
                levels: {
                    l1: "No analiza las operaciones ni los cambios de precios, o presenta errores económicos importantes.",
                    l2: "Identifica algunas compras, ventas o cambios de precios, pero apenas explica sus consecuencias económicas o la ausencia de operaciones.",
                    l3: "Explica el efecto de las compras adicionales, cambios de precios y mercado de segunda mano según su situación, con datos cuando procede.",
                    l4: "Analiza y cuantifica, cuando es posible, el efecto de las operaciones y de los cambios de precios sobre ingresos y gastos. Justifica por qué no realizó las operaciones que no necesitó."
                }
            },
            {
                id: "b3",
                title: "3. Eficiencia de los recursos y gestión",
                weightPct: 25,
                isBonus: false,
                levels: {
                    l1: "No valora el aprovechamiento de materiales y dinero, o responde sin justificar.",
                    l2: "Identifica algún ahorro, aprovechamiento o desperdicio, pero su valoración es genérica o no se relaciona con los objetivos.",
                    l3: "Valora la gestión del dinero y los materiales con ejemplos concretos y considera los objetivos alcanzados.",
                    l4: "Argumenta con ejemplos propios el aprovechamiento o desperdicio de recursos y relaciona las decisiones de gasto con el logro de los objetivos y la eficiencia económica."
                }
            },
            {
                id: "b4",
                title: "4. Reflexión y toma de decisiones",
                weightPct: 25,
                isBonus: false,
                levels: {
                    l1: "No propone cambios o propone decisiones sin justificación económica.",
                    l2: "Propone algún cambio, pero su explicación es superficial o no aclara cómo mejoraría la gestión.",
                    l3: "Propone cambios realistas y explica su posible efecto económico.",
                    l4: "Propone decisiones concretas y realistas, relacionadas con los resultados y las causas detectadas, y justifica cómo mejorarían la gestión del proyecto."
                }
            }
        ]
    },
    "LEN:c3": buildLenGenreRubricPreset(
        "Rúbrica — Nota de prensa (LEN)",
        "NOTA DE PRENSA",
        "Bloque A: Objetividad y 3.ª persona",
        "Mantiene un tono periodístico e impersonal sin caer en el autobombo ni usar adjetivos publicitarios («único», «espectacular»).",
        "Bloque B: Pirámide invertida y cierre",
        "Incluye encabezado, titular (máx. 10-12 palabras), Lead con las 6W, citas entrecomilladas, boilerplate y contacto."
    ),
    "LEN:c4": buildLenGenreRubricPreset(
        "Rúbrica — Anuncio publicitario (LEN)",
        "ANUNCIO PUBLICITARIO",
        "Bloque A: Persuasión y beneficio",
        "Conecta con el público objetivo, destaca el valor o solución del producto/servicio y despierta interés o emoción.",
        "Bloque B: Elementos comerciales",
        "Incluye un eslogan memorable, identidad de marca clara y una llamada a la acción (Call to Action) directa."
    ),
    "LEN:c5": buildLenGenreRubricPreset(
        "Rúbrica — Reportaje (LEN)",
        "REPORTAJE",
        "Bloque A: Profundidad e investigación",
        "Explora el tema más allá de la noticia puntual, aportando contexto, causas, consecuencias y enfoque humano.",
        "Bloque B: Riqueza narrativa y fuentes",
        "Combina narración atractiva con datos contrastados y testimonios de varias fuentes (expertos o protagonistas)."
    ),
    "LEN:c6": buildLenGenreRubricPreset(
        "Rúbrica — Noticia (LEN)",
        "NOTICIA",
        "Bloque A: Veracidad e imparcialidad",
        "Relata hechos actuales y verificables con total neutralidad, sin opiniones del autor ni juicios de valor.",
        "Bloque B: Jerarquía informativa",
        "Responde a las 6W en la entradilla y ordena los datos de mayor a menor relevancia, apoyándose en datos o fuentes."
    )
};

// Definición Oficial de las 5 Fases del Proyecto MARS-KET
const PROJECT_PHASES_DEF = Object.freeze({
    I: {
        id: "I",
        name: "Fase I: Preparación, Identidad y Presupuesto Inicial",
        startDate: "2026-11-02",
        desc: "Enfocada en la preparación inicial, el registro conceptual del cohete (Física y Química), la creación de la identidad de marca (Liderazgo y Emprendimiento) y la elaboración del presupuesto inicial (Economía). Las entregas se completarán entre noviembre y diciembre de 2026. Se hace la primera búsqueda de patrocinio con una presentación en inglés."
    },
    II: {
        id: "II",
        name: "Fase II: Análisis Matemático y Lanzamientos de Prueba",
        startDate: "2026-12-15",
        desc: "Centrada en el análisis matemático a través de informes técnicos con datos empíricos y la elaboración de un goniómetro (Matemáticas), además del Libro de registro de ingresos y gastos FII (Economía). Fase de lanzamientos de prueba."
    },
    III: {
        id: "III",
        name: "Fase III: Documentación Técnica, Registro Económico FIII y Modelo de Negocio",
        startDate: "2027-02-15",
        desc: "Consiste en la documentación técnica del montaje del prototipo definitivo mediante la hoja de taller (Física y Química), el Libro de registro de ingresos y gastos FIII (Economía), la definición de la imagen corporativa y la redacción del modelo de negocio (Liderazgo y Emprendimiento)."
    },
    IV: {
        id: "IV",
        name: "Fase IV: Cierre Formal, Dossier de Inversión y Reflexión Económica",
        startDate: "2027-03-31",
        desc: "Fase de síntesis y cierre formal que abarca el informe técnico exhaustivo (Física y Química), el Business Model Canvas y la bitácora de decisiones (Liderazgo y Emprendimiento), el dossier argumentativo para inversores (Lengua) y el Análisis y reflexión económica (Economía). Se realiza la presentación de la Start-up ante inversores."
    },
    V: {
        id: "V",
        name: "Fase V: Concurso Final",
        startDate: "2027-05-19",
        desc: "Culminación del proyecto con la celebración del Concurso Final (19/05/2027)."
    }
});

// Definición Maestra Oficial de los 24 Entregables Curriculares en Google Drive
const DELIVERABLES_DEF = [
    // Física y Química (3)
    {
      key: "preliminaryReport",
      subject: "FYQ",
      phase: "I",
      name: "1. Informe Técnico Preliminar, Boceto y Foto",
      shortName: "Preliminar FYQ",
      desc: "Informe preliminar, boceto inicial y foto del diseño del cohete (Física y Química).",
      role: "TECNICO",
      defaultOpenDate: "2026-11-02T00:00",
      defaultDate: "2026-12-15T23:59",
      weight: "10% FYQ",
      defaultGuideDocUrl: "https://docs.google.com/document/d/1q4KPkXeaYwwcq6yDkWWsM08wVCD67GppFFnfes3qLSI/copy"
    },
    {
      key: "hoja_taller_fyq",
      subject: "FYQ",
      phase: "III",
      title: "Hoja de Taller: BOM y Control de Ensamble",
      name: "2. Hoja de Taller: BOM y Control de Ensamble",
      shortName: "Hoja de Taller (FYQ)",
      desc: "Registro de desglose de materiales y control de calidad físico (Física y Química).",
      role: "OPERACIONES_IA",
      defaultOpenDate: "2027-02-15T00:00",
      defaultDate: "2027-03-31T23:59",
      weight: "10% FYQ",
      defaultGuideDocUrl: "https://docs.google.com/document/d/1ehTeMTmHzY5Jl8dcVjvF-2AkfQQBNRR0tctTWdqSI1o/copy"
    },
    {
      key: "technicalReport",
      subject: "FYQ",
      phase: "IV",
      name: "3. Informe Técnico Final Exhaustivo",
      shortName: "Técnico Final FYQ",
      desc: "Memoria técnica completa de rendimiento y física de vuelo (Física y Química).",
      role: "TECNICO",
      defaultOpenDate: "2027-03-31T00:00",
      defaultDate: "2027-04-10T23:59",
      weight: "30% FYQ",
      defaultGuideDocUrl: ""
    },
    {
      key: "flightDiary_f2",
      subject: "FYQ",
      phase: "II",
      name: "5A. Diario de Vuelo — FASE II",
      shortName: "Diario Vuelo F2 (FYQ)",
      desc: "Registro operativo de ensayos, lanzamientos y observaciones de vuelo en Fase II (Física y Química).",
      role: "TECNICO",
      defaultOpenDate: "2026-12-15T00:00",
      defaultDate: "2027-02-15T23:59",
      weight: "10% FYQ",
      defaultGuideDocUrl: ""
    },
    {
      key: "flightDiary_f3",
      subject: "FYQ",
      phase: "III",
      name: "5B. Diario de Vuelo — FASE III",
      shortName: "Diario Vuelo F3 (FYQ)",
      desc: "Actualización y consolidación del diario de vuelo con ensayos de prototipo definitivo en Fase III (Física y Química).",
      role: "OPERACIONES_IA",
      defaultOpenDate: "2027-02-15T00:00",
      defaultDate: "2027-03-31T23:59",
      weight: "10% FYQ",
      defaultGuideDocUrl: ""
    },
    
    // Liderazgo y Emprendimiento (6)
    {
      key: "brandIdentity_dec",
      subject: "LYE",
      phase: "I",
      name: "1A. Nombre, Logo, Tagline, Imagen de Marca — DICIEMBRE",
      shortName: "Marca Dic (LYE)",
      desc: "Identidad inicial de marca, logotipo y misión corporativa.",
      role: "MARKETING",
      defaultOpenDate: "2026-11-02T00:00",
      defaultDate: "2026-12-15T23:59",
      weight: "10% LYE",
      defaultGuideDocUrl: ""
    },
    {
      key: "decisionDiary_dec",
      subject: "LYE",
      phase: "I",
      name: "4A. Diario / Bitácora — DICIEMBRE",
      shortName: "Diario/Bitácora Dic (LYE)",
      desc: "Diario de decisiones, resolución de conflictos y registro ético de IA (Diciembre).",
      role: "OPERACIONES_IA",
      defaultOpenDate: "2026-11-02T00:00",
      defaultDate: "2026-12-15T23:59",
      weight: "10% LYE",
      defaultGuideDocUrl: "https://docs.google.com/document/d/1J-VQ4XjPI48RaKWzi9_lFqkJc7OcVx5lTC0_06JoktQ/copy"
    },
    {
      key: "brandIdentity_apr",
      subject: "LYE",
      phase: "III",
      name: "1B. Nombre, Logo, Tagline, Imagen de Marca — ACTUALIZACIÓN",
      shortName: "Marca Act (LYE)",
      desc: "Evolución y consolidación de la marca, manual de identidad y defensa.",
      role: "MARKETING",
      defaultOpenDate: "2027-02-15T00:00",
      defaultDate: "2027-03-31T23:59",
      weight: "10% LYE",
      defaultGuideDocUrl: ""
    },
    {
      key: "businessModelDoc",
      subject: "LYE",
      phase: "III",
      name: "2. Business Model — Documento Escrito",
      shortName: "Business Model (Doc)",
      desc: "Desarrollo argumentado del modelo de negocio de la startup.",
      role: "MARKETING",
      defaultOpenDate: "2027-02-15T00:00",
      defaultDate: "2027-03-31T23:59",
      weight: "25% LYE",
      defaultGuideDocUrl: ""
    },
    {
      key: "businessModelCanvas",
      subject: "LYE",
      phase: "IV",
      name: "3. Business Model Canvas (Lienzo Estratégico)",
      shortName: "Canvas (LYE)",
      desc: "Lienzo de modelo de negocio con los 9 módulos estratégicos.",
      role: "MARKETING",
      defaultOpenDate: "2027-03-31T00:00",
      defaultDate: "2027-04-23T23:59",
      weight: "15% LYE",
      defaultGuideDocUrl: ""
    },
    {
      key: "decisionDiary_apr",
      subject: "LYE",
      phase: "IV",
      name: "4B. Diario / Bitácora — ABRIL",
      shortName: "Diario/Bitácora Abr (LYE)",
      desc: "Diario de decisiones, resolución de conflictos y registro ético de IA (Abril).",
      role: "OPERACIONES_IA",
      defaultOpenDate: "2027-03-31T00:00",
      defaultDate: "2027-04-23T23:59",
      weight: "10% LYE",
      defaultGuideDocUrl: "https://docs.google.com/document/d/1J-VQ4XjPI48RaKWzi9_lFqkJc7OcVx5lTC0_06JoktQ/copy"
    },

    // Lengua Castellana (5)
    {
      key: "investorDossier",
      subject: "LEN",
      phase: "IV",
      name: "1. Dossier para Inversores (Texto Argumentativo)",
      shortName: "Dossier Inversores (LEN)",
      desc: "Dossier argumentativo formal dirigido a inversores y patrocinadores.",
      role: "MARKETING",
      defaultOpenDate: "2027-03-31T00:00",
      defaultDate: "2027-04-23T23:59",
      weight: "40% LEN",
      defaultGuideDocUrl: ""
    },
    {
      key: "lenPressRelease",
      subject: "LEN",
      phase: "I",
      name: "Nota de prensa",
      shortName: "Nota de prensa",
      desc: "Nota de prensa corporativa de la Fase I.",
      role: "CEO",
      defaultOpenDate: "2026-12-01T00:00",
      defaultDate: "2026-12-22T23:59",
      weight: "2,5% LEN",
      defaultGuideDocUrl: "https://docs.google.com/document/d/1BQVeds2j0lCe4AG6N2ciYDv5XqrSxb5i3wlsyAMUm2Y/copy"
    },
    {
      key: "lenAd",
      subject: "LEN",
      phase: "II",
      name: "Anuncio publicitario",
      shortName: "Anuncio publicitario",
      desc: "Anuncio publicitario corporativo de la Fase II.",
      role: "MARKETING",
      defaultOpenDate: "2026-12-22T00:00",
      defaultDate: "2027-02-15T23:59",
      weight: "2,5% LEN",
      defaultGuideDocUrl: ""
    },
    {
      key: "lenReportage",
      subject: "LEN",
      phase: "III",
      name: "Reportaje",
      shortName: "Reportaje",
      desc: "Reportaje corporativo de la Fase III.",
      role: "CEO",
      defaultOpenDate: "2027-02-15T00:00",
      defaultDate: "2027-03-31T23:59",
      weight: "2,5% LEN",
      defaultGuideDocUrl: ""
    },
    {
      key: "lenNews",
      subject: "LEN",
      phase: "IV",
      name: "Noticia",
      shortName: "Noticia",
      desc: "Noticia corporativa tras el cierre de la Fase IV.",
      role: "CEO",
      defaultOpenDate: "2027-04-23T00:00",
      defaultDate: "2027-04-30T23:59",
      weight: "2,5% LEN",
      defaultGuideDocUrl: ""
    },

    // Matemáticas (4)
    {
      key: "goniometerEvidence",
      subject: "MAT",
      phase: "II",
      name: "1. Goniómetro (Evidencia y Construcción)",
      shortName: "Goniómetro (MAT)",
      desc: "Construcción física, calibración y registro fotográfico del goniómetro.",
      role: "OPERACIONES_IA",
      defaultOpenDate: "2026-12-15T00:00",
      defaultDate: "2027-02-15T23:59",
      weight: "25% MAT",
      defaultGuideDocUrl: ""
    },
    {
      key: "mathReportDist",
      subject: "MAT",
      phase: "II",
      name: "2. Informe Técnico con Datos Empíricos de Distancia Conocida",
      shortName: "Dist. Conocida (MAT)",
      desc: "Cálculo trigonométrico de apogeo con distancia base fija conocida.",
      role: "OPERACIONES_IA",
      defaultOpenDate: "2026-12-15T00:00",
      defaultDate: "2027-02-15T23:59",
      weight: "25% MAT",
      defaultGuideDocUrl: ""
    },
    {
      key: "mathReportTwoPoints",
      subject: "MAT",
      phase: "II",
      name: "3. Informe Técnico con Dos Mediciones",
      shortName: "Dos Mediciones (MAT)",
      desc: "Triangulación matemática desde dos puntos de observación independientes.",
      role: "OPERACIONES_IA",
      defaultOpenDate: "2026-12-15T00:00",
      defaultDate: "2027-02-15T23:59",
      weight: "25% MAT",
      defaultGuideDocUrl: ""
    },
    {
      key: "mathReportFinal",
      subject: "MAT",
      phase: "II",
      name: "4. Informe Técnico Final Comparativo",
      shortName: "Comparativo Final (MAT)",
      desc: "Análisis comparativo de modelos matemáticos y desviaciones reales de apogeo.",
      role: "CEO",
      defaultOpenDate: "2026-12-15T00:00",
      defaultDate: "2027-02-15T23:59",
      weight: "25% MAT",
      defaultGuideDocUrl: ""
    },

    // Economía (4)
    {
      key: "budgetInitial",
      subject: "ECO",
      phase: "I",
      name: "Presupuesto inicial",
      shortName: "Presupuesto inicial",
      desc: "Presupuesto inicial de aprovisionamiento y proyección financiera de la startup.",
      role: "FINANZAS",
      defaultOpenDate: "2026-11-02T00:00",
      defaultDate: "2026-11-20T23:59",
      weight: "25% ECO",
      defaultGuideDocUrl: "https://docs.google.com/document/d/1w6wLBHBA2JlLtbTvDlzpn3zv8ekTkyP7SRNlSEm9XHw/copy"
    },
    {
      key: "budgetPostProto",
      subject: "ECO",
      phase: "II",
      name: "Libro de registro de ingresos y gastos FII",
      shortName: "Libro Ingresos y Gastos FII",
      desc: "Registro contable de ingresos, patrocinios y gastos ejecutados durante la Fase II.",
      role: "FINANZAS",
      defaultOpenDate: "2026-12-15T00:00",
      defaultDate: "2027-02-15T23:59",
      weight: "25% ECO",
      defaultGuideDocUrl: "https://docs.google.com/spreadsheets/d/1Zg9ATlMVrsP90fYH8KDhK89AmRT7FCUXvIc26p_pFqw/copy"
    },
    {
      key: "balanceSheet",
      subject: "ECO",
      phase: "III",
      name: "Libro de registro de ingresos y gastos FIII",
      shortName: "Libro Ingresos y Gastos FIII",
      desc: "Registro real de ingresos, ventas B2B y gastos ejecutados al cierre de la Fase III.",
      role: "FINANZAS",
      defaultOpenDate: "2027-02-15T00:00",
      defaultDate: "2027-03-31T23:59",
      weight: "25% ECO",
      defaultGuideDocUrl: "https://docs.google.com/spreadsheets/d/1uSuFaP2txwTpgQp1VcCu6cA1feaOcz7_RA7rygZ8tic/copy"
    },
    {
      key: "incomeStatement",
      subject: "ECO",
      phase: "IV",
      name: "Análisis y reflexión económica",
      shortName: "Análisis y reflexión ECO",
      desc: "Reflexión económica final sobre presupuesto, saldo, compras, precios, B2B, eficiencia y toma de decisiones.",
      role: "FINANZAS",
      defaultOpenDate: "2027-03-31T00:00",
      defaultDate: "2027-04-23T23:59",
      weight: "25% ECO",
      defaultGuideDocUrl: "https://docs.google.com/document/d/19SKPvbwgUdddfND_I-iu4FedU2mz6qnmAaKqKxlIsOA/copy"
    }
];

const MARKETING_PACKAGES = Object.freeze([
    { id: 'MK-SAT', name: 'Pack Satélite', type: '100% Online', price: 200, actions: 3, desc: 'Alcance digital rápido (Redes sociales, Banners, Mailing).' },
    { id: 'MK-TRA', name: 'Prensa Tradicional', type: '100% Físico', price: 300, actions: 3, desc: 'Impacto tangible (Diseño de pósters, flyers físicos, prensa).' },
    { id: 'MK-HYB', name: 'Despegue Híbrido', type: 'Mixto Básico', price: 375, actions: 4, desc: 'Estrategia estándar (2 Acciones Online + 2 Físicas).' },
    { id: 'MK-SUP', name: 'Cobertura Supernova', type: 'Premium', price: 550, actions: 6, desc: 'Saturación publicitaria máxima. Requiere fuerte justificación financiera.' }
]);

const FORBIDDEN_WORDS = [
    'puta', 'puto', 'mierda', 'joder', 'cabron', 'cabrón', 'gilipollas', 
    'polla', 'cojones', 'follar', 'hostia', 'maricon', 'maricón', 'zorra', 
    'capullo', 'pendejo', 'idiota', 'subnormal', 'imbecil', 'imbécil', 
    'hitler', 'nazi', 'pene', 'vagina', 'culo', 'teta', 'retrasado', 'retrasada',
    'mario', 'alex', 'alejandro', 'coordinador', 'director', 'profe', 'profesor'
];

// MÓDULO C (v1.0.19): Diccionarios LOPD Multiculturales y Lista Blanca Aeroespacial Contextual
const LOPD_FIRST_NAMES = [
    // Nombres de pila frecuentes en España
    'juana', 'maria', 'alejandro', 'pedro', 'lucia', 'carlos', 'sofia', 'mario', 'alex',
    'pablo', 'mateo', 'hugo', 'martin', 'daniel', 'alvaro', 'adrian', 'david', 'diego',
    'javier', 'manuel', 'antonio', 'jose', 'francisco', 'juan', 'carmen', 'ana', 'laura',
    'elena', 'paula', 'marta', 'sara', 'claudia', 'alba', 'irene', 'noa', 'valeria',
    'daniela', 'julia', 'marcos', 'ivan', 'jorge', 'ruben', 'sergio', 'miguel', 'angel',
    'raquel', 'beatriz', 'rocio', 'patricia', 'andrea', 'natalia', 'alicia', 'clara',
    'nuria', 'silvia', 'cristina', 'monica', 'ines', ' Marina', 'gonzalo', 'rodrigo',
    'nicolas', 'samuel', 'leo', 'izan', 'enzo', 'gael', 'bruno', 'oliver', 'thiago',
    'alberto', 'fernando',
    // Nombres multiculturales comunes en aulas diversas
    'john', 'mohammed', 'mohamed', 'muhammad', 'yan', 'fatima', 'ahmed', 'ali', 'omar',
    'youssef', 'amina', 'zainab', 'hassan', 'ibrahim', 'wei', 'chen', 'li', 'michael',
    'james', 'robert', 'william', 'richard', 'thomas', 'sarah', 'emily', 'jessica',
    'bogdan', 'andrei', 'mihai', 'tarik', 'khalid', 'hamza', 'ayoub', 'salma', 'nour',
    'malak', 'karim', 'mustapha', 'rachid', 'bilal', 'anas', 'soufiane', 'ilyas', 'rayan'
].map(s => s.trim().toLowerCase());

const LOPD_SURNAMES = [
    // Apellidos más frecuentes en España e internacionales
    'garcia', 'gonzalez', 'rodriguez', 'fernandez', 'lopez', 'martinez', 'sanchez', 'perez',
    'gomez', 'jimenez', 'ruiz', 'hernandez', 'diaz', 'moreno', 'alvarez', 'munoz', 'romero',
    'alonso', 'gutierrez', 'navarro', 'torres', 'dominguez', 'vazquez', 'ramos', 'gil',
    'ramirez', 'serrano', 'molina', 'morales', 'suarez', 'ortega', 'delgado', 'castro',
    'ortiz', 'rubio', 'marin', 'sanz', 'nunez', 'iglesias', 'medina', 'garrido', 'cortes',
    'castillo', 'santos', 'lozano', 'guerrero', 'cano', 'prieto', 'mendez', 'calvo', 'vidal',
    'herrera', 'marquez', 'pena', 'cabrera', 'carrasco', 'diez', 'caballero', 'reyes',
    'nieto', 'aguilar', 'pascual', 'herrero', 'santana', 'lorenzo', 'hidalgo', 'montero',
    'ibanez', 'gimenez', 'ferrer', 'duran', 'vicente', 'benitez', 'mora', 'santiago', 'arias',
    'vargas', 'carmona', 'crespo', 'pastor', 'soto', 'saez', 'velasco', 'soler', 'moya',
    'esteban', 'parra', 'bravo', 'gallardo', 'rojas',
    // Apellidos internacionales frecuentes en aula
    'smith', 'johnson', 'williams', 'brown', 'jones', 'miller', 'davis', 'wilson', 'anderson',
    'taylor', 'moore', 'wang', 'zhang', 'liu', 'singh', 'kumar', 'khan', 'patel', 'ivanov',
    'popescu', 'silva', 'ferreira', 'pereira', 'oliveira', 'costa', 'smirnov', 'muller',
    'schmidt', 'rossi', 'dupont',
    // Apellidos homónimos con términos técnicos (protegidos en solitario por AEROSPACE_WHITELIST)
    'luna', 'marte', 'roca', 'franco', 'sierra', 'corona', 'cruz', 'blanco', 'polo', 'vega',
    'sol', 'leon', 'roman', 'campos', 'fuentes', 'flores'
];

const AEROSPACE_WHITELIST = [
    'luna', 'marte', 'roca', 'franco', 'sierra', 'corona', 'cruz', 'blanco', 'polo', 'vega',
    'sol', 'carbon', 'silicio', 'leon', 'roman', 'campos', 'fuentes', 'flores', 'monte',
    'estrella', 'celeste', 'aurora', 'orion', 'astra', 'apolo', 'ares',
    'clara', 'angel', 'marcos', 'cortes', 'rojas', 'mora', 'torres', 'castillo'
];

// Changelog Oficial de Producción
const APP_CHANGELOG = [
    {
      version: "3.0.7",
      date: "2027-01-02",
      title: "MARS-KET 3.0 (Bloque 3B) — Modal 3.0, Carta Oficial 3D, Bienvenida espacial y Contratos/Órdenes/Asamblea",
      highlights: [
        { type: "CARTA OFICIAL 3D Y MODAL 3.0", text: "Las ventanas emergentes estrenan el marco de cristal redondeado 3.0 sin las esquinas antiguas. Además, la Carta Oficial ahora se inclina en 3D con reflejo metálico al mover el ratón y gira entre anverso y vitrina de medallas al hacer clic o pulsar las flechas ← / →." },
        { type: "BIENVENIDA ESPACIAL", text: "Al iniciar sesión en un perfil aparece una breve animación orbital personalizada de 2,5 segundos con el nombre del equipo y el puesto (sin gastar datos de Wi-Fi, con botón Saltar y desactivada en Modo Calma)." },
        { type: "CONTRATOS, ÓRDENES Y ASAMBLEA", text: "Estas tres pantallas adoptan la estética limpia de cristal 3.0 en Modo Noche, Modo Día y Modo Calma, y se corrige el pequeño puntito de esquina en las tarjetas redondeadas de Inicio." }
      ]
    },
    {
      version: "3.0.6",
      date: "2027-01-02",
      title: "MARS-KET 3.0 (Bloque 3A) — Medallas reales en Inicio y Entregables/Notas/Fechas renovados",
      highlights: [
        { type: "INICIO Y MEDALLAS REALES", text: "La tarjeta principal del equipo muestra ahora una mini-tira con las 3 últimas medallas ganadas usando sus imágenes oficiales (y al pulsar «Ver Carta y Medallas» se abre la Carta Oficial coleccionable de siempre)." },
        { type: "ENTREGABLES MÁS CLAROS", text: "Nueva presentación de cristal y selector segmentado para «Entregas», «Notas» y «Fechas». Las entregas ya enviadas al profesorado se pliegan automáticamente cuando tienes tareas pendientes y se abren solas cuando vas al día." },
        { type: "NOTAS Y FECHAS", text: "Las vistas de Notas y Fechas adoptan el mismo estilo limpio en Modo Noche, Modo Día y Modo Calma, manteniendo todos los botones cómodos para el móvil." }
      ]
    },
    {
      version: "3.0.5",
      date: "2027-01-02",
      title: "MARS-KET 3.0 al día — Seguridad reforzada (v2.1.93) e iconos vectoriales completos (v2.1.92–v2.1.94)",
      highlights: [
        { type: "SINCRONIZACIÓN CON 2.0", text: "MARS-KET 3.0 incorpora todas las mejoras de seguridad, privacidad y estabilidad publicadas en las versiones 2.1.92, 2.1.93 y 2.1.94, manteniendo la nueva interfaz HYPERION." },
        { type: "PROTECCIÓN Y ORDENADORES COMPARTIDOS", text: "Las empresas de prueba (TEST) quedan aisladas de las reales en el mercado B2B, se borran los códigos y borradores al cerrar sesión, se refuerza el cifrado HTTPS y se evitan textos libres fuera de los motivos oficiales." },
        { type: "ICONOS Y ESTADOS UNIFICADOS", text: "Toda la plataforma (alumnado, Bolsa Escolar, profesorado y Coordinación) ya muestra iconos vectoriales nítidos y puntos de estado claros en Modo Noche y Modo Día." }
      ]
    },
    {
      version: "3.0.4",
      date: "2026-12-31",
      title: "MARS-KET 3.0 (Bloque 2 completo) — Cápsula de Fases, Luz Magnética y Cajón de Cristal",
      highlights: [
        { type: "CÁPSULA DE FASES", text: "Nueva barra superior compacta con el avance de la fase actual, la ruta interactiva de las 5 fases del curso y tus avisos reunidos en un solo sitio sin duplicados." },
        { type: "LUZ MAGNÉTICA", text: "Las tarjetas principales del Inicio ahora reaccionan suavemente al mover el ratón en ordenador (se desactiva en móvil y en Modo Calma)." },
        { type: "CAJÓN DE CRISTAL", text: "El Estado del equipo y las inspecciones rápidas se abren en un panel lateral limpio a la derecha en ordenador y como hoja inferior en móvil, sin tapar tu pantalla de trabajo." }
      ]
    },
    {
      version: "3.0.3",
      date: "2026-12-31",
      title: "MARS-KET 3.0 (Sub-bloque 2A) — Nuevo Menú Lateral, Barra Móvil y Sin Modo Solar",
      highlights: [
        { type: "MENÚ ESCRITORIO", text: "Nuevo menú lateral flotante que se puede plegar para el alumnado en ordenador, con acceso rápido a tu departamento, Entregables, Contratos, Órbita., Órdenes, Asamblea y la guía de tu puesto." },
        { type: "MÓVIL 360px", text: "Nueva barra fija en la parte inferior con 5 botones cómodos para el pulgar (Inicio, Mi Dpto., Entregas, Contratos y Más) y cabecera ajustada de borde a borde." },
        { type: "DISEÑO LIMPIO", text: "Se elimina el Modo Solar para simplificar el uso a Noche, Día y Modo Calma, y se estrena el logotipo MARS-KET 3.0 en el interior de la plataforma manteniendo intactos tu Carta Oficial y el Estado del equipo." }
      ]
    },
    {
      version: "3.0.2",
      date: "2026-12-31",
      title: "MARS-KET 3.0 — Portada optimizada para móviles",
      highlights: [
        { type: "MÓVIL", text: "Barra superior ordenada en dos filas limpias, selector Noche/Día/Solar a ancho equilibrado, logo más compacto, accesos de Órbita. y Bolsa en dos columnas, respeto de zonas seguras de pantalla y sin desplegar el teclado de golpe al abrir en móvil." }
      ]
    },
    {
      version: "3.0.1",
      date: "2026-12-31",
      title: "MARS-KET 3.0 (Bloque 1) — Nueva Portada HYPERION y Modo Patio Solar",
      highlights: [
        { type: "PORTADA Y LOGO 3.0", text: "Nueva portada con estética de cristal esmerilado, luz magnética al mover el ratón por las tarjetas y el nuevo logotipo oficial MARS-KET 3.0." },
        { type: "MODO PATIO SOLAR", text: "Se añade un tercer modo de luz de máximo contraste en blanco y negro para ver la pantalla con claridad bajo el sol, junto a Noche, Día, Calma y Zoom." },
        { type: "ACCESOS LIMPIOS", text: "Tarjetas directas en portada para leer el diario Órbita. y entrar como invitado de Bolsa, manteniendo el acceso del Claustro oculto." }
      ]
    },
    {
      version: "2.1.94",
      date: "2026-12-31",
      title: "Limpieza integral de iconos vectoriales, puntos de estado unificados y cabeceras más limpias en toda la app",
      highlights: [
        { type: "PANTALLAS DE ALUMNADO Y BOLSA", text: "Se sustituyen los emojis restantes en botones, pestañas, alertas, brújula de tareas, Entregables, Contratos, Liga, Duelos, Taller del Cohete, Banco de Vuelos, Compras, Finanzas, Marca y Bolsa Escolar por iconos vectoriales nítidos y puntos de color uniformes." },
        { type: "ESTADOS MÁS CLAROS EN MODO DÍA Y MÓVIL", text: "Los semáforos y estados de pedidos, entregas, permisos y aprobaciones estrenan puntos de estado de alto contraste adaptados tanto al Modo Noche como al Modo Día, y se ajustan los indicadores del Banco de Vuelos para leerse sin cortes en móviles pequeños." },
        { type: "CLAUSTRO Y COORDINACIÓN", text: "Evaluación, Concurso Final, Fases y Plazos, Catálogo I+D, Duelos, Brent y gestión de startups completan la renovación visual y corrigen varios títulos que aparecían pegados a sus etiquetas superiores, manteniendo intactos los documentos listos para imprimir." }
      ]
    },
    {
      version: "2.1.93",
      date: "2026-12-31",
      title: "Refuerzo integral de seguridad, privacidad de menores y estabilidad en ordenadores compartidos",
      highlights: [
        { type: "PROTECCIÓN DEL MENOR Y PRIVACIDAD", text: "Se refuerzan las barreras para impedir textos libres fuera de los motivos oficiales y enlaces de Google Drive en sugerencias, avisos internos, actas, votaciones y campañas de Marketing. Además, los avisos de filtro de lenguaje ya no guardan texto original ni datos personales y se limpian automáticamente pasados 30 días." },
        { type: "ORDENADORES COMPARTIDOS DEL AULA", text: "Al cerrar sesión o cerrar la ventana de tarjetas de acceso, los códigos y PINs se borran de inmediato del navegador para que no puedan imprimirse ni verse después. También se vacían los borradores en memoria, las ventanas acopladas de corrección y los favoritos de invitados de Bolsa." },
        { type: "MERCADO B2B Y CUENTAS EXACTAS", text: "Las empresas de prueba (TEST) quedan totalmente separadas de las empresas reales (A–F) en el mercado de segunda mano. Además, se corrige el cálculo del saldo al aplicar sanciones automáticas por retraso y en el cierre automático de contratos, evitando desfases o errores al guardar." },
        { type: "CONEXIÓN Y ENLACES SEGUROS", text: "Las páginas y descargas de noticias refuerzan el control de enlaces y el espacio de almacenamiento del servidor, se exige conexión cifrada HTTPS en producción y todos los documentos de impresión y enlaces de plantilla se abren de forma aislada y segura." }
      ]
    },
    {
      version: "2.1.92",
      date: "2026-12-31",
      title: "Renovación completa de iconos vectoriales en todas las pantallas de alumnado, Bolsa, profesorado y Coordinación",
      highlights: [
        { type: "EMPRESAS Y BOLSA ESCOLAR", text: "Todas las pantallas del alumnado y de la Bolsa Escolar sustituyen sus emojis de botones, pestañas y títulos por iconos vectoriales nítidos y uniformes: Inicio, Taller del Cohete, Banco de Vuelos, Compras, Finanzas, Gobernanza, Marca y accesos rápidos." },
        { type: "PANEL DOCENTE Y EVALUACIÓN", text: "Las herramientas de corrección, rúbricas, actas, coevaluación y Concurso Final estrenan los mismos iconos vectoriales adaptados a móvil, mejorando la lectura y el tacto tanto en Modo Día como en Modo Noche." },
        { type: "PANEL DE COORDINACIÓN Y CONTROL", text: "Coordinación completa la renovación visual en Fases y Plazos, Liga, Duelos, Brent, sanciones, catálogo I+D, telemetría y comunicados, incorporando además 6 nuevos iconos (vídeo, desbloqueo, calendario, descarga, objetivo y separación de lotes)." }
      ]
    },
    {
      version: "2.1.91",
      date: "2026-12-30",
      title: "Mejoras en Modo Día y móvil, nuevos iconos vectoriales, exportación de rúbricas, lote de entregables y vinculación privada de I+D",
      highlights: [
        { type: "MODO DÍA, MÓVIL Y PANTALLA DE INICIO", text: "Los avisos en pantalla ya no quedan tapados arriba en móviles con notch, se mejora el contraste de los mensajes claros en Modo Día, se elimina el aviso repetido de coevaluación en Inicio, se corrige la unidad de segundos (25 s) y se renuevan a iconos vectoriales la barra de clases, el Taller del Cohete y los controles de Evaluación." },
        { type: "RÚBRICAS A GOOGLE SHEETS Y LOTE DE ENTREGABLES", text: "El profesorado y Coordinación ya pueden copiar la plantilla de cualquier rúbrica con un clic para pegarla en Google Sheets o descargarla en CSV. Además, Coordinación estrena el panel «Lote PDFs» para generar un dossier índice A4 o descargar en lote los entregables de una clase." },
        { type: "VINCULACIÓN PRIVADA DE MATERIALES I+D", text: "Cuando una segunda empresa solicita un material especial ya aprobado a otra startup, Coordinación puede vincularlo en dos segundos manteniendo un nombre privado y distinto para cada equipo (sin que el alumnado vea relación alguna) y eligiendo si propagar futuros cambios de precio o foto." }
      ]
    },
    {
      version: "2.1.90",
      date: "2026-12-30",
      title: "Puntuación progresiva del puesto Técnico en la Liga, baremo editable desde Coordinación y liquidez gradual en Finanzas",
      highlights: [
        { type: "PROGRESIÓN JUSTA EN INGENIERÍA", text: "Los primeros vuelos de prueba ya no disparan al máximo la puntuación técnica de la Liga para caer después cuando despegan otras empresas: ahora el progreso sube paso a paso tomando un suelo mínimo de referencia y premiando también la constancia de vuelos verificados con vídeo." },
        { type: "SUELO TÉCNICO AJUSTABLE EN COORDINACIÓN", text: "Coordinación dispone en la pestaña de Clasificación de la Liga de un panel desplegable para consultar o ajustar en cualquier momento la altura mínima de referencia, la eficiencia mínima y la meta de vuelos verificados, recalculando la clasificación al instante sin alterar los Duelos que ya estén abiertos." },
        { type: "LIQUIDEZ MÁS GRADUAL EN FINANZAS", text: "La puntuación económica valora de forma más progresiva la actividad real de compras y el presupuesto invertido en materiales antes de conceder el máximo por saldo disponible, evitando saltos bruscos con pedidos mínimos." }
      ]
    },
    {
      version: "2.1.89",
      date: "2026-12-29",
      title: "Nuevo Modo Día para aulas iluminadas y proyectores, e icono de flor en Modo Calma",
      highlights: [
        { type: "NUEVO MODO DÍA Y MODO NOCHE", text: "Ya puedes alternar entre el tema oscuro espacial (Modo Noche) y un nuevo tema claro de alto contraste (Modo Día) pensado para leer con total nitidez en proyectores y aulas soleadas. Tu elección queda guardada en ese ordenador o móvil aunque cierres sesión." },
        { type: "CAMBIO RÁPIDO DESDE MENÚ Y ACCESO", text: "El alumnado y el profesorado pueden cambiar entre Noche y Día en cualquier momento desde el botón «Menú» de la esquina superior derecha, y también directamente con el botón del Sol o la Luna en la pantalla de acceso y en las vistas de invitados." },
        { type: "NUEVA FLOR EN MODO CALMA Y RESPETO DEL PAPEL", text: "El Modo Calma estrena un icono de flor sencillo para diferenciarse de la luna del Modo Noche y puede usarse a la vez que el Modo Día, conservando intacto el aspecto de papel del periódico Órbita., las cartas coleccionables y las hojas imprimibles." }
      ]
    },
    {
      version: "2.1.88",
      date: "2026-12-29",
      title: "Nuevo icono de Contratos, mejoras en el registro de vuelos y unificación visual de portadas",
      highlights: [
        { type: "REGISTRO Y EDICIÓN DE VUELOS", text: "En las ventanas para registrar o editar un vuelo, los tres campos de la mezcla (Bicarbonato, Vinagre y % Ácido) quedan perfectamente alineados y el botón «Usar coste del cohete» ocupa todo el ancho para leerse siempre en una sola línea sin cortarse." },
        { type: "NUEVO ICONO DE CONTRATOS", text: "Contratos estrena un icono propio de documento con firma en todas las pestañas y menús, diferenciándose claramente del icono del Socio Auxiliar." },
        { type: "PORTADAS, BRÚJULA Y CARTA UNIFICADAS", text: "La pantalla de Inicio de los 6 puestos, la franja «Hoy te toca», el banner de misión con su cuenta atrás, los botones de la Carta Oficial y el Resumen Hoy de Coordinación usan ahora los mismos iconos vectoriales nítidos y adaptados al móvil." }
      ]
    },
    {
      version: "2.1.87",
      date: "2026-12-29",
      title: "Iconos vectoriales limpios en todas las pestañas, menús docentes y sub-pestañas clave",
      highlights: [
        { type: "NAVEGACIÓN DE ALUMNADO E INVITADOS", text: "Todas las pestañas principales (Inicio, Sala de Mando, Contratos, Entregables, Finanzas, Ingeniería, Marketing, Operaciones, Liga/Duelos, Bolsa y Órbita.), el menú «Más» y las vistas de invitados usan ahora iconos vectoriales uniformes y nítidos en cualquier pantalla." },
        { type: "MENÚ DEL CLAUSTRO Y COORDINACIÓN", text: "Tanto la barra de pestañas del profesorado de especialidad como el menú lateral de Coordinación (expandido, colapsado a iconos y cajón móvil) y los filtros de Validaciones y Aduana muestran iconos vectoriales consistentes." },
        { type: "SUB-PESTAÑAS Y ROLES", text: "Actualizadas a iconos vectoriales las sub-pestañas de Ingeniería, Finanzas, Bolsa y Trámites y Asamblea, además del icono de departamento en la ficha del estudiante en pantallas medianas y grandes." }
      ]
    },
    {
      version: "2.1.86",
      date: "2026-12-29",
      title: "Nuevos iconos vectoriales limpios en la barra superior y la pantalla de acceso",
      highlights: [
        { type: "ICONOS NÍTIDOS EN CUALQUIER PANTALLA", text: "Los botones de la barra superior (IA, Menú, Modo Calma, Zoom, estado de guardado en la nube, Novedades, Sugerir, Guía y Salir), el desplegable de opciones del alumnado, el aviso sin conexión y la pantalla de acceso usan ahora iconos vectoriales uniformes que se ven igual de claros en móvil, Chromebook y ordenador." },
        { type: "MISMA ESTÉTICA Y MODO CALMA", text: "Los nuevos iconos adaptan automáticamente su color a la paleta Cyberpunk y al Modo Calma, sin afectar al rendimiento ni a los datos del aula." }
      ]
    },
    {
      version: "2.1.85",
      date: "2026-12-28",
      title: "Eliminado el falso aviso de «Acceso denegado» al entrar en Bolsa y Sanciones",
      highlights: [
        { type: "ACCESO LIMPIO A LA BOLSA", text: "Al entrar en la Bolsa desde cuentas de prueba (TEST), desde profesorado que no es de Coordinación o desde códigos de invitado, ya no aparece el aviso rojo de «Acceso denegado». Los botones de configuración siguen reservados a Coordinación." },
        { type: "PESTAÑA DE SANCIONES", text: "El profesorado no coordinador puede consultar la pestaña de Sanciones sin que salte el falso aviso de permisos de Coordinación." }
      ]
    },
    {
      version: "2.1.84",
      date: "2026-12-28",
      title: "Nuevos entregables de Economía (Fases II, III y IV), rúbrica de reflexión final y fecha de entrega FII",
      highlights: [
        { type: "NUEVOS ENTREGABLES Y PLANTILLAS DE ECONOMÍA", text: "Se mantiene «Presupuesto inicial» en Fase I y se actualizan los tres entregables siguientes con sus plantillas oficiales listas para ver y clonar: «Libro de registro de ingresos y gastos FII» (Fase II, entrega el 15/02/2027), «Libro de registro de ingresos y gastos FIII» (Fase III, 31/03/2027) y «Análisis y reflexión económica» (Fase IV, 23/04/2027)." },
        { type: "RÚBRICA INTERACTIVA DE FASE IV", text: "El profesorado de Economía dispone ya de la rúbrica oficial precargada de «Análisis y reflexión económica» con los 4 bloques al 25 % y los 4 tramos de puntuación (0–5, 5–7, 7–9 y 9–10)." },
        { type: "CONTRATOS Y GUÍAS ACTUALIZADOS", text: "Los contratos de SAP Enterprise (Fase II, ajustado al 15/02/2027), BBVA Spark (Fase III) y KPMG / PwC (Fase IV), así como los paneles y guías de Finanzas y Economía, reflejan ahora los nuevos títulos y fechas oficiales." }
      ]
    },
    {
      version: "2.1.83",
      date: "2026-12-27",
      title: "Mejoras en pantallas de alumnado, visor de corrección docente, Órbita. y Estudio Impreso A3",
      highlights: [
        { type: "PANTALLAS DE ALUMNADO MÁS CLARAS", text: "En Finanzas la pestaña de Patrocinio aparece solo para Dirección, evitando pantallas vacías. Además, Dirección puede revisar y reenviar entregas devueltas por el profesorado sin bloqueos, la vista de Estado del equipo muestra las tareas pendientes de cada puesto, Operaciones distingue en Aduana las piezas retenidas fuera del cohete, Ingeniería ve de inmediato su sección del Taller y la cabecera móvil respira mejor." },
        { type: "VISOR DE CORRECCIÓN Y PANEL DOCENTE", text: "El Visor de Rúbricas actualiza al instante la nota final cuando se aplica o anula una sanción académica. En Coordinación, el listado de códigos de invitados muestra un botón de «Reintentar» si falla la conexión sin bloquear la pantalla, el contador del menú lateral evita duplicar avisos y las tablas de Coevaluación y Entregas se leen mejor en móvil y tablet." },
        { type: "ÓRBITA. DIGITAL Y HEMEROTECA", text: "Al publicar un borrador desde la ventana de edición se registra la fecha real y se envía aviso a los equipos, los borradores semanales de pruebas quedan separados de la promoción real, la Hemeroteca filtra las noticias por el número de edición elegido y el directorio «Quién es quién» mejora su buscador en móvil y oculta grupos de prueba." },
        { type: "ESTUDIO IMPRESO A3", text: "El teletipo internacional carga y reparte las noticias espaciales en el sumario y la maquetación automática, el selector de anuncios muestra el enlace al dossier y la vista previa del logotipo al cambiar de empresa, la contraportada de Clasificación aparece con su título real en portada y la barra de páginas se adapta a pantallas pequeñas." }
      ]
    },
    {
      version: "2.1.82",
      date: "2026-12-27",
      title: "Nombres completos de las empresas en la Bolsa Escolar",
      highlights: [
        { type: "NOMBRE REAL COMPLETO EN EL PARQUÉ", text: "Todas las startups muestran ahora su denominación completa en el Parqué, en Mi Cartera, en las órdenes pendientes, en el historial y en las ventanas de compra y venta, sin recortes ni códigos numéricos." },
        { type: "ACTUALIZACIÓN AUTOMÁTICA DE NOMBRES", text: "Si una empresa cambia de nombre oficial o tiene tildes, artículos cortos o varias palabras, la Bolsa, el ranking y el resumen de Órbita. muestran al instante su nombre actualizado." }
      ]
    },
    {
      version: "2.1.81",
      date: "2026-12-27",
      title: "Ajustes de Bolsa Escolar, brújula de tareas y visualización en móvil",
      highlights: [
        { type: "BOLSA Y CLAUSTRO PROTEGIDOS", text: "Si la Bolsa de Promoción está apagada, Coordinación entra automáticamente en modo laboratorio de pruebas para no abrir antes de tiempo la salida a Bolsa real. Además, las empresas eliminadas dejan de aparecer en el parqué y los invitados del profesorado mantienen sus favoritas, el Modo Calma y el tamaño de letra sin interferencias." },
        { type: "BRÚJULA DE TAREAS MÁS PRECISA", text: "Marketing recibe únicamente avisos de su Anuncio publicitario de Fase II (sin mezclarse con publicaciones del CEO), Ingeniería ve la Hoja de Taller cuando le toca redactarla o corregirla (con salto directo al Taller), Finanzas va a su portada para el Seguro de Fase V, y los accesos rápidos en Especiales I+D y Duelos llevan exactamente a su sección." },
        { type: "MEJOR LECTURA EN MÓVIL Y ESCRITORIO", text: "Eliminado el botón «Salir» duplicado en móviles para lectores e invitados, titulares de Órbita. alineados siempre a la izquierda, barra de herramientas de Coordinación equilibrada en móvil, motivo de cotización legible en escritorio y mejor ajuste en el aviso superior de tareas y la tabla de invitados." },
        { type: "VISTA PREVIA DE DUELOS AFINADA", text: "Si una división cambia de tamaño al liquidar una ventana, los iconos de ascenso y permanencia en la vista previa reflejan siempre la división final real." }
      ]
    },
    {
      version: "2.1.80",
      date: "2026-12-27",
      title: "Nombres y plantillas exactos para cada publicación de Lengua",
      highlights: [
        { type: "UNA SOLA NOTA DE PRENSA", text: "Cada fase muestra ahora su publicación oficial de Lengua: Nota de prensa en Fase I (CEO), Anuncio publicitario en Fase II (Marketing), Reportaje en Fase III (CEO) y Noticia en Fase IV (CEO), en los avisos, en la entrega, en Órbita. y en el panel del profesorado." },
        { type: "PLANTILLAS POR FASE", text: "La plantilla oficial de Nota de prensa aparece únicamente en la Fase I. En el Reportaje (Fase III) y la Noticia (Fase IV) se mostrará la plantilla oficial en cuanto Coordinación la suba al Calendario de Entregables; mientras tanto, cada equipo puede redactarlo en un Google Doc propio y compartirlo." },
        { type: "DEVOLUCIONES Y PERIÓDICO CLAROS", text: "Si el profesorado pide corregir una entrega de Lengua, el aviso y el botón de reenvío nombran la pieza exacta (Nota de prensa, Anuncio publicitario, Reportaje o Noticia). También se actualiza el bloque de evidencias, las validaciones docentes y las cabeceras de la edición impresa de Órbita." }
      ]
    },
    {
      version: "2.1.79",
      date: "2026-12-27",
      title: "Avisos, contadores y contratos siempre coherentes en todos los puestos",
      highlights: [
        { type: "CONTRATOS SIN FALSAS ALERTAS", text: "En los equipos de prueba de Fase II, III y IV ya aparece la pestaña de su fase simulada para poder firmar y probar contratos sin incoherencias. Además, nunca aparecerá un aviso rojo de contrato pendiente si la ventana está cerrada, no hay contratos disponibles o falta entregar el Presupuesto Inicial de Fase I." },
        { type: "GLOBOS ROJOS SEGÚN TU PUESTO", text: "El globo rojo de Contratos ahora se muestra únicamente a Dirección (CEO), evitando avisos innecesarios al resto de departamentos. En Ingeniería, los pedidos que están esperando turno de Finanzas, Profesorado u Operaciones ya no encienden una alerta roja en el menú." },
        { type: "SUBSANACIONES Y PRÓRROGAS AL DÍA", text: "Los avisos del CEO y de Marketing ya tienen en cuenta todos los documentos devueltos por el profesorado (incluido el Anuncio de Lengua de Fase II) y las prórrogas individuales de contratos reabiertas en fases anteriores." },
        { type: "TARJETAS DE INICIO MÁS CLARAS", text: "La tarjeta de Duelos refleja ahora si hay una ventana abierta («En curso»), cerrada o pendiente de abrir («Próximamente»), y la tarjeta del Banco de Vuelos muestra «Sin vuelos» cuando aún no se ha registrado ninguno en fases II a V." }
      ]
    },
    {
      version: "2.1.78",
      date: "2026-12-27",
      title: "Bolsa Escolar Fase III (opcional), Modo Claustro e invitados PROF-XXXX",
      highlights: [
        { type: "MODO AVANZADO OPCIONAL", text: "Cada estudiante puede activar o desactivar la Bolsa Escolar desde el menú de ajustes (⚙️) cuando Coordinación la abra para su grupo. Funciona con 1.000 $ personales totalmente separados del presupuesto del cohete (€v) y sin afectar a la nota de ninguna asignatura (0 % LOMLOE)." },
        { type: "MERCADO CERRADO Y REGLAS CLARAS", text: "Las órdenes de compra y venta se ejecutan en los cierres de lunes, miércoles y viernes a las 08:00 al nuevo precio de apertura. Incluye límite de diversificación explicado en pantalla, aviso de mercado cerrado, favoritas y ranking por clase, global y Top 10 sin nombres reales." },
        { type: "PANEL DOCENTE Y PULSO EN ÓRBITA", text: "Coordinación dispone de un panel de parámetros para ajustar las reglas de la Bolsa y probar cortes en el entorno de pruebas, además de un botón de un clic en Órbita para preparar el borrador semanal de «Pulso de Wall Street»." },
        { type: "CLAUSTRO E INVITADOS EXTERNOS", text: "El profesorado puede participar en una Liga de Claustro separada que nunca altera los precios ni las acciones del alumnado. También se pueden crear perfiles invitados PROF-XXXX con acceso exclusivo a Bolsa y Órbita y revocación inmediata." }
      ]
    },
    {
      version: "2.1.77",
      date: "2026-12-27",
      title: "Vista previa de divisiones de Duelos para Coordinación",
      highlights: [
        { type: "REPARTO ANTES DE ACTIVAR", text: "En el panel de Duelos de Coordinación ahora se puede consultar cómo quedarían las 4 divisiones en tiempo real incluso antes de activar el módulo o de abrir una ventana, y también entre una ventana y la siguiente tras ascensos y descensos." },
        { type: "DIAGNÓSTICO VISUAL", text: "Cada división muestra su banda de puntuación pública, el reparto por clases (A–F) y avisos si hay equipos con 0,0 o empates exactos en el borde entre divisiones. Al filtrar por clase se resaltan sus equipos sin ocultar a sus rivales." },
        { type: "HISTÓRICO ORDENADO", text: "Cuando no hay ventana abierta, la tabla de la última ventana liquidada queda plegada justo debajo para dar protagonismo a la proyección de la próxima." }
      ]
    },
    {
      version: "2.1.76",
      date: "2026-12-27",
      title: "Desplazamiento fluido sin bloqueos en listas, tablas y paneles",
      highlights: [
        { type: "NAVEGACIÓN SIN BLOQUEOS", text: "Corregido el fallo que dejaba el desplazamiento frenado al llegar arriba o abajo en Fases y Plazos, Registro de Sanciones, Alertas Disciplinarias, Recepción FyQ, Banco de Pruebas, Finanzas (móvil), Operaciones, Órbita y listados internos dentro de ventanas emergentes." },
        { type: "PROTECCIÓN PERMANENTE", text: "Se añade una comprobación automática para evitar que este bloqueo de desplazamiento vuelva a aparecer en futuras actualizaciones, manteniendo el freno solo en las ventanas flotantes principales donde sí hace falta." }
      ]
    },
    {
      version: "2.1.75",
      date: "2026-12-27",
      title: "Nuevo orden inteligente en «¿Qué tengo que hacer ahora?» con 4 niveles y 6 avisos nuevos",
      highlights: [
        { type: "4 NIVELES DE PRIORIDAD", text: "La guía de tareas del alumnado se reorganiza en 4 escalones claros: primero emergencias (subsanaciones docentes, entregas atrasadas o a menos de 3 días), segundo trámites rápidos para desbloquear al equipo, tercero entregables de la semana (3 a 7 días) y cuarto tareas operativas y entregas con más margen." },
        { type: "AVISOS QUE FALTABAN", text: "Ahora todos los puestos (incluido Auxiliar) ven las votaciones abiertas de la Asamblea y la Coevaluación de equipo cuando está activa. Marketing también recibe el aviso directo si el profesorado devuelve una Nota de Prensa para corregir, con su fecha real." },
        { type: "SEGURO, VUELOS Y DUELOS", text: "El CEO y Finanzas reciben recordatorio del Seguro de 2.º Lanzamiento en Fase V (prioritario si cierra en menos de 3 días). El Técnico recibe aviso del Banco de Vuelos en Fases II–IV cuando ya tiene permiso de vuelo y piezas montadas. Todos los puestos ven si hay retos pendientes en los Duelos de Fase III." }
      ]
    },
    {
      version: "2.1.74",
      date: "2026-12-27",
      title: "Subsanaciones con plazo flexible (mín. 3 días), tareas prioritarias y sanciones automáticas por retraso",
      highlights: [
        { type: "SUBSANACIÓN CON PLAZO", text: "Al pulsar «Subsanar» en cualquier entregable (incluidas las 4 piezas de Lengua y la auditoría de permisos de Drive), el profesorado y Coordinación pueden elegir cuántos días dar de margen (mínimo 3 días, botones rápidos de 3, 5, 7, 14 o 21 días y vista previa exacta del cierre a las 23:59 hora Madrid). Si vence sin reenviar, aparece marcado en rojo como «Subsanación fuera de plazo» sin bloquear el envío." },
        { type: "TAREAS PARA CEO Y EQUIPO", text: "Cuando se devuelve un entregable para subsanar, la alerta aparece ahora en primer lugar en «Qué tengo que hacer ahora» tanto para el CEO como para el departamento dueño del trabajo, con la cuenta atrás real del plazo de subsanación y acceso directo para corregirlo. El auto-escalado automático respeta también ese nuevo plazo." },
        { type: "PLAZOS Y SANCIONES ART. 12", text: "Se actualiza el baremo del Art. 12 (contando el fin de semana como 24 h efectivas): hasta 24 h de retraso = -10 €v, de 24 h a 7 días = -100 €v y más de 7 días = -200 €v. Las sanciones automáticas solo aplican multa económica (sin tocar nota) sobre el plazo original del entregable: al entregar tarde aplica el tramo correspondiente, y antes de entregar solo aplica -200 €v si pasan más de 7 días sin subirlo." },
        { type: "ESCÁNER RETROACTIVO", text: "Coordinación dispone en el Registro Central de Sanciones de un interruptor para activar o pausar las sanciones automáticas y de un Escáner Retroactivo que revisa primero los entregables ya vencidos o entregados tarde (avisando si ya existe una sanción manual previa) para aplicarlas con seguridad en un solo clic." }
      ]
    },
    {
      version: "2.1.73",
      date: "2026-12-26",
      title: "Carta Oficial más grande, Seguros de Fase V con avisos y Duelos en 4 divisiones de 8",
      highlights: [
        { type: "CARTA Y GALA FINAL", text: "La Carta Oficial se abre ahora más grande y legible en pantalla y PDF, con sus 4 botones en una sola fila en ordenador (2×2 en móvil). Además, se corrige la cabecera del panel del Concurso Final (Fase V) para que el título y los botones queden siempre alineados." },
        { type: "SEGUROS DE 2.º LANZAMIENTO", text: "Coordinación puede programar la fecha de aviso informativo desde Fase III y la ventana de compra de Fase V (hora de Madrid) junto a un control manual de tres posiciones (Automático, Abierta o Cerrada). Todas las startups ven un aviso inicial de estreno (una sola vez) y las finalistas reciben la tarjeta desplegada para decidir antes de lanzar. También aparece un resumen directo en Gamificación." },
        { type: "ACCESO RÁPIDO DEL CEO", text: "El segundo acceso directo de la pantalla de inicio del CEO se adapta a cada fase: permiso de vuelo en Fases I–II (o si aún falta aprobarlo), Duelos en Fases III–IV y Seguro de 2.º Lanzamiento en Fase V." },
        { type: "DUELOS 4×8 Y RETOS ELEGIBLES", text: "Los Duelos pasan a 4 divisiones de 8 equipos repartidas de forma 100 % justa por puntuación global (sin suavizado entre clases), con premios para los 4 primeros (+60 / +40 / +25 / +15 €v), 2 ascensos y 2 descensos equilibrados, grupo único limpio en pruebas y un selector en Coordinación para elegir 2 de 8 retos objetivos por ventana." }
      ]
    },
    {
      version: "2.1.72",
      date: "2026-12-25",
      title: "Coevaluación por semáforo, acuse confidencial, Liga justa y Gala Fase V en 2 rondas",
      highlights: [
        { type: "EQUIPO Y PRIVACIDAD", text: "Nueva Coevaluación de equipo por fase (25 segundos, con semáforo, autoevaluación, motivo desplegable y voto al compañero MVP): 100 % confidencial, sin texto libre y visible solo para el profesorado en un Mapa de Calor orientativo con exportación en tabla. Además, el Buzón Confidencial permite consultar el estado de tus avisos a tutoría de forma discreta y sin alertas emergentes, y al cambiar de usuario en un mismo ordenador la sesión queda completamente limpia." },
        { type: "LIGA, DUELOS Y GALA FASE V", text: "El cálculo técnico del Índice de Gestión (IGE) se vuelve más justo para toda la clase combinando la referencia del grupo con el mejor vuelo, evitando que un único récord excepcional hunda al resto, y congelando la referencia durante los Duelos de Fase III. En el Concurso Final (Fase V) se añaden hasta 2 plazas Wildcard por méritos y el Seguro opcional de 2.º Lanzamiento en dos modalidades (Estándar Doble o Nada y Premium Mejor de 2), con ampliación por diferencia, reembolso automático si cambia una finalista y sin afectar al coste del cohete ni al IGE." },
        { type: "ESTABILIDAD Y MÓVIL", text: "Se refuerza la verificación automática antes de cada actualización del servidor para prevenir errores en clase, y se mejora la comodidad en pantallas móviles (tabla de coevaluación con columna fija, aviso discreto de coevaluación abierta y visor de proyector más limpio)." }
      ]
    },
    {
      version: "2.1.71",
      date: "2026-12-25",
      title: "Auditoría de economía, tienda, mercado de 2.ª mano, taller y vuelos",
      highlights: [
        { type: "TIENDA, FINANZAS Y 2.ª MANO", text: "El límite de 2 pedidos pendientes en Finanzas se aplica ahora siempre (tanto con precios dinámicos Brent activos como desactivados) para evitar bloqueos en caja. Los avisos de Finanzas diferencian con claridad cuándo se agota el saldo libre reservado para el Taller y cuándo se entra en Números Rojos reales. Al copiar el historial contable en tabla, se protegen los textos frente a fórmulas accidentales, y en las ventas parciales de 2.ª mano se reparte proporcionalmente el coste real y se libera bien la pieza tras una denegación de Aduana." },
        { type: "TALLER, VUELOS Y ÓRBITA.", text: "En «Quién es quién» de Órbita., el alumnado ya ve correctamente los vuelos verificados y la eficiencia oficial de las demás startups sin exponer los enlaces privados de vídeo. Operaciones y Marketing muestran siempre la altura, coste y eficiencia oficiales verificados por el profesorado, y el Taller suma los lotes separados y en Aduana al céntimo exacto." },
        { type: "PROFESORADO Y SEGURIDAD", text: "El profesorado de Física y Química y Matemáticas puede corregir la altura oficial de un vuelo ya verificado con el botón «Altura» sin tener que revocarlo ni descongelar el coste del prototipo, y el aviso de vuelos pendientes de Coordinación incluye también los que faltan por validar en Matemáticas. Se refuerza además la protección del historial de caja, pedidos, vuelos, solicitudes de material especial y limpieza completa al borrar o reiniciar startups." }
      ]
    },
    {
      version: "2.1.70",
      date: "2026-12-25",
      title: "Auditoría de entregables, Acta General, Boletines y Carta de startup",
      highlights: [
        { type: "ACTA GENERAL Y BOLETINES", text: "El porcentaje evaluado y la media parcial del Acta General, del archivo CSV y del dossier de cada startup se calculan ahora sobre los criterios realmente calificados (en lugar de contar una materia entera al poner su primera nota). Además, la Defensa Oral y el Pitch de Ventas quedan situados al final de la Fase IV y aparecen correctamente en el Boletín de Notas." },
        { type: "ENTREGABLES, PRENSA Y TALLER", text: "Las notas de prensa y el anuncio publicitario respetan siempre la fecha de inicio y entrega fijada por Coordinación, el aviso de devolución del Anuncio lleva ahora directamente a Marketing y guardar cambios en Órbita. ya no borra una subsanación docente pendiente. El Histórico de Montaje de la Hoja de Taller muestra siempre autor, fecha y resumen al recargar, el CEO puede devolver al departamento un trabajo devuelto por el profesorado y la Bitácora 4A sigue visible en Fase III si quedó pendiente o devuelta." },
        { type: "CARTAS, NOTAS Y SEGURIDAD", text: "En la Carta Oficial de cada startup, Matemáticas suma ahora también en la barra de Operaciones e Inglés suma en las barras de Marketing y CEO. Se refuerza además la protección de entregables ya enviados o calificados, la precisión al retirar sanciones con notas muy bajas, las notificaciones de Matemáticas hacia Operaciones y el reseteo limpio de empresas de prueba." }
      ]
    },
    {
      version: "2.1.69",
      date: "2026-12-24",
      title: "Auditoría integral de flujos, botones, permisos y móvil",
      highlights: [
        { type: "TALLER, VUELOS Y ENTREGAS", text: "Corregidas las propuestas de venta de 2.ª mano del equipo Técnico y el registro de las medidas opcionales de altura en vuelos nuevos, que se perdían tras la confirmación. Al abrir un aviso de devolución, el equipo ahora salta directamente a la fase correcta con un botón para corregir y reenviar, el buzón de sugerencias también comprueba los permisos de Drive y se corrige el aviso de Marketing y de la Bitácora IA." },
        { type: "PROFESORADO Y EVALUACIÓN", text: "Solucionado el falso aviso de cambios sin guardar al pulsar «Guardar y Siguiente» en el visor, mejorado el botón «Corregir siguiente» cuando solo queda un equipo pendiente, ocultados los equipos de prueba al buscar startups desde asignaturas y corregido el botón de edición de Lengua en artículos ya publicados de Órbita. Matemáticas aparece ahora en la guía docente y separa sus vuelos pendientes de los de Física y Química." },
        { type: "MÓVIL, MENÚS Y AUDITORÍA DRIVE", text: "La pestaña de Duelos ya no se cuela en móviles o tablets cuando está apagada, los menús desplegables y el panel lateral se cierran bien con Escape y al hacer clic fuera, y el cierre de sesión deja limpia la pantalla para el siguiente usuario en ordenadores compartidos. La auditoría masiva de Drive conserva tus resultados si cancelas, avisa si se alcanza el límite por minuto y protege contra dobles clics o notas puestas en paralelo." }
      ]
    },
    {
      version: "2.1.68",
      date: "2026-12-24",
      title: "Auditoría masiva y devolución exprés por permisos de Google Drive (Coordinación)",
      highlights: [
        { type: "AUDITORÍA POR LOTES", text: "Coordinación dispone ahora del botón «Auditar permisos» en Evaluación para revisar de una sola vez todos los entregables entregados y todavía sin nota de la clase o materia elegida. Muestra el progreso en directo, separa los documentos cerrados o rotos de los correctos y permite enviarlos a subsanación en un clic avisando automáticamente al CEO y al departamento de cada equipo." },
        { type: "DEVOLUCIÓN EXPRÉS EN VISOR", text: "Al abrir en el visor de corrección un entregable sin nota cuyo enlace esté cerrado, en la papelera, no encontrado o sea una carpeta, Coordinación ve el botón rápido «Devolver por permisos» para mandarlo a subsanación al instante sin rellenar formularios." },
        { type: "SEGURIDAD DE AULA", text: "Solo revisa entregas sin calificar y nunca devuelve trabajos por un fallo temporal de Google ni por estar compartidos como Editor (que solo aparecen como aviso informativo). Las notas de prensa ya publicadas en Órbita. también quedan protegidas." }
      ]
    },
    {
      version: "2.1.67",
      date: "2026-12-24",
      title: "Pantallas más limpias para docentes, coordinación y alumnado",
      highlights: [
        { type: "BARRA SUPERIOR DOCENTE", text: "La cabecera de profesores y coordinación ocupa ahora una sola fila limpia con acceso rápido a todas las utilidades (Calma, Texto, Guía, Novedades, Sugerir y Salir) desde el botón «Menú». El profesorado de asignatura tiene además una sola barra con Evaluar, sus trámites, Órbita. y «Más»." },
        { type: "EVALUACIÓN Y TRÁMITES", text: "Se quita el exceso de cajas y botones repetidos en Evaluación: nuevo selector de entregable, cuatro filtros claros (Por corregir, Subsanando, Calificadas y Todas) y botón directo «Corregir siguiente». Los históricos resueltos de vuelos y acciones de marketing se pliegan para ver primero lo pendiente." },
        { type: "COORDINACIÓN", text: "Resumen Hoy sin accesos duplicados, Módulos Activos movido a Sistema, solicitudes especiales I+D visibles para todas las clases, herramientas del Acta agrupadas en un menú y enlaces de Plantilla y Rúbrica plegables en cada entregable del Cronograma. Startups y PINs y el Verificador Drive se mantienen intactos." },
        { type: "ALUMNADO (6 ROLES)", text: "Mensajes claros de «¿Qué pasa ahora?» al enviar a revisión del CEO, aprobar fichas de IA (paso a Copiar Índice → Bitácora 4A/4B), registrar vuelos con vídeo, confirmar recepciones en Taller y cambiar la marca. Finanzas muestra aviso tranquilo cuando está al día, Técnico elimina subpestañas de tercer nivel (SUPER-MARSKET intacto) y Auxiliar unifica su cabecera." }
      ]
    },
    {
      version: "2.1.66",
      date: "2026-12-24",
      title: "Comprobación automática de permisos de Google Drive al entregar y al corregir",
      highlights: [
        { type: "ENTREGAS DE ALUMNOS", text: "Cuando la verificación está activa, la plataforma comprueba en segundos si el enlace entregado se puede abrir en Fomento. Si está cerrado o en la papelera, avisa con los pasos exactos para corregirlo antes de enviar. Si está como Editor, deja enviar pero recomienda pasarlo a Lector. Si Google tarda en responder, nunca bloquea la entrega." },
        { type: "BOTÓN COMPROBAR", text: "Junto a «Probar enlace» aparece ahora el botón «Comprobar» para revisar los permisos del documento antes de pulsar enviar en entregables, solicitudes, actas, campañas, notas de prensa, vídeos y fichas de IA." },
        { type: "VISOR Y EVALUACIÓN DOCENTE", text: "En el visor de corrección aparece una pastilla automática con el estado real del acceso (Lector, Editor, Restringido o Papelera) y botón para volver a comprobar. En Evaluación también se añade un botón bajo demanda para revisar permisos antes de abrir el trabajo." },
        { type: "AJUSTES DE COORDINACIÓN", text: "Nueva subpestaña «Verificador Drive» exclusiva para Coordinación con interruptor de activación, generador de clave segura, copia directa del script de Fomento y prueba de conexión en vivo, todo privado y sin guardar datos personales del alumnado." }
      ]
    },
    {
      version: "2.1.65",
      date: "2026-12-24",
      title: "Coordinación, Aduana, Catálogo y menú móvil más claros y protegidos",
      highlights: [
        { type: "ALERTAS Y PENDIENTES", text: "En Validaciones y Aduana, la vista «Solo pendientes» oculta ahora los bloques e históricos vacíos y coloca las Alertas Disciplinarias graves arriba del todo para que no pasen desapercibidas." },
        { type: "CONFIRMACIÓN SEGURA", text: "Antes de activar un módulo para todas las clases (A–F), cambiar la fase global o la vigencia de medallas, restaurar fechas oficiales, aprobar un cambio de nombre, logo, Auxiliar, traspaso B2B, material especial I+D o retirar un patrocinio, aparece un resumen para confirmar sin perder lo escrito." },
        { type: "FILTROS POR CLASE Y TELEMETRÍA", text: "Catálogo (solicitudes I+D e histórico) y Telemetría (contador principal de accesos) respetan ahora la clase seleccionada. Además, se evita repetir el formulario de Socio Auxiliar en Startups dejando un acceso directo a Aduana, y la ventana de bienvenida vuelve a «Solo una vez» por defecto." },
        { type: "MÓVIL 360 PX Y CONTRASTE", text: "Se diferencian los dos botones del menú móvil («Ajustes» y «Secciones»), se añade pista de deslizamiento en el filtro de clases, se mejora el anclaje del menú «Más opciones», se añaden carruseles táctiles en los filtros de Coordinación y se refuerzan contrastes y controles." }
      ]
    },
    {
      version: "2.1.64",
      date: "2026-12-24",
      title: "Visor de corrección, Claustro y Gala Final más ágiles y seguros",
      highlights: [
        { type: "VISOR DE CORRECCIÓN", text: "Al cerrar o cambiar de startup con puntuaciones o comentarios sin guardar, el visor avisa antes de descartar cambios. El botón «Siguiente Pendiente» prioriza ahora las entregas recibidas o reenviadas, y en tablet o móvil añade pestañas rápidas «Documento» y «Rúbrica»." },
        { type: "CLAUSTRO Y ROLES", text: "El profesorado de Biología ve el Acta General como consulta limpia sin avisos de entrega ni botones inactivos; Matemáticas y Física y Química cuentan por separado la validación de vídeo y trigonometría; Lengua suma las acciones de marketing pendientes; y la recepción de FyQ permite abrir directamente el visor de corrección." },
        { type: "CONFIRMACIÓN SEGURA", text: "Se pide confirmación antes de quitar una rúbrica de asignatura, revocar la validación de un vuelo o sobrescribir resultados ya publicados en la Gala del Concurso Final." },
        { type: "GALA FASE V Y MÓVIL", text: "La tabla de lanzamientos finales pasa a tarjetas en tablet vertical (768 px), admite decimales con coma desde el móvil, mejora la cabecera compacta del visor y corrige contrastes y botones táctiles." }
      ]
    },
    {
      version: "2.1.63",
      date: "2026-12-24",
      title: "Marca, Asamblea y Órbita. más claros, rápidos y cómodos en móvil",
      highlights: [
        { type: "CONFIRMACIÓN SEGURA", text: "Antes de cambiar el nombre de la empresa, pedir un paquete de marketing, entregar una acción, enviar una propuesta de marca, publicar una votación, solicitar un Auxiliar, mandar un aviso confidencial o enviar una Nota de Prensa, aparece ahora un breve resumen para confirmar sin miedo a equivocarse." },
        { type: "ASAMBLEA Y MARCA", text: "En Asamblea, las pestañas de Gestiones y Normas muestran contadores de pendientes, las votaciones marcan «Te toca votar», el buzón confidencial oculta tu propio rol y explica al Auxiliar que puede reportar a su titular. Además, si falta saldo libre, el botón se desactiva explicando brevemente por qué, y mientras se envía un formulario aparece «Enviando...»." },
        { type: "PERIÓDICO ÓRBITA.", text: "El alumnado tiene ahora accesos rápidos arriba en portada, las startups del instituto salen primero en «Quién es quién» con filtro por clase y buscador estable, la Hemeroteca salta al mes con artículos al cambiar de edición, la Liga se filtra sin mover la pantalla y el lector incluye botón «Siguiente artículo»." },
        { type: "MÓVIL Y LENGUAJE CLARO", text: "Se ordenan los avisos de Google Drive para detectar enlaces erróneos antes que los permisos, se mejora el tamaño de letra y la altura táctil en móvil (360 px), se simplifican códigos internos y se añade paridad textual para el Socio Auxiliar vinculado." }
      ]
    },
    {
      version: "2.1.62",
      date: "2026-12-24",
      title: "Taller, Vuelos y Bitácora IA más claros, rápidos y cómodos en móvil",
      highlights: [
        { type: "CONFIRMACIÓN SEGURA", text: "Al guardar un vuelo, recibir piezas en Taller o proponer una venta de 2.ª mano, aparece ahora un breve resumen con los datos principales antes de confirmar, para evitar errores por prisas." },
        { type: "TALLER Y RECEPCIÓN", text: "En Recepción física se añade el botón «Todo de casa / reciclado» en un toque, se aclara cuando el precio real es el total de varias unidades y se mejora la vista de los comercios en móvil. En Taller, las piezas en caja muestran directamente «Vender sobra»." },
        { type: "VUELOS Y BITÁCORA IA", text: "El botón «Registrar vuelo» sube arriba de los indicadores cuando el cohete está listo, el registro de fichas de IA se ordena en 3 pasos sencillos con el botón de prueba conectado y aparece un salto rápido a la entrega trimestral (4A/4B) y el filtro AUX cuando hay fichas de Auxiliar." },
        { type: "MÓVIL Y LENGUAJE CLARO", text: "Los campos con decimales aceptan coma o punto sin fallos en el teclado móvil, los errores de enlace de Google Drive se avisan antes de marcar la casilla, se reducen códigos internos y se añaden avisos de ayuda si falta algún compañero." }
      ]
    },
    {
      version: "2.1.61",
      date: "2026-12-23",
      title: "Finanzas, Tienda y 2.ª mano más claros, seguros y cómodos en móvil",
      highlights: [
        { type: "CONFIRMACIÓN SEGURA", text: "Al aprobar compras, paquetes de marketing o ventas de 2.ª mano en Finanzas, aparece ahora siempre un breve resumen con el importe, el saldo libre resultante y el siguiente paso antes de confirmar, evitando gastos por error." },
        { type: "CARRITO Y TURNOS", text: "En la tienda, el carrito muestra una franja clara de borrador (sin cobro todavía) con botón directo para enviarlo a Finanzas, incluso desde la pestaña de Especiales I+D. Además, se corrige el tamaño del botón del carrito en móvil y todo el equipo ve cuándo hay piezas en borrador sin enviar." },
        { type: "FINANZAS Y 2.ª MANO", text: "El estado de Finanzas («¿Quién tiene la pelota ahora?», «Todo al día» o salida de Números Rojos) está siempre visible arriba de las pestañas, los anuncios propios de 2.ª mano suben a «Por aprobar» y al pulsar una pieza con una única oferta de 2.ª mano se abre directamente su ficha." },
        { type: "LENGUAJE Y ACCESIBILIDAD", text: "Se simplifican términos en pantalla (Catálogo oficial, 2.ª mano entre equipos, Revisión del profe, Ficha del pedido, Abrir hoja nueva), se pliegan las opciones de exportación para reducir ruido visual y el Socio Auxiliar recibe orientación clara en Tienda y Órdenes aunque aún no tenga departamento asignado." }
      ]
    },
    {
      version: "2.1.60",
      date: "2026-12-23",
      title: "Aprobación de varios componentes I+D desde una misma solicitud",
      highlights: [
        { type: "COORDINACIÓN", text: "Al valorar una solicitud de material especial de I+D, Coordinación puede ahora aprobar e integrar uno o varios componentes a la vez dentro de la misma ficha, indicando nombre, precio, categoría, unidad de medida, país de origen y foto opcional para cada uno." },
        { type: "CATÁLOGO CLARO", text: "Los componentes aprobados siguen siendo exclusivos de la startup solicitante, quedan fuera del catálogo oficial en PDF y CSV, y no se ven afectados por la variación del índice de energía. En la tabla de catálogo del profesorado llevan una etiqueta con el nombre de la empresa dueña." },
        { type: "ALUMNADO", text: "Cuando una solicitud de I+D incluye varios componentes, el equipo los ve agrupados con su precio, unidad, categoría y origen en su panel de especiales, y el botón «Ver en el Catálogo (I+D)» los encuentra siempre aunque pertenezcan a cualquier categoría." },
        { type: "TIENDA Y PRUEBAS", text: "Las piezas medidas en gramos, «10 g» o metros muestran ahora botones rápidos para añadir cantidades al carrito. Además, al reiniciar una empresa de pruebas se limpian también sus piezas exclusivas de I+D." }
      ]
    },
    {
      version: "2.1.59",
      date: "2026-12-23",
      title: "Mejoras de claridad, accesibilidad y uso móvil para el alumnado",
      highlights: [
        { type: "ARRANQUE ÁGIL", text: "La ventana de bienvenida aparece ahora solo la primera vez que cada estudiante entra en la aplicación (siempre accesible desde la guía). Además, su botón principal lleva directamente a la pestaña y fase exacta de la tarea pendiente." },
        { type: "EQUIPO Y TURNOS", text: "La ventana «Estado del equipo» incluye ahora a Dirección General (CEO) y un botón directo al Buzón confidencial si hay un bloqueo prolongado. Todas las entregas indican siempre quién tiene el turno y el desplegable de ayuda cuando falta un compañero funciona en cualquier departamento." },
        { type: "ACCESIBILIDAD Y MÓVIL", text: "Las ventanas y el panel lateral usan letra más cómoda para lectura continua, se corrige el descuadre de la barra superior en móvil al activar Calma o Zoom, las alertas urgentes se abren solas y las pantallas de Contratos y Liga se adaptan mejor a pantallas pequeñas." },
        { type: "LENGUAJE CLARO", text: "Se simplifican siglas y códigos internos en pantallas de alumnado (Privacidad del centro, Coste de piezas, Mejor Eficiencia, Cambio IGE) y se ajusta la brújula de Inicio para distinguir claramente cuándo te toca actuar frente a cuándo estás esperando a tu equipo." }
      ]
    },
    {
      version: "2.1.58",
      date: "2026-12-21",
      title: "Catálogo Oficial en PDF accesible para todo el Claustro Docente",
      highlights: [
        { type: "PROFESORADO", text: "Todo el profesorado puede abrir y descargar ahora el Catálogo Oficial de Suministros en PDF (formato A4 en blanco, sin piezas especiales de I+D) desde el menú «⋯ Más opciones» de la barra superior." },
        { type: "CORRECCIÓN ÁGIL", text: "Los docentes de Física y Química y de Economía disponen además de un botón rápido «📦 Catálogo PDF» dentro del visor de corrección para consultar tarifas al revisar el Informe Preliminar, la Hoja de Taller o los presupuestos sin salir de la pantalla." },
        { type: "TARIFAS CLARAS", text: "El catálogo muestra siempre los precios base iniciales de referencia e incluye un aviso recordando que, cuando el Índice Brent esté activo en fases posteriores, cada pedido real queda registrado al precio vigente en la fecha de compra." }
      ]
    },
    {
      version: "2.1.57",
      date: "2026-12-21",
      title: "IGE público progresivo desde la primera nota y ajustes de integración",
      highlights: [
        { type: "IGE PROGRESIVO", text: "La clasificación pública y la Carta Oficial muestran ahora el progreso académico desde la primera asignatura evaluada, igualando siempre el valor de la startup y evitando saltos al abrir una segunda materia en mitad de un Duelo." },
        { type: "ENTREGAS ATRASADAS", text: "Los botones de acceso rápido de Inicio, Brújula y Contratos abren directamente la fase correcta cuando existe una entrega atrasada o por subsanar de una fase anterior." },
        { type: "DUELOS Y CONTRATOS", text: "En los Duelos de Fase III, las startups reales desempatan siempre por delante del Índice AEE virtual y se refuerza la privacidad de la vista para familias. Además, el contrato de Fase III sigue automáticamente la fecha de cierre del Cronograma Oficial." },
        { type: "FIABILIDAD", text: "Se afina el aviso de retraso sugerido en documentos aún sin elevar al profesorado, el ajuste horario en los cambios de hora de primavera/otoño, las etiquetas de «Ver IGE» para el claustro, el icono de medallas bloqueadas y la seguridad del despliegue." }
      ]
    },
    {
      version: "2.1.56",
      date: "2026-12-20",
      title: "Progreso académico real por fases y nuevo botón «Mi IGE»",
      highlights: [
        { type: "IGE PROGRESIVO", text: "El apartado académico del Índice Global de Empresa (IGE) y de las 5 barras de la Carta crece ahora poco a poco según el peso real de cada entregable evaluado a lo largo del curso, evitando saltos bruscos con las primeras notas." },
        { type: "DESGLOSE CLARO", text: "Cada startup dispone ahora de un botón «📊 Mi IGE» en su propia Carta Oficial y en la Liga para consultar sus puntos en cada uno de los 5 bloques (siempre de forma privada para su equipo)." },
        { type: "COORDINACIÓN", text: "El desglose de Coordinación incorpora ahora el porcentaje de cobertura del Acta y de cada materia evaluada." }
      ]
    },
    {
      version: "2.1.55",
      date: "2026-12-20",
      title: "Chuletas del alumnado unificadas y al día",
      highlights: [
        { type: "CHULETAS AL DÍA", text: "La guía rápida en pantalla y el PDF A4 imprimible de cada puesto muestran ahora exactamente la misma información actualizada, sin diferencias entre ambas versiones." },
        { type: "NOMBRES Y FLUJOS ACTUALES", text: "Se han puesto al día los nombres de las pestañas («🤝 Contratos», «📋 Supervisión Entregas» y «Estado del equipo»), el acceso a la Carta y Medallas desde el chip superior de la startup, el flujo unificado de Logo y 1A/1B Marca, y la referencia a posibles entregas atrasadas en Inicio." }
      ]
    },
    {
      version: "2.1.54",
      date: "2026-12-20",
      title: "App instalada protegida contra pantalla blanca, nuevo color de barras y ajuste de Marketing",
      highlights: [
        { type: "APP INSTALADA", text: "Se ha corregido el fallo que podía dejar la aplicación instalada en blanco tras una actualización. Ahora la portada siempre pide la versión más reciente y se protege frente a recargas cortadas." },
        { type: "CARTA OFICIAL", text: "Las barras de departamento adoptan el estilo espejo de los 4 marcos de la Carta Oficial (Acero, Cian, Oro y Rubí-Rosa neón con brillo suave para Élite ≥ 78), tanto en la Carta como en el desglose docente." },
        { type: "EQUILIBRIO MARKETING", text: "La barra de Marketing se ajusta al ritmo de todo el curso (4 campañas/acciones valoradas, 4 publicaciones y 25 lecturas en Órbita., con 10% para logo y eslogan) para evitar alcanzar niveles altos ya en Fase I." }
      ]
    },
    {
      version: "2.1.53",
      date: "2026-12-20",
      title: "Fechas automáticas en los textos de los contratos",
      highlights: [
        { type: "CONTRATOS SINCRONIZADOS", text: "Los 6 contratos que citan fechas límite (Airbus, Deimos Space, SAP, BBVA Spark, Meta/Google y AWS) actualizan ahora su texto automáticamente según el calendario real configurado por el profesorado, incluso en los contratos que ya estaban firmados." },
        { type: "PRECISIÓN EN PLAZOS", text: "El reto de Airbus calcula el margen de 48 horas previas siguiendo la misma regla de fin de semana que la evaluación real, y el reto de Deimos Space toma como segunda referencia la fecha del Informe preliminar. Además, se ha corregido la fecha de respaldo del Presupuesto post-prototipo." }
      ]
    },
    {
      version: "2.1.52",
      date: "2026-12-20",
      title: "Aviso de entregas atrasadas de fases anteriores y barras de Carta ajustadas",
      highlights: [
        { type: "ENTREGAS ATRASADAS", text: "Si una startup pasa a Fase II (o superior) con algún entregable de una fase anterior sin entregar, la tarjeta «Tu Turno Hoy» destacará ese documento atrasado antes de pasar a tareas nuevas de la fase actual para que no se quede olvidado." },
        { type: "CARTA OFICIAL (OPCIÓN C)", text: "Los colores y requisitos mínimos de las 5 barras de departamento quedan alineados de forma exigente y alcanzable: Cian (≥ 50), Oro (≥ 65) y Élite (≥ 78), manteniendo el IGE de cada nivel (55 / 72 / 86)." }
      ]
    },
    {
      version: "2.1.51",
      date: "2026-12-20",
      title: "Contratos más claros, retrasos de fin de semana = 24 h y ajustes visuales",
      highlights: [
        { type: "CONTRATOS Y CEO", text: "Si hay ventana abierta sin firmar, el CEO verá un aviso directo arriba de su Bandeja de Visados; y cuando la ventana esté cerrada o el contrato ya esté firmado, la tarjeta de Inicio mostrará los datos del contrato en vigor (cliente, título y premio/multa)." },
        { type: "FECHAS Y SUBSANACIONES", text: "En los contratos evaluados por fecha ahora aparece la fecha exacta de entrega y un aviso rojo con acceso rápido si el profesorado pide subsanar. Además, en los retrasos de entregables, contratos y sanciones, el fin de semana (sábado y domingo) cuenta como 24 horas en lugar de 48." },
        { type: "I+D, BUZÓN HR Y PULIDO VISUAL", text: "Coordinación ya puede escribir el motivo al denegar una solicitud de I+D (sin necesidad de adjuntar un Google Doc), los avisos resueltos del Buzón HR se agrupan en una caja plegada, y se han corregido los desbordes visuales del badge de subsanación y de la cabecera del índice Brent en «Órbita.»." }
      ]
    },
    {
      version: "2.1.50",
      date: "2026-12-20",
      title: "Duelos Generales de Fase III, dos nuevos trofeos y panel de Coordinación",
      highlights: [
        { type: "DUELOS GENERALES", text: "Nueva competición por grupos de 4 startups (División 1 a División 8) dentro de la pestaña Liga, con retos temáticos quincenales, ascensos y descensos y premios de patrocinio sin riesgo para la caja del taller." },
        { type: "NUEVOS TROFEOS Y ÓRBITA.", text: "Dos nuevas medallas exclusivas robables («Corona de los Duelos» y «Trono de División 1»), contador permanente de victorias en el reverso de tu Carta Oficial y resumen automático de campeones en «Órbita.»." },
        { type: "PANEL DE COORDINACIÓN", text: "Nuevo interruptor independiente y calendario flexible de ventanas de duelo con aviso automático de vuelos, aduanas y entregas pendientes antes de cerrar cada jornada." }
      ]
    },
    {
      version: "2.1.49",
      date: "2026-12-20",
      title: "Navegación directa por secciones y pantallas de aula más claras",
      highlights: [
        { type: "NAVEGACIÓN DIRECTA", text: "Ahora todos los botones de la brújula, Inicio, Trámites, Finanzas, Operaciones, Marketing y el panel docente te llevan exactamente a la sección o bandeja correspondiente (abriendo bloques plegados si hace falta y dejando el título visible debajo de la barra superior), sin tener que buscar haciendo scroll." },
        { type: "TRÁMITES Y ASAMBLEA", text: "Ahora se divide en 3 pestañas sencillas (Decisiones, Gestiones y Normas), con palabras de aula, un acceso tranquilo al Buzón Confidencial y sin desplegables dobles." },
        { type: "ENTREGABLES Y FECHAS", text: "Tarjetas más limpias sin etiquetas repetidas, lista plana para las entregas ya enviadas al profesorado, avisos de retraso centrados en tu rol y calendario visible directamente en móvil sin el sello «PENDIENTE» contradictorio." },
        { type: "CONTRATOS Y SPONSORS", text: "Un único aviso de ventana abierta, menos botones bloqueados repetidos para socios, «Cómo se comprueba» plegable, percentiles traducidos en Dividendos y Modo Calma real que apaga todos los brillos." },
        { type: "TIENDA, TALLER Y FINANZAS", text: "En Tienda: botones limpios (+1 destacado), buscador sin mayúsculas forzadas con botón para borrar y «Vender sobras» solo si ya hay piezas. En Taller: hoja organizada en 3 pasos y un solo estado. En Finanzas: 2 pestañas (Por aprobar / Movimientos y Sheets) y gastos con signo menos." },
        { type: "OPERACIONES, IA Y ÓRDENES", text: "En Operaciones: barra única de comercio común y botones Todas/Ninguna, filtros deslizables en móvil en Bitácora IA y modal sin botón repetido. En Órdenes: pestañas que caben bien en 360px, primero «Requieren tu acción» y acciones de Marketing validadas por el CEO clasificadas correctamente en «En Proceso»." }
      ]
    },
    {
      version: "2.1.48",
      date: "2026-12-19",
      title: "Sala de Mando (CEO) y Marketing mucho más claros y directos",
      highlights: [
        { type: "SALA DE MANDO (CEO)", text: "Diseño en 3 zonas limpias: cabecera sin botones repetidos (queda el acceso directo a Auxiliar), 3 indicadores principales (Saldo, Gasto neto e Hitos de la fase), bandeja «Por revisar hoy» con las plantillas plegadas para centrar la mirada en aprobar o pedir cambios, pulso de fase con nombres de equipo claros y 2 tarjetas equilibradas (Permiso de Vuelo AESA y Prensa CEO con los comunicados dentro)." },
        { type: "MARKETING · IDENTIDAD", text: "Ahora se usa siempre la palabra «Logo» (en lugar de «Escudo») en toda la zona de marca, avisos, inicio y guía del rol. El formulario de Eslogan y Logo pasa al frente junto a la vista previa actual, y los datos del cohete y costes quedan a mano a la derecha junto a los botones de Clasificación y Carta (cuando están activos)." },
        { type: "MARKETING · CAMPAÑAS", text: "Los 4 paquetes de campaña se ven ahora en una cuadrícula equilibrada 2×2. Si no hay saldo libre suficiente para un paquete, el botón lo avisa antes de abrir el formulario. Las acciones enviadas son más compactas con una sola etiqueta de turno (1/3, 2/3 o aprobada), y el aviso rojo de Campañas solo se enciende cuando hay algo devuelto o denegado que requiere corregir." },
        { type: "PRIVACIDAD Y CLARIDAD", text: "En la pantalla de Marca ya no se muestra el desglose numérico del cálculo interno ni el radar anónimo del aula, para que Marketing se centre en crear la identidad, las campañas y los anuncios del equipo." }
      ]
    },
    {
      version: "2.1.47",
      date: "2026-12-19",
      title: "Barra superior más limpia, mejor apoyo al Auxiliar y 6 correcciones rápidas",
      highlights: [
        { type: "MENÚ Y MÓVIL", text: "La pestaña de contratos ahora se llama «🤝 Contratos» para dejar más aire en móvil. Se ha quitado la chuleta repetida del menú «⋯ Más» (sigue disponible con su descarga en PDF dentro de ⚙️ Menú → guía del rol), y el encabezado del alumno queda en una sola fila en móviles pequeños con el icono 🃏 para ver que al pulsarlo se abre la Carta." },
        { type: "INICIO Y BRÚJULA", text: "En móvil, la tarjeta «Tu Turno Hoy» aparece ahora lo primero en Inicio para saber qué hacer sin deslizar, y al pulsar «Ir a la tarea» en CEO o Finanzas te lleva directamente a la bandeja de pendientes. Cuando ya estás en la pestaña correcta, la brújula superior ocupa solo una línea." },
        { type: "ROL AUXILIAR", text: "Textos más claros para el 6.º socio (sin la palabra «paridad»), acceso propio «Panel Auxiliar» cuando aún no tiene departamento, botón rápido de «Voto pendiente» si hay votaciones abiertas y aviso visible también en Entregables." },
        { type: "FALLOS CORREGIDOS", text: "Mejor contraste en el aviso de «Cierre inminente» y en los botones rosa al pasar el ratón; aviso activo cuando el profe devuelve la Hoja de Taller; el CEO ya no ve el botón de retirar anuncios de 2.ª mano que solo gestiona Finanzas; y cambiar de opción en Marketing (Eslogan/Escudo) ya no borra el enlace que estabas pegando." }
      ]
    },
    {
      version: "2.1.46",
      date: "2026-12-19",
      title: "Puesta a punto integral de todas las pestañas de alumno",
      highlights: [
        { type: "ERRORES CORREGIDOS", text: "Corregidos los fallos al abrir «Novedades» y «Sugerir mejora» desde el menú ⚙️, el error al consultar compras de 2.ª mano denegadas en Órdenes, y los avisos de fichas de IA anuladas para que abran directamente la Bitácora IA." },
        { type: "INICIO Y NAVEGACIÓN", text: "En Inicio ya se muestran bien las piezas del cohete en Taller, la nota media real, el estado exacto del Permiso de Vuelo (AESA) y las ventas de 2.ª mano pendientes de Finanzas. Al cambiar de pestaña siempre se vuelve arriba y se abre la subpestaña correcta (sin quedarse atrapado en Liga o Notas)." },
        { type: "ROL AUXILIAR Y FECHAS", text: "Si el 6.º socio (Auxiliar) tiene PIN pero aún no tiene departamento, el CEO ya puede solicitar su vinculación. El Auxiliar descarga ahora su propia chuleta en PDF, ve su franja de apoyo en Ingeniería, Operaciones y Marketing, y en Fechas se muestran siempre los plazos actualizados." },
        { type: "MÓVIL Y LENGUAJE CLARO", text: "Más espacio en móvil en la Tienda, los filtros de Finanzas y la recepción de Taller; contadores en las pestañas de Órdenes; 3 botones claros en Marketing (Eslogan y Escudo, Solo Eslogan o Solo Escudo); y textos más sencillos en toda la app sin jerga innecesaria." }
      ]
    },
    {
      version: "2.1.45",
      date: "2026-12-19",
      title: "Ajuste visual de la Carta Oficial en pantallas compactas",
      highlights: [
        { type: "CARTA OFICIAL", text: "Corregida la alineación del hexágono del IGE, la etiqueta de nivel («IGE · ACERO» y superiores) y los marcadores de Eficiencia E y Altura Récord para que no se partan en dos líneas ni se desplacen hacia arriba en portátiles, móviles o al usar el zoom de texto." }
      ]
    },
    {
      version: "2.1.44",
      date: "2026-12-18",
      title: "Ruta guiada con globos rojos flotantes para que no se pase ningún contrato",
      highlights: [
        { type: "AVISO EN BARRA Y CONTRATOS", text: "Añadido un globo rojo flotante en la esquina superior de «🚀 Mi Startup y Contratos», en la subpestaña «🤝 Contratos» y en cada pestaña de fase abierta sin firmar (con pulso suave cuando faltan 48 horas o menos para el cierre)." },
        { type: "GUÍA PASO A PASO", text: "Al entrar en Contratos se abre directamente la fase que falta por firmar con una franja guía para el CEO (y aviso para que el resto de socios se lo recuerde al CEO en clase). Todo desaparece automáticamente al firmar." }
      ]
    },
    {
      version: "2.1.43",
      date: "2026-12-18",
      title: "Estado del equipo con entregables pendientes e intercambio Contratos / Auxiliar en Inicio",
      highlights: [
        { type: "ESTADO DEL EQUIPO", text: "El resumen departamental que ve el CEO incluye ahora los entregables abiertos de cada departamento que todavía faltan por enviar (no solo las devoluciones), evitando que aparezcan «Al día» antes de entregar." },
        { type: "CONTRATOS EN INICIO", text: "Cuando la ventana de contratos está abierta, «Tus herramientas de CEO» prioriza Contratos Comerciales en lugar de Auxiliar (incluso tras firmar), y se añade un botón rápido en la cabecera de herramientas de Inicio para ir a Contratos o a Auxiliar." }
      ]
    },
    {
      version: "2.1.42",
      date: "2026-12-18",
      title: "Entregables propios del CEO en «Tu turno ahora» y título visible en todas las tarjetas",
      highlights: [
        { type: "ENTREGABLES CEO", text: "Corregido el fallo por el que los entregables propios del CEO (como la Nota de prensa) aparecían en «Esperando a otros» en lugar de «Tu turno ahora»." },
        { type: "TARJETAS DE ENTREGA", text: "Todas las tarjetas y filas plegadas de Entregables muestran ahora su nombre oficial completo junto a la asignatura." }
      ]
    },
    {
      version: "2.1.41",
      date: "2026-12-18",
      title: "Saldo libre claro para el CEO, acceso directo a Contratos y margen de 3 h en visado automático",
      highlights: [
        { type: "TESORERÍA Y 1.ª COMPRA", text: "En la Sala de Mando, la barra superior y el Inicio, el CEO ve ahora el saldo libre real cuando Finanzas ya ha aprobado una compra pendiente de que Operaciones la registre en Taller, junto con el aviso claro de en qué paso está la primera compra (pendiente de Finanzas, pendiente de Operaciones o ya recibida aunque sea parcialmente)." },
        { type: "ACCESO A CONTRATOS", text: "Añadido acceso directo a Contratos Comerciales tanto en la cabecera de la Sala de Mando como en las herramientas principales del CEO en Inicio, con distribución equilibrada en móvil, tablet y ordenador." },
        { type: "VISADO AUTOMÁTICO", text: "Cuando un departamento entrega un documento con enlace Drive cuando faltan menos de 24 horas para el cierre, el sistema respeta ahora un margen de 3 horas (con tope en la fecha límite) antes de elevarlo automáticamente al profesorado." }
      ]
    },
    {
      version: "2.1.40",
      date: "2026-12-18",
      title: "Control del mensaje de bienvenida y rúbricas oficiales de Lengua Castellana",
      highlights: [
        { type: "BIENVENIDA", text: "Nuevo selector en Módulos Activos (Coordinación) para elegir si el mensaje inicial al entrar aparece siempre, solo una vez por usuario o permanece desactivado. Arreglado además el fallo por el que volvía a salir tras cerrar sesión (y sigue pudiendo abrirse en cualquier momento desde la Guía)." },
        { type: "LENGUA (2,5 %)", text: "Incorporadas las cuatro rúbricas oficiales de géneros periodísticos y publicitarios (Nota de prensa, Anuncio publicitario, Reportaje y Noticia), con 5 puntos en criterios comunes (1,25 por criterio), 5 puntos en criterios específicos del formato (2,5 por bloque) y la escala de valoración global." },
        { type: "VISOR Y ALUMNADO", text: "El profesorado puede puntuar directamente con botones rápidos o casilla numérica en el visor y descargar el informe en PDF con los puntos reales; el alumnado ve sus resultados y niveles en su ficha." }
      ]
    },
    {
      version: "2.1.39",
      date: "2026-12-18",
      title: "Pantallas más claras para el alumnado: Banco de Pruebas, Taller y Entregables",
      highlights: [
        { type: "BANCO DE PRUEBAS", text: "Nuevo diseño más limpio a ancho completo con tres marcadores principales (Mejor E, Altura Récord y Verificados), un único botón para registrar vuelos y una ventana guiada en tres bloques con opción de repetir el último ensayo." },
        { type: "TALLER", text: "Separado en dos pestañas claras: «Piezas y Cohete» (con lenguaje sencillo «En cohete» y «En caja», coste directo y menú compacto para separar o vender sobrantes) y «Hoja de Taller» (que se abre automáticamente si Operaciones o el CEO la devuelven)." },
        { type: "ENTREGABLES", text: "Nueva bandeja organizada por prioridad en todos los roles: «Tu turno ahora» arriba, «Esperando a otros» en filas compactas desplegables y «Entregadas al profesorado» plegado, con cabecera y botones más directos." },
        { type: "SUPERMARS-KET", text: "Pequeños ajustes de limpieza: eliminado el botón duplicado de material especial fuera de su pestaña, categorías en tira deslizable en móvil y tarjetas de producto más claras." }
      ]
    },
    {
      version: "2.1.38",
      date: "2026-12-17",
      title: "Solicitud rápida de packs de Marketing sin documento previo y accesos corregidos",
      highlights: [
        { type: "MARKETING", text: "Para pedir un paquete de publicidad a Finanzas ya no hace falta crear ni adjuntar ningún documento de Google Drive: basta con elegir el motivo principal entre 8 opciones oficiales. El enlace de Drive solo se pedirá después, al entregar cada acción publicitaria." },
        { type: "FINANZAS", text: "El motivo elegido por Marketing se muestra directamente en la bandeja y en el aviso de Finanzas (también en móvil), junto con opciones actualizadas si se deniega la solicitud. Los paquetes antiguos conservan su enlace anterior." },
        { type: "NAVEGACIÓN", text: "Corregidos los accesos directos «Campañas y Anuncios» (en la portada de Marketing) y «Bitácora IA» (en la portada de Operaciones) para abrir directamente su pestaña." }
      ]
    },
    {
      version: "2.1.37",
      date: "2026-12-17",
      title: "Carta Oficial sin recortes e Informe de Fase por clase",
      highlights: [
        { type: "CARTA OFICIAL", text: "Mejorado el ajuste de la ventana de la Carta Oficial para que se vea completo el progreso de nivel sin recortes y adaptado el tamaño del eslogan (hasta en dos líneas) para que se lea entero." },
        { type: "COORDINACIÓN", text: "Nuevo botón «Informe de Fase» en Fases y Plazos y en Resumen Hoy para generar un PDF por clase (A–F) con las empresas y los entregables que aún les faltan." }
      ]
    },
    {
      version: "2.1.36",
      date: "2026-12-16",
      title: "5 nuevas medallas departamentales con efecto retroactivo",
      highlights: [
        { type: "FINANZAS", text: "Se añaden dos nuevos logros en la Vitrina de Medallas: «Cuentas Claras» (dos entregas seguidas de Economía sin devoluciones y con buena nota) y «Reserva Estratégica» (mantener un buen colchón de liquidez en fases avanzadas)." },
        { type: "TÉCNICO Y OPERACIONES", text: "Llegan «Plano Maestro» (para Técnico, al combinar un gran Informe Preliminar con la Licencia AESA aprobada) y «Diario de Hangar» (para Operaciones, al registrar el montaje en la Hoja de Taller junto con vuelos verificados)." },
        { type: "MARKETING", text: "Nueva medalla «Identidad Estelar» para reconocer a los equipos que entregan su identidad de marca de diciembre y ya lucen logotipo y eslogan oficiales." },
        { type: "EFECTO RETROACTIVO", text: "Si tu startup ya cumplía los requisitos de cualquiera de estas 5 medallas, se desbloquearán automáticamente." }
      ]
    },
    {
      version: "2.1.35",
      date: "2026-12-16",
      title: "SuperMARS-ket unificado (B2C + 2.ª mano) y compraventa B2B exprés sin documentos",
      highlights: [
        { type: "TIENDA UNIFICADA", text: "El SuperMARS-ket junta el catálogo oficial y la segunda mano en una sola vista: debajo de cada pieza aparece un aviso amarillo con el precio desde €/ud y el ahorro real frente al precio Brent si hay ofertas (si no hay, no ocupa espacio), más un filtro rápido «♻️ Con 2.ª mano»." },
        { type: "VENTA B2B EN 2 CLICS", text: "Al vender sobras desde Taller ya no hace falta rellenar ningún documento de Google Docs: solo eliges el motivo en la lista y escribes el precio en formato numérico (hasta 999,99 €v)." },
        { type: "COMPRA DIRECTA Y FINANZAS", text: "Pedir un lote de segunda mano tampoco pide Google Docs, avisa si ya tienes esa pieza en tu carrito oficial y permite a Finanzas retirar sus propios anuncios en 1 clic." },
        { type: "ADUANA DOCENTE", text: "El profesorado puede rechazar traspasos entre startups eligiendo entre 6 motivos oficiales (incluido control antimonopolio, especulación o colusión)." }
      ]
    },
    {
      version: "2.1.34",
      date: "2026-12-16",
      title: "Nueva portada Startup HQ, barra superior limpia y Marca unificada",
      highlights: [
        { type: "PORTADA STARTUP HQ", text: "Al entrar como alumno verás tu tarjeta de startup (escudo, medallas, Liga e IGE), lo que te toca hacer hoy, el estado de tu equipo y tus herramientas en 1 clic." },
        { type: "BARRA SUPERIOR LIMPIA", text: "La barra superior del alumnado se simplifica a 1 fila con saldo, IA y un menú único (⚙️) que agrupa Modo Calma, tamaño de texto, tu Chuleta rápida, Novedades y Salir." },
        { type: "GUÍA = CHULETA", text: "La Guía rápida de cada puesto ahora muestra directamente tu Chuleta de 3 minutos y permite descargarla en PDF A4." },
        { type: "MARCA Y ESLOGAN", text: "Al entregar 1A o 1B. Marca con tu Google Doc (incluyendo escudo y eslogan dentro), ya cuenta automáticamente para la Carta Oficial, y puedes pedir cambios de eslogan o escudo en cualquier fase." }
      ]
    },
    {
      version: "2.1.33",
      date: "2026-12-16",
      title: "Acertijos en clave para la Vitrina de Medallas",
      highlights: [
        { type: "VITRINA DE MEDALLAS", text: "Las pistas de las medallas bloqueadas ahora se muestran como acertijos en clave espacial para orientar al equipo sin desvelar la solución, y los logros secretos (???) permanecen totalmente clasificados." }
      ]
    },
    {
      version: "2.1.32",
      date: "2026-12-16",
      title: "Bloqueo estricto de Fase II mientras Fase I esté activa",
      highlights: [
        { type: "CONTROL DE FASES", text: "Cuando Coordinación mantiene activa la Fase I manualmente, la Fase II, el Banco I+D y el Diario de Vuelo quedan bloqueados hasta abrir la Fase II. La Licencia de Vuelo AESA sigue disponible en cuanto se entrega el Informe Preliminar y se realiza la primera compra." },
        { type: "PISTAS EN VITRINA", text: "Al pulsar sobre cualquier medalla bloqueada (???) en la Vitrina de tu Carta Oficial, verás una pista en clave sobre su departamento para orientar a tu equipo sin desvelar el secreto." }
      ]
    },
    {
      version: "2.1.31",
      date: "2026-12-16",
      title: "Aviso preciso de plazos y retrasos en Evaluación Docente",
      highlights: [
        { type: "EVALUACIÓN Y PLAZOS", text: "El aviso ⏰ Retraso aparece únicamente cuando ya ha vencido la fecha límite real de un entregable (respetando fechas modificadas manualmente). Si todavía está en plazo pero quedan 3 días o menos, muestra ⏳ Cierra en Xd." }
      ]
    },
    {
      version: "2.1.30",
      date: "2026-12-15",
      title: "Acceso directo a la tabla de 🏆 Liga",
      highlights: [
        { type: "LIGA Y MI STARTUP", text: "Al pulsar la pestaña 🏆 Liga entras directamente a la Clasificación (con el botón 🃏 Mi Carta integrado), y la pestaña 🚀 Mi Startup y Contratos queda enfocada únicamente en Contratos y Sponsors." }
      ]
    },
    {
      version: "2.1.29",
      date: "2026-12-15",
      title: "Pestaña propia 🏆 Liga en la barra principal de navegación",
      highlights: [
        { type: "NAVEGACIÓN DE ALUMNOS", text: "El acceso a la Clasificación pasa de la cabecera superior a una pestaña fija 🏆 Liga en la barra principal de todos los puestos (cuando la Liga está activa), dejando más limpio el encabezado de la startup." }
      ]
    },
    {
      version: "2.1.28",
      date: "2026-12-15",
      title: "Clasificación en acceso rápido y Órbita. + mejoras en panel docente",
      highlights: [
        { type: "CLASIFICACIÓN EN 1 CLIC", text: "Añadido el botón 🏆 Clasificación en la barra superior de todos los puestos de alumno (junto al acceso a Mi Carta), en Marca e Identidad y en la portada de Coordinación." },
        { type: "ÓRBITA. DIGITAL E IMPRESA", text: "La portada de Órbita. muestra ahora la clasificación en directo debajo de Las 10 más leídas, y el Estudio Impreso A3 permite incluir la tabla completa (1 columna o 2 columnas de 16+16) en la contraportada." },
        { type: "AJUSTES DOCENTES", text: "Corregida la visualización de Inspeccionar Dossiers en Coordinación, evitado el solapamiento en el Filtro de Clases, ordenado el selector de entregables por fases (FI–FIV) y alineada la cabecera de Fases y Plazos." }
      ]
    },
    {
      version: "2.1.27",
      date: "2026-12-15",
      title: "Respuesta inmediata en el IGE y las barras de los 5 puestos",
      highlights: [
        { type: "FINANZAS Y MARKETING", text: "Aprobar compras, adquirir paquetes de campañas publicitarias y enviar acciones avaladas por el CEO ya suma avance inmediato en la barra del puesto y en el IGE global, contando el gasto en campañas como inversión productiva." },
        { type: "CEO, TÉCNICO Y OPERACIONES", text: "Firmar el contrato de fase, avanzar en el Informe Preliminar, montar la lista de materiales (BOM), registrar vuelos con vídeo, recepcionar pedidos y trabajar la Hoja de Taller también mueven la barra del rol y el IGE en el momento." },
        { type: "EQUILIBRIO Y TOPE JUSTO", text: "Todos los avances diarios tienen tope para evitar trampas, mantienen la penalización si la empresa entra en números rojos y reservan el techo de la carta (Oro y Élite) a los resultados reales verificados y calificados." }
      ]
    },
    {
      version: "2.1.26",
      date: "2026-12-15",
      title: "Nuevo menú lateral de Coordinación y selector de entregable por asignatura",
      highlights: [
        { type: "COORDINACIÓN ORDENADA", text: "Nuevo menú lateral fijo en ordenador (colapsable) y cajón desplegable en móvil, con 3 accesos fijos arriba (Resumen Hoy, Trámites y Evaluación) y 4 carpetas ordenadas debajo que integran Gamificación, Órbita., Dossiers y Catálogo en un solo lugar." },
        { type: "PORTADA RESUMEN HOY", text: "Al entrar como Coordinación verás 4 tarjetas claras con lo pendiente del día y accesos en 1 clic a Trámites, Evaluación, Buzón, Avisos HR y Startups." },
        { type: "SELECTOR DE ENTREGABLE POR ASIGNATURA", text: "En Evaluación, el profesorado y Coordinación pueden elegir un entregable concreto dentro de su materia para filtrar startups, abrir el visor split-screen directo y corregir sin ruido del resto de entregas." }
      ]
    },
    {
      version: "2.1.25",
      date: "2026-12-15",
      title: "Acceso rápido a empresas TEST en 1 clic, notas semilla por fase y ajuste del logo",
      highlights: [
        { type: "ACCESO RÁPIDO TEST (COORDINACIÓN)", text: "En el Llavero Maestro, cada empresa de pruebas (TEST-0000 a TEST-4444) incluye el botón «🔑 Entrar» para abrir cualquiera de sus 6 puestos en 1 clic sin teclear códigos." },
        { type: "NOTAS SEMILLA Y ETIQUETA HUD", text: "TEST-2222, TEST-3333 y TEST-4444 incluyen notas iniciales en sus entregas previas para probar el Acta General y el IGE, además de una etiqueta rosa «🧪 ENTORNO TEST · FASE ...» en la cabecera." },
        { type: "AJUSTE VISUAL DEL LOGO", text: "Corregido el recorte lateral del marco cian en los emblemas de empresa." }
      ]
    },
    {
      version: "2.1.24",
      date: "2026-12-15",
      title: "Corrección del reseteo TEST y nuevas empresas de prueba por fase (TEST-2222, TEST-3333, TEST-4444)",
      highlights: [
        { type: "RESETEO TEST REPARADO", text: "Solucionado el error de servidor al resetear TEST-1111 y el resto de empresas de prueba desde el Llavero Maestro." },
        { type: "NUEVAS EMPRESAS TEST POR FASE", text: "Añadidas TEST-2222 (Fase II), TEST-3333 (Fase III) y TEST-4444 (Fase IV) con todas las entregas previas, compras, licencia AESA y vuelos ya completados, listas para probar o resetear en 1 clic sin afectar a las clases A–F." }
      ]
    },
    {
      version: "2.1.23",
      date: "2026-12-15",
      title: "Entregables solo de fase activa/pasadas, candado de compra en AESA y aviso inicial al Técnico",
      highlights: [
        { type: "SIN SPOILERS DE FASES FUTURAS", text: "Tanto en Entregables como en las Chuletas A4 (alumnos y Coordinación), solo aparecen los entregables de la fase activa y las ya pasadas." },
        { type: "LICENCIA AESA CON PRIMERA COMPRA", text: "Para pedir la Licencia de Lanzamiento AESA, el equipo necesita tener entregado el Informe Técnico Preliminar y al menos una compra aprobada por Finanzas y comprada por Operaciones." },
        { type: "AVISO DE PRIMERA COMPRA AL TÉCNICO", text: "Al entrar el Técnico sin compras realizadas, aparece un recordatorio claro al inicio y en Ingeniería con acceso directo al SUPER-MARSKET." }
      ]
    },
    {
      version: "2.1.22",
      date: "2026-12-15",
      title: "Paleta Cyberpunk unificada con rosa neón y barra superior a todo lo ancho",
      highlights: [
        { type: "DISEÑO CYBERPUNK UNIFICADO", text: "Todas las casillas y paneles comparten ahora una base limpia y uniforme: el cian guía las acciones principales, el rosa Cyberpunk da contraste en fases, avisos y Órbita., y verde/ámbar/rojo quedan reservados solo para estados reales." },
        { type: "BARRA SUPERIOR REPARTIDA", text: "Las pestañas principales de alumnos y docentes se reparten a todo lo ancho en ordenador y el botón «⋯ Más» queda anclado al margen derecho para localizarlo al instante." },
        { type: "MODO CALMA PROTEGIDO", text: "El Modo Calma atenúa automáticamente los nuevos brillos y acentos rosas para quienes necesiten una pantalla con menor estimulación visual." }
      ]
    },
    {
      version: "2.1.21",
      date: "2026-12-15",
      title: "Desglose de barras por departamento, Pulso del CEO más claro y flujos en Chuletas A4",
      highlights: [
        { type: "DESGLOSE DE BARRAS IGE", text: "Al abrir el Desglose IGE de cualquier startup en Coordinación, ahora puedes pinchar cada una de las 5 barras (CEO, TEC, FIN, OPS, MKT) para ver al detalle su base, trabajo operativo, nota académica y bonus por medallas." },
        { type: "PULSO DEPARTAMENTAL DEL CEO", text: "Al pulsar un chip pendiente (TÉC, FIN, MKT, OPS) en la Sala de Mando del CEO se abre un resumen rápido con la lista exacta de tareas bloqueadas (carrito, solicitudes I+D, marca, campañas, Bitácora IA o entregables) y botones directos solo cuando hay una pantalla útil a la que saltar." },
        { type: "FLUJOS EN CHULETAS A4", text: "Las Chuletas A4 de cada departamento de alumnos ahora explican paso a paso los 4 flujos principales de trabajo con sus compañeros y recuerdan el permiso obligatorio de Google Drive." }
      ]
    },
    {
      version: "2.1.20",
      date: "2026-12-14",
      title: "Cronograma oficial de fases editable en Coordinación y barra simplificada para alumnos",
      highlights: [
        { type: "CRONOGRAMA EN COORDINACIÓN", text: "Coordinación ya puede editar las fechas de inicio y cierre de las 5 Fases (I–V) desde Control Rápido de Fases; toda la app (Brújula, Dossier, Hoja de Ruta docente y Chuletas A4) usa ese calendario oficial." },
        { type: "BARRA DE ALUMNOS SIN AGOBIOS", text: "La navegación de cada startup deja en primer plano 3 pestañas esenciales (su puesto, Entregables y Mi Startup y Contratos) y agrupa Órbita., Seguimiento de Órdenes, Trámites y la Chuleta PDF en «⋯ Más»." },
        { type: "CHULETAS A4 POR DEPARTAMENTO", text: "Cada alumno puede descargar su ficha de 1 página A4 con su misión, entregables por fase y fechas reales; Coordinación puede imprimir los 5 roles juntos desde Evaluación o Control de Fases." }
      ]
    },
    {
      version: "2.1.19",
      date: "2026-12-14",
      title: "Panel docente más claro: Tu Hoja de Ruta Hoy, menú simplificado y Chuletas A4 por asignatura",
      highlights: [
        { type: "HOJA DE RUTA DOCENTE", text: "Al entrar como profesor de asignatura verás el bloque plegable «🧭 Tu Hoja de Ruta Hoy» con la fase activa, solo tus entregables abiertos o pendientes con su fecha de cierre real y un botón directo para empezar a corregir." },
        { type: "INTERFAZ SIN RUIDO", text: "La barra superior docente deja en primer plano únicamente lo esencial (Mis Entregas y Notas y, si aplica a tu materia, tus trámites) y agrupa Avisos HR, Contratos, Buscar Startup y la Chuleta PDF en «⋯ Más opciones»." },
        { type: "CHULETAS A4 PARA EL CLAUSTRO", text: "Cada docente puede descargar su ficha resumen de 1 página en PDF A4 con sus entregables, fechas reales y rutina de 3 pasos; Coordinación puede imprimir las 6 fichas del claustro juntas desde Evaluación y Actas." }
      ]
    },
    {
      version: "2.1.18",
      date: "2026-12-14",
      title: "Protección de códigos de empresa y ajuste fino de barras fijas al hacer scroll",
      highlights: [
        { type: "LLAVERO Y ACCESOS", text: "Corregido un fallo por el que, al guardar ciertos cambios de Coordinación, algunas startups podían perder su código original de acceso y regenerarse como CO_-1010 en el Llavero Maestro." },
        { type: "BARRAS FIJAS AL DESPLAZAR", text: "Las barras superiores de SUPER-MARSKET, el Filtro de Clases docente, Órbita. y el Estudio A3 ahora se pegan al borde superior cuando la cabecera principal sube fuera de la pantalla, sin dejar huecos ni texto asomando por encima." }
      ]
    },
    {
      version: "2.1.17",
      date: "2026-12-14",
      title: "Scroll fluido en tablas, cabeceras ajustadas, Órbita. y Consulta Rápida",
      highlights: [
        { type: "TABLAS Y SCROLL", text: "Al llegar arriba o abajo en cualquier tabla o lista (Liga Aeroespacial, Medallas, Acta, Contratos, Finanzas o Taller), la página sigue subiendo o bajando con naturalidad manteniendo fijos los títulos de las columnas." },
        { type: "ÓRBITA. Y BARRAS FIJAS", text: "Las barras superiores de Órbita., el Filtro de Clases docente, SUPER-MARSKET y el Estudio A3 se ajustan exactamente a la altura real de la cabecera sin dejar huecos ni tapar pestañas, y las secciones de Órbita. ya no muestran barra horizontal gris en ordenador." },
        { type: "VENTANAS Y CONSULTA RÁPIDA", text: "Mejorada la Consulta Rápida de Startup con más ancho, buscador fijo y un solo scroll, y eliminados los botones de Cerrar o Cancelar duplicados en todas las ventanas emergentes." }
      ]
    },
    {
      version: "2.1.16",
      date: "2026-12-14",
      title: "Hotfix Reactividad y Sincronización del Carrito, BOM y Cola de Órbita.",
      highlights: [
        { type: "CARRITO Y BOM", text: "Corregido el bloqueo silencioso al añadir, restar o borrar artículos del carrito y al actualizar el BOM cuando estaba activo el precinto de seguridad de estado (Object.seal): ahora el botón, los badges en catálogo, el modal del carrito y la sincronización en servidor se actualizan al instante." }
      ]
    },
    {
      version: "2.1.15",
      date: "2026-12-13",
      title: "Experiencia Premium Móvil/Escritorio (Sticky, Tablas, Modales y Buzón HR Opcional)",
      highlights: [
        { type: "BUZÓN HR (DOC_2)", text: "Enviar un aviso confidencial al Claustro ya no exige enlace obligatorio a Google Drive: basta con elegir el departamento y el motivo tipificado (el enlace queda opcional para evidencias)." },
        { type: "TABLAS Y NAVEGACIÓN STICKY", text: "Corregido el anclaje sticky en toda la app (overflow-x-clip), saneadas todas las tablas docentes y de alumnos (Medallas por Empresa, Liga IGE, Acta, Llavero, Historial €v) sin huecos al subir, con contención de scroll móvil y barras fijas en SUPER-MARSKET, Órbita. y filtros docentes." },
        { type: "MODALES, CARTAS Y TÁCTIL", text: "Botón Atrás del móvil integrado con modales y onboarding, cierre tocando fuera, medallas bloqueadas y emblema 🃏 sin recortes, Voto de Calidad y Estudio A3 adaptados a móvil/tablet, prevención de zoom automático en iPad y botones táctiles de 44 px en Visor Split-Screen y Acta." }
      ]
    },
    {
      version: "2.1.14",
      date: "2026-12-13",
      title: "Estudio Impreso A3 Blindado y Gala Final Fase V Pulida",
      highlights: [
        { type: "ESTUDIO A3", text: "Bloqueo real de ediciones marcadas como Definitivas hasta pulsar Reabrir Edición; confirmación antes de auto-maquetar (incluyendo ya la Página 5); medición exacta de páginas y faldones sin falsos avisos; y aviso antes de imprimir si alguna página excede el A3." },
        { type: "GALA FASE V", text: "Confirmación antes de cambiar finalistas con datos publicados; conservación de lanzamientos sin guardar; apertura directa de Acta y Diplomas sin bloqueos del navegador; exclusión de cohetes fallidos (0 mm) del podio sugerido con aviso de empates; Proyector limpio en pantalla completa; y Diplomas PDF ajustados a 1 hoja por galardón." }
      ]
    },
    {
      version: "2.1.13",
      date: "2026-12-13",
      title: "Visor Docente Mejorado, Búsqueda Rápida de Startups y Llavero Seguro",
      highlights: [
        { type: "VISOR Y EVALUACIÓN", text: "El visor split-screen incluye subsanaciones reenviadas (manteniendo visibles las empresas sin entregar para calificar tras el cierre), cierra con Escape, actualiza al instante el contador y el PDF de nota, y muestra el suelo real de materiales en FyQ." },
        { type: "CLAUSTRO Y ÓRBITA.", text: "Consulta rápida con lupa para saltar en 1 clic a cualquier startup; LYE accede directo a la Bitácora IA y puede anular fichas con motivo y aviso; LEN puede abrir y editar sus borradores en Órbita.; AESA reconoce el enlace abierto automáticamente; y BIO consulta el Acta sin botones muertos." },
        { type: "COORDINACIÓN Y LLAVERO", text: "Confirmación antes de regenerar códigos, PINs, cerrar contratos o abrir/bloquear fases de golpe; los avisos ya no muestran PINs en pantalla; buscador del Llavero compatible con códigos; interruptores de módulos movidos a Configuración; y validación de fechas en el Cronograma." }
      ]
    },
    {
      version: "2.1.12",
      date: "2026-12-13",
      title: "Marca con Vista Previa, Órbita. más Clara, Bitácora IA, Carta y Contratos",
      highlights: [
        { type: "MARCA Y PRENSA", text: "Vista previa en directo del escudo al pegar el enlace de Drive, el CEO ve la imagen propuesta antes de aprobar y las notas de prensa muestran si están en revisión de Redacción o ya publicadas en Órbita. con acceso directo al artículo." },
        { type: "ÓRBITA.", text: "Buscador por nombre o clase en Quién es quién y destaque visual de tu propia startup." },
        { type: "IA Y GOBERNANZA", text: "Bitácora de IA ordenada poniendo primero las fichas diarias aprobadas; buzón confidencial HR y votaciones de junta con confirmación explícita y casilla de permisos de Drive." },
        { type: "CARTA Y CONTRATOS", text: "Aviso visual en el logo para descubrir la Carta de Empresa, progreso entre niveles Acero, Cian, Oro y Élite, botón para volver a la vitrina desde una medalla, cuenta atrás de cierre y etiquetas claras en contratos." }
      ]
    },
    {
      version: "2.1.11",
      date: "2026-12-13",
      title: "Acceso y Móvil más Cómodos, Entregables con Semáforo y Compras B2C/B2B",
      highlights: [
        { type: "ACCESO Y MÓVIL", text: "El teclado numérico ya permite borrar cifra a cifra (⌫), muestra ayuda si olvidaste tu PIN, limpia la pantalla del modo Lector Invitado en móvil con botón directo de Salir y mejora el botón de Menú." },
        { type: "ENTREGABLES", text: "La etiqueta «⚡ Elevado por plazo» ya es visible en todas las pantallas, el modal de entrega incluye 3 comprobaciones en vivo antes de enviar tu enlace Drive y cada tarjeta muestra de quién es el turno y la cuenta atrás." },
        { type: "COMPRAS Y TALLER", text: "El chip de Operaciones del CEO ya abre sus pedidos pendientes, Técnico puede reabrir en 1 clic un pedido B2C denegado en el carrito y cancelar ofertas de 2.ª mano pendientes de Finanzas, Operaciones puede copiar la lista de recados sin precios €v y la Hoja de Taller sube directo al CEO en Fase III." },
        { type: "MERCADO 2.ª MANO", text: "Añadido el Semáforo de Precio Justo (🟢 Chollo/Buen precio, 🟡 Similar, 🔴 Más caro) en el Mercado de 2.ª mano, Finanzas y Aduana, además de acceso directo al Catálogo cuando se aprueba un Material Especial I+D y coste en céntimos (0.01) en vuelos." }
      ]
    },
    {
      version: "2.1.10",
      date: "2026-12-13",
      title: "Mercado de 2.ª Mano, Cambio de Nombre, Marketing, Sanciones y Enlaces Drive",
      highlights: [
        { type: "MERCADO 2.ª MANO", text: "Corregido el fallo que impedía a Finanzas aprobar y publicar ofertas de material sobrante en el Mercado de 2.ª mano." },
        { type: "TRÁMITES Y GOBERNANZA", text: "Si retiras una solicitud de cambio de nombre mientras sigue pendiente se te reembolsa la tasa; si Coordinación la deniega no se reembolsa y volver a presentarla cuesta 10 €v. Además, las votaciones en Asamblea piden confirmación previa, avisan a todo el equipo, no pueden cerrarse con cero votos, el Socio Auxiliar ya puede avisar en Buzón HR si falta su titular, y las sanciones muestran su impacto real en nota e IGE." },
        { type: "MARKETING Y CARTAS", text: "Lengua y Liderazgo ya aprueban directamente las acciones publicitarias al calificarlas sin esperar doble visto bueno. Las Cartas funcionan aunque solo estén activadas las Medallas y muestran «Próximamente» en vez de 0/32 si están apagadas." },
        { type: "ACCESO Y ENLACES DRIVE", text: "Si se bloquea el PIN tras varios fallos aparece el aviso de espera de 5 minutos, y el detector de Google Drive bloquea también las plantillas del Cronograma Maestro y avisa al pegar carpetas." }
      ]
    },
    {
      version: "2.1.09",
      date: "2026-12-13",
      title: "Auto-escalado < 24 h, Consejos en «Hoy te toca» y Novedades más Claras",
      highlights: [
        { type: "ANTI-ATASCO", text: "Si falta menos de 24 horas para la fecha límite de un entregable que ya tiene enlace de Google Drive válido y está esperando al CEO, el sistema lo eleva automáticamente al profesorado («⚡ Elevado por plazo») para que ningún equipo pierda la nota por un olvido." },
        { type: "HOY TE TOCA", text: "La brújula superior incorpora micro-recordatorios prácticos con lo que falta exactamente en cada paso y a qué compañero del equipo conviene avisar." },
        { type: "NOVEDADES", text: "Mejorada la lectura del Registro de Novedades en móvil para que las etiquetas no aplasten el texto y redactados los últimos cambios en lenguaje claro para toda la clase." }
      ]
    },
    {
      version: "2.1.08",
      date: "2026-12-13",
      title: "Ajustes de Estabilidad, Barril Brent, Contratos y Limpieza Interna",
      highlights: [
        { type: "DATOS & BRENT", text: "Reforzada la validación de fechas de entrega en horario de Madrid, limpieza automática de datos auxiliares al borrar empresas de prueba, actualización inmediata del marcador cuando cambia el precio del barril de Brent y registro correcto de dividendos aunque la empresa esté a 0 €v." },
        { type: "CONTRATOS & MARCA", text: "Precisión mejorada en los cálculos del precio del petróleo y su gráfica, texto aclarado en el contrato de liquidez, prevención de clics repetidos al vaciar el carrito y mejoras en votaciones de socios, escudo corporativo y estado de entrega en el Dossier." },
        { type: "LIMPIEZA", text: "Retirados controles y avisos antiguos que ya no se utilizaban para que la aplicación sea más ligera y rápida." }
      ]
    },
    {
      version: "2.1.07",
      date: "2026-12-13",
      title: "Seguridad Reforzada, Sincronización Fiable y Enlaces Protegidos",
      highlights: [
        { type: "SEGURIDAD & SESIONES", text: "Protección reforzada del servidor frente a accesos no autorizados, control de intentos de inicio de sesión, cierre automático si una empresa ha sido eliminada y separación estricta entre los permisos del profesorado de cada materia y Coordinación." },
        { type: "VALIDACIONES", text: "Bloqueo de fichas de Inteligencia Artificial ya archivadas o anuladas para evitar duplicados, registro exacto de la primera fecha de entrega y validación estricta de cantidades en pedidos y catálogo." },
        { type: "SINCRONIZACIÓN", text: "Guardado secuencial más fiable del carrito de compras y la lista de materiales (BOM), avisando si se pierde la conexión para evitar cambios fantasma." }
      ]
    },
    {
      version: "2.1.06",
      date: "2026-12-13",
      title: "Exportaciones Seguras, Carta «Próximamente» y Mejoras Sin Conexión",
      highlights: [
        { type: "TABLAS & CARTA", text: "Protección de las descargas en formato CSV/hoja de cálculo (llavero de claves, catálogo, notas, materiales y listas de compra) y aviso claro de «Próximamente» en la vitrina del reverso de la Carta Oficial cuando las medallas aún estén desactivadas." },
        { type: "SEGURIDAD", text: "Las votaciones de asamblea quedan reservadas exclusivamente al alumnado de cada startup, refuerzo en la comprobación de enlaces de documentos e imágenes de Órbita. y protección adicional del servidor." },
        { type: "PANELES", text: "Mejoras al usar la aplicación sin conexión, avisos claros en el visor de rúbricas cuando hay sanciones pendientes o decimales con coma, y soporte completo de Licencia AESA aprobada en los justificantes PDF." }
      ]
    },
    {
      version: "2.1.05",
      date: "2026-12-13",
      title: "Concurso Final (Fase V), Periódico A3, Órbita., Horario de Madrid y Hoja de Taller",
      highlights: [
        { type: "FASE V & PERIÓDICO A3", text: "Protección frente a ediciones simultáneas en el marcador de la Gala Final y en el Estudio Impreso A3, confirmaciones de guardado solo tras respuesta real del servidor y precarga de datos del último vuelo verificado." },
        { type: "ÓRBITA. & HORARIOS", text: "Lengua (LEN) ya puede ver y editar sus propios borradores en Órbita. antes de su publicación, filtro de vídeo en Quién es quién y unificación de todos los plazos y cortes del barril de Brent al horario oficial de Madrid." },
        { type: "HOJA DE TALLER & GUÍAS", text: "Diferenciación clara de los pasos intermedios de la Hoja de Taller entre Técnico y Operaciones sin marcarse como entregados antes de tiempo, guías de Liga/Carta actualizadas y voto del socio auxiliar visible en la brújula." }
      ]
    },
    {
      version: "2.1.04",
      date: "2026-12-13",
      title: "Sesiones Seguras, Backups, Resets y Confirmación Real de Cambios",
      highlights: [
        { type: "SESIONES & COPIAS", text: "Aislamiento total al cambiar de cuenta en un mismo ordenador o tablet, cierre automático si caduca la sesión, conservación de borradores de Lengua y copias de seguridad más completas." },
        { type: "FLUJOS FIABLES", text: "Eliminados los avisos verdes prematuros en pruebas de vuelo, votaciones, entregas de rol, claves y edición de Órbita.: ahora solo confirman cuando el servidor ha guardado el cambio." },
        { type: "CATÁLOGO & I+D", text: "Las piezas especiales I+D aprobadas se mantienen visibles en el catálogo sin borrarse por error, guardado de precios sin saltos y plazos iniciales alineados con los 24 entregables oficiales." }
      ]
    },
    {
      version: "2.1.03",
      date: "2026-12-13",
      title: "Evaluación Docente, Rúbricas Flexibles, Subsanaciones y Privacidad",
      highlights: [
        { type: "RÚBRICA & SANCIONES", text: "Descuento automático de sanciones académicas al guardar notas, protección de borradores al abrir Google Drive y posibilidad de dejar apartados de la rúbrica «Sin evaluar» con confirmación previa." },
        { type: "SUBSANACIONES", text: "Las entregas y devoluciones de trabajos o Notas de Prensa se confirman directamente con el servidor, manteniendo el aviso de «Subsanado» solo en los apartados pendientes de revisar." },
        { type: "PERMISOS & PRIVACIDAD", text: "Cada docente evalúa únicamente las áreas de su competencia, los costes reales en euros (€) quedan reservados exclusivamente a Coordinación y los vuelos sin vídeo se validan sin puntuar en la Liga." }
      ]
    },
    {
      version: "2.1.02",
      date: "2026-12-13",
      title: "Mercado de 2.ª Mano (B2B), Costes de Cohete, Contratos y Claustro",
      highlights: [
        { type: "MERCADO B2B & BOM", text: "Separación segura de ofertas por empresa en la Aduana B2B, códigos independientes para evitar choques entre pedidos de tienda y 2.ª mano, cálculo exacto al céntimo en lotes y recuperación automática si Finanzas rechaza una venta." },
        { type: "VUELOS & CARTAS", text: "El coste de materiales (BOM) verificado en cada vuelo queda congelado en la Liga, Medallas y Órbita., y el nivel de cada Carta Oficial se calcula sobre la puntuación exacta." },
        { type: "CONTRATOS & CLAUSTRO", text: "Plazos sincronizados en contratos automáticos, comprobación del saldo disponible real al pagar tasas de nombre o licencia AESA, Acta General (100 %) visible en solo lectura para todo el claustro y verificación de vuelos reservada a FyQ/MAT/Coordinación." }
      ]
    },
    {
      version: "2.1.01",
      date: "2026-12-13",
      title: "Blindaje de Seguridad, Enlaces Órbita., Mercado B2B Directo y Estabilidad",
      highlights: [
        { type: "MERCADO B2B", text: "Dividir lotes del taller, proponer ofertas de 2.ª mano a Finanzas, aprobarlas o retirarlas se guarda ahora directamente en el servidor, evitando que se retiren piezas que ya están en Aduana." },
        { type: "SEGURIDAD & ZERO-TEXT", text: "Protección reforzada en enlaces y botones de Órbita., comprobación estricta de las listas cerradas de motivos (Zero-Text) en el servidor y mayor protección del libro de cuentas y envíos." },
        { type: "ÓRBITA. & ESTABILIDAD", text: "Acceso autenticado al teletipo espacial de Órbita., filtrado seguro de imágenes externas y respuestas más estables ante fallos de red." }
      ]
    },
    {
      version: "2.1.00",
      date: "2026-12-11",
      title: "Renovación Integral UX/UI por Roles: Navegación 6 Pestañas, Brújula Accionable, Auxiliar, Mi Startup y Órbita.",
      highlights: [
        { type: "NAVEGACIÓN Y FOCO", text: "Unificadas todas las barras de alumnos en 6 pestañas limpias con sub-estaciones internas, eliminados los banners repetidos y convertida la brújula «Hoy te toca» en acceso directo a la tarea." },
        { type: "ROLES DEPARTAMENTALES", text: "Ingeniería suma checklist de desbloqueo de vuelo y BOM con desglose; Operaciones añade devolución de fichas IA y coste tienda > 0 €; Finanzas previsualiza el saldo tras aprobar; Marketing distingue Identidad IGE del entregable 1A y guía la subsanación." },
        { type: "SALA DE MANDO CEO Y AUXILIAR", text: "Bandeja de Visado Ejecutivo en primer pantallazo dividida entre Entregables con Nota y Trámites, voto de calidad exclusivo del CEO titular, fila ejecutiva compacta (AESA, Contrato, Prensa sin Fase II) y panel activo para Socio Auxiliar · Apoyo General." },
        { type: "MI STARTUP, ÓRBITA. Y FIABILIDAD", text: "Carta propia girable desde Liga y Quién es quién (IGE exacto y suelo 30), progreso en vivo de contratos, Brent arriba en móvil con confirmación de lectura 15 s en Órbita., y guardado server-first en todos los trámites." }
      ]
    },
    {
      version: "2.0.148",
      date: "2026-12-11",
      title: "Compra B2C Directa en 1 Clic (Sin DOC_9 en Carrito ni en Finanzas)",
      highlights: [
        { type: "COMPRA B2C ÁGIL", text: "El Técnico envía el carrito B2C directamente a Finanzas en 1 clic sin redactar ni adjuntar DOC_9." },
        { type: "FINANZAS ZERO-TEXT", text: "Finanzas mantiene el control presupuestario (aprobar, aprobar parcialmente o denegar), usando motivos tipificados en desplegable sin Google Docs obligatorio; el mercado B2B de segunda mano conserva DOC_9 y Aduana Docente." }
      ]
    },
    {
      version: "2.0.147",
      date: "2026-12-11",
      title: "Identidad Corporativa (Logo y Eslogan) Ponderada en el Bloque Marca del IGE",
      highlights: [
        { type: "IGE · MARCA", text: "Aprobar el Logo oficial y el Eslogan en Aduana de Identidad (DOC_11) aporta hasta 2 puntos directos en el bloque Marca (15 pts) del IGE (1 pt por eslogan + 1 pt por logo), reajustando el reparto a 7 + 3,5 + 2,5 + 2 y mostrándolo en el desglose docente." }
      ]
    },
    {
      version: "2.0.146",
      date: "2026-12-11",
      title: "Recalibración Progresiva de Carta e IGE y Modal de Fases",
      highlights: [
        { type: "CARTA OFICIAL E IGE", text: "Bajado el suelo de las 5 barras de rol de 35 a 30 y recalibrada la puntuación (contratos sobre 4 fases, puntualidad, órdenes limpias, liquidez por actividad real de compras y vida temprana en TEC/MKT) para que la carta progrese de Fase I a Fase IV sin inflarse en la primera entrega." },
        { type: "CONTROL RÁPIDO DE FASES", text: "Ampliado el modal de Control Rápido de Fases (I–V) a ancho completo, eliminado el botón Cerrar duplicado, corregida la etiqueta ABIERTO partida y limpiada la sigla repetida en cada entregable." }
      ]
    },
    {
      version: "2.0.145",
      date: "2026-12-11",
      title: "Rediseño Integral del Panel de Coordinación (3 Áreas, Finanzas Dedicada y 7 Históricos)",
      highlights: [
        { type: "NAVEGACIÓN Y FINANZAS", text: "Reorganizado el panel de Coordinación en 3 áreas claras de 2 niveles (Aula y Validaciones, Startups y Economía, Configuración y Sistema) con pestaña propia para Finanzas y Patrocinios, emisión y retirada de sanciones unificadas, columnas fijas sticky left-0 y filtro de clases único." },
        { type: "HISTÓRICOS Y TRÁMITES", text: "Añadido el Directorio e Histórico permanente de Identidad Corporativa (DOC_11: logos, eslóganes, estado CEO y Drive) junto con históricos consultables en Aduana B2B, Cambio de Nombre (DOC_1), I+D (DOC_13), AESA (DOC_14), Prensa (DOC_15) y Filtro Léxico." },
        { type: "CONFIGURACIÓN Y LIGA", text: "Reunidos Cronograma Maestro, Ventanas de Contratos y Comunicado de Fase en Fases, Plazos y Contratos; el índice Brent junto al Catálogo B2C; Feature Flags junto al Buzón; y Liga, Medallas, Dividendos y Fase V en una vista unificada." }
      ]
    },
    {
      version: "2.0.144",
      date: "2026-12-11",
      title: "Bloque 1 Claustro y Coordinación — Contraste, Contadores Exactos y Exclusión TEST",
      highlights: [
        { type: "CONTRASTE Y ERGONOMÍA", text: "Corregido el contraste de la insignia activa en Contratos (p. ej. FASE I | PLD SPACE), los chips de pestañas activas en Coordinación y Claustro, retirados los 6 parpadeos residuales y elevados los botones de evaluación y AESA PDF a 44 px táctiles." },
        { type: "CONTADORES Y CLAUSTRO", text: "Alineados los contadores docentes sin doble conteo Aula/TIC, excluyendo entregas FyQ ya calificadas, activando avisos de vuelos pendientes para MAT y FYQ, y eliminando barras de filtro de clase duplicadas en Evaluación y Contratos." },
        { type: "FILTRO TEST Y LLAVERO", text: "Excluida la empresa TEST en vista global TODAS en los 7 paneles docentes restantes y corregido el error al editar el código de empresa en el Llavero Maestro." }
      ]
    },
    {
      version: "2.0.143",
      date: "2026-12-11",
      title: "Sanciones Automáticas sin DOC_3 y Reducción Integral del Ruido Visual",
      highlights: [
        { type: "SANCIONES AUTOMÁTICAS", text: "Al imponer o retirar una sanción AEE, el servidor notifica automáticamente a todo el equipo (sin trámite manual del CEO ni modelo DOC_3) y enlaza directo al historial en Trámites." },
        { type: "HUD MÓVIL Y AVISOS UNIFICADOS", text: "En móvil, los botones secundarios se agrupan bajo [⚙️ Más], las notificaciones y vencimientos se pliegan en una sola barra desplegable y Números Rojos ofrece acceso directo a Contratos y Venta B2B." },
        { type: "PANTALLAS LIMPIAS Y AVISO /COPY", text: "Entregables, Radar de Fase, Contratos, 0 sanciones y exportación a Economía se pliegan para reducir scroll; Finanzas aprueba en 1 clic con saldo holgado (> 100 €v) y los campos URL avisan al instante si se pega una plantilla /copy." }
      ]
    },
    {
      version: "2.0.142",
      date: "2026-12-10",
      title: "Escudos de Startups en la Clasificación de la Liga Aeroespacial",
      highlights: [
        { type: "LIGA / IDENTIDAD VISUAL", text: "Las tablas de Clasificación General (Liga Aeroespacial) muestran ahora el escudo oficial aprobado de cada startup junto a su nombre, tanto en el panel docente como en el módulo Mi Startup de los alumnos." },
        { type: "INICIALES DE RESPALDO", text: "Las empresas que todavía no tienen logo aprobado muestran un distintivo compacto con sus iniciales para identificar de un vistazo qué equipos ya cuentan con imagen corporativa." }
      ]
    },
    {
      version: "2.0.141",
      date: "2026-12-10",
      title: "Estabilidad de Recarga (Service Worker) y Gráfica Brent para Docentes en Modo TEST",
      highlights: [
        { type: "PWA / RECARGA", text: "Registro único del Service Worker (sw.js sin query variable) y freno de seguridad de 15 s en sessionStorage para evitar cualquier parpadeo o doble recarga tras desplegar nuevas versiones." },
        { type: "ÓRBITA. / BRENT", text: "El profesorado y Coordinación visualizan ahora la gráfica del Barril Brent tanto en modo «Activo A–F» como cuando está abierto en «Solo TEST», y Órbita. recuerda la última sección visitada al recargar." }
      ]
    },
    {
      version: "2.0.140",
      date: "2026-12-10",
      title: "Órbita. Prensa Financiera (Brent) y Automatización de Contratos Comerciales",
      highlights: [
        { type: "ÓRBITA.", text: "Rediseñado el módulo del Barril Brent en MARS-KET 2.0 con estética editorial Prensa Financiera (Opción A), frase clara de impacto en el catálogo B2C y gráfica SVG con eje lateral derecho sin solapamientos; eliminada además la referencia interna (DOC_15) del subtítulo." },
        { type: "CONTRATOS AUTOMÁTICOS", text: "Nuevo motor oficial en servidor (api/contracts.php) que liquida automáticamente 15 contratos verificables al instante (sin penalizar nunca de forma automática y respetando dictámenes docentes previos) + botón de revisión masiva en Coordinación." },
        { type: "PANEL DOCENTE", text: "Añadido buscador rápido y filtro por tipo de revisión (Automáticos vs Revisión docente manual/parcial) junto con pistas de progreso en vivo en la tabla de Contratos." }
      ]
    },
    {
      version: "2.0.139",
      date: "2026-12-09",
      title: "Calibración de Cartas y Liga IGE (Altura 65%/50%, Liquidez tras 1.ª Compra y Medallas Activas)",
      highlights: [
        { type: "TÉCNICO (IGE Y CARTA)", text: "Recalibrado el bloque Técnico del IGE a 65 % Altura / 35 % Eficiencia E (16,25 + 8,75 pts) y la barra operativa TEC de la carta a 50 % Altura / 30 % Eficiencia E / 20 % vuelos con vídeo." },
        { type: "FINANZAS Y LIQUIDEZ", text: "El indicador de liquidez en el IGE y en la barra FIN se activa únicamente tras aprobar/completar la primera compra (catálogo B2C o comprador B2B), evitando puntos iniciales gratuitos y mostrándolo en el Desglose IGE de Coordinación." },
        { type: "MEDALLAS DE ROL", text: "El bono departamental (+3 pts) filtra ahora únicamente por las medallas activas para esa empresa, manteniendo coherencia exacta con el contador X/N de la carta." }
      ]
    },
    {
      version: "2.0.138",
      date: "2026-12-09",
      title: "Prioridad de Entregables (< 7 Días), Medallas Vistas 1 Sola Vez y Carrito/BOM Atómicos",
      highlights: [
        { type: "HOY TE TOCA", text: "En los 5 roles (Técnico, Marketing, Finanzas, Operaciones e IA y CEO), cualquier entregable sin entregar a menos de 7 días de su fecha límite pasa automáticamente a prioridad n.º 1, por encima de carrito sin enviar, pedidos, prompts IA o trámites ordinarios." },
        { type: "MEDALLAS", text: "Persistido el visto de medallas por rol también en servidor (MARK_MEDALS_SEEN) y preservado al cerrar sesión: al cerrar el modal o descartar el aviso, desaparecen ambos para no repetirse y queda accesible en la Vitrina detrás de la Carta Oficial." },
        { type: "CARRITO & BOM", text: "Migradas las modificaciones del carrito (añadir, restar, borrar) y del BOM a cola atómica secuencial en servidor (UPDATE_CART / UPDATE_BOM) con reloj oficial de CDMON para evitar resurrecciones al volver a entrar." }
      ]
    },
    {
      version: "2.0.137",
      date: "2026-12-09",
      title: "Dividendos de Liga: 7.º Tramo Editable para Percentil 0–25% (10 €v por Defecto)",
      highlights: [
        { type: "DIVIDENDOS LIGA", text: "Añadida la 7.ª casilla editable «P 0–25 %» (10 €v por defecto, configurable de 0 a 100 €v) en Coordinación y en el motor de reparto (/api/admin/distribute-dividends), de modo que el 100 % de las empresas de la promoción participen en el dividendo salvo que se fije en 0 €v." },
        { type: "ALUMNADO", text: "Actualizado el texto informativo de la escala de dividendos en Sponsors & Dividendos para mostrar también el tramo P0–25 %." }
      ]
    },
    {
      version: "2.0.136",
      date: "2026-12-09",
      title: "Dividendos de Liga Completos, Reconciliación en Vivo y Acta Consultable",
      highlights: [
        { type: "DIVIDENDOS LIGA", text: "La previsualización de Dividendos en Coordinación muestra ahora el 100 % de las empresas de la promoción (incluidas las de Percentil 0–25% con 0 €v), barra resumen con el total a repartir y hora de cálculo en vivo, y reconcilia company_state antes de calcular y ejecutar." },
        { type: "SEGURIDAD ESCALA", text: "Si se modifica cualquier tramo de la escala con la vista previa abierta, se avisa y bloquea el botón de reparto hasta recalcular; tras ejecutar, el acta completa queda consultable en desplegable." }
      ]
    },
    {
      version: "2.0.135",
      date: "2026-12-09",
      title: "Circuito Atómico de Marca (DOC_11), Modales Anchos, Tarjetas LEN y Filtro de Clases",
      highlights: [
        { type: "MARCA DOC_11", text: "Migrado el circuito completo de Eslogan y Logo (Marketing ➔ CEO ➔ Coordinación) a acciones atómicas en servidor (/api/company/:cid/action) con reloj oficial de CDMON, confirmación real, soporte para logos ya alojados en CDMON y vista previa corregida de imágenes Drive en Aduana Docente." },
        { type: "INTERFAZ & DOCENTE", text: "Corregido el atasco de ancho (max-w-md) al abrir Redacción «Órbita.» tras una Carta/Medalla, apilada en vertical la tarjeta DOC_15 en Evidencias Adjuntas (LEN) para evitar texto comprimido, y limpiado el Filtro de Clases eliminando letras duplicadas y solapamientos." }
      ]
    },
    {
      version: "2.0.134",
      date: "2026-12-08",
      title: "Hotfix UTF-8 en Cabecera y Compactación 2×2 del Centro de Mando Docente en Móvil",
      highlights: [
        { type: "ICONOS Y TILDES", text: "Restaurada la codificación UTF-8 pura en index.html y sw.js para devolver todos los emojis (🤖, 🔤, 🚀, 💡, 🚪), tildes (GUÍA) y flechas (›) en la cabecera y barras de navegación." },
        { type: "CENTRO DE MANDO MÓVIL", text: "Compactados los selectores superiores (Modo Aula / Admin TIC) y las 4 pestañas de trabajo docente en cuadrícula 2×2 en pantallas móviles (manteniendo botones ≥44px) para acceder antes al Filtro de Clases y trámites." }
      ]
    },
    {
      version: "2.0.133",
      date: "2026-12-08",
      title: "IGE Unificado en Carta y Liga, Brent a 2 Decimales en Todo el Catálogo y Ergonomía Móvil",
      highlights: [
        { type: "IGE & LIGA", text: "Unificado el IGE de la Carta Oficial y la Liga de Coordinación con la Clasificación de alumnos (igePublic con 1 decimal) y retirado el código interno (DOC_10) del aviso «Hoy te toca»." },
        { type: "ÍNDICE BRENT", text: "Pasado el cálculo del multiplicador Brent en catálogo, carrito, pedidos y BOM a 2 decimales (mínimo 0,01 €v) en cliente y servidor para que todos los componentes oficiales (incluida la Punta de Plástico PET O03 y Extras) reflejen al instante cualquier variación del barril, además de añadir fondo claro a las fotos del catálogo." },
        { type: "ERGONOMÍA MÓVIL", text: "Compactadas las subpestañas (3 en fila), cajas KPI (2×2), filtros sin recortes horizontales, alineación estable de [✂️ Separar] y [VENDER B2B] en Taller, banner de contrato colapsable por defecto (<details>) y retirada del botón de elegir contrato en Modo Supervisión Docente." }
      ]
    },
    {
      version: "2.0.132",
      date: "2026-12-08",
      title: "Candado Fase III / Hoja de Taller, Medallas al Iniciar Sesión (SEC_06/05/01) y Paridad Fase Manual",
      highlights: [
        { type: "FASE III & TALLER", text: "Corregido el desbloqueo prematuro de Fase III en Mis Entregables y en servidor cuando la Hoja de Taller (DOC_10) tiene borradores en canal Taller ⇄ I+D; impedida la resurrección de deliverableSchedule desde localStorage en alumnos y conectada la Fase Oficial Activa manual en cliente y servidor." },
        { type: "MEDALLAS EN LOGIN", text: "Las medallas horarias SEC_06 (06:00–08:00), SEC_05 (20:00–23:59 o fin de semana) y SEC_01 (inicio de Fase II automático o manual) ahora se evalúan directamente al iniciar sesión del alumnado y cubren todas las acciones reales (carrito, BOM, taller, B2B, buzón, lectura de Órbita., contratos, marca y visados)." },
        { type: "MODALES & SQLITE", text: "Sincronizada la cola de bienvenida/onboarding frente al modal celebratorio de medallas al entrar y cerrados explícitamente todos los cursores PDO en el login." }
      ]
    },
    {
      version: "2.0.131",
      date: "2026-12-08",
      title: "Motor de Medallas Blindado, Vigencia por Fase, Selector de Fase Oficial y Modal Celebratorio",
      highlights: [
        { type: "MEDALLAS & VIGENCIA", text: "Añadido selector «Vigente desde (Fase I–IV)» en 40 Medallas Ocultas (por defecto Fase II) para excluir documentos e IA de fases previas sin bloquear acciones ni GLB_10, evaluación retroactiva automática al activar/cambiar vigencia, botón 🔄 Recalcular Medallas en Coordinación y normalización de vuelos tempranos a Fase II." },
        { type: "FASE OFICIAL", text: "Nuevo selector «Fase Oficial Activa» (Automática o Fase I–V) en Control Rápido de Fases conectado al navegador, servidor y registro de primer acceso por fase (SEC_01)." },
        { type: "CELEBRACIÓN & AVISOS", text: "Nuevo modal celebratorio automático para los 5 roles de la startup al desbloquear una medalla (con icono, motivo exacto, bonus y acceso directo a la Vitrina), notificaciones enriquecidas con enlace directo a la insignia y corrección del ETag ciego en sincronizaciones de alumnos." }
      ]
    },
    {
      version: "2.0.130",
      date: "2026-12-07",
      title: "Blindaje Atómico de Órbita./A3, Logos CDMON desde Coordinación y Comunicados de Fase",
      highlights: [
        { type: "ÓRBITA & A3", text: "Guardado atómico por artículo, edición impresa, anuncio y logo de Quién es quién en /api/orbita/save con cola secuencial, debounce de 350 ms en Estudio A3 y fusión LWW en servidor para evitar pérdidas al recargar o sobrescrituras entre pestañas." },
        { type: "CSP", text: "Autorizado https://ll.thespacedevs.com en connect-src (.htaccess) para la consulta de próximos lanzamientos del Estudio Impreso A3." },
        { type: "LOGOS", text: "Nuevo botón 🖼️ Logo en Coordinación (Llavero y revisión de marca) para subir imágenes PNG/JPG/WebP directamente a CDMON (SET_COMPANY_LOGO), y corrección para que el logo aprobado no desaparezca mientras haya una nueva propuesta de eslogan en curso." },
        { type: "NOVEDADES DE FASE", text: "Nueva subpestaña 📢 Anuncio de Fase en Coordinación (Apagado / Solo TEST / Activo A–F) con plantillas editables para Fases II–V, filtrado automático según interruptores activos, guiño personalizado por rol y modal único de bienvenida para el alumnado." }
      ]
    },
    {
      version: "2.0.129",
      date: "2026-12-07",
      title: "Hotfix Urgente — Restauración de Conexión API PHP 8 (Sin Pérdida de Datos)",
      highlights: [
        { type: "HOTFIX API", text: "Eliminada la redeclaración duplicada de isValidDriveUrlServer() entre api/index.php y api/gamification.php que provocaba error HTTP 500 en PHP 8 tras v2.0.127, y separado el validador isValidTeacherDriveTemplateUrlServer() para plantillas docentes /copy en /api/config/update." }
      ]
    },
    {
      version: "2.0.128",
      date: "2026-12-07",
      title: "Bloque C — Endpoints Atómicos de AESA, Nombre Estatutario, Configuración y Fase V",
      highlights: [
        { type: "LICENCIA AESA (DOC_14)", text: "La solicitud del CEO (-50 €v o -10 €v por subsanación, bloqueada si falta el Preliminar FYQ o hay números rojos) y su validación/denegación docente operan atómicamente en servidor (REQUEST_LAUNCH_LICENSE / RESOLVE_LAUNCH_LICENSE)." },
        { type: "NOMBRE ESTATUTARIO (DOC_1)", text: "La tasa mercantil (-50 €v), cancelación, resolución por Coordinación y renombrado forzoso se ejecutan en servidor preservando el historial de nombres anteriores (previousNames)." },
        { type: "AJUSTES & FASE V", text: "Nuevos endpoints atómicos /api/config/update (calendario, fases, ventanas de contratos y ponderaciones con RBAC docente) y /api/contest/save (Concurso Final Fase V solo Coordinación)." },
        { type: "ANTI-RESURRECCIÓN", text: "Sustituidos los delete de propiedades de subsanación y devolución por null/false para evitar resurrecciones al fusionar cambios locales, y limpieza de doble push en devoluciones docentes." }
      ]
    },
    {
      version: "2.0.127",
      date: "2026-12-07",
      title: "Bloque B — Endpoints Atómicos de Sanciones, Buzón, Bitácora IA y HR Confidencial",
      highlights: [
        { type: "SANCIONES & CONTRATOS", text: "Las multas AEE (con o sin penalización de nota en rúbrica), solicitudes de retirada, revocaciones con reembolso idempotente (REV-SANC- / REV-TX-) y anulaciones de penalizaciones de contrato ahora se procesan en el servidor de forma atómica sin riesgo de sobrescrituras ni bloqueos cruzados." },
        { type: "BUZÓN DE CONSULTAS", text: "Nuevo endpoint atómico para enviar, cambiar de estado, borrar y purgar consultas del buzón (/api/suggestions/action), corrigiendo el parseo de fechas españolas (DD/MM/YYYY), asignando IDs deterministas a mensajes antiguos, añadiendo botón de purga en el panel de Coordinación y restringiendo la gestión a Coordinación." },
        { type: "BITÁCORA IA (OPERACIONES)", text: "Validar, rechazar o archivar registros de Bitácora IA se ejecuta de forma atómica en el servidor (REVIEW_AI_PROMPT), evitando pérdidas silenciosas por la protección de estado y bloqueando modificaciones sobre registros anulados por docentes." },
        { type: "HR CONFIDENCIAL (DOC_2)", text: "Los reportes de bloqueo/inactividad, avisos anónimos de tutoría y cierres del Claustro operan atómicamente en servidor manteniendo el secreto Zero-PII frente a alumnos y CEO." }
      ]
    },
    {
      version: "2.0.126",
      date: "2026-12-07",
      title: "Bloque A — Blindaje de Sincronización, Doble Tabla SQLite LWW, ETag y Lápidas",
      highlights: [
        { type: "SINCRONIZACIÓN", text: "Reintentos automáticos en pushToCloud ante errores transitorios HTTP (408/429/5xx) y 409 sin descartar acciones en cola (_pushGen), persistencia local de cambios pendientes tras F5 (marsket_unsynced_dirty), aviso visible en errores y bloqueo beforeunload si hay datos subiendo." },
        { type: "ETAG & VERSIONADO", text: "Eliminado el envenenamiento de ETag/304 tras guardados parciales (Órbita, Rúbricas CSV, Interruptores y Catálogo), incorporación de sharedUpdatedAt al ETag global, auto-refresco Brent L/X/V 08:00 antes del 304, limpieza de caché al iniciar sesión docente y companyVersion real por empresa." },
        { type: "DOBLE TABLA SQLITE", text: "Reconciliador único LWW entre state y company_state (sanciones, ledger y saldo único, crisisAlerts, notificaciones, vuelos, entregables, roles AUXILIAR y patrocinios), actualización selectiva en company_state sin invalidar a las 28 empresas a la vez y persistencia de medallas cruzadas (EXC_04, EXC_02, GLB_08, TEC_02)." },
        { type: "LÁPIDAS & LWW", text: "Blindaje LWW en servidor para guardados de Coordinación y docentes (protegiendo buzón suggestionsToAlex, pedidos B2C, ofertas B2B, BOM, carrito y fechas límite borradas) y corrección de lápidas de vuelos (deletedFlightTestIds) y catálogo recreado (recreatedAt)." }
      ]
    },
    {
      version: "2.0.125",
      date: "2026-12-07",
      title: "Panel de Coordinación Nivel B, Liga IGE, Medallero y Desglose Transparente",
      highlights: [
        { type: "COORDINACIÓN", text: "Reorganizado el Modo TIC en 4 grupos lógicos (Empresas, Liga y Catálogo, Gestión y Buzón, Sistema) con barra superior en 2 niveles sin saltos de Radar (cero CLS), contador completo con solicitudes de retirada de sanción y unificación de Ventanas de Contratos dentro de Retos y Contratos." },
        { type: "VALIDACIONES", text: "Añadida barra de píldoras por bloque en Validaciones y Aduana con filtro 'Solo pendientes' por defecto y estados vacíos claros para evitar el scroll largo en hora punta." },
        { type: "LIGA & MEDALLAS", text: "Añadida en 🚀 Gamificación la Clasificación General (Promoción por defecto y filtros A–F / TEST) con apertura directa de la Carta Oficial completa al clicar cada startup, y nueva pestaña 🏅 Medallas y Exclusivas (incluyendo titulares de EXC_01–05)." },
        { type: "TRANSPARENCIA IGE", text: "Nuevo desglose punto a punto del IGE (0–100) en servidor exclusivo para Coordinación (5 bloques ponderados + penalizaciones), accesible desde la Clasificación General y desde la Carta Oficial." }
      ]
    },
    {
      version: "2.0.124",
      date: "2026-12-07",
      title: "Reset Atómico TEST/Global, Filtros ALL sin TEST y Pulido Integral",
      highlights: [
        { type: "COORDINACIÓN", text: "Reseteo atómico en servidor para TEST-0000/TEST-1111 y Reset Global (purgando moderation_alerts, company_state, recordHistory y tombstones sin resurrección), y nueva opción 🗑️ Retirar Patrocinio desde el modal de Patrocinios." },
        { type: "FILTROS & PRIVACIDAD", text: "Helper único matchesClassFilter() para excluir startups TEST en la vista global ALL (Radar, Dashboard, HR y Llavero Maestro sincronizado en 1 clic), borrador semanal de Órbita usando igePublic y limpieza completa de estado UI al cerrar sesión." },
        { type: "CONTABILIDAD & EVALUACIÓN", text: "Reembolsos B2B descontados del Coste Operativo Bruto, cabeceras dinámicas del Acta General según ponderaciones activas, botón [⬇️ PDF] en Evidencias IA de Contratos y visibilidad de ↩ Subsanar únicamente en entregas elevadas al docente." },
        { type: "SEGUIMIENTO & UX", text: "Visibilidad de ofertas B2B en estados EN_ADUANA y CANCELADO en Seguimiento de Órdenes, filtro MY_ROLE del CEO incluyendo entregas propias y textos actualizados a 22 Entregables." }
      ]
    },
    {
      version: "2.0.123",
      date: "2026-12-07",
      title: "Pestaña Unificada Ingeniería (Técnico), Liga Aeroespacial Móvil e Índice Brent en Órbita",
      highlights: [
        { type: "UX & NAVEGACIÓN", text: "Unificadas SUPER-MARSKET, Taller (abierta por defecto) y Banco I+D en la pestaña única ⚙️ Ingeniería para el rol Técnico y su Auxiliar, reduciendo la barra superior de 8 a 6 pestañas con suma de avisos y compatibilidad de accesos directos." },
        { type: "LIGA AEROESPACIAL", text: "La Clasificación muestra Promoción (general) como opción inicial y por defecto, y adapta sus columnas en móvil para evitar cualquier recorte en la columna Medallas." },
        { type: "ÓRBITA & BRENT", text: "Corregido el contraste del bloque Brent en Órbita. (fondo oscuro compilado) y reubicado de Portada al lateral de la sección MARS-KET 2.0." },
        { type: "ECONOMÍA & FINANZAS", text: "Ampliado el gráfico del Índice Brent con histórico diario previo (~1 mes desde Yahoo Finance) en línea discontinua previa sin alterar el mínimo de fase ni SEC_03, y movida la píldora 🛢️ Brent a Finanzas & ECO para el rol Finanzas (manteniéndola en Órdenes para CEO)." }
      ]
    },
    {
      version: "2.0.122",
      date: "2026-12-07",
      title: "Blindaje de Servidor, RBAC Estricto y Concurrencia Atómica (B2B, Contratos, MKT y Patrocinios)",
      highlights: [
        { type: "SEGURIDAD", text: "Nuevo endpoint atómico /api/b2b/action (CLAIM_B2B_OFFER y RESOLVE_B2B_CUSTOMS) bajo bloqueo SQLite inmediato para impedir dobles compras B2B simultáneas y reembolsar solicitudes competidoras." },
        { type: "SERVIDOR", text: "Acciones atómicas para contratos (SIGN_CONTRACT, SETTLE_CONTRACT), patrocinios (ASSIGN_SPONSOR), denegación de pedidos (REJECT_B2C_ORDER) y campañas de Marketing (APPROVE/REJECT_MKT_CAMPAIGN) con evaluación de logros y recálculo contable en servidor." },
        { type: "RBAC & ANTI-TRAMPAS", text: "Endurecidos POST /api/state (whitelists de alumnos y RBAC docente por asignatura/coordinación), GET /api/state (ocultación de ítems exclusivos de catálogo ajeno), /api/moderation/report y /api/orbita/save (borradores LEN aislados)." },
        { type: "FINANZAS & UX", text: "Paridad en saldo comprometido B2C (incluyendo órdenes PARCIAL_EJECUTADO) y persistencia de notificaciones leídas en dismissedNotificationIds." }
      ]
    },
    {
      version: "2.0.121",
      date: "2026-12-07",
      title: "Estabilidad de Aula: Compras B2C, Taller/BOM, Aduana B2B, Lengua (LEN), Visor, Sanciones y Fase V",
      highlights: [
        { type: "SERVIDOR", text: "Corregido el error HTTP 500 al activar medallas en /api/company/:cid/action y conectada la recepción física de Operaciones a EXECUTE_PHYSICAL_ORDER sin cobros dobles." },
        { type: "TALLER & B2B", text: "Arreglados [✂️ Separar] y [VENDER B2B] en pedidos B2C, corregida la vista del BOM en Operaciones, añadido botón para devolver a stock tras rechazo de Finanzas, restaurado DOC_7 en Aduana y gestionados precios Brent >72h y sobre-compromiso en Finanzas." },
        { type: "EVALUACIÓN", text: "Unificados los 4 entregables de Lengua (con Anuncio publicitario en Marketing 22/12–15/02), evitada la doble resta de sanciones en el Visor, preservados [🔄 Subsanado], heightVerifiedMm al validar trigonometría y notas previas de LEN/LYE en MKT." },
        { type: "COORDINACIÓN", text: "Activados todos los botones de la pestaña Sanciones y el selector de finalistas/podio de Fase V (co.id), y blindada la sincronización de ponderaciones y rúbricas frente a conflictos 409." }
      ]
    },
    {
      version: "2.0.120",
      date: "2026-12-06",
      title: "Hotfix Definitivo Botones Consultar/Guardar Brent (Bucle Fecha Inmutable)",
      highlights: [
        { type: "COORDINACIÓN", text: "Corregido el bucle infinito silencioso en getBrentSessionKeyServer() (api/gamification.php) al operar sobre DateTimeImmutable en martes, jueves, fines de semana o antes de las 08:00, que dejaba bloqueado SQLite (database is locked) al pulsar Consultar o Guardar Brent." },
        { type: "COORDINACIÓN", text: "Reforzada la consulta automática del Brent en Yahoo Finance (query1/query2 con cierre de 5 días para fines de semana) y Stooq, además de liberación segura del bloqueo visual (releaseActionLock) y fusión LWW de config.brent." }
      ]
    },
    {
      version: "2.0.119",
      date: "2026-12-06",
      title: "Fix SQLite Brent, Carta sin Scroll, MI STARTUP, Dividendos Generales y Pestañas Admin",
      highlights: [
        { type: "COORDINACIÓN", text: "Solucionado el bloqueo SQLite (database is locked) en Consultar/Guardar Brent, Feature Flags y Dividendos mediante cierre de cursores PDO, UPDATE directo y reintentos automáticos en transacciones inmediatas." },
        { type: "ALUMNADO", text: "La pestaña «🤝 Contratos & Patrocinios» pasa a llamarse «🚀 MI STARTUP» conservando intactos todos los contratos firmados, notificaciones y accesos rápidos." },
        { type: "INTERFAZ", text: "Ajuste automático de altura (100dvh + tipografía proporcional cqw) en la Carta Oficial MARS-X para visualizarla íntegra de arriba a abajo sin necesidad de hacer scroll vertical." },
        { type: "GAMIFICACIÓN", text: "Dividendos de Liga calculados sobre el Ranking General de toda la promoción (A–F sin TEST) con tramo mejorado en el Top 3 (1.º 100 €v · 2.º 90 €v · 3.º 80 €v · Top 25 % 60 €v · P50–75 % 40 €v · P25–50 % 20 €v) y reparto exacto a medias en caso de empate." },
        { type: "COORDINACIÓN", text: "Reorganizada la Administración del Centro en dos nuevas pestañas dedicadas: «🤝 Contratos» (ventanas globales de apertura/cierre) y «🚀 Gamificación» (interruptores, Índice Brent y Dividendos), manteniendo Modo Aula intacto." }
      ]
    },
    {
      version: "2.0.118",
      date: "2026-12-06",
      title: "Hotfix Botones Brent y Dividendos en Coordinación",
      highlights: [
        { type: "COORDINACIÓN", text: "Corregida la lectura del token de sesión (marsket_token) en los botones Consultar Brent, Guardar Brent y Reparto de Dividendos para evitar bloqueos 403 tras recargar." }
      ]
    },
    {
      version: "2.0.117",
      date: "2026-12-06",
      title: "Logo de Empresa Clicable a Carta, Brent Automático L/X/V 08:00 y Sponsor Compacto",
      highlights: [
        { type: "CARTAS F1", text: "El logo principal de la empresa en Sala de Mando y en todas las cabeceras departamentales abre ahora directamente la Carta Coleccionable, el Reverso privado y la descarga PDF." },
        { type: "ÍNDICE BRENT", text: "Consulta automática en servidor los Lunes, Miércoles y Viernes a las 08:00 (Yahoo Finance + respaldo Stooq, sin bloqueos en aula ni carga para el profesorado)." },
        { type: "ERGONOMÍA", text: "Compactado el banner de Patrocinio Micro-Pitch en evaluación para reducir altura en móvil." }
      ]
    },
    {
      version: "2.0.116",
      date: "2026-12-06",
      title: "Salto a Fase II (Bloque 3): Índice Energético Brent (72h) y Dividendos Fase II",
      highlights: [
        { type: "ÍNDICE BRENT", text: "Monitor Brent L/X/V (08:00) con consulta exclusiva en Coordinación y respaldo manual, píldora compacta en Catálogo y Finanzas, gráfica SVG en Órbita. y ajuste automático del catálogo B2C oficial (excl. CUST-)." },
        { type: "BLOQUEO 72H", text: "Acciones atómicas en servidor (CREATE_B2C_ORDER / APPROVE_B2C_ORDER) que sellan precios al enviar a Finanzas (máx. 2 pedidos pendientes), recalculan si caducan 72h y activan FIN_01 / SEC_03." },
        { type: "DIVIDENDOS", text: "Asistente en Coordinación con vista previa por clase (A–F, excl. TEST), reparto idempotente DIV-F2 en Ledger, logro FIN_02 y foto congelada del IGE final de Fase II." }
      ]
    },
    {
      version: "2.0.115",
      date: "2026-12-06",
      title: "Salto a Fase II (Bloque 2): Liga Aeroespacial IGE, Cartas 4 Niveles, Reverso Privado y PDF",
      highlights: [
        { type: "LIGA IGE", text: "Motor único en servidor (computeAllCardMetricsServer) con normalización global de E/altura, renormalización académica real por peso evaluado, privacidad Opción A en público y sanciones/contratos mapeados por importe." },
        { type: "CARTAS F1 & PDF", text: "Cartas coleccionables 3:4 de 4 niveles (Acero, Cian, Oro, Élite) con equilibrio de equipo estricto (45/58/72), reverso privado con vitrina adaptativa al pulsar el logo propio o desde el claustro, y exportación PDF A4 apaisada." },
        { type: "CONTRATOS & ÓRBITA", text: "Rediseño de Contratos en 3 sub-pestañas (Contratos, Sponsors & Dividendos, Clasificación F1), acceso a Anverso en Quién es quién y botón de 1 clic «📰 Borrador Semanal» para Coordinación." }
      ]
    },
    {
      version: "2.0.114",
      date: "2026-12-06",
      title: "Salto a Fase II (Bloque 1.5): Endurecimiento de Seguridad, BOM Obligatorio y 40 Medallas",
      highlights: [
        { type: "SEGURIDAD", text: "Motor de gamificación extraído a api/gamification.php, vuelos verificados 100 % inmutables ante alumnos, protección de Bitácora IA/MKT y blindaje de concurrencia LWW." },
        { type: "FYQ / TALLER", text: "Exigencia de BOM montado antes de registrar vuelos de prueba, suelo automático de coste BOM en verificación de eficiencia E y fórmulas exactas por reactivo limitante (FyQ) y media angular (MAT)." },
        { type: "LEN / ÓRBITA", text: "Desbloqueo real del puente Lengua ➔ Órbita. (borradores seguros), anulación de Bitácora IA desde Modo Aula y validación trigonométrica de 1 clic en panel docente." },
        { type: "SISTEMA", text: "Reparación integral de triggers de las 40 medallas, limpieza de activos redundantes .jpg/.png y purga SQLite al resetear TEST-0000 / TEST-1111." }
      ]
    },
    {
      version: "2.0.113",
      date: "2026-12-06",
      title: "Salto a Fase II (Bloque 1): Cimientos, Interruptores, Verificación de Eficiencia E y Motor de 40 Medallas",
      highlights: [
        { type: "SISTEMA", text: "Motor de 40 medallas ocultas (js/gamification.js) con denominador dinámico (N_activas), evaluación atómica en servidor PHP (hora oficial Europe/Madrid) y radar de proximidad sin spoilers." },
        { type: "COORDINACIÓN", text: "Nuevo panel de 4 interruptores independientes (Medallas, Cartas F1, Liga e Índice Brent) en modo Apagado / Solo TEST / Activo A–F (arrancando en Apagado)." },
        { type: "FYQ / I+D", text: "Verificación docente en 1 clic de ensayos de vuelo y eficiencia E (requiere vídeo Drive para Liga y medallas; cupo 3–10 en F2 y 2–6 en F3), más soporte estequiométrico y trigonométrico." },
        { type: "LEN / MKT", text: "Puente directo de acciones publicitarias y notas de prensa hacia Órbita., con nota rápida docente 4 / 6 (base) / 8 / 10 y blindaje anti-duplicados en Bitácora IA." }
      ]
    },
    {
      version: "2.0.112",
      date: "2026-12-05",
      title: "Fase 5: Cuadre Exacto en Auditoría de Gasto Virtual y Limpieza de Código Muerto",
      highlights: [
        { type: "FIX", text: "Auditoría de Gasto Virtual y Costes Operativos Brutos/Netos: descontados los abonos de ajuste de tarifa (MKT-ADJ-) y anulaciones de sanciones/contratos, mostrando el ajuste en verde en la tabla para que cuadre a la vista (ej. Despegue Híbrido 375,00 €v)." },
        { type: "SISTEMA", text: "Respaldo automático sobre el Libro Mayor en cliente y servidor para asegurar que ninguna empresa con cobro antiguo (-450/-750 €v) quede sin su devolución MKT-ADJ-." },
        { type: "SISTEMA", text: "Limpieza segura de ~400 líneas de funciones huérfanas, 3 métodos duplicados y restos retirados de Cloudflare/D1." }
      ]
    },
    {
      version: "2.0.111",
      date: "2026-12-05",
      title: "Fase 4: Expediente Sancionador en el Visor y Pestaña Central de Sanciones",
      highlights: [
        { type: "MEJORA", text: "Nuevo botón '⚖️ Sancionar' directamente dentro del Visor Split-Screen de Evaluación para sancionar entregas tardías o documentos Drive inaccesibles sin salir de la corrección." },
        { type: "MEJORA", text: "El expediente sancionador desde evaluación permite descontar €v y aplicar penalización opcional de -0,25, -0,50 o -1,00 pt en la nota del entregable (aplicada automáticamente al calificar)." },
        { type: "MEJORA", text: "Nueva pestaña exclusiva de Coordinación '⚖️ Sanciones' con filtros por clase (A–F y TEST) donde consultar todas las sanciones (AEE, evaluación y penalizaciones de contratos) y retirarlas con reembolso automático y tombstone persistente." },
        { type: "MEJORA", text: "El profesorado puede solicitar a Coordinación la retirada de una sanción con justificación en texto libre, apareciendo destacada arriba en la pestaña de Sanciones." }
      ]
    },
    {
      version: "2.0.110",
      date: "2026-12-05",
      title: "Hotfix Fase 3: Correcciones de Login, Auxiliar, Órbita OCC y Blindaje B2B",
      highlights: [
        { type: "FIX", text: "Login de alumnos y Chromebooks compartidos: recarga completa garantizada tras el acceso (adiós datos vacíos en los primeros 15 s y aislamiento total entre empresas), nombre real en el Paso 2 y prioridad al servidor para evitar colisiones locales." },
        { type: "FIX", text: "Desbloqueado el rol Auxiliar en TEST-0000 / TEST-1111 y observadores sin departamento asignado; corregido el contador de intentos para que VIP-0000 nunca sume fallos y ampliado el umbral para redes NAT de colegio." },
        { type: "FIX", text: "Corregida variable docente en /api/company/:cid/action, renovación automática del token al cambiar Coordinación su propio PIN, y orden real de comprobación en el control de concurrencia de Órbita." },
        { type: "SEGURIDAD", text: "Cierre completo de enlaces Drive ajenos en notas de prensa, I+D especial y mercado B2B para alumnos, protección de ofertas B2B ya bloqueadas en Aduana y seguimiento seguro de redirecciones en imágenes de noticias." }
      ]
    },
    {
      version: "2.0.109",
      date: "2026-12-05",
      title: "Fase 3: Blindaje RGPD, Permisos por Rol y Seguridad en Concurrencia",
      highlights: [
        { type: "SEGURIDAD", text: "Privacidad RGPD por nivel de sesión en GET /api/state: sin sesión ya no se exponen datos de empresas ni enlaces de Drive; cada alumno recibe su empresa completa y solo la ficha pública básica del resto." },
        { type: "SEGURIDAD", text: "Cerrado el acceso directo de Super-Admin con código maestro en verifySession(), añadida revocación inmediata de tokens tras cambiar PIN o revocar Auxiliar, y añadido límite de intentos en validaciones de acceso." },
        { type: "SISTEMA", text: "Blindaje de integridad y permisos en servidor: protegidos securityIncidents, saldo/Ledger de alumnos, ofertas B2B, catálogo, notas por asignatura y backups completos (incluyendo HR e incidentes)." },
        { type: "SISTEMA", text: "Control de concurrencia en Órbita (/api/orbita/save), cierre de redirecciones SSRF y sesión obligatoria en /api/news/article y /api/news/translate, helper safeHref() anti-XSS y tombstones completos (ensayos, avisos y biblioteca de anuncios)." }
      ]
    },
    {
      version: "2.0.108",
      date: "2026-12-05",
      title: "Fase 2: Rendimiento en Aula (Cero Tormentas 409, Caché Órbita y Sondeos 304 Instantáneos)",
      highlights: [
        { type: "SISTEMA", text: "Fin a la tormenta de login en clase: eliminada la escritura fantasma de telemetría al entrar, evitada la doble descarga inmediata en el arranque y corregida la actualización de companyVersion en reintentos." },
        { type: "SISTEMA", text: "Protección de CDMON en 'Órbita.': las fotografías externas se cachean 24 h en disco (/data/media/news_cache/) y la creación de tablas pasa a la migración única de base de datos." },
        { type: "SISTEMA", text: "Sondeos 304 ultrarrápidos: nueva tabla ligera state_meta en SQLite para comprobar versiones sin leer el JSON entero de 30 empresas, y devolución de companyETag al guardar." },
        { type: "MEJORA", text: "Aula más fluida en Chromebooks: retardo aleatorio (jitter) al volver de pestaña o reconectar Wi-Fi, logo del HUD sin parpadeos y conservación del scroll interno de tablas docentes." }
      ]
    },
    {
      version: "2.0.107",
      date: "2026-12-05",
      title: "Fase 1: Fixes del Visor Split-Screen, Buzón sin Resurrecciones, Mercado Docente y Ajustes de Servidor",
      highlights: [
        { type: "FIX", text: "Visor Split-Screen: el modal '↩ Subsanar', '✏️ Rúbrica' y confirmaciones ahora se abren por delante del visor (z-index corregido) y al pulsar tramos o 'Niveles' ya no se recarga Google Docs ni se pierde el scroll." },
        { type: "FIX", text: "Buzón de Consultas: los mensajes eliminados ya no reaparecen al recargar o sincronizar (filtro tombstone en servidor y cliente, subida inmediata y protección frente a copias antiguas de alumnos)." },
        { type: "FIX", text: "Corregido el error de renderizado al abrir 'Inspeccionar Mercado' desde Coordinación o profesorado, y corregido el fallo que cortaba la lectura de 'Órbita.' durante la sincronización." },
        { type: "SISTEMA", text: "Blindajes en servidor: se conserva la fecha original de entrega al subsanar (evita falsos retrasos), tarifas de Marketing actualizadas (375/550 €v), logos /api/media/ visibles en modo Lector VIP, propagación instantánea de cambios de catálogo y limpieza selectiva de subsanaciones de Lengua por fase." }
      ]
    },
    {
      version: "2.0.106",
      date: "2026-12-05",
      title: "Persistencia Atómica de Órbita, Reintento 409 y Correcciones de Móvil Vertical",
      highlights: [
        { type: "FIX", text: "Nuevo endpoint atómico POST /api/orbita/save para Órbita Digital y Estudio Impreso A3 con confirmación real del servidor (adiós a noticias perdidas al recargar) y sincronización de printEditions/printAdLibrary." },
        { type: "SISTEMA", text: "Reintento automático ante conflictos 409 en pushToCloud() y nuevo indicador real en el HUD ('⚠️ Sin subir / Reintentar') si quedan cambios locales pendientes." },
        { type: "FIX", text: "Visor Split-Screen en móvil vertical: botón '✕ Cerrar' fijo arriba a la derecha, margen superior seguro para el notch y controles en dos filas." },
        { type: "FIX", text: "Correcciones responsive en móvil vertical: tarjetas KPI clicables apiladas correctamente en Sala de Mando y Supervisión Entregas, banner 'Hoy te toca' sin solapamientos, Notas de Prensa y Licencia AESA sin texto partido, botón de orden sin corchete suelto y '0/1 Contratos Cumplidos' en neutro." }
      ]
    },
    {
      version: "2.0.105",
      date: "2026-12-04",
      title: "Guardado Atómico de Rúbricas CSV, Urgencia por Fecha y Logos en Todos los Roles",
      highlights: [
        { type: "FIX", text: "Nuevo endpoint atómico POST /api/config/structured-rubric y confirmación real en servidor al guardar rúbricas CSV (sin pérdidas silenciosas al refrescar)." },
        { type: "MEJORA", text: "Colores de urgencia por cercanía de fecha en Radar CEO, Progreso Hitos y tarjetas de Entregables de todos los roles (rojo fuerte si vencido, rojo claro si entregado fuera de plazo, ámbar fuerte ≤3d y ámbar claro ≤7d)." },
        { type: "MEJORA", text: "Cronograma Maestro: subida directa de rúbrica CSV, plantilla descargable e insignia de versión activa, con prioridad de la rúbrica CSV sobre el enlace Drive." },
        { type: "MEJORA", text: "Logo grande de la empresa visible en las cabeceras de todos los departamentos (CEO, Técnico, Finanzas, Marketing, Operaciones y Auxiliar)." }
      ]
    },
    {
      version: "2.0.104",
      date: "2026-12-04",
      title: "Fix Pantallas en Blanco, Novedades, Comunicados LEN y Panel CEO Mejorado",
      highlights: [
        { type: "FIX", text: "Corregido error crítico en Entregables (stepsBarHtml → stepperHtml) que dejaba en blanco las pestañas de CEO, Técnico, Finanzas y resto de roles, y blindado ui.render() con try/catch." },
        { type: "FIX", text: "Restaurado el texto de las viñetas en 'Registro de Novedades y Versiones', actualizados los 4 títulos oficiales de Lengua (Nota de prensa, Anuncio publicitario, Reportaje y Noticia) y corregidos los colores de contadores a 0 en el banner de Fase Actual." },
        { type: "MEJORA", text: "Panel CEO: logo grande junto al nombre de la empresa, tarjeta 'Progreso Hitos' clicable con lista rápida de entregables, Radar de Entregables abierto por defecto en una sola fila (con flecha para plegar) y chip AUX dinámico en Pulso Departamental." },
        { type: "MEJORA", text: "Inspección de Hito: botón directo para abrir la rúbrica detallada del profesorado (generada desde el CSV del visor) con resumen de pesos plegable." }
      ]
    },
    {
      version: "2.0.103",
      date: "2026-12-04",
      title: "Ficha '👁️ Ver corrección' en PDF, Plantilla CSV de Rúbricas y Fix Stepper AESA",
      highlights: [
        "Botón '👁️ Ver corrección' en cada criterio ya evaluado (y botón '⬇️ PDF Nota' dentro del Visor Split-Screen): muestra el desglose completo por subcriterios, niveles, bonus y observaciones, con descarga en informe PDF A4 fondo blanco.",
        "Plantilla CSV descargable ('📥 Descargar plantilla CSV') y carga directa de archivo ('📂 Subir archivo CSV') dentro del Editor de Rúbricas, compatible con Excel y Google Sheets en español.",
        "Corrección visual en Licencia de Vuelo AESA (DOC_14): al ser aprobada por Coordinación, el paso 4 del stepper ahora se marca en verde con ✓."
      ]
    },
    {
      version: "2.0.102",
      date: "2026-12-03",
      title: "Hotfix Crítico: Confirmación Real de Notas en Servidor y Reconexión HUD",
      highlights: [
        "Guardado real en servidor al corregir desde el Visor Split-Screen y la vista clásica: corregida la comprobación de respuesta de SAVE_GRADE (actRes.success) que provocaba un falso aviso de 'no confirmada en el servidor'.",
        "Eliminada la doble sincronización concurrente al guardar una calificación (que podía dejar el indicador HUD en '☁️ Sin red' por saturación o cancelación del push secundario) y añadido fallback automático.",
        "Botón de reconexión directa en el indicador '☁️ Sin red' del HUD, reconexión automática al cerrar el Visor si hubo microcortes, y blindaje estricto de tipos/rutas SQLite en api/index.php."
      ]
    },
    {
      version: "2.0.101",
      date: "2026-12-03",
      title: "Visor Split-Screen Real dentro de la App y Arranque Limpio sin Refrescos en Login",
      highlights: [
        "Visor Split-Screen nativo (58% Documento Drive / 42% Rúbrica Rápida, ampliable a 68/32 para hojas de cálculo): CSS Grid propio integrado en la misma app para ver el documento y evaluar a la vez.",
        "Evaluación ultrarrápida: todos los criterios visibles a la vez, botón claro 'ℹ️ Niveles' con guía rápida para consultar las descripciones cuando quieras, salto entre casillas con Enter, guardado rápido con Ctrl+Enter y nota opcional en el pie.",
        "Arranque limpio sin refrescos en Login: eliminada la recarga brusca del Service Worker y el repintado inicial de fetchFromCloud() mientras el usuario escribe su código o PIN al entrar."
      ]
    },
    {
      version: "2.0.100",
      date: "2026-12-03",
      title: "Hotfix Visor Split-Screen: Ventana Acoplada a la Derecha e Input Numérico Libre",
      highlights: [
        "Alineación en Ventana Acoplada: al usar '🪟 Ventana Acoplada' (documento a la izquierda), el panel de rúbrica queda alineado limpiamente en la mitad derecha de la pantalla con los nombres de cada criterio 100% visibles.",
        "Input numérico manual desbloqueado: eliminado el refresco de foco en las casillas numéricas de cada criterio y ampliado a step='0.01' para escribir decimales libremente."
      ]
    },
    {
      version: "2.0.99",
      date: "2026-12-03",
      title: "Hotfix Crítico: Guardado Atómico de Notas en Servidor (SAVE_GRADE)",
      highlights: [
        "Guardado atómico de calificaciones (SAVE_GRADE): tanto la evaluación clásica como el Visor Split-Screen envían ahora las notas directamente a su registro en servidor sin esperar a la sincronización completa, confirmando el guardado real antes de mostrar el aviso verde.",
        "Blindaje LWW por asignatura en POST /api/state: impide que la sesión de otro docente o alumno sobrescriba calificaciones recién guardadas en la base de datos."
      ]
    },
    {
      version: "2.0.98",
      date: "2026-12-03",
      title: "Visor Split-Screen de Corrección, Rúbricas Interactivas y Preset ECO Presupuesto Inicial",
      highlights: [
        "Visor Split-Screen de Corrección ('🎯 Corregir con Visor'): muestra el documento de Google Drive entregado a la izquierda (/preview + botones Abrir, ⬇️ PDF, ↩ Subsanar y '🪟 Ventana Acoplada' sincronizada) y la rúbrica interactiva a la derecha (o centrada si el criterio no tiene Drive).",
        "Rúbricas interactivas de 4 tramos (0–5, 5–7, 7–9, 9–10) + soporte Bonus: clic rápido en tramo o nota exacta 0–10, cálculo automático de la nota del entregable y soporte nativo de criterios extra (+X pt hasta tope 10).",
        "Precargada la rúbrica oficial de 'Presupuesto inicial' (ECO): 4 bloques al 25% (2,5 pt c/u) + Bonus '+1 pt Gráfico de quesitos'.",
        "Editor Visual + Importador desde Google Sheets/Excel: permite crear o pegar rúbricas por criterio con suma al 100%, aislamiento por clase al navegar y fusión granular segura para múltiples docentes.",
        "Visibilidad y desglose para el alumnado (Fase B): los alumnos pueden consultar la rúbrica estructurada en solo lectura antes de entregar y ver su nivel alcanzado y puntuación por criterio tras la corrección en Dossier, Bóveda y Mis Entregables."
      ]
    },
    {
      version: "2.0.97",
      date: "2026-12-03",
      title: "Hotfix Validación Licencia AESA y Reasignación de Departamentos de Entrega",
      highlights: [
        "Corrección crítica en Validaciones y Startups: solucionado el error 'id is not defined' que impedía renderizar la pestaña tras aprobar una licencia de vuelo AESA.",
        "Reasignación oficial de departamentos responsables: 'Anuncio publicitario' (LEN Fase II) pasa a Marketing; 'Informe Técnico Final Comparativo' (MAT) pasa a CEO; y '5A. Diario de Vuelo — FASE II' pasa a Técnico (manteniendo '5B. Diario de Vuelo — FASE III' en Operaciones)."
      ]
    },
    {
      version: "2.0.96",
      date: "2026-12-03",
      title: "Ponderaciones Editables, Diario de Vuelo (Fases II–III), Rúbricas Drive y Mejoras en Boletines",
      highlights: [
        "Boletín de Notas PDF corregido: ahora muestra el peso global real de cada asignatura (25% FYQ, 40% LYE, 15% LEN, 10% ECO, 5% MAT, 5% ING), calcula la Media Parcial Global, divide Inglés (Pitch en Fase I / Report en Fase IV) y mantiene la alerta roja '⚠️ No entregado' si el plazo venció aunque el profesor haya puesto un 0.",
        "Ponderaciones globales editables por Coordinación: nuevo botón '⚖️ Ponderaciones (%)' en Evaluación → Acta General para ajustar los porcentajes de las 6 asignaturas (suma obligatoria del 100%) con reflejo inmediato en Acta, Boletines, CSV, Dossier y Concurso Final.",
        "Diario de Vuelo (FYQ · Operaciones): sustituye al Test de Rol y Defensa Q&A (20%) dividiéndose en '5A. Diario de Vuelo — FASE II' (10%) y '5B. Diario de Vuelo — FASE III' (10%), con flujo completo Operaciones → CEO → FYQ.",
        "Rúbricas de Corrección en Drive: docentes y Coordinación pueden vincular rúbricas por entregable desde Cronograma Maestro y una rúbrica general por asignatura en Evaluación; accesibles en 1 clic al corregir y visibles en solo lectura para el alumnado ('📋 Ver Rúbrica de Evaluación ↗')."
      ]
    },
    {
      version: "2.0.95",
      date: "2026-12-03",
      title: "Fotos de Teletipo en BD, Boletines PDF, Licencia AESA Oficial y Asignación Urgente de Contratos",
      highlights: [
        "Teletipo SNAPI con persistencia de fotos en servidor: Al importar o publicar una noticia desde el teletipo aeroespacial, el servidor descarga y guarda automáticamente su fotografía en /api/media/ para evitar enlaces rotos en Órbita Digital y en la Edición Impresa A3.",
        "Boletín de Notas Acumulativo PDF (Acta General): Nuevo botón '📄 Boletín' por empresa y '📄 Boletines Clase (PDF)' en formato A4 vertical blanco. Filtra automáticamente los entregables y rúbricas hasta la fase activa, marcando en rojo '⚠️ Sin entregar (Plazo vencido)' si expiró el plazo o 'Pendiente de calificar' si aún está en fecha o sin nota.",
        "Certificado Oficial Licencia AESA (PDF): Al aprobar la licencia de vuelo se genera un número oficial (AESA-2026-...) y un botón '📄 Licencia AESA (PDF)' para Coordinación, CEO y Técnico con el diseño oficial, logo MARS-KET 2.0 y sello verde 'AEE APPROVED'.",
        "Asignación urgente de contrato por Coordinación: En Coordinación → Contratos, las empresas sin contrato activo en la fase muestran el botón '✍️ Asignar Contrato' con modal para seleccionar e implantar el contrato oficial si el CEO no está disponible."
      ]
    },
    {
      version: "2.0.94",
      date: "2026-12-02",
      title: "Adelgazamiento Automático de Imágenes A3/Órbita (Adiós al Error 413 en Guardados)",
      items: [
        "Migración Automática a /api/media/ antes de Guardar (js/state.js): Nueva función offloadHeavyDataUrlsToMedia() que detecta imágenes Base64 pesadas (>12 KB) en printEditions, printAdLibrary, news, catalog, realCompanyLogos y companies, las sube una sola vez deduplicadas a /api/media/upload y sustituye todas las copias por URLs ligeras antes de enviar POST /api/state.",
        "Limpieza Automática en Servidor y Tope de 16 MB (api/index.php): Nuevo externalizeBase64ImagesInState() que extrae a disco (/data/media/) las imágenes Base64 heredadas en SQLite al cargar o guardar (preservando intactos PINs y bóvedas) y amplía el límite de seguridad a 16 MB.",
        "Espera de Subida en Estudio A3 y «Órbita.» (js/ui-empresa-core.js, js/ui-print-newspaper.js, js/ui-orbita.js): Añadido waitForMediaUpload() en los botones de guardar noticia, anuncio, foto y logo para no incrustar Base64 mientras termina la subida al servidor."
      ],
      highlights: [
        { type: "ESTUDIO A3 & SERVIDOR", text: "Eliminado de raíz el error 413 al montar la edición impresa y desbloqueados todos los guardados de Coordinación." }
      ]
    },
    {
      version: "2.0.93",
      date: "2026-12-02",
      title: "Ventanas Manuales de Contratos por Fecha y Hora (Estilo Cronograma de Entregables)",
      items: [
        "Control Maestro de Ventanas de Contratos (js/ui-docente-eval.js, js/ui-docente-management.js): Añadido el panel «Ventanas Manuales de Contratos para CEOs (Fases I–IV)» tanto en Contratos como en Cronograma Maestro, con fecha y hora de apertura/cierre, estado en vivo (Abierta / Programada / Cerrada), botones rápidos «🔓 Abrir (+48h)» / «🔒 Cerrar ahora» y casilla opcional en Fase I para permitir firmar sin Presupuesto inicial.",
        "Sincronización Maestra y Blindaje en Servidor (api/index.php, js/state.js): Guardado centralizado en config.contractWindows con edición exclusiva de Coordinación, fusión LWW por fase y propagación inmediata por config.updatedAt a todos los dispositivos del alumnado.",
        "Vista CEO Dinámica (js/ui-empresa-core.js): Los textos, avisos, desbloqueo de fases y botón «✍️ Suscribir Contrato» reflejan automáticamente las fechas y horas reales configuradas por Coordinación."
      ],
      highlights: [
        { type: "CONTRATOS MANUALES", text: "Coordinación abre y cierra las 4 fases de contratos con fecha y hora exacta igual que los entregables." }
      ]
    },
    {
      version: "2.0.92",
      date: "2026-12-02",
      title: "Blindaje Integral de Reapertura de Ventanas de Contratos para Clases Activas",
      items: [
        "Guardado Atómico y Protección en Servidor (api/index.php): Normalizado contractWindowOverrides como diccionario {} en respuestas JSON (evitando la pérdida al serializar arrays vacíos []), añadida la acción exclusiva de Coordinación SET_CONTRACT_WINDOW_OVERRIDE en /api/company/:cid/action y protegido el campo frente a guardados de alumnos o profesores de materia.",
        "Saneamiento, Fusión y Panel Docente (js/state.js, js/ui-docente-eval.js): Reparado en migrate() y mergePhaseDict() cualquier contractWindowOverrides heredado como array []; confirmación real con el servidor al reabrir/cerrar prórrogas, aviso ámbar cuando falta el Presupuesto Inicial en Fase I y botón directo «🔓 Autorizar sin Presupuesto».",
        "Sincronización Inmediata del CEO (js/auth.js, js/ui-empresa-core.js): Sincronización rápida con la nube al iniciar sesión como alumno y coherencia visual en el Panel CEO, banner táctico y catálogo de contratos."
      ],
      highlights: [
        { type: "CONTRATOS & SINCRONIZACIÓN", text: "Reapertura individual de contratos garantizada para todas las empresas ya creadas, con guardado atómico en servidor." }
      ]
    },
    {
      version: "2.0.91",
      date: "2026-12-02",
      title: "Contratos y Selector de Lengua, Trackers Completados y Ajuste Retroactivo de Packs",
      items: [
        "Contratos y Selector Docente de Lengua (js/config.js, js/ui-docente-eval.js): Actualizados los contratos F2-C06 (Anuncio publicitario), F3-C06 (Reportaje) y F4-C06 (Noticia); separados los 4 entregables de Lengua individualmente en Resumen de Entregas y Archivo Documental.",
        "Trackers de Órdenes Completadas (js/ui-empresa-finance.js, js/ui-empresa-ops.js, js/ui-empresa-gov-brand.js): Marcados con ✓ verde todos los pasos al completarse un pedido B2C/B2B, un paquete o acción de Marketing, la Hoja de Taller o una moción cerrada.",
        "Regularización Retroactiva en Servidor y Cliente (api/index.php, js/state.js): Reforzado el ajuste de tarifas de Despegue Híbrido (375 €v) y Cobertura Supernova (550 €v) en el servidor PHP para que las empresas que ya pagaron el paquete reciban de inmediato la devolución (+75 €v / +200 €v) en su saldo y Libro Mayor."
      ],
      highlights: [
        { type: "LENGUA & FINANZAS", text: "Contratos y selector docente por entregable de Lengua, trackers completados en verde y reembolso garantizado en servidor." }
      ]
    },
    {
      version: "2.0.90",
      date: "2026-12-02",
      title: "Lengua (22 Entregables), Reapertura de Contratos, Filtros Docentes y Concurso VIP",
      items: [
        "Lengua Castellana (js/config.js, js/state.js): Añadidos 4 entregables del CEO al 2,5% c/u (Nota de prensa 01–22/12, Anuncio publicitario 22/12–15/02, Reportaje 15/02–31/03 y Noticia 23–30/04) llevando el total oficial a 22 entregables, con migración automática de notas previas.",
        "Reapertura de Contratos y Filtros Docentes (api/index.php, js/ui-docente-eval.js, js/ui-empresa-core.js, js/auth.js): Protegido contractWindowOverrides en servidor para que no se pierda al guardar alumnos y activada la excepción de Fase I; añadida barra de clases en Evaluación y Dossiers, exclusión de TEST para profesores de materia y reseteo de filtro al cerrar sesión.",
        "Evaluación, Gestión, Concurso Fase V y Privacidad (js/ui-docente-core.js, js/ui-docente-management.js, js/ui-docente-contest.js, js/ui-core.js): Corregidas claves de MAT (c3/c4), estados inline de subsanaciones, contador pendingMkt, [⬇️ PDF] en Contratos, Acta CSV con Solo incompletas, confirmación al borrar en Catálogo, filtro de Cronograma sin perder ediciones, Fase V visible en Órbita para VIP-0000, Proyector sin escrituras en red y purga de inactivityReports en caché local."
      ],
      highlights: [
        { type: "CURRÍCULO & DOCENCIA", text: "22 entregables oficiales con los 4 nuevos de Lengua (CEO), contratos blindados y panel docente corregido." }
      ]
    },
    {
      version: "2.0.89",
      date: "2026-12-01",
      title: "Ajuste Oficial de Tarifas en Campañas de Marketing",
      items: [
        "Nuevas Tarifas de Campañas (js/config.js): Ajustado el pack «Despegue Híbrido» (MK-HYB) de 450 €v a 375 €v y «Cobertura Supernova» (MK-SUP) de 750 €v a 550 €v, actualizando también el requisito del contrato comercial F3-C05.",
        "Regularización Automática Retroactiva (js/state.js): Si alguna empresa ya había solicitado un paquete pendiente de Finanzas se actualiza directamente a la nueva tarifa; si ya lo tenía activo y cobrado, se ajusta el precio y se abona automáticamente la diferencia (+75 €v / +200 €v) en el Libro Mayor sin duplicados."
      ],
      highlights: [
        { type: "MARKETING & ECONOMÍA", text: "Despegue Híbrido a 375 €v y Cobertura Supernova a 550 €v con devolución automática si ya estaba contratado." }
      ]
    },
    {
      version: "2.0.88",
      date: "2026-12-01",
      title: "Auditoría Integral de Roles (Bloques 1 y 2): Fixes Críticos y Mejoras UX/TRIZ",
      items: [
        "Onboarding, Subsanación CEO y Pulso Departamental (js/ui-core.js, js/ui-empresa-core.js): Restaurada la guía inicial de permisos en Drive (step.effectiveRole), blindado el reenvío de subsanaciones del CEO tras revisar correcciones docentes, corregidos los enlaces muertos del Pulso 4+1, las alertas AEE (!a.read) y la sugerencia de contrato en Fase I.",
        "Operaciones, Técnico y Finanzas (js/ui-empresa-ops.js, js/ui-empresa-market.js, js/ui-empresa-tech.js, js/ui-empresa-finance.js): Corregido el cierre de tarjetas en recepción parcial móvil, el ahorro -% vs B2C en mercado secundario, el badge en vivo del carrito, el mapa de flujo en móvil y en Paso 2, exportación TSV con coma decimal, subtotales reales, ordenación descendente, alerta de Números Rojos y confirmación inline no destructiva.",
        "Marketing, Marca y Mejoras UX/TRIZ (js/ui-empresa-gov-brand.js, js/ui-core.js): Corregida la brújula HOY TE TOCA (Auxiliar, esperas externas, DOC_11 y limpieza de plazos), tracker sin falsos verdes iniciales, aviso de logo roto, bloqueo de carpetas /u/0/folders/ y saldo ≤ 0 €v en packs, validación de Drive URL-primero con foco en modales, visibilidad solo-lectura de BOM/vuelos en Taller y plantilla DOC_12 accesible durante esperas."
      ],
      highlights: [
        { type: "AULA & ROLES", text: "12 fixes críticos y 4 mejoras UX/TRIZ validadas en los 5 roles de alumno." }
      ]
    },
    {
      version: "2.0.87",
      date: "2026-12-01",
      title: "Fix de Plazos en Subsanaciones y Desbloqueo de Login en Chromebooks",
      items: [
        "Plazos en Subsanaciones Docentes (js/ui-core.js, js/ui-docente-eval.js): La Brújula superior («HOY TE TOCA») y la Tabla de Entregas evalúan ahora la fecha límite real del entregable devuelto para subsanar, mostrando «PLAZO EXPIRADO» / «Fuera de plazo (Subsanación)» cuando ya ha vencido.",
        "Desbloqueo de Login y Reintentar Conexión (js/ui-core.js, js/state.js, index.html): Corregido el selector del bloqueo offline para que nunca desactive el acceso (#login-screen); el botón «Reintentar conexión» realiza una sonda rápida directa de 6 s y se añade acceso directo «Volver al Login»."
      ],
      highlights: [
        { type: "AULA & CHROMEBOOK", text: "Subsanaciones fuera de plazo bien etiquetadas y acceso al Login nunca bloqueado por microcortes." }
      ]
    },
    {
      version: "2.0.86",
      date: "2026-12-01",
      title: "Persistencia de Encuadre «Imagen real completa» en «Órbita.»",
      items: [
        "«Órbita.» Digital (js/state.js): Añadido el campo imageFit en normalizeNewsItem() para que la sincronización en la nube conserve el modo «Imagen real completa» (contain) sin revertirse a recortado (cover)."
      ],
      highlights: [
        { type: "ÓRBITA.", text: "Las noticias guardadas con «Imagen real completa» mantienen su encuadre tras sincronizar con la nube." }
      ]
    },
    {
      version: "2.0.85",
      date: "2026-12-01",
      title: "Hotfix Sala de Mando (CEO) y Contratos & Patrocinios",
      items: [
        "Sala de Mando y Contratos (js/ui-empresa-core.js): Corregidas dos variables fuera de ámbito introducidas en v2.0.84 (el contador de Finanzas en el Pulso Departamental y el Saldo Libre Real en la alerta de contratos), restaurando ambas vistas al 100% y verificando todas las pantallas de los 6 roles en ejecución."
      ],
      highlights: [
        { type: "HOTFIX", text: "Restauradas al 100% la Sala de Mando del CEO y la pestaña Contratos & Patrocinios en todos los perfiles." }
      ]
    },
    {
      version: "2.0.84",
      date: "2026-11-30",
      title: "Mejoras Integrales en los 5 Roles de Alumnado (Auditoría EGM Fases 1–4)",
      items: [
        "Seguridad, Reglas y Datos (js/config.js, js/ui-empresa-*.js, js/ui-core.js, js/state.js): Pesos oficiales de Economía al 25% ECO, tarifa F3-C05 corregida, bloqueo real de números rojos en carrito/marketing, protección contra doble envío (acquireActionLock) y validaciones reforzadas de enlaces Drive («Fomento centros de enseñanza · Lector», sin /copy ni carpetas en logos).",
        "UX Transversal de Aula y Ergonomía BYOD (js/ui-core.js, js/auth.js, js/ui-empresa-*.js): Guías rápidas de 3 minutos y Brújula de Siguiente Paso actualizadas para los 5 roles + Auxiliar; confirmaciones unificadas de permisos Drive; eliminación de parpadeos (animate-pulse) y tarjetas móviles limpias sin cortes.",
        "Técnico I+D, Mercado y Operaciones e IA (js/ui-empresa-tech.js, js/ui-empresa-market.js, js/ui-empresa-ops.js, js/state.js): En vuelos, botón «Repetir último vuelo», orden por Recientes/Mejor E, ratio g/10ml, insignia 🏆 RÉCORD y edición/borrado seguro con tombstone; en catálogo/carrito/B2B, papelera por línea, badge «En carrito: xN», estado vacío con acceso directo a I+D, precio unitario/ahorro B2B, categoría en I+D y filtros Stock/BOM/B2B; en Operaciones e IA, diferenciación Ficha Prompt DOC_4 vs Bitácora 4A/4B, guardado continuo, filtros por departamento, copia de índice y selección rápida «Todas/Ninguna» en recepción parcial.",
        "Finanzas, CEO y Marketing (js/ui-empresa-finance.js, js/ui-empresa-core.js, js/ui-empresa-gov-brand.js): En Finanzas, Saldo Libre Real como KPI principal, previsión «Saldo libre tras aprobar», exportación del Libro Mayor a Google Sheets/CSV sin fórmulas en TOTAL y subtotales por filtro; en CEO, Pulso Departamental (4+1), apertura directa en Drive al visar, riesgo de números rojos en contratos y mociones cerradas plegadas; en Marketing, vista previa de logo/slogan, acceso a Órbita, coste por acción y radar anónimo de mercado por clase."
      ],
      highlights: [
        { type: "5 ROLES DE ALUMNADO", text: "Flujos más rápidos, claros y seguros en Técnico, Operaciones e IA, Finanzas, CEO y Marketing tras auditoría multi-arquetipo y validación ciega." }
      ]
    },
    {
      version: "2.0.83",
      date: "2026-11-30",
      title: "Contratos Arriba, Móvil Vertical, Fotos Catálogo /api/media/, Órbita Digital/A3 y Buzón TIC",
      items: [
        "Contratos y Patrocinios (js/ui-empresa-core.js): Las fases y licitaciones de contratos aparecen ahora arriba nada más entrar, moviendo el bloque de patrocinadores debajo (con acceso rápido «Ver detalle ↓» si ya existe patrocinio concedido).",
        "Móvil en Vertical sin Cifras Partidas (index.html): Ajustado overflow-wrap a break-word y protegidos #hud-balance, .font-orbitron y tabular-nums para evitar que los importes en €v se rompan dígito a dígito en pantallas estrechas.",
        "Fotos del Catálogo y Rutas /api/media/ (js/ui-empresa-market.js, js/ui-docente-management.js, js/ui-empresa-core.js, js/ui-orbita.js, js/ui-print-newspaper.js): Aceptadas rutas /api/media/... en la tienda del catálogo y en logos de «Quién es quién»; aviso «⏳ Subiendo al servidor...» → «☁️ Servidor OK» y espera automática antes de guardar la foto de componente.",
        "«Órbita.» Digital y Estudio A3 (js/ui-orbita.js, js/ui-print-newspaper.js): Añadido selector de encuadre real («Rellenar / Recortar» vs «Imagen real completa») en noticias digitales; en Estudio A3, posición vertical de Foto 1 y Foto 2 (Arriba / Medio / Abajo) con botones rápidos ↕ y rejilla real de 2 columnas para imágenes en columna derecha (col-right).",
        "Buzón de Consultas y Bugs como Pestaña Propia (js/ui-docente-core.js, js/ui-docente-management.js, js/ui-core.js): Separado el buzón de Cronograma Maestro en su propia pestaña «💡 Buzón de Consultas y Bugs» dentro de Administración TIC con filtros por categoría (Todas, Bugs, Mejoras, Reglas)."
      ],
      highlights: [
        { type: "AULA & ÓRBITA", text: "Contratos arriba, cifras intactas en móvil, fotos del catálogo sincronizadas en /api/media/, encuadre real en Órbita Digital, 2 columnas reales en A3 y Buzón TIC propio." }
      ]
    },
    {
      version: "2.0.82",
      date: "2026-11-29",
      title: "Rediseño UX Docente y Coordinación (Modo Corrección Rápida, Mesa de Mando TIC y 1366×768)",
      items: [
        "Radar de Clases en 1 Fila y Corrección de Bugs Docentes (js/ui-docente-core.js, js/ui-docente-eval.js, js/ui-docente-management.js, js/ui-core.js): Radar compacto en 1 línea adaptado a pantallas 1366×768 sin filtros duplicados ni parpadeos (animate-pulse); oculta TEST a profesores de materia; corregidas fases de Economía (c3→III, c5→IV, 4×25% sin Test) y Lengua (c4→II, c5→III, c6→IV), contador pendingMkt en LYE, botón Siguiente Pendiente en ING, acceso directo a Avisos de Participación (HR), lista completa de solicitudes I+D en Catálogo, confirmaciones de seguridad en HR y prioridad de «MI GUÍA DOCENTE» para profesorado.",
        "Modo Corrección Rápida y Actas Exportables (js/ui-docente-eval.js): Botones directos de Drive, [⬇️ PDF] y [↩ Pedir corrección] dentro de cada criterio de rúbrica; navegación ◀ Anterior / Siguiente Pendiente ▶ y salto con tecla Enter al guardar notas; filtros por estado (Reenviadas, Pendientes, Calificadas, Sin entregar) con ordenación automática por prioridad; media parcial visible; nueva vista «Tabla de Entregas» por materia, exportación CSV por asignatura y Acta General CSV con codificación UTF-8 BOM + separador «;» para Excel + filtro «Solo incompletas (<100%)».",
        "Mesa de Mando de Coordinación y TIC (js/ui-docente-core.js, js/ui-docente-management.js): Contador unificado en «Administración del Centro (TIC)», traslado de Fase V: Concurso Final a TIC, Llavero Maestro y Catálogo Global a ancho completo con formularios de alta plegados y buscador instantáneo en el Llavero, filtro por fase en Cronograma Maestro, y secciones de Sesiones y Reset de Fábrica plegadas por seguridad."
      ],
      highlights: [
        { type: "UX DOCENTE", text: "Corrección en línea sin saltos (Drive + PDF + Subsanar + Enter), CSV directo para Excel y Mesa TIC a ancho completo." }
      ]
    },
    {
      version: "2.0.81",
      date: "2026-11-29",
      title: "«Órbita.» sin Concurso Final anticipado, Economía 4×25%, 2ª Foto en A3 y Subida de Medios",
      items: [
        "Concurso Final oculto en «Órbita.» hasta proclamación (js/ui-docente-contest.js): Eliminado el aviso «Pendiente de designación de finalistas» cuando aún no hay finalistas ni resultados publicados.",
        "Nueva Rúbrica de Economía 4×25% sin Test (js/config.js, js/ui-docente-eval.js): Retirado el criterio Test Evaluación; los 4 entregables curriculares (Presupuesto inicial, Presupuesto post-prototipo, Ingresos-gastos reales y Estudio de Variaciones) pasan a valer un 25% cada uno.",
        "Segunda Imagen Opcional en Estudio A3 y Subida al Servidor (api/index.php, js/ui-empresa-core.js, js/ui-print-newspaper.js): Nuevo endpoint /api/media/upload para guardar fotos y anuncios de gran tamaño en disco (adiós al error 413); añadido bloque desplegable de 2ª imagen opcional en noticias A3 con alto, encuadre, ancho (2 Col / 1 Col Izq / 1 Col Der) y pie de foto."
      ],
      highlights: [
        { type: "RÚBRICA & A3", text: "Economía 4×25% sin Test, «Órbita.» sin bloque de Concurso Final, 2ª imagen en A3 y subida directa sin límite 413." }
      ]
    },
    {
      version: "2.0.80",
      date: "2026-11-29",
      title: "Auditoría EGM Oleadas 1 y 2: Multiusuario CDMON, Anti-Caos y Editor «Órbita.» + A3",
      items: [
        "Concurrencia Multiusuario, SQLite y Backups (api/db.php, api/index.php, js/state.js, js/ui-docente-core.js, js/ui-docente-management.js): Control optimista por empresa para evitar conflictos 409 en clase; sharedUpdatedAt selectivo sin descargas masivas al calificar; ETag unificado; WAL garantizado y migración por user_version; restauración de backups sin re-borrar startups + restore_server_backup nativo + EPOCH_MISMATCH; timeout 20s y reintento Wi-Fi automático; compresión canvas en logos de patrocinio.",
        "Blindaje de Flujos, Alertas y Notificaciones (js/state.js, js/ui-core.js, js/ui-empresa-*.js, js/ui-docente-*.js): Firma Fase I respetando bypassBudget; preservación de subsanación docente en Hoja de Taller; tope de 3 toasts; resolución de confirmModal al cerrar; notificaciones Auxiliar sin resurrección ni bloqueo de Órbita; candados anti-doble clic, rangos numéricos estrictos en E y costes reales, validación de estado en B2B/xN y votaciones cerradas, y retirada de residuos DOC_17.",
        "Editor Digital «Órbita.» y Estudio A3 Impreso (js/ui-orbita.js, js/ui-print-newspaper.js, js/ui-empresa-core.js): Modales panorámicos (max-w-5xl / max-w-4xl) con pestañas Español/English/Vista Previa, contador en vivo, subtítulos (##), citas (>), Ctrl+B/I, traducción ES→EN con timeout y borrador temporal recuperable; continuaciones compactas en 1 línea (↪ Continuación de pág. X) sin repetir titular en A3, ciclo real 2 Col / 1 Col Izq / 1 Col Der, protección de negritas al cortar y barra sticky P1…PN."
      ],
      highlights: [
        { type: "AULA & ÓRBITA", text: "Multiusuario sin embudos 409, editor «Órbita.» panorámico y continuaciones compactas en A3." }
      ]
    },
    {
      version: "2.0.79",
      date: "2026-11-29",
      title: "Móvil BYOD, Salida en Lector VIP-0000, «Órbita.» Digital y Fotos a 1 Columna en A3",
      items: [
        "HUD Móvil, Salida VIP-0000 y Ocultación de Saldo Docente/Lector (index.html, js/ui-core.js, js/ui-docente-core.js): Corregido CSS de #hud-balance y #hud-clock para ocultar la cajetilla verde €v a docentes, coordinadores y lectores VIP-0000; restaurado el botón Salir en el Lector VIP-0000; evitado el recorte horizontal en móvil 360px; añadidas micro-etiquetas en utilidades, plazo en la Brújula móvil y Radar docente en tira horizontal en móvil.",
        "«Órbita.» Digital (js/ui-orbita.js): Reparada la edición de ubicación (front/sub/archive), el teletipo de Juguetes en el espacio, el flujo DOC_15 para Lengua y la publicación individual de borradores; añadida barra de lectura sticky con memoria de scroll, MARS-KET 2.0 en portada y limpieza de Edición N.º 0 en Hemeroteca.",
        "Estudio A3 Impreso (js/ui-print-newspaper.js): Soporte para fotos de 1 columna (izquierda/derecha) además de ancho completo (2 cols) con botón rápido 1 Col / 2 Col, reordenación ↑/↓ de noticias, refresco automático del semáforo A3 al importar, actualización de secciones en auto-maquetación y altura unificada a 296.5 mm."
      ],
      highlights: [
        { type: "MÓVIL & ÓRBITA", text: "Salida en VIP-0000, sin €v en docentes/lectores, móvil 360px limpio y fotos a 1 columna en A3." }
      ]
    },
    {
      version: "2.0.78",
      date: "2026-11-28",
      title: "Auditoría Docente y Coordinación (EGM), Reapertura de Contratos y Gala Fase V",
      items: [
        "Reapertura Individual de Contratos (js/state.js, js/ui-docente-eval.js, js/ui-empresa-core.js): Coordinación puede reabrir la ventana de elección de contrato a una startup concreta (+24h/+48h/+72h o fecha límite) y filtrar rápidamente las startups sin contrato.",
        "Evaluación Exprés, Acta General y Radar Adaptativo (js/ui-docente-eval.js, js/ui-docente-core.js): Eliminado el modal bloqueante al guardar notas parciales, criterios futuros plegados en <details>, celdas clicables por materia en Acta (excluyendo TEST en vista global), soporte real para ING en el Asistente, [⬇️ PDF] en DOC_15 y Radar adaptado por materia.",
        "Modo Aula vs TIC, Gala Fase V y «Órbita.» (js/ui-docente-core.js, js/ui-docente-management.js, js/ui-docente-contest.js, js/ui-orbita.js): Eliminadas pestañas duplicadas en TIC, buscador en Catálogo, autoguardado y Proyector a pantalla completa con revelación paso a paso + 6 Diplomas PDF en Fase V, y lista de borradores + edición completa en Órbita."
      ],
      highlights: [
        { type: "CLAUSTRO", text: "Reapertura de contratos, corrección exprés sin modales, Proyector Gala + 6 Diplomas PDF." }
      ]
    },
    {
      version: "2.0.77",
      date: "2026-11-28",
      title: "Orientación Intuitiva del Alumnado (Auditoría EGM), Brújula Permanente y Retirada de Balances DOC_17",
      items: [
        "Cabecera Compacta y Brújula Permanente «🎯 Hoy te toca» (index.html, js/ui-core.js): Unificada la cabecera en 2 filas sin duplicar el HeroBanner, traducido ENTITY/ROLE al español, añadida pista de scroll en pestañas móviles, acordeón de notificaciones y franja fija de 1 línea con el siguiente paso real del alumno.",
        "Retirada de Balances de Cierre de Fase DOC_17 (js/ui-empresa-finance.js, js/ui-empresa-core.js, js/ui-core.js): Eliminado el módulo de Balances de Cierre (DOC_17) de Finanzas, Visado CEO y Notas de Prensa, manteniendo intactos los 4 entregables curriculares de Economía.",
        "Circuitos Guiados por Departamento (js/auth.js, js/ui-empresa-tech.js, js/ui-empresa-ops.js, js/ui-empresa-market.js, js/ui-empresa-gov-brand.js): Mapa de 4 pasos en Técnico/Operaciones, separación visual entre Prompts IA y Bitácora 4A/4B, barra sticky con saldo libre y total del carrito en SUPER-MARSKET, píldora de identidad Auxiliar, ordenación de mociones sin votar y ayuda visible cuando falta el CEO."
      ],
      highlights: [
        { type: "UX ALUMNADO", text: "Brújula «Hoy te toca», cabecera compacta Chromebook, circuitos guiados y retirada de DOC_17." }
      ]
    },
    {
      version: "2.0.76",
      date: "2026-11-26",
      title: "Resiliencia Wi-Fi en Aula, Desbloqueo del Login y Caché Estática en Chromebooks",
      items: [
        "Pantalla de Login Nunca Bloqueada (js/state.js, js/auth.js): El telón de contención offline ya no bloquea el teclado ni el acceso cuando el usuario aún no ha iniciado sesión, e hidrata la empresa automáticamente si faltara al hacer login.",
        "Desbloqueo Garantizado y Botón de Recarga (js/state.js, index.html): Corregido el retorno anticipado de resetEpoch para ocultar siempre el cartel al recuperar conexión y añadida recarga rápida + botón Reintentar con feedback.",
        "Antisaturación Wi-Fi del Aula (sw.js, js/state.js): Los archivos estáticos versionados (?v=2.0.76 y fuentes) pasan a Cache-First para no saturar la Wi-Fi de clase; anti-solapamiento y timeout de 20 s en /api/state; margen de 4 s con sondeo ligero antes de activar contención ante microcortes."
      ],
      highlights: [
        { type: "RED & AULA", text: "Login siempre desbloqueado, Cache-First estático y tolerancia a microcortes Wi-Fi." }
      ]
    },
    {
      version: "2.0.75",
      date: "2026-11-25",
      title: "Fix definitivo del contador de noticias y Telemetría del Lector VIP-0000",
      items: [
        "Desbloqueado el contador real de lecturas de «Órbita.» (api/index.php): incluidos news/view y news/top en el enrutador de noticias del backend para registrar y consultar cada lectura (máximo 1 por noticia y sesión, incluyendo también al lector VIP-0000).",
        "Telemetría real de accesos del lector VIP-0000 (api/index.php, js/ui-docente-management.js): registro en servidor de cada entrada de familias/invitados con VIP-0000 + PIN 0000, desglose diario (últimos 14 días), últimas 30 conexiones, contador específico de lecturas VIP en «Órbita.» e inclusión en el Informe PDF de Logins."
      ]
    },
    {
      version: "2.0.74",
      date: "2026-11-25",
      title: "Contador real de noticias, Informes PDF de Logins (Global e Individual) y Reset de TEST",
      items: [
        "Contador real de lecturas de «Órbita.» (api/index.php, js/ui-orbita.js): creada automáticamente la tabla news_views en SQLite y blindada la deduplicación por sesión para registrar un máximo de 1 lectura por noticia abierta.",
        "Informes PDF de Logins (js/ui-docente-management.js): nuevos botones [📄 Informe PDF Logins] (global o por clase filtrada) y [📄 PDF] individual por empresa en la Matriz de Conexiones y en Auditoría Conexiones, en formato A4 vertical de fondo blanco.",
        "Reinicio real de logins al resetear empresa TEST (js/ui-docente-management.js, js/state.js, api/index.php): al pulsar 🔄 Resetear en TEST-0000 o TEST-1111 se ponen a 0 sus logins y se limpian sus sesiones previas sin resucitar tras sincronizar.",
        "Corrección UI en Telemetría de Lecturas (js/ui-docente-management.js): evitado el salto de línea en números de 2 dígitos (10, 11...) de la columna #."
      ]
    },
    {
      version: "2.0.73",
      date: "2026-11-25",
      title: "Entregables de Economía sin numeración, Telemetría de Noticias y Escala por Percentil en Accesos",
      items: [
        "Entregables de Economía sin prefijos numéricos (js/config.js, js/ui-docente-eval.js, js/ui-core.js): actualizados a «Presupuesto inicial», «Presupuesto post-prototipo», «Ingresos-gastos reales» y «Estudio de Variaciones Previsión vs Realidad».",
        "Telemetría de lecturas de «Órbita.» (js/ui-docente-management.js, api/index.php): nuevo panel en Telemetría de Red y Accesos con el ranking completo de noticias publicadas, total de lecturas, media, última lectura y filtros rápidas (Todas / Con lecturas / Sin lecturas).",
        "Escala cromática por percentil frente al máximo en Accesos (js/ui-docente-management.js): la Matriz de Conexiones por Departamento colorea ahora cada celda según su porcentaje respecto al mayor número de accesos (75–100%, 50–74%, 25–49%, 1–24%, 0%) excluyendo empresas TEST en la vista global."
      ]
    },
    {
      version: "2.0.72",
      date: "2026-11-25",
      title: "Estudio A3: límites físicos reales con imagen en continuaciones y quitar/añadir anuncio",
      items: [
        "Ajuste exacto a límites A3 al continuar noticias (js/ui-print-newspaper.js): medición física en tiempo real del espacio de la página (incluyendo foto, titular, resto de noticias y faldón publicitario) mediante búsqueda binaria para cortar el texto justo donde cabe sin desbordar, indicador en vivo dentro del editor y opción de mantener la imagen en la página actual o moverla a la página siguiente.",
        "Quitar y añadir espacio de anuncio por página (js/ui-print-newspaper.js): nuevos botones [− Anuncio] / [+ 📢 Anuncio] en la barra de cada página y [🚫 Quitar hueco de página] para liberar espacio vertical para noticias y evitar imprimir recuadros vacíos en el PDF."
      ]
    },
    {
      version: "2.0.71",
      date: "2026-11-25",
      title: "Estudio A3 Dinámico (pliegos de 4 en 4) y continuación de noticias entre páginas",
      items: [
        "Pliegos A3 dinámicos de 4 en 4 páginas (js/ui-print-newspaper.js): botones [+ 4 Págs. (+1 Pliego A3)] y [- 4 Págs.] para maquetar ediciones de 8, 12, 16, 20 o 24 páginas conservando Portada, Quién es quién y Contraportada, con imposición automática de frentes/dorsos y rotación dúplex de todas las caras pares al generar el PDF A3.",
        "Continuación de noticias en la página siguiente (js/ui-print-newspaper.js): opción en el editor de hueco y botón rápido [↪ Seguir P.X] con división automática del texto por párrafos, aviso «Sigue en la pág. X ➔» al pie del artículo y cabecera «← Viene de la pág. Y (continuación)» en la página siguiente."
      ]
    },
    {
      version: "2.0.70",
      date: "2026-11-25",
      title: "Órbita Digital renovada (MARS-KET 2.0, teletipos, lecturas) + Economía y Lengua DOC_15",
      items: [
        "Renombrados los entregables y rúbricas de Economía (js/config.js, js/ui-docente-eval.js): 1. Presupuesto Inicial, 2. Presupuesto post-prototipo, 3. Ingresos-gastos reales (Fase III) y 4. Estudio de Variaciones Previsión vs Realidad (Fase IV).",
        "Órbita Digital sin número de edición (js/ui-orbita.js): sustituido «Edición N.º 0» por «Edición Digital», miniaturas de portada bajo la noticia principal y notificaciones agrupadas (js/ui-core.js) para evitar saturación.",
        "Secciones y teletipos de Órbita (js/config.js, js/state.js, js/ui-orbita.js, api/index.php): nueva sección «MARS-KET 2.0» entre Industria y Quién es quién, renombradas «Un poco de Historia» y «Juguetes en el espacio» (con teletipo de maquetas/LEGO espacial), corregido el teletipo de Lanzamientos y reparado el contador real de lecturas y Top 10.",
        "Directorio Quién es quién (js/ui-print-newspaper.js): incorporadas Open Cosmos, Arkadia Space, Anteral y EOSOL.",
        "Notas de Prensa DOC_15 para Lengua y Coordinación (js/ui-docente-core.js, js/ui-docente-eval.js, js/ui-empresa-core.js): bandeja de recepción en panel docente para LEN y Coordinación, seguimiento por fases en Rúbricas/Archivo y enlaces directos Drive."
      ]
    },
    {
      version: "2.0.69",
      date: "2026-11-25",
      title: "Circuito Cerrado de Subsanación Docente ⇄ CEO («🔄 Subsanado por CEO · Revisar»)",
      items: [
        "Visibilidad y reenvío directo para el CEO (js/ui-empresa-core.js, js/ui-core.js): los entregables devueltos por el profesorado con [↩ Subsanar] aparecen ahora en la Bandeja de Visado Ejecutivo del CEO, el Radar, los badges y Supervisión Entregas con el motivo docente, enlace a correcciones en Docs y botón [🔄 REENVIAR SUBSANADO AL DOCENTE] (con verificación de permisos de lectura Drive).",
        "Aviso claro de documento solucionado para el Docente (js/ui-docente-eval.js, js/ui-core.js): en Rúbricas y Entregas las empresas muestran [↩️ Esperando subsanación] hasta que el CEO reenvía, y pasan a mostrar [🔄 Subsanado (Revisar)] tanto en tarjetas como en Evidencias Adjuntas, con botón de filtro rápido [🔄 Solo Subsanados].",
        "Limpieza automática y sincronización blindada (js/state.js, api/index.php): al guardar la calificación del docente se apaga automáticamente el aviso de subsanado para esa materia y se preserva todo el estado en CDMON y entre dispositivos."
      ]
    },
    {
      version: "2.0.68",
      date: "2026-11-24",
      title: "Nombre «Órbita.» en navegación, blindaje anti-reseteo de logos y perfil Lector limpio",
      items: [
        "Sustituido «Tablón de Noticias» por «Órbita.» en la navegación de alumnado, docentes, notas de prensa y Fase V (js/auth.js, js/ui-empresa-core.js, js/ui-docente-contest.js).",
        "Blindaje anti-reseteo de logos de empresas reales (js/state.js, api/index.php, js/ui-orbita.js): fusión clave a clave en local y en servidor CDMON con empuje inmediato a la nube para conservar siempre los archivos subidos.",
        "Perfil Lector VIP-0000 sin acceso ni botones de Novedades, Guía ni Sugerencias (index.html, js/ui-core.js)."
      ]
    },
    {
      version: "2.0.67",
      date: "2026-11-24",
      title: "Fix rotación 180° en PDF A3 (contenedor interno .a3-sheet-inner)",
      items: [
        "Movida la rotación de 180° de las caras traseras (2|7 y 4|5) al contenedor interior .a3-sheet-inner (js/ui-print-newspaper.js) para que Chrome/Edge conserve el giro al generar el PDF impreso sin que el paginador lo ignore, añadiendo además etiquetas visuales de Hoja/Cara en la vista previa."
      ]
    },
    {
      version: "2.0.66",
      date: "2026-11-24",
      title: "Impresión A3 doble cara: giro automático 180° de caras traseras (Borde Largo / Corto)",
      items: [
        "Corregida la impresión a doble cara en fotocopiadoras de centro (js/ui-print-newspaper.js): las caras traseras (2|7 y 4|5) ahora se generan giradas 180° por defecto para compensar el volteo por borde largo y evitar que queden boca abajo, con un botón en la barra superior para alternar entre Borde Largo (SÍ) y Borde Corto (NO)."
      ]
    },
    {
      version: "2.0.65",
      date: "2026-11-24",
      title: "Fix imposición doble cara A3 (caras 2/7 y 4/5)",
      items: [
        "Corregido el orden de imposición en doble cara del PDF A3 de Órbita (js/ui-print-newspaper.js): las caras traseras ahora salen como Pág. 7 | Pág. 2 y Pág. 5 | Pág. 4 para evitar que queden invertidas al imprimir en el centro."
      ]
    },
    {
      version: "2.0.64",
      date: "2026-11-24",
      title: "Fix móvil en Órbita Digital (sin recorte lateral), tilde de portada A3 y tabla de compras para Técnico",
      items: [
        "Corregido el recorte lateral en móvil dentro de Órbita Digital (js/ui-orbita.js): añadido w-full min-w-0 al contenedor principal y al lector de artículos para que las imágenes y textos nunca queden partidos por la mitad en pantallas estrechas.",
        "Ajustado el margen superior de la cabecera «Órbita.» en la portada impresa A3 (js/ui-print-newspaper.js) para que la tilde de la «Ó» no toque ni invada la línea superior.",
        "Retirado el botón de PDF de la barra de exportación de órdenes del Técnico (js/ui-empresa-finance.js) y añadida la columna en blanco «Justificación Técnica» al copiar para Google Sheets y descargar CSV."
      ]
    },
    {
      version: "2.0.63",
      date: "2026-11-24",
      title: "Órbita: Optimización móvil del acceso digital y arrastrar para intercambiar anuncios en Estudio A3",
      items: [
        "Optimización móvil de Órbita Digital (js/ui-orbita.js): cabecera, selector ES/EN, botones de Coordinación en rejilla 2 columnas, barra de secciones con scroll snap, lector completo y Hemeroteca adaptados sin desbordamiento horizontal en pantallas de 360px.",
        "Intercambio de anuncios mediante arrastrar y soltar (js/ui-print-newspaper.js): en el Estudio de Edición Impresa A3, los faldones publicitarios ahora se pueden arrastrar de una página a otra para moverlos o intercambiarlos con un solo gesto."
      ]
    },
    {
      version: "2.0.62",
      date: "2026-11-23",
      title: "Fix Crítico: Restauración visible de todos los campos de Logos y Noticias en Órbita",
      items: [
        "Corregido fallo CSS en index.html (.mars-touch-input con opacity: 0) que ocultaba visualmente los selectores de archivo, enlaces de imagen y campos de texto/titular/subtítulo en los modales de Órbita (Quién es quién y Edición/Publicación de noticias).",
        "Añadida vista previa del logo actual y selector de archivo explícito en modalEditRealCompanyLogo (Quién es quién)."
      ]
    },
    {
      version: "2.0.61",
      date: "2026-11-23",
      title: "Órbita: Formato **negrita**, *cursiva* y - lista en noticias digitales y edición directa desde Portada y Hemeroteca",
      items: [
        "Soporte completo en el lector digital de Órbita (js/ui-orbita.js) para formato **negrita**, *cursiva* y listas con guion (- elemento) dentro del cuerpo de los artículos, manteniendo titulares y entradillas como texto limpio.",
        "Barra rápida de formato (**B** Negrita, *I* Cursiva, - Lista) en los modales de publicación y edición de noticias de Órbita y en el Estudio de Edición Impresa A3.",
        "Botón de edición directa (titular, entradilla y cuerpo) disponible para Coordinación también en Portada (noticia principal, sub-portadas y destacados de sección) y en Hemeroteca."
      ]
    },
    {
      version: "2.0.60",
      date: "2026-11-23",
      title: "Órbita: Quién es quién completo con logos, cabecera escolar y colofón simplificado",
      items: [
        "Restauradas las 19 empresas aeroespaciales reales con sus IDs originales en Quién es quién digital, recuperando todos los logos ya guardados y el botón Logo para Coordinación.",
        "Eliminado «· Piloto Inaugural» de la cabecera de Órbita y añadido MIRAVALLES-EL REDÍN en la barra superior de edición.",
        "Eliminada la frase descriptiva bajo la cabecera y el bloque «Coordinación y privacidad» del colofón «Sobre esta edición»."
      ]
    },
    {
      version: "2.0.59",
      date: "2026-11-23",
      title: "Apertura del Estudio de Edición Impresa A3 y Aislamiento de «Quién es quién» Digital/Impreso",
      items: [
        "Fix Estudio A3 (js/ui-orbita.js): Conectada la apertura de renderPrintEditionStudio(el) al inicio de viewNewsBoard() para que el botón «Estudio A3» abra directamente el estudio de 8 páginas de Órbita.",
        "Separación Digital/Impreso de Quién es quién: Renombrado getOrbitaWhoIsWhoRealPresets() en la edición digital para no colisionar con los presets del estudio A3."
      ],
      highlights: [
        { type: "ÓRBITA. A3", text: "Arreglo inmediato del botón «Estudio A3» y aislamiento de presets reales." }
      ]
    },
    {
      version: "2.0.58",
      date: "2026-11-23",
      title: "Fase B «Órbita.»: Periódico Digital Sin Emojis, Tipografía Newsreader, Hemeroteca Mensual, Top 10 y A3 en 2 Columnas",
      items: [
        "Nuevo Módulo «Órbita.» (js/ui-orbita.js) y Tipografía Newsreader Local: Cabecera editorial clásica modernizada con punto carmesí, cero emojis en toda la experiencia lectora, iconos SVG monocromos, etiquetas ACTUALIDAD REAL / SIMULACIÓN MARS-KET, colofón «Sobre esta edición» al pie y notas DOC_15 redactadas solo por Coordinación.",
        "11 Secciones, Borradores, Hemeroteca Mensual y «Las 10 más leídas»: Sección Entrevistas lista para irse completando, teletipo internacional funcional en las 4 secciones de actualidad, calendario mensual en Hemeroteca compatible con móviles de 360px y ranking Top 5/10 con relleno aleatorio inicial.",
        "Estudio de Impresión A3 en Doble Columna Automática (js/ui-print-newspaper.js): Cuerpos largos/principales en 2 columnas con guionado español, detector de desbordamiento vertical y horizontal, retirada de clases en anuncios DOC_12 y caché CSS versionada en impresión."
      ],
      highlights: [
        { type: "ÓRBITA.", text: "Rediseño editorial completo digital y A3 (11 secciones, Newsreader, 0 emojis, Hemeroteca y 2 columnas)." }
      ]
    },
    {
      version: "2.0.57",
      date: "2026-11-23",
      title: "Fase A «Órbita.»: Base Editorial de 11 Secciones, 18 Reportajes Verificados, Borradores en Servidor y Teletipo en Lote",
      items: [
        "Taxonomía Única de 11 Secciones e Iconos SVG (config.js): Registro maestro ORBITA_SECTIONS y ORBITA_ICONS para Portada, NASA, Lanzamientos, Tecnología, Industria, Quién es quién, Del espacio a tu casa, Industria aeroespacial en la historia, Juguetes y el espacio, Entrevistas y Hemeroteca.",
        "18 Reportajes Periodísticos Verificados (Edición N.º 0): Precarga en ES/EN para Juguetes y el espacio (6), NASA (3), Lanzamientos (3), Tecnología (3) e Industria (3), preservando Historia y Del espacio a tu casa y corrigiendo fechas ISO de noviembre de 2026.",
        "Seguridad de Borradores, VIP-0000 y «Las 10 más leídas» (api/index.php + api/db.php): Filtrado en servidor de artículos DRAFT, protección de config.orbita para no-coordinadores, ETag propio para VIP-0000, traducción en lote rápida para teletipos y nueva tabla news_views en SQLite."
      ],
      highlights: [
        { type: "ÓRBITA. FASE A", text: "11 secciones, 18 reportajes verificados, borradores en servidor y teletipo en lote." }
      ]
    },
    {
      version: "2.0.56",
      date: "2026-11-23",
      title: "Quién es quién A3 con Todas las Startups (32+) y Etiqueta «· Navarra» en Rojo",
      items: [
        "Todas las Startups Navarras Visibles sin Recortes en Página 7: Eliminado el límite que recortaba la lista a 10–14 empresas; ahora la Página 7 impresa muestra absolutamente todas las startups y empresas reales seleccionadas (incluidas las 32 del centro) ajustando automáticamente la rejilla a 2 o 3 columnas para que quepan en A3.",
        "Identificador «· Navarra» Homogéneo: En las fichas de Startups Navarras del A3, la procedencia se muestra como «· Navarra» con el mismo formato tipográfico rojo que los países de las empresas reales y sin clases escolares."
      ],
      highlights: [
        { type: "ORBITAL REPORT A3", text: "Página 7 adaptativa para mostrar las 32 startups + etiqueta · Navarra en rojo." }
      ]
    },
    {
      version: "2.0.55",
      date: "2026-11-23",
      title: "Anuncios y Fotos A3 en Alta Definición (1600 px) y Ancho Completo (192 × 160 mm)",
      items: [
        "Cero Pérdida de Calidad en Anuncios y Fotos A3: Subida en alta definición hasta 1600 px (conservando originales ligeros de ≤ 420 KB sin recomprimir), suavizado de alta calidad al redimensionar y enlaces de Google Drive servidos a 1600 px de resolución.",
        "Anuncios A3 hasta Ancho Completo (192 mm) y 160 mm de Alto: Ampliado el máximo desde 60 mm hasta 160 mm (en el modal y con botones ➕/➖ en pasos de 6 mm), añadido selector de encuadre (proporcional hasta llenar los 192 mm de ancho o Cover completo) y retirada de la etiqueta técnica «(mm)» en el PDF final."
      ],
      highlights: [
        { type: "ORBITAL REPORT A3", text: "Anuncios A3 en alta definición (1600 px) y escalables hasta 192×160 mm." }
      ]
    },
    {
      version: "2.0.54",
      date: "2026-11-23",
      title: "Edición Impresa A3 WYSIWYG, Gestión de Imágenes y Reportajes Periodísticos Rigurosos",
      items: [
        "Impresión A3 100% Fiel a la Vista Previa: Corregidos todos los tamaños tipográficos en puntos (pt), márgenes reales (9 mm) y escalado proporcional WYSIWYG para que la vista previa del Estudio coincida exactamente con el papel impreso.",
        "Imágenes Digitales ⇄ Impresas sin Errores: Corregida la prioridad al pegar URLs sobre portadas anteriores, añadido soporte directo de Google Drive y botón rápido «🖼️» en todas las noticias digitales; al elegir un artículo en la edición impresa su foto se traslada y se muestra automáticamente.",
        "Correlación por Secciones y Quién es quién A3: Filtros rápidos por sección (Actualidad, Un poco de Historia, Del Espacio a tu Casa) al maquetar el A3, Página 7 dividida entre Empresas Reales (con logos) y Startups Navarras (sin clases escolares), más botones en 1 clic para marcar toda una clase («☑️ Toda A», etc.).",
        "Reportajes Periodísticos Rigurosos (ES/EN): Reescritos en formato periodístico los 11 artículos base y añadidos 4 nuevos reportajes históricos y científicos verificados (Valentina Tereshkova, Katherine Johnson, Gore-Tex vs. tela Beta y Filtros de agua con iones de plata)."
      ],
      highlights: [
        { type: "ORBITAL REPORT A3", text: "Impresión A3 WYSIWYG, fotos Digital⇄A3, Quién es quién por clase en 1 clic y 15 reportajes periodísticos." }
      ]
    },
    {
      version: "2.0.53",
      date: "2026-11-23",
      title: "Quién es quién Integrado con Startups Navarras (Sin Clases) y Logos de Empresas Reales",
      items: [
        "Startups Navarras dentro de «Quién es quién»: Las startups del ecosistema navarro pasan a mostrarse en su propio apartado dentro de la sección Quién es quién, eliminando por completo las etiquetas y filtros de clases escolares.",
        "Gestor de Logos de Empresas Reales (Coordinación): Botón «🖼️ Logo» en cada firma real (PLD Space, Sener, GMV, SpaceX, NASA, ESA, etc.) para subir archivo o pegar URL de imagen (con compresión automática a 200 px y persistencia multi-dispositivo)."
      ],
      highlights: [
        { type: "ORBITAL REPORT", text: "Startups Navarras sin clases en Quién es quién + edición de logos reales." }
      ]
    },
    {
      version: "2.0.52",
      date: "2026-11-23",
      title: "Fase B: ORBITAL REPORT Multi-Sección, Historia, Del Espacio a tu Casa, Quién es quién y Startups Navarras",
      items: [
        "Periódico Digital Multi-Sección ORBITAL REPORT: Nueva barra de secciones editoriales (Portada escaparate, Actualidad, Un poco de Historia, Del Espacio a tu Casa, Quién es quién, Startups Navarras y Hemeroteca) con visor amplio en ES/EN.",
        "Secciones Precargadas y Editables (Conectadas al A3): 5 relatos históricos (Emilio Herrera, Juan de la Cierva, Sputnik 1, Apolo 11 y España en el Espacio) y 5 inventos cotidianos nacidos del espacio (cámara CMOS, espuma viscoelástica, mantas Mylar, lentes antiarañazos/UV y GPS/sin cables), seleccionables también en el Estudio Impreso A3.",
        "Quién es quién & Startups Navarras (VIP-0000 Zero-PII): Ampliado el directorio real a 19 firmas/agencias (PLD Space, Sener, GMV, Sateliot, Airbus España, Deimos, ESA, NASA, SpaceX...) con logotipo de marca y web oficial, y nueva sección «Startups Navarras» para los equipos de 4º A–F accesible también desde VIP-0000 sin datos privados."
      ],
      highlights: [
        { type: "ORBITAL REPORT", text: "Diario digital multi-sección con Historia, Del Espacio a tu Casa, Quién es quién y Startups Navarras." }
      ]
    },
    {
      version: "2.0.51",
      date: "2026-11-23",
      title: "Exportación a Google Sheets / CSV sin Fórmulas (Trabajo en Economía)",
      items: [
        "Exportación Curricular Limpia: Al copiar la lista de la compra para Google Sheets o descargar el CSV, la columna de subtotal y el total se entregan en blanco y sin fórmulas preconstruidas para que el alumnado las elabore en la asignatura de Economía."
      ],
      highlights: [
        { type: "PEDAGOGÍA", text: "Datos brutos sin fórmulas en Google Sheets/CSV para práctica en Economía." }
      ]
    },
    {
      version: "2.0.50",
      date: "2026-11-23",
      title: "Fase A: Lista de la Compra Exportable (PDF/Google Sheets/CSV) y Foto PDF de Entregables por Clase",
      items: [
        "Lista de la Compra Exportable (I+D, Finanzas y Taller): Nuevos botones táctiles en Carrito, Órdenes y Taller para descargar presupuesto A4 en PDF, copiar la tabla con fórmulas (=D*E y =SUMA) para pegar directo en Google Sheets (con enlace sheets.new) o descargar en CSV.",
        "PDF «Foto de Clase» y Descarga en Lote por Entregable: Nuevo panel en Archivo Documental Central y Rúbricas por materia que genera una hoja A4 de auditoría por clase (A–F/TEST) con estado, fecha, cumplimiento de plazo y enlaces Drive/PDF, además de descarga directa en PDF (/export?format=pdf) de los Google Docs entregados de toda la clase."
      ],
      highlights: [
        { type: "PRODUCTIVIDAD", text: "Exportación de lista de compra (PDF/Sheets/CSV) y Foto PDF docente por clase." }
      ]
    },
    {
      version: "2.0.49",
      date: "2026-11-23",
      title: "Plan de Choque de Conectividad y Rendimiento en Aula Masiva",
      items: [
        "Optimización del Servidor (SQLite + PHP): Eliminada la lectura completa de la base de datos en cada petición HTTP y ampliado busy_timeout a 10 s; al guardar un alumno solo se actualiza su propia empresa en company_state.",
        "Reducción >90% del Tráfico de Alumnos: GET /api/state ya no envía el estudio impreso A3 ni el array duplicado officialNews al alumnado, y POST /api/state envía únicamente los datos de la empresa del alumno (~50 KB en lugar de varios MB).",
        "Fin del Efecto Dominó entre Startups: Nuevo marcador sharedUpdatedAt para que las acciones internas de una startup no obliguen a las otras 29 empresas a redescargar el estado global.",
        "Tope 8 MB y Red Resiliente: Ampliado el límite POST a 8 MB para Coordinación, latidos escalonados (18-24 s con desfase aleatorio), umbral de 3 fallos antes del aviso offline y reintento automático en el login."
      ],
      highlights: [
        { type: "RED & RENDIMIENTO", text: "Optimización masiva de red, servidor SQLite y login para aulas concurrentes." }
      ]
    },
    {
      version: "2.0.48",
      date: "2026-11-23",
      title: "Fix Almacenamiento Local (Cuota 5 MB) y Compresión de Imágenes Optimizada",
      items: [
        "Caché Local Inteligente (state.js): Al superar 3,2 MB o producirse un QuotaExceededError en localStorage, se guarda automáticamente una copia ligera sin cadenas Base64 pesadas de imágenes, manteniendo las fotos intactas en memoria y en el servidor CDMON.",
        "Compresión de Imágenes Optimizada: Redimensionado máximo ajustado a 720 px (calidad 0.75 WebP/JPEG) para reducir 3–4× el peso de catálogo, prensa y anuncios."
      ],
      highlights: [
        { type: "RENDIMIENTO", text: "Solucionado el aviso de almacenamiento local lleno." }
      ]
    },
    {
      version: "2.0.47",
      date: "2026-11-23",
      title: "Editor Modal de Secciones en Edición Impresa A3",
      items: [
        "Modal «✏️ Sección» por Página: Permite cambiar la sección y cabecera de cada página de la edición impresa (con catálogo sugerido: Actualidad, Un poco de historia, Entrevistas, Reportaje Especial, Ciencia y Propulsión, Economía y Startups, Taller y Prototipos, Opinión y Debate, Curiosidades Espaciales) o escribir un título personalizado."
      ],
      highlights: [
        { type: "ESTUDIO A3", text: "Editor modal de secciones (Historia, Entrevistas, Actualidad...)." }
      ]
    },
    {
      version: "2.0.46",
      date: "2026-11-23",
      title: "Guardado Manual, Biblioteca Reutilizable de Anuncios y Cierre Definitivo de Edición A3",
      items: [
        "Botón «💾 Guardar Cambios» y Biblioteca de Anuncios (printAdLibrary): Guarda la edición en la nube y almacena automáticamente los anuncios configurados (imagen, texto y tamaño) para reutilizarlos en 1 clic en próximas ediciones.",
        "Botón «🔒 Guardar Edición Definitiva»: Permite cerrar la edición mensual una vez revisada y probada, manteniendo el acceso de impresión PDF A3 y opción de reabrir si hace falta ajustar algo."
      ],
      highlights: [
        { type: "ESTUDIO A3", text: "Guardado explícito, biblioteca de anuncios y edición definitiva." }
      ]
    },
    {
      version: "2.0.45",
      date: "2026-11-22",
      title: "Fix Completo VIP-0000, Configurador de Anuncios Reparado y Ajuste de Tamaños de Imagen A3",
      items: [
        "Acceso VIP-0000 (PIN 0000) Reparado: Blindados generateHeroBanner(), updateBadges(), showGuide(), showOnboarding() y checkFastVersion() para sesiones isVip, limpiando código duplicado en api/index.php.",
        "Configurar Anuncio Operativo y con Tamaño Configurable: Botón «📢 Anuncio» siempre accesible en cabecera, soporte tanto para startups DOC_12 como para anuncios libres, selector de altura (14–42 mm), diseño (Logo + Texto o Banner completo) y botones rápidos ➖ / ➕.",
        "Tamaño de Imágenes en Noticias A3: Cada noticia permite regular la altura de su fotografía (15–85 mm u ocultar) y encuadre (Cover / Contain) desde el editor o con los botones rápidos 🖼️- / 🖼️+."
      ],
      highlights: [
        { type: "VIP & MAQUETACIÓN", text: "VIP-0000 operativo, anuncios reparados y control de tamaños A3." }
      ]
    },
    {
      version: "2.0.44",
      date: "2026-11-22",
      title: "Fix Real VIP-0000, Portada con Sumario A3, Botones +/- Noticias y Medidor A3",
      items: [
        "Fix Definitivo VIP-0000: Aplicado el bypass de verificación de entidad empresarial en verifySessionIntegrity() y render() para que VIP-0000 / 0000 abra el periódico digital sin ser revocado.",
        "Portada Impresa A3 (1 Noticia + Sumario): La Página 1 muestra únicamente la noticia principal de portada acompañada del bloque «EN ESTE NÚMERO // SUMARIO DE PÁGINAS» (Pág. 2 a Pág. 8).",
        "Botones + Añadir Noticia y ✕ Quitar + Medidor A3 Real: Añadidos controles para añadir/quitar noticias en cada página interior, selector de letra desde 7.5 pt y medición real de altura A3 (297 mm) en pantalla."
      ],
      highlights: [
        { type: "VIP & A3", text: "VIP-0000 desbloqueado, portada con sumario y medidor de altura A3." }
      ]
    },
    {
      version: "2.0.43",
      date: "2026-11-22",
      title: "Formato Tipográfico en Edición Impresa A3 (**negrita**, *cursiva*, - lista)",
      items: [
        "Edición Impresa A3: El cuerpo de las noticias admite ahora **doble asterisco** para negrita, *un asterisco* para cursiva y líneas iniciadas con «- » para listas con viñetas (tanto en vista previa como en el PDF A3)."
      ],
      highlights: [
        { type: "MAQUETACIÓN A3", text: "Soporte de **negrita**, *cursiva* y - listas en edición escrita." }
      ]
    },
    {
      version: "2.0.42",
      date: "2026-11-22",
      title: "Fix VIP-0000, Persistencia de Portada, Selector Quién es quién y Modal Elegir Noticia A3",
      items: [
        "Acceso VIP-0000 Operativo: Corregida la validación de sesión en render() y verifySessionIntegrity() para que VIP-0000 / 0000 entre directo al periódico digital sin ser desconectado.",
        "Persistencia de Portada y Debajo de Portada: Añadido placementUpdatedAt en la fusión LWW y deduplicación en servidor/cliente para que la portada y las noticias de debajo se mantengan al salir y para todo el alumnado.",
        "Selector «Quién es quién» (Pág. 7): Corregido el listado de empresas del colegio (leyendo claves del diccionario) con filtro por clase A-F/TEST y checkboxes táctiles.",
        "Modal «📰 Elegir Noticia» en Edición Escrita A3: Permite elegir directamente entre noticias reales del teletipo o creadas por Coordinación y aplicarlas al hueco de la página."
      ],
      highlights: [
        { type: "FIX INTEGRAL", text: "VIP-0000 funcional, portada persistente, Quién es quién y selector A3." }
      ]
    },
    {
      version: "2.0.41",
      date: "2026-11-22",
      title: "Imágenes en Hemeroteca, Retirada de Anuncios y Guía de Tamaño A3",
      items: [
        "Imágenes en Hemeroteca: Los artículos archivados en Hemeroteca ahora muestran su miniatura de portada cuando disponen de fotografía.",
        "Retirada de Anuncios y Tamaño Recomendado: Añadido botón «✕ / Quitar Anuncio» en los faldones publicitarios del Estudio Impreso A3 e indicación visible de las dimensiones exactas de imagen (18 × 18 mm · 1:1 recomendado 400 × 400 px)."
      ],
      highlights: [
        { type: "MEJORAS IMPRESIÓN", text: "Miniaturas en Hemeroteca, quitar anuncios y guía de tamaño." }
      ]
    },
    {
      version: "2.0.40",
      date: "2026-11-22",
      title: "Fix Antiduplicados en Hemeroteca y Rotación Unificada de Noticias",
      items: [
        "Protección Antiduplicados al Publicar: Bloqueo anti doble-clic y deduplicación por ID, URL de origen y título reciente al publicar noticias desde Redacción, Lector Amplio o Teletipo.",
        "Rotación Unificada: Todas las vías de publicación a Portada rotan limpiamente la noticia saliente hacia «Debajo de la portada» (máx. 3) antes de pasar a Hemeroteca."
      ],
      highlights: [
        { type: "FIX PERIÓDICO", text: "Eliminada la duplicación en Hemeroteca al publicar noticias." }
      ]
    },
    {
      version: "2.0.39",
      date: "2026-11-22",
      title: "ORBITAL REPORT Fase 2: Portada 3 Niveles, Págs. 7 y 8 Opcionales A3 y Acceso VIP-0000",
      items: [
        "Periódico Web en 3 Niveles (Sin Enlaces Drive): Nuevo bloque «Debajo de la portada» (2-3 noticias) con rotación automática al pulsar ⭐ Portada, diferenciación entre Bajar a Hemeroteca (📥) y Eliminar (✕) en Portada, Debajo y Hemeroteca, y eliminación de todo enlace a Google Drive.",
        "Estudio A3 — Páginas 7 y 8 Opcionales: Pág. 7 («Quién es quién» con modal para mezclar startups A-F con Nombre · España + prototipo y empresas reales) y Pág. 8 («Más allá del cohete» con recorte automático para faldón DOC_12, QR SVG vectorial + claves VIP-0000 / 0000 y sincronización traducida al español con Launch Library 2).",
        "Acceso Invitado VIP-0000 (PIN 0000): Perfil de lectura aislado desde servidor (api/index.php) y cliente (sin localStorage ni otras pestañas) para familias, profesorado y alumnado directo a ORBITAL REPORT."
      ],
      highlights: [
        { type: "PERIÓDICO & VIP", text: "Portada rotatoria 3 niveles, directorios A3 opcionales y acceso VIP-0000." }
      ]
    },
    {
      version: "2.0.38",
      date: "2026-11-22",
      title: "ORBITAL REPORT — Estudio de Edición Impresa A3 (Estilo Washington Post)",
      items: [
        "Estudio de Edición Impresa A3 (Solo Coordinación): Nuevo maquetador en español de 8 páginas (Portada a Contraportada) impuestas en 4 caras A3 apaisadas con imposición de cuadernillo ([8|1], [2|7], [6|3], [4|5]) listas para imprimir a doble cara y doblar por la mitad.",
        "Combinación Editorial Real + Aula: Permite seleccionar noticias reales de Spaceflight News API v4 (atribuyendo siempre la fuente original), crónicas de Coordinación y Notas de Prensa DOC_15 aprobadas.",
        "Vista Previa y Edición In-Situ: Conmutador entre Orden de Lectura (Págs. 1–8) y Pliegos Imposicionados A3 (4 Caras), con ajuste directo de titulares, entradillas y cuerpo si un texto no encaja en la página.",
        "Espacios Publicitarios y Vínculo con Campañas DOC_12: Huecos de anuncio en la edición impresa con selector de startup e imagen/texto opcional; Marketing (MK-TRA, MK-HYB, MK-SUP) puede solicitar «Publicidad en Periódico Impreso» sin coste extra (0 €v), descontando 1 acción del pack cuando Coordinación aprueba."
      ],
      highlights: [
        { type: "EDICIÓN IMPRESA", text: "Periódico mensual A3 en papel (8 págs.) y publicidad ligada a DOC_12." }
      ]
    },
    {
      version: "2.0.37",
      date: "2026-11-21",
      title: "Imágenes en Catálogo, Paso 1 Drive, Rúbrica LEN, Alertas de Plazo y Contratos 5 Días",
      items: [
        "Paso 1 Obligatorio de Compartición Drive: Caja destacada y casilla clicable de «Fomento centros de enseñanza (Lector)» como primer paso en Entregables y Notas de Prensa (DOC_15).",
        "Imágenes en Catálogo B2C: Coordinación puede subir o enlazar fotografías para cada componente en Gestión Catálogo y los alumnos las visualizan en la tienda SUPER-MARSKET.",
        "Rúbrica Lengua Castellana (LEN): 50% Pitch de Ventas (Exposición Oral), 40% Dossier de Inversores y 4 casillas independientes para Notas de Prensa DOC_15 (2.5% cada fase).",
        "Control de Plazos y Alertas: Corregido el badge ACTIVO / EN PLAZO cuando el plazo ha vencido (ahora muestra PLAZO EXPIRADO o ENTREGADO) y añadido banner rojo de alerta al CEO y al departamento responsable cuando un documento vence sin entregarse.",
        "Contratos (5 Días Lectivos): Ampliadas a 5 días lectivos las ventanas de Fases II, III y IV (manteniendo Fase I desde el 21/11) y corregido el texto «Ventana cerrada» cuando falta entregar DOC_4 en Fase I."
      ],
      highlights: [
        { type: "MEJORAS AULA", text: "Fotos de catálogo, 1er paso Drive, rúbrica LEN y alertas de plazo." }
      ]
    },
    {
      version: "2.0.36",
      date: "2026-11-21",
      title: "ORBITAL REPORT — Diseño Editorial The Washington Post, Extractor Completo y Proxy de Imágenes",
      items: [
        "Estética The Washington Post: Periódico digital sobre papel editorial claro (#FAF8F5) y tinta negra (#111111) con cabecera clásica ORBITAL REPORT — Edición MARS-KET, tipografía serif, letra capitular y columnas con filete divisor.",
        "Visor de Artículo a Pantalla Amplia In-App: Al pulsar cualquier noticia del teletipo en vivo o de la hemeroteca, se abre dentro de la propia app con todos los párrafos completos extraídos del medio original y traducidos al español.",
        "Traducción y Proxy de Imágenes en Servidor CDMON (api/index.php): Nuevo motor PHP (/api/news/wire, /api/news/article y /api/news/image) con caché SQLite para evitar bloqueos CORS/hotlink y garantizar que el 100% de las fotos y artículos completos funcionen."
      ],
      highlights: [
        { type: "PRENSA EDITORIAL", text: "Estética Washington Post + Artículo Completo In-App + Proxy de Imágenes." }
      ]
    },
    {
      version: "2.0.35",
      date: "2026-11-21",
      title: "THE ORBITAL REPORT — Traducción Directa Automática y Traslado en 1 Clic",
      items: [
        "Traducción Directa Automática (ES ⇄ EN): Los titulares del teletipo internacional (Spaceflight News API v4) se traducen automáticamente al español cuando el periódico está en modo ES, y vuelven al inglés original en modo EN sin que el docente tenga que traducir nada.",
        "Traslado al Periódico en 1 Clic: Botón [⚡ Trasladar al Periódico] en cada noticia real del teletipo o buscador para Coordinación, que traduce automáticamente el titular y resumen, asigna categoría e impacto MARS-KET y la publica al instante en portada.",
        "Estética de Periódico Digital: Nueva cabecera editorial centrada THE ORBITAL REPORT con doble filete, tipografía de prensa (serif) en titulares y entradillas, y divisor de columnas."
      ],
      highlights: [
        { type: "TRADUCCIÓN AUTOMÁTICA", text: "Traducción neuronal automática + traslado en 1 clic al tablón." }
      ]
    },
    {
      version: "2.0.34",
      date: "2026-11-21",
      title: "ORBITAL REPORT — Periódico Aeroespacial Bilingüe (ES/EN)",
      items: [
        "Periódico Digital ORBITAL REPORT (65% / 35%): Nueva portada editorial con imagen 16:9, antetítulo, titular, entradilla, caja destacada de «Bitácora de Misión / Debate para el Consejo», hemeroteca con lector modal y conmutador instantáneo Español / Inglés.",
        "Spaceflight News API v4 (En Vivo e Importador Docente): Columna lateral International Wire con los últimos titulares reales de cohetes (con caché de sesión y respaldo offline) + importador exclusivo de Coordinación para adaptar noticias reales y añadir impacto en MARS-KET.",
        "Artículo Inicial Precargado: Crónica bilingüe de Elon Musk sobre las patentes de SpaceX conectada con la exhibición final de prototipos sin combustible y el Mercado Secundario B2B.",
        "Moderación de Notas de Prensa (DOC_15): Las notas enviadas por los CEOs pasan a revisión de Lengua (LEN) y Coordinación (COORD_*), publicándose intercaladas en el periódico tras su aprobación."
      ],
      highlights: [
        { type: "PRENSA BILINGÜE", text: "ORBITAL REPORT ES/EN + Spaceflight News API v4 + Moderación DOC_15." }
      ]
    },
    {
      version: "2.0.33",
      date: "2026-11-20",
      title: "Copia Congelada en PDF de Entregas Docentes",
      items: [
        "Botón [⬇️ PDF] en Todas las Vistas Docentes: El profesorado puede descargar en 1 clic una copia fija en PDF (/export?format=pdf, no editable por los alumnos) junto a cada enlace de Google Docs/Sheets/Slides en Rúbricas y Entregas (incluidas Notas de Prensa DOC_15 y Evidencias de Contratos), Archivo Documental Central (ARCHIVE), Recepción FyQ/MKT y Aduana/Trámites de Coordinación (AESA DOC_14, Marca DOC_11, Estatutos DOC_1, B2B DOC_9, HR DOC_2 e I+D DOC_13)."
      ],
      highlights: [
        { type: "ANTI-EDICIÓN DOCENTE", text: "Descarga directa en PDF congelado de cualquier entrega Drive." }
      ]
    },
    {
      version: "2.0.32",
      date: "2026-11-20",
      title: "Ajuste Aula Fomento · Permisos de Compartición Google Drive",
      items: [
        "Acceso General Google Drive en Aula: Actualizados todos los avisos, guías de 3 pasos y casillas de verificación en entregables, balances, bitácoras IA, prensa, vídeos y solicitudes I+D para indicar «Fomento centros de enseñanza (Lector)» en lugar de «Cualquier persona con el enlace»."
      ],
      highlights: [
        { type: "GOOGLE WORKSPACE", text: "Instrucciones adaptadas a «Fomento centros de enseñanza (Lector)»." }
      ]
    },
    {
      version: "2.0.31",
      date: "2026-11-20",
      title: "Ronda 4 · Privacidad HR, Plantillas IA Diferenciadas, XSS y Ergonomía 44px",
      items: [
        "Separación de Plantillas IA: Los entregables oficiales de Diario / Bitácora (4A Diciembre y 4B Abril) incorporan la nueva plantilla oficial (1J-VQ4Xj...) con migración automática para startups activas, mientras el botón rápido de IA mantiene y clarifica la Plantilla de Prompt / Uso de IA.",
        "Confidencialidad HR DOC_2 en Servidor (api/index.php): sanitizeStateForClient() oculta inactivityReports a sesiones no docentes y diferencia el ETag de lectura (coord/teacher/pub), blindando además el fallback JSON.",
        "Seguridad XSS y URLs: Todos los enlaces a Drive en modales, tablas, notificaciones y crónicas validan esquema seguro vía sanitizeDriveUrl(), los visores de portadas IA usan atributos data-* y se valida el esquema en imgSource.",
        "Ergonomía Táctil 44px, Móvil 360px y PWA: Botones/enlaces Drive, evaluación docente y barra de formato alcanzan min-h-[44px] en móvil; manifest.json y sw.js actualizados a v2.0.31; y limpieza de mutaciones redundantes de co.balance."
      ],
      highlights: [
        { type: "PLANTILLAS IA", text: "Bitácora de IA (4A/4B) diferenciada de la plantilla de Prompts." },
        { type: "PRIVACIDAD & UX", text: "HR DOC_2 aislado en servidor, XSS blindado y botones 44px." }
      ]
    },
    {
      version: "2.0.30",
      date: "2026-11-19",
      title: "Saneamiento Docente 3B · Patrocinios, Contratos, Aduana B2B, Fases, Catálogo y Fase V",
      items: [
        "Patrocinios y Marca/Estatutos Sin Resurrecciones: confirmAssignSponsor registra en deletedLedgerTxIds los asientos antiguos al editar patrocinio y sella sponsorUpdatedAt; resolveBrandApproval/finalizeDenyBrand esperan a pushToCloud evitando carreras 409; y finalizeRenameStartup/resolveNameChangeRequest sellan nameUpdatedAt.",
        "Contratos Comerciales y Aduana B2B: settleCommercialContract persiste ledgerTxId en localStorage y notifica a CEO y Finanzas; modalInspectContractEvidences usa state.calculateBomCost(co); y resolveB2BContract parsea claves con lastIndexOf('-') para soportar IDs de orden con guiones.",
        "Fases y Catálogo Oficial: isPhaseUnlocked respeta el bloqueo docente de fase (batchSetPhaseState) y updateDeadline sella deliverableSchedule[key].updatedAt; migrate() y los PDF/CSV oficiales filtran deletedCatalogIds.",
        "Radar Docente, Llavero y Concurso Final Fase V: Contadores exactos para FYQ y asignaturas, estados vacíos informativos para FYQ/LYE, filtro de clase en Auxiliares, y en Fase V mergeFinalContest impide resucitar lanzamientos eliminados y preserva selecciones del Paso 3."
      ],
      highlights: [
        { type: "FINANZAS & B2B", text: "Patrocinios sin duplicados, contratos notificados y Aduana B2B segura." },
        { type: "FASE V & FASES", text: "Bloqueo real de fases y Concurso Final sin resurrecciones de vuelos." }
      ]
    },
    {
      version: "2.0.29",
      date: "2026-11-19",
      title: "Saneamiento Docente 3A · Blindaje LWW Servidor, Backups, Permisos y Rúbricas",
      items: [
        "Rescate LWW Completo en Servidor CDMON (api/index.php): Protección automática de devoluciones docentes (deliverables), Notas de Prensa DOC_15 y portadas Nano Banana 3, Modificación Estatutaria DOC_1, Marca DOC_11, Buzón HR DOC_2, resetAt en TEST-0000/1111, tombstones contables/notificaciones y contadores loginStats.",
        "Seguridad de Roles y Buzón HR (checkCoordinatorAccess): Corregida la guarda de Coordinación (eliminando !cu.admin), blindadas las pestañas exclusivas TIC y habilitado el acceso al Buzón HR Confidencial (DOC_2) para todo el Claustro Docente en Modo Aula.",
        "Backups Reales (restoreStateFromJSON) y Salto de Versión en Credenciales: La restauración envía action='restore_backup', incrementa resetEpoch y purga filas huérfanas de company_state; updatePin/updateTeacherPin descargan versiones intermedias si el servidor avanzó.",
        "Rúbricas, Clock Skew y Acta 100%: Timestamps estrictamente monótonos al calificar y devolver entregables/prensa; rúbricas en blanco guardan null en vez de 0.00; alineación de LYE.c4 (Business Model Canvas en Fase IV), textos del asistente, borradores en Archivo Documental y escapeCSVCell en Acta."
      ],
      highlights: [
        { type: "SERVIDOR & BACKUPS", text: "Rescate LWW completo en CDMON y rollback de backups sin conflictos 409." },
        { type: "PERMISOS & RÚBRICAS", text: "Blindaje de Coordinación, HR en Modo Aula y Acta 100% protegida." }
      ]
    },
    {
      version: "2.0.28",
      date: "2026-11-19",
      title: "Saneamiento Alumnado 2B · Venta Parcial B2B, BOM Unificado y Guardas de Rol",
      items: [
        "Venta Parcial B2B y Separación de Lotes en Taller (Punto #15): El Técnico puede separar unidades de un lote (p. ej. comprar 4 aletas, usar 3 en el BOM y vender 1) tanto con [✂️ Separar] como eligiendo cuántas unidades vender directamente en [VENDER B2B], conservando intacto el resto en el BOM y calculando el precio unitario exacto en Aduana.",
        "Coste BOM Canónico y Consolidación de Modales: Unificado state.calculateBomCost(co) en Dashboard, Taller y Contratos para excluir artículos en venta, pendientes, rechazados o retirados; modalPublishB2B redirige a modalSellB2B con DOC_7.",
        "Sincronización LWW en Tiempo Real: Sellado de timestamps (timestamp, updatedAt, approvedAt, rejectedAt) y pushToCloud(false) en vuelos, solicitudes I+D especiales (con rescate en /action del servidor CDMON), órdenes, paquetes MKT y mercado B2B.",
        "Guardas Estrictos de Rol, Saldo ≤ 0 €v y Zero-Text: Verificación de rol efectivo (TECNICO/MARKETING) en todas las acciones, ocultación/bloqueo de botones de gasto cuando el saldo es ≤ 0 €v (Números Rojos), campo de coste real en tienda bloqueado (readonly) en recepciones B2B y reporte HR confidencial ajustado al rol efectivo."
      ],
      highlights: [
        { type: "TALLER & B2B", text: "Venta parcial de lotes xN sin romper el BOM del prototipo." },
        { type: "SEGURIDAD & LWW", text: "Guardas de rol, bloqueo Números Rojos y rescate I+D en servidor." }
      ]
    },
    {
      version: "2.0.27",
      date: "2026-11-19",
      title: "Saneamiento Alumnado 2A · Asamblea, Marca, Prensa DOC_15 y Bloqueo B2B Cross-Company",
      items: [
        "Quórum Real en Mociones de Asamblea: Corregido el cálculo de quórum y lista de votantes pendientes para no depender de co.roles sanitizado en el cliente, evitando cierres prematuros al primer voto y mostrando correctamente el estado activo del Rol Socio Auxiliar.",
        "Identidad de Marca Sin Sobrescrituras (COORDINATOR_DECIDE_BRAND): Coordinación envía el eslogan oficial, el logo o el motivo tipificado y enlace Drive de rechazo directamente en la acción atómica del servidor CDMON.",
        "Notas de Prensa (DOC_15) y Contrato Fase I: Las notas devueltas para subsanación (RETURNED) ya se ocultan del Tablón Público hasta su reenvío sin duplicarse, y el Contrato de Fase I exige que el Presupuesto Inicial (DOC_4) esté visado por el CEO y elevado al docente.",
        "Propagación B2B Cross-Company y Paquetes MKT: Al aprobar Finanzas una compra B2B, el servidor propaga la notificación al vendedor y cancela solicitudes competidoras de otras empresas; además se deduplican paquetes de Marketing por id y se unifica el estado APROBADA en Licencia AESA."
      ],
      highlights: [
        { type: "ASAMBLEA & MARCA", text: "Quórum completo de 5/6 socios y aprobación/rechazo de marca íntegros." },
        { type: "B2B & PRENSA", text: "Bloqueo B2B entre empresas y notas RETURNED ocultas del tablón." }
      ]
    },
    {
      version: "2.0.26",
      date: "2026-11-19",
      title: "Saneamiento CDMON 1B · Sondeo Global, Tombstones Multi-PC, LWW Blindado y Estabilidad de Red",
      items: [
        "Sondeo Rápido Alineado (checkFastVersion + ETags): El sondeo de 12 segundos ya recibe la versión global real del servidor (globalVersion), permitiendo que Crónicas, cambios de Catálogo o resoluciones externas lleguen al alumnado en tiempo real sin pulsar F5.",
        "Anti-Resurrección Multi-Dispositivo (Tombstones Sincronizados): Catálogo oficial, solicitudes especiales I+D (pendingCustom), asientos contables rectificados en contratos (deletedLedgerTxIds) y artefactos de empresas TEST reseteadas ya no reaparecen al sincronizar otro ordenador.",
        "Fusión LWW Determinista (BOM, Carrito, Fase V y Calificaciones): Separada la resolución temporal de BOM y Carrito (bomUpdatedAt / cartUpdatedAt), protegidos los campos de identidad de marca frente a ruido de notificaciones, fusionado Concurso Final Fase V de forma granular y unificado loginStats en ambas ramas.",
        "Mutex en pushToCloud y Estabilidad Auth: Evitadas carreras de subida simultánea, añadido guardado seguro al salir (pagehide), distinción HTTP 404 en código de empresa, limpieza completa de RAM al cerrar sesión y retirada total de avisos legacy D1."
      ],
      highlights: [
        { type: "SINCRONIZACIÓN", text: "Sondeo global 12s reparado, mutex anti-409 y BOM/Carrito sin pises." },
        { type: "ANTI-RESURRECCIÓN", text: "Tombstones sincronizados en Catálogo, I+D Especial y Ledger." }
      ]
    },
    {
      version: "2.0.25",
      date: "2026-11-19",
      title: "Saneamiento CDMON 1A · Transacciones SQLite, Contratos API, F5 Alumnado y Seguridad HMAC",
      items: [
        "Acciones Atómicas CDMON Unificadas: Reparada la extracción del envoltorio payload en /api/company/:cid/action (aprobación de marca sin rechazos fantasma, subsanación docente sin claves vacías, visado CEO y votaciones), además de envolver todas las escrituras SQLite en transacciones BEGIN IMMEDIATE.",
        "Preservación de Notas y Entregables ({} vs []): Corregida la conversión de diccionarios vacíos a array en respuestas PHP y blindada la normalización a objeto en state.migrate() para no perder nunca la primera nota o entrega.",
        "Sesiones Firmadas HMAC-SHA256 y Permisos Estrictos: Tokens firmados en servidor CDMON, validación centralizada del código maestro (sin literales en JS público), ocultación de auxRoleRequest.pin a no-coordinadores y protección estricta en backups, moderación y reset global.",
        "Backup/Restore, Reset Completo y F5 en Alumnos: Añadida autenticación y control HTTP en Restaurar JSON y Backup, Reset de Fábrica completo sobre todos los campos modernos (18 entregables, notas, AESA y Fase V) y corrección del cierre de sesión con 'PROTECTED' al recargar con F5."
      ],
      highlights: [
        { type: "CDMON SQLite", text: "Transacciones atómicas, acciones reparadas y preservación {} en notas." },
        { type: "SEGURIDAD & F5", text: "Tokens HMAC en servidor, backups/reset reparados y recarga F5 estable." }
      ]
    },
    {
      version: "2.0.24",
      date: "2026-11-19",
      title: "Fase 4 · Concurso Final (Fase V): Proyector Ancho, Auto-Guardado y Marcador Responsive",
      items: [
        "Modo Proyector de Gala Ancho (max-w-5xl): La vista de proyección en directo de Fase V (Finalistas, Marcador por E y Podio + 6 Galardones) aprovecha ahora todo el ancho en pantallas y proyectores del salón de actos.",
        "Auto-Guardado de Vuelos y Premios en Directo: Al pulsar [⚡ Sugerir Podio por E], el sistema guarda automáticamente todos los lanzamientos válidos rellenados en el Paso 2; y al pulsar [🟢 Publicar Podio y Premios], persiste y valida las selecciones actuales antes de publicar.",
        "Marcador Responsive con DOM Único: El Paso 2 de lanzamientos de Fase V se adapta de forma nativa a móvil (tarjetas apiladas sin scroll horizontal incómodo) y ordenador (tabla fija) compartiendo un único árbol DOM sin IDs duplicados."
      ],
      highlights: [
        { type: "FASE V · GALA", text: "Proyector max-w-5xl y auto-guardado al sugerir podio o publicar." },
        { type: "MÓVIL 100%", text: "Tabla de vuelos de gala con tarjetas nativas en pantallas pequeñas." }
      ]
    },
    {
      version: "2.0.23",
      date: "2026-11-19",
      title: "Fase 3 · Estudio Docente de Costes Reales (€) e Inspector In-Situ de Contratos",
      items: [
        "Estudio Docente de Precios Reales (€) y CSV Resumen (B3): Nuevo botón [🏪 Estudio Precios € / CSV] en Control Financiero con Resumen por Comercio Oficial y Comparativa Componente × Comercio (€/ud), excluyendo automáticamente Mercado B2B (0 €) y startups TEST en vista global.",
        "Alerta de Gasto Familiar (> 25 €): La columna Físico(€) destaca con badge ⚠️ >25€ a las startups que superan el umbral docente de control económico real.",
        "Inspector In-Situ de Contratos Comerciales (B4): Al pulsar cualquier startup en Contratos se abre un panel rápido con saldo libre, Coste BOM, Mejor E, vuelos y enlaces Drive de esa fase sin abandonar la pestaña ni perder los filtros.",
        "Contratos por Fase Activa y Legibilidad: Filtro de fase preseleccionado en la fase en curso, conmutador [⚡ Solo con contrato activo] con contador de filas ocultas y salto de línea limpio en Requisitos Clave."
      ],
      highlights: [
        { type: "COSTES REALES €", text: "Estudio por tienda, comparativa €/ud, CSV Excel y alerta >25€." },
        { type: "CONTRATOS B2B", text: "Inspector de evidencias in-situ, filtro activo y texto completo." }
      ]
    },
    {
      version: "2.0.22",
      date: "2026-11-19",
      title: "Fase 2 · Llavero Maestro Individual (👁️), Telemetría Real, Catálogo I+D y Reset Único",
      items: [
        "Revelado Individual de PIN por Startup en Llavero Maestro: Nuevo botón 👁️/🙈 por fila para mostrar los PINs de una sola empresa sin exponer el resto de la clase en el proyector (conservado ante recargas de cada 12s).",
        "Telemetría Sincronizada y AUX sin Falsos Alertas: El filtro por clase del Radar sincroniza también la pestaña Telemetría, y la columna AUX muestra '--' neutro en empresas sin Auxiliar aprobado en lugar de 0 rojo parpadeante.",
        "Catálogo I+D y Limpieza de Solicitudes Huérfanas: Las solicitudes de material especial (pendingCustom) aparecen ahora en cabecera sobre el Catálogo con contador y se purgan por completo al eliminar startups o resetear empresas TEST.",
        "Backups y Reset General Unificado: Corregido el cierre HTML en Rollback, unificadas las tarjetas redundantes en un único Reset General de Fábrica (2400.00 €v · 18 entregables) y alineado el backend Cloudflare D1."
      ],
      highlights: [
        { type: "LLAVERO PROYECTOR", text: "Botón 👁️ por fila para mostrar solo el PIN de la startup atendida." },
        { type: "GESTIÓN TIC", text: "Solicitudes I+D visibles arriba del Catálogo y Reset único 2400 €v." }
      ]
    },
    {
      version: "2.0.21",
      date: "2026-11-18",
      title: "Fase 1 · Blindaje Multi-PC Marketing (DOC_12), Paridad SQL y Claridad de Fase",
      items: [
        "Subsanación de Acciones Marketing DOC_12 Multi-PC: Incorporado reloj lógico causal (resubmittedAt vs reviewedAt) en cliente y backends (CDMON PHP y Cloudflare D1) para impedir que un caché con rechazo antiguo pise una creatividad corregida y reenviada desde otro ordenador.",
        "Paridad SQL company_state y Reset de TEST: Actualización conjunta de version y updated_at en /api/admin/credentials y unificación de las tres ramas de reset de sandbox TEST en mergeData() para evitar resurrecciones de contratos antiguos.",
        "Chip de Cuenta Atrás en Todos los Roles: El banner superior de Técnico, Finanzas, Marketing, Operaciones y CEO muestra ahora si el rol lleva la «Fase al día» en verde o los días restantes para el cierre.",
        "Trackers de Pasos Limpios en Móvil: Retirada la numeración duplicada ('1. ', '2. '...) en los trackers de Órdenes, Hoja de Taller y Marketing para ganar espacio horizontal."
      ],
      highlights: [
        { type: "BYOD SYNC", text: "Subsanaciones DOC_12, contratos TEST y company_state protegidos entre PCs." },
        { type: "ALUMNADO UI", text: "Chip «✓ Fase al día» / cuenta atrás en todos los roles y trackers limpios." }
      ]
    },
    {
      version: "2.0.20",
      date: "2026-11-18",
      title: "Blindaje Integral Multi-Ordenador BYOD en Tiempo Real (Nube ⇄ Aula)",
      items: [
        "Fusión LWW Real para Marca (DOC_11) y Denominación Social (DOC_1): El estado vacío de fábrica ('APROBADO' con updatedAt: 0) en el ordenador del Coordinador ya no sobreescribe las propuestas 'PENDIENTE' enviadas por Marketing/CEO desde otros dispositivos.",
        "Reconciliación Inteligente de Listas (Órdenes, Votaciones y Campañas): Corregida la mezcla en state.js para conservar siempre el ítem más reciente por sello temporal, proteger las piezas ya recepcionadas en Taller (recepción parcial de Operaciones) y sumar automáticamente los votos de Asamblea emitidos a la vez desde distintos ordenadores.",
        "Sincronización de Balances DOC_17 y Notas de Prensa DOC_15: Incorporada la fusión fase a fase (mergePhaseDict) de phaseBalances y pressReleases para evitar que otro dispositivo pise envíos o devoluciones.",
        "Aduana B2B, Sondeo Global y Notificaciones sin Retrasos: Actualización de timestamp en compradora y vendedora al validar Aduana B2B, detección de cambios globales por versión en checkFastVersion(), cancelación de timers redundantes y generación de avisos antes de empujar a la nube."
      ],
      highlights: [
        { type: "BYOD AULA", text: "Marca, órdenes parciales, votos de asamblea y balances DOC_17 ya no se pisan entre PCs." },
        { type: "PUSH ATÓMICO", text: "Notificaciones y cambios de Aduana B2B llegan al instante al resto de compañeros." }
      ]
    },
    {
      version: "2.0.19",
      date: "2026-11-18",
      title: "Sincronización Multi-Dispositivo de Solicitudes de Rol Auxiliar (CEO ⇄ Coordinación)",
      items: [
        "Fin del Borrado Silencioso en Coordinación (mergeAuxRoleRequest en state.js): Corregido el fallo por el que la memoria local del ordenador del Coordinador ('INACTIVO') machacaba las solicitudes 'PENDIENTE' enviadas por los CEOs desde otros dispositivos.",
        "Acción Atómica REQUEST_AUX_ROLE en Tiempo Real: Al solicitar el alta del Rol Auxiliar (submitAuxRole), el CEO envía inmediatamente la petición atómica a CDMON / Cloudflare D1 con sello de tiempo (updatedAt) además de sincronizar el estado global.",
        "Alta y Denegación Completas en Coordinación: resolveAuxRoleRequest y PATCH /api/admin/credentials persisten el PIN, auxRoleDept, auxRoleRequest y envían al instante la notificación oficial al CEO en todos los navegadores."
      ],
      highlights: [
        { type: "ROL AUXILIAR", text: "Las solicitudes del CEO desde cualquier dispositivo llegan ya al instante a Coordinación." },
        { type: "SYNC LWW", text: "Resolución por updatedAt evitando que estados vacíos locales pisen altas pendientes." }
      ]
    },
    {
      version: "2.0.18",
      date: "2026-11-18",
      title: "Alineación Simétrica del Tracker AESA / Flujos y Blindaje del Footer Institucional",
      items: [
        "Tracker de Pasos Simétrico en toda la App (renderWorkflowTracker): Barra conectora anclada al centro exacto de los círculos sin pisar las etiquetas inferiores, columnas equitativas que mantienen los círculos siempre alineados y tipografía sans nítida que impide partir palabras como «Coordinación».",
        "Trámite Licencia AESA (DOC_14) Limpio: Unificación sin numeración duplicada («Preliminar I+D», «Visado CEO», «Solicitud DOC_14», «Coordinación») y suavizado tipográfico en el título.",
        "Footer Institucional sin Cortes de Año: Ensanchado del contenedor a flex-wrap centrado con whitespace-nowrap en «2026-2027» para impedir saltos partidos de «2026- / 2027» en cualquier pantalla."
      ],
      highlights: [
        { type: "TRACKER AESA", text: "Círculos alineados, barra limpia sin solapes y palabras enteras en una sola línea." },
        { type: "FOOTER", text: "Bloque académico centrado sin partir el curso escolar 2026-2027." }
      ]
    },
    {
      version: "2.0.17",
      date: "2026-11-17",
      title: "Portal Docente Flujo Ágil (Bloque A), Corrección Modo Calma/Login y Confidencialidad HR",
      items: [
        "Acceso y Modo Calma Blindados: Eliminación definitiva de restos cacheados del icono 🧘 al entrar con cualquier sesión, corrección de la ayuda del código de acceso a «3 letras de empresa, guion y 4 números, ej: AST-1010», unificación del doble clic del logo y selector docente sin preseleccionar FyQ por defecto.",
        "Rúbricas Multi-Fase y Evaluador Ágil: Aterrizaje directo del profesorado de materia en 📝 Rúbricas y Entregas con contadores multi-fase reales (los parciales de Fase I ya no ocultan nuevas entregas de Fases II–IV ni confunden estados previos al visado CEO), validación estricta [0–10], botón [💾 Guardar y Siguiente Pendiente ➔], columna fija y clickable en el Acta, filtro de clase en exportActaCSV() y subsanación completa docente incluso sobre Notas de Prensa (DOC_15).",
        "Buzón HR Confidencial (DOC_2) y Seguridad de Claustro: Filtro por clase en HR, ocultación anti-proyector del emisor dentro de un desplegable confidencial, accesos directos [📊 Ver Logins] y [⚠️ Toque de Atención], separación de vistas financieras (ocultando Inversión FÍSICA € a materias no coordinadoras) y modales tipificados Zero-Text al denegar B2B o Denominación Social.",
        "Consistencia en Aduana y Puestos/I+D: Enlaces rápidos a Puestos Auxiliares y Solicitudes DOC_13 desde Validaciones, unificación del estado brandStatus en la aprobación/rechazo de Marca, confirmación previa de lectura en Licencia AESA y supresión de tablas de recepción vacías."
      ],
      highlights: [
        { type: "RÚBRICAS ÁGILES", text: "Conteo multi-fase preciso y salto en 1 clic a la siguiente startup pendiente." },
        { type: "AULA SEGURA", text: "Emisor HR oculto ante proyector, filtro Zero-Text al denegar y control de notas [0–10]." },
        { type: "LOGIN LIMPIO", text: "Texto exacto 3 letras + guion + 4 números y botón Calma libre de caché." }
      ]
    },
    {
      version: "2.0.16",
      date: "2026-11-17",
      title: "Trámite Universal Licencia AESA, Recepción Parcial en Taller, Limpieza Modo Calma y Pulidos Ronda 2",
      items: [
        "Licencia de Vuelo AESA (DOC_14) como Trámite Oficial Común: Nuevo panel en ⚖️ Trámites con tracker de 4 pasos que culmina en la aprobación de Coordinación Docente; todas las notificaciones AESA llevan ya a cualquier socio directo al trámite.",
        "Recepción Parcial No Destructiva en Operaciones: Al desmarcar en Taller un componente que aún no está comprado en tienda, solo se cobran y pasan al BOM de I+D las piezas recibidas hoy y las restantes siguen pendientes en la misma orden ya autorizada por Finanzas hasta su compra física.",
        "Modo Calma Limpio y Pulidos Técnico/Carrito: Retirado el icono de yoga del Modo Calma, actualización en vivo de + / +5 en el Carrito sin saltar el scroll (mostrando el Saldo Libre Real antes de enviar DOC_9), aviso en Banco I+D si la altura es < 100 mm, atajo [⚡ Usar Coste BOM], contadores de órdenes y guardas de rol en Taller & BOM.",
        "Claridad en Operaciones, Finanzas, CEO y Marketing: Visibilidad en Bitácora IA de envíos pendientes y devueltos (sin mezclar hitos MAT en Fase II), banners multi-entregable plegados con divulgación progresiva, rechazo B2C con motivo tipificado y enlace Drive opcional, confirmación previa de lectura en todos los visados del CEO, chips BOM/E dentro de Contratos, corrección de 1A Marca Dic a Liderazgo y Emprendimiento (LyE) y [🔗 Probar enlace ↗] en el Logo."
      ],
      highlights: [
        { type: "TRÁMITE AESA", text: "Licencia de Vuelo DOC_14 visible en ⚖️ Trámites para toda la empresa con enrutamiento directo." },
        { type: "TALLER PARCIAL", text: "Los materiales desmarcados por Operaciones quedan pendientes en la misma orden hasta su compra." },
        { type: "AULA 4.5/5", text: "Pulidos integrales de usabilidad tras la 2ª Ronda de Arquetipos de Aula en los 5 roles." }
      ]
    },
    {
      version: "2.0.15",
      date: "2026-11-17",
      title: "Fase B2: Telemetría Científica/Estratégica (€v y E) y Pulido Móvil BYOD 360px",
      items: [
        "Banco I+D con Telemetría en Vivo y Tarjetas Móviles: 3 mini-KPIs (Mejor E, Altura Récord y Ratio g/10ml), pre-cálculo automático de E = H / C al teclear coste y altura, y vista en tarjetas cómoda en móvil (< 640px).",
        "Finanzas (€v Comprometido vs Libre) y Filtros en Movimientos: Sustitución del indicador redundante por «Comprometido en Taller (€v)» con el saldo libre real, más chips de filtro rápido (Todos, Ingresos +, Gastos -, por departamento) en el Historial de Cobros y Pagos.",
        "Operaciones e IA: Resumen desplegable en Taller con recepciones físicas completadas (piezas y €v, manteniendo ocultos los costes reales al alumnado) y 5 chips de cobertura IA por departamento en la Bitácora.",
        "Sala de Mando CEO Enriquecida: Acceso en 1 clic al Historial de Cobros y Pagos desde «Tesorería Virtual», nota ponderada acumulada en el Dossier Académico, métricas de cumplimiento (Coste BOM y Mejor E) en el Contrato activo y apertura directa del cajón de detalle al tocar cualquier ficha del Radar.",
        "Marketing, Logos Drive en HUD y Pulido Móvil 360px: Marcador de acciones DOC_12 validadas e inversión I+D vs Marketing, saldo estimado al elegir pack, acceso directo a Patrocinios/Fase V, auto-conversión al vuelo de enlaces Drive del Logo para el HUD, modales adaptados a 90dvh, lupa y enlaces de 44px y selectores compactos de Clase/Fase en Noticias móvil."
      ],
      highlights: [
        { type: "TELEMETRÍA", text: "Mini-KPIs y pre-cálculo en vivo de E en Técnico; saldo comprometido y filtros en Finanzas." },
        { type: "MANDO CEO Y MKT", text: "Nota acumulada, historial financiero en 1 clic, métricas BOM/E en Contratos y logo Drive en HUD." },
        { type: "MÓVIL 360px", text: "Tarjetas de vuelo móvil, modales 90dvh, filtros compactos en Noticias y objetivos táctiles 44px." }
      ]
    },
    {
      version: "2.0.14",
      date: "2026-11-17",
      title: "Fase B1: Claridad «¿Quién tiene la pelota?» y Atajos de Velocidad Operativa en los 5 Roles",
      items: [
        "Catálogo I+D (+1 / +5 / +10) sin Saltos de Scroll: Botones rápidos +5 y +10 en reactivos y consumibles (bicarbonato, vinagre, hilo, celo y pegamento) tanto en tarjeta como en el carrito, conservando el texto del buscador y la posición en pantalla al añadir.",
        "Banco I+D y Taller Técnico más Claros: Mini-tracker visual de 4 pasos hacia la Licencia AESA, plegado ordenado del formulario mientras esté bloqueado, aclaración de que el coste de ensayo solo calcula E = H / C, tira de «Órdenes en Tránsito» en Taller y diagnóstico en vacío.",
        "Agilidad y Claridad en Finanzas y Operaciones: Tarjeta fija de estado en Finanzas, desglose de piezas y botón [✓ Aprobar Todo] en 1 clic junto a la auditoría por partidas, lenguaje claro (Historial de Cobros y Pagos / Movimientos), selector maestro de comercio común por orden en Taller y eliminación de tarjetas DOC_4 duplicadas.",
        "Supervisión CEO, Asamblea y Marketing: Siguiente acción sugerida cuando la Bandeja del CEO está vacía, confirmación ligera al visar si aún no abriste el Google Doc, desglose en Asamblea de qué departamentos ya votaron y cuáles faltan, aclaración entre DOC_11 y 1A Marca Dic, tracker corregido en DOC_12 y avisos en Campañas."
      ],
      highlights: [
        { type: "VELOCIDAD", text: "Atajos +5/+10 en reactivos sin saltar el scroll, [✓ Aprobar Todo] en Finanzas y comercio común en Taller." },
        { type: "CLARIDAD", text: "Mini-tracker AESA de 4 pasos, diagnóstico «¿Quién tiene la pelota?» y quórum nominal en Asamblea." },
        { type: "COORDINACIÓN", text: "Confirmación anti-visado a ciegas del CEO y aclaración entre DOC_11 y 1A Marca Dic." }
      ]
    },
    {
      version: "2.0.13",
      date: "2026-11-17",
      title: "Hoja de Taller Viva + Histórico de Montaje, Blindaje Anti-Errores (Técnico/Finanzas/Ops/CEO/MKT) y Buzón HR Confidencial",
      items: [
        "Hoja de Taller (DOC_10) como Canal Vivo Pre-Fase III e Histórico de Montaje: Técnico y Operaciones ya pueden iterar configuraciones BOM e incidencias desde Fase I/II registrando automáticamente la línea temporal inmutable del cohete (solo el paso final al CEO/FyQ queda reservado a Fase III).",
        "Control Estricto de Gastos Reales (> 0 €) y Saldo Libre: En recepción B2C toda partida registra su coste real en tienda (> 0.00 € sin botón de 0.00 € reciclado; uso exclusivo de control docente), mientras Finanzas visualiza el saldo comprometido por órdenes pendientes y evita dobles cargos al aprobar o visar.",
        "Buzón HR (DOC_2) 100% Confidencial al Claustro Docente: Los reportes de inactividad entre socios se envían exclusivamente al profesorado (nunca notifican al CEO ni aparecen al resto del equipo), permitiendo el toque de atención anónimo en clase.",
        "Estabilidad CEO, Marca, Marketing y Técnico: Corregido el fallo de orden de variables en Fase I del CEO (TDZ), desbloqueo de rechazo de Marca con motivo tipificado y retirada voluntaria de propuesta, estado exacto en Campañas Denegadas, botón [🔗 Probar enlace ↗] y escudo anti-/copy extendido a I+D, Balances, AESA, Prensa y Actas.",
        "Aislamiento Multi-Rol y Auxiliar / Modo Calma: Lectura independiente de avisos cuando un Auxiliar comparte departamento, conservación del Zoom y Modo Calma tras cerrar sesión y bloqueo de animaciones residuales en Modo Calma."
      ],
      highlights: [
        { type: "TALLER E I+D", text: "Hoja de Taller viva desde Fase I/II con Histórico de Montaje y rechazo tipificado." },
        { type: "PRIVACIDAD HR", text: "Buzón HR 100% confidencial al Claustro Docente y control de costes reales (> 0 €) solo para profesores." },
        { type: "FIABILIDAD", text: "Escudo /copy y saldo libre en Finanzas, corrección crítica Fase I del CEO y trazabilidad MKT/Marca." }
      ]
    },
    {
      version: "2.0.12",
      date: "2026-11-17",
      title: "Login sin Castigos, Escudo Anti-Plantilla (/copy), Onboarding Directo, Turnos en Radar y Modo Calma",
      items: [
        "Login en 2 Pasos sin Castigos: Traducción a español claro (ACCESO DE STARTUP, BORRAR, ENTRAR), pista de tarjeta de clase, borrado unitario de 1 dígito con Retroceso, conservación del PIN si faltó elegir puesto y diferenciación de errores de red.",
        "Escudo Preventivo Anti-Plantilla Vacía (/copy): Bloqueo automático si alguien intenta entregar la URL de clonación o plantilla original sin copiar, botón [🔗 Probar enlace ↗] y confirmación guiada de permisos públicos en Drive.",
        "Onboarding Accionable y Sin Enlaces Rotos: Ordenado por fecha límite real (Presupuesto Inicial primero), botón directo [⚡ Ir a mi tarea de hoy ➔], guía Drive en 3 pasos desplegable, enlace válido para CEO y tarjeta propia de apoyo para Auxiliar.",
        "Claridad Fase I y «¿Quién tiene la pelota?»: Indicadores explícitos de turno (👉 Turno de / 🚨 Turno de: CEO) en Radar y banners, acordeones plegables para módulos futuros (AESA Fase II, Prensa, Balances, Taller Fase III), estado real de Marca y notificación al Claustro en Buzón HR.",
        "Personalización «Modo Calma», Tipografía Legible y Móvil BYOD: Nuevo interruptor de Modo Calma (detiene animaciones y avisos sonoros), textos largos en sans-serif legible con zoom real 100/110/120%, toasts arriba en móvil, stepper 2x2 y banner superior elástico."
      ],
      highlights: [
        { type: "ACCESIBILIDAD", text: "Nuevo Modo Calma + tipografía sans-serif en textos + zoom real 100%/110%/120%." },
        { type: "ANTI-ERROR", text: "Escudo anti-plantillas /copy y login que no borra el PIN si olvidaste elegir puesto." },
        { type: "COORDINACIÓN", text: "Etiquetas «¿Quién tiene la pelota?» y botón directo a tu tarea de hoy en 1 clic." }
      ]
    },
    {
      version: "2.0.11",
      date: "2026-11-16",
      title: "Iconos Uniformes A–F en Radar, Color Rojo Cobrizo para COBRE, Actas Exclusivas del CEO y Tasa de Subsanación AESA (10 €v)",
      items: [
        "Iconos Uniformes de Clases (A–F) en Radar de Misión: Sustitución de emojis incompatibles (🅲–🅵) por mini-insignias cuadradas CSS nítidas e idénticas para todas las clases de A a F en el panel docente.",
        "Diferenciación Cromática del Nivel COBRE: Actualizado el color oficial del patrocinio Nivel Cobre a tono rojo cobrizo metálico (#E04F33) para distinguirlo con claridad del Bronce (#CD7F32) en escalas, tablas y badges.",
        "Exclusividad del CEO en Registro de Actas (DOC_16): Restringida la emisión de nuevas Actas de Comité de Dirección exclusivamente al rol CEO (y Auxiliar vinculado a Dirección), manteniendo el historial visible en modo lectura para el resto de departamentos.",
        "Subsanación de Licencia de Vuelo AESA con Tasa de 10 €v e Informe de No Admisión: Coordinación puede adjuntar un enlace a Google Docs/Drive explicando los motivos al denegar la licencia DOC_14 (visible tanto para el CEO como para Técnico), y cada reenvío subsanado devenga una tasa administrativa de 10 €v en el Libro Mayor.",
        "Blindaje de Sincronización en la Nube: Incorporado meetingMinutes al merge automático de arrays y resolución Last-Write-Wins para launchLicense en cliente y servidor PHP."
      ],
      highlights: [
        { type: "RADAR / UI", text: "Insignias uniformes A–F y nuevo tono rojo cobrizo (#E04F33) para Nivel COBRE." },
        { type: "GOBERNANZA", text: "Registro de Actas de Comité (DOC_16) reservado exclusivamente al CEO." },
        { type: "AESA DOC_14", text: "Tasa de 10 €v por subsanación e informe opcional de no admisión en Drive." }
      ]
    },
    {
      version: "2.0.10",
      date: "2026-11-13",
      title: "Despliegue Completo de Fase V en Coordinación, Corrección de Login Paso 2/2 y Blindaje de TEST-1111",
      items: [
        "Fase V (Concurso Final) en Coordinación y Claustro: Incluido el módulo js/ui-docente-contest.js en el despliegue automático a CDMON, añadido el acceso directo 🏆 Fase V: Concurso Final en Modo Aula y habilitada la vista de resumen para todo el profesorado.",
        "Orden de Rehidratación para Coordinación: Garantizado que la descarga del borrador secreto de Fase V preceda a la hidratación de credenciales (Llavero Maestro) y filtrada cualquier clave obsoleta BIO.",
        "Corrección Visual en Login Paso 2/2: Eliminado el solapamiento del aviso RGPD en la barra superior [← Cambiar] que aplastaba la etiqueta PASO 2/2 // TERMINAL PIN.",
        "Blindaje Integral de TEST-1111 (MARS-X ALUMNO ESTÁNDAR) y Sesiones: Corregida la lectura literal de PIN 'PROTECTED' en servidor (PHP y D1), asegurada la creación e integridad de sandbox_student/sandbox_master en ambos backends y cliente, y preservada la época de reset al cerrar sesión.",
        "Estabilidad de Acciones en Servidor (POST /action): Soporte completo de decideAction y actualización sin duplicados en campañas de Marketing, y habilitación de executiveResolutions en GENERIC_PATCH."
      ],
      highlights: [
        { type: "FASE V", text: "Despliegue CDMON reparado y acceso directo en Modo Aula para Coordinación y Claustro." },
        { type: "UI / LOGIN", text: "Cabecera de Paso 2/2 // Terminal PIN nítida y sin aplastamientos." },
        { type: "SANDBOX", text: "Acceso 100% estable en TEST-1111 (MARS-X ALUMNO) sin expulsiones tras el login." }
      ]
    },
    {
      version: "2.0.09",
      date: "2026-11-13",
      title: "Plantillas Oficiales Integradas para Presupuesto Inicial e Informe Técnico Preliminar",
      items: [
        "Plantilla Oficial de Presupuesto Inicial (Economía · Fase I): Vinculado el documento oficial en Google Docs con botones duales automáticos (Ver Plantilla Oficial / Clonar en Drive) en Finanzas, Mis Entregables, Dossier, Guías de Rol, Cronograma Maestro y Matriz Docente.",
        "Plantilla Oficial de Informe Técnico Preliminar, Boceto y Foto (Física y Química · Fase I): Vinculado el documento oficial en Google Docs con clonación directa en Drive y acceso en Banco Técnico, Mis Entregables y Sala de Mando.",
        "Sincronización Automática de Línea Base (scheduleBaselineVersion 2009) y Matriz Docente: Propagación inmediata de ambas plantillas en terminales de aula y visibilidad unificada del acceso 📄 Plantilla ↗ en el panel de evaluación por rúbricas."
      ],
      highlights: [
        { type: "FASE I", text: "Plantilla oficial de Presupuesto Inicial (ECO) lista para ver y clonar en Drive." },
        { type: "FASE I", text: "Plantilla oficial de Informe Técnico Preliminar (FYQ) lista para ver y clonar." },
        { type: "SINCRONIZACIÓN", text: "Propagación inmediata en vistas de alumnos, Cronograma Maestro y evaluación docente." }
      ]
    },
    {
      version: "2.0.08",
      date: "2026-11-13",
      title: "Fase V — Gran Concurso Final (19/05/2027), Finalistas por Clase (A–F), Podio y 6 Galardones",
      items: [
        "Panel de Concurso Final para Coordinación (A–F): Selector oficial de 1 empresa finalista por cada clase real (A a F) con apoyo visual de Nota Global del Acta, mejor Eficiencia E en Banco de Pruebas y saldo actual.",
        "Marcador en Directo con Cálculo Automático de E y Vídeos Drive: Registro de lanzamientos en vivo (altura real en mm, coste final en €v, cálculo automático E = Altura / Coste) y enlace directo al vídeo en Google Drive demostrando el cálculo.",
        "Podio Oficial y 6 Galardones (Modo Borrador de Gala vs Publicación): Pre-ordenación automática del Podio por E en directo (editable por Coordinación), asignación de Trofeo «MarsKet Gold» (Campeón Absoluto) y los 5 premios por rol entre las 6 finalistas sin alterar notas curriculares del Acta.",
        "Escaparate en Tablón de Noticias, Sala de Mando y Modo Proyector: Visibilidad del cuadro de finalistas en Borrador manteniendo el podio secreto bajo llave en servidor (D1 y PHP) hasta su publicación, con vitrina gala al anunciar ganadores.",
        "Impresión A4 / PDF de Podio y Premios: Generador imprimible en blanco para ahorrar tinta con los galardonados y clasificación oficial del Concurso Final."
      ],
      highlights: [
        { type: "FASE V", text: "1 finalista por clase (A–F), marcador en vivo de E y vídeos Drive." },
        { type: "GALA Y PODIO", text: "Trofeo «MarsKet Gold» + 5 premios por departamento en modo secreto/publicado." },
        { type: "IMPRESIÓN", text: "Diploma/Acta imprimible oficial de Podio y los 6 galardones." }
      ]
    },
    {
      version: "2.0.07",
      date: "2026-11-13",
      title: "Claustro Real sin BIO, Bloqueo por Números Rojos (<= 0 €v) y Vídeo Opcional del Cálculo de E",
      items: [
        "Claustro Oficial en 6 Materias Reales (Retirada de BIO): Eliminado por completo el perfil docente inactivo de Biología (BIO) del acceso de claustro, frontend y APIs (CDMON y D1), dejando activas exclusivamente FYQ, ECO, LYE, LEN, MAT e ING.",
        "Bloqueo Automático en «Números Rojos» (Saldo <= 0 €v): Si una startup alcanza saldo nulo o negativo por tasas o sanciones, se muestra alerta crítica permanente en su terminal y se congelan compras B2C/B2B, pedidos a Finanzas, material I+D, campañas publicitarias y tasas administrativas hasta recuperar liquidez positiva (> 0 €v) mediante Contratos, Patrocinios o ventas B2B.",
        "Vídeo Opcional en Google Drive para E = Altura / Coste: El Banco de Pruebas permite adjuntar un enlace opcional en Drive demostrando el cálculo de eficiencia tanto al registrar un vuelo como posteriormente, con acceso directo en Marca y Evaluación de Física y Química.",
        "Paridad Inicial de Fábrica TEST-0000 y TEST-1111 (2.400 €v): Unificado el capital inicial por defecto de TEST-0000 a 2.400 €v en paridad con TEST-1111 y con botón de reseteo limpio de fábrica en Coordinación."
      ],
      highlights: [
        { type: "TESORERÍA", text: "Bloqueo global en números rojos (<= 0 €v) con vías claras de recuperación." },
        { type: "BANCO I+D", text: "Enlace opcional a Drive demostrando en vídeo cómo se calcula E = H / C." },
        { type: "CLAUSTRO", text: "6 materias evaluadoras oficiales tras retirar el perfil residual BIO." }
      ]
    },
    {
      version: "2.0.06",
      date: new Date().toISOString().split('T')[0],
      title: "Persistencia Blindada de Plantillas Drive, Propagación Instantánea al Aula y Botones Duales Oficiales",
      items: [
        "Eliminación de Colisión HTTP 409 al Guardar Plantillas: Retirado el autoguardado duplicado (onchange) de los campos de Cronograma Maestro para que pulsar [💾 Guardar Plantilla y Fechas] ejecute una única transacción limpia con confirmación real de nube.",
        "Inmunidad Frente a Borrados en Sincronización (migrate + LWW Granular): Eliminado el sellado con hora actual sobre esquemas del servidor en state.migrate() y blindado el merge Last-Write-Wins entregable por entregable tanto en cliente como en ambos backends (PHP/SQLite y Cloudflare D1).",
        "Propagación Automática a Alumnos (configUpdatedAt en CDMON): Incorporado configUpdatedAt al endpoint de sondeo rápido (/api/company/:cid/version) y al ETag global en PHP para que los equipos reciban en segundos cada nueva plantilla o plazo configurado por Coordinación.",
        "Botones Duales Oficiales y Visibilidad Total: Todos los entregables con plantilla muestran acciones duales [📄 Ver Plantilla Oficial ↗] y [📋 Hacer Copia en Drive ↗] en Mis Entregables (incluyendo Paso 1 interactivo), Banners de Fase de cada departamento, modal de entrega y Manual de Rol.",
        "Herramientas Extra para Coordinación: Insignia de estado [📄 Plantilla Activa], botón [🔗 Probar Plantilla ↗], opción [🗑️ Quitar] con confirmación y contador global [📄 X/18 con Plantilla] en la cabecera del Cronograma Maestro."
      ],
      highlights: [
        { type: "PERSISTENCIA", text: "Guardado fiable de plantillas Google Drive sin colisiones ni auto-borrados." },
        { type: "SINCRONIZACIÓN", text: "Propagación en tiempo real de plantillas y fechas al aula en CDMON y D1." },
        { type: "ALUMNOS", text: "Doble acción oficial (Ver + Hacer Copia) y Paso 1 clicable en Mis Entregables." }
      ]
    },
    {
      version: "2.0.05",
      date: new Date().toISOString().split('T')[0],
      title: "Bloqueo Estricto de Subidas Prematuras del CEO, Segunda Empresa TEST «Alumno Real» (TEST-1111) y Blindaje de Roles",
      items: [
        "Bloqueo Integral de Subidas Prematuras por el CEO (Frontend + PHP + D1): Dirección General (CEO) ya no puede elaborar ni subir entregables curriculares, Bitácoras DOC_4 ni Balances DOC_17 antes de recibirlos de su departamento responsable; su rol queda circunscrito al visado ejecutivo (SUBMITTED_TO_CEO / PENDIENTE_CEO) o devolución para subsanaciones.",
        "Nueva Empresa Permanente de Pruebas «MARS-X ALUMNO (ESTÁNDAR)» (TEST-1111): Añadida en Clase TEST junto a TEST-0000 con 2.400 €v limpios, bloqueo real de fechas de apertura de fases y entregables, requisito real del Presupuesto Inicial e Informe Preliminar para AESA y reseteo independiente desde Llavero Maestro.",
        "Desacoplamiento Completo de Sandbox vs Simulación Real e Indicador Táctico en HUD: Separación estricta de isTestCompany frente a unlockAllContracts en todos los módulos y visualización inmediata en la cabecera y Llavero Maestro entre [🔓 MODO SANDBOX LIBRE] y [🎓 SIMULACIÓN ALUMNO REAL]."
      ],
      highlights: [
        { type: "ROLES", text: "El CEO solo puede visar entregables ya remitidos por cada departamento responsable." },
        { type: "AULA TEST", text: "Nueva startup TEST-1111 con restricciones reales de alumno para auditoría docente fiel." },
        { type: "SEGURIDAD", text: "Doble blindaje de autorización por departamento en API PHP y Cloudflare Workers." }
      ]
    },
    {
      version: "2.0.04",
      date: new Date().toISOString().split('T')[0],
      title: "Corrección de Columnas Estrechas, Micro-Filtro CEO, Alerta «Fase en Peligro» y Radar Docente de Plazos",
      items: [
        "Apilado Vertical Limpio en Columnas Estrechas (lg:col-span-5): Corrección del aplastamiento horizontal en Modificación Estatutaria y Gabinete de Crisis de ⚖️ Trámites, así como en Solicitudes Especiales I+D (🧪 Banco I+D) y Balances de Cierre DOC_17 (💰 Finanzas & ECO).",
        "Micro-Filtro Rápido en la Bandeja de Visado Ejecutivo del CEO: Botones táctiles [📋 Todos] y [⚡ Solo Urgentes / Próximos a Cierre] para priorizar en 1 clic entregas con cierre ≤ 7 días, Informe Técnico Preliminar que desbloquea AESA, Balances DOC_17 e Identidad/Slogan DOC_11 con distintivo [⚡ PRIORITARIO].",
        "Indicador «Fase en Peligro» en el Reloj del Aula y Sala de Mando: Alarma visual ámbar/rojo en #hud-phase-badge y en el Radar de Fase cuando restan ≤ 3 días para el cierre con entregables pendientes, acompañada de pulso sonoro suave opcional por Web Audio API y botón para silenciar; muestra insignia verde «✅ FASE AL DÍA» si todo está entregado.",
        "Indicador Docente de Cuello de Botella (⏰ Riesgo Plazo): Señalización instantánea en el Radar de Misión por Clases, tabla de Control Financiero y tarjetas de evaluación cuando restan ≤ 3 días y una startup lleva menos del 50% de entregables de fase enviados."
      ],
      highlights: [
        { type: "PRIORIZACIÓN", text: "Micro-filtro CEO de trámites urgentes con distintivo prioritario automático." },
        { type: "TIEMPO", text: "Alerta «Fase en Peligro» (≤ 3 días) con pulso sonoro opcional e insignia verde al día." },
        { type: "AULA DOCENTE", text: "Radar automático de riesgo de plazo por startup y clase para el profesorado." }
      ]
    },
    {
      version: "2.0.03",
      date: new Date().toISOString().split('T')[0],
      title: "Auditoría Integral de Interfaz, Ergonomía Táctil 44px, Reequilibrio de Vistas y Depuración Visual",
      items: [
        "Compilación Exhaustiva de Tailwind CSS: Detección y erradicación de 222 clases sin compilar (colores magenta puros, animaciones fade-in, resplandores cósmicos e interlineados), recompilando el bundle css/tailwind.css al 100% limpio.",
        "Ergonomía Táctil y Estándar BYOD 44px: Actualización masiva de más de 50 botones de acción, selectores desplegables y enlaces a Drive sub-44px al estándar mínimo min-h-[44px] en todas las pantallas de alumnos y docentes.",
        "Sala de Mando Ejecutiva del CEO Rebalanceada: Nueva distribución lógica en 6 bloques (Crisis ➔ Cabecera y KPIs Rápidos ➔ Bandeja de Visado ➔ Radar de Misión ➔ Licencia AESA/Contrato/Prensa ➔ Cuadro táctico en 4 columnas compactas con acceso directo al Dossier Académico y Calificaciones).",
        "Reequilibrio de Columnas en I+D, Marca y Trámites: Integración del panel de Solicitudes Especiales de I+D en la columna derecha del Banco Técnico, recolocación de Inteligencia de Mercado bajo Campañas Publicitarias en Marca, y reparto armónico en Trámites (Asamblea y Actas DOC_16 a la izquierda; Modificación Estatutaria, Régimen AEE y Buzón HR a la derecha).",
        "Control Financiero Docente y Badges Reactivos: Contenedor con scroll vertical contenido y cabecera fija (max-h-[600px] overflow-y-auto) en la tabla financiera docente, sincronización del badge de Aduana con el filtro de clase activo, badge reactivo en Sala de Mando del CEO e indicador de saldo deudor en rojo neón."
      ],
      highlights: [
        { type: "DISEÑO", text: "Compilación 100% limpia de Tailwind CSS y depuración de clases residuales." },
        { type: "ERGONOMÍA", text: "Cumplimiento estricto del estándar táctil min-h-[44px] en todos los elementos interactivos." },
        { type: "EQUILIBRIO", text: "Reestructuración visual y armónica de columnas en Sala de Mando, I+D, Marca y Trámites." }
      ]
    },
    {
      version: "2.0.02",
      date: new Date().toISOString().split('T')[0],
      title: "Paridad Operativa Total del Rol Auxiliar, Enrutamiento Exacto de Notificaciones y Auditoría Integral por Roles",
      items: [
        "Paridad Operativa del Rol Auxiliar (getEffectiveRole): Cuando el Rol Auxiliar está vinculado a un departamento, opera en igualdad funcional plena (UI, contadores, acciones B2B/I+D/Finanzas/Operaciones/Marketing/CEO, notificaciones y validaciones en servidor PHP/D1), conservando su PIN propio y su escaño individual de voto en Asamblea.",
        "Enrutamiento Exacto de [👁️ Ver Notificación ➔]: Redirección precisa y sin rebotes para avisos de Balances DOC_17, I+D Especial, Licencias AESA, Contratos/Patrocinios, Crónicas AEE, Entregables, Gobernanza, Campañas de Marketing, Hoja de Taller y Aduana B2B.",
        "Difusión Multi-Departamento de Avisos Globales ('ALL'): Desdoblamiento por destinatario al emitir avisos generales y soporte de lectura por rol efectivo (readBy), evitando que descartar un aviso lo borre para otros departamentos o startups.",
        "Bandeja de Visado Ejecutivo del CEO y Subsanaciones: Visibilidad directa en el Dashboard del CEO de propuestas de Eslogan y Acciones Publicitarias pendientes, además de reenvío directo para solicitudes de I+D Especial devueltas, informe de devolución en DOC_17 y enlace a dictamen en Eslogan/DOC_4.",
        "Blindaje AESA Anti-Doble Cargo y Depuración Docente: Exención automática de la segunda tasa de 50 €v al subsanar licencias AESA denegadas, limpieza del panel duplicado de Eslogan en Coordinación, sincronización del badge 🚀 AESA OK, histórico de cambios de denominación y corrección en PHP y Cloudflare Workers."
      ],
      highlights: [
        { type: "AUXILIAR", text: "Paridad operativa completa con su departamento vinculado sin perder su voto ni PIN individual." },
        { type: "NOTIFICACIONES", text: "Botón [👁️ Ver Notificación ➔] sincronizado con destino exacto en todos los roles y avisos globales." },
        { type: "AUDITORÍA", text: "Correcciones integrales en CEO, I+D, Finanzas, Operaciones, Marketing y Coordinación Docente." }
      ]
    },
    {
      version: "2.0.01",
      date: new Date().toISOString().split('T')[0],
      title: "Eliminación Integral de Startups, Purga en Cascada B2B y Reseteo Limpio de Fábrica para TEST",
      items: [
        "Eliminación Integral sin Residuos (Tombstones): Las empresas eliminadas por Coordinación se registran en una lista negra persistente (deletedCompanyIds) y se purgan de la base de datos (SQLite y D1), impidiendo su reaparición.",
        "Blindaje y Reembolso Transaccional B2B: Al eliminar una empresa o resetear TEST, cualquier venta en curso en Aduana B2B se cancela de inmediato y el 100% de los fondos (€v) se reembolsan automáticamente en el Ledger de los compradores.",
        "Limpieza en Cascada de Módulos Globales: Erradicación automática de ofertas B2B huérfanas, solicitudes de I+D, notas de prensa y referencias de evaluación docente asociadas a startups eliminadas.",
        "Reseteo de Fábrica para Empresa TEST (2.400 €v): Botón dedicado '🔄 Resetear' en el Llavero Maestro que devuelve la empresa de pruebas a su estado virgen con dotación completa de 2.400 €v, preservando código y PINs maestros sin contaminar el entorno de aula."
      ],
      highlights: [
        { type: "BORRADO", text: "Purga integral e irreversible de startups con erradicación de datos residuales." },
        { type: "SANDBOX", text: "Botón de reseteo de fábrica para TEST con dotación limpia de 2.400 €v." },
        { type: "B2B", text: "Reembolso automático inmediato de fondos retenidos en aduana al eliminar o resetear empresas." }
      ]
    },
    {
      version: "2.0.00",
      date: new Date().toISOString().split('T')[0],
      title: "Lanzamiento Mayor 2.0: Credenciales y Llavero Maestro Acoplados por Clase y Sincronización de Versión",
      items: [
        "Sincronización Dinámica de Versión en Tarjetas: Las credenciales Cyberpunk de alumnos y claustro docente reflejan en tiempo real la versión oficial del sistema (v2.0.00) eliminando versiones estáticas obsoletas.",
        "Emisión de Credenciales PDF Exclusiva por Clase: Sustitución de la descarga masiva por el generador segmentado por grupo de clase (A, B, C, D, E, F y TEST), optimizando la impresión para el aula.",
        "Exportación CSV de Llavero Maestro por Clase: Descarga de credenciales y PINs en CSV filtrado por la clase seleccionada para mayor seguridad y comodidad organizativa del docente.",
        "Blindaje de Regeneración de PINs por Grupo: El generador aleatorio de PINs actúa únicamente sobre la clase activa protegiendo las contraseñas del resto de grupos de alumnos."
      ],
      highlights: [
        { type: "LLAVERO", text: "Gestión y descarga de credenciales PDF y CSV segmentadas exclusivamente por clase." },
        { type: "VERSIONADO", text: "Sincronización global y automática de la versión v2.0.00 en todas las tarjetas físicas." }
      ]
    },
    {
      version: "1.1.77",
      date: new Date().toISOString().split('T')[0],
      title: "Desaturación de Botones I+D, Limpieza de Cabeceras en Mercado y Enfoque Operativo en Banco y Taller",
      items: [
        "Desaturación Visual en SUPER-MARSKET: Eliminación de los botones duplicados de 'Solicitar Material I+D' en las cabeceras internas del Catálogo B2C y del Mercado Secundario B2B. Se preserva un único botón maestro permanente y elegante en la barra superior junto a las pestañas de suministro.",
        "Limpieza en Cabecera de Catálogo B2C: El encabezado del catálogo aeroespacial concentra ahora toda la jerarquía operativa en los accesos tácticos de 'Mis Órdenes' y '🛒 Carrito', eliminando ruido cognitivo para el alumno.",
        "Despeje del Banco de Pruebas de Vuelo: Supresión del botón redundante de I+D en el encabezado de ensayos de vuelo, dejando como acción prioritaria el enlace '🔧 Ir a Taller y BOM'. La gestión de componentes especiales queda centralizada en la tarjeta dedicada contigua.",
        "Enfoque Operativo en Taller y BOM: Retirada del botón flotante de I+D en la cabecera del taller, delimitando el área exclusivamente a la supervisión del inventario de stock, escandallo BOM y venta de excedentes."
      ],
      highlights: [
        { type: "ERGONOMÍA", text: "Erradicación de botones apilados y duplicidades en las vistas de Técnico (Mercado, Banco y Taller)." },
        { type: "MERCADO", text: "Botón maestro único de I+D en la barra superior de SUPER-MARSKET y cabeceras limpias." }
      ]
    },
    {
      version: "1.1.76",
      date: new Date().toISOString().split('T')[0],
      title: "Circuito B2B con Aduana Docente, Orden de Adquisición DOC_9, Órdenes Correlativas y Contador Financiero",
      items: [
        "Circuito B2B Integral de 4 Fases con Validación Docente: La adquisición de piezas de 2ª mano requiere solicitud de I+D (PENDIENTE_FINANZAS), autorización de Finanzas con retención de fondos (PENDIENTE_DOCENTE), validación oficial del docente en Aduana Aeroespacial B2B (APROBADO_DOCENTE) y confirmación de recepción física en Taller por Operaciones (EJECUTADO).",
        "Justificación Obligatoria DOC_9 con Clonación Oficial en B2B: Al solicitar una pieza en el mercado secundario, el Técnico debe adjuntar obligatoriamente el enlace a Google Docs con la Orden de Adquisición (DOC_9), contando con botón de clonación directa de la plantilla oficial (política Zero-Text).",
        "Doble Auditoría Documental en Aduana Docente: El coordinador y profesorado disponen en la Aduana B2B de los accesos simultáneos tanto a la Orden de Adquisición del comprador (DOC_9) como a la Memoria de Venta del vendedor.",
        "Numeración Correlativa de Órdenes a Finanzas (001, 002...): Todas las solicitudes de compra a Finanzas se numeran correlativamente con formato de 3 dígitos (001, 002, 003...) para un seguimiento ordenado y profesional.",
        "Contador Numérico Reactivo en Pestaña de Finanzas (badge-finance): La cabecera de '💰 Finanzas & ECO' muestra en tiempo real un distintivo numérico con el total de órdenes de compra B2B, pedidos de I+D y packs de marketing pendientes de autorización.",
        "Blindaje Anti-Doble Cargo y Reembolsos Automáticos: Protección estricta del Libro Mayor para que la recepción física en taller no duplique el cargo previamente retenido en B2B, y reembolso inmediato del 100% ante denegaciones docentes o ventas a competidores."
      ],
      highlights: [
        { type: "B2B/ADUANA", text: "Circuito de 4 pasos para compras B2B: I+D ➔ Finanzas ➔ Aduana Docente ➔ Taller Operaciones." },
        { type: "DOC_9", text: "Orden de adquisición en Google Docs obligatoria para comprar material de segunda mano." },
        { type: "CONTROL", text: "Órdenes correlativas 001, 002... y contador numérico de trámites pendientes en Finanzas." }
      ]
    },
    {
      version: "1.1.75",
      date: new Date().toISOString().split('T')[0],
      title: "Bandeja de Autorizaciones en Finanzas, Visibilidad B2B, Botón I+D Universal y Purga Anti-Caché",
      items: [
        "Bandeja de Autorización Presupuestaria en Finanzas: Integración en la pantalla principal de Finanzas & ECO de un panel de gestión inmediata para órdenes de compra B2B de 2ª mano, pedidos de I+D, propuestas de venta y packs de marketing con botones de acción directa en 1 clic.",
        "Visibilidad de Estado B2B en Mercado Secundario: Indicador en tiempo real de 'Solicitado a Finanzas' en la tarjeta del artículo cuando el Técnico solicita la compra, y botón directo de autorización para Finanzas desde el propio mercado.",
        "Botón de Material I+D Universal en Mercado: El acceso táctico [+ Solicitar Material I+D] se ubica de forma fija en la cabecera superior del Mercado junto a las pestañas B2C y B2B, garantizando máxima visibilidad en todo momento.",
        "Depuración Total de Entregables de Matemáticas en Técnico: Supresión definitiva de residuos de entregables de Matemáticas y FyQ en la vista de vuelo técnico, centralizando la gestión en Mis Entregables y Operaciones.",
        "Paleta Metálica Real Universal e Inmune a Tailwind: Implementación de colores metálicos puros inline (#FFD700 Oro, #E2E8F0 Plata, #CD7F32 Bronce, #B87333 Cobre, #00F0FF Colaborador) en el panel docente, modal de asignación y tarjetas de KPI de todos los roles.",
        "Blindaje Anti-Caché y Actualización Automática: Configuración HTTP no-store para index.html y sw.js, con recarga automática sin parpadeo al detectar una nueva versión en producción."
      ],
      highlights: [
        { type: "FINANZAS", text: "Bandeja de autorizaciones presupuestarias directas para compras B2B y pedidos I+D en Finanzas & ECO." },
        { type: "B2B/I+D", text: "Botón permanente [+ Solicitar Material I+D] en la cabecera del mercado y estado de compra en tiempo real." },
        { type: "CACHÉ", text: "Purga de caché y recarga automática transparente para recibir siempre la última versión." }
      ]
    },
    {
      version: "1.1.74",
      date: new Date().toISOString().split('T')[0],
      title: "Ventana de Balances 14 Días con Visado CEO, Aprobación Parcial de Órdenes, Circuito B2B con Finanzas y Ergonomía Departamental",
      items: [
        "Ventana de 14 Días y Visado CEO para Balances Contables: Bloqueo de balances (DOC_17) hasta el cierre oficial de cada fase. Se abre una ventana de 14 días lectivos donde Finanzas envía el balance al CEO en estado PENDIENTE_CEO; el CEO lo visa elevándolo a Economía o lo devuelve a Finanzas con enlace Drive de subsanación.",
        "Aprobación Parcial y Justificación en Órdenes de Compra: Finanzas puede seleccionar qué artículos de la orden de I+D aprueba y cuáles rechaza con recálculo dinámico en tiempo real. En aprobaciones parciales o rechazos, se exige obligatoriamente enlace a Google Docs con la memoria justificativa (Zero-Text).",
        "Circuito B2B de Compra con Finanzas (Opción A): Al pulsar Adquirir B2B en el mercado secundario, el Técnico genera una petición interna a su Finanzas (PENDIENTE_FINANZAS). La pieza permanece EN_VENTA; el primer Finanzas que la aprueba la bloquea atómicamente en EN_ADUANA, descuenta fondos del ledger y cancela solicitudes competidoras.",
        "Paleta Real Metálica en Patrocinios: Asignación de colores y resplandores metálicos auténticos en insignias y banners (Oro #FFD700, Plata #E2E8F0, Bronce #CD7F32, Cobre #B87333 y Colaborador #00F0FF).",
        "Cuaderno de Bitácora e IA Operacional (DOC_4): Sustitución del entregable genérico en la pestaña Bitácora e IA por tarjeta dedicada con clonación oficial de plantilla de Google Docs y subida directa de evidencias.",
        "Máxima Visibilidad de Material I+D: Integración del botón táctico [+ Solicitar Material I+D] en el Banco de Pruebas de FYQ, cabecera de Catálogo B2C, pie de catálogo y Taller & BOM.",
        "Depuración de Entregables Redundantes y Tique en Operaciones: Supresión de tarjetas de entregables masivos en pantallas de inicio departamentales (reemplazadas por un banner horizontal compacto) y eliminación del campo innecesario de URL Tique Drive en compras físicas."
      ],
      highlights: [
        { type: "FINANZAS", text: "Aprobación parcial de compras con enlace a Google Docs y ventana de 14 días para balances." },
        { type: "B2B", text: "Circuito de compra de segunda mano supervisado por Finanzas con bloqueo atómico en Aduana." },
        { type: "ERGONOMÍA", text: "Banner horizontal de entregable activo por rol y solicitud directa de material I+D visible en 4 vistas." }
      ]
    },
    {
      version: "1.1.73",
      date: new Date().toISOString().split('T')[0],
      title: "Tarjeta de Contrato en Sala de Mando CEO, Corrección de Contraste y Banners Departamentales",
      items: [
        "Módulo de Contrato en Sala de Mando del CEO: División del espacio izquierdo del CEO bajo la Licencia AESA, integrando tarjeta en tiempo real del contrato en vigor de la fase activa con acceso directo a licitaciones.",
        "Contador Ejecutivo de Éxito en Contratos: Registro visual de contratos cumplidos respecto al total de contratos firmados (🏆 X / Y Cumplidos) en Sala de Mando y cabecera de Contratos.",
        "Erradicación del Fallo de Contraste en Contrato Cumplido: Implementación de estilos inline de alta prioridad (#00ff66 y #ff0055) en bordes, resplandor cósmico y badges, garantizando legibilidad perfecta (WCAG AAA) sin dependencia del compilador estático de Tailwind.",
        "Barra de Rendimiento Global en Contratos: Cuadrícula con métricas de Contratos Suscritos, Contratos Cumplidos con porcentaje de éxito, Licitaciones en Curso e Impacto Neto Acumulado en Tesorería (€v).",
        "Sincronización de Misión en Todos los Roles de Alumno: Incorporación del banner táctico de contrato activo en las vistas de Técnico (I+D), Operaciones (Logística) y Marketing (Marca y Negocio).",
        "Blindaje de Balances de Fases Futuras en Finanzas: Bloqueo de registro anticipado de balances (DOC_17) para fases no iniciadas, manteniendo el rigor cronológico del claustro."
      ],
      highlights: [
        { type: "CEO", text: "Tarjeta de contrato en vigor y contador de éxito (🏆 X / Y) en Sala de Mando." },
        { type: "DISEÑO", text: "Corrección de contraste (texto ilegible) con estilos inline de alto impacto #00ff66." },
        { type: "ROLES", text: "Banner táctico de misión activa integrado en Técnico, Operaciones y Marketing." }
      ]
    },
    {
      version: "1.1.72",
      date: new Date().toISOString().split('T')[0],
      title: "Radar Ejecutivo de Fase en CEO, Hitos Dinámicos, Ordenación por Urgencia y Blindaje B2B",
      items: [
        "Progreso de Hitos Adaptado a la Fase Activa (0/4): Ajuste en Sala de Mando del CEO y accesos al Dossier, sustituyendo el denominador anual de 18 hitos por los 4 entregables específicos de la Fase I en curso.",
        "Radar Ejecutivo de Fase y Doble Cronómetro (CEO): La Sala de Mando del CEO incorpora doble telemetría con barra de consumo temporal de fase (días restantes y porcentaje transcurrido con alerta dinámica de color) y barra de entregables completados.",
        "Cuadrícula Táctica de Entregables del CEO: Mini-fichas departamentales con fecha límite, departamento responsable (Finanzas, Técnico, Marketing, Operaciones) y estado en tiempo real con botón directo de visado en 1 clic.",
        "Ordenación Cronológica por Urgencia: En Mis Entregables y Dossier, los hitos se ordenan por proximidad de fecha límite (1º Presupuesto Inicial del 20 Noviembre, seguido de los del 15 Diciembre), situando además tareas pendientes y devueltas antes de las completadas.",
        "Contratos Comerciales Limpios (Anti-Sobrecarga): Al suscribir un contrato vinculante por fase, el catálogo inferior de las otras 5 opciones desaparece por completo para evitar dispersión cognitiva.",
        "Celebración Visual de Contrato Cumplido: Cuando el docente califica un contrato como CUMPLIDO, toda la tarjeta se ilumina en verde esmeralda brillante con resplandor cósmico (+150 €v) y en rojo si fuera penalizado."
      ],
      highlights: [
        { type: "RADAR CEO", text: "Doble barra de tiempo y entregables con mini-fichas tácticas de fase en Sala de Mando." },
        { type: "URGENCIA", text: "Ordenación de entregables por plazo inminente (20 Nov antes que 15 Dic)." },
        { type: "CONTRATOS", text: "Catálogo cerrado al suscribir y tarjeta en verde esmeralda al completarse." }
      ]
    },
    {
      version: "1.1.71",
      date: new Date().toISOString().split('T')[0],
      title: "Enfoque por Fase Activa, Blindaje de Fases Futuras y Radar de Subsanaciones Anteriores",
      items: [
        "Apertura Automática en Fase Activa: Al acceder a Mis Entregables, la vista selecciona por defecto la fase en curso (Fase I), mostrando únicamente los entregables de dicha fase y evitando la sobrecarga cognitiva de los 18 hitos del curso.",
        "Sincronización Total de Contadores y Alcance: Los 4 contadores de resumen (Entregados, En Revisión CEO, Requieren Acción y Pendientes) y los botones de alcance (Mis Entregables y Toda la Startup) se calculan en tiempo real sobre la fase seleccionada.",
        "Blindaje y Candado en Fases Futuras: Las fases no iniciadas (Fases II, III y IV) muestran candado con fecha corta de apertura (🔒 FASE II • Abre 15 Dic) y permanecen deshabilitadas para el alumnado. El filtro 'Todas las Fases' agrupa únicamente fases abiertas.",
        "Radar y Alerta de Deuda de Fase Anterior: Si la misión avanza y una startup tiene entregables pendientes o devueltos para subsanar de una fase anterior abierta, se muestra un aviso prioritario con acceso directo de 1 clic y señalización pulsante en la pestaña correspondiente.",
        "Candado Coherente en Bóveda General del Dossier: Las fases futuras en el Dossier General se muestran selladas y el contador general solo cuantifica entregables de fases activas."
      ],
      highlights: [
        { type: "FOCO 4º ESO", text: "Apertura directa en Fase I y contadores ajustados a la misión activa." },
        { type: "BLINDAJE", text: "Fases futuras selladas con candado y fecha estimada de apertura oficial." },
        { type: "SEGUIMIENTO", text: "Radar de subsanaciones anteriores para evitar pérdidas de notas por despistes." }
      ]
    },
    {
      version: "1.1.70",
      date: new Date().toISOString().split('T')[0],
      title: "Optimización Tipográfica de Alta Legibilidad y Accesibilidad con Selector de Zoom",
      items: [
        "Tipografía Técnica Moderna de Pantalla: Transición desde Courier New hacia una familia monoespaciada moderna de alta legibilidad (Cascadia Mono, Consolas, SF Mono y Segoe UI Mono) con glifos 25% más altos y trazo nítido sin alterar el ancho ni descuadrar tarjetas.",
        "Suelo Tipográfico Inteligente y Mayor Contraste: Elevación de fuentes mínimas (11px en microetiquetas, 12px en descripciones secundarias y 13.2px en textos estándar) con contraste optimizado en grises secundarios (plata suave WCAG AAA).",
        "Selector de Zoom de Texto Accesible [ 🔠 A+ ]: Botón táctil en el HUD superior con 3 niveles (100% Estándar, 110% Grande y 120% Extra) con persistencia en localStorage para adaptación individual BYOD sin desbordamientos."
      ],
      highlights: [
        { type: "ACCESIBILIDAD", text: "Selector de zoom de texto en HUD (100% ➔ 110% ➔ 120%) con memoria local." },
        { type: "LEGIBILIDAD", text: "Nueva tipografía técnica de pantalla de alto contraste y suelo de 11.5px/13px." }
      ]
    },
    {
      version: "1.1.69",
      date: new Date().toISOString().split('T')[0],
      title: "Brújula de Misión y Fase Activa, Semáforo de Plazos 4º ESO, Enfoque de Cronograma y Blindaje Departamental",
      items: [
        "Brújula de Misión y Fase Activa: Indicador permanente de la fase actual en la barra superior (HUD) y tarjeta ejecutiva en el panel principal con barra de progreso visual de entregables completados, fecha límite de fase y acceso rápido a entregas.",
        "Claridad Contextual en Cronograma Oficial: Carteles explicativos dinámicos al alternar entre el 'Modo Enfoque Próximos 15 Días' y el 'Catálogo Completo (5 Fases)', indicando el número exacto de documentos visibles y el propósito de cada vista.",
        "Semáforo de Plazos Graduado para 4º ESO: Escalado visual progresivo en fechas límite (En Plazo > 7d, Esta Semana <= 7d, Cierre Inminente <= 72h, ¡Últimas Horas! <= 24h) y eliminación del falso cartel 'Vencido' en tareas ya entregadas.",
        "Blindaje de Permisos Departamentales: En la vista de Toda la Startup, se restringe la subida de entregables al rol responsable de cada materia o al CEO, impidiendo sobrescrituras entre departamentos y protegiendo entregables ya enviados al docente.",
        "Limpieza y Sincronización en Subsanaciones: Al reenviar un documento corregido se depuran de forma limpia los motivos y banderas de devolución previa, preservando notas de Drive del CEO y sincronizando mediante endpoints particionados atómicos.",
        "Reconciliación de Contratos Comerciales en Servidor: Fusión LWW fase por fase de contratos comerciales en Cloudflare Functions y PHP, protegiendo las liquidaciones docentes frente a sobreescrituras.",
        "Ergonomía Docente y Gestión de Fases: Actualización dinámica de títulos oficiales en el Gestor de Fases del Coordinador y ordenación cronológica por fases de las píldoras rápidas de Economía en evaluación docente."
      ],
      highlights: [
        { type: "ALUMNOS UX", text: "Brújula de Fase Activa en HUD/Dashboard y semáforo de urgencia de plazos." },
        { type: "CRONOGRAMA", text: "Modo Enfoque 15 días con cartel explicativo y erradicación de falsos 'Vencido'." },
        { type: "SEGURIDAD", text: "Blindaje de roles en entregas y reconciliación LWW de contratos comerciales." }
      ]
    },
    {
      version: "1.1.68",
      date: new Date().toISOString().split('T')[0],
      title: "Actualización de Plazo de Contratos Fase I (5 Días Lectivos), Requisito de Presupuesto Inicial y Sincronización B2B",
      items: [
        "Ventana de Contratos Fase I y Plazos Oficiales: La fecha límite de entrega del Presupuesto Inicial de Economía se fija oficialmente para el 20/11/2026 a las 23:59. La suscripción de Contratos Comerciales de la Fase I se habilita el 21/11/2026 y permanece abierta durante 5 días lectivos (hasta el viernes 27/11/2026 a las 23:59).",
        "Requisito Previo Condicional: Es obligatorio haber entregado previamente el Presupuesto Inicial de Economía (DOC_4) para suscribir contratos comerciales en la Fase I. El plazo general finaliza de forma improrrogable el 27/11/2026 sin ampliación por fecha de entrega individual.",
        "Navegación Asistida para Startups: En el panel de Contratos Comerciales, si la ventana está abierta pero la empresa aún no ha presentado su presupuesto, un aviso contextual destacado guía directamente al CEO con un botón de acceso rápido hacia Mis Entregables.",
        "Auditoría y Rectificación Segura en Contratos Comerciales: La liquidación docente de contratos vincula el identificador de asiento en el Libro Mayor (Ledger) y anula de manera limpia transacciones previas en caso de rectificación docente, evitando cobros duplicados.",
        "Filtrado B2B y Radar de Aduana por Clases: Corrección en las comprobaciones de identificadores de comprador/vendedor en compras de segunda mano para reflejar con exactitud las alertas pendientes y las insignias de clase (A-F y TEST).",
        "Cronología Oficial de Rúbricas (Economía, Liderazgo y Matemáticas): Alineación exacta de las fases en la rúbrica docente de Economía (Fase I: Presupuesto Inicial, Fase II: Presupuesto Post-Prototipo, Fase III: Balance, Fase IV: Cuenta de Resultados), asignando las evidencias en orden cronológico, y corrección en la acción de devolución de entregables para subsanación."
      ],
      highlights: [
        { type: "CONTRATOS", text: "Ventana de 5 días lectivos (21/11 al 27/11 a las 23:59) supeditada a entrega del Presupuesto Inicial." },
        { type: "DOCENTE", text: "Cronología de rúbrica en Economía ajustada al ciclo de fases y rectificación limpia en Ledger." },
        { type: "ADUANA B2B", text: "Filtrado estricto por clase y detección infalible de contratos B2B." }
      ]
    },
    {
      version: "1.1.67",
      date: new Date().toISOString().split('T')[0],
      title: "Blindaje Integral de Calificaciones Docentes, Sincronización en la Nube y Resolución de Conflictos 409",
      items: [
        "Persistencia Fiable de Calificaciones: Corrección en la función de registro de notas para capturar dictámenes y evidencias antes del diálogo de confirmación parcial y escribir directamente sobre la entidad viva en memoria con guardado y sincronización inmediata a la nube.",
        "Resolución Definitiva de Conflictos HTTP 409: Eliminación de la contaminación de etiquetas de versión (ETag) durante la obtención de credenciales de coordinación, permitiendo a los docentes y coordinadores guardar notas y cambios sin bucles de rechazo.",
        "Fusión Inteligente Last-Write-Wins (LWW) en Notas: Sello de fecha y hora individual (updatedAt) en cada calificación por asignatura para que la sincronización en segundo plano respete siempre la nota más reciente y nunca sobreescriba una nueva nota con una versión anterior.",
        "Coherencia Bipartita Servidor-Partición: Sincronización bidireccional automática entre la tabla central de estado y las particiones individuales de empresa al registrar calificaciones, licencias o contratos, impidiendo que acciones de alumnos degraden los registros evaluativos del profesorado.",
        "Soporte Transaccional para Subsanación [↩ Subsanar]: Incorporación de la acción DOCENTE_REVIEW_DELIVERABLE en el servidor y preservación de los códigos PIN predeterminados del claustro docente."
      ],
      highlights: [
        { type: "DOCENTE", text: "Garantía total de guardado y persistencia en rúbricas y calificaciones parciales." },
        { type: "SINCRONIZACIÓN", text: "Erradicación de bucles de conflicto 409 y sobreescrituras en segundo plano." },
        { type: "SERVIDOR", text: "Blindaje de notas docentes frente a acciones concurrentes de startups." }
      ]
    },
    {
      version: "1.1.66",
      date: new Date().toISOString().split('T')[0],
      title: "Guía Rápida y Manual Exhaustivo del Claustro Docente, Matriz de 18 Entregables y Procedimientos de Aula",
      items: [
        "Manual Oficial del Claustro Docente: Rediseño completo de la guía de usuario docente ([❓ GUÍA]), estructurada en 3 niveles (Guía rápida de 3 minutos, fichas de calificación por materia y manual de procedimientos exhaustivo).",
        "Rutina de Aula en 3 Clics: Bienvenida docente actualizada con el protocolo ágil de evaluación (Asistente '¿Qué me toca hacer hoy?', radar de alertas 🟡 N y resolución de trámites).",
        "Fichas Específicas por Asignatura: Guía detallada con qué califica cada profesor (FYQ 25%, LYE 40%, LEN 15%, ECO 10%, MAT 5%, ING 5%), las fases y los pesos exactos de los 18 entregables oficiales.",
        "Guía de Subsanaciones [↩ Subsanar] y Aduanas B2B: Protocolo paso a paso para requerir correcciones en Google Docs y arbitraje del nuevo circuito B2B con blindaje anti-doble venta.",
        "Generador Maestro de Google Docs para Docentes: Nuevo script en tools/generate-teacher-manual-google-doc.gs para maquetar el manual del claustro en Google Docs listo para compartir o imprimir."
      ],
      highlights: [
        { type: "DOCENTE", text: "Nueva guía rápida de aula y manual exhaustivo específico para profesores en la app y Google Docs." },
        { type: "CURRICULAR", text: "Fichas paso a paso por materia con pesos oficiales (100% Acta General LOMLOE)." },
        { type: "ERGONOMÍA", text: "Acceso directo en 1 clic desde el manual a Rúbricas, Aduana, Contratos y Llavero Maestro." }
      ]
    },
    {
      version: "1.1.65",
      date: new Date().toISOString().split('T')[0],
      title: "Circuito B2B Técnico-Finanzas, Blindaje Visual de Evidencias e Indicadores de Entregas por Clase",
      items: [
        "Circuito B2B Técnico-Finanzas: El Dpto. Técnico propone la desinversión de piezas al Responsable Financiero indicando precio de venta sugerido y memoria técnica de excedente (DOC_7).",
        "Resolución Financiera de Ventas B2B: Finanzas puede aprobar y publicar la oferta en el mercado secundario o devolverla a Técnico mediante motivo tipificado y contraoferta de precio.",
        "Retirada de Oferta B2B por Finanzas: Botón para retirar ofertas activas de segunda mano si deciden conservar el material, reintegrándolo automáticamente al inventario del taller si no ha sido adquirido en Aduana.",
        "Indicadores Visuales de Entrega por Clase (🟡 N): Los botones de filtrado de clase en el panel de Rúbricas muestran badges pulsantes en tiempo real con el recuento de startups que tienen documentos listos pendientes de calificar.",
        "Blindaje Visual de Evidencias Adjuntas: Resuelto el estrechamiento a 0px de los títulos de documentos y el desbordamiento del botón [↩ Subsanar] en columnas compactas mediante un diseño en dos niveles envolventes."
      ],
      highlights: [
        { type: "B2B", text: "Circuito completo de gobernanza interna Técnico ➔ Finanzas para la venta y desinversión de piezas." },
        { type: "RETIRADA", text: "Retirada segura de ofertas B2B en 1 clic para Finanzas con reintegro al taller." },
        { type: "ERGONOMÍA", text: "Badges pulsantes 🟡 N en filtros de clase y corrección de maquetación en evidencias docentes." }
      ]
    },
    {
      version: "1.1.64",
      date: new Date().toISOString().split('T')[0],
      title: "Asistente Contextual Docente, Selector Visual por Clases, Cronograma de Fases y Rúbrica Ponderada Oficial",
      items: [
        "Asistente Contextual Docente ('¿Qué me toca hacer hoy?'): Monitor inteligente que identifica la asignatura del profesor y la fase activa de la misión, guiándole paso a paso sobre qué entregables evaluar y ofreciendo un botón de acción en 1 clic hacia la siguiente empresa pendiente.",
        "Guía Visual y Cronograma de las 5 Fases: Panel interactivo desplegable con el calendario de las Fases I a V (fechas y nombre oficial) y el desglose de criterios y pesos específicos evaluables para cada asignatura.",
        "Nuevo Selector Visual de Startups en Cascada: Sustitución del desplegable ciego por una cuadrícula interactiva con selector rápido por clase (A-F y TEST) y tarjetas de empresa con semáforos de estado (calificada, lista con entregas o sin entregas).",
        "Rúbrica Oficial de Lengua Castellana (LEN) y Notas de Prensa: Rebalanceo curricular con Producción Oral (50%), Dossier para Inversores (40% LEN) y Conjunto de Notas de Prensa DOC_15 (10% LEN), con visualizador directo de los 4 comunicados de prensa del CEO.",
        "Corrección de Porcentajes en Física y Química (FyQ): Eliminación de la duplicación de texto en los criterios de FyQ en el Dossier y modales, garantizando una visualización tipográfica limpia.",
        "Homogeneización de Flujos Oficiales B2B y Dpto. Técnico: Actualización del contrato F3-C03 (Wallapop PRO) a responsabilidad exclusiva del Técnico y alineación de las plantillas DOC_7 (Desinversión B2B) y DOC_15 (Notas de Prensa)."
      ],
      highlights: [
        { type: "DOCENTE", text: "Asistente '¿Qué me toca hacer hoy?' con guía paso a paso y salto directo en 1 clic a la empresa pendiente." },
        { type: "SELECTOR", text: "Cuadrícula visual de startups por clase con semáforos de estado de entrega y calificación." },
        { type: "CURRICULAR", text: "Pesos oficiales de Lengua (50/40/10), visualizador de Notas de Prensa DOC_15 y corrección del porcentaje en FyQ." }
      ]
    },
    {
      version: "1.1.63",
      date: new Date().toISOString().split('T')[0],
      title: "Transparencia Disciplinaria para Alumnado, Escala de Patrocinadores Fase I y Edición de Crónicas Oficiales",
      items: [
        "Ventanilla de Sanciones AEE para Alumnos: En Gobernanza, cualquier miembro de la empresa puede consultar el historial completo de expedientes disciplinarios de su startup con organismo sancionador, artículo infringido, dictamen exacto del docente y multa en €v.",
        "Cuadro Consultivo de Régimen Disciplinario: Desplegable oficial para alumnos con los 5 artículos normativos, incluyendo el desglose exacto de entregas tardías (Art. 12: <24h Leve -10 €v, 24-72h Moderada -100 €v, >72h Grave -200 €v) y definición constructiva de la memoria técnica (Art. 18).",
        "Escala Oficial de Premios de Patrocinio (Fase I): Exposición visual en Contratos de los 5 niveles posibles de inversor (Oro +500 €v, Plata +400 €v, Bronce +250 €v, Cobre +150 €v, Colaborador +100 €v), resaltando las ventajas en caja y la reducción de la factura de costes operativos.",
        "Edición de Crónicas Oficiales para Coordinación: Nuevo botón y modal para que el docente pueda editar el titular, cuerpo enriquecido, fase, clase y portada Nano Banana 3 de noticias oficiales ya publicadas sin tener que eliminarlas.",
        "Sincronización Cloud LWW con updatedAt: Conciliación optimista en tiempo real que asegura que las ediciones de noticias se propaguen al instante en todos los dispositivos de la misión."
      ],
      highlights: [
        { type: "ALUMNADO", text: "Visibilidad total del historial de sanciones y normativa disciplinaria AEE en Gobernanza." },
        { type: "PATROCINIOS", text: "Escaparate de premios de la Fase I con inyección en caja y reducción de la factura operativa." },
        { type: "DOCENTE", text: "Edición y actualización de Crónicas Oficiales y portadas Nano Banana 3 en el Tablón." }
      ]
    },
    {
      version: "1.1.62",
      date: new Date().toISOString().split('T')[0],
      title: "Generación y Descarga de Catálogo Oficial en PDF y CSV para Alumnado (Sin I+D)",
      items: [
        "Exportación Oficial a PDF Imprimible: Nueva herramienta institucional para Coordinación en la pestaña de Gestión Catálogo que genera un documento oficial A4 maquetado de alta legibilidad listo para imprimir o guardar en PDF.",
        "Filtrado Automático Sin I+D: Depuración inteligente que extrae exclusivamente componentes y precios oficiales de la misión, excluyendo solicitudes especiales, piezas exclusivas o materiales fuera de catálogo.",
        "Agrupación por Subsistemas Aeroespaciales: Organización estructurada por categorías canónicas (Estructura Principal, Propulsión, Aerodinámica, Sellado, etc.) con códigos de producto, procedencia y precios oficiales en €v.",
        "Exportación Complementaria en CSV: Descarga directa en formato de hoja de cálculo UTF-8 para presupuestos y balances en Google Sheets o Excel.",
        "Visor Seguro y Ahorro de Tinta: Diseño optimizado para consumo escolar con cabecera de la Agencia Espacial Escolar (AEE), cláusula normativa de compras y cajas de firma."
      ],
      highlights: [
        { type: "DOCENTE / TIC", text: "Generación de documento PDF oficial del catálogo para compartir con los alumnos en Drive/Classroom." },
        { type: "FILTRADO I+D", text: "Exclusión limpia de componentes a medida, mostrando solo referencias comerciales homologadas." },
        { type: "FORMATO", text: "Descarga dual en PDF imprimible A4 y en hoja de cálculo CSV con precios en €v actualizados." }
      ]
    },
    {
      version: "1.1.61",
      date: new Date().toISOString().split('T')[0],
      title: "Radar de Misión por Clases para Docentes y Formato Enriquecido en Noticias Oficiales",
      items: [
        "Radar de Misión por Clases: Nuevo monitor global superior en el panel docente (A-F y TEST) con indicadores en tiempo real de trámites aduaneros pendientes, volumen de entregas y empresas con saldo crítico (<300 €v).",
        "Sincronización Total de Filtros: Selección instantánea de clase a 1 clic que filtra coordinadamente Rúbricas y Actas (100%), Aduana, Contratos Comerciales y Llavero Maestro.",
        "Acción Rápida de Evaluación: Acceso directo desde la tabla de control financiero a la calificación y rúbricas de cada empresa.",
        "Formato Enriquecido en Noticias Oficiales: Barra de herramientas tipográfica con soporte para negrita (**texto**), cursiva (*texto*), saltos de párrafo y listas con viñetas en crónicas y notas de coordinación.",
        "Blindaje y Sanitización XSS: Renderizado seguro bajo directrices Zero-Text que preserva la seguridad del alumnado y la ergonomía de lectura."
      ],
      highlights: [
        { type: "DOCENTE", text: "Radar de Misión por Clases para supervisión instantánea de aduanas, finanzas y entregas de 30 empresas." },
        { type: "NOTICIAS", text: "Editor con formato enriquecido (negrita, cursiva, párrafos y viñetas) para crónicas oficiales." },
        { type: "ERGONOMÍA", text: "Filtrado unificado en 1 clic y botón directo de evaluación por empresa." }
      ]
    },
    {
      version: "1.1.60",
      date: new Date().toISOString().split('T')[0],
      title: "Blindaje Antiduplicados en Mercado B2B, Resolución en Aduana Docente y Crónicas Oficiales con Nano Banana 3",
      items: [
        "Blindaje Transaccional B2B: Escudo anti-doble compra que retiene la oferta al primer clic e impide adquisiciones concurrentes o duplicadas de piezas únicas en el Mercado Secundario.",
        "Resolución y Reembolso Automático en Aduana: Al aprobar una compraventa en la Aduana Docente, cualquier solicitud competidora o duplicada se cancela de inmediato reembolsando el 100% de los fondos en el Ledger contable del comprador.",
        "Persistencia Anti-Resurrección en Nube: Refuerzo del algoritmo de fusión de datos en state.js para respetar ofertas vendidas o en trámite aduanero, garantizando que no reaparezcan en venta tras sincronización.",
        "Crónicas Oficiales de la Misión AEE con Nano Banana 3: Módulo editorial exclusivo para Coordinación Docente en el Tablón de Noticias con soporte para subir imágenes generadas con IA, optimización y compresión ligera en el navegador (WebP/JPEG), y visor ampliado.",
        "Ilustración de Notas de Prensa (CEO): Capacidad del Claustro para adjuntar portadas generadas con Nano Banana 3 y apuntes editoriales a los comunicados oficiales (DOC_15) de las startups."
      ],
      highlights: [
        { type: "MERCADO B2B", text: "Blindaje de stock único y cancelación con reembolso automático de duplicados en Aduana." },
        { type: "IA // NANO BANANA 3", text: "Publicación de crónicas oficiales y portadas generadas con IA en el Tablón de Noticias." },
        { type: "DOCENTE", text: "Herramienta editorial para enriquecer la narrativa y visibilizar los hitos del proyecto." }
      ]
    },
    {
      version: "1.1.59",
      date: new Date().toISOString().split('T')[0],
      title: "Optimización de Despliegue Secuencial, Estrategia Network-First en Service Worker y Validación Robusta de Entregables",
      items: [
        "Despliegue Secuencial CDMON: Reordenación de tools/deploy-cdmon.mjs asegurando que todo el código JS, CSS y PHP se transfiera antes de actualizar index.html y sw.js, erradicando desincronizaciones en actualizaciones en caliente.",
        "Service Worker Network-First: Actualización de sw.js a estrategia de Red Primero con respaldo en caché, garantizando que el navegador siempre cargue la última versión sin requerir limpiezas manuales de datos.",
        "Validación Estricta de Informe Técnico Preliminar: Exigencia combinada de estado DELIVERED_TO_TEACHER y enlace Drive válido (driveUrl) para el desbloqueo de la Licencia de Vuelo AESA (DOC_14), evitando inconsistencias en empresas preexistentes.",
        "Purga de Caché v1.1.59: Registro de nuevo scope de caché para asegurar que todos los clientes reciban de inmediato los bloqueos temporales de notas de prensa y licencias de vuelo."
      ],
      highlights: [
        { type: "DEPLOY", text: "Despliegue atómico con subida de index.html y sw.js al final del pipeline." },
        { type: "SERVICE WORKER", text: "Estrategia Network-First con sincronización en tiempo real." },
        { type: "ROBUSTEZ", text: "Verificación de enlace Drive en entregables para desbloqueo de Licencia AESA." }
      ]
    },
    {
      version: "1.1.58",
      date: new Date().toISOString().split('T')[0],
      title: "Bloqueo Temporal de Notas de Prensa hasta Cierre de Fase y Habilitación de Licencia AESA por Informe Preliminar",
      items: [
        "Bloqueo Temporal de Notas de Prensa (DOC_15): Las notas de prensa corporativas del CEO permanecen bloqueadas e inaccesibles hasta la fecha oficial de cierre de cada fase (15/12 para Fase I, 15/02 para Fase II, 31/03 para Fase III y 23/04 para Fase IV), disponiendo de 7 días de cortesía para su redacción y publicación.",
        "Habilitación Condicionada de Licencia de Vuelo AESA (DOC_14): El trámite y pago de la tasa administrativa de 50 €v queda estrictamente condicionado a la entrega formal previa del 'Informe Técnico Preliminar, Boceto y Foto' (preliminaryReport) al Claustro Docente.",
        "Guía Visual en Sala de Mando del CEO: Indicador dinámico que alerta al CEO si el Informe Preliminar está pendiente de entrega por el Técnico o si se encuentra en su bandeja de visado pendiente de aprobación.",
        "Modo Sandbox Completo (TEST-0000): La empresa de pruebas y el perfil docente mantienen desbloqueadas tanto las Notas de Prensa como la Licencia AESA con distintivo visual para auditoría inmediata.",
        "Filtro de Fase IV en Tablón de Noticias: Incorporación del botón de filtro para Fase IV en el Tablón de Noticias de la Misión."
      ],
      highlights: [
        { type: "PRENSA", text: "Notas de prensa bloqueadas hasta el día de cierre oficial de cada fase." },
        { type: "AESA", text: "Licencia de vuelo vinculada a la entrega del Informe Técnico Preliminar." },
        { type: "SANDBOX", text: "Acceso total de pruebas garantizado para TEST-0000 y docentes." }
      ]
    },
    {
      version: "1.1.57",
      date: new Date().toISOString().split('T')[0],
      title: "Protección Anti-Spoilers en Contratos y Unificación Táctica de Entregables & Dossier",
      items: [
        "Ocultación Anti-Spoilers en Contratos Comerciales: Las licitaciones corporativas y las subpestañas por fase permanecen clasificadas e invisibles hasta la fecha oficial de activación de cada fase (11/11/2026 para Fase I y apertura respectiva para Fases II, III y IV).",
        "Banner Clasificado Informativo: Antes de la apertura oficial de Fase I (11/11/2026), los alumnos ven un panel táctico de seguridad indicando la fecha exacta de apertura sin revelar detalles previos.",
        "Soporte Permanente para Sandbox y Claustro: La empresa de pruebas TEST-0000 y el perfil Docente mantienen acceso completo e inmediato a las 4 fases y a los 24 contratos para auditoría y ensayos.",
        "Unificación Ergonómica de 'Entregables & Dossier': Integración del Dossier académico en la pestaña '📤 Entregables & Dossier' estructurada en 3 subpestañas tácticas ('Gestión de Entregables', 'Calificaciones & Rúbricas 100%' y 'Cronograma Oficial'), descongestionando la barra superior.",
        "Preservación de Vistas Docentes: El Claustro Docente conserva su pestaña directa 'Inspeccionar Dossiers' para auditar y calificar con comodidad las 6 clases del centro."
      ],
      highlights: [
        { type: "ANTI-SPOILER", text: "Licitaciones ocultas hasta el inicio oficial de cada fase (11/11/2026 para Fase I)." },
        { type: "SANDBOX", text: "Acceso total desbloqueado para empresa de pruebas TEST-0000 y claustro docente." },
        { type: "ERGONOMÍA", text: "Unificación de Dossier dentro de 'Entregables & Dossier' con 3 subpestañas tácticas." }
      ]
    },
    {
      version: "1.1.56",
      date: new Date().toISOString().split('T')[0],
      title: "Desbloqueo de Navegación en Contratos & Patrocinios, Restauración de Finanzas & ECO y Blindaje Ergonómico de Botones",
      items: [
        "Desbloqueo de Pestaña '🤝 Contratos & Patrocinios': Incorporación de 'contracts' a la lista blanca (roleAllowedMap) de todos los perfiles de alumno (CEO, Técnico, Finanzas, Marketing, Operaciones e IA, y Auxiliar), permitiendo la navegación fluida sin rebote.",
        "Restauración del Panel '💰 Finanzas & ECO': Subsanación de la variable isFinanzas en viewFinance(), permitiendo al departamento financiero acceder a su terminal contable y registrar los Balances de Cierre por Fase sin interrupciones.",
        "Blindaje Universal de Botones (Regla CSS Flexbox): Ajuste en las reglas globales de contención tipográfica de index.html excluyendo los botones y tabs de min-width: 0 y asignando flex-shrink: 0 por defecto, impidiendo que textos con nowrap se salgan de sus contenedores.",
        "Ergonomía Táctil en Cabeceras de Acción: Alineación con min-w-0 flex-1 y shrink-0 w-full sm:w-auto en los botones '🔧 Ir a Taller y BOM ➔', '📤 Gestionar en Mis Entregables ➔', '📡 Seguimiento Completo de Órdenes ↗', '+ Solicitar Material I+D', '+ Registrar Nueva Acta' y 'Ver Mis Entregables ➔'.",
        "Ampliación del Tablón de Noticias a 6 Clases (A-F y TEST): Inclusión de todas las cohortes del centro y armonización del contador de notas de prensa oficiales publicadas."
      ],
      highlights: [
        { type: "CONTRATOS", text: "Navegación directa y fluida a la pestaña de Contratos & Patrocinios para todos los roles." },
        { type: "FINANZAS", text: "Acceso inmediato al panel Finanzas & ECO y balances por fase restaurado." },
        { type: "UI/UX", text: "Eliminado el desbordamiento de texto en botones con blindaje flexbox universal." }
      ]
    },
    {
      version: "1.1.55",
      date: new Date().toISOString().split('T')[0],
      title: "Módulo Oficial de Contratos Comerciales y Misiones del CEO, Empresa Maestra Sandbox y Liquidación Docente en Ledger",
      items: [
        "Catálogo Oficial de 24 Contratos Comerciales (Fases I a IV): 6 licitaciones estratégicas por fase emitidas por corporaciones aeroespaciales y medios internacionales (Siemens Energy, PLD Space, Airbus, Microsoft Azure, Financial Times, Hispasat, GMV, DJI, SAP, Dassault, MIT Tech Review, Aernnova, BBVA Spark, Wallapop PRO, Wayra, Meta/Google, WSJ, BASF, KPMG/PwC, Kibo Ventures, AWS, Apple y NYT).",
        "Ventana Oficial de Selección y Bloqueo Inmutable: ventana de 3 días lectivos por fase (Fase I abierta del 11/11 al 13/11/2026; Fases II, III y IV en los primeros 3 días de cada fase). Compromiso vinculante y congelado tras la firma del CEO.",
        "Empresa Maestra Ficticia Sandbox (TEST-0000): startup de pruebas 'MARS-X SANDBOX (PRUEBAS)' asignada a Clase TEST con contratos desbloqueados permanentemente en las 4 fases para ensayos y auditoría de tesorería sin alterar clasificaciones.",
        "Doble Visibilidad Alumnos: nueva pestaña '🤝 Contratos & Patrocinios' con visualización del Patrocinador Oficial y licitaciones (con firma exclusiva para CEO y modo consulta para resto de departamentos), además de Banner Táctico activo en Dossier y Finanzas.",
        "Panel Docente de Auditoría de Contratos: gestión integral con filtros rápidos para las 6 clases del centro (A, B, C, D, E, F y TEST) y selector de fase con dictamen tipificado 100% Zero-Text.",
        "Liquidación Automática en el Libro Mayor ([CONTRATO_COMERCIAL]): inyección inmediata de abono (+€v) por cumplimiento o cargo extraordinario (-€v) por incumplimiento, con soporte oficial de Números Rojos / Deuda Corporativa en el Balance de Situación.",
        "Soporte de Prensa Fase IV: habilitación de la Nota de Prensa oficial para el cierre de Fase IV (23/04/2027 + 7 días extra de cortesía hasta el 30/04/2027)."
      ],
      highlights: [
        { type: "CONTRATOS", text: "24 contratos corporativos oficiales con recompensas y penalizaciones automáticas." },
        { type: "SANDBOX", text: "Empresa de pruebas TEST-0000 con contratos abiertos desde el primer día." },
        { type: "DOCENTE", text: "Auditoría en 1 clic para 6 clases (A-F y TEST) con liquidación en Ledger." },
        { type: "FINANZAS", text: "Contabilidad de Deuda Corporativa y números rojos ante penalizaciones." }
      ]
    },
    {
      version: "1.1.54",
      date: new Date().toISOString().split('T')[0],
      title: "Actas de Dirección Zero-Text, Balances Contables por Fase, Cortesía de 7 Días en Prensa y Fix Visual en Modificación Estatutaria",
      items: [
        "Blindaje Zero-Text en Actas de Comité de Dirección (DOC_16): erradicación total de cajas de texto libre en Gobernanza, reemplazándolas por catálogo cerrado de sesiones ordinarias y extraordinarias por fase.",
        "Blindaje Zero-Text y corrección de diseño en Modificación Estatutaria: eliminación de desbordamientos de botón en pantallas medianas y móviles, canalizando la propuesta exclusivamente por plantilla oficial DOC_1 en Google Drive.",
        "Extensión del plazo para Notas de Prensa Corporativas (DOC_15): margen adicional de 7 días naturales tras el corte de cada fase (Fase I hasta 22/12/2026, Fase II hasta 22/02/2027 y Fase III hasta 07/04/2027) para sincronizar datos reales.",
        "Módulo de Balances Contables de Cierre de Fase en Finanzas: panel de supervisión y registro del balance para Fases I a IV con dictamen contable tipificado y enlace oficial DOC_17 en Google Drive.",
        "Integración de telemetría financiera en la Sala de Mando del CEO: visibilidad inmediata del balance emitido por Finanzas al preparar la nota de prensa de cada fase."
      ],
      highlights: [
        { type: "ZERO-TEXT", text: "Actas de Comité con selector tipificado de sesiones cerradas y enlace oficial Drive." },
        { type: "UI/UX", text: "Diseño responsive corregido en Modificación Estatutaria sin desbordamiento de botón." },
        { type: "PRENSA", text: "Ventana de 7 días de cortesía tras cada cierre de fase para redacción corporativa." },
        { type: "FINANZAS", text: "Balances Contables de Cierre (DOC_17) para Fases I a IV con dictámenes tipificados." }
      ]
    },
    {
      version: "1.1.53",
      date: new Date().toISOString().split('T')[0],
      title: "Traspaso de Matemáticas a Operaciones, Circuito I+D con Visado CEO, Licencia AESA Gatekeeper, Tablón de Noticias y Modificación Estatutaria",
      items: [
        "Reasignación curricular oficial de los 4 entregables de Matemáticas (Goniómetro, Distancia Fija, 2 Puntos y Comparativo Final) al departamento de Operaciones e IA (OPERACIONES_IA).",
        "Circuito de Solicitudes Especiales de Material I+D: las peticiones fuera de catálogo del Técnico son revisadas y visadas por el CEO antes de elevarse a Coordinación Docente con notificación automática.",
        "Unificación ergonómica a botón único de acceso a plantillas de Google Docs en formato /copy directo, eliminando botones redundantes de clonación.",
        "Gatekeeper funcional de Licencia de Lanzamiento AESA (DOC_14): bloqueo preventivo de ensayos en el Banco de Pruebas de Fase II hasta su tramitación por el CEO (tasa de 50 €v) y validación por Claustro Docente.",
        "Notas de Prensa Corporativas de Cierre de Fase (DOC_15) con fechas de corte y estructura obligatoria, y despliegue del nuevo Tablón de Noticias con filtros por clase y fase.",
        "Diario de Reuniones de Departamento // Actas de Comité de Dirección (DOC_16) integrado en Gobernanza para registro recurrente de acuerdos.",
        "Modificación Estatutaria de Razón Social en Gobernanza: trámite exclusivo para CEO con justificación estratégica tipificada y cargo inmediato de tasa mercantil de 50 €v en el Libro Mayor.",
        "Actualización integral del Protocolo de Privacidad y Blindaje RGPD (Art. 13 RGPD / Art. 7 LOPDGDD para menores en entornos educativos, Zero-PII, Zero-Text libre y sin cookies de rastreo)."
      ],
      highlights: [
        { type: "MATEMÁTICAS", text: "Traspaso curricular de los 4 hitos de Matemáticas a Operaciones e IA." },
        { type: "I+D // CEO", text: "Visado previo del CEO para materiales fuera de catálogo antes de Coordinación." },
        { type: "AESA", text: "Gatekeeper de Licencia de Vuelo DOC_14 con tasa de 50 €v y validación docente." },
        { type: "PRENSA", text: "Tablón Oficial de Noticias con notas de prensa corporativas de corte de fase." },
        { type: "GOBERNANZA", text: "Modificación Estatutaria con tasa mercantil de 50 €v y Actas de Comité DOC_16." },
        { type: "RGPD", text: "Blindaje de privacidad escolar por capas, Zero-PII y Cero Cookies." }
      ]
    },
    {
      version: "1.1.52",
      date: new Date().toISOString().split('T')[0],
      title: "Píldoras de Categoría en Catálogo B2C, HUD Móvil Compacto, Empty States Tácticos, Contador en Archivo Docente y Guía 'Misión en 3 Minutos'",
      items: [
        "Barra de píldoras táctiles por categoría en el Catálogo Aeroespacial (B2C) con recuento dinámico de artículos por sección (Todas, Propulsión, Reactivos, Estructura, etc.) y filtrado inmediato.",
        "Telemetría compacta del HUD en dispositivos móviles: indicador de estado D1 optimizado con orbe pulsante que preserva el espacio horizontal y evita saltos de línea con el saldo en €v.",
        "Estados vacíos (Empty States) tácticos y guiados en Banco de Pruebas I+D y Bóveda de Órdenes, eliminando pantallas muertas e indicando al alumno qué acción realizar.",
        "Filtro rápido 'Solo Incompletos' y contador global de entregables recibidos en el Archivo Documental Central de Coordinación Docente.",
        "Rediseño pedagógico de la Guía de Roles por @guide-simplifier: 'Misión en 3 Minutos' con checklist de entrada, tarjeta de dependencias en equipo y acceso directo a plantillas Google Docs."
      ],
      highlights: [
        { type: "CATÁLOGO", text: "Barra deslizante de píldoras de categoría con recuento de piezas para filtrado en un clic." },
        { type: "MÓVIL", text: "HUD ultra-compacto con orbe de telemetría D1 para pantallas estrechas." },
        { type: "DOCENTE", text: "Archivo Documental con contador de entregables y filtro rápido de empresas pendientes." },
        { type: "GUÍA", text: "Estructura 'Misión en 3 Minutos', mapa de equipo y enlaces a plantillas Google Docs." }
      ]
    },
    {
      version: "1.1.51",
      date: new Date().toISOString().split('T')[0],
      title: "Plantillas Integradas en Entregables, Bandeja de Visado CEO, Banco I+D con Solicitud Oficial, Llavero Maestro Filtrable y 5 Fases Oficiales",
      items: [
        "Acceso directo y dual a plantillas de entregables (Ver Plantilla y Hacer Copia en Google Drive) para todos los roles, con persistencia y sincronización garantizada para el profesorado.",
        "Reordenación de navegación del Técnico: apertura directa en SUPER-MARSKET, seguido de Taller, Seguimiento de Órdenes, Banco I+D, Trámites, Mis Entregables y Dossier.",
        "Solicitud de material I+D trasladada al Banco de I+D con plantilla oficial para clonar (DOC_13) y circuito de resolución con Google Doc de dictamen docente.",
        "Bandeja de Visado Ejecutivo en la Sala de Mando del CEO con circuito de aprobación y devolución justificada con observaciones en Google Drive.",
        "Filtro rápido por clases (Clase A, Clase B, Todas) en el Llavero Maestro y panel de control de 30 empresas con scroll optimizado.",
        "Purga persistente de buzón y notificaciones mediante registro de eliminados (tombstones) que previene la reaparición tras la sincronización con la nube.",
        "Actualización oficial de las 5 Fases del proyecto, fechas de inicio y entrega de los 18 entregables curriculares y cierre con el Concurso Final (Fase V)."
      ],
      highlights: [
        { type: "ENTREGABLES", text: "Botones duales de plantilla oficial y clonación inmediata en Google Drive para todos los roles." },
        { type: "TÉCNICO", text: "Nueva secuencia ergonómica de pestañas con SUPER-MARSKET en primer lugar y Banco de I+D potenciado." },
        { type: "CEO", text: "Bandeja de Visado Ejecutivo en Sala de Mando con flujo de devolución documentado." },
        { type: "DOCENTE", text: "Llavero Maestro con selector por clase para gestión fluida de 30 empresas y purga real de buzón." },
        { type: "FASES", text: "Estructura oficial de 5 Fases con Concurso Final el 19/05/2027 y fechas calibradas de los 18 entregables." }
      ]
    },
    {
      version: "1.1.50",
      date: new Date().toISOString().split('T')[0],
      title: "Cronograma Integrado en Dossier, Pestaña Fija SUPER-MARSKET para Técnico y Aterrizaje Coherente por Rol",
      items: [
        "Nueva sub-pestaña '📅 Cronograma' en '📋 Dossier': reúne la hoja de ruta curricular completa al nivel de Evaluación Continua y Bóveda de Entregables, ordenada por Fases I a IV con insignias visibles.",
        "Despeje integral de '📡 Seguimiento de Órdenes': retirada del acordeón de cronograma para centrar la vista en KPIs de operaciones y trazabilidad de pedidos.",
        "Botón de navegación permanente '🛒 SUPER-MARSKET' para el rol Técnico: acceso garantizado tanto al Catálogo Oficial (B2C) como al Mercado Secundario (B2B).",
        "Globo interactivo de carrito pendiente ('badge-market'): alerta en tiempo real en la barra de navegación del Técnico cuando tiene componentes en el carrito pendientes de cursar.",
        "Aterrizaje coherente al iniciar sesión: cada rol entra de forma natural a su primera pestaña departamental de la izquierda (CEO a Sala de Mando, Finanzas a Finanzas & ECO, Técnico a Banco I+D, etc.)."
      ],
      highlights: [
        { type: "DOSSIER", text: "3ª sub-pestaña '📅 Cronograma' con insignias y ordenación por Fases I a IV." },
        { type: "ÓRDENES", text: "Vista '📡 Seguimiento de Órdenes' optimizada y directa para máxima claridad operativa." },
        { type: "TÉCNICO", text: "Botón permanente '🛒 SUPER-MARSKET' con globo de aviso de artículos en carrito." },
        { type: "ACCESIBILIDAD", text: "Aterrizaje al login unificado en el primer botón departamental para todos los roles." }
      ]
    },
    {
      version: "1.1.49",
      date: new Date().toISOString().split('T')[0],
      title: "Asignación Dinámica de Fases en Cronograma Maestro, Dossier Reorganizado al Cierre y Blindaje de Costes Reales",
      items: [
        "Modal selector de fase curricular en cada hito del Cronograma Maestro de Coordinación: botón táctil interactivo para reasignar dinámicamente entregables entre las Fases I, II, III y IV con sincronización en la nube.",
        "Erradicación definitiva de referencias a meses de calendario en Dossier, Mis Entregables y Cronograma Maestro, sustituyéndolas por una organización pedagógica 100% basada en Fases curriculares.",
        "Agrupación y ordenación dinámica por Fase asignada en todas las vistas corporativas (Dossier Académico y Mis Entregables) y docentes.",
        "Renombrado oficial del botón de navegación a '📋 Dossier' y reubicación al último lugar en la barra de pestañas para todos los roles departamentales (tras Mis Entregables).",
        "Retirada del Coste Real Físico (€) en las vistas de los alumnos (Finanzas, Seguimiento de Órdenes, Banco I+D y panel de inspección), preservando la concentración formativa en la tesorería virtual (€v).",
        "Modal interactivo de auditoría de compras físicas (ui.modalRealSpend) en el Panel Docente: acceso con un clic en la columna 'Físico(€)' al desglose de componentes, comercios, importes y tickets vinculados a Google Drive.",
        "Notificaciones financieras limpias: las ejecuciones de taller notifican a Finanzas exclusivamente el descuento del importe virtual en el Libro Mayor."
      ],
      highlights: [
        { type: "CRONOGRAMA", text: "Asignación táctil y dinámica de Fase (I a IV) en cada entregable del Cronograma Maestro." },
        { type: "PEDAGOGÍA", text: "Eliminación de meses de calendario y ordenación dinámica por fases curriculares." },
        { type: "NAVEGACIÓN", text: "Botón '📋 Dossier' reubicado al final de la barra de herramientas para todos los roles." },
        { type: "FINANZAS", text: "Costes reales físicos (€) reservados exclusivamente a auditoría docente vía modal de compras." }
      ]
    },
    {
      version: "1.1.48",
      date: new Date().toISOString().split('T')[0],
      title: "Arquitectura Departamental de 5 Botones, Pestaña Universal de Seguimiento de Órdenes, Control de Fases y UX Guiada de Entregables",
      items: [
        "Nueva barra de navegación por rol estructurada en 5 botones (6 para Técnico): accesos directos y fluidos para CEO (Sala de Mando), Técnico (Banco I+D y Taller), Finanzas, Operaciones IA, Marketing y Auxiliar.",
        "Descongestión integral de módulos: eliminación de bloques de entregables incrustados en Banco I+D, Finanzas, Bitácora IA y Marca, centralizándolos en 'Mis Entregables'.",
        "Pestaña universal 'Seguimiento de Órdenes' accesible a todos los roles, con 3 vistas unificadas (En Proceso, Completadas, Denegadas), permisos de aprobación para CEO y Finanzas y modo seguimiento para los demás.",
        "Ergonomía UX guiada en 'Mis Entregables': resumen superior con contadores, filtros por Fase (I a IV) y Estado, Stepper visual interactivo de 4 pasos por entregable y banners destacados de correcciones con enlace Drive.",
        "Control Rápido de Fases (I-IV) en el Cronograma Maestro del Panel Docente con desbloqueo y bloqueo en un clic, y reorganización dinámica del Dossier en 4 fases curriculares.",
        "Blindaje de Hoja de Taller (DOC_10): soporte oficial de CEO_REVISION, preservación de enlaces de devolución y corrección en Drive, y reenvío técnico continuo.",
        "Telemetría atómica por rol en SQLite y D1, fusión Math.max de sesiones y soporte para AUXILIAR en la matriz de conexiones del Claustro Docente.",
        "Globos inteligentes (badges) en la barra de navegación para Mis Entregables, Taller y Seguimiento de Órdenes."
      ],
      highlights: [
        { type: "ARQUITECTURA", text: "Navegación limpia y descongestionada: 5 botones por rol (6 para Técnico) y Seguimiento de Órdenes universal." },
        { type: "PEDAGOGÍA", text: "Fases I a IV: control docente centralizado del cronograma y visualización curricular por fases en Dossier y Entregables." },
        { type: "ERGONOMÍA", text: "Stepper visual de 4 pasos y banner de correcciones en 'Mis Entregables' para máxima claridad del alumno." },
        { type: "TELEMETRÍA", text: "Registro atómico en base de datos de inicios de sesión departamentales incluyendo AUXILIAR." }
      ]
    },
    {
      version: "1.1.47",
      date: new Date().toISOString().split('T')[0],
      title: "Habilitación Universal de Declaración de IA y Modal Oficial para Todos los Roles Departamentales",
      items: [
        "Apertura directa del modal oficial de Declaración de IA desde el botón de cabecera [ 🤖 IA ] para todos los roles (CEO, Técnico, Finanzas, Marketing, Operaciones y Auxiliar).",
        "Enlace automático con la plantilla oficial Google Docs DOC_4_BITACORA_IA y selector tipificado de proveedores de IA autorizados.",
        "Validación estricta de enlace Google Docs/Drive con permisos de lectura compartidos antes de registrar el prompt.",
        "Enrutamiento contextual del flujo: auto-aprobación inmediata para Operaciones e IA, y envío con notificación y estado pendiente para el resto de departamentos.",
        "Alineación visual del modal con la estética Cyberpunk oficial de MARS-KET OS y target táctil >= 44px."
      ],
      highlights: [
        { type: "CRÍTICO", text: "Acceso Universal a IA: todos los miembros de la empresa pueden declarar prompts y bitácoras de IA sin bloqueos de navegación." },
        { type: "DOCS", text: "Plantilla Oficial DOC_4: acceso directo al modelo de Google Docs con copia guiada." },
        { type: "TRAZABILIDAD", text: "Validación Ética: Operaciones e IA recibe alertas y visados pendientes en su panel de Bitácora." }
      ]
    },
    {
      version: "1.1.46",
      date: new Date().toISOString().split('T')[0],
      title: "Blindaje Atómico de Códigos de Empresa y PINs en CDMON, Saneamiento de Caché HTTP y Sincronización Llavero Maestro",
      items: [
        "Inmutabilidad absoluta de Códigos de Empresa y PINs departamentales modificados por Coordinación: eliminación de mutaciones por reconciliación o migración local.",
        "Auto-reparación determinista y persistente en SQLite de Códigos y PINs en /api/admin/credentials, con supresión de falsos positivos 'PROTECTED'.",
        "Control optimista estricto con versionado ETag sincronizado para evitar sobreescritura por sondeo reactivo de fondo.",
        "Corrección de pestaña activa en renderAdminStartups y pre-declaración de banderas de hidratación en Object.seal(state).",
        "Invalidación completa de Service Worker y caché HTTP de Apache (.htaccess) para garantizar ejecución de scripts actualizados en producción."
      ],
      highlights: [
        { type: "CRÍTICO", text: "Estabilidad Total en Aula: códigos de empresa y PINs no vuelven a mutar tras la asignación por Coordinación." },
        { type: "PERSISTENCIA", text: "Sincronización Bidireccional SQLite: credenciales respaldadas atómicamente en el backend CDMON." },
        { type: "CACHE_BUSTER", text: "Cero Caché Obsoleta: actualización transparente y obligatoria de scripts del cliente y Service Worker." }
      ]
    },
    {
      version: "1.1.45",
      date: new Date().toISOString().split('T')[0],
      title: "Blindaje Definitivo de Códigos de Empresa, PINs Departamentales y Sincronización Llavero Maestro",
      items: [
        "Erradicación de la generación aleatoria de Códigos de Empresa y PINs en migraciones locales: las credenciales asignadas son estables y permanentes.",
        "Sincronización bidireccional prioritaria del Llavero Maestro con el almacenamiento atómico D1/SQLite para roles de Coordinación (COORD_*).",
        "Unificación de claves de cifrado y aislamiento de particiones entre la tabla de estado global y company_state.",
        "Preservación inmutable de credenciales en exportación de carnets físicos de aula (PDF) y descarga de llavero CSV."
      ],
      highlights: [
        { type: "CRÍTICO", text: "Blindaje de Códigos de Empresa: estabilidad total en códigos de acceso para alumnos de secundaria sin mutaciones aleatorias." },
        { type: "SEGURIDAD", text: "Sincronización Segura D1: hidratación inmediata de credenciales para Coordinación Docente preservando Zero-Trust para alumnos." },
        { type: "CONCURRENCIA", text: "Protección de Particiones: las acciones de aula de los alumnos no pueden sobrescribir credenciales modificadas por el Claustro." }
      ]
    },
    {
      version: "1.1.44",
      date: new Date().toISOString().split('T')[0],
      title: "Ocultación Global de Bloqueados, Pestaña Campañas MKT, 5ª Pestaña Taller Técnico y Guía de Incidencias",
      items: [
        "Ocultación global reactiva de entregables con fecha de apertura futura aún no entregados para perfiles de alumno en todos los departamentos, Dossier y Cronograma Maestro.",
        "Reestructuración de navegación en Marketing: nueva pestaña independiente '📢 Campañas' (catálogo de paquetes publicitarios e historial DOC_12 con workflow) y desvinculación de SUPERMARS-KET.",
        "5ª Pestaña exclusiva '🔧 Taller' para el rol Técnico: escandallo BOM, inventario físico, venta B2B y panel de Hoja de Taller (DOC_10) con workflow en 4 fases.",
        "Guía operativa contextual y campo obligatorio de enlace a Google Drive en la devolución de Hoja de Taller por incidencias de montaje por el Operario.",
        "Depuración definitiva del documento DOC_8_CONTROL_AERO de plantillas oficiales y vistas de logística."
      ],
      highlights: [
        { type: "ENTREGABLES", text: "Ocultación limpia y automática de entregables bloqueados según fecha de apertura docente." },
        { type: "MARKETING", text: "Pestaña dedicada '📢 Campañas' para contratación de paquetes publicitarios y publicación de acciones DOC_12." },
        { type: "TÉCNICO", text: "5ª Pestaña '🔧 Taller' con control total de piezas BOM, excedentes B2B y ciclo de vida de Hoja de Taller." },
        { type: "TALLER", text: "Informe obligatorio de incidencias en Google Docs para devoluciones de taller físico por Operaciones." }
      ]
    },
    {
      version: "1.1.43",
      date: new Date().toISOString().split('T')[0],
      title: "Trazabilidad de Flujo Interdepartamental, Panel Técnico I+D y Optimización de Guías de Usuario",
      items: [
        "Modal de Guía: Exclusión estricta del perfil Docente para cuentas de alumno y flexibilización de selector de roles en cuadrícula fluida.",
        "Panel de Seguimiento Técnico I+D (tech-orders-tracking-panel): Visualización de estado en 3 fases, enlace a DOC_9 y desglose de imputación real (€) de taller.",
        "Acceso directo [📡 Mis Órdenes] en Catálogo B2C hacia la terminal técnica.",
        "Panel de Seguimiento Logístico de Taller (ops-orders-tracking-panel): 3 pestañas operativas (Listas para Ensamble, En Cola Finanzas, Historial).",
        "Trazabilidad gráfica renderWorkflowTracker transversal en Órdenes de I+D, Paquetes de Marketing, Acciones Publicitarias y Hoja de Taller."
      ],
      highlights: [
        { type: "FLUJO_CRUZADO", text: "Trazabilidad end-to-end de órdenes y entregables con componentes visuales de progreso entre departamentos." },
        { type: "UI_UX", text: "Mejora ergonómica del modal de guía y acceso rápido desde el catálogo a órdenes activas." }
      ]
    },
    {
      version: "1.1.42",
      date: new Date().toISOString().split('T')[0],
      title: "Optimización de Branding, Presencia Visual de Logotipos y Sello Institucional Miravalles-El Redín",
      items: [
        "Ampliación del logo corporativo en la Pantalla de Acceso (Paso 1: Código de Empresa y Paso 2: Terminal PIN).",
        "Rediseño del Pie de Página Global (#hud-footer): Isotipo centrado con halo cyan y jerarquía tipográfica premium.",
        "Actualización de denominación institucional a Miravalles-El Redín Simulación Académica (2026-2027)."
      ],
      highlights: [
        { type: "BRANDING", text: "Mayor protagonismo visual de logo.png en pasarela de acceso y pie de página." },
        { type: "INSTITUCIONAL", text: "Identidad formal Miravalles-El Redín Simulación Académica en todas las vistas." }
      ]
    },
    {
      version: "1.1.41",
      date: new Date().toISOString().split('T')[0],
      title: "Simplificación Operativa de Guías, Enrutamiento de Notificaciones y Gabinete de Crisis AEE",
      items: [
        "Simplificación de la Guía de Usuario: erradicación del formato tutorial 'Paso a Paso' y de los 'Protocolos Maestros' para ofrecer una ficha operativa directa por rol.",
        "Corrección integral del enrutamiento de notificaciones [👁️ Ver Notificación ➔]: resolución contextual de vistas, filtros por departamento y scroll a elementos ancla.",
        "Espacio oficial de Comunicado de Crisis para el CEO: integración del modelo DOC_3_COMUNICADO_SANCION, campo obligatorio de enlace Google Drive y difusión en Gobernanza.",
        "Persistencia de Resoluciones Ejecutivas de Crisis en D1 y reconciliación atómica en state.mergeData."
      ],
      highlights: [
        { type: "NUEVO", text: "Fichas operativas directas por puesto de trabajo y erradicación de pasos tutoriales redundantes." },
        { type: "MEJORA", text: "Enrutamiento inteligente de notificaciones con auto-scroll a anclas y apertura directa de modales y filtros." },
        { type: "GOBERNANZA", text: "Gabinete de Crisis para el CEO con modelo DOC_3, enlace obligatorio a Google Drive y archivo inmutable." },
        { type: "SISTEMA", text: "Sincronización de resoluciones ejecutivas de crisis con Cloudflare D1 y fusión atómica local-servidor." }
      ]
    },
    {
      version: "1.1.40",
      date: new Date().toISOString().split('T')[0],
      title: "Optimización Integral de Ergonomía Táctil, Accesibilidad WCAG y Experiencia de Usuario",
      items: [
        "Ajuste estricto de touch-targets (>=44x44px) en botones tácticos, selectores de rol y acciones del drawer.",
        "Incorporación de buscador instantáneo en el catálogo B2C y separación ergonómica en carrito.",
        "Descongestión visual de la Bóveda de Finanzas: cronograma colapsable para priorizar auditoría de órdenes.",
        "Blindaje de gestos en el Drawer táctico inferior, limitando el cierre por arrastre a la zona del tirador.",
        "Mejora del andamiaje pedagógico: aclaración de costes reales en reciclaje (0.00 €v) y notas informativas de cálculo.",
        "Priorización inteligente en aduanas docentes: elevación superior de trámites pendientes de resolución.",
        "Filtro por clase en el Llavero Maestro y confirmaciones modales de seguridad en buzón."
      ],
      highlights: [
        { type: "MEJORA", text: "Touch targets de 44x44px en toda la interfaz táctil y selectores de rol para total cumplimiento WCAG AAA." },
        { type: "NUEVO", text: "Buscador instantáneo en catálogo de materiales B2C y filtro por clase en Llavero Maestro." },
        { type: "ERGONOMÍA", text: "Cronograma colapsable en Finanzas y blindaje contra swipe accidental en el drawer inferior." },
        { type: "FORMATIVO", text: "Notas formativas de cálculo de eficiencia e instrucción explícita de coste 0.00 €v para material reciclado." }
      ]
    },
    {
      version: "1.1.39",
      date: new Date().toISOString().split('T')[0],
      title: "Erradicación de Texto Libre en Devolución de Acciones Publicitarias y Blindaje Zero-Text",
      items: [
        "Eliminación del campo de texto libre en la devolución de acciones de marketing por el CEO, sustituyéndolo por selector tipificado y campo obligatorio de enlace a Google Drive con observaciones.",
        "Inspección integral de roles y blindaje de la directiva Zero-Text en toda la gobernanza y aduanas de la plataforma."
      ],
      highlights: [
        { type: "ZERO-TEXT", text: "Enlace obligatorio a Google Drive para observaciones del CEO al devolver acciones publicitarias." },
        { type: "SEGURIDAD", text: "Blindaje Zero-Text 100% en todos los roles y aduanas de la plataforma." }
      ]
    },
    {
      version: "1.1.38",
      date: new Date().toISOString().split('T')[0],
      title: "Blindaje Zero-Text 100%, Subsanación Docente en Rúbricas y Andamiaje de Acciones de Marketing",
      items: [
        "Blindaje Zero-Text / RGPD Art. 13 Estricto: Erradicación total de funciones prompt() nativas del navegador en el rechazo de marcas y confirmación de reset global, sustituyéndolas por modales tipificados.",
        "Flujo de Subsanación Docente en Evaluación Curricular: Nuevo botón interactivo '[ ↩ Subsanar ]' en cada evidencia de rúbrica para requerir subsanación inmediata con motivos cerrados y notificación dual (departamento + CEO).",
        "Andamiaje Didáctico en Marketing (DOC_12): Incorporación de banner explicativo sobre el circuito de contratación de paquetes publicitario y auditoría presupuestaria previa a la ejecución de acciones.",
        "Robustez en Aprobación de Slogan en Registro Mercantil: Mejora de la precedencia y fallback automático ante campos de texto de lema corporativo."
      ]
    },
    {
      version: "1.1.37",
      date: new Date().toISOString().split('T')[0],
      title: "Optimización Integral de Bóveda de Órdenes, Visado de Campañas MKT, Notificaciones Interactivas y Desacoplo de Entregables ECO",
      items: [
        "Bóveda de Órdenes Integral: Visibilidad completa de paquetes de Marketing y acciones publicitarias individuales (DOC_12) con botones directos de aprobación o devolución para el CEO.",
        "Pestañas de Estado Optimizadas: Reemplazo de Historial por 'Denegadas' y nuevo filtro por departamento (I+D, Marketing, Taller).",
        "Notificaciones Interactivas con Botón 'Ver Notificación': Enrutamiento contextual directo con un clic hacia el panel y pestaña correspondiente a cada aviso.",
        "Desacoplo de Entregables de Economía para el CEO: Reorganización de 'Finanzas & ECO' mostrando el Registro Auditado de Tickets Físicos (€) y centralizando el visado de entregables en el Dossier.",
        "Semáforo Fidedigno en Dossier y Cronograma: Diferenciación de 4 estados reales (Pendiente, En Taller, En Revisión CEO, Devuelto por Subsanación, Entregado a Docente) y gestión reactiva ante devoluciones del CEO."
      ]
    },
    {
      version: "1.1.36",
      date: new Date().toISOString().split('T')[0],
      title: "Flujo Oficial de Aprobación de Acciones Publicitarias (Marketing ➔ CEO ➔ Docente de Liderazgo y Coordinación)",
      items: [
        "Incorporación de la plantilla oficial DOC_12 (Ficha Técnica y Control de Acción Publicitaria) para reporte de campañas.",
        "Nuevo flujo de gobernanza publicitaria: las acciones consumidas de un paquete activo pasan obligatoriamente por validación o devolución del CEO con enlace a Google Drive.",
        "Panel de recepción docente en Validaciones y Aduana para el profesor de Liderazgo y Emprendimiento (LYE) y Coordinadores ante acciones publicitarias validadas."
      ]
    },
    {
      version: "1.1.35",
      date: new Date().toISOString().split('T')[0],
      title: "Desbloqueo Definitivo del Nombre de Empresa en Escritorio",
      items: [
        "Eliminación radical de la propiedad truncate y topes de ancho en el título corporativo, garantizando que el nombre completo de la empresa se muestre íntegro en pantallas de ordenador y tablet sin puntos suspensivos.",
        "Implementación de la clase dedicada .company-header-title con contención adaptativa por debajo de 480px y expansión total sin elipsis en escritorio."
      ]
    },
    {
      version: "1.1.34",
      date: new Date().toISOString().split('T')[0],
      title: "Optimización UI/UX, Icono PWA/Móvil y Comunicación Ejecutiva de Sanciones",
      items: [
        "Configuración del icono oficial logo.jpg en el manifiesto PWA y accesos directos de pantalla de inicio en dispositivos móviles (iOS/Android) y escritorio.",
        "Desbloqueo elástico del nombre de empresa en pantallas de ordenador eliminando el límite rígido de 150px para visualización completa.",
        "Reestructuración de la alerta disciplinaria AEE: comunicación ejecutiva directa del CEO a todos los departamentos de la empresa sin burocracia de alegaciones.",
        "Andamiaje didáctico en tarjetas de KPIs financieros: micro-indicadores explicativos de la deducción de costes netos.",
        "Refuerzo visual de pestaña de navegación activa con subrayado cian neón y botón de Bitácora IA integrado en estética Cyberpunk."
      ]
    },
    {
      version: "1.1.33",
      date: new Date().toISOString().split('T')[0],
      title: "Entropía Criptosegura CSPRNG y Certificación AEPD",
      items: [
        "Implementación de CSPRNG nativo (crypto.getRandomValues) con reducción sin sesgo (unbiased rejection sampling) para la generación de PINs y códigos de acceso corporativo, alineando la plataforma con las directrices de la AEPD (VALiDA Cripto RGPD).",
        "Blindaje de credenciales de aula y regeneración aleatoria de alta entropía para roles empresariales (CEO, Técnico, Finanzas, Marketing, Operaciones e IA).",
        "Garantía de uniformidad matemática en el espacio muestral de 4 dígitos (1000 - 9999) con fallback transparente en entornos restringidos."
      ]
    },
    {
      version: "1.1.32",
      date: new Date().toISOString().split('T')[0],
      title: "Generador Aleatorio de PINs Departamentales y Refuerzo de Credenciales de Flota",
      items: [
        "Incorporación de botones interactivos para generación rápida de PINs aleatorios (4 dígitos numéricos) individuales por rol y masivos por empresa.",
        "Botón de regeneración global en el Llavero Maestro de Coordinación para renovar credenciales y evitar claves por defecto.",
        "Sincronización atómica por lotes con persistencia inmediata en Cloudflare D1 y CDMON (SQLite).",
        "Alineación curricular del archivo documental de entregables y tolerancia a coma decimal en transacciones de mercado B2B."
      ]
    },
    {
      version: "1.1.31",
      date: new Date().toISOString().split('T')[0],
      title: "Actualización Integral del Catálogo Oficial del Super-Marsket",
      items: [
        "Incorporación del catálogo completo oficial de cohetería hidráulico-química con 24 artículos regulados en 6 categorías técnicas.",
        "Cuerpo del Cohete (Estructura Principal): Botella de 500 ml (97€v), 1 L (120€v), 1,5 L (165€v) y 2 L (200€v).",
        "Propulsión y Reactivos: Bicarbonato de Sodio (10€v / gramo) y Vinagre (5€v / 10 ml).",
        "Aerodinámica: Aletas de Cartulina (15€v), Cartón Básico (30€v), Plástico (45€v), PVC Rígido (85€v) y Plastificado (5€v); Puntas de Cartulina (25€v), Cartón Estándar (55€v), Plástico PET (75€v) y Plástico 3D (90€v).",
        "Sistema de Reacción: Papel de cocina (5€v / Hoja) e Hilo de algodón (2€v / Decímetro).",
        "Sellado y Unión: Corcho de vino estándar (25€v), Tapón de goma hermético (40€v), Cinta aislante (10€v / metro), Celo adhesivo (0,50€v / cm), Pegamento de barra (15€v) y Carga termofusible (1€v / uso).",
        "Elementos Extra: Pintura de rotulación y diseño corporativo (2€v / Color)."
      ]
    },
    {
      version: "1.1.30",
      date: new Date().toISOString().split('T')[0],
      title: "Actualización Oficial del Cronograma Maestro y Fechas de Apertura de los 18 Entregables Curriculares",
      items: [
        "Calibración de plazos oficiales de entrega y fechas de desbloqueo (apertura) para las 6 materias LOMLOE (FYQ, LYE, ECO, MAT, LEN)",
        "Física y Química: Preliminar (25/10/2026 - 15/12/2026), Técnico Final (25/10/2026 - 10/04/2027), Hoja de Taller (25/10/2026 - 10/04/2027)",
        "Liderazgo y Emprendimiento: Marca Dic (25/10/2026 - 15/12/2026), Marca Abr (15/01/2027 - 10/04/2027), Business Model (15/01/2027 - 10/04/2027), Canvas (15/01/2027 - 10/04/2027), Diario Dic (25/10/2026 - 15/12/2026), Diario Abr (15/01/2027 - 10/04/2027)",
        "Economía: Presupuesto Inicial (25/10/2026 - 15/12/2026), Cuenta de Resultados (Límite 08/11/2026), Presupuesto Post-Proto (15/12/2026 - 10/01/2027), Balance (15/02/2027 - 10/04/2027)",
        "Matemáticas: Goniómetro, Distancia Conocida, Dos Puntos y Comparativo Final fijados para apertura el 15/01/2027 y entrega el 10/02/2027",
        "Lengua Castellana: Dossier para Inversores fijado para apertura el 15/01/2027 y entrega el 10/04/2027",
        "Sincronización atómica inmediata en state.migrate() con scheduleBaselineVersion para actualizar cronograma y candados en clientes locales y Cloudflare D1"
      ],
      highlights: [
        { type: "CRONOGRAMA", text: "Fechas oficiales de apertura y entrega actualizadas en los 18 entregables curriculares." },
        { type: "MIGRACIÓN", text: "Propagación atómica de fechas sin desajustes en sesiones huérfanas o clientes cacheados." }
      ]
    },
    {
      version: "1.1.29",
      date: new Date().toISOString().split('T')[0],
      title: "Guía de Primeros Pasos Ultra-Escaneable, Onboarding Directo y Poda Integral de Ruido Técnico",
      items: [
        "Rediseño completo de la Guía de Usuario (ui.showGuide): formato estandarizado 'Primeros Pasos' en 4 fases (Acceso, Elementos en Pantalla, Primera Acción y Verificación) para los 7 perfiles operativos",
        "Poda del 80% de texto explicativo redundante, lore innecesario y códigos de documento internos en todas las fichas de departamento",
        "Desconexión entre el Mensaje de Entrada (ui.showOnboarding) y el Manual General: bienvenida ágil de <5 segundos con indicador de próximo hito y acceso a guía bajo demanda",
        "Eliminación total de jerga técnica y backend expuesta al usuario final en modales de bienvenida",
        "Compactación de directivas clave en 3 protocolos directos de una línea en la cabecera del manual táctico"
      ],
      highlights: [
        { type: "GUÍA", text: "Fichas 'Primeros Pasos' ultra-escaneables con checklists visuales para alumnado y profesorado." },
        { type: "ONBOARDING", text: "Mensaje de entrada directo sin saturación de texto ni jerga de backend." },
        { type: "CLARIDAD", text: "Poda del 80% de texto y eliminación de jerga técnica en modales informativos." }
      ]
    },
    {
      version: "1.1.28",
      date: new Date().toISOString().split('T')[0],
      title: "Sincronización Concurrente de Cronograma, 5 Niveles de Patrocinio y Corrección de Flujos Interdepartamentales",
      items: [
        "Sincronización robusta de cronograma y aperturas temporales: mergeData bidireccional de deliverableSchedule y mitigación de colisiones HTTP 409 con incremento incondicional de versión",
        "5 Niveles Oficiales de Patrocinio (ORO 500 €v, PLATA 400 €v, BRONCE 250 €v, COBRE 150 €v y COLABORADOR 100 €v) con reducción directa unificada de costes operativos totales",
        "Corrección de enlaces documentales en rúbricas docentes y dossier de entregas mediante fallback seguro a driveUrl, evitando URLs undefined",
        "Persistencia docente dirigida por ID de startup (cid) con actualización inmediata de timestamp updatedAt para evitar sobrescrituras de calificaciones y acuerdos",
        "Normalización de recuento de votaciones en gobernanza (A_FAVOR / EN_CONTRA) y corrección de cálculo por cantidad (qty) en ejecuciones físicas y BOM del prototipo",
        "Prevención de doble clic en contratación de paquetes de marketing y unificación de IDs en formularios de entrega Google Drive"
      ],
      highlights: [
        { type: "CRONOGRAMA", text: "Blindaje de apertura y plazos con sincronización pausada durante mutaciones docentes y protección Last-Write-Wins en servidor." },
        { type: "PATROCINIO", text: "5 Niveles tipificados de patrocinio con cálculo contable de reducción directa sobre costes operativos totales." },
        { type: "EVALUACIÓN", text: "Garantía de persistencia para calificaciones docentes (grades) y enlaces verificados de Google Drive sin enlaces rotos." },
        { type: "TALLER & BOM", text: "Multiplicador de cantidad (qty) corregido en BOM e inventario físico, y normalización de votos de asamblea." }
      ]
    },
    {
      version: "1.1.27",
      date: new Date().toISOString().split('T')[0],
      title: "Modelos Oficiales Google Docs (/copy), Política Zero-Text 100%, Registro de Slogan en 3 Pasos y Ajuste Curricular LOMLOE",
      items: [
        "Integración de los 11 Modelos Oficiales de Google Docs con botón de acción destacado '📄 Modelo de documento (Hacer copia)' con terminación /copy para forzar copia en Drive del alumno",
        "Política Zero-Text 100% en todos los formularios de alumnado: erradicación total de inputs de texto libre sustituidos por selectores tipificados y enlaces verificados a Google Drive",
        "Nuevo flujo oficial de Registro Mercantil para Slogan Corporativo en 3 pasos: Marketing formula y presenta al CEO ➔ CEO avala y eleva a Coordinación ➔ Coordinación Docente aprueba y registra oficialmente",
        "Nuevo procedimiento para cambio de denominación social: solicitud por CEO mediante modelo y motivos pregenerados, con asignación y bautizo oficial exclusivo por Coordinación Docente",
        "Reestructuración realista de mociones asamblearias (GOVERNANCE_MOTION_TYPES) adaptadas a discrepancias de criterio, consultas de equipo y alternativas de diseño",
        "Ajuste curricular oficial LOMLOE: evaluación presencial en aula para Inglés (sin entregables en Drive) y ponderación matemática exacta en FyQ (10% Preliminar + 10% Hoja Taller + 30% Final + 30% Prototipo + 20% Test/Q&A), consolidando 17 entregables de Drive"
      ],
      highlights: [
        { type: "DOCS", text: "11 Modelos oficiales de Google Docs con botón '/copy' para auto-creación de copias en el Drive del alumno." },
        { type: "ZERO-TEXT", text: "Cero campos de texto libre para alumnos: selectores predefinidos y enlaces a Google Drive con blindaje RGPD." },
        { type: "SLOGAN", text: "Trámite de Slogan en 3 fases: Dpto. Marketing ➔ Aval CEO ➔ Resolución y Registro por Coordinación Docente." },
        { type: "CURRÍCULO", text: "Consolidación de 17 entregables oficiales en Drive; rúbrica de Física y Química al 100% e Inglés en aula presencial." }
      ]
    },
    {
      version: "1.1.26",
      date: new Date().toISOString().split('T')[0],
      title: "Guía Táctica Interactiva 7 Roles, Blindaje RGPD en I+D y Neutralización de Salto de Scroll",
      items: [
        "Guía de usuario táctica rediseñada con Órdenes de Misión, Checklist de 3 minutos, acciones rápidas y avisos de errores frecuentes para los 7 roles",
        "Erradicación total de campos de texto libre en solicitud de ítems especiales I+D (rol Técnico): justificación exclusiva vía enlace Google Drive / Google Docs",
        "Panel docente de homologación de piezas I+D con visualización directa de memoria técnica en Drive y asignación oficial de precio y catálogo",
        "Neutralización absoluta del scroll jumping: erradicación de scrollIntoView en actualización HUD y contención de altura mínima en el ciclo de render",
        "Preservación estricta de posición vertical de scroll entre ciclos reactivos de sincronización y heartbeat"
      ],
      highlights: [
        { type: "GUÍA", text: "Manuales tácticos orientados a secundaria con checklist de 3 minutos, misión en 1 frase y avisos de error frecuente." },
        { type: "RGPD & I+D", text: "Supresión de texto libre en solicitud de piezas de I+D; canal exclusivo mediante Google Docs/Drive." },
        { type: "DOCENTE", text: "Inspección directa de memorias técnicas de piezas especiales en Google Drive y fijación de precios en catálogo." },
        { type: "ESTABILIDAD", text: "Eliminación de saltos indeseados de scroll hacia arriba durante el refresco automático y retención de viewport." }
      ]
    },
    {
      version: "1.1.25",
      date: new Date().toISOString().split('T')[0],
      title: "Estabilidad de Mutaciones Docentes, Retención de Scroll, Comercios Oficiales y Carrito Reactivo",
      items: [
        "Permisos de mutación docente ampliados por materia (FYQ, ECO, BIO, MAT, LEN, ING y COORD_*) para salvaguardar evaluaciones",
        "Retención estricta de posición de scroll en telemetría y ciclos de refresco automático reactivo",
        "Estandarización del catálogo oficial de comercios para registro de compras físicas (COMMERCIAL_SHOPS_DEF)",
        "Carrito de la compra reactivo in-situ sin parpadeos, actualizaciones numéricas atómicas y animaciones CSS",
        "Filtrado selectivo de ítems de mercado exclusivos por startup y solicitud de componentes especiales vía Google Drive"
      ],
      highlights: [
        { type: "DOCENCIA", text: "Desbloqueo de persistencia de estado para docentes de materia preservando el reseteo exclusivo para coordinación." },
        { type: "TELEMETRÍA", text: "Filtro dinámico de aula por clase con retención de scroll y actualización focalizada de tabla." },
        { type: "OPERACIONES", text: "Comercios oficiales estandarizados (Mercadona, Carrefour, Eroski, Dia, Ferretería, Bazar y genérico)." },
        { type: "MERCADO", text: "Carrito reactivo in-situ sin parpadeos y gestión de ítems exclusivos y especiales mediante Drive." }
      ]
    },
    {
      version: "1.1.24",
      date: new Date().toISOString().split('T')[0],
      title: "Despachador Contextual Zero-Leak, Drawer Táctil con Gestos 100dvh y Navegación Idempotente",
      items: [
        "Despachador contextual universal sobre #viewport con ciclo de desmontaje beforeRenderCleanup",
        "Bottom-sheet drawer táctil con física de arrastre swipe-to-dismiss, soporte 100dvh y safe-area",
        "Navegación HUD idempotente con persistencia de scroll horizontal y centrado suave en móviles",
        "Protección de temporizador persistente en reloj HUD mitigando duplicación de intervals en heap",
        "Blindaje de precaché en Service Worker con resolución de scope relativa para entornos de aula"
      ],
      highlights: [
        { type: "RENDIMIENTO", text: "Eliminación de fugas de memoria y reducción de INP a <90ms en móviles." },
        { type: "ERGONOMÍA", text: "Control gestual táctil nativo en panel de inspección y contención 100dvh." },
        { type: "HUD", text: "Navegación horizontal fluida sin saltos ni parpadeos al alternar departamentos." },
        { type: "OFFLINE", text: "Arquitectura de caché estricta desacoplada de fallos de red en servidor." }
      ]
    },
    {
      version: "1.1.23",
      date: new Date().toISOString().split('T')[0],
      title: "Navegación Operativa por Rol, Landing Prioritario, HUD Compacto <=64px y Flujo de Taller FyQ",
      items: [
        "Reingeniería de navegación de alumnos en 4 pestañas directas y específicas ordenadas por rol",
        "Aterrizaje automático al login en la herramienta operativa prioritaria de cada departamento",
        "HUD táctico ultra-compacto (<=64px) sticky con saldo corporativo neón y acceso directo a Bitácora IA",
        "Panel docente dual segmentado: Modo Aula (Rúbricas y Aduana) vs. Modo Coordinación TIC avanzado",
        "Pipeline de taller FyQ: Técnico (Planos/BOM) -> Operario (Validación/Incidencias) -> CEO (Visado) -> Docente",
        "Precios congelados inmutables en marketing y registro de compras físicas exclusivo de Operaciones"
      ],
      highlights: [
        { type: "NAVEGACIÓN", text: "Máximo 4 pestañas operativas directas por rol sin niveles intermedios redundantes." },
        { type: "LANDING", text: "Entrada directa a la herramienta operativa prioritaria de cada puesto tras el login." },
        { type: "HUD", text: "Barra táctica superior fija de 64px sticky con saldo y acceso instantáneo a IA." },
        { type: "TALLER", text: "Control de calidad físico para Física y Química con catálogo cerrado de incidencias." }
      ]
    },
    {
      version: "1.1.22",
      date: new Date().toISOString().split('T')[0],
      title: "Reestructuración UI: 3 Pestañas Alumnos, HUD Táctico <=64px y Panel Docente Dual",
      items: [
        "Reingeniería de navegación de alumnos en 3 pestañas principales: Mi Trabajo, Dossier & Rúbricas y Mi Empresa",
        "Modo HUD táctico ultra-compacto (<=64px) con saldo neón y botón de acceso directo a IA",
        "Panel docente dual segmentado: Modo Aula (Rúbricas y Aduana) vs. Modo Coordinación TIC avanzado",
        "Filtro reactivo por defecto en Dossier para entregables de la fase activa o próximos 15 días con histórico ampliable",
        "Sub-tabs modulares en Mi Empresa: Gobernanza y Asamblea, Historial de Órdenes y SUPERMARS-KET",
        "Blindaje de flujos: Taller FyQ, inmutabilidad de precios en marketing y compra física exclusiva de Operario"
      ],
      highlights: [
        { type: "UI/UX", text: "Navegación compacta y optimizada a 3 pestañas operativas para empresas." },
        { type: "HUD", text: "Hero Banner reducido a barra táctica horizontal fija de 64px." },
        { type: "DOCENTE", text: "División funcional entre calificación diaria de aula y administración avanzada TIC." },
        { type: "SEGURIDAD", text: "Cumplimiento estricto RGPD, validación Google Drive y trazabilidad curricular." }
      ]
    },
    {
      version: "1.1.21",
      date: new Date().toISOString().split('T')[0],
      title: "Workflow de Taller FyQ, Precios Inmutables MKT, Compra Física Exclusiva y Navegación Contextual",
      items: [
        "Máquina de estados de taller para Hoja de Taller (FyQ): Flujo Técnico -> Operario -> CEO -> Docente",
        "Catálogo tipificado de incidencias técnicas de taller (WORKSHOP_INCIDENCE_REASONS) sin texto libre",
        "Inmutabilidad de precios en paquetes de Marketing y justificaciones vía enlace Google Drive",
        "Reserva exclusiva de compra real física y escandallo en taller para el rol de Operaciones",
        "Retirada definitiva de texto libre en venta de excedentes B2B hacia informes técnicos en Google Drive",
        "Navegación contextual con salto directo por IDs canónicos y activación automática de rol en la Guía"
      ],
      highlights: [
        { type: "TALLER", text: "Pipeline bidireccional de control de calidad físico y BOM para Física y Química." },
        { type: "MARKETING", text: "Precios congelados inmutables y reporte de acciones publicitarias vía Google Drive." },
        { type: "LOGÍSTICA", text: "Gasto real en euros y comprobantes físicos restringidos a Operaciones." },
        { type: "RGPD", text: "Denominación legal oficial del Colegio Miravalles-El Redín como Responsable del Tratamiento." }
      ]
    },
    {
      version: "1.1.20",
      date: new Date().toISOString().split('T')[0],
      title: "Candado Temporal de Entregables, Plantillas Docentes y Guía en Acordeones Accesibles",
      items: [
        "Candado temporal en entregables con bloqueo de envíos hasta la fecha de apertura docente",
        "Asignación docente de enlaces a plantillas oficiales de Google Drive en entregables",
        "Botón de acceso directo a plantilla docente de preparación en tarjetas y drawer de entregas",
        "Rediseño accesible de la Guía de Usuario táctica y onboarding en acordeones semánticos (<details>)",
        "Controles docentes de configuración de fechas de apertura, cierre y plantilla en gestión curricular",
        "Control estricto de acceso por rol para opciones de backup D1 y telemetría (exclusivo COORD_*)"
      ],
      highlights: [
        { type: "CANDADO", text: "Bloqueo preventivo de envíos hasta la apertura oficial docente." },
        { type: "PLANTILLAS", text: "Acceso directo a plantillas Google Drive asignadas por el docente." },
        { type: "GUÍA", text: "Acordeones accesibles e interactivos segmentados por rol y flujo de trabajo." },
        { type: "SEGURIDAD", text: "Aislamiento estricto de backups y telemetría para roles de coordinación." }
      ]
    },
    {
      version: "1.1.19",
      date: new Date().toISOString().split('T')[0],
      title: "Contención de Precios B2B, Desacoplamiento de Bóveda y Validación Docente de Marca",
      items: [
        "Control numérico y validación estricta de precios en Mercado Secundario (B2B)",
        "Desacoplamiento del Cronograma Maestro hacia el Dossier Corporativo",
        "Circuito de aprobación docente de Eslogan y Misión en Coordinación",
        "Erradicación de campos de texto libre en contratación de Campañas Publicitarias hacia Google Drive",
        "Pipeline centralizado de descarte y purga de propuestas en staging",
        "Validación contractual estricta de evidencias publicitarias mediante GOOGLE_DRIVE_REGEX"
      ],
      highlights: [
        { type: "MERCADO", text: "Validación y sanitización numérica estricta en ofertas de mercado B2B." },
        { type: "DOSSIER", text: "Cronograma curricular reubicado como hoja de ruta en el Dossier Corporativo." },
        { type: "MARCA", text: "Circuito de aprobación previa de eslogan y misión en panel de Coordinador." },
        { type: "MARKETING", text: "Brief publicitario exclusivo vía Google Drive sin texto libre." }
      ]
    },
    {
      version: "1.1.18",
      date: new Date().toISOString().split('T')[0],
      title: "Pipeline Jerárquico de Entregables, Catálogos Enums y Votación Tripartita",
      items: [
        "Supervisión jerárquica del CEO en entregables hacia el equipo docente",
        "Catálogos cerrados de motivos de devolución, proveedores de IA y tipos de moción",
        "Votación de gobernanza tripartita (A Favor, En Contra, No estoy seguro)",
        "Nuevo entregable oficial Hoja de Taller BOM para Física y Química",
        "Expedientes disciplinarios inmutables y vinculación de logo corporativo a Google Drive"
      ],
      highlights: [
        { type: "PIPELINE", text: "Supervisión jerárquica del CEO previa a la elevación docente." },
        { type: "CATÁLOGOS", text: "Erradicación de texto libre con catálogos enums para IA, gobernanza y motivos CEO." },
        { type: "GOBERNANZA", text: "Votación tripartita de mociones (A Favor / En Contra / No estoy seguro)." },
        { type: "FYQ", text: "Integración de Hoja de Taller BOM y control de calidad físico." }
      ]
    },
    {
      version: "1.1.17",
      date: new Date().toISOString().split('T')[0],
      title: "Blindaje RGPD Integral & Enlaces Corporativos Drive",
      items: [
        "Despliegue de privacidad RGPD por capas en login mediante modal accesible",
        "Cuaderno de Bitácora y prompts IA migrados a enlaces de Google Docs/Drive",
        "Erradicación de campos de texto libre en Órdenes, Mociones y Marketing",
        "Ciclo de vida efímero con TTL de 72h para reportes de coordinación en D1"
      ],
      highlights: [
        { type: "RGPD", text: "Privacidad por capas en login con modal informativo accesible (Art. 13)." },
        { type: "DOCS", text: "Cuaderno de bitácora y prompts IA migrados a enlaces de Google Docs/Drive." },
        { type: "SEGURIDAD", text: "Erradicación de campos de texto libre en Órdenes, Mociones y Marketing." },
        { type: "SISTEMA", text: "Purga automática de reportes de coordinación con TTL efímero de 72h." }
      ]
    },
    {
      version: "1.1.16",
      date: new Date().toISOString().split('T')[0],
      title: "Restricción de Canal Google Drive & Mitigación RGPD de Fuga de Datos",
      items: [
        "Restricción estricta de canal de entregas a URLs corporativas verificadas de Google Drive",
        "Supresión de campos de texto libre en entregables mitigando riesgos de fuga de datos (RGPD)",
        "Validación contractual simétrica en cliente y backend Cloudflare D1 (GOOGLE_DRIVE_REGEX)",
        "Renderizado defensivo con inspección tipológica (Doc, Sheet, Slide, Carpeta) y neutralización de payloads legacy",
        "Protocolo obligatorio de permisos compartidos de solo lectura en recursos Drive"
      ],
      highlights: [
        { type: "RGPD", text: "Canal de entregas restringido exclusivamente a URLs verificadas de Google Drive." },
        { type: "SEGURIDAD", text: "Supresión de entradas de texto libre en entregables para evitar fuga de datos personales." },
        { type: "SISTEMA", text: "Validación estricta con GOOGLE_DRIVE_REGEX en frontend y backend D1." },
        { type: "DEFENSA", text: "Renderizado defensivo con detección de tipo y aislamiento de registros legacy no conformes." }
      ]
    },
    {
      version: "1.1.15",
      date: new Date().toISOString().split('T')[0],
      title: "Blindaje de Privacidad Zero-Trust, Anonimización de IP y Cumplimiento RGPD",
      items: [
        "Eliminación total de registro de direcciones IP y anonimización en capa de red",
        "Filtro activo anti-PII en formularios y cláusula informativa de 1ª capa (Art. 13)",
        "Aislamiento HTTP hermético (Referrer-Policy: no-referrer) y CSP estricta local",
        "Sellado de prototipos de autenticación y persistencia limpia de estado"
      ],
      highlights: [
        { type: "PRIVACIDAD", text: "Eliminación total de registro de direcciones IP y anonimización en capa de red." },
        { type: "RGPD", text: "Filtro activo anti-PII en formularios y cláusula informativa de 1ª capa (Art. 13)." },
        { type: "SEGURIDAD", text: "Aislamiento HTTP hermético (Referrer-Policy: no-referrer) y CSP estricta local." },
        { type: "ARQUITECTURA", text: "Sellado de prototipos de autenticación y persistencia limpia de estado." }
      ]
    },
    {
      version: "1.1.14",
      date: new Date().toISOString().split('T')[0],
      title: "Hardening Perimetral & Privacidad RGPD",
      items: [
        "Eliminación de dependencias de telemetría externa (Google Fonts)",
        "Supresión de snapshots no cifrados en almacenamiento local",
        "Políticas de Aislamiento HTTP y cabeceras CSP estrictas",
        "Micro-cláusula de 1ª capa para tratamiento educativo de datos",
        "Sellado e inmutabilidad de estados globales"
      ],
      highlights: [
        { type: "PRIVACIDAD", text: "Eliminación de dependencias de telemetría externa (Google Fonts)" },
        { type: "SEGURIDAD", text: "Supresión de snapshots no cifrados en almacenamiento local" },
        { type: "SEGURIDAD", text: "Políticas de Aislamiento HTTP y cabeceras CSP estrictas" },
        { type: "RGPD", text: "Micro-cláusula de 1ª capa para tratamiento educativo de datos" },
        { type: "INTEGRIDAD", text: "Sellado e inmutabilidad de estados globales" }
      ]
    },
    {
        version: "1.1.13beta",
        date: "Octubre 2026",
        title: "Hardening Perimetral HMAC-SHA256 y Blindaje de Mutaciones en Servidor",
        highlights: [
            { type: "SEGURIDAD", text: "Autenticación Zero-Trust con tokens de sesión firmados mediante HMAC-SHA256 (Web Crypto API) para docentes y empresas." },
            { type: "SISTEMA", text: "Resolución de referencias de sesión de coordinador en /api/state y desindexación de migraciones SQL en Git." },
            { type: "ESTABILIDAD", text: "Validación estricta de URLs seguras HTTPS en entregables de proyectos y sanitización de claves de entrega." }
        ]
    },
    {
        version: "1.1.12",
        date: "Octubre 2026",
        title: "Buzón Reactivo de Coordinación, Guía Táctica Interactiva y Optimización CDMON",
        highlights: [
            { type: "NUEVO", text: "Alerta Reactiva en Buzón de Coordinación: Notificación en tiempo real y contador pulsante en el HUD cuando los alumnos envían sugerencias, dudas o reporte de bugs." },
            { type: "NUEVO", text: "Guía de Usuario Interactiva: Acceso transversal mediante el botón [ ❓ GUÍA ] con selector dinámico de roles (CEO, Técnico, Finanzas, Marketing, Operaciones, Auxiliar y Docente)." },
            { type: "RENDIMIENTO", text: "Latido Calibrado para CDMON (12s + ETag): Optimización de concurrencia y ancho de banda con respuestas HTTP 304 (0 bytes) ante sondeos sin cambios." },
            { type: "SISTEMA", text: "Sincronización Concurrente Particionada: Desacoplamiento por startup (company_state) y blindaje del Libro Mayor (Ledger Event-Sourcing) protegiendo saldos de colisiones." },
            { type: "SEGURIDAD", text: "Integridad Criptográfica de Sesión: Registro y verificación de sesión protegida en memoria transitoria contra manipulaciones locales." }
        ]
    },
    {
        version: "1.1.07",
        date: "Octubre 2026",
        title: "Optimización Zero-Heap en Consultas SQLite y Eficiencia de Memoria",
        highlights: [
            { type: "RENDIMIENTO", text: "v1.1.07: Purga directa a nivel de motor SQLite (Zero-Heap) eliminando la instanciación innecesaria en memoria de servidor." },
            { type: "CONCURRENCIA", text: "Validaciones Atómicas Quirúrgicas: Verificación de acceso y roles con lecturas escalares directas sin carga de estructuras globales." },
            { type: "SISTEMA", text: "Estabilidad de Servidor: Reducción drástica del consumo de RAM por petición para soportar alta carga simultánea en hosting compartido." }
        ]
    },
    {
        version: "1.1.06",
        date: "Octubre 2026",
        title: "Infraestructura CDMON LAMP (Apache + PHP 8.x + SQLite3 WAL)",
        highlights: [
            { type: "SISTEMA", text: "v1.1.06: Despliegue directo en hosting CDMON (Apache + PHP 8.x + SQLite3 en modo WAL), eliminando dependencias de Cloudflare Workers/D1." },
            { type: "RENDIMIENTO", text: "Telemetría ETag y HTTP 304: Consulta sub-milisegundo de versión con respuesta 304 sin payload (0 bytes) ante sondeos idénticos." },
            { type: "CONCURRENCIA", text: "Soporte de Alta Concurrencia (180 alumnos): SQLite WAL con busy_timeout a 5000ms y serialización transaccional inmediata." },
            { type: "SEGURIDAD", text: "Aislamiento de Almacenamiento: Base de datos marsket.sqlite blindada por .htaccess con rechazo explícito Require all denied." }
        ]
    },

    {
        version: "1.1.05",
        date: "Octubre 2026",
        title: "Optimización de Telemetría HTTP 304, Mitigación de I/O y Acreditaciones Docentes",
        highlights: [
            { type: "SISTEMA", text: "v1.1.05: Optimización de telemetría de red bajo estándar HTTP 304, mitigación de I/O en almacenamiento y habilitación de terminal de acreditación para el claustro docente." },
            { type: "NUEVO", text: "Acreditaciones Claustro Docente PDF: Emisión de tarjetas de acceso físicas con avatar táctico, código de barras y protocolo AEE." },
            { type: "MEJORA", text: "Mitigación de Ancho de Banda y Concurrencia: Validación sub-milisegundo ETag/304 y reintento con backoff exponencial estocástico." }
        ]
    },
    {
        version: "1.1.03",
        date: "Octubre 2026",
        title: "Actualización de Seguridad Estructural y Optimización de Red",
        highlights: [
            { type: "SISTEMA", text: "Arquitectura de Seguridad Estructural: Blindaje de la capa de persistencia y verificación centralizada de operaciones en servidor." },
            { type: "MEJORA", text: "Optimización de Red y Telemetría: Eficiencia en la transferencia de datos operativos y sincronización robusta entre terminales." },
            { type: "SISTEMA", text: "Sesiones Cifradas: Protocolos reforzados de autenticación de canal con aislamiento de contexto operativo." }
        ]
    },
    {
        version: "1.1.02",
        date: "Octubre 2026",
        title: "Credenciales PDF Cyberpunk A4, Reseteo Transaccional D1 y Sincronización Concurrente",
        highlights: [
            { type: "NUEVO", text: "Credenciales PDF Cyberpunk A4: Emisión de tarjetas HUD de acceso de doble cara con avatar reticular neón, código de barras dinámico y bloque de advertencia CAUTION bajo guarda docente." },
            { type: "SISTEMA", text: "Reseteo Transaccional Global: Endpoint RPC /api/admin/reset en D1 con purga selectiva de clientes y broadcast multi-cliente." },
            { type: "SISTEMA", text: "Sincronización Concurrente: Control optimista de versiones en D1 con resolución no destructiva de colisiones HTTP 409." },
            { type: "FIX", text: "Persistencia SuperMARS-KET: Confirmación previa de D1 y suspensión de sondeos durante mutaciones de catálogo docente." },
            { type: "MEJORA", text: "Robustez y Controles Químicos: Redondeo financiero exacto en céntimos y validación estricta de reactivos químicos." },
            { type: "NUEVO", text: "HUD Plegable y Telemetría Léxica: Agrupación colapsable de dudas resueltas y reporte automático con badge pulsante de infracciones." }
        ]
    },
    {
        version: "1.1.01",
        date: "Octubre 2026",
        title: "Gestión de Catálogo, Fix de Precios y Tarjetas PDF de Acceso",
        highlights: [
            { type: "NUEVO", text: "Tarjetas PDF de Acceso AEE: Emisión e impresión de credenciales físicas/digitales por rol, flota por startup y baraja completa de aula." },
            { type: "FIX", text: "Purga de Artículos en Catálogo: Activación del botón de eliminación directa de ítems obsoletos o de prueba en SUPERMARS-KET." },
            { type: "FIX", text: "Edición y Persistencia de Precios: Actualización numérica inmediata y re-renderizado reactivo en la tabla de gestión de precios." }
        ]
    },
    {
        version: "1.1.00",
        date: "Octubre 2026",
        title: "Lanzamiento Oficial de Producción",
        highlights: [
            { type: "NUEVO", text: "Cronograma Maestro: Matriz curricular de 19 entregables con semáforos de plazo integrados para las 6 materias." },
            { type: "NUEVO", text: "Registro Mercantil: Flujo oficial de solicitud y aprobación de cambio de denominación social para startups." },
            { type: "SISTEMA", text: "Blindaje Léxico Universal: Intercepción anti-evasión en todos los formularios con distinción de avisos y sanciones AEE." },
            { type: "MEJORA", text: "Interfaz Adaptable y Scanline Láser: Experiencia visual HUD homogénea en móviles, iPad y monitores de escritorio sin desbordamiento." },
            { type: "SISTEMA", text: "Hardening de Credenciales: Enmascaramiento de PINs en Llavero Maestro y persistencia sincronizada en Cloudflare D1." }
        ]
    }
];

const DEFAULT_DEADLINES = {};
DELIVERABLES_DEF.forEach(d => {
    DEFAULT_DEADLINES[d.key] = d.defaultDate;
});
