# Bugs y Mejoras Pendientes — MARS-KET OS

- **Fecha:** 2026-12-27
- **Estado:** Tandas 8A, 8B y 8C registradas con 9/9 dudas resueltas ✅ (Auditoría Integral Sesiones 1–3 post `v2.1.00` completada; pendiente de aprobar hoja de ruta por micro-bloques de Tanda 8 en Dos Tiempos)
- **Uso para `@orchestrator`:** Leer este documento al recibir la petición *«revisa bugs y mejoras pendientes»*, contrastar cada punto con el código fuente actual y seguir la **Metodología en Dos Tiempos** (presentar hoja de ruta y esperar aprobación del usuario antes de programar).

---

## Tanda 16 — Completada ✅ (`v2.1.79` · 2026-12-27)

### 🐛 Bugs verificados y resueltos
- [x] `[T16-BUG-01]` *(v2.1.79 · Opción A)* **Contratos en `TEST` (`simulatedPhase`) y ventana cerrada/no firmable (`js/state.js:7609-7700`, `js/ui-core.js`, `js/ui-empresa-core.js`):** `isContractPhaseUnlocked` ahora desbloquea fases `<= simulatedPhase` en empresas `TEST`, y tanto `isContractSelectionWindowOpen` como `getOpenContractWindowPhases` comprueban que exista catálogo real y que la fase esté desbloqueada.
- [x] `[T16-BUG-02]` *(v2.1.79)* **Badge rojo `1`, banner en Bandeja CEO y «Estado del equipo» muestran contrato de Fase I «pendiente» aunque falte el Presupuesto Inicial (`DOC_4`) (`js/ui-core.js`, `js/ui-empresa-core.js`):** Cambiado a `ignoreBudgetGate: false` en `#badge-contracts`, bandeja CEO, `getStudentNextStep`, `viewContracts` y `modalTeamPulse`. En `getStudentHomeTools`, se mantiene `'Falta Presupuesto'` con `alertCount: 0`.
- [x] `[T16-BUG-03]` *(v2.1.79)* **Badge rojo `1` en `🤝 Contratos` visible para roles NO-CEO (`js/ui-core.js`, `js/ui-empresa-core.js`):** `#badge-contracts` y el globo rojo en subpestaña/fases de `viewContracts` ahora solo se muestran cuando `effectiveRole === 'CEO'` (y `!admin` en `viewContracts`).
- [x] `[T16-BUG-04]` *(v2.1.79)* **Prórroga individual de contrato (`contractWindowOverrides`) en fase anterior ignorada en «¿Qué tengo que hacer ahora?» (`js/ui-core.js`):** `getStudentNextStep` ahora recorre `getOpenContractWindowPhases(co, { ignoreBudgetGate: false })` en todas las fases abiertas sin firmar.
- [x] `[T16-BUG-05]` *(v2.1.79)* **Estado `RETURNED_BY_TEACHER` omitido en `getCeoPendingSummary`, `pendingDocs` y `badge-deliverables` de CEO (`js/ui-core.js`):** Añadido el estado `RETURNED_BY_TEACHER` en las 3 comprobaciones del perfil CEO.
- [x] `[T16-BUG-06]` *(v2.1.79)* **Badge rojo en `Pedidos` y `··· Más` para Técnico por pedidos en turno de otro rol (`js/ui-core.js`):** `#badge-orders` ya no se enciende para pedidos esperando turno de Finanzas, Docente u Operaciones.
- [x] `[T16-BUG-07]` *(v2.1.79)* **Anuncio de Lengua Fase II (`lenAd`) omitido en `returnedPress` de CEO y Marketing (`js/ui-core.js`):** Añadido `II: 'lenAd'` a `lenPrKeyMap` y recorrido `['I', 'II', 'III', 'IV']` en ambos perfiles.
- [x] `[T16-BUG-08]` *(v2.1.79)* **Etiquetas fijas engañosas en tarjetas de Inicio (`js/ui-empresa-core.js`):** `Duelos Fase III/IV` refleja el estado real (`En curso` / `Cerrado` / `Próximamente`), y `Banco de Vuelos` muestra `Sin vuelos` en fases `II–V` cuando hay `0` vuelos.

---

## Próxima Actualización — Mejoras Pendientes 📝

### 🔍 Hallazgos Goldfish y Auditoría de Seguridad diferidos (`MEDIO` / `BAJO`)
- [ ] `[SEC-09]` `[MEDIO]` `api/db.php`, `api/index.php` — *(Requiere ventana sin clase + copia previa BD)* Eliminar fallback determinista HMAC (fail-closed 503), externalizar clave maestra en hash bcrypt, migrar PINs docentes a `bcrypt` / alumnos a cifrado autenticado y desacoplar rate-limit por cuenta + IP laxa (NAT escolar).
- [ ] `[SEC-17-DRIVE]` `[MEDIO]` `api/index.php:613,634,650` — Cifrar `tokenEnc` del Verificador Drive con AES-256-GCM derivado de secreto de servidor y enviarlo en cuerpo `POST` JSON (en lugar de query string).
- [ ] `[SEC-06-CI]` `[MEDIO]` `.github/workflows/deploy-cdmon.yml:67` — Confirmar soporte `AUTH TLS` (FTPS) en el panel CDMON y activar `vars.CDMON_FTP_TLS = 1` en GitHub.
- [ ] `[SEC-20]` `[BAJO]` `js/ui-core.js`, `js/ui-empresa-core.js`, `js/ui-docente-management.js` — Unificar helper `ui.sanitizeImageUrl()` excluyendo `svg+xml` y `http://` en `getDirectDriveImageUrl`, `previewNanoBananaUrl`, `renderCompanyAvatarHtml` y `sponsorData.logo`.
- [ ] `[SEC-21]` `[BAJO]` `js/ui-docente-eval.js`, `js/ui-docente-management.js`, `js/ui-docente-contest.js` — Envolver literales internos de manejadores inline con `escapeJsArg` para higiene defensiva.
- [ ] `[SEC-24]` `[BAJO]` `.htaccess`, `tools/deploy-cdmon.mjs`, raíz local — Retirar artefactos `loaderio-*` si no hay pruebas de carga activas, quitar `css/input.css` de `deploy-cdmon.mjs` y borrar backups locales antiguos `marsket_cdmon.sql`/`.zip`.
- [ ] `[GF-S1S2-BAJOS]` `[BAJO]` `api/index.php:7009,10987`, `js/ui-docente-eval.js:1209,1333,1360`, `js/ui-orbita.js:202` — Omitir ofertas B2B huérfanas sin vendedor en `GET /api/state`, exigir ambas empresas en aprobación de Aduana, omitir `<a>` cuando `sanitizeDriveUrl` devuelva `''` en lugar de `href="#"`, y valorar soporte `/api/news/image?...` en `getNewsImageSrc`/`resolvePrintImageUrl`.
- [ ] `[GF-2191-01]` `[MEDIO]` `js/ui-docente-eval.js` — Unificar a futuro `modalCoordDeliverableBatch` con `exportClassDeliverableSnapshotPDF`/`downloadClassDeliverableDocsPDF` (incluyendo soporte de notas de prensa y `d.url`/`d.dataUrl`).
- [ ] `[GF-2191-02]` `[BAJO]` `api/index.php:17220` — Restringir `$changes` con allowlist explícita también en el ítem objetivo de `PATCH /api/catalog/:id`.
- [ ] `[GF-2191-03]` `[BAJO]` `js/ui-docente-management.js:7030-7039` — Limpiar `linkedGroupId`/`linkedFromCatalogId` huérfanos cuando solo sobreviva 1 artículo en un grupo tras borrar una empresa.
- [ ] `[GF-2191-04]` `[BAJO]` `tests/unit/tech-benchmarks-and-fin-progressive.test.mjs:427-462` — Endurecer aserciones (`resetTechBenchmarksDefaults` sin `if`, resetear `lastNotice = null` antes de `E > 200` y acotar regex de `saveTechBenchmarks`).
- [ ] `[GF-2192-01]` `[BAJO]` `js/ui-empresa-tech.js:143,201,209-210` — Añadir `aria-label` explícito en botones escritorio de editar/borrar vuelo y revisar en `360px` la concatenación `video` + `file-edit`.
- [ ] `[GF-2192-02]` `[BAJO]` `js/ui-docente-eval.js:1091,6540,6635` — Añadir `title`/`aria-label` en botones de limpieza/borrado de fila de rúbrica y valorar migrar `⬇️ PDF Nota` a SVG `download`.
- [ ] `[GF-2192-03]` `[BAJO]` `js/ui-empresa-gov-brand.js:653,1780,1818,2014` y `js/ui-stock-market.js:475` — Revisar indicador desplegable `▾` en `<summary>` con `flex`.
- [ ] `[GF-2192-04]` `[BAJO]` `js/ui-docente-management.js:1142,1225,1739-10199,5956` — Unificar guarda defensiva `typeof marsIcon === 'function'`, valorar icono `eye-off` simétrico para ocultar PINs y limpiar `+`/`[` `]` estéticos menores.
- [ ] `[GF-2192-05]` `[BAJO]` `js/ui-core.js:270,277,288,293` — Envolver `viewLabel`/`singleLabel` con `this.escapeHTML(...)` en `renderDocTemplateBtn(docKey, customLabel)` (preexistente; actualmente solo recibe literales estáticos).
- [x] `[GF-2194-01]` *(v2.1.95)* `[MEDIO]` `js/ui-docente-contest.js:1389` — Botón `Revelar 3º` migrado de `bg-amber-700 text-white` a `bg-amber-500 text-black` (~9,8:1 AAA en Modo Día y Noche).
- [x] `[GF-2194-02]` *(v2.1.95)* `[BAJO]` `js/ui-docente-management.js:2501,2515,3289` — `Promoción (A–F)` activo usa `marsIcon('check-circle')` y cabeceras flex del desglose IGE añaden `flex-wrap gap-1` para `360px` *(pendiente menor: `marsDot('slate')` en `ui-docente-core.js:2454`)*.
- [x] `[GF-2194-03]` *(v2.1.95)* `[BAJO]` `js/ui-core.js:5749-5765`, `js/ui-empresa-finance.js:696,749,813` y `js/ui-empresa-tech.js` — Añadidos `📢`, `📣`, `🔥`, `🔔`, `↩️`/`↩` y `dotMap` a `_formatCompassEmojiSvg`, aplicados a los 3 `formatOrderStatusLabel` restantes de `viewOrders()` y migrado `🔴 DENEGADA` a `marsDot('red')`.
- [x] `[GF-2194-04]` *(v2.1.95)* `[BAJO]` `js/ui-empresa-ops.js:734-738` y `js/ui-docente-contest.js` — Sustituidos colores inline `#00ff66`/`#ff0055` por clases Tailwind compiladas compatibles con Modo Día y migrados badges/pesta\u00f1as adyacentes del Modo Proyector.
- [ ] `[GF-2195-01]` `[BAJO]` `js/ui-core.js:1150,7205,7920` y `js/ui-empresa-gov-brand.js:2154` — Separar `hidden` de `inline-flex` en el mismo nodo (toggling de ambas clases o contenedor padre) y usar `flex` en `<p>` de bloque.
- [ ] `[GF-2195-02]` `[BAJO]` `js/ui-docente-management.js:1301,2648,2686`, `js/ui-docente-contest.js:1312` y `js/ui-empresa-core.js:693` — Añadir guarda `COORD` en `togglePinsVisibility()` (defensa en profundidad), guarda `typeof marsIcon === 'function'` en llamadas preexistentes y `escapeJsArg` en literales internos de `onclick`.

### 🎨 UI/UX
- [x] `[NEXT-UX-01]` **Modal de Carta Oficial más grande, contenido interior más legible y 4 botones en 1 sola fila (`js/ui-core.js`).**
- [x] `[NEXT-UX-04-B]` *(v2.1.92)* **Migrar el resto de botones repetitivos (`🔒`, `🔄`, `💾`, `✏️`, `📊`, `📄`, `🤝`, `📋`, `📤`, `🚀`, `🖨️`, `🗑️`, `🖼️`, `👁️`) y cabeceras `<h1>`–`<h4>` a SVG (`js/icons.js`, 82 iconos).**

---

## Tanda 20 — Completada ✅ (`v2.1.95` · 2027-01-02)

### 🎨 Segunda Limpieza Integral SVG A–D + Cierre `GF-2194-01..04` (`85` iconos en `js/icons.js`)
- [x] **Sub-bloque A:** icono `bell` (85 totales), `_formatCompassEmojiSvg` ampliado (`megaphone`, `zap`, `bell`, `dotMap`), alertas de plazos vencidos (`renderUnifiedAlertsBar`, `renderOverdueDeliverablesAlertBanner`, `getDeliverableLockBadgeHtml`) y 6 llamadas a `getDeadlineStatus()`.
- [x] **Sub-bloque B:** `ui-empresa-core.js` (notificaciones, rúbricas, dossier, Bandeja CEO y 3 `getDeadlineStatus()` restantes) y `ui-empresa-gov-brand.js` (Marca, Campañas y Coevaluación con `marsRoleIcon`/`marsDot`).
- [x] **Sub-bloque C:** `ui-empresa-tech.js`, `ui-empresa-market.js`, `ui-empresa-ops.js` (cierre `GF-2194-04` sin inline `#00ff66`/`#ff0055`), `ui-empresa-finance.js` (cierre `GF-2194-03` en `viewOrders`) y `ui-stock-market.js`; ajustados `inline-flex → flex` en `<p>`/avisos de bloque tras re-auditoría Goldfish UX `[PASS]`.
- [x] **Sub-bloque D:** `↩️`/`↩` → `refresh` en `_formatCompassEmojiSvg`, migración en `ui-docente-core.js`, `ui-docente-eval.js`, `ui-docente-contest.js` (cierre `GF-2194-01`: `bg-amber-500 text-black`) y `ui-docente-management.js` (cierre `GF-2194-02`: `check-circle` en `Promoción (A–F)` activo y `flex-wrap gap-1` en modal IGE), preservando todas las exclusiones híbridas (guías, popups `window.print()`, medallas de podio).
- [x] **Tests y certificación:** tests A–D en `tests/unit/svg-icons-system.test.mjs`, Global Goldfish **3/3 `[PASS]`** (`0 CRÍTICO / 0 ALTO / 0 MEDIO`).

---

## Tanda 19 — Completada ✅ (`v2.1.94` · 2026-12-31)

### 🎨 Limpieza Integral SVG y Puntos de Estado `marsDot` (Sub-bloques A–D · 84 iconos en `js/icons.js`)
- [x] **Sub-bloque A:** `js/icons.js` (+`x-circle`, `info` = 84 iconos + `MARSKET_DOT_COLORS` + `marsDot`, ajustado `amber` a `bg-mars-yellow` para contraste AA en Modo Día), helper `_formatCompassEmojiSvg` en `js/ui-core.js`, migración de `ui-core.js` y `ui-empresa-core.js` y corrección de 6 cabeceras `<h1-h4>` `inline-flex → flex`.
- [x] **Sub-bloque B:** migración de `ui-empresa-tech.js` (+ ajuste KPIs `360px` en Banco de Vuelos), `ui-empresa-market.js`, `ui-empresa-ops.js`, `ui-empresa-finance.js`, `ui-empresa-gov-brand.js` y `ui-stock-market.js`.
- [x] **Sub-bloque C:** migración de `ui-docente-core.js`, `ui-docente-eval.js` y `ui-docente-contest.js` (preservando popups `window.print()` y aserciones heredadas).
- [x] **Sub-bloque D:** migración de `ui-docente-management.js` (22 iconos `marsIcon`, 3 tonos `marsDot`) y ajuste en `tests/unit/tanda9-flujos.test.mjs:511` (`↩ Devuelto por CEO`).
- [x] **Tests y certificación:** tests A–D en `tests/unit/svg-icons-system.test.mjs`, actualización de aserciones emoji en 8 tests unitarios. Revisión Global Goldfish **3/3 `[PASS]`** (`0 CRÍTICO / 0 ALTO / 0 MEDIO`).

---

## Tanda 18 — Completada ✅ (`v2.1.92` · 2026-12-31)

### 🎨 Gran Migración SVG (Sub-bloques A–E · 82 iconos en `js/icons.js`)
- [x] **Sub-bloque A:** 5 iconos nuevos (`video`, `unlock`, `calendar`, `download`, `target`) + migración de `js/ui-core.js` y `js/ui-empresa-core.js`.
- [x] **Sub-bloque B:** icono `scissors` (82 totales) + migración de `js/ui-empresa-tech.js`, `js/ui-empresa-market.js` y `js/ui-empresa-ops.js`.
- [x] **Sub-bloque C:** migración de `js/ui-empresa-finance.js`, `js/ui-empresa-gov-brand.js` y `js/ui-stock-market.js`.
- [x] **Sub-bloque D:** migración de `js/ui-docente-core.js`, `js/ui-docente-eval.js` y `js/ui-docente-contest.js`.
- [x] **Sub-bloque E:** migración completa de `js/ui-docente-management.js` (Lotes 1–3, preservando popups `window.print()` sin `css/tailwind.css` y aserciones heredadas) + corrección `min-h-[44px]` y triángulo desplegable nativo en `<summary>` de acta de dividendos y emisor confidencial HR.
- [x] **Tests y certificación:** tests de regresión A–E en `tests/unit/svg-icons-system.test.mjs`, carga de `js/icons.js` en `duels-admin-ui.test.mjs` y `phase5b-coord-mgmt-hud-ux.test.mjs`. Revisión Global Goldfish **3/3 `[PASS]`** (`0 CRÍTICO / 0 ALTO / 0 MEDIO`).

---

## Tanda 17 — Completada ✅ (`v2.1.91` · 2026-12-30)

### 🐛 Bugs y Hallazgos Goldfish resueltos
- [x] `[NEXT-BUG-01]` *(v2.1.91)* **Toasts en móvil con `env(safe-area-inset-bottom)` (`index.html`, `js/ui-core.js`):** `#hud-toast-container` movido abajo respetando el área segura inferior también en horizontal (`>= 640px`).
- [x] `[NEXT-BUG-02]` *(v2.1.91)* **Textos claros con opacidad (`/80`, `/90`, `/95`, `/40`) en Modo Día (`css/theme-day.css`):** cubiertos mediante selectores por prefijo (`[class*="text-amber-200/"]`, `[class*="text-amber-500/"]`, `[class*="text-mars-yellow/"]`, etc.) respetando `data-preserve-theme="true"`.
- [x] `[GF-2190-01..05]` + `[GF-2184-01]` *(v2.1.91)* **Higiene Backend y paridad `F4-C02` (`api/index.php`, `api/gamification.php`, `api/contracts.php`, `js/state.js`, `js/gamification.js`):** entero estricto en `techFlightsTarget` (`400`), guardas `is_finite()`, `$maxAllowedLwTs`, `saveTechBenchmarks()` alineado con `saveConfigPatch()`, paridad *«Análisis y reflexión económica»* en `F4-C02` y tests unitarios ampliados.

### 🎨 UI/UX y Nuevas Funcionalidades
- [x] `[NEXT-UX-02]` *(v2.1.91)* **Barra de filtro por clases docente a SVG (`js/ui-docente-core.js`, `js/icons.js`):** añadidos `globe` y `truck` en `MARSKET_ICONS`; sustituidos `🌐`, `🧪`, `⚠️` y `📄` por SVG monocromo.
- [x] `[NEXT-UX-03]` *(v2.1.91)* **Inicio alumno, Brújula y Modo Día (`js/ui-empresa-core.js`, `js/ui-core.js`, `css/theme-day.css`):** ocultado banner duplicado de Coevaluación cuando ya es tarea principal, `🤝`/`💡`/`⚡`/`🃏` a SVG (`cardBadge` 16×16 px), unidad SI `25 s`, `.terminal-border::before/::after` ocultos en Modo Día y unificación `TÉCNICO`/`OPERACIONES E IA` en HUD.
- [x] `[NEXT-UX-04]` *(v2.1.91 · parte 1 + 4 iconos nuevos + Evaluación)* **Taller del Cohete y Evaluación a SVG (`js/ui-empresa-tech.js`, `js/icons.js`, `js/ui-docente-eval.js`):** añadidos `printer`, `trash`, `image`, `eye`; migrados iconos del Taller y botones/menús de Evaluación; `font-bold` en `TALLER DEL COHETE` y singular/plural `pieza`/`piezas`.
- [x] `[NEXT-MEJ-01]` *(v2.1.91 · Opción A)* **Exportar / copiar definición de rúbricas a Google Sheets y CSV (`js/ui-docente-eval.js`):** TSV/CSV UTF-8 anti-fórmulas por criterio o asignatura completa + soporte *round-trip* de `Bonus +X pt` en `parseRubricTsvText`.
- [x] `[NEXT-MEJ-02]` *(v2.1.91 · Opción A)* **Lote de Entregables en Coordinación (`js/ui-docente-eval.js`):** modal con selector por entregable y clase, **PDF Índice (A4)** con `win.opener = null` y descarga secuencial usando la sesión Google abierta.
- [x] `[NEXT-MEJ-03]` *(v2.1.91 · `/grill-me`)* **Vinculación sigilosa de solicitudes I+D (`api/index.php`, `js/ui-docente-management.js`, `js/auth.js`):** buscador rápido solo de `CUST-*` ajenos, nombre privado editable, sigilo Zero-Leak en `sanitizeStateForClient()`, propagación atómica en `PATCH /api/catalog/:id` (solo `price`/`imageUrl`/`unit`/`origin`/`category`) y modales de confirmación en Catálogo con rollback completo.

---

## Tanda 15 — Completada ✅ (`v2.1.57` · 2026-12-21)

### 🐛 Correcciones de Integración (`v2.1.48 → v2.1.56`)
- [x] `[T15-A1]` **IGE Público 100 % progresivo desde la 1.ª materia (`api/gamification.php`):** Retirado el candado `< 2` materias evaluadas (`$canShowAcadPublic = true; $igePublic = $igePrivate;`), eliminando el salto artificial en Duelos al pasar de 1 a 2 asignaturas.
- [x] `[T15-A2]` **Desempate `AEE_INDEX_VIRTUAL` en Duelos (`api/gamification.php`):** Empresas reales siempre por delante del bot virtual en empate de `totalPts` y `bonusPts`, alineado con `ui-empresa-core.js` y `ui-docente-management.js`.
- [x] `[T15-A3]` **Contrato `F3-C05` dinámico (`api/contracts.php`, `js/gamification.js`):** Lee `config.phaseSchedule.III.end` antes del fallback legado `phaseDeadlines.III` y default `2027-03-31T23:59`.
- [x] `[T15-A4]` **Blindaje `achievements`/`medalsCount` (`api/index.php`):** Añadidos a `$coordProtectedField` y fijados como 100 % autoritativos del servidor en `POST /api/state` (evita forja no-COORD y resurrección tras `RESET_TEST_DUELS`).
- [x] `[T15-A5]` **Privacidad `VIP-0000` y flag `duels` (`api/gamification.php`):** `VIP-0000` solo recibe ventanas `SETTLED` sin `deltaIgeCause`, `tieBreakLabel` ni `activeWindowId`; alumnos con `duels = 'off'` (o `'test'` en `A–F`) no reciben ventanas. Sanciones siguen visibles para alumnos rivales según decisión docente.
- [x] `[T15-A6]` **Duelos W2/W3, `RECALCULATE_MEDALS`, `reset-test-company` y `deploy-cdmon.mjs`:** Fallback a `defaultDate` y fases dinámicas en W2/W3; reconciliación de `EXC_06`/`EXC_07` en `RECALCULATE_MEDALS`; reconciliación previa de `company_state` de otras empresas `TEST` en `reset-test-company`; abort inmediato en `deploy-cdmon.mjs` ante fallo previo a `index.html`/`sw.js`.
- [x] `[T15-B1]` **Navegación directa a fase de entregas atrasadas y prioridad de Operaciones (`js/ui-core.js`, `js/ui-empresa-core.js`):** `getStudentNextStep`, `ui.navigate`, `renderNextStepCompass` y CTA de Inicio propagan y aplican `phase`; Operaciones no queda bloqueado por `hoja_taller_fyq` en turno de Técnico.
- [x] `[T15-B2]` **Multa sugerida en `modalAEEFine` (`js/ui-docente-management.js`):** Usa `Date.now()` cuando el documento no ha llegado aún al docente (`SUBMITTED_TO_CEO`, devuelto o borrador).
- [x] `[T15-B3]` **Paridad DST 2-pass `Europe/Madrid` (`js/gamification.js`, `js/state.js`, `js/ui-core.js`):** Convergencia exacta en `2027-03-28T01:30` y parseo Madrid en `getDeliverableUrgencyStyle`.
- [x] `[T15-B4]` **Limpieza UX y seguridad menor:** `📊 Ver IGE` / `← Volver a la Carta` para docentes no-COORD; `assets/medals/SECRET_LOCKED.svg`; `ceo-slogan-approval-panel` retirado para no-CEO; `checkCoordinatorAccess()` en `modalDenySpecialItem`/`confirmDenySpecialItem`; `ui.scrollToAnchor` en CEO; `🔧 Corregir ahora ➔` con fase/ancla; banner de fase anterior oculto en `ALL`; aviso inactividad en Duelo con `qualified === false`; pista W3 con «sin devolución» y `manifest.json` a `?v=2.1.57`.

---

## Tanda 14 — Completada ✅ (`v2.1.51` · 2026-12-20)

### 🐛 Bugs
- [x] `[T14-BUG-01]` *(v2.1.47)* **Chip `⚠️ CIERRE INMINENTE` apagado e ilegible (`js/ui-core.js:1872`):** Sustituido `bg-amber-500/20 text-black` por `bg-amber-400 text-black` (contraste `12.58:1` AAA).
- [x] `[T14-BUG-02]` *(v2.1.51)* **Badge `[🔄 SUBSANADO POR CEO · REVISAR]` desborda el borde derecho (`js/ui-core.js:6183-6198`):** Retirado `shrink-0` y añadido `inline-block max-w-full whitespace-normal break-words leading-snug` en los badges de `renderDocBadge`.
- [x] `[T14-BUG-03]` *(v2.1.51)* **Badge `Corte: Lun 08:00` desborda la caja en widget Brent de *Órbita.* (`js/ui-orbita.js:2705-2712`):** Añadido `flex-wrap`, `min-w-0 flex-1` en el título y `shrink-0` en el badge de corte.

### 💡 Mejoras
- [x] `[T14-MEJ-02]` *(v2.1.51)* **Aviso visible, tarea de firma y ficha de contrato en vigor para el CEO (`js/ui-core.js`, `js/ui-empresa-core.js`) — Opción B:** Banner superior en `Bandeja de Visados` con ventana abierta sin firmar y ficha con datos del contrato en vigor (cliente, título, premio/penalización) en Inicio (CEO) aunque la ventana esté cerrada.
- [x] `[T14-MEJ-03]` *(v2.1.51)* **Fecha de entrega y aviso de subsanación en contratos por fecha (`api/contracts.php`, `js/gamification.js`, `js/ui-empresa-core.js`):** Fecha de entrega (`Europe/Madrid`) y aviso rojo con botón directo `🔧 Corregir ahora ➔` si el docente pide subsanar.
- [x] `[T14-MEJ-04]` *(v2.1.51)* **Rechazo de I+D (`DOC_13`) por Coordinación — texto libre y sin enlace Drive (`js/ui-docente-management.js`, `js/ui-empresa-tech.js`, `api/index.php`):** Sustituido el campo Drive por `<textarea>` obligatorio solo de Coordinación, con `denialReason` bloqueado a alumnos y escapado en lectura.
- [x] `[T14-MEJ-05]` *(v2.1.51)* **Buzón HR (`DOC_2`) — caja plegada de avisos resueltos (`js/ui-docente-management.js`):** Avisos resueltos separados en un `<details>` cerrado por defecto (`min-h-[44px]`).
- [x] `[T14-MEJ-06]` *(v2.1.51)* **Cómputo de fin de semana (sábado + domingo = 24 h) en retrasos de entregables, contratos y sanciones (`api/index.php`, `api/contracts.php`, `js/gamification.js`, `js/ui-core.js`, `js/ui-docente-eval.js`, `js/ui-docente-management.js`):** Motor simétrico PHP⇄JS en `Europe/Madrid`, banner de retraso efectivo y tramo sugerido (`-10`/`-100`/`-200`) en `modalAEEFine`, más test unitario `tests/unit/weekend-delay.test.mjs`.

---

## Tanda 13 — Completada ✅ (`v2.1.37` · 2026-12-17)

### 💡 Mejoras y Correcciones Resueltas
- [x] `[T13-MEJ-01]` *(v2.1.37)* **Informe de Fase: Entregables Pendientes por Clase (Coordinación):** Añadido botón `📄 Informe de Fase` en *Fases y Plazos* y *Resumen Hoy* (`js/ui-docente-management.js`, `js/ui-docente-core.js`) con modal selector (Fase `I–IV`, filtro de clase `A–F`/`TEST`, opción «Ocultar empresas al día») y exportación PDF A4 en fondo blanco agrupada por clase.
- [x] `[T13-BUG-02]` *(v2.1.37)* **Modal de Carta Oficial — Corte de «Progreso de Carta» y truncado de eslogan:** Ampliado el modal a `max-w-xl` con reserva vertical precisa (`tierReserve`/`chromeReserve`) y `bannerWidthExpr` en `openCompanyCardModal`, y ajustado el eslogan en `_buildCompanyCardFaceHtml` (`clamp` dinámico según longitud y hasta 2 líneas centradas) (`js/ui-core.js`).

---

## Tanda 12 — Completada ✅ (`v2.1.28` · 2026-12-15)

### 🐛 Bugs y Mejoras Resueltas
- [x] `[T12-BUG-01]` *(v2.1.28)* **Barra `FILTRO DE CLASES` aplastada con menú lateral:** Eliminados `sm:flex-1` y `truncate` sobre `TODAS`/`PRUEBAS` en `renderClassRadarBar` (`js/ui-docente-core.js`), evitando solapes de `⚠️` sobre `A–F`.
- [x] `[T12-MEJ-02]` *(v2.1.28)* **Selector de entregables por asignatura (`js/ui-docente-eval.js`):** Ordenado cronológicamente (`FI → FII → FIII → FIV`) y reorganizado en rejilla uniforme (`1/2/3` columnas).
- [x] `[T12-BUG-03]` *(v2.1.28)* **`Inspeccionar Dossiers` en blanco en Coordinación (`js/ui-docente-core.js`, `js/ui-empresa-core.js`):** Insertado `wrapper` en el DOM antes del `switch` en `viewAdmin` y añadido `containerOverride` en `renderDossierContent`.
- [x] `[T12-MEJ-04]` *(v2.1.28)* **Cabecera de `Fases y Plazos` (`js/ui-docente-management.js`):** Agrupadas pestañas a la izquierda y accesos rápidos a la derecha.
- [x] `[T12-MEJ-05]` *(v2.1.28)* **Acceso rápido `🏆 Clasificación`:** Añadido en HUD de alumnos (`#hud-btn-league`, `openStudentLeagueView`), junto a `Ver Mi Carta Oficial` en Marca, en `viewContracts` y en `🏠 Resumen Hoy` de Coordinación.
- [x] `[T12-MEJ-06]` *(v2.1.28)* **Clasificación en Portada de *Órbita.* Digital y Contraportada A3 (`js/ui-orbita.js`, `js/ui-print-newspaper.js`):** Bloque IGE debajo de *Las 10 más leídas* (Opción A + `VIP-0000`) y contraportada opcional `league_table` en `1 Col` o `2 Col (16+16)`.

---

## Hotfix `v2.1.18` — Completado ✅ (2026-12-14)
- [x] **Regeneración accidental a `CO_-1010` en Llavero Maestro (`api/index.php:6604-6614`):** Exigido `$clientHasValidVault` y `authUpdatedAt >` estricto en `POST /api/state` para que nunca se borre `authVault` del servidor al guardar desde Coordinación.
- [x] **Barras `sticky` flotando al hacer scroll (`js/ui-core.js:4980-5008`):** `syncHudStickyOffset()` mide la altura visible superior del HUD (`rect.bottom` acotado a `[0, rect.height]`) y actualiza `--hud-h` en `scroll` (`rAF` + `passive: true`).

---

## Tanda 11 — Completada ✅ (`v2.1.17` · 2026-12-14)

### 🐛 Bugs Resueltos
- [x] `[T11-BUG-01]` *(v2.1.17)* **Scroll atrapado al tope de tablas con `sticky`:** Eliminado `overscroll-contain` de los ~33 contenedores de tablas y listas en página (docente, alumnos y *Órbita.*), manteniendo `sticky top-0` en cabeceras y conservando `overscroll-contain` solo en modales, drawers, login y visor split-screen.
- [x] `[T11-BUG-02]` *(v2.1.17)* **Barra `<nav>` de *Órbita.* flotando a `84px` y scrollbar horizontal en escritorio:** Añadida variable dinámica `--hud-h` (`syncHudStickyOffset()` + `.sticky-below-hud`) y `sm:flex-wrap` + `scrollbar-hide` en `<nav>` de *Órbita.*.
- [x] `[T11-BUG-03]` *(v2.1.17)* **Modal «Consulta Rápida de Startup» y doble `Cerrar` en modales:** Ampliado a `max-w-2xl`, buscador `sticky top-0`, eliminado el scroll anidado, `whitespace-nowrap` en `Clase X`/`Saldo` y limpieza de 13 botones `Cerrar`/`Cancelar`/`Entendido` duplicados + guardia defensiva en `showModal`.
- [x] `[T11-BUG-04]` *(v2.1.17)* **Radar `FILTRO DE CLASES` pisando pestañas en Contratos y texto cortado en `ESTADO`:** Sustituido `sm:top-[84px]`/`top-20` por `.sticky-below-hud` / `.sticky-below-hud-gap` en los 6 puntos de la app, añadida pista `↔ Desliza` y holgura `pr-4` en `ESTADO` de Contratos.

---

## Tanda 10 — Completada ✅ (`v2.1.15` · 2026-12-13)

### 🐛 Bugs
- [x] `[T10-BUG-01]` *(v2.1.15)* **Tabla «Medallas por Empresa» — Cabecera `sticky` no hace tope al subir en móvil:** Corregido `overflow-x-clip` global, `border-separate`, `sticky top-0` en `<th>`, `overscroll-contain` y columna `Startup` acotada con pista horizontal.

### 💡 Mejoras
- [x] `[T10-MEJ-01]` *(v2.1.15)* **Buzón de HR (`DOC_2`) — Enlace de Google Drive opcional:** Permite enviar el aviso confidencial al Claustro únicamente con departamento y motivo tipificado (`SUBMIT_HR_REPORT`), dejando el enlace a Drive como opcional en cliente y servidor.

### 🎨 Auditoría UI/UX & Aula Real (Sub-bloques 10A, 10B, 10C)
- [x] **Bloque 10A — `sticky` global, Scroll Móvil y Tablas:**
  - Fix global `overflow-x-clip` en `body`, `#app-container`, `#viewport` (`index.html`) y *Órbita.* (`ui-orbita.js`), más `overscroll-contain` en modales, drawers y contenedores con scroll.
  - Saneado de tablas docentes (Medallas por Empresa, Liga IGE fusionando `#` en `Startup`, Acta General, Archivo Drive, Llavero, Catálogo, Telemetría, Contratos, Gala Fase V, etc.) con `border-separate`, `sticky top-0` en `<th>`, `Startup` truncado en móvil y pista horizontal `↔ Desliza`.
  - Nuevos `sticky`: barra de Carrito/Saldo en *SUPER-MARSKET* en móvil y desktop, `<nav>` y buscador de *Quién es quién* en *Órbita.*, `renderClassRadarBar` y buscadores docentes, y `<thead> sticky` en Historial de Cobros/Pagos (`€v`).
- [x] **Bloque 10B — Modales, Capas, Login, Vitrina y Estudio A3:**
  - Registrados `#modal-overlay` (`z-[65]`) y `#onboarding-overlay` en `ui.pushLayer`, cierre por backdrop, prioridad `Escape`/`Tab` (Modal > Drawer), eliminados cierres duplicados y movidos CTAs de `Voto de Calidad` a `#modal-actions`.
  - Añadido `company-card-medal-btn` a medallas `???`, liberado `#hud-mini-logo` para `🃏`, evitado recorte superior del Login en móvil y sacados botones de edición del Estudio A3 fuera de `transform: scale()` + bloqueo `FINALIZED`.
- [x] **Bloque 10C — Ergonomía Táctil (`44px` / iPad `16px`), Responsive `360px` y Pulido Visual:**
  - Subidos controles del Visor Split-Screen, Acta, *Órbita.* y A3 a `min-h-[44px]`; extendido `16px` a `@media (pointer: coarse)`; `grid-cols-2 sm:grid-cols-4` en Entregables con `🔴 Corregir`; `whitespace-nowrap tabular-nums` en `€v`/métricas; reserva CLS en *Órbita.*/Comunicado; eliminado doble `animate-pulse` y añadidos *empty states*.

---

## Tanda 8 — Auditoría Integral post `v2.1.00` (En curso 🔍)

### Sub-tanda 8A — Servidor y Estado (Sesión 1 · commit base `0ec67b0`)
Informe detallado y contra-prueba en [sesion1_hallazgos.md](audits/sesion1_hallazgos.md).

#### 🔴 Críticos (5)
- [x] `[S1-CRIT-01]` *(v2.1.01)* Bloque docente en `POST /api/state` sobrescribe cambios validados de alumnos (`B2B_BUY_REQUEST`, `confirmSellB2B`, mociones, actas, I+D `DOC_13`, prensa `DOC_15`) y permite reventa B2B fantasma (`api/index.php:5988-6155`, `js/ui-empresa-*.js`).
- [x] `[S1-CRIT-02]` *(v2.1.02)* Colisión entre empresas por `sourceOrderKey` (`"001-0"`) en `RESOLVE_B2B_CUSTOMS` y `admin/reset-test-company` (`api/index.php:7263, 7384, 7475, 7502, 12993, 13034`).
- [x] `[S1-CRIT-03]` *(v2.1.01)* Acción legada `ADD_LEDGER_TX` permite débitos ilimitados y texto libre a cualquier alumno o docente no-COORD (`api/index.php:7827-7860`).
- [x] `[S1-CRIT-04]` *(v2.1.01)* Escalada de privilegios en `POST /api/state` de alumnos (auto-aprobación `b2bMarket`/`marketingCampaigns`/`pendingCustom`, `loginStats` `SEC_01`, borrado de `b2bStatus` en `EN_ADUANA` y vectores latentes en `ledger`/`launchLicense`/`deliverables`/`realCosts`) (`api/index.php:4839-5523, 6149`, `api/gamification.php:1357-1362`).
- [x] `[S1-CRIT-05]` *(v2.1.03)* Falso éxito (`✅`) sin confirmación del servidor ni rollback en `submitDeliverable` y `returnDeliverableByTeacher` (`js/state.js:4407-4446, 5017-5078`).

#### 🟠 Altos (14)
- [x] `[S1-ALTO-01]` *(v2.1.03)* Escalada horizontal entre docentes de distintas asignaturas sobre `VERIFY_FLIGHT`, `RESOLVE_LAUNCH_LICENSE`, `INVALIDATE_AI_PROMPT`, `EXECUTE_PHYSICAL_ORDER`, `UPDATE_MARKETING` y `POST /api/state` (`api/index.php:6094-6467, 8165-8991, 10217, 10476, 11184`).
- [x] `[S1-ALTO-02]` *(v2.1.01)* Validación Zero-Text incompleta en servidor en buzón (`SUBMIT_SUGGESTION`), motivos de marca/HR/nombre, herramientas IA, comercios y `GENERIC_PATCH` (`api/index.php:2695-2704, 8051, 8228, 8416, 9453, 9697-9710, 10402, 10987, 11275`).
- [x] `[S1-ALTO-03]` *(v2.1.01)* Endpoints `/api/news/image` y `/api/news/wire` sin autenticación y bypass SSRF por IPv6 literal + fallback `@file_get_contents` (`api/index.php:242-285, 13275-13347, 13403-13448, 13602-13667`).
- [x] `[S1-ALTO-04]` *(v2.1.05)* `POST /api/orbita/save` sobrescribe `company_state` sin reconciliar previamente con `reconcileCompanyFromStateToCompanyState()` (`api/index.php:2166, 2384-2449`).
- [x] `[S1-ALTO-05]` *(v2.1.02)* `REQUEST_LAUNCH_LICENSE` (`DOC_14`) permite re-solicitar tras estado `APROBADA` con doble cobro de `50 €v` (`api/index.php:11093-11160`).
- [x] `[S1-ALTO-06]` *(v2.1.02)* `REQUEST_NAME_CHANGE` (`DOC_1`, `50 €v`) no descuenta el saldo comprometido en pedidos B2C (`computeCommittedB2CServer`) (`api/index.php:11289-11301`, `js/ui-empresa-gov-brand.js:775`).
- [x] `[S1-ALTO-07]` *(v2.1.03)* Pérdida de `wasTeacherReturned` al devolver CEO al departamento y falta de guardas de estado/reloj en entregables (`api/index.php:5272, 8923-8986, 9095-9118, 9162-9195`, `js/state.js:2747-2749, 2884-2886`).
- [x] `[S1-ALTO-08]` *(v2.1.02)* Redondeo unitario `round(price / qty, 2)` en Aduana B2B deforma el coste del `BOM` hasta `0,00 €v` (`api/index.php:7326, 7337, 7361`, `api/gamification.php:519`, `js/state.js:959`).
- [x] `[S1-ALTO-09]` *(v2.1.02)* Autoliquidación de contratos (`api/contracts.php:11-21`) ignora `deliverableSchedule[dk].deadline` y `config.deadlines`.
- [x] `[S1-ALTO-10]` *(v2.1.04)* Restauración de backups desalinea `bitacora_ia_urls` y `restore_server_backup` pisa PINs y `authVault` (`api/index.php:4473-4531, 6732-6770`).
- [x] `[S1-ALTO-11]` *(v2.1.04)* Residuos en `admin/reset` (`vip_access_log` aborta `moderation_alerts`) y `admin/reset-test-company` (`news`/`b2bContracts` cerrados, `authUpdatedAt` e `isTestCompanyReset`) (`api/index.php:12389-12394, 12886-13175`, `js/state.js:2517-2526`).
- [x] `[S1-ALTO-12]` *(v2.1.04)* Contaminación de colas entre sesiones en navegador compartido, sesión zombi ante `401` en `fetchFromCloud` y accesos a Storage sin `try/catch` (`js/auth.js:101-117, 689-788`, `js/state.js:1149, 3255-3284, 3665, 4028-4083, 5343, 5407-5414`).
- [x] `[S1-ALTO-13]` *(v2.1.04)* `state.mergeData` borra borradores `DRAFT` a `LEN`, resucita `b2bMarket` y mezcla campos locales sobre vuelos verificados (`js/state.js:2223-2231, 2950-3007, 3093-3096, 3653`).
- [x] `[S1-ALTO-14]` *(v2.1.01)* `TypeError` (`HTTP 500`) en PHP 8+ ante JSON escalar/no-array y fuga de `$e->getMessage()` al cliente (`api/index.php:2045, 3388, 5674, 5999, 6584, 11716-13930`).

#### 🟡 Medios (13)
- [x] `[S1-MED-01]` *(v2.1.03)* Exposición de `co.realCosts` e `items[*].realEur` en JSON de la propia startup a alumnos (`api/index.php:1410-1441`, `js/state.js:5547-5617`).
- [x] `[S1-MED-02]` *(v2.1.07)* `REVIEW_AI_PROMPT` (`VALIDATE`) reactiva fichas `ARCHIVADO_SUBSANADO` permitiendo *farmear* `OPS_03` e IGE con una sola URL (`api/index.php:10892-10905`, `api/gamification.php:1077-1084, 1728-1731`).
- [x] `[S1-MED-03]` *(v2.1.07)* Pérdida o sobreescritura de `firstDeliveredAt` en reconciliación y en entregables `LEN` (`api/index.php:96-101, 593, 611-615, 1215-1219`).
- [x] `[S1-MED-04]` *(v2.1.05)* Desfase de zona horaria `Europe/Madrid` y segundos `:59.999` en plazos, `date()` y `contractWindows` (`api/gamification.php:1309, 1718`, `api/index.php:85, 3089, 9568+`, `js/state.js:4306-4344, 6314`).
- [x] `[S1-MED-05]` *(v2.1.07)* Docente de materia puede modificar `config.teachers` en `POST /api/state` y revocar sesión de Coordinación (`api/index.php:5672-5685, 5916`).
- [x] `[S1-MED-06]` *(v2.1.07)* `POST /api/state` de docente no-COORD sobrescribe `notifications` recientes y no recalcula `grades[*].final` ni contratos `AUTO` (`api/index.php:6019, 6290-6321`).
- [x] `[S1-MED-07]` *(v2.1.07)* Validaciones de borde en órdenes y catálogo (`orderId` vacío/duplicado, `approvedIndices: []`, `qty <= 0`, precio negativo en catálogo) (`api/index.php:7931, 7953, 8030, 8172-8179, 9616, 11826-11833`).
- [x] `[S1-MED-08]` *(v2.1.06)* `GENERIC_PATCH` permite a `AUXILIAR(CEO)` escribir `executiveResolutions` no-array y `VOTE_MOTION` acepta sesión docente (`api/index.php:9495-9522, 9697-9706`).
- [x] `[S1-MED-09]` *(v2.1.07)* `verifySession()` acepta tokens `MKT2` de empresas eliminadas y silencia fallos SQLite (`api/index.php:435-443, 472-496`).
- [x] `[S1-MED-10]` *(v2.1.07)* IP en claro sin purga en `login_attempts`, `CORS: *` y sales/claves legadas en fuente (`api/index.php:14, 379-406, 4014-4016, 4191`, `api/db.php:7-8, 90`, `js/auth.js:5-8`).
- [x] `[S1-MED-11]` *(v2.1.07)* Recálculo sin tombstones en `ensureMarketingTariffsInState`, `initialBalance` con ledger vacío, `stripDangerousUrlsRecursive` en claves `logo`/`image` y límite en `news/translate` (`api/index.php:204, 993-1011, 1704-1714, 13353, 13395`).
- [x] `[S1-MED-12]` *(v2.1.07)* Carreras en `syncCartAtomic`/`syncBomAtomic` y `POST /api/state` redundante tras `executeAction` (`js/state.js:4005, 4034-4120, 4425, 4822, 5141`).
- [x] `[S1-MED-13]` *(v2.1.04)* Cambio de credenciales sin rollback (`ReferenceError` latente `teacherKey`), timeout 5 s en login y `resetEpoch` borrando `marsket_seen_medals_*` (`js/state.js:3351, 3413, 3541, 5343`, `js/auth.js:110-116`).

#### ⚪ Bajos (6)
- [x] `[S1-BAJO-01]` *(v2.1.02)* `VERIFY_FLIGHT` descongela `costVerifiedEurV` al corregir la altura de un vuelo ya verificado (`api/index.php:10292-10298`).
- [x] `[S1-BAJO-02]` *(v2.1.02)* Doble cómputo de compras B2B ejecutadas en `purchaseActivityFactor` y `tsMs === 0` aceptado en `F4-C04` (`api/gamification.php:1588, 1652-1666`, `api/contracts.php:355`).
- [x] `[S1-BAJO-03]` *(v2.1.08)* Falta `is_array()` en `GRADE_MKT_ACTION`, validación de fechas en `deliverableSchedule` y residuo `ORBITA_CONFLICT` en rúbricas (`api/index.php:2084-2091, 2986-2998, 3054-3065, 10349-10353`).
- [x] `[S1-BAJO-04]` *(v2.1.08)* Limpieza de tablas auxiliares al borrar empresa en `POST /api/state`, `ETag` tras auto-refresh Brent, `news/view` multi-empresa y tramo `0 €v` en dividendos (`api/index.php:3650-3652, 5952-5985, 12682-12684, 13545-13560`).
- [x] `[S1-BAJO-05]` *(v2.1.08)* Cast `(int)` en `$getPrTs`, crecimiento de `readBy` sin `array_unique` y objetos vacíos `{}` en rivales tras `normalizeCompanyDictsForJson` (`api/index.php:911-915, 1226, 1441`).
- [x] `[S1-BAJO-06]` *(v2.1.08)* Símbolos muertos (`EXECUTE_PURCHASE`, `RECORD_REAL_SPEND`, `completeLogin`, `dev.handleTrigger`, `_fetchingCredentials`, `lastVersion`) y `DD/MM/YYYY` en `_parseSafeTs` (`api/index.php:7751, 8163`, `js/auth.js:595, 798`, `js/state.js:135, 1915, 4187`).

#### ❓ Dudas de Negocio — Decisiones del Usuario (3)
- [x] `[S1-DUDA-01]` **Resuelta ✅:** `REVOKE_CONTRACT_PENALTY` (`api/gamification.php:1639, 1759`, `api/index.php:10801`): Coordinación no condona deuda manteniendo `NO_CUMPLIDO`; si revoca una penalización es por error y debe pasar el contrato a `CUMPLIDO` (eliminando automáticamente su penalización en IGE/Carta). *(Añadir a Tanda 8A).*
- [x] `[S1-DUDA-02]` **Resuelta ✅ (comportamiento esperado, sin cambio):** El `AUXILIAR` asignado oficialmente a `CEO` **SÍ puede** firmar contratos (`SIGN_CONTRACT`) y tramitar tasas de `50 €v` (`DOC_1`/`DOC_14`); solo voto de calidad, resoluciones/mociones ejecutivas y `REQUEST_AUX_ROLE` son exclusivos del CEO titular.
- [x] `[S1-DUDA-03]` **Resuelta ✅:** Solo **Coordinación (`COORD_*`)** podrá liquidar manualmente contratos (`SETTLE_CONTRACT`, `api/index.php:9861`), `realCosts` es exclusivo de Coordinación (Regla #15), y los 6 docentes de materia **SÍ mantienen acceso de solo lectura** a las notas (`grades`) de otras asignaturas para consultar el Acta General. *(Añadir `SETTLE_CONTRACT` solo `COORD_*` a Tanda 8A).*

### Sub-tanda 8B — Vistas de Alumnos, Núcleo UI y Paridad (Sesión 2 · commit base `0ec67b0`)
Informe detallado y contra-prueba en [sesion2_hallazgos.md](audits/sesion2_hallazgos.md).

#### 🔴 Críticos (1)
- [x] `[S2-CRIT-01]` *(v2.1.01)* XSS almacenado inter-empresa y alumno ➔ docente por decodificación de `&#39;` en manejadores `onclick="ui.fn('${escapeHTML/escapeAttr(id)}')"` sin filtro de `id` en servidor ni CSP sin `'unsafe-inline'` (`.htaccess:97`, `js/ui-core.js:253-273`, `api/index.php:4828-5524`, `js/ui-empresa-*.js`, `js/ui-docente-*.js`).

#### 🟠 Altos (5)
- [x] `[S2-ALTO-01]` *(v2.1.04)* Crash (`TypeError: Assignment to constant variable`) en `viewDossier` docente en el primer clic (`sandbox_master`) y al cambiar de clase (`js/ui-empresa-core.js:334, 357-361`, `api/index.php:1785-1805`).
- [x] `[S2-ALTO-02]` *(v2.1.02)* Descongelación retroactiva del suelo BOM en vuelos ya verificados (`VERIFY_FLIGHT`) en IGE/Liga, Medallas, VIP, Docente y *Órbita.* frente al Banco I+D (`js/ui-empresa-tech.js:118-121` vs `api/gamification.php:943, 953-955, 1547, 1557-1558`, `api/index.php:3679-3680`, `js/ui-docente-eval.js:3243, 3330`, `js/ui-orbita.js:2501, 2504`).
- [x] `[S2-ALTO-03]` *(v2.1.02)* Bloqueo de excedentes B2B tras `RECHAZADO_FINANZAS` (`$lockedClosed`), unidades atrapadas en re-edición parcial y pérdida de partición en `confirmSplitOrderItem` / `B2B_BUY_REQUEST` (`js/ui-empresa-tech.js:1159-1484` ⇄ `api/index.php:5153-5162, 5511-5517`).
- [x] `[S2-ALTO-04]` *(v2.1.04)* Falsos éxitos (`✅`/`🗑️`) sin `await` ni rollback en las 4 acciones del Banco de Pruebas de Vuelo y voto fantasma ante `409` en `voteMotion` (`js/ui-empresa-tech.js:1639-1890`, `js/state.js:6019-6033, 6742-6760`, `js/ui-empresa-gov-brand.js:1139-1164`).
- [x] `[S2-ALTO-05]` *(v2.1.02)* Colisión de `id` secuencial (`"003"`) entre `confirmBuyB2B` (`B2B_BUY_REQUEST`) y `CREATE_B2C_ORDER` (`B2C_ORDER`) que corrompe la orden B2C (latente tras `[S1-CRIT-01]`) (`js/ui-empresa-market.js:714-753`, `api/index.php:5083-5150, 7947-7954, 8021`).

#### 🟡 Medios (16)
- [x] `[S2-MED-01]` *(v2.1.02)* Desajuste de `0,1–0,2 pt` en `⭐ Bloque Marca del IGE` (suma sub-partidas redondeadas en vez de `srvBs.totalPts` y fallback sin `state.data.news`/`.trim()`) (`js/ui-empresa-gov-brand.js:1706-1732` vs `api/gamification.php:1687-1697, 1916-1925`).
- [x] `[S2-MED-02]` *(v2.1.02)* Nivel (`tier`) público de Cartas distorsionado al calcularse sobre barras ya redondeadas de 5 en 5 y tablas de Liga mostrando `igePublic` (`api/gamification.php:1864-1870`, `js/ui-empresa-core.js:4008`).
- [x] `[S2-MED-03]` *(v2.1.02)* Divergencias del visor cliente de Contratos `AUTO` (`_getContractDeadlineMs`, `_normalizeDriveUrl` con `open?id=`, `_isValidDriveUrl`, `teacherScore: ""` en `F4-C05`, `phase3Close` en `F3-C05` y `coId === null` para `admin` en `F3-C03`) (`js/gamification.js:375-402, 512, 562, 628, 723`, `js/ui-empresa-core.js:4324`).
- [x] `[S2-MED-04]` *(v2.1.05)* `renderDocBadge`, `inspectDeliverableDrawer` y `renderCronogramaSection` pintan «ENTREGADO» en estados intermedios de Taller (`DRAFT_TECNICO`, `EN_TALLER_OPERARIO`, `DEVUELTO_A_TECNICO`) o devueltos (`js/ui-core.js:5197-5225, 5325-5345, 5853-5862`, `js/ui-docente-eval.js:833`).
- [x] `[S2-MED-05]` *(v2.1.05)* Paridad rota en `hoja_taller_fyq` (`DOC_10`) y banner `Tu Misión Fase X` (oculta en `MY_ROLE` de Técnico, bloqueada F-I/II en modal, regresión desde `SUBMITTED_TO_CEO`, `defaultDate` fijo, turno `EN_TALLER_OPERARIO`, y `tech.js` sin `returnDriveUrl`/`returnByTeacher`) (`js/ui-empresa-core.js:1781-3590`, `js/ui-empresa-tech.js:886-911`).
- [x] `[S2-MED-06]` *(v2.1.05)* Desfase UTC / `Europe/Madrid` en plazos `'YYYY-MM-DD'`, ventanas de contratos, próximo corte Brent y fecha de onboarding (`js/ui-core.js:1355-1620, 2809, 2995, 5144, 5161`, `js/state.js:4306-4317, 6347-6362`, `js/gamification.js:235-247`).
- [x] `[S2-MED-07]` *(v2.1.04)* Bloqueo de `>= 2` pedidos B2C en `modalCheckout` con Brent apagado/caducado, alerta `#market-cart-over-budget` oculta con `freeBal <= 0` y orden B2B no autolimpiada en `approveB2BBuyByFinanzas` (`js/ui-empresa-finance.js:963-1000, 2226-2230`, `js/ui-empresa-market.js:69, 436, 504, 580`).
- [x] `[S2-MED-08]` *(v2.1.02)* Modales cliente de `DOC_1` y `DOC_14` validan `co.balance` bruto en vez de `getFreeVirtualBalance`, y doble cómputo B2B en `liquidityRatio` (ampliación de `[S1-BAJO-02]`) (`js/ui-empresa-gov-brand.js:700, 745, 775`, `js/ui-empresa-core.js:2929-3020`, `api/gamification.php:1650-1667`).
- [x] `[S2-MED-09]` *(v2.1.04)* Botón `#btn-submit-role-deliverable` congelado tras error, cierre prematuro en `confirmCeoResubmitDeliverable`, orden foco Drawer/Modal, locks faltantes (`DOC_13`/MKT/Aux) y rollback B2B tras `409` (`js/ui-empresa-core.js:2440-2898`, `js/ui-core.js:5886-5887`, `js/ui-empresa-gov-brand.js:70-147, 2308-2374`, `js/ui-empresa-finance.js:1101, 1268-1485`).
- [x] `[S2-MED-10]` *(v2.1.05)* Guía desplegable de Liga y Carta en `viewContracts` muestra pesos IGE (`40/25/15/10/10`) y niveles (`Bronce/Plata/Oro`) obsoletos (`js/ui-empresa-core.js:4079-4080`).
- [x] `[S2-MED-11]` *(v2.1.05)* Modo Supervisión Docente y Socio `AUXILIAR`: botones inoperantes/con `coId` nulo, `403` en `toggleBomItem` para docentes de materia y comprobación de voto `'CEO'` en lugar de `'AUXILIAR'` en brújula (`js/ui-empresa-tech.js:617, 731-739, 1041, 1097`, `js/ui-empresa-ops.js:664, 793, 833`, `js/ui-core.js:3923-3929`).
- [x] `[S2-MED-12]` *(v2.1.05)* Órdenes `CANCELADO_DOCENTE`/`PARCIAL_EJECUTADO` ocultas en `viewOrders`, `virtualSpend` sin `getCleanLedger(co)` y punteros nulos / `===` numérico en Finanzas, Mercado, IA e I+D (`js/ui-empresa-finance.js:322-1805`, `js/ui-empresa-market.js:617, 622`, `js/ui-empresa-ops.js:1201-1255`, `js/ui-empresa-tech.js:2013, 2068`).
- [x] `[S2-MED-13]` *(v2.1.06)* Defensa en profundidad en `<a href>` sin `sanitizeDriveUrl` e interpolación de `win?.windowLabel` sin `escapeHTML` (`js/ui-empresa-ops.js:310-432`, `js/ui-empresa-market.js:645`, `js/ui-empresa-finance.js:756-1720`, `js/ui-empresa-gov-brand.js:251-2393`, `js/ui-empresa-core.js:786, 4264`).
- [x] `[S2-MED-14]` *(v2.1.05)* Desajuste `'action'` vs `'target'` en notificaciones B2C del servidor y llamadas muertas `pushNotification('ADMIN', ...)` (`api/index.php:8150-8373`, `js/ui-core.js:2004, 2038`, `js/ui-empresa-core.js:2831, 3234`).
- [x] `[S2-MED-15]` *(v2.1.04)* Guardia anti-recarga del Service Worker en `index.html` comprueba IDs de login inexistentes (`#login-code`, `#login-pin`, `#teacher-pin`) (`index.html:831-834`).
- [x] `[S2-MED-16]` *(v2.1.04)* `seedInitialState()` en `api/db.php` conserva plazos obsoletos de noviembre 2026 y omite 7 entregables frente a `DELIVERABLES_DEF` (`api/db.php:363-383`, `js/config.js:1183-1506`).

#### ⚪ Bajos (7)
- [x] `[S2-BAJO-01]` *(v2.1.06)* Escape de fórmulas (`^[=+\-@\t]`) y comillas simples en exportaciones TSV/CSV de BOM/compras y catálogo (`js/ui-empresa-tech.js:1053-1054`, `js/ui-empresa-finance.js:215-253`, `js/ui-empresa-market.js:142-204`).
- [x] `[S2-BAJO-02]` *(v2.1.08)* Redondeo a 6 decimales del multiplicador Brent, bordes en `renderBrentChartSvg` y texto de `FIN_01` (`js/gamification.js:189-256`, `api/gamification.php:91, 213, 232`).
- [x] `[S2-BAJO-03]` *(v2.1.08)* Fricciones menores en `gov-brand.js` (`pendingLogo`, `c.cost`, PIN ausente en Aux, `sortedMotions`, `totalRoles`, auto-reporte `AUXILIAR`) (`js/ui-empresa-gov-brand.js:27-2561`).
- [x] `[S2-BAJO-04]` *(v2.1.08)* `#marsket-logo` duplicado en DOM, doble escape en brújula, `onclick` muertos en PDF y `PLAZO EXPIRADO` en `renderDossierContent` (`index.html:585, 595`, `js/ui-core.js:4244, 4838, 6269, 6383`, `js/ui-empresa-core.js:711-786`).
- [x] `[S2-BAJO-05]` *(v2.1.08)* Race visual 250 ms en `removeFromCart` y estado `'DENEGADO'` / `firstDeliveredAt === ""` en contratos (`js/ui-empresa-market.js:442-545`, `js/gamification.js:459-716`, `api/contracts.php:63, 283, 376`).
- [x] `[S2-BAJO-06]` *(v2.1.06)* Clave obsoleta `'budget_init'` en banner Finanzas y texto `"18 hitos"` en guía docente (`js/ui-empresa-finance.js:1586`, `js/ui-core.js:2531`).
- [x] `[S2-BAJO-07]` *(v2.1.08)* Código muerto y residuos sin llamadores en vistas de alumno, `config.js` y `ui-core.js` (`js/ui-empresa-*.js`, `js/ui-core.js`, `js/config.js`).

#### ❓ Dudas de Negocio — Decisiones del Usuario (2)
- [x] `[S2-DUDA-01]` **Resuelta ✅:** Mantener **media aritmética simple `> 8,5`** filtrando únicamente acciones en estado `APROBADO_DOCENTE` (con al menos una campaña completada) en `F4-C05` (`api/contracts.php:368-401`, `js/gamification.js:709-738`) y actualizar el texto del catálogo (`js/config.js:846` y `api/index.php:776`) para retirar «ponderada». *(Añadir a Tanda 8B).*
- [x] `[S2-DUDA-02]` **Resuelta ✅:** Cuando `cards` esté activo y `medals` esté en `'off'` (`js/ui-core.js:6251-6255`), mostrar en la `VITRINA` del reverso un aviso claro con **«Próximamente»** (sin cuadrícula vacía ni `🏅 0/32` engañoso). *(Añadir a Tanda 8B).*

### Sub-tanda 8C — Docentes, Coordinación, Fase V y *Órbita.* (Sesión 3 · commit base `0ec67b0`)
Informe detallado y contra-prueba en [sesion3_hallazgos.md](audits/sesion3_hallazgos.md) y consolidado maestro en [AUDITORIA_BUGS_INFORME_FINAL.md](audits/AUDITORIA_BUGS_INFORME_FINAL.md).

#### 🔴 Críticos (2)
- [x] `[S3-CRIT-01]` *(v2.1.01)* XSS almacenado en enlace «Fuente Original» de *Órbita.* (`sourceUrl`) por bypass con caracteres Unicode invisibles (`\u200B-\u200D\uFEFF`) entre `stripDangerousUrlsRecursive` y `escapeAttr` (`js/ui-orbita.js:1074, 1114-1147, 2002, 2203`, `js/ui-core.js:264-282`, `api/index.php:199-212, 2193-2381, 4965-5326, 8735-8806`).
- [x] `[S3-CRIT-02]` *(v2.1.03)* Corrupción de calificaciones curriculares (`saveGrade` omite sanciones `gradePenalty < 0` sin descuento en servidor `SAVE_GRADE` y desincroniza `rubricBreakdowns`) y borrado masivo de `[🔄 Subsanado]` de todos los entregables/fases `LEN` aún sin calificar (`js/ui-docente-eval.js:1762-1895`, `api/index.php:10066-10187`).

#### 🟠 Altos (8)
- [x] `[S3-ALTO-01]` *(v2.1.02)* Incumplimiento de permisos del claustro (`[S1-DUDA-03]`): `SETTLE_CONTRACT` y `VERIFY_FLIGHT` en evidencias abiertos a cualquier docente, y `Acta General (100%)` bloqueada sin alternativa a los 6 docentes (`js/ui-docente-eval.js:471-498, 2365-2382, 3351-3355, 3527-3648`, `api/index.php:9861, 10217`, `api/contracts.php:145-203`).
- [x] `[S3-ALTO-02]` *(v2.1.04)* Falsos éxitos (`✅`) y PINs inoperativos en `resolveAuxRoleRequest` (ignora `false` de `state.updatePin`) y `promptRegenerateAllStartupsPins` (`✅` con `0/N` y mutación local sin rollback) (`js/ui-docente-management.js:2790-2888`, `js/state.js:3299-3435`).
- [x] `[S3-ALTO-03]` *(v2.1.02)* `createStartup` crea empresa «esqueleto» (`0 €v`, sin clase) con falso `✅` si falla `pushToCloud`, y `deleteStartup` deja ofertas B2B de terceros bloqueadas permanentemente en `'EN_ADUANA'` cuando la eliminada era compradora (`js/ui-docente-management.js:4354-4509`, `api/index.php:5965-5974, 12098-12107`).
- [x] `[S3-ALTO-04]` *(v2.1.05)* 7 falsos éxitos (`✅`/`🚀`/`🏆`/`🎉`) sin `await`, lock ni rollback en `persistContestState` (Fase V) y sobreescritura total sin control de concurrencia en `/api/contest/save` (`js/ui-docente-contest.js:56-79, 254, 393, 432, 447, 502, 552, 577`, `api/index.php:3336-3348`).
- [x] `[S3-ALTO-05]` *(v2.1.03)* Falso éxito sin `await` en `confirmTeacherReturnPressRelease` y reversión silenciosa de `returnByTeacher` en `DOCENTE_REVIEW_DELIVERABLE` / `syncCompanyLenDeliverablesServer` (`js/ui-docente-eval.js:2015-2104`, `api/index.php:566-618, 9161-9197`).
- [x] `[S3-ALTO-06]` *(v2.1.05)* 10 falsos éxitos (`✅`) previos a red y pérdida silenciosa de cambios entre ediciones durante el debounce de 350 ms de `_persistPrintStudio` en Estudio A3 (`js/ui-print-newspaper.js:26-30, 54-99, 541-2652, 3409`).
- [x] `[S3-ALTO-07]` *(v2.1.04)* Borrado silencioso por tombstone `deletedCatalogIds` al aprobar I+D (`CUST-${pid}` sin `recreatedAt` en `teacherValidate`), 4 falsos éxitos en Catálogo/I+D sin verificar `pushToCloud(false)` y carrera `onchange`/`onclick` en precios (`js/ui-docente-management.js:3882-4352`, `js/state.js:5518-5533`, `api/index.php:4618-5617`).
- [x] `[S3-ALTO-08]` *(v2.1.03)* `approveMktActionByCoordinator` aplica mutación local de respaldo tras fallo de `GRADE_MKT_ACTION` y muestra falso éxito verde (`js/ui-docente-core.js:981-1001`).

#### 🟡 Medios (17)
- [x] `[S3-MED-01]` *(v2.1.05)* `state.normalizeNewsItem` descarta `doc15Phase`, dejando atascado `pendingPressReleases` docente y `publishedPRs` en A3 (`js/state.js:860-909`, `js/ui-orbita.js:1088-1237`, `api/index.php:2410-2425`, `js/ui-docente-core.js:82, 768`, `js/ui-print-newspaper.js:629`).
- [x] `[S3-MED-02]` *(v2.1.03)* `realCosts` y `realEur` enviados y mostrados a los 6 docentes no-COORD pese a `[S1-DUDA-03]` (`api/index.php:1410, 3960-3973`, `js/ui-empresa-finance.js:527, 534`).
- [x] `[S3-MED-03]` *(v2.1.05)* `_captureStep2And3FromDOM` en `exportContestAwardsPDF` / `exportContestDiplomasPDF` imprime cambios del Paso 3 sin persistirlos cuando hay 0 vuelos en Paso 2 (`js/ui-docente-contest.js:330-345, 785, 977`).
- [x] `[S3-MED-04]` *(v2.1.04)* Mutación optimista sin rollback en `setFeatureFlag`/`setMedalsMinPhase`, avisos `"pendiente de sincronización"` sin cola offline en credenciales y cierre prematuro/metadatos viejos (`DRAFT ➔ PUBLISHED`) en `submitEditOfficialNews` (`js/ui-docente-management.js:1995-2050, 2680-2783`, `js/ui-orbita.js:1565-1626`).
- [x] `[S3-MED-05]` *(v2.1.03)* `fetchFromCloud` borra notas y feedback no guardados de la vista clásica de evaluación (y fechas de ventanas) al pulsar `Abrir Drive ↗` (`js/ui-docente-eval.js:999, 1023, 1506-1540, 2453-2457`, `js/state.js:5445-5455`).
- [x] `[S3-MED-06]` *(v2.1.05)* `prefillContestCost` en Fase V precarga el vuelo más antiguo (`flights[flights.length - 1]`) e ignora `costVerifiedEurV` y `calculateBomCost` (`js/ui-docente-contest.js:347-370`).
- [x] `[S3-MED-07]` *(v2.1.04)* `getCompanyGrossOperatingCosts` en Finanzas de Coordinación suma asientos borrados (`deletedLedgerTxIds`) y duplicados (`js/state.js:977-995`, `js/ui-docente-management.js:624`).
- [x] `[S3-MED-08]` *(v2.1.03)* Contadores y estados pendientes desalineados en Coordinación, FyQ y Evaluación Docente (`js/ui-docente-core.js:43-586`, `js/ui-docente-eval.js:121-4492`).
- [x] `[S3-MED-09]` *(v2.1.05)* Paridad rota en *Quién es quién* de *Órbita.* sobre vuelos verificados sin `videoUrl` frente a `vipStartups` e IGE (`js/ui-orbita.js:2498`, `api/index.php:3676`, `api/gamification.php:1554`).
- [x] `[S3-MED-10]` *(v2.1.05)* `publishSingleOrbitaDraft` publica con `editionNumber: curEd + 1` y carreras de bloqueo/imagen en `submitOfficialNews` y `fetchRemoteImageToMediaInput` (`js/ui-orbita.js:720-752, 1153-1195, 1646-1679`).
- [x] `[S3-MED-11]` *(v2.1.05)* Imagen residual `#print-ad-img-url` al cambiar/vaciar anunciante, `continuesToSlotId` en `measurePrintPageFit` y `<strong>` literal en `removePrintEditionSheet` (`js/ui-print-newspaper.js:427-431, 553-556, 1606-1636, 1905-1907`).
- [x] `[S3-MED-12]` *(v2.1.05)* Desfase UTC vs `Europe/Madrid` (1–2 h) en `modalManagePhases`/`batchSetPhaseState`, falta de validación `openDate <= deadline` y fechas sin `Europe/Madrid` en backups/actas/*Órbita.*/A3 (`js/ui-docente-management.js:1007-1503`, `js/ui-docente-core.js:887, 1187`, `js/ui-docente-contest.js:791`, `js/ui-orbita.js:589-1654`, `js/ui-print-newspaper.js:262-2132`, `api/index.php:4460`).
- [x] `[S3-MED-13]` *(v2.1.06)* Exportaciones CSV docentes sin `escapeCSVCell` (`exportCredentialsCSV`, `exportOfficialCatalogCSV`, `exportSubjectGradesCSV`), sin BOM `\uFEFF` en Llavero y filtro `classGroup` sin fallback `'A'` (`js/ui-docente-management.js:2818-2844, 6383-6415`, `js/ui-docente-eval.js:1712-1728`).
- [x] `[S3-MED-14]` *(v2.1.05)* Ausencia de `acquireActionLock`/`await` e idempotencia en dividendos, marca `COORDINATOR_DECIDE_BRAND`, medallas, cronogramas, rúbricas/contratos y Estudio A3 (`js/ui-docente-management.js:1007-4724`, `api/index.php:9199`, `js/ui-docente-eval.js:2501-5127`, `js/ui-print-newspaper.js:581, 1340, 1785`).
- [x] `[S3-MED-15]` *(v2.1.06)* Defensa en profundidad en `<a href>` sin `sanitizeDriveUrl`/`safeHref` (`href="undefined"`) en paneles docentes/A3 y claves `imageUrl2`/`nanoBananaImage` fuera de `stripDangerousUrlsRecursive` (`js/ui-docente-core.js:687, 886, 1526`, `js/ui-docente-management.js:2600-4861`, `js/ui-print-newspaper.js:1526`, `api/index.php:204`).
- [x] `[S3-MED-16]` *(v2.1.06)* `sw.js` devuelve `index.html` offline en peticiones `GET` no-`navigate` y omite `orbitron.woff2` en `STATIC_ASSETS` (+ fallback de monograma en `js/ui-orbita.js:2545`) (`sw.js:3-31, 88-100`).
- [x] `[S3-MED-17]` *(v2.1.06)* Guardas ante perfil `BIO` en `RUBRIC_CONFIG`, coma decimal y descuento visual de `pendingPenaltyPts` en visor de rúbrica, aviso `!resp.ok` en telemetría VIP/*Órbita.*, `checkCoordinatorAccess` en Telemetría y null-checks en paneles docentes/A3 (`js/ui-docente-eval.js:1002-4103`, `js/ui-docente-management.js:90-3494`, `js/ui-print-newspaper.js:280, 1496, 3043`).

#### ⚪ Bajos (4)
- [x] `[S3-BAJO-01]` *(v2.1.06)* Esquemas abiertos / `data:image/svg+xml` en `getNewsImageSrc` y `resolvePrintImageUrl` (`js/ui-orbita.js:195-208`, `js/ui-print-newspaper.js:12-21`).
- [x] `[S3-BAJO-02]` *(v2.1.06)* Desajustes menores en botones PDF docentes (`'APROBADA_DOCENTE'` en `exportAesaLicensePDF`, `[⬇️ PDF]` en histórico B2B y `BIO` en `exportTeacherBadgesPDF`) (`js/ui-docente-core.js:1481, 1567, 1743`, `js/ui-docente-management.js:536, 6318`).
- [x] `[S3-BAJO-03]` *(v2.1.06)* Endurecimiento preventivo en `.htaccess` ante subdirectorios ocultos (`/.git/...`) e invocación HTTP directa de `api/*.php` auxiliares (`.htaccess:27-48`).
- [x] `[S3-BAJO-04]` *(v2.1.08)* Código muerto (`saveDeadlines`, segundo flujo `modalConfirmSimulationReset`, ramas `PR:`/`isPress`, `secondPhotoHtml`) y `optional chaining`/escape menor (`js/ui-docente-core.js:1099-1447`, `js/ui-docente-eval.js:1269`, `js/ui-print-newspaper.js:3119, 3207`).

#### ❓ Dudas de Negocio — Decisiones del Usuario (4)
- [x] `[S3-DUDA-01]` **Resuelta ✅ (comportamiento esperado, sin cambio de regla):** En Fase V (`js/ui-docente-contest.js:285-328, 347-370`), mantener el **coste 100 % libre** para Coordinación en el Marcador en Directo de la Gala (sin suelo automático BOM; `↩ Traer BOM/Vuelo` de `[S3-MED-06]` sigue siendo solo precarga opcional editable).
- [x] `[S3-DUDA-02]` **Resuelta ✅:** Restringir la anulación de fichas de Bitácora IA (`INVALIDATE_AI_PROMPT`, `api/index.php:10476`, `js/ui-docente-eval.js:3389`, `js/ui-empresa-ops.js:1094`) exclusivamente a **`LYE` y Coordinación (`COORD_*`)**. *(Añadir a Tanda 8C).*
- [x] `[S3-DUDA-03]` **Resuelta ✅:** En el Visor de Rúbrica Estructurada (`computeStructuredRubricGrade`, `js/ui-docente-eval.js:3830-3868, 4170-4189`), permitir dejar filas o el criterio **sin evaluar**, hacer que borrar un `0` (o nota) vuelva al estado **«sin evaluar»**, y al pulsar guardar con subcriterios vacíos mostrar un **mensaje de confirmación** preguntando si se desea dejar sin corregir. *(Añadir a Tanda 8C).*
- [x] `[S3-DUDA-04]` **Resuelta ✅:** **Lengua (`LEN`) SÍ puede ver y editar sus propios borradores (`DRAFT`) en *Órbita.*** (`js/ui-orbita.js:2860-2863` + `js/state.js:3093` en `[S1-ALTO-13]`) hasta que Coordinación los publique. *(Añadir a Tanda 8C).*

---

## Tanda 7 — Completada ✅ (`v2.0.140` · 2026-12-10)
- [x] Bug/Limpieza #1 — Quitar referencia `(DOC_15)` en el subtítulo de la sección `MARS-KET 2.0` de *Órbita.* (`js/config.js` `subtitleEs` y `subtitleEn`).
- [x] Mejora #2 — Widget del barril de Brent en *Órbita.* rediseñado con estética **Opción A (Prensa Financiera)** (`js/ui-orbita.js` `renderOrbitaBrentBlock()` y `js/gamification.js` `renderBrentChartSvg(..., { theme: 'light' })` con eje Y lateral derecho sin solapes y frase de impacto B2C).
- [x] Mejora #3 — Motor automático de contratos (`api/contracts.php`, enganches en `api/index.php` y paridad JS en `js/gamification.js`) liquidando en vivo los 15 contratos `AUTO` sin penalizaciones automáticas ni sobreescritura de dictámenes docentes, más endpoint `POST /api/admin/reconcile-contracts`, botón `🔄 Revisar automáticos ahora`, filtro por tipo de revisión y buscador rápido docente en `js/ui-docente-eval.js`.

---

## 🛠️ Mejora Técnica Planificada (Bloque 3) — Refactorizado Quirúrgico Modular
- **Estado:** Pendiente para abordar más adelante (con la suite `npm run test:all` ya activa como red de seguridad).
- **Alcance previsto:**
  1. Dividir `api/index.php` (~776 KB) en módulos de rutas por dominio (`company`, `orbita`, `config`, `contest`, `backups`) sin alterar contratos ni respuestas JSON.
  2. Trocear gradualmente `js/ui-docente-management.js` (~461 KB) y `js/state.js` (~431 KB) en archivos más pequeños y fáciles de mantener, pasando `npm run test:all` tras cada paso.

---

## Tanda 6 — Completada ✅ (`v2.0.138` · 2026-12-09)
- [x] Mejora #1: Prioridad absoluta en «Hoy te toca» (`js/ui-core.js`) para entregables sin entregar a `< 7 días` en los 5 roles (Técnico, Marketing, Finanzas, Operaciones e IA y CEO)
- [x] Mejora #2: Notificaciones de medalla vistas 1 sola vez por rol en servidor (`MARK_MEDALS_SEEN`, `medalsSeenByRole`) + `localStorage` preservado en `auth.logout()`, vinculando cierre del modal y descarte del banner `NOTIF-MEDAL-*`
- [x] Bug #3: Persistencia atómica secuencial de carrito y BOM (`UPDATE_CART`, `UPDATE_BOM`, `syncCartAtomic`, `syncBomAtomic`) eliminando la resurrección al borrar y volver a entrar, y blindando `GENERIC_PATCH`

---

## Tanda 5 — Completada ✅ (`v2.0.135` · 2026-12-09)
- [x] Bug #1: Circuito atómico `DOC_11` (`SUBMIT_BRAND_PROPOSAL`, `WITHDRAW_BRAND_PROPOSAL`, `ENDORSE_BRAND_PROPOSAL`, `RETURN_BRAND_PROPOSAL`, `COORDINATOR_DECIDE_BRAND`) en `api/index.php`, `api/gamification.php`, `js/ui-empresa-gov-brand.js` y `js/ui-docente-management.js` + soporte logo CDMON + miniatura Drive en Aduana
- [x] Bug #2: Limpieza dinámica de clases `max-w-*` en `showModal()` (`js/ui-core.js`) evitando el bloqueo a 448 px (`max-w-md`) en Redacción «Órbita.» y otros modales anchos
- [x] Bug #3: Disposición vertical limpia en tarjetas `DOC_15` dentro de `EVIDENCIAS ADJUNTAS (LEN)` (`js/ui-docente-eval.js`)
- [x] Bug #4: Botones de `Filtro de Clases` (`js/ui-docente-core.js`) sin letra duplicada en `A–F` ni solapamiento de `⚠️` sobre `TODAS`

---

## Tanda 4 — Completada ✅ (`v2.0.133` · 2026-12-08)
- [x] Bug #1: IGE unificado (`igePublic` con 1 decimal) en Carta Oficial, Liga Alumnos y Liga Coordinación
- [x] Bug #2: Multiplicador Brent a 2 decimales (`0.01 €v` mínimo) en `js/gamification.js` y `api/gamification.php` para que `O03` y todos los componentes oficiales reaccionen al barril + fondo claro `bg-white/95` en fotos del catálogo
- [x] Bugs #3, #4, #5: Taller / BOM móvil — filtros `2×2`, botones `Notas y Dossier` / `Mercado B2B` en 1 fila, alineación fija a la derecha de `[✂️ Separar]` y `[VENDER B2B]`
- [x] Bugs #6, #7, #8: Subpestañas en 1 fila en Contratos & Liga e Ingeniería (con badges circulares) y retirada de `(DOC_10)` en «Hoy te toca»
- [x] Bugs #9, #10, #11: KPIs compactados en Contratos y Finanzas (`2×2` en móvil) y retirada de «docente» en `% de éxito`
- [x] Bugs #12, #13, #14, #15: Banner de contrato colapsable (`<details>`) por defecto, ocultación de botón de elegir contrato en Modo Supervisión Docente, filtros `flex-wrap` sin recortes en Entregables y Mercado, y subpestañas compactas en Dossier

---

## Tanda 3 — Completada ✅ (`v2.0.130` · 2026-12-07)

### 🐛 Bugs Detectados (Sub-bloque 3A)

#### Bug #1 — Noticias incorporadas en *Órbita.* Digital desaparecen al reabrir (`api/index.php`, `js/state.js`, `js/ui-orbita.js`)
- *Problema:* `saveOrbitaToCloud('digital')` reenviaba todas las noticias juntas (publicadas + borradores) provocando fallos de tamaño/WAF (`☁️ SIN RED` + pérdida al recargar), y tanto `/api/orbita/save` como `POST /api/state` sobrescribían `$currentState['news']` sin fusión LWW. Además varias acciones llamaban a `_persistOrbitaDigital()` sin cola ni `await`.
- *Solución:* Guardado atómico por artículo (`upsertNewsItem` / `upsertNewsItems` / `deleteNewsId`), cola secuencial en `state.saveOrbitaToCloud`, fusión LWW en servidor en `/api/orbita/save` y `POST /api/state`, sin fallback destructivo a `pushToCloud` ni ocultación de errores.

#### Bug #2 — Estudio Impreso A3 con guardado masivo y falso éxito (`js/ui-print-newspaper.js`, `api/index.php`)
- *Problema:* `_persistPrintStudio()` enviaba todas las ediciones A3 y toda la biblioteca de anuncios en cada ajuste, sin debounce y sobrescribiendo en servidor sin LWW; además `saveActivePrintEditionDraft()` mostraba éxito verde aunque fallara el servidor.
- *Solución:* Guardado atómico por edición activa (`upsertPrintEdition`) y anuncios (`upsertPrintAd`/`upsertPrintAds`/`deletePrintAdId`), debounce ligero (`350 ms`) para ajustes rápidos y confirmación real antes de mostrar éxito.

#### Bug #3 — Logos de *Quién es quién* con falso éxito (`js/ui-orbita.js`)
- *Problema:* `saveRealCompanyLogo()` y `clearRealCompanyLogo()` disparaban `pushToCloud(false)` sin esperar respuesta y notificaban éxito aunque fallase la red.
- *Solución:* Guardado atómico `setRealCompanyLogo` vía `/api/orbita/save` esperando confirmación real del servidor antes del aviso.

#### Bug #4 — Bloqueo de `ll.thespacedevs.com` por CSP (`.htaccess`)
- *Problema:* `connect-src` en `.htaccess` no incluía `https://ll.thespacedevs.com`, bloqueando la consulta de próximos lanzamientos en el Estudio A3.
- *Solución:* Añadir `https://ll.thespacedevs.com` a `connect-src` en `.htaccess`.

---

### 💡 Mejoras Aprobadas (Sub-bloque 3B)

#### Mejora M1 — Gestión directa de logos de startups por Coordinación (`js/ui-docente-management.js`, `js/ui-core.js`, `api/index.php`)
- Añadir botón `🖼️ Logo` exclusivo de Coordinación por empresa para subir PNG/JPG/WebP directamente a CDMON (`/api/media/upload` + acción atómica `SET_COMPANY_LOGO`), evitando fallos de enlaces Drive en móviles, `VIP-0000` y Cartas PDF.
- Corregir `renderCompanyLogoHtml()` para no ocultar el logo aprobado mientras exista una nueva propuesta de eslogan en curso.

#### Mejora M2 — Mensaje / Comunicado de Novedades de Fase (`config.phaseAnnouncement`)
- Modal de bienvenida que aparece **1 sola vez** al entrar el alumno (sin colisionar con el Onboarding) con botón de cierre y opción de relectura.
- Control en Coordinación con plantillas precargadas editables por fase (II, III, IV, V), interruptor `Apagado / Solo TEST / Activo A–F`, ocultación automática de bloques cuyos `featureFlags` sigan apagados y guiño final personalizado por rol.

---

### ✅ Checklist de Cierre (Tanda 3)
- [x] Sub-bloque 3A: Persistencia atómica + LWW en *Órbita.* Digital, Estudio A3, *Quién es quién* y CSP `.htaccess`
- [x] Sub-bloque 3B: Subida de logos por Coordinación + fix `renderCompanyLogoHtml()` + Mensaje de Novedades de Fase
- [x] Auditoría de integridad (`node tools/audit-integrity.mjs`) en `PASS`, Tribunal Goldfish unánime y bump de versión (`v2.0.130`)

---

## Tanda 2 — Completada ✅ (2026-12-07)
- [x] M1: Clasificación General (Liga IGE) en `🚀 Gamificación` de Coordinación
- [x] M2: Clic en empresa abre su Carta Oficial completa (`openCompanyCardModal`)
- [x] M3: Sección **🏅 Medallas** por empresa y exclusivas en Coordinación
- [x] M4: Desglose detallado de puntos del IGE (`0–100`) para Coordinación

## Tanda 1 — Completada ✅ (2026-12-07)
- [x] Bug #1a: `Promoción` primera y por defecto en Clasificación Liga Aeroespacial
- [x] Bug #1b: Columna `MEDALLAS` visible sin corte en móvil
- [x] Bug #2: Contraste corregido en bloque Brent de *Órbita.*
- [x] Mejora M1: Pestaña `⚙️ Ingeniería` con 3 subpestañas (Opción A) en Técnico
- [x] Mejora M2: Bloque Brent movido de `PORTADA` al lateral de `MARS-KET 2.0` en *Órbita.*
- [x] Mejora M3: Histórico previo (~1 mes) en gráfica Brent sin afectar a `SEC_03`
- [x] Mejora M4: Píldora Brent movida a `💰 Finanzas & ECO` para Finanzas y mantenida en Órdenes para CEO
