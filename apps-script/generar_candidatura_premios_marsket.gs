/**
 * ============================================================================
 * MARS-KET — GENERADOR DE CANDIDATURA A PREMIOS EDUCATIVOS (GOOGLE DOCS)
 * ============================================================================
 * Genera 2 documentos editables en formato A4 en tu Google Drive:
 *   1. MARS-KET — 1. Ficha de Inscripción (Premios)
 *   2. MARS-KET — 2. Memoria del Proyecto (Premios)  [< 16 páginas]
 *
 * INSTRUCCIONES DE USO EN GOOGLE APPS SCRIPT:
 * 1. Abre https://script.google.com y pulsa "Nuevo proyecto".
 * 2. Borra el código de ejemplo y pega este archivo completo.
 * 3. Selecciona la función `generarCandidaturaPremiosMarsket` arriba y pulsa "Ejecutar".
 * 4. Acepta los permisos de Google Docs y consulta el "Registro de ejecución"
 *    para abrir los enlaces directos de ambos documentos.
 * 5. En la Memoria, activa: Insertar > Números de página (en 1 clic).
 * ============================================================================
 */

const THEME = {
  page: {
    width: 595.28,   // A4 ancho (pt)
    height: 841.89,  // A4 alto (pt)
    marginTop: 50,
    marginBottom: 50,
    marginLeft: 50,
    marginRight: 50,
    contentWidth: 495 // 595.28 - 100
  },
  font: {
    title: 'Montserrat',
    body: 'Inter'
  },
  colors: {
    primary: '#1E3A8A',      // Azul marino institucional
    accent: '#0284C7',       // Cian sobrio
    secondary: '#475569',    // Gris pizarra
    text: '#1E293B',         // Grafito de lectura
    muted: '#64748B',        // Metadatos y pies
    white: '#FFFFFF',
    border: '#CBD5E1',       // Bordes suaves
    zebra: '#F8FAFC',        // Fondo alterno de tablas
    calloutInfoBg: '#EFF6FF',
    calloutInfoBar: '#2563EB',
    calloutWarnBg: '#FFFBEB',
    calloutWarnBar: '#D97706',
    calloutGuideBg: '#F0F9FF',
    calloutGuideBar: '#0284C7',
    pendingBg: '#FEF3C7',    // Resaltado para [PENDIENTE: ...]
    pendingText: '#92400E'
  }
};

/**
 * Función principal: crea ambos documentos y muestra sus enlaces en el registro.
 */
function generarCandidaturaPremiosMarsket() {
  const ficha = crearFichaInscripcion_();
  const memoria = crearMemoriaProyecto_();

  const resultados = [ficha, memoria];

  Logger.log('=================================================================');
  Logger.log('DOCUMENTOS DE CANDIDATURA MARS-KET GENERADOS CON ÉXITO');
  Logger.log('=================================================================');
  for (const item of resultados) {
    Logger.log('Documento : ' + item.nombre);
    Logger.log('  Editar  : ' + item.urlEdit);
    Logger.log('  Copiar  : ' + item.urlCopy);
  }
  Logger.log('=================================================================');
  Logger.log('Nota: Recuerda activar "Insertar > Números de página" en la Memoria.');

  return resultados;
}

/* ============================================================================
 * DOCUMENTO 1: FICHA DE INSCRIPCIÓN
 * ============================================================================ */

function crearFichaInscripcion_() {
  const nombre = 'MARS-KET — 1. Ficha de Inscripción (Premios)';
  const doc = DocumentApp.create(nombre);
  const body = doc.getBody();

  configurarPaginaA4_(body);
  configurarEncabezadoPie_(doc, 'Candidatura a Premios · Ficha de Inscripción', 'MARS-KET · Ficha de Inscripción (4.º ESO)');

  // Cabecera (reutiliza el primer párrafo vacío)
  const pKicker = body.getParagraphs()[0];
  pKicker.setText('CANDIDATURA A PREMIOS EDUCATIVOS · [PENDIENTE: NOMBRE DEL PREMIO Y EDICIÓN]');
  pKicker.setSpacingBefore(0);
  pKicker.setSpacingAfter(4);
  aplicarEstiloRichText_(pKicker, pKicker.getText(), {
    font: THEME.font.title,
    size: 9,
    bold: true,
    color: THEME.colors.accent
  });

  const pTitulo = body.appendParagraph('FICHA DE INSCRIPCIÓN');
  pTitulo.setSpacingBefore(0);
  pTitulo.setSpacingAfter(4);
  pTitulo.editAsText()
    .setFontFamily(THEME.font.title)
    .setFontSize(20)
    .setBold(true)
    .setForegroundColor(THEME.colors.primary);

  const pSub = body.appendParagraph('Proyecto interdisciplinar de Física y Química, Liderazgo y Emprendimiento, Lengua, Economía, Matemáticas e Inglés');
  pSub.setSpacingBefore(0);
  pSub.setSpacingAfter(10);
  pSub.editAsText()
    .setFontFamily(THEME.font.body)
    .setFontSize(10)
    .setItalic(true)
    .setForegroundColor(THEME.colors.secondary);

  addCallout_(
    body,
    'Guía de edición rápida: los campos marcados en amarillo como [PENDIENTE: ...] están preparados para que los sustituyas por tus datos reales antes de exportar a PDF.',
    'warn'
  );

  // BLOQUE 1: DATOS PERSONALES
  addHeading_(body, '1. Datos personales', 1);
  addKeyValueTable_(body, [
    ['Autor o autores', '[PENDIENTE: Nombre y apellidos del coordinador / docentes coautores]'],
    ['E-mail de contacto', '[PENDIENTE: correo@centroeducativo.es]'],
    ['Colegio / Centro', '[PENDIENTE: Nombre oficial del centro educativo]'],
    ['Dirección completa del colegio', '[PENDIENTE: Calle/Avda., número, código postal, localidad y provincia]']
  ], 165, 330);

  // BLOQUE 2: DATOS DEL TRABAJO PRESENTADO
  addHeading_(body, '2. Datos del trabajo presentado', 1);
  addKeyValueTable_(body, [
    ['Título del trabajo', '**MARS-KET: Ciencia, emprendimiento y trabajo en equipo a través de un cohete escolar y de la creación de una startup espacial**'],
    ['Nivel (curso)', '4.º de ESO ([PENDIENTE: confirmar si participa algún otro curso o etapa])']
  ], 165, 330);

  addHeading_(body, 'Resumen del contenido', 2);
  addParagraph_(
    body,
    'MARS-KET es un proyecto interdisciplinar anual en el que el alumnado de 4.º de ESO se organiza en pequeñas startups aeroespaciales para diseñar, presupuestar, construir, probar y defender un cohete escolar de propulsión ácido-base (botella PET reciclada, bicarbonato sódico y vinagre). El reto no consiste únicamente en alcanzar la mayor altura posible, sino en lograr un prototipo eficiente (relación entre altura alcanzada y coste), viable económicamente y defendido con rigor ante posibles inversores.'
  );
  addParagraph_(
    body,
    'A lo largo de cinco fases cronológicas (de noviembre a mayo), seis asignaturas —Liderazgo y Emprendimiento, Física y Química, Lengua Castellana, Economía, Matemáticas e Inglés— integran sus contenidos en 24 producciones evaluables. Cada equipo funciona mediante cinco roles complementarios (Dirección General, Ingeniería/Técnico, Finanzas, Operaciones e IA y Marketing), generando una interdependencia positiva real: ninguna empresa avanza si uno de sus departamentos falla.'
  );
  addParagraph_(
    body,
    'Como apoyo logístico extra, el proyecto cuenta con una herramienta web propia y un periódico escolar (Órbita.) que ordenan la economía simulada, los lanzamientos y la comunicación del aula en un entorno cerrado y seguro para menores.'
  );

  addHeading_(body, 'Observaciones', 2);
  addParagraph_(
    body,
    'Experiencia viva y plenamente replicable en otros centros educativos con materiales cotidianos de bajo coste. [PENDIENTE: indicar si se trata de la 1.ª edición en curso (curso 2026/2027, con las primeras fases ya vividas y el cierre previsto en mayo) o si recoge resultados de ediciones anteriores]. El proyecto puede aplicarse en su totalidad o adaptarse por fases y materias.'
  );

  addHeading_(body, 'Características relevantes', 2);
  const caracteristicas = [
    '**Interdisciplinariedad real:** seis materias coordinadas bajo un mismo hilo conductor y un único sistema de evaluación común ponderado al 100 %.',
    '**Ciencia experimental sin atajos:** el alumnado investiga la reacción química, construye su propio goniómetro para triangular alturas y calcula la eficiencia (E = Altura / Coste) sin ayudas ni fórmulas automáticas.',
    '**Educación económica y sostenibilidad:** gestión de presupuestos en moneda simulada (€v), hojas de cálculo diseñadas por el propio alumnado, búsqueda de patrocinios en inglés e intercambio de piezas sobrantes entre equipos.',
    '**Organización por roles e interdependencia:** cada estudiante asume una responsabilidad diferenciada dentro de su startup, fomentando la autonomía, la corresponsabilidad y el trabajo cooperativo.',
    '**Uso reflexivo y ético de la IA:** el rol de Operaciones e IA custodia una bitácora donde el equipo registra y justifica cuándo y cómo utiliza herramientas de inteligencia artificial.',
    '**Motivación separada de la calificación:** retos, insignias, clasificación y un concurso final con lanzamientos en directo que impulsan el compromiso sin alterar la nota académica.',
    '**Apoyo digital propio (extra):** plataforma web a medida y periódico escolar (Órbita.) que facilitan la gestión diaria en un entorno cerrado y seguro para menores (sin chats abiertos ni campos de texto libre).'
  ];
  for (const item of caracteristicas) {
    addBullet_(body, item);
  }

  doc.saveAndClose();
  return {
    nombre,
    urlEdit: doc.getUrl(),
    urlCopy: doc.getUrl().replace(/\/edit.*$/, '/copy')
  };
}

/* ============================================================================
 * DOCUMENTO 2: MEMORIA DEL PROYECTO (< 16 PÁGINAS)
 * ============================================================================ */

function crearMemoriaProyecto_() {
  const nombre = 'MARS-KET — 2. Memoria del Proyecto (Premios)';
  const doc = DocumentApp.create(nombre);
  const body = doc.getBody();

  configurarPaginaA4_(body);
  configurarEncabezadoPie_(
    doc,
    'MARS-KET · Memoria del Proyecto (4.º de ESO)',
    'MARS-KET · Ciencia, emprendimiento y trabajo en equipo'
  );

  construirPortadaMemoria_(body);
  body.appendPageBreak();

  construirIndiceYJustificacion_(body);
  construirDescripcionExperiencia_(body);
  construirProgramacion_(body);
  construirEjemplosActividades_(body);
  construirEvaluacionYConclusiones_(body);
  construirBibliografiaYAnexos_(body);

  doc.saveAndClose();
  return {
    nombre,
    urlEdit: doc.getUrl(),
    urlCopy: doc.getUrl().replace(/\/edit.*$/, '/copy')
  };
}

function construirPortadaMemoria_(body) {
  const pTag = body.getParagraphs()[0];
  pTag.setText('CANDIDATURA A PREMIOS EDUCATIVOS · [PENDIENTE: NOMBRE DEL PREMIO]');
  pTag.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
  pTag.setSpacingBefore(18);
  pTag.setSpacingAfter(12);
  aplicarEstiloRichText_(pTag, pTag.getText(), {
    font: THEME.font.title,
    size: 10,
    bold: true,
    color: THEME.colors.accent
  });

  const pTitle = body.appendParagraph('MARS-KET: Ciencia, emprendimiento y trabajo en equipo a través de un cohete escolar y de la creación de una startup espacial');
  pTitle.setSpacingBefore(6);
  pTitle.setSpacingAfter(14);
  pTitle.editAsText()
    .setFontFamily(THEME.font.title)
    .setFontSize(22)
    .setBold(true)
    .setForegroundColor(THEME.colors.primary);

  const pSub = body.appendParagraph('Memoria pedagógica de una experiencia interdisciplinar en 4.º de ESO (Física y Química, Liderazgo y Emprendimiento, Lengua Castellana, Economía, Matemáticas e Inglés)');
  pSub.setSpacingBefore(0);
  pSub.setSpacingAfter(24);
  pSub.editAsText()
    .setFontFamily(THEME.font.body)
    .setFontSize(12)
    .setForegroundColor(THEME.colors.secondary);

  addKeyValueTable_(body, [
    ['Autor o autores', '[PENDIENTE: Nombre y apellidos]'],
    ['Centro educativo', '[PENDIENTE: Nombre del colegio y localidad]'],
    ['Etapa y nivel', 'Educación Secundaria Obligatoria — 4.º de ESO'],
    ['Áreas implicadas', 'Liderazgo y Emprendimiento · Física y Química · Lengua · Economía · Matemáticas · Inglés'],
    ['Alcance', '6 grupos (A–F) · [PENDIENTE: n.º exacto de alumnos] alumnos · [PENDIENTE: n.º de startups] startups'],
    ['Temporalización', 'Curso escolar [PENDIENTE: 2026/2027] · Noviembre a mayo']
  ], 150, 345);

  const pSpace = body.appendParagraph('');
  pSpace.setSpacingBefore(8);
  pSpace.setSpacingAfter(8);

  addCallout_(
    body,
    'Nota de trabajo para el autor: esta memoria está estructurada para mantenerse por debajo del límite de 16 páginas (objetivo 14–15 páginas). Al añadir tus fotografías y ejemplos reales en el apartado 4, revisa el recuento final de páginas tras activar "Insertar > Números de página".',
    'warn'
  );
}

function construirIndiceYJustificacion_(body) {
  addHeading_(body, 'Índice de contenidos', 1);
  addStyledTable_(
    body,
    ['Apartado', 'Contenido principal', 'Extensión aprox.'],
    [
      ['1. Justificación', 'Sentido pedagógico, encaje curricular y motivación en 4.º de ESO.', '1 – 1,5 págs.'],
      ['2. Descripción de la experiencia', 'Contexto, reto científico del cohete, 5 roles y las 5 fases del curso.', '2,5 – 3 págs.'],
      ['3. Programación', 'Objetivos, contenidos de las 6 materias, metodología y recursos (incl. apoyo digital).', '3,5 – 4 págs.'],
      ['4. Ejemplos de actividades', 'Muestras reales y visuales de producciones del alumnado en el aula.', '3 págs.'],
      ['5. Evaluación y conclusiones', 'Sistema de evaluación compartido, resultados, valoración y replicabilidad.', '2 págs.'],
      ['6. Bibliografía y Anexos', 'Normativa, referencias pedagógicas e índice de material digital adjunto.', '1 pág.']
    ],
    [155, 255, 85]
  );

  // 1. JUSTIFICACIÓN
  addHeading_(body, '1. Justificación', 1);
  addParagraph_(
    body,
    'En la etapa de 4.º de ESO es habitual que el alumnado perciba las distintas asignaturas como compartimentos estancos: estudia estequiometría en Física y Química, trigonometría en Matemáticas, presupuestos en Economía, textos argumentativos en Lengua o presentaciones orales en Inglés sin llegar a experimentar cómo todas esas piezas conviven en un proyecto real.'
  );
  addParagraph_(
    body,
    'MARS-KET nace precisamente para romper esa fragmentación y dar un propósito tangible al aprendizaje. En lugar de proponer ejercicios aislados, el proyecto transforma el aula durante todo el curso en un ecosistema de pequeñas startups aeroespaciales. Cada equipo recibe un reto comprensible, motivador y exigente: diseñar, financiar, construir y lanzar un cohete escolar seguro que sea capaz de volar alto al menor coste posible.'
  );
  addParagraph_(
    body,
    'Desde el punto de vista pedagógico y curricular (LOMLOE), la experiencia convierte al alumnado en protagonista activo a través de situaciones de aprendizaje auténticas que movilizan de forma simultánea la competencia matemática y en ciencia y tecnología (STEM), la competencia emprendedora, la comunicación lingüística en castellano e inglés, la competencia personal y social de aprender a aprender y una competencia digital crítica orientada al uso responsable de la inteligencia artificial.'
  );
  addParagraph_(
    body,
    'Además, el proyecto responde a tres necesidades concretas detectadas en la práctica diaria del centro: (1) aumentar la implicación del alumnado de 4.º de ESO mediante un reto práctico con hitos claros; (2) enseñar a trabajar en equipo con responsabilidades reales —evitando que una sola persona cargue con todo el trabajo—; y (3) ofrecer al profesorado de seis departamentos distintos una estructura ordenada que haga viable la coordinación interdisciplinar sin multiplicar el papeleo.'
  );

  addCallout_(
    body,
    'De problema de aula a oportunidad educativa: cuando el alumno comprueba que su cálculo de trigonometría o su presupuesto condiciona directamente el vuelo de su propio cohete, el aprendizaje deja de ser un trámite escolar para convertirse en una decisión con sentido.',
    'info'
  );
}

function construirDescripcionExperiencia_(body) {
  addHeading_(body, '2. Descripción de la experiencia y nivel donde se ha desarrollado', 1);

  addHeading_(body, '2.1. Contexto y alcance', 2);
  addParagraph_(
    body,
    'La experiencia se desarrolla en 4.º de ESO en [PENDIENTE: Nombre del centro, localidad], abarcando los seis grupos del nivel (clases A, B, C, D, E y F), con la participación de [PENDIENTE: número exacto de alumnos] estudiantes organizados en [PENDIENTE: número exacto de startups] startups de entre cuatro y cinco integrantes cada una. El proyecto se extiende desde noviembre hasta mayo, articulado en cinco fases progresivas.'
  );

  addHeading_(body, '2.2. El reto científico y constructivo del cohete', 2);
  addParagraph_(
    body,
    'Cada equipo construye su cohete a partir de una botella de plástico PET reciclada (de entre 0,5 L y 2,0 L), incorporando aletas estabilizadoras y un cono aerodinámico diseñados para mantener una trayectoria vertical estable. La propulsión se logra mediante una reacción ácido-base segura y cotidiana —bicarbonato sódico y vinagre— que genera dióxido de carbono (CO₂) en el interior de la botella.'
  );
  addParagraph_(
    body,
    'Al cerrar la boca de la botella con un tapón de corcho, la presión del gas acumulado termina liberando el corcho de golpe, expulsando el contenido hacia abajo y haciendo despegar el cohete hacia arriba por el principio de acción-reacción. Para medir la altura alcanzada, el alumnado fabrica su propio goniómetro y realiza mediciones angulares desde tierra (distancia conocida y triangulación desde dos puntos). De forma complementaria desde Física y Química, también puede estimar la altura midiendo el **tiempo total de vuelo** y aplicando las fórmulas de la **cinemática en lanzamiento vertical** (h = g · t² / 8, tomando g = 9,81 m/s²), contrastando ambos métodos (con un margen orientativo de ±20 %) y abriendo el análisis de fuentes de error y rozamiento con el aire. Todo el rendimiento técnico se resume en la métrica oficial de eficiencia:'
  );
  addCallout_(
    body,
    'Fórmula de eficiencia del proyecto:   E = Altura alcanzada / Coste del prototipo\nEl alumnado debe investigar por su cuenta la estequiometría de la reacción y realizar tanto los cálculos trigonométricos como los cinemáticos de altura sin ayudas automáticas.',
    'guide'
  );

  addHeading_(body, '2.3. Organización interna de cada startup: los 5 roles', 2);
  addParagraph_(
    body,
    'Para garantizar la interdependencia positiva dentro de cada grupo, cada estudiante asume un rol directivo o técnico definido (con la figura adicional de Auxiliar en los equipos que lo requieren):'
  );

  addStyledTable_(
    body,
    ['Rol en la startup', 'Responsabilidades principales en el aula', 'Aprendizaje clave'],
    [
      ['CEO (Dirección General)', 'Coordina al equipo, revisa y eleva los documentos al profesorado, convoca actas y redacta la Nota de prensa (Fase I), el Reportaje (Fase III), la Noticia (Fase IV) y el Informe Técnico Final Comparativo de Matemáticas (Fase II).', 'Liderazgo, visión global, síntesis y comunicación formal.'],
      ['Técnico (Ingeniería)', 'Diseña el cohete, solicita materiales, registra los lanzamientos de prueba, lleva el Diario de Vuelo de la Fase II y gestiona excedentes técnicos.', 'Método científico, química ácido-base y diseño experimental.'],
      ['Finanzas (Economía)', 'Elabora los presupuestos, autoriza las compras del equipo, controla el saldo en moneda virtual (€v) y elabora el registro de ingresos-gastos reales y el estudio de variaciones (previsión vs. realidad).', 'Educación financiera, control de gasto y hojas de cálculo.'],
      ['Operaciones e IA', 'Recepciona materiales, actualiza la Hoja de Taller, lleva el Diario de Vuelo de la Fase III, construye el goniómetro, redacta los informes de distancia conocida y triangulación (Matemáticas) y custodia la Bitácora ética de IA.', 'Precisión experimental, calidad, trazabilidad y ética digital.'],
      ['Marketing (Marca)', 'Crea la identidad corporativa (nombre, logo y eslogan), diseña campañas, redacta el Anuncio publicitario de Lengua (Fase II), elabora el Business Model y el Canvas, y prepara el Dossier para Inversores.', 'Creatividad, persuasión, modelo de negocio y comunicación.']
    ],
    [115, 235, 145]
  );

  addHeading_(body, '2.4. Las 5 fases del curso (noviembre – mayo)', 2);
  addStyledTable_(
    body,
    ['Fase y fechas', 'Nombre de la fase', 'Hitos principales del alumnado'],
    [
      ['Fase I\n02/11 – 15/12', 'Preparación, Identidad y Presupuesto Inicial', 'Identidad corporativa, informe técnico preliminar, Presupuesto inicial, Nota de prensa (cierre Fase I), bitácora de decisiones e IA, primer contrato comercial y micro-pitch en inglés para captar patrocinio.'],
      ['Fase II\n15/12 – 15/02', 'Análisis Matemático y Lanzamientos de Prueba', 'Construcción del goniómetro, 3 informes empíricos de Matemáticas, lanzamientos de prueba y Diario de Vuelo (Fase II), Presupuesto post-prototipo y Anuncio publicitario (Lengua).'],
      ['Fase III\n15/02 – 31/03', 'Documentación Técnica, Ingresos-Gastos Reales y Modelo de Negocio', 'Cierre de la Hoja Oficial de Taller y montaje, Diario de Vuelo (Fase III), registro de Ingresos-gastos reales, intercambio de piezas sobrantes entre startups, actualización de marca, Business Model escrito y Reportaje (Lengua).'],
      ['Fase IV\n31/03 – 23/04', 'Cierre Formal, Dossier de Inversión y Estudio de Variaciones', 'Informe técnico final, Business Model Canvas, bitácora de decisiones e IA (abril), Estudio de Variaciones Previsión vs. Realidad, Dossier para inversores, Pitch de ventas oral, Noticia (Lengua) y selección de 1 finalista por clase.'],
      ['Fase V\n19 de mayo', 'Concurso Final', 'Lanzamientos en directo de las 6 startups finalistas (una por clase A–F) ante todo el nivel, podio y 6 galardones honoríficos (sin peso en la nota).']
    ],
    [95, 130, 270]
  );
}

function construirProgramacion_(body) {
  addHeading_(body, '3. Programación: Objetivos, contenidos, metodología y recursos', 1);

  addHeading_(body, '3.1. Objetivos del proyecto', 2);
  const objetivos = [
    '**Integrar saberes de seis disciplinas** en un reto único con sentido práctico para el alumnado de 4.º de ESO.',
    '**Aplicar el método científico y el razonamiento matemático** al diseño, propulsión y medición real de un prototipo aeroespacial de bajo coste.',
    '**Desarrollar la competencia emprendedora y financiera** mediante la gestión de presupuestos reales en hojas de cálculo, contratos y control de desviaciones.',
    '**Mejorar la comunicación oral y escrita** en castellano e inglés en contextos profesionales simulados (notas de prensa, dosieres y presentaciones ante inversores).',
    '**Fomentar el trabajo cooperativo responsable y el uso ético de la inteligencia artificial**, registrando y reflexionando sobre su empleo.'
  ];
  for (const obj of objetivos) {
    addBullet_(body, obj);
  }

  addHeading_(body, '3.2. Contenidos e integración curricular (6 asignaturas · 24 entregables)', 2);
  addParagraph_(
    body,
    'Las seis materias participantes comparten un único Acta General ponderado al 100 %, repartido de acuerdo con la carga de trabajo y los productos evaluables de cada departamento:'
  );
  addStyledTable_(
    body,
    ['Asignatura', 'Peso', 'Contenidos y producciones evaluables'],
    [
      ['Liderazgo y Emprendimiento (LYE)', '40 %', 'Identidad corporativa y misión (dic. y abr., 10 % c/u), Business Model escrito (25 %), Business Model Canvas (15 %), Diario/Bitácora de Decisiones e IA (dic. y abr., 10 % c/u) y defensas orales (20 %).'],
      ['Física y Química (FYQ)', '25 %', 'Informe preliminar con boceto y foto (10 %), Hoja Oficial de Taller y desglose de materiales (10 %), Informe Técnico Final Exhaustivo (30 %), prototipo físico y lanzamiento (30 %, incluyendo el contraste de altura por cinemática de lanzamiento vertical a partir del tiempo de vuelo), Diario de Vuelo — Fase II (10 %) y Diario de Vuelo — Fase III (10 %).'],
      ['Lengua Castellana (LEN)', '15 %', '4 géneros periodísticos y publicitarios (2,5 % cada uno): Nota de prensa (Fase I, CEO), Anuncio publicitario (Fase II, Marketing), Reportaje (Fase III, CEO) y Noticia (Fase IV, CEO); Dossier para Inversores (40 %, Marketing) y Pitch de Ventas oral (50 %).'],
      ['Economía (ECO)', '10 %', '4 entregas al 25 % cada una (en hojas sin fórmulas previas): Presupuesto inicial (Fase I), Presupuesto post-prototipo (Fase II), Ingresos-gastos reales (Fase III) y Estudio de Variaciones Previsión vs. Realidad (Fase IV).'],
      ['Matemáticas (MAT)', '5 %', '4 entregas al 25 % cada una en Fase II: elaboración del goniómetro, informe de distancia conocida, informe con dos mediciones (triangulación) e informe técnico final comparativo.'],
      ['Inglés (ING)', '5 %', 'Expresión oral / presentación (micro-pitch de patrocinio, 70 %) y redacciones escritas (30 %).']
    ],
    [130, 45, 320]
  );

  addHeading_(body, '3.3. Metodología', 2);
  addParagraph_(
    body,
    'El proyecto combina cuatro pilares metodológicos complementarios que mantienen la tensión creativa durante todo el curso:'
  );
  addBullet_(body, '**Aprendizaje Basado en Proyectos (ABP) y reto experimental:** todo contenido teórico se moviliza para resolver problemas concretos del cohete o de la empresa.');
  addBullet_(body, '**Aprendizaje cooperativo con interdependencia real:** los cinco roles obligan a negociar prioridades (por ejemplo, Técnico pide material, Finanzas verifica el saldo y Operaciones recepciona el pedido).');
  addBullet_(body, '**Simulación empresarial y economía circular:** las startups operan con una moneda simulada (€v) —con bloqueo automático si entran en números rojos—, firman contratos con plazos, diseñan sus propias fórmulas en las hojas de cálculo y pueden vender piezas sobrantes a otros equipos.');
  addBullet_(body, '**Gamificación ética y uso responsable de la IA:** existe un sistema motivacional opcional con clasificación, 45 insignias sorpresa y cartas de equipo, totalmente separado de la nota académica para que el juego motive sin distorsionar la evaluación LOMLOE.');

  addHeading_(body, '3.4. Recursos utilizados', 2);
  addBullet_(body, '**Recursos materiales y de taller (bajo coste):** botellas PET recicladas, cartón/plástico para aletas, tapones de corcho, bicarbonato sódico, vinagre, materiales sencillos para el goniómetro y espacio exterior del centro para lanzamientos supervisados. Se controla además el gasto real aproximado de cada material para evitar cargas económicas innecesarias a las familias.');
  addBullet_(body, '**Recursos didácticos propios:** plantillas estandarizadas en Google Docs y Hojas de Cálculo para los 24 entregables, un mantel de trabajo impreso en A3 para la mesa de cada startup y un mapa visual de fases y entregas.');
  addBullet_(body, '**Recursos humanos:** coordinación conjunta del profesorado de las seis materias implicadas y sesiones de seguimiento periódico.');

  addCallout_(
    body,
    'Recurso de apoyo extra — Herramienta digital propia y periódico escolar «Órbita.»\nPara ordenar la logística de 6 clases a la vez sin perder el foco en el aula, el proyecto se apoya en una aplicación web propia diseñada a medida que actúa como «cuaderno de gestión común»: centraliza la cuenta virtual de cada startup, los pedidos de material, el registro de vuelos de prueba y la entrega de enlaces.\nJunto a ella se publica el periódico escolar «Órbita.» (en versión digital e impresa), donde ven la luz las mejores piezas periodísticas del alumnado (nota de prensa, reportajes y noticias) y anuncios de las startups. Como criterio irrenunciable de protección al menor, todo el entorno funciona de manera cerrada y segura, sin chats abiertos ni campos de texto libre para los estudiantes.',
    'guide'
  );
}

function construirEjemplosActividades_(body) {
  addHeading_(body, '4. Ejemplos de actividades y trabajos realizados por el alumnado', 1);
  addParagraph_(
    body,
    'A continuación se recogen muestras representativas de los productos elaborados por los equipos en el aula (todas ellas presentadas sin datos personales identificativos del alumnado):'
  );

  const ejemplos = [
    ['Ejemplo 1 · Identidad corporativa y marca (LYE / Marketing)', '[PENDIENTE: Insertar aquí captura o imagen del logotipo, nombre y eslogan de una startup real + 2 líneas explicando la actividad]'],
    ['Ejemplo 2 · Diseño técnico y Hoja de Taller (Física y Química)', '[PENDIENTE: Insertar aquí foto o extracto del boceto preliminar del cohete / Hoja de Taller + pie explicativo]'],
    ['Ejemplo 3 · Gestión económica sin fórmulas previas (Economía)', '[PENDIENTE: Insertar aquí captura del Presupuesto inicial o tabla elaborada por un grupo de Finanzas]'],
    ['Ejemplo 4 · Medición con goniómetro, tiempo de vuelo y lanzamiento de prueba (Matemáticas / FyQ)', '[PENDIENTE: Insertar aquí fotografía del goniómetro construido, de un lanzamiento supervisado en el patio o una muestra del contraste entre trigonometría y cinemática]'],
    ['Ejemplo 5 · Comunicación y periódico escolar «Órbita.» (Lengua / Marketing)', '[PENDIENTE: Insertar aquí recorte de una pieza de Lengua (nota de prensa, anuncio publicitario, reportaje o noticia) o campaña publicada en Órbita.]'],
    ['Ejemplo 6 · Apoyo visual del proyecto (Opcional)', '[PENDIENTE: Insertar aquí una vista de la herramienta de apoyo o del mantel A3 en mesa de trabajo]']
  ];

  for (const [tituloEj, instruccion] of ejemplos) {
    addHeading_(body, tituloEj, 3);
    addCallout_(body, instruccion, 'warn');
  }
}

function construirEvaluacionYConclusiones_(body) {
  addHeading_(body, '5. Evaluación y conclusiones', 1);

  addHeading_(body, '5.1. Sistema de evaluación y seguimiento', 2);
  addParagraph_(
    body,
    'La evaluación combina la valoración continua de los 24 productos realizados en equipo con la evaluación práctica del prototipo físico y lanzamiento (Física y Química), redacciones escritas (Inglés) y las defensas orales (Inglés, Lengua y Liderazgo y Emprendimiento). Cada asignatura evalúa sus criterios mediante rúbricas compartidas con criterios y niveles de logro claros, publicadas desde el comienzo del curso.'
  );
  addParagraph_(
    body,
    'El flujo de trabajo incorpora una dinámica de revisión formativa: cuando un entregable llega incompleto, el docente puede devolverlo para su subsanación con un motivo concreto antes de la calificación definitiva. Asimismo, existe un buzón confidencial hacia el profesorado para detectar de forma discreta desequilibrios internos en los equipos e intervenir a tiempo en el aula.'
  );
  addParagraph_(
    body,
    'Un principio esencial del proyecto es la separación total entre la evaluación curricular y la competición: ni las insignias, ni la clasificación de la liga interna ni el Concurso Final de mayo suman o restan nota académica.'
  );

  addHeading_(body, '5.2. Resultados y valoración de la experiencia', 2);
  addParagraph_(
    body,
    '[PENDIENTE: Completar con los datos reales disponibles hasta la fecha —por ejemplo: porcentaje de entregas completadas en las fases ya cerradas, nivel de implicación observado en los distintos roles, resultados de una breve encuesta de satisfacción al alumnado o valoración del claustro participante—].'
  );
  addBullet_(body, '**Indicador de participación:** [PENDIENTE: % de startups activas / entregas a tiempo].');
  addBullet_(body, '**Percepción del alumnado:** [PENDIENTE: resumen de opiniones o cita anónima representativa].');
  addBullet_(body, '**Valoración docente:** [PENDIENTE: impacto percibido en la coordinación entre materias y en la motivación del aula].');

  addHeading_(body, '5.3. Conclusiones, aprendizajes y líneas de mejora', 2);
  addParagraph_(
    body,
    'La experiencia demuestra que es posible articular un proyecto interdisciplinar ambicioso en 4.º de ESO sin diluir el rigor de cada asignatura. El hilo conductor del cohete y la startup actúa como un potente motor emocional, mientras que los roles definidos y las rúbricas comunes garantizan que cada estudiante sepa qué se espera de su trabajo.'
  );
  addParagraph_(
    body,
    'Entre los principales aprendizajes destacan la importancia de acotar bien las fases temporales, la necesidad de controlar los costes de materiales para asegurar la equidad entre familias y el valor de ofrecer retroalimentación temprana antes de cerrar cada etapa. Como línea de futuro, el modelo es fácilmente transferible a otros centros —incluso en formato analógico sin necesidad de la aplicación de apoyo— y admite nuevas ampliaciones, como simulaciones de mercado más avanzadas o jornadas abiertas con familias en la fase final.'
  );
}

function construirBibliografiaYAnexos_(body) {
  addHeading_(body, '6. Bibliografía y normativa de referencia', 1);
  addBullet_(body, 'Ley Orgánica 3/2020, de 29 de diciembre, por la que se modifica la Ley Orgánica 2/2006, de Educación (LOMLOE), y Real Decreto 217/2022, de 29 de marzo, por el que se establece la ordenación y las enseñanzas mínimas de la Educación Secundaria Obligatoria.');
  addBullet_(body, '[PENDIENTE: Añadir aquí el Decreto autonómico de currículo de ESO correspondiente a tu comunidad autónoma].');
  addBullet_(body, 'Reglamento (UE) 2016/679 (RGPD), Ley Orgánica 3/2018 (LOPDGDD) y orientaciones de la Agencia Española de Protección de Datos (AEPD) sobre privacidad y uso seguro de plataformas digitales con menores en centros educativos.');
  addBullet_(body, 'UNESCO (2023) / INTEF: orientaciones para el uso ético y responsable de la inteligencia artificial generativa en educación.');
  addBullet_(body, '[PENDIENTE: Si deseas citar manuales concretos de ABP, aprendizaje cooperativo o didáctica de las ciencias que hayas consultado, añádelos aquí con autor, año y título].');

  addHeading_(body, 'Anexo · Materiales didácticos y recursos en soporte informático', 1);
  addParagraph_(
    body,
    'Como complemento fuera del límite de páginas de esta memoria, la candidatura se acompaña de los siguientes materiales en soporte digital:'
  );
  addStyledTable_(
    body,
    ['Recurso adjunto', 'Descripción breve'],
    [
      ['Mantel de Startup (A3)', 'Lámina de trabajo de mesa para guiar al alumnado en clase con los hitos y roles.'],
      ['Mapa de Entregables (A3)', 'Esquema visual de las 5 fases y las 24 producciones de las seis asignaturas.'],
      ['Guía de Evaluación y Rúbricas', 'Documento de coordinación docente con criterios y niveles de logro comunes.'],
      ['Ejemplar de «Órbita.»', 'Muestra del periódico escolar del proyecto en su edición digital/impresa.'],
      ['Guía de Insignias y Motivación', 'Catálogo visual de los retos transversales separados de la nota académica.'],
      ['[PENDIENTE: Vídeo o enlace de muestra]', '[PENDIENTE: Breve vídeo de lanzamiento o acceso de demostración a la herramienta de apoyo].']
    ],
    [165, 330]
  );
}

/* ============================================================================
 * HELPERS DE MAQUETACIÓN EDITORIAL (GOOGLE DOCS API)
 * ============================================================================ */

function configurarPaginaA4_(body) {
  body.setPageWidth(THEME.page.width);
  body.setPageHeight(THEME.page.height);
  body.setMarginTop(THEME.page.marginTop);
  body.setMarginBottom(THEME.page.marginBottom);
  body.setMarginLeft(THEME.page.marginLeft);
  body.setMarginRight(THEME.page.marginRight);
}

function configurarEncabezadoPie_(doc, textoHeader, textoFooter) {
  const header = doc.addHeader();
  const hp = header.getParagraphs()[0];
  hp.setText(textoHeader);
  hp.setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
  hp.editAsText()
    .setFontFamily(THEME.font.body)
    .setFontSize(8.5)
    .setForegroundColor(THEME.colors.muted);

  const footer = doc.addFooter();
  const fp = footer.getParagraphs()[0];
  fp.setText(textoFooter);
  fp.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  fp.editAsText()
    .setFontFamily(THEME.font.body)
    .setFontSize(8.5)
    .setForegroundColor(THEME.colors.muted);
}

function addHeading_(body, text, level) {
  const p = body.appendParagraph(text);
  const headingMap = {
    1: DocumentApp.ParagraphHeading.HEADING1,
    2: DocumentApp.ParagraphHeading.HEADING2,
    3: DocumentApp.ParagraphHeading.HEADING3
  };
  const sizeMap = { 1: 14, 2: 11.5, 3: 10.5 };
  const colorMap = {
    1: THEME.colors.primary,
    2: THEME.colors.accent,
    3: THEME.colors.secondary
  };

  p.setHeading(headingMap[level] || DocumentApp.ParagraphHeading.HEADING2);
  p.setSpacingBefore(level === 1 ? 14 : 10);
  p.setSpacingAfter(4);
  p.editAsText()
    .setFontFamily(THEME.font.title)
    .setFontSize(sizeMap[level] || 11)
    .setBold(true)
    .setForegroundColor(colorMap[level] || THEME.colors.primary);
  return p;
}

function addParagraph_(body, text) {
  const p = body.appendParagraph('');
  p.setSpacingBefore(0);
  p.setSpacingAfter(6);
  p.setLineSpacing(1.18);
  aplicarEstiloRichText_(p, text, {
    font: THEME.font.body,
    size: 10,
    bold: false,
    color: THEME.colors.text
  });
  return p;
}

function addBullet_(body, text) {
  const li = body.appendListItem('');
  li.setGlyphType(DocumentApp.GlyphType.BULLET);
  li.setSpacingBefore(0);
  li.setSpacingAfter(4);
  li.setLineSpacing(1.15);
  aplicarEstiloRichText_(li, text, {
    font: THEME.font.body,
    size: 10,
    bold: false,
    color: THEME.colors.text
  });
  return li;
}

/**
 * Callout editorial mediante tabla 1x2 sin bordes (barra de color + contenido).
 */
function addCallout_(body, text, type) {
  const isWarn = type === 'warn';
  const isGuide = type === 'guide';
  const bg = isWarn ? THEME.colors.calloutWarnBg : (isGuide ? THEME.colors.calloutGuideBg : THEME.colors.calloutInfoBg);
  const bar = isWarn ? THEME.colors.calloutWarnBar : (isGuide ? THEME.colors.calloutGuideBar : THEME.colors.calloutInfoBar);

  const table = body.appendTable([[' ', '']]);
  table.setBorderWidth(0);

  const row = table.getRow(0);
  const barCell = row.getCell(0);
  const contentCell = row.getCell(1);

  barCell.setWidth(5);
  barCell.setBackgroundColor(bar);
  barCell.setPaddingTop(4);
  barCell.setPaddingBottom(4);
  barCell.setPaddingLeft(0);
  barCell.setPaddingRight(0);
  barCell.getParagraphs()[0].editAsText().setFontSize(1);

  contentCell.setWidth(THEME.page.contentWidth - 5);
  contentCell.setBackgroundColor(bg);
  contentCell.setPaddingTop(8);
  contentCell.setPaddingBottom(8);
  contentCell.setPaddingLeft(12);
  contentCell.setPaddingRight(10);

  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const p = i === 0 ? contentCell.getParagraphs()[0] : contentCell.appendParagraph('');
    p.setSpacingBefore(0);
    p.setSpacingAfter(i === lines.length - 1 ? 0 : 4);
    p.setLineSpacing(1.15);
    aplicarEstiloRichText_(p, lines[i], {
      font: THEME.font.body,
      size: 9.5,
      bold: i === 0 && lines.length > 1,
      color: THEME.colors.text
    });
  }

  const spacer = body.appendParagraph('');
  spacer.setSpacingBefore(0);
  spacer.setSpacingAfter(4);
  spacer.editAsText().setFontSize(2);
}

function addKeyValueTable_(body, pairs, col1Width, col2Width) {
  const table = body.appendTable(pairs.map(([k, v]) => [k, '']));
  table.setBorderColor(THEME.colors.border);
  table.setBorderWidth(0.75);

  for (let i = 0; i < pairs.length; i++) {
    const row = table.getRow(i);
    const c1 = row.getCell(0);
    const c2 = row.getCell(1);

    c1.setWidth(col1Width);
    c1.setBackgroundColor(THEME.colors.zebra);
    c1.setPaddingTop(6);
    c1.setPaddingBottom(6);
    c1.setPaddingLeft(8);
    c1.setPaddingRight(8);
    const p1 = c1.getParagraphs()[0];
    p1.setSpacingBefore(0);
    p1.setSpacingAfter(0);
    p1.editAsText()
      .setFontFamily(THEME.font.body)
      .setFontSize(9.5)
      .setBold(true)
      .setForegroundColor(THEME.colors.primary);

    c2.setWidth(col2Width);
    c2.setBackgroundColor(THEME.colors.white);
    c2.setPaddingTop(6);
    c2.setPaddingBottom(6);
    c2.setPaddingLeft(8);
    c2.setPaddingRight(8);
    const p2 = c2.getParagraphs()[0];
    p2.setSpacingBefore(0);
    p2.setSpacingAfter(0);
    aplicarEstiloRichText_(p2, pairs[i][1], {
      font: THEME.font.body,
      size: 9.5,
      bold: false,
      color: THEME.colors.text
    });
  }

  const spacer = body.appendParagraph('');
  spacer.setSpacingBefore(0);
  spacer.setSpacingAfter(4);
  spacer.editAsText().setFontSize(2);
}

function addStyledTable_(body, headers, rows, colWidths) {
  const data = [headers, ...rows.map(r => r.map(() => ''))];
  const table = body.appendTable(data);
  table.setBorderColor(THEME.colors.border);
  table.setBorderWidth(0.75);

  // Cabecera
  const headerRow = table.getRow(0);
  for (let c = 0; c < headers.length; c++) {
    const cell = headerRow.getCell(c);
    if (colWidths && colWidths[c]) cell.setWidth(colWidths[c]);
    cell.setBackgroundColor(THEME.colors.primary);
    cell.setPaddingTop(6);
    cell.setPaddingBottom(6);
    cell.setPaddingLeft(7);
    cell.setPaddingRight(7);
    const p = cell.getParagraphs()[0];
    p.setSpacingBefore(0);
    p.setSpacingAfter(0);
    p.editAsText()
      .setFontFamily(THEME.font.title)
      .setFontSize(9)
      .setBold(true)
      .setForegroundColor(THEME.colors.white);
  }

  // Filas de datos
  for (let r = 0; r < rows.length; r++) {
    const row = table.getRow(r + 1);
    const bg = r % 2 === 1 ? THEME.colors.zebra : THEME.colors.white;
    for (let c = 0; c < rows[r].length; c++) {
      const cell = row.getCell(c);
      if (colWidths && colWidths[c]) cell.setWidth(colWidths[c]);
      cell.setBackgroundColor(bg);
      cell.setPaddingTop(5);
      cell.setPaddingBottom(5);
      cell.setPaddingLeft(7);
      cell.setPaddingRight(7);
      const p = cell.getParagraphs()[0];
      p.setSpacingBefore(0);
      p.setSpacingAfter(0);
      p.setLineSpacing(1.12);
      aplicarEstiloRichText_(p, rows[r][c], {
        font: THEME.font.body,
        size: 9,
        bold: c === 0,
        color: THEME.colors.text
      });
    }
  }

  const spacer = body.appendParagraph('');
  spacer.setSpacingBefore(0);
  spacer.setSpacingAfter(4);
  spacer.editAsText().setFontSize(2);
}

/**
 * Aplica tipografía base y resalta automáticamente:
 *  - Bloques **negrita**
 *  - Etiquetas [PENDIENTE: ...] en ámbar suave (#FEF3C7 / #92400E)
 */
function aplicarEstiloRichText_(element, rawText, opts) {
  const cleanTokens = [];
  const pattern = /(\*\*[^*]+\*\*|\[PENDIENTE[^\]]*\])/g;
  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(rawText)) !== null) {
    if (match.index > lastIndex) {
      cleanTokens.push({ text: rawText.slice(lastIndex, match.index), type: 'plain' });
    }
    const token = match[0];
    if (token.startsWith('**')) {
      cleanTokens.push({ text: token.slice(2, -2), type: 'bold' });
    } else {
      cleanTokens.push({ text: token, type: 'pending' });
    }
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex < rawText.length) {
    cleanTokens.push({ text: rawText.slice(lastIndex), type: 'plain' });
  }

  const finalText = cleanTokens.map(t => t.text).join('');
  element.setText(finalText);
  if (!finalText.length) return;

  const textObj = element.editAsText();
  textObj
    .setFontFamily(opts.font)
    .setFontSize(opts.size)
    .setBold(Boolean(opts.bold))
    .setForegroundColor(opts.color);

  let cursor = 0;
  for (const part of cleanTokens) {
    const len = part.text.length;
    if (len > 0) {
      const start = cursor;
      const end = cursor + len - 1;
      if (part.type === 'bold') {
        textObj.setBold(start, end, true);
      } else if (part.type === 'pending') {
        textObj.setBold(start, end, true);
        textObj.setForegroundColor(start, end, THEME.colors.pendingText);
        textObj.setBackgroundColor(start, end, THEME.colors.pendingBg);
      }
    }
    cursor += len;
  }
}
