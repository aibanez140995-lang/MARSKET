# Catálogo Oficial de Logros — MARS-KET OS (40 Logros) · BORRADOR

> **Estado:** `Propuesto (Brainstorming 2026-12-05)` · Aportado por el Coordinador. Aún sin implementar.
> **Contexto EGM:** [`marsket-elephant`](../../.agents/skills/marsket-elephant/SKILL.md) (Zero-Text RGPD, Vanilla JS + Tailwind local, 44px BYOD, persistencia CDMON SQLite).
> **Hoja de ruta asociada:** Medallas y Cartas en **Fase II**, Liga y Eventos en **Fase II**, Bolsa (IPO) en **Fase III**, Quiniela en **Fase IV**, Final en **Fase V (19/05/2027)**. Acceso anticipado en empresas `TEST`.

---

## 1. Medallas por Rol (16 logros — 4 por departamento)

| Código | Rol | Nombre del Logro | Condición / Lógica de Cálculo en la App | Automatización |
| :--- | :--- | :--- | :--- | :--- |
| `CEO_01` | **CEO** | **Puntualidad Suiza** *(repetible por fase)* | Cerrar Fase II, III o IV con `0` multas por retraso en el `ledger` y sus entregables entregados (no aplica en Fase V). | 100 % Auto |
| `CEO_02` | **CEO** | **Desbloqueo Ejecutivo (HR)** | Abrir un expediente de inactividad en Recursos Humanos (`tipo = 'INACTIVIDAD'`) que pase a `RESUELTO` en `< 72h`. | 100 % Auto |
| `CEO_03` | **CEO** | **Sello de Calidad** | Lograr `3` entregables seguidos aprobados por el claustro sin haber pasado por estado `DEVUELTO`. | 100 % Auto |
| `CEO_04` | **CEO** | **Toque de Campana (IPO)** | Al entrar en Fase III, obtener una valoración bursátil inicial superior al valor base de salida *(conectar con sistema de bolsa)*. | 100 % Auto *(Fase III)* |
| `TEC_01` | **TEC** | **Cero Peso Muerto** | Registrar un lanzamiento validado con desviación estequiométrica <= ±10 % introduciendo gramos de NaHCO3, `ml` de ácido y `%` de concentración. | 100 % Auto |
| `TEC_02` | **TEC** | **Cazador de Chollos B2B** | Comprar material excedente en el Mercado Secundario a un precio inferior al del catálogo oficial `SUPERMARS-KET`. | 100 % Auto |
| `TEC_03` | **TEC** | **Laboratorio Secreto** | Desbloquear y homologar un componente exclusivo de I+D (cuando el docente pasa la solicitud a `APROBADA`). | 100 % Auto |
| `FIN_01` | **FIN** | **Tiburón del Brent y Ofertas** | Aprobar una compra ahorrando >= 15 % respecto al máximo histórico del Brent o aprovechando un descuento activado por Coordinación. | 100 % Auto |
| `FIN_02` | **FIN** | **Dividendo Estelar** *(repetible por fase)* | Repartir dividendos en €v al cierre de fase estando en el Top 3 de la clasificación en alguno de los criterios oficiales (Tip 3). | 100 % Auto |
| `OPS_01` | **OPS** | **Francotirador Trigonométrico** | Lograr una desviación < 5 % entre las dos mediciones angulares (`h1` y `h2`); opción de sugerencia automática en app + validación docente. | Híbrido *(Auto / 1 clic)* |
| `OPS_02` | **OPS** | **Cadena de Montaje** | Completar `5` órdenes seguidas aprobadas y ensambladas en taller sin cuellos de botella ni rechazos. | 100 % Auto |
| `OPS_03` | **OPS** | **¿Eres humano o IA?** | Registrar `7` usos válidos en el Botón IA (`bitacora_ia`) por un rol en una misma fase, o alcanzar `15` registros entre todo el equipo. | 100 % Auto |
| `MKT_01` | **MKT** | **Ronda de Financiación** | Captar y validar en la app un patrocinio oficial de nivel `PLATA` o `ORO`. | 100 % Auto |
| `MKT_02` | **MKT** | **Impacto Supernova** | Adquirir una campaña publicitaria y publicarla en la edición semanal de *Órbita.* | 100 % Auto |
| `MKT_03` | **MKT** | **Imán de Inversores** | Situarse entre las 3 startups más votadas en la quiniela «Favorito del Público» durante el Roadshow Final (Fase IV). | 100 % Auto |
| `MKT_04` | **MKT** | **Portada en Órbita.** | Conseguir la **primera noticia publicada** de la startup (`estado = 'PUBLICADA'` y vinculada a su `startup_id`) en el periódico digital *Órbita.* | 100 % Auto |

---

## 2. Logros Globales de Ecosistema y Fases (13 logros de equipo)

| Código | Nombre del Logro | Condición / Lógica de Cálculo en la App | Automatización |
| :--- | :--- | :--- | :--- |
| `GLB_01` | **Primer Encendido** | Registrar el primer lanzamiento de prueba con vídeo adjunto en estado `VALIDADO` en la Fase II. | 100 % Auto |
| `GLB_02` | **Salto de Troposfera (10 m)** | Alcanzar `altura_verificada_mm >= 10000`. | 100 % Auto |
| `GLB_03` | **Vuelo Estratosférico (20 m)** | Alcanzar `altura_verificada_mm >= 20000`. | 100 % Auto |
| `GLB_04` | **Frontera Kármán (35 m)** | Alcanzar `altura_verificada_mm >= 35000`. | 100 % Auto |
| `GLB_05` | **Récord Jove · Mayo 2026 (38 m)** | Superar el récord histórico del colegio del curso pasado: `altura_verificada_mm > 38000`. | 100 % Auto |
| `GLB_06` | **Eficiencia Orbital** | Alcanzar un Índice de Eficiencia (`E = altura_verificada_mm / coste_prototipo_ev`) superior a `20`. | 100 % Auto |
| `GLB_07` | **Superviviente del Evento AEE** | Realizar una operación (compra, venta B2B o ajuste presupuestario) en `< 48h` tras activarse una alerta de Evento AEE. | 100 % Auto |
| `GLB_08` | **Liquidez Activa** | Completar una venta exitosa de excedentes como empresa vendedora en el Mercado Secundario B2B. | 100 % Auto |
| `GLB_09` | **Unicornio de Aula (IPO)** | Alcanzar la máxima valoración bursátil de su clase (`A–F`) durante la Fase III. | 100 % Auto |
| `GLB_10` | **Línea de Vida Completa** | Tener todos los entregables obligatorios de Fases I, II y III aprobados antes de iniciar la Fase IV. | 100 % Auto |
| `GLB_11` | **Sinergia Departamental** | Conseguir que los `5` departamentos (`CEO`, `ING`, `FIN`, `OPS`, `MKT`) tengan al menos 1 medalla individual activa simultáneamente. | 100 % Auto |
| `GLB_12` | **Billete a la Final** | Clasificarse como la startup finalista de su clase (`A–F`) para el Gran Concurso Final del 19 de mayo. | 1 clic docente |
| `GLB_13` | **Leyenda MarsKet Gold** | Conquistar el Trofeo MarsKet Gold o uno de los 6 Galardones institucionales en la Fase V (19 de mayo). | 1 clic docente |

---

## 3. Logros Exclusivos y Competitivos (5 logros de cupo limitado o robables)

| Código | Nombre del Logro | Regla de Exclusividad y Cálculo en la App | Automatización |
| :--- | :--- | :--- | :--- |
| `EXC_01` | **Primer Contacto (First Flight)** | **Solo 1 empresa por clase (`A–F`):** Primera startup del aula en validar un lanzamiento de prueba con vídeo en Fase II. | 100 % Auto |
| `EXC_02` | **Monopolio del Récord (King of the Hill)** | **Robable (solo 1 empresa global a la vez):** Pertenece a la startup con el `MAX(altura_verificada_mm)` de toda la promoción; si otra la supera, le roba la medalla al instante. | 100 % Auto |
| `EXC_03` | **Ingeniero de Reacción Exprés** | **Solo las 3 primeras empresas por clase (`A–F`):** Primeras 3 startups del aula en validar en Fase II un lanzamiento con vídeo y ajuste estequiométrico limpio (<= ±10 %). | 100 % Auto |
| `EXC_04` | **Edición Especial (Portada n.º 1)** | **Solo 1 empresa global (o 1 por clase):** Primera startup en lograr que se publique una noticia suya en *Órbita.* | 100 % Auto |
| `EXC_05` | **Oro Olimpo** | **Solo startups de élite en inglés:** Haber conseguido el patrocinio máximo (`ORO: +500 €v`) en el micro-pitch. | 100 % Auto |

---

## 4. Logros Secretos `???` (6 logros ocultos)

| Código | Nombre del Logro | Condición Oculta (se revela al desbloquearlo) | Automatización |
| :--- | :--- | :--- | :--- |
| `SEC_01` | **¿Qué hace este botón?** (`???`) | Todos los miembros de la startup realizan al menos una acción útil en la plataforma dentro de las primeras `48h` tras lanzarse la Fase II. | 100 % Auto |
| `SEC_02` | **Resiliencia Apolo 13** (`???`) | Conseguir **`>= 8` vuelos verificados acumulados** (Fases II–III) con enlaces/evidencias de vídeo **únicas** en Google Drive adjuntadas. | 100 % Auto |
| `SEC_03` | **Broker de Wall Street** (`???`) | Completar una compra en el catálogo justo cuando el artículo/Petróleo Brent esté en su **precio mínimo histórico** de la fase. | 100 % Auto |
| `SEC_04` | **Equipo Sin Fisuras** (`???`) | Llegar al cierre de la Fase IV con `0` expedientes de conflicto o queja interna registrados en Recursos Humanos. | 100 % Auto |
| `SEC_05` | **Búho Orbital** (`???`) | Registrar una acción útil en la plataforma (orden, bitácora IA o lanzamiento) fuera del horario escolar (`20:00–23:59` o fin de semana). | 100 % Auto |
| `SEC_06` | **A quien madruga, Dios le ayuda** (`???`) | Registrar una acción útil en la plataforma a primera hora de la mañana (franja `06:00–08:00`, hora del servidor). | 100 % Auto |

---

# Análisis de Compatibilidad con la App Actual (Orchestrator · 2026-12-05)

## 🔴 A. Choques con reglas permanentes o con el modelo de datos (hay que decidir antes de diseñar)

1. **Privacidad HR (`CEO_02` y `SEC_04`) vs. Regla 18 (Buzón `DOC_2` 100 % confidencial):** Los reportes de inactividad llegan solo al Claustro y **nunca al CEO ni al resto**, garantizando el anonimato del socio que reporta. `CEO_02` supone que el CEO abre y ve el expediente; y `SEC_04` («0 expedientes») **delata indirectamente** quién tiene un reporte (quien no recibe la medalla sabe que hay una queja). *Propuesta:* retirar o sustituir ambas por logros no ligados a HR (p. ej. `CEO_02` = «Visado Exprés»: visar un entregable en `< 24h`; `SEC_04` = «Equipo en Sincronía»: todos los roles con actividad en cada semana de una fase).
2. **Verificación de `E` y del vídeo:** Hoy `flightTests` guarda `heightMm`, `efficiency`, `costEurV`, `naHCO3`, `vinegar` y `videoUrl`, pero **no existe** `verificado`, `altura_verificada_mm`, estado `VALIDADO`, concentración (`%`) ni `desviación estequiométrica`. Además, la **Regla 15** dice que el vídeo es **opcional**, y `GLB_01`, `EXC_01`, `EXC_03` y `SEC_02` lo exigen. Hace falta: campo de verificación docente por ensayo (`verifiedAt`, `verifiedBy`, `heightVerifiedMm`) y decidir si el vídeo pasa a obligatorio *solo para medallas* (manteniéndolo opcional para el trámite normal).
3. **Colisión de códigos `ING`:** `ING` ya es la **asignatura Inglés** (`FYQ, LYE, LEN, ECO, MAT, ING`). Usarlo también para el Técnico genera confusión en código y en pantalla. *Propuesta:* usar `TEC` (como el chip `TÉC` del Pulso Departamental) y mapear `FIN=FINANZAS`, `OPS=OPERACIONES_IA`, `MKT=MARKETING`.
4. **Hora y orden «primero» (`EXC_01`, `EXC_03`, `SEC_01`, `SEC_05`):** `flightTests.timestamp` y `updatedAt` salen del **reloj del navegador del alumno** (manipulable). Para «primeros» y «horario» hay que usar la **hora del servidor** o, mejor, `verifiedAt` (hora en que Coordinación verifica), que además da justicia entre clases.
5. **Multas por retraso (`CEO_01`):** En el `ledger` **no existe** hoy ninguna multa automática por retraso (solo sanciones AEE manuales en `sanctions`). Tras `v2.0.105` existe `firstDeliveredAt`, que permite calcular «entregado a tiempo / con retraso». *Propuesta:* redefinir `CEO_01` como «todos los entregables de la fase con `firstDeliveredAt` ≤ plazo y 0 sanciones».
6. **Medalla «Búho Orbital» (`SEC_05`):** Premiar actividad entre las 20:00–23:59 y fines de semana a alumnado de 14–16 años puede incentivar trabajar de noche. *Alternativa:* «Madrugador» (antes de las 08:00) o «Primero en llegar» a un evento, o limitarla a fin de semana sin franja nocturna. Decisión pedagógica tuya.

## 🟡 B. Dependen de módulos que aún no existen (se activan cuando se construyan)

- **Liga + Dividendos:** `FIN_02`, `GLB_12`.
- **Bolsa / IPO (Fase III):** `CEO_04`, `GLB_09`.
- **Petróleo (Brent) y Eventos AEE:** `FIN_01`, `SEC_03`, `GLB_07` (necesitan histórico mín/máx y registro de eventos con fecha).
- **Quiniela «Favorito del Público» (Fase IV):** `MKT_03`.
- **Campañas publicadas en «Órbita.» (`MKT_02`):** hoy las campañas de Marketing (`MK-HYB`, `MK-SUP`) **no se publican** en «Órbita.»; hay que definir cómo se enlazan.
- **`MKT_04` / `EXC_04` «noticia de la startup»:** en «Órbita.» las noticias las publica **Coordinación** (`status = 'PUBLISHED'`, sin `startup_id`). Lo más parecido hoy son las **Notas de Prensa `DOC_15` del CEO**. Habría que decidir si eso cuenta (y entonces la medalla sería del CEO/Marketing) o si se añade un campo `coId` a la noticia.

## 🟢 C. Ya encajan bien con datos existentes

- Alturas `GLB_02–05`: se guarda `heightMm` (10 m = 10000 mm ✓). `GLB_05` (38 m del curso pasado) solo es una constante configurable.
- `ING_02` (B2B más barato que catálogo), `GLB_08` (venta B2B), `OPS_03` (`aiPrompts` aprobados por rol y fase), `ING_03` (`pendingCustom` aprobada), `MKT_01` y `EXC_05` (`co.sponsorData.tier`), `OPS_02` (órdenes), `CEO_03` (con matiz de abajo), `GLB_10`, `GLB_11`, `GLB_12/13` (se apoyan en `finalContest` de Coordinación), `SEC_01` (`co.loginStats.roles` ya cuenta accesos por rol), `SEC_02` (cuenta de `flightTests`).

## 🔧 D. Detalles técnicos a vigilar (lecciones de la auditoría de persistencia)

1. **Guardar los logros ganados** en `co.achievements = { CODIGO: { earnedAt, phase, meta } }` (permanentes, con fecha) y **no recalcularlos solo al pintar**: si el alumno borra un ensayo (`deletedFlightTestIds`) o se edita algo, la medalla no debe desaparecer.
2. **Las exclusivas y robables (`EXC_*`) deben decidirse en servidor** (PHP, dentro de una transacción) para evitar carreras entre dos equipos que validen a la vez; y guardarse con un **endpoint atómico** (como `SAVE_GRADE` o `orbita/save`) para no perderse por un `409`.
3. **`CEO_03` (3 entregables seguidos sin devolución):** hoy, al reenviar, se borran `returnByTeacher/wasTeacherReturned`. Hace falta un contador `returnCount` por entregable para recordar que hubo devolución.
4. **`EXC_02` (robable):** guardar el historial de propietarios (`recordHistory`) para poder mostrar en «Órbita.» «Nuevo récord, le quita la corona a X».
5. **Zero-Text:** todo el catálogo es automático ✓ (sin campos libres). El detalle de quién la tiene debe ser Zero-PII (solo startup y rol, nunca nombres de alumnos).
6. **Los logros no deben tocar la nota LOMLOE** (Regla 15: Fase V no suma nota curricular); conviene dejarlo explícito.

---

## ✅ Decisiones Resueltas (2026-12-05)

1. **HR (`CEO_02`, `SEC_04`):** Se mantienen tal cual; los logros pertenecen a la **empresa**, no a alumnos individuales.
2. **Verificación de `E`:** Coordinación verifica cada lanzamiento (1 clic). Se añadirá un **banner de aviso** indicando que sin vídeo adjunto, la `E` no es válida para los cálculos oficiales.
3. **Código de rol Técnico:** Se usa **`TEC`** en lugar de `ING` (`TEC_01`, `TEC_02`, `TEC_03`) para evitar colisión con la asignatura Inglés (`ING`).
4. **`GLB_06` (`E > 20`):** Se mantiene `E > 20` (el segundo mejor cohete del curso pasado alcanzó 18 m, por lo que superar los 30 m no es fácil).
5. **`FIN_02`:** «Tip 3» significa **«Top 3»**. Los criterios oficiales de la Liga están aún por determinar.
6. **Recompensas:** Las medallas otorgan **prestigio**; se valorará añadirlas al sistema de clasificación de la Liga cuando se diseñe (irá todo en la misma actualización).
7. **Noticias de startup y publicidad en «Órbita.» (`MKT_04`, `EXC_04`, `MKT_02`):** Se vincularán los **entregables de Lengua (`LEN`)** y se añadirá también en las **acciones publicitarias de Marketing** una vinculación con **Coordinación** para publicar en «Órbita.».
8. **`SEC_05` y nuevo `SEC_06`:** Se mantiene `SEC_05` (*Búho Orbital*) y se añade `SEC_06` — **«A quien madruga, Dios le ayuda»** (`???`).
9. **Medallas repetibles (`CEO_01`, `FIN_02`):** Se mostrarán como una **insignia con estrellas**.
