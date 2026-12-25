# Plan de Mejora Post-Revisión Externa #1 — Especificación EGM y Plan de Acción en 5 Bloques

> **Contexto Arquitectónico Maestro (`GoldfishContext`):** [MARS-KET OS Architecture & Constraints](../../.agents/skills/marsket-elephant/SKILL.md)
> **Línea base evaluada:** [Revisión Externa a Ciegas #1 (`2026-12-25`, `v2.1.69` · `7,37 / 10`)](../reviews/external_review_2026-12-25.md)
> **Fecha:** `2026-12-25`
> **Estado:** `Aprobado EGM · Plan de Acción en 5 Bloques (0 % código)`
> **Tribunal EGM aplicado:** `egm-design` · `egm-codebase-details` · `egm-zoom-out` · `egm-inventive-catalyst`

---

## 1. Resumen Ejecutivo y Decisiones Cerradas con Coordinación

Este documento traduce las ideas seleccionadas de la **Revisión Externa #1** en un **Plan de Acción en 5 bloques independientes y reversibles**, ya blindado tras pasar por el Tribunal Elephant-Goldfish (EGM).

### Decisiones cerradas (inmutables salvo revisión expresa)
1. **Coevaluación Zero-Text por Fase:** evalúa **compañeros + autoevaluación** + **1 voto obligatorio `⭐ MVP`** (auto-voto bloqueado), con **1 solo envío definitivo** por fase, opción **«Puesto vacante»** para startups de 4 socios y alerta temprana docente al recibir rojos de **`>= 2` compañeros distintos** (ignorando la autoevaluación).
2. **Acuse de Recibo Confidencial HR:** aplica a **ambos** hitos (`WARN_HR_REPORT` y `RESOLVE_HR_REPORT`), con canal **100 % silencioso (*Pull-Only*)** dentro del propio Buzón Confidencial (cero popups, cero badges, cero `co.notifications`) y aislamiento por puesto exacto (`rawRole`) en `ETag`, `sanitizeStateForClient()` y sesión local.
3. **Glosario táctil:** **descartado** por decisión de Coordinación (no se implementa).
4. **IGE Híbrido `90 % P90 + 10 % Máximo`:** fórmula `ratio = 0.90 × min(1, x / P90) + 0.10 × min(1, x / Max)` sobre startups reales con valor `> 0` (fallback a `Max` si `< 5` equipos con vuelo verificado), con congelación de baremo (`window.benchmarkSnap`) en Duelos de Fase III.
5. **Fase V — Finalistas Extra (Wildcards) + Seguro de 2.º Lanzamiento:**
   - Plazas extra `wildcards: []` (`0`, `1` o `2` configurables; sugerencia automática W1 = mejor `E` no clasificada, W2 = mejor `IGE` no clasificado).
   - Seguro en **2 modalidades** editables por Coordinación: **Estándar (`500 €v`, «Doble o Nada»)** y **Premium (`900 €v`, «Mejor de 2»)**.
   - Solo contratan **finalistas clasificados** (`CEO` o `FINANZAS`), con **upgrade `+400 €v`** permitido antes del cierre de ventana y **reembolso automático en Libro Mayor** si Coordinación sustituye a un finalista asegurado.
   - Ejecución en **2 Rondas** (Ronda 1 todos → 60 s decisión → Ronda 2) sin sumar al coste `C` del cohete en `E = Altura / Coste` ni a nota curricular.
6. **Alcance excluido o diferido:**
   - **Inglés (`ING`) y Matemáticas (`MAT`):** sin cambios por ahora.
   - **Al terminar el curso:** Desacoplamiento «Configuración de Centro» (*white-label*) y modularización de `api/index.php` (los módulos nuevos ya nacen en ficheros separados como `api/peer_eval.php` para no engordar `api/index.php`).
   - **Próximo curso (`2027-2028`):** «Misiones Consorcio de Clase» (retos cooperativos por clase en *Órbita.*).

---

## 2. Invariantes Transversales Obligatorias (EGM Pre-Conditions)

Antes de ejecutar cualquier bloque, se respetarán sin excepción estas 6 garantías verificadas contra el código real:
1. **`ETag` y `sanitizeStateForClient()` con `$viewerRole`:** incluir el puesto exacto (`rawRole`, diferenciando `AUXILIAR` de su departamento) en `$readerScope` (`student_<coId>_<rawRole>`) en `GET /api/state`, `POST /api/state` y `GET /api/company/:cid/version`.
2. **Aislamiento en Chromebook/PC compartido:** purgar datos privados del rol (`myHrReceipts`, notificaciones `privateToRole`, estado de coevaluación) en `sanitizeForLocalStorage()`, `auth.logout()` y cambio de rol en `_doCompleteLogin()`.
3. **Protección server-authoritative en 5 puntos** para cualquier campo nuevo en `co`: `POST /api/state` alumno (`$docField`), `POST /api/state` docente (`$coordProtectedField`), `reconcileCompanyFromStateToCompanyState()`, `normalizeCompanyDictsForJson()`/`finalizeEmptyMapObjectsForJsonServer()`, y `applyResetWinner()` + `buildSeededTestCompanyPayloadServer()`.
4. **`Object.seal(state)`:** declarar cualquier nueva propiedad `this.*` de `js/state.js` dentro de `const state = { ... }`.
5. **Cero BOM + Tailwind compilado + Whitelist CDMON:** cualquier archivo PHP nuevo (p. ej. `api/peer_eval.php`) se añade a `filesToUpload` en `tools/deploy-cdmon.mjs`; toda clase Tailwind nueva debe existir en `css/tailwind.css`.
6. **Puerta de cierre por bloque:** `npm run test:all` en `PASS` + `0 BOM` + bump de versión en los 5 archivos (cuando se despliegue) + Tribunal Goldfish aislado `3/3` (o `4/4` con UI) en `[PASS]`.

---

## 3. Plan de Acción en 5 Bloques (Orden Óptimo)

### Bloque 1 — Escudo CI/CD y Subida Segura a CDMON
**Objetivo:** Impedir que ningún push con error PHP, BOM UTF-8 o test roto llegue a producción y eliminar credenciales expuestas en línea de comandos.

- **Archivos implicados:**
  - `.github/workflows/deploy-cdmon.yml`
  - `tools/audit-integrity.mjs`
  - `tools/deploy-cdmon.mjs`
- **Cambios técnicos exactos:**
  1. Integrar en `tools/audit-integrity.mjs` la comprobación de **`0` archivos con UTF-8 BOM** restringida a extensiones de texto del proyecto (`.php`, `.js`, `.mjs`, `.html`, `.css`, `.json`, `.htaccess`, `.yml`, excluyendo binarios y `.git/`).
  2. Añadir en `.github/workflows/deploy-cdmon.yml`, antes del paso de despliegue:
     - `shivammathur/setup-php@v2` (`php-version: '8.2'`, extensiones `pdo_sqlite, sqlite3, mbstring, curl, json`).
     - `php -l api/index.php api/db.php api/gamification.php api/contracts.php` (y cualquier `api/*.php` nuevo).
     - `npm run test:all` (unitarios + integración + `audit-integrity.mjs` con check BOM).
  3. Endurecer `tools/deploy-cdmon.mjs`:
     - Sustituir `execSync` con `-u "${FTP_USER}:${FTP_PASS}"` por `execFileSync(CURL_BIN, args, { input: ... })` pasando credenciales por stdin (`-K -`), sin archivos temporales en disco ni exposición en `ps aux` ni shell-escaping.
     - Soporte opcional de FTPS cifrado (`FTP_TLS=1` → `--ssl-reqd`, **prohibido `-k/--insecure`**) tras validar en una ejecución `workflow_dispatch` controlada que el hostname TLS de CDMON coincide con el certificado CA del servidor.
- **Verificación:** Prueba en local (`npm run test:all`) + ejecución `workflow_dispatch` en GitHub Actions comprobando paso verde de `php -l`, tests, BOM y subida limpia.

---

### Bloque 2 — IGE Híbrido `90 % P90 + 10 % Máximo` y Congelación en Duelos
**Objetivo:** Evitar que un cohete atípico hunda el IGE de 29 equipos y garantizar que ningún equipo pierda puntos en un Duelo activo por récords ajenos.

- **Archivos implicados:**
  - `api/gamification.php`
  - `js/ui-docente-management.js` (trazabilidad en `openIgeBreakdownModal`)
  - `tests/unit/` (nuevo test dedicado de normalización P90 + Duelos)
- **Cambios técnicos exactos:**
  1. Crear helper puro `computeHybridP90MaxRatioServer(float $value, array $positiveVals): array` en `api/gamification.php`:
     - Toma solo valores estrictamente positivos (`> 0.0`) de startups reales (`!isTestCompanyArr`) de forma independiente para `H` y `E`.
     - Con `n === 0` → `ratio = 0.0`.
     - Con `1 <= n < 5` → fallback suave al máximo (`min(1.0, $value / $max)`), evitando oscilaciones artificiales al arrancar Fase II.
     - Con `n >= 5` → calcula `P90` por interpolación lineal estándar (`idx = 0.90 * (n - 1)` entre `floor(idx)` y `ceil(idx)`) con guarda `$p90 > 0` y devuelve:
       `ratio = 0.90 * min(1.0, $value / $p90) + 0.10 * min(1.0, $value / $max)`
  2. Aplicar el helper a `$hRatio` y `$eRatio` dentro de `computeAllCardMetricsServer()` (alimentando tanto el bloque Técnico como la barra `TEC`, con parámetro opcional `?array $fixedBenchmarks = null`).
  3. **Congelación en Duelos (`OPEN_DUEL_WINDOW` y `computeDuelWindowLiveScoresServer`):**
     - Etiquetar cada ventana nueva con `igeFormulaVersion: 'v2_p90_hybrid'` (las ventanas previas sin campo mantienen `'v1_max'` para no corromper cierres en curso).
     - Al abrir ventana, congelar `window.benchmarkSnap = { p90H, maxH, p90E, maxE, sampleH, sampleE }` y evaluar `igeForDuel` contra ese snapshot congelado durante toda la ventana (cero bajadas fantasma por récords ajenos).
  4. Exponer `p90H`, `maxH`, `p90E`, `maxE`, `sampleSizeH`, `sampleSizeE` y `techNormMode` en `coordBreakdown` y mostrarlos en `openIgeBreakdownModal()` (solo Coordinación).
- **Verificación:** Tests unitarios con `0`, `1`, `4`, `5` y `30` startups + outlier extremo `10×` + prueba de `ΔIGE_duelo === 0.0` para equipo pasivo cuando un rival bate récord durante ventana abierta.

---

### Bloque 3 — Acuse Confidencial HR *Pull-Only* y Aislamiento por Rol
**Objetivo:** Confirmar al alumno denunciante que el claustro actuó (`WARN` y `RESOLVE`) con invisibilidad física total ante compañeros de mesa y cero fugas de caché o `localStorage` en PCs compartidos.

- **Archivos implicados:**
  - `api/index.php` (`SUBMIT_HR_REPORT`, `WARN_HR_REPORT`, `RESOLVE_HR_REPORT`, `sanitizeStateForClient`, `GET/POST /api/state`, `GET /api/company/:cid/version`)
  - `js/state.js` (`sanitizeForLocalStorage`, `mergeData`)
  - `js/auth.js` (`_doCompleteLogin`, `logout`)
  - `js/ui-core.js` (`renderUnifiedAlertsBar`, `openNotificationTarget`)
  - `js/ui-empresa-core.js` (`renderNotifications`, `dismissNotification`, `dismissAllRoleNotifications`)
  - `js/ui-empresa-gov-brand.js` (tarjeta `🔒 Buzón confidencial al profesorado`)
  - `tests/unit/` (test de confidencialidad `ETag` por rol, `AUXILIAR` y purga `localStorage`)
- **Cambios técnicos exactos:**
  1. **`SUBMIT_HR_REPORT`:** guardar `'reportingRawRole' => $rawRole` (normalizando `OPERACIONES` → `OPERACIONES_IA`). Para reportes legacy sin `reportingRawRole`, derivar prefijo antes de `' ('` y validar con lista blanca de roles; si es ambiguo, no exponer acuse.
  2. **Idempotencia en `WARN_HR_REPORT` y `RESOLVE_HR_REPORT`:** impedir re-resolver un reporte ya `RESUELTO` y evitar duplicados en `WARN_HR_REPORT`.
  3. **`$viewerRole` en `sanitizeStateForClient()` y `ETag`:** propagar `$rawRole` en `$readerScope = 'student_' . $coId . '_' . $rawRole` en `GET /api/state`, `POST /api/state` y `GET /api/company/:cid/version`.
  4. **Acuse *Pull-Only* (`myHrReceipts`, fuera de `co.notifications`):**
     - `sanitizeStateForClient()` inyecta en memoria de respuesta (nunca guardado en `state` ni `localStorage`) `co.myHrReceipts = [{ id, status, warnedAt, resolvedAt, updatedAt, reportedDept }]` filtrado estrictamente por `reportingRawRole === $viewerRole`.
     - En `js/ui-empresa-gov-brand.js`, dentro del Buzón Confidencial, añadir bloque `<details>` **cerrado por defecto** con título neutro idéntico para todo el alumnado (`📋 Estado de comunicaciones con tutoría`), mostrando estados neutros (`🔵 Recibido`, `🟡 En seguimiento`, `🟢 Cerrado`) y ocultando el departamento reportado tras un segundo toque `👁️ Ver detalle`. Cero toasts, cero badges en campana.
     - Al enviar un reporte nuevo, el texto de confirmación informa en 1 línea: *"Por tu privacidad en clase, no mostraremos alertas emergentes; vuelve aquí cuando estés solo para ver el estado."*
  5. **Blindaje del aviso `WARN` al reportado:** marcar la notificación saliente de `WARN_HR_REPORT` con `privateToRole: $targetRole`, purgarla en servidor para cualquier otro rol (incl. `CEO` y `AUXILIAR` del departamento), proteger `privateToRole` contra forja/pérdida en `POST /api/state`, excluir `privateToRole` de `missingFromServer` en `mergeData()`, limpiar en `auth.logout()` / cambio de rol en `_doCompleteLogin()` y exigir coincidencia estricta `rawRole === n.privateToRole` en los 4 filtros de notificaciones cliente.
- **Verificación:** Tests automatizados cubriendo `AUXILIAR (TECNICO)` vs `TECNICO` vs `CEO`, `ETag` distinto por puesto, purga de `privateToRole` en JSON/localStorage e idempotencia.

---

### Bloque 4 — Coevaluación Zero-Text por Fase (Tabla SQLite Propia + Mapa de Calor Docente)
**Objetivo:** Dar al claustro una radiografía confidencial por alumno al cierre de cada fase en `< 25 segundos`, 100 % RGPD (cero texto libre) y resistente a pactos de silencio o votos vengativos.

- **Archivos implicados:**
  - `api/db.php` (nueva tabla `peer_evaluations` con migración `PRAGMA user_version`)
  - **Nuevo módulo `api/peer_eval.php`** (lógica de envío, agregación, detectores y exportación — registrado en `tools/deploy-cdmon.mjs`)
  - `api/index.php` (enrutamiento `/api/peer-eval/submit` y `/api/peer-eval/report`, integración en `force_backup`, `restore_server_backup`, `admin/reset`, `reset-test-company`, purga `deletedCompanyIds`, `config.peerEvalPhase` y booleano `hasActiveAuxiliar`)
  - `js/state.js` (`DEFAULT_STATE.config.peerEvalPhase`, `mergeData`, `const state` bajo `Object.seal`)
  - `js/ui-empresa-core.js` (aviso en *«⚡ Tu Turno Hoy»* cuando la ventana esté abierta y pendiente)
  - `js/ui-empresa-gov-brand.js` (formulario táctil de coevaluación `< 25 s`)
  - `js/ui-docente-core.js` y `js/ui-docente-eval.js` (selector único de fase en Coordinación + Mapa de Calor docente + CSV)
  - `tools/deploy-cdmon.mjs` (añadir `api/peer_eval.php` a `filesToUpload`)
  - `tests/unit/` (test de privacidad, 1 envío definitivo, detectores y CSV saneado)
- **Esquema SQLite (`peer_evaluations`):**
  - `id`, `company_id`, `phase` (`I|II|III|IV`), `rater_role`, `target_role`, `score` (`1|2|3` o `0` = puesto vacante), `reason_code` (`NULL` si `3`/`0`; obligatorio `'PUNTUALIDAD'|'CALIDAD'|'APOYO'` si `1` o `2`), `is_mvp` (`0|1`, exactamente 1 por envío sobre `target_role != rater_role`), `created_at`.
  - Clave única `(company_id, phase, rater_role, target_role)` garantizando **1 solo envío definitivo por fase** (solo editable si Coordinación usa acción explícita de reapertura).
- **Flujo Alumnado (Zero-Text, `min-h-[44px]`):**
  - Coordinación activa una fase mediante **un único selector** `config.peerEvalPhase` (`'OFF' | 'I' | 'II' | 'III' | 'IV'`).
  - El servidor expone `hasActiveAuxiliar` y `myPeerEvalSubmittedPhases: ['I', ...]` (ligado a `$viewerRole`). Jamás expone votos ni MVP a alumnado ni CEO.
  - Por cada puesto del equipo (incluyendo su propia **autoevaluación** y `AUXILIAR` si está activo):
    - 1 semáforo (`🟢 Cumple bien` / `🟡 Irregular` / `🔴 No aporta`) + botón discreto `Puesto vacante` (solo en compañeros, excluido de medias y alertas).
    - Si marca `🟡` o `🔴`, aparece un `<select>` obligatorio con 3 motivos tipificados (`Puntualidad`, `Calidad`, `Apoyo`).
    - Al final, selector obligatorio **⭐ MVP de la fase** (compañero distinto de sí mismo y no vacante).
- **Mapa de Calor Docente (Claustro + Coordinación):**
  - Filtros sincronizados `A–F` + `TEST`, selector de fase (`I–IV`), tabla con `sticky top-0`, participación (`X/5` o `X/6`), media robusta por rol, conteo de `⭐ MVP`, alerta automática cuando un rol recibe rojos de **`>= 2` compañeros distintos** (excluyendo autoevaluación), y **3 chivatos orientativos**:
    1. `🪞 Brecha alta` (`auto − media_compañeros >= +1.5`) / `💎 Perfil modesto` (`auto − media_compañeros <= -1.0` con `>= 1 ⭐`).
    2. `⚠️ Emisor atípico` (si un alumno se pone `🟢` y marca `🔴` a todos mientras el resto coincide en `🟢/🟡`, con `N >= 3` votantes; se calcula media robusta excluyendo outlier y autovoto).
    3. `🤝 Revisar posible pacto de silencio` (si `100 % 🟢` unánime con actividad mínima en `loginStats`, estrictamente informativo).
  - Botón **Exportar CSV** saneado con `ui.escapeCSVCell()` (cero inyección de fórmulas Excel). **No modifica automáticamente Acta ni IGE.**

---

### Bloque 5 — Fase V: Finalistas Extra (Wildcards) + Seguro de 2.º Lanzamiento en 2 Rondas
**Objetivo:** Permitir plazas extra meritocráticas en la Gala Final (`19/05/2027`) y ofrecer un sumidero estratégico de `€v` con 2 modalidades y máxima tensión justa en directo. *(Programable como último bloque o antes de Fase IV/V.)*

- **Archivos implicados:**
  - `api/index.php` (`POST /api/contest/save`, `redactFinalContestForClient`, `purgeCompanyFromFinalContest`, `$vipPublicRoster`, nuevas acciones atómicas `BUY_CONTEST_INSURANCE` y `REFUND_CONTEST_INSURANCE`, protección `$docField` / `$coordProtectedField` / `reconcileCompanyFromStateToCompanyState` / `reset`)
  - `js/config.js` (precios por defecto `500 €v` / `900 €v`, etiquetas de modalidades y motivos tipificados de sustitución Wildcard)
  - `js/state.js` (`DEFAULT_STATE.finalContest`, `normalizeFinalContest`, `mergeFinalContest`, `applyResetWinner`)
  - `js/ui-docente-contest.js` (helper único `getContestFinalistIdSet()`, Paso 1 bloque Wildcards + interruptor ventana de seguros + precios editables, Paso 2 Marcador en 2 Rondas, Proyector, Podio, PDF y *Órbita.*)
  - `js/ui-empresa-core.js` (banner finalista + tarjeta de contratación/upgrade para `CEO` o `FINANZAS`)
  - `tests/unit/` (test de wildcards en los 12 puntos, compra/upgrade/reembolso atómico y cálculo de 2 Rondas Estándar vs Premium)
- **Diseño técnico exacto:**
  1. **Wildcards (`fc.wildcards: []`, `0`–`2` plazas, hasta 8 finalistas):**
     - Esquema retrocompatible: `fc.finalists = { A..F }` intacto + `fc.wildcards = []` (array de `{ cid, slot: 'W1'|'W2', criterion: 'BEST_E'|'BEST_IGE'|'MANUAL', substituteReason?: 'AVERIA_COHETE'|'RENUNCIA_EQUIPO' }` o IDs validados sin duplicados ni `TEST`).
     - Un único helper `getContestFinalistIdSet(fc)` sustituye los 12 bucles rígidos `A–F` (Marcador, Podio, 6 Galardones, Proyector `(X/N)`, Acta PDF, *Órbita.*, Banner de Startup, `redactFinalContestForClient`, `purgeCompanyFromFinalContest` y `$vipPublicRoster`).
     - En Paso 1, Coordinación ve sugerencia automática con cifras exactas: **W1 = Mejor Eficiencia `E` verificada no ganadora de clase** y **W2 = Mejor `IGE` Global restante** (con opción de pasar al siguiente registrando motivo tipificado).
  2. **Seguro de 2.º Lanzamiento (`BUY_CONTEST_INSURANCE` + `REFUND_CONTEST_INSURANCE`):**
     - Configuración en `fc.insuranceConfig = { open: false, standardPrice: 500, premiumPrice: 900 }` (expuesta a finalistas antes de `published: true` en `redactFinalContestForClient()`).
     - Estado por empresa protegido en servidor (`co.contestInsurance = { tier: 'STANDARD'|'PREMIUM', paidEurV, purchasedAt, purchasedBy, upgradedAt?, txIds: [...] }`), **desacoplado** de `POST /api/contest/save` para eliminar cualquier condición de carrera LWW.
     - Reglas de contratación atómica (`BEGIN IMMEDIATE`):
       - Ventana abierta (`fc.insuranceConfig.open === true`), concurso no publicado y `empty($fc['launches'][$cid])`.
       - Solo startups finalistas (`A–F` o `wildcards`), roles autorizados **`CEO` o `FINANZAS`**.
       - Solvencia real estricta: `balance - computeCommittedB2CServer($co) - fee > 0 €v`.
       - **Upgrade permitido:** pasar de `STANDARD` (`500 €v`) a `PREMIUM` (`900 €v`) pagando exactamente la diferencia (`+400 €v`) antes del cierre de ventana, con `txId` idempotente (`TX-CONTEST-INS-<cid>` / `TX-CONTEST-INS-UPG-<cid>`).
       - **Reembolso automático:** si Coordinación retira o sustituye a un finalista con seguro pagado antes de la Gala, el servidor revierte automáticamente el importe en el Libro Mayor (`REFUND-CONTEST-INS-<cid>-<ts>`) y limpia `co.contestInsurance`.
       - **Regla de oro Fase V:** el gasto del seguro se registra en Libro Mayor (solo tesorería) y **NO suma al coste `C` del cohete** en `E = Altura / Coste`, ni afecta a la nota curricular.
  3. **Gala en 2 Rondas (`fc.launches[cid]` retrocompatible):**
     - Estructura: `{ attempt1: { heightMm, costEurV, efficiency, videoUrl, recordedAt }, attempt2: {...}|null, secondLaunchActivated: bool, insuranceTier: 'NONE'|'STANDARD'|'PREMIUM', heightMm, costEurV, efficiency, videoUrl, recordedAt }`.
     - Los campos raíz (`heightMm`, `costEurV`, `efficiency`) siempre guardan la **marca oficial efectiva** para mantener 100 % compatibles Podio, Proyector y *Órbita.*:
       - **Ronda 1:** lanzan todos los finalistas; el Proyector ordena la clasificación provisional.
       - **Decisión 60 s → Ronda 2 (solo asegurados):**
         - 🛡️ **Estándar (`500 €v`, «Doble o Nada»):** activar Ronda 2 marca `secondLaunchActivated = true` y **descarta irreversiblemente `attempt1`**; la marca oficial pasa a ser `attempt2` (aunque sea `0 mm`).
         - ⭐ **Premium (`900 €v`, «Mejor de 2»):** la marca oficial es el intento con mayor `efficiency` (desempate: mayor `heightMm`, luego `attempt2`).

---

## 4. Backlog Futuro (Documentado, Fuera de Este Ciclo)

| Horizonte | Iniciativa | Notas de preparación desde hoy |
|---|---|---|
| **Sin cambios ahora** | **Inglés (`ING`) y Matemáticas (`MAT`)** | Se mantiene la estructura curricular actual de las 6 materias. |
| **Al terminar el curso** | **Desacoplamiento «Configuración de Centro» (*white-label*)** | Extraer nombre del centro, cláusula RGPD, curso escolar, letras de clase, plantillas Drive y docentes individuales por grupo a configuración/SQLite. No añadir referencias hardcodeadas al centro/fecha en los 5 bloques nuevos. |
| **Al terminar el curso** | **Modularización de `api/index.php`** | Trocear el front-controller en archivos de rutas por dominio manteniendo `npm run test:all` en `PASS`. Ya empezamos con `api/peer_eval.php` en el Bloque 4. |
| **Próximo curso (`2027-2028`)** | **«Misiones Consorcio de Clase»** | Retos cooperativos por clase anunciados en *Órbita.* (100 % Zero-Text RGPD) que premien al grupo completo cuando alcancen un hito colectivo. |
