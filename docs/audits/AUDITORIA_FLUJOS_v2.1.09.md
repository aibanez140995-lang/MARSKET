# Auditoría Integral de Flujos y Entregables — MARS-KET OS (`v2.1.09`)

- **Fecha:** 2026-12-13
- **Versión auditada:** `v2.1.09`
- **Alcance:** 11 flujos completos × 24 entregables en `DELIVERABLES_DEF` + Claustro Docente + Coordinación + Gala Fase V (`19/05/2027`) + Estudio Impreso A3 (*Órbita.* Impresa)
- **Modo:** 100 % solo lectura (cero modificaciones en código de producción)

---

## 1. Bloque A — Día a día del Alumno, Entregables y Compras (Flujos 1 a 4)

### 1.1 Bugs reales cazados en Bloque A
1. **🔴 `[C1-01]` Bloqueo total de publicaciones B2B (`approveB2BSell`):** `js/ui-empresa-finance.js:1240-1256` referencia `counterPrice` (variable huérfana no definida en esa función), lanzando `ReferenceError` y bloqueando la publicación de cualquier oferta de 2.ª mano.
2. **🟠 `[C1-02]` Insignia `⚡ ELEVADO POR PLAZO` invisible en *Mis Entregables*:** `js/ui-empresa-core.js:2228` condiciona la etiqueta `dlStatus` a `(!isDelivered && !isSubmittedCeo && !isReturned)`, ocultándola cuando el entregable ya está en `DELIVERED_TO_TEACHER`. Además falta en `inspectDeliverableDrawer` (`js/ui-core.js:5755-5760`), `renderCronogramaSection` (`js/ui-core.js:5170-5171`), Archivo Documental (`js/ui-docente-eval.js:716-731`) y Tabla por Asignatura (`js/ui-docente-eval.js:1739-1749`).
3. **🟠 `[C1-03]` Chip `OPS: ⏳ N` del CEO abre pantalla vacía:** `js/ui-empresa-core.js:1681` navega con `ordersDeptFilter='OPERACIONES'`, pero `js/ui-empresa-finance.js:351` solo incluye `co.orders` bajo `ALL` o `TECNICO`.
4. **🟡 `[C1-04]` `HTTP 429` en Paso 2 de login da falso error de red:** `api/index.php:4753, 4964` devuelven `429` tras fallos repetidos, pero `js/auth.js:495-499, 551-555` solo interceptan `400/401/403` y muestran aviso de conexión caída (`js/auth.js:522, 590`).
5. **🟡 `[C1-05]` Filtro anti-plantillas Drive ignora las 18 plantillas del Cronograma Maestro:** `js/ui-core.js:349` lee `state.data?.config?.deliverableTemplates` (clave legada) en vez de `state.data?.config?.deliverableSchedule[k].guideDocUrl`, permitiendo colar plantillas si el alumno quita `/copy`. Además `api/gamification.php:455-465` admite `/folders/`, y `js/ui-empresa-core.js:2395, 2632` carecen de `checkDriveInputLive` en reenvío CEO o filtro de URL repetida en envío departamental.

### 1.2 Fricciones principales de Flujos 1 a 4
- **Flujo 1 (Acceso, Onboarding, Brújula, `AUXILIAR` y `VIP-0000`):**
  - `BORRAR` del teclado táctil borra los 4 dígitos (`js/ui-empresa-core.js:140`) en lugar de 1 dígito (`auth.backspace()`, `js/auth.js:429`); botón `ENTRAR` mudo con `< 4` dígitos (`js/auth.js:460`).
  - `VIP-0000` muestra `"1. Elige tu Puesto"`, `"ACCESS_GRANTED: VIP READER"` (`js/ui-empresa-core.js:131, 165`), `☁️ Guardado` (`index.html:614`, `js/ui-core.js:4765-4794`) y oculta `Salir` tras `⚙️` en móvil (`css/input.css:81-87`).
  - `handleCompassHereAction` (`js/ui-core.js:4186-4199`) solo tiene `directAnchorId` en 1 caso (`js/ui-core.js:3924`); botón principal del Onboarding (`js/ui-core.js:2985`) no pasa `step.marketTab`; faltan `tip` en varias ramas de la Brújula y aparecen nombres crudos (`OPERACIONES IA`, `TECNICO` en `js/ui-core.js:3794, 3813, 3866, 3871`).
  - Socio `AUXILIAR`: faltan píldoras de paridad en `viewEngineering` y `viewOpsHub` (`js/ui-core.js:666-749`), se usan 4 nombres distintos (*Observador*, *Auxiliar de Flota*, *Rol Comodín*, *Auxiliar*) y no se aclara qué 2 cosas son exclusivas del CEO titular (`js/ui-empresa-gov-brand.js:7, 1215, 1257`).
  - Jerga y textos: `"Buzón Alex"` / `"Buzón Dev"` (`js/ui-core.js:3632-3633`), overlay offline con `"CDMON (`/api/state`)... portadora"` (`index.html:724-725`), `font-mono` en guía de roles (`js/ui-core.js:2798`), cascada de hasta 3 modales al entrar (`js/ui-core.js:3046-3049, 6037-6040`).
- **Flujo 2 (24 Entregables y Subsanación):**
  - Referencias antiguas a `"22 entregables"` en `js/config.js:1157, 1159`, `js/ui-core.js:2419, 2444, 2448, 2573`, `js/ui-docente-management.js:2424` y `js/ui-docente-core.js:1078, 1085`.
  - Guía Docente de `FYQ` (`js/ui-core.js:2458-2466`) desalineada con `RUBRIC_CONFIG.FYQ` (`js/config.js:1009-1016`). Archivo Documental invierte `FYQ 2` / `FYQ 3` (`js/ui-docente-eval.js:603-604`), y `renderPressReleasesBadge` (`js/ui-docente-eval.js:1142`) etiqueta las 4 fases `LEN` como `Nota de Prensa (DOC_15)`.
  - En 18 hitos sin plantilla (`defaultGuideDocUrl: ""`), `js/ui-empresa-core.js:2544` sigue pidiendo pulsar `[📋 Hacer Copia en Drive]`. En móvil `renderDossierContent` (`js/ui-empresa-core.js:772`) oculta responsable y plazo (`hidden sm:block`).
  - Etiqueta de estado `↩ Subsanar` en Archivo (`js/ui-docente-eval.js:723`) se confunde con botón; `statusTabsHtml` muerto en `js/ui-empresa-core.js:1966-1976`.
- **Flujo 3 (Compras B2C, Brent y Recepción Física):**
  - Contradicción en brújula de Operaciones (`js/ui-core.js:4000`: *"si es comprado fuera de clase > 0 €"*) frente a validación real (`>= 0.01 €` siempre en `js/ui-empresa-ops.js:540-546`).
  - Rechazo B2C oculto en `Denegadas` sin aviso en Brújula de Técnico ni botón para reabrir en carrito (`js/ui-empresa-finance.js:360-362, 505`).
  - Precio tachado sin sello `🛢️ Brent` (`js/ui-empresa-market.js:192-193`); sobrecarga vertical de categorías en móvil (`128-141`); 4 nombres distintos para Operaciones; `PARCIAL_EJECUTADO` sin paso asignado en tracker (`js/ui-empresa-finance.js:403-414`); `inspectOrderDrawer` lee campos legacy (`js/ui-core.js:5880`).
- **Flujo 4 (Mercado Secundario B2B y Aduana):**
  - `CLAIM_B2B_OFFER` (`api/index.php:7763-7823`) no actualiza `b2bStatus` en taller del vendedor; `js/ui-empresa-market.js:280` oculta ofertas `EN_ADUANA`; Finanzas vendedora no recibe notificación ni motivo al resolverse en Aduana (`api/index.php:7818, 7941, 8140`).
  - Solapamiento `[✂️ Separar]` vs `[VENDER B2B]` (`js/ui-empresa-tech.js:705-709`); Técnico no puede cancelar propuesta en `PENDIENTE_FINANZAS` (`695-696`); Finanzas vendedora aprueba sin ver coste original (`js/ui-empresa-finance.js:1793-1816`).
  - Aduana docente al final de `renderAdminDash` (`js/ui-docente-management.js:546-553`), sin comparativa `B2B vs Catálogo`, sin clases `[A-F]`, sin aviso previo de competidores a reembolsar y sin `[⬇️ PDF]` en histórico (`:536`).

---

## 2. Bloque B — Ingeniería, Marca, *Órbita.*, Gobernanza, IA y Gamificación (Flujos 5 a 10)

### 2.1 Bugs reales cazados en Bloque B
1. **🟠 `[C1-03b]` Bucle circular `DOC_10` en Operaciones:** al abrir una Hoja de Taller devuelta (`CEO_REVISION`) desde *Mis Entregables*, `js/ui-empresa-core.js:2548-2555, 2694` muestra *"Remitir al CEO"* pero fija `nextStatus = 'EN_TALLER_OPERARIO'` y la reenvía a Operaciones.
2. **🟠 `[C1-06]` Licencia AESA docente (`DOC_14`) bloqueada por falta de `markDocOpened`:** `js/ui-docente-core.js:1412` no marca el enlace como abierto, disparando siempre `confirmDocOpenedBeforeAction()` al validar.
3. **🟠 `[C1-07]` Operaciones sin `h1/h2` ni métricas verificadas de vuelo y `FYQ` sin suelo BOM en ficha:** `js/ui-empresa-ops.js:466-482` omite `trigH1Mm`, `trigH2Mm`, `trigDevPct`, `trigValidated` y `heightVerifiedMm`/`costVerifiedEurV`; `js/ui-docente-eval.js:879, 3393` muestran `costEurV` en bruto.
4. **🟠 `[C1-08]` Salto roto y callejón visual en Material Especial `DOC_13`:** `approveSpecialItemByCEO` (`js/ui-empresa-core.js:2877`) notifica a `{ view: 'tech' }` en lugar de `market` (`SPECIAL`), y la tarjeta `🟢 APROBADA` (`js/ui-empresa-tech.js:513-546`) no tiene botón directo al Catálogo (`Externo`). Además `ft-cost` usa `step="0.1"` (`js/ui-empresa-tech.js:393`).
5. **🟠 `[C1-09]` `LEN` tiene clic muerto en `DRAFT` de `MARS-KET 2.0` + `ED. N.º 0`:** `js/ui-orbita.js:2153-2156, 2272, 2749` bloquean abrir/editar sus propios borradores a `LEN` desde la rejilla y pintan `ED. N.º 0` (`:2737`).
6. **🟠 `[C1-10]` Falsa confirmación «✓ Publicado» en Notas de Prensa `DOC_15`:** `js/ui-empresa-core.js:1289, 1318, 3182` rotulan `Publicar en Órbita.` / `✓ Publicado` cuando el estado real es `PENDING_REVIEW`.
7. **🟠 `[C1-11]` Desajuste en `DOC_12` paso 3 (`LYE`/`LEN` vs Coord):** `gradeMktActionScore()` (`js/ui-docente-core.js:1014`) guarda nota con `approve: false` si no es Coord, dejando al alumno `⭐ X/10` + `⏳ Pendiente Coordinación` (`js/ui-empresa-gov-brand.js:1397, 1427`).
8. **🟠 `[C1-12]` `pendingLogo` CDMON y `DEVUELTO_CEO` en Marca (`DOC_11`):** `js/ui-empresa-gov-brand.js:2611-2614` borra localmente `pendingLogo` al conservar escudo CDMON; `js/ui-docente-management.js:346-350` clasifica `DEVUELTO_CEO` como `Sin propuesta`.
9. **🟠 `[C1-13]` `sendHrWarningToDept` miente al avisar a `AUXILIAR`:** `js/ui-docente-management.js:3743-3761` omite `'AUXILIAR'` de `validDepts` y dice al docente que enviará el aviso al `CEO` (aunque servidor lo manda a `AUXILIAR`).
10. **🟠 `[C1-14]` `DOC_3` Sanciones ocultan `gradePenalty` y `Art. 12-B` + `DOC_1` sin aviso no-reembolso:** `js/ui-empresa-gov-brand.js:274-291` omite `gradePenalty`/`subject`/`critName`; `js/config.js:323-373` omite `Art. 12-B`; `js/ui-empresa-gov-brand.js:938` no avisa que retirar `DOC_1` no devuelve los `50 €v`.
11. **🟠 `[C1-15]` `LYE` sin acceso directo a `DOC_4` + badges verdes erróneos + anulación muda:** `js/ui-docente-eval.js:3515-3526, 3648` obligan a entrar por Contratos y pintan en verde fichas `RECHAZADO`/`ARCHIVADO_SUBSANADO`; `api/index.php:11959-11987` no guardan motivo ni notifican al anular.
12. **🟠 `[C1-16]` `DOC_6` Gobernanza y `AUXILIAR` en HR:** `submitMotion` (`js/ui-empresa-gov-brand.js:1143`) solo avisa a `CEO`, votar en 1 toque no pide confirmación (`:457-459`), `resolveMotion` (`:1229-1233`) permite cierre `0-0`; `AUXILIAR` no puede reportar al titular de su departamento (`js/ui-empresa-gov-brand.js:1030`, `api/index.php:12554`).
13. **🟠 `[C1-17]` `medals` sin `cards` abre Carta a ceros + `🏅 0/32` con `medals='off'`:** `api/index.php:4213, 4506` excluyen `medals` de `$needCardMetrics`, y `js/ui-core.js:6089, 6141` + `js/ui-empresa-core.js:4079, 4133` usan `activeMedalsTotal || 32`. Además `← Volver a la Carta` (`js/ui-core.js:6228, 6296`) vuelve al anverso.
14. **🟠 `[C1-18]` Interruptores `off/test/all` en Buzón + `🔒 Cerrar ahora` sin confirmar + copy Contratos:** `renderFeatureFlagsPanel` vive en el Buzón (`js/ui-docente-management.js:2660`); `js/ui-docente-eval.js:2589` cierra ventanas globales sin `confirmAction`; `js/ui-docente-eval.js:2334` pide a todo el claustro marcar contratos cuando solo puede `COORD_*`.

### 2.2 Otras fricciones clave de Flujos 5 a 10
- Flujo 5–6: `modalTallerReturnReason` (`js/ui-empresa-ops.js:893`) pide enlace externo sin ofrecer botón para reutilizar el mismo `DOC_10`; en Fase I–II validar un checkpoint retrocede el tracker al paso 0 (`:279`); controles `< 44px` (`ui-empresa-tech.js:675, 867, 972`, `ui-empresa-ops.js:282`, `ui-empresa-core.js:2176, 2197, 2520`).
- Flujo 7: `DOC_5` con 4 nombres (*Brief / Dossier ROI / Plan*); CEO avala Marca sin ver escudo `pendingLogo` (`js/ui-empresa-core.js:1107-1133`); en *Órbita.* `setNewsSectionTab` no centra la pestaña activa en móvil (`js/ui-orbita.js:2289`), faltan `onerror` en fotos editoriales y botones `< 44px` en editor (`935, 1054, 1554`).
- Flujo 8–9: Buzón HR dice `"anónimo hacia el Claustro"` cuando el profesor ve `reportingRole` (`js/ui-empresa-gov-brand.js:989` vs `js/ui-docente-management.js:3697-3700`); en Bitácora IA (`js/ui-empresa-ops.js:786`) `2. Entrega Trimestral` sale encima de `1. Fichas Diarias`; faltan checkboxes Drive en `DOC_2` y `DOC_6`.
- Flujo 10: casi nadie descubre en táctil que pulsar el logo abre la Carta (`js/ui-core.js:4748-4752`), los huecos `???` no son clicables en móvil y `📡 Señal (>=70%)` (`js/ui-core.js:6249`) es críptico; en Contratos falta etiqueta `🤖 Auto` vs `👁️ Jurado` y cuenta atrás antes de firmar.

---

## 3. Bloque C — Evaluación Docente, Coordinación, Gala Fase V y Estudio Impreso A3

### 3.1 Bugs y riesgos operativos cazados en Bloque C
1. **🔴 `[C1-19]` Estudio A3: `🔒 EDICIÓN DEFINITIVA` cosmético + `⚡ Auto-Maquetar` destructivo:** `js/ui-print-newspaper.js:671-772, 1806, 3497` no bloquean cambios en ediciones `FINALIZED` y `autoLayoutPrintEdition` sobreescribe sin confirmación saltándose Pág. 5.
2. **🟠 `[C1-20]` Llavero Maestro y Fases sin confirmar + fuga PIN en toast + buscador roto:** `js/ui-docente-management.js:889-922, 1409, 2803, 4846` ejecutan `🔄`/`🎲`/`🎲 PINs`/`Abrir/Bloquear Fase` en 1 clic sin `confirmAction` e imprimen el PIN en claro en el toast; `#admin-keychain-search` (`:847, 888`) usa `innerText`, ignorando códigos dentro de `<input value>`; `saveAllDeliverableSchedules` (`:1203`) no valida `openDate <= deadline`.
3. **🟠 `[C1-21]` Visor Split-Screen y Evaluación Docente:**
   - `navigateRubricGrader` (`js/ui-docente-eval.js:4312-4324`) salta a empresas sin entrega y omite subsanaciones reenviadas.
   - `goToCompanyEval(cid)` (`js/ui-docente-core.js:294`) no resetea `teacherEvalSubView = 'CARDS'`.
   - Fast-path (`js/ui-docente-eval.js:4743-4755, 2218`) congela contador, `⬇️ PDF Nota` y botón `↩ Subsanar` tras guardar/devolver.
   - El Visor no se registra en `ui.pushLayer()` ni cierra con `Escape` (`:4073`).
   - Desincronización `LEN` `co.pressReleases` vs `co.deliverables` (`:940, 1739`); `BIO` con pestañas y CSV muerto (`:483-495`); esquina `Empresa` `z-10` en Archivo (`:668`); `#realtime-grade` en borrador (`:1050`); `buildAesaLicenseHtml` rechaza `APROBADA_DOCENTE` (`js/ui-docente-core.js:1454`).
4. **🟠 `[C1-22]` Filtro fantasma en `Catálogo B2C` y Telemetría:** `js/ui-docente-core.js:546` oculta la barra de clases pero `js/ui-docente-management.js:3802` sigue filtrando `pendingCustom`; Telemetría (`:2970-3000`) mezcla `% del máximo` con etiquetas de percentil.
5. **🟠 `[C1-23]` Gala Fase V en directo (`js/ui-docente-contest.js`):**
   - `setContestFinalist` (`:256-298`) sin confirmación puede despublicar la Gala y borrar podio/premios; inputs del Paso 2 sin guardar se pierden al re-renderizar.
   - `_captureStep2And3FromDOM` (`:362-379`) siempre marca `changed = true`, forzando `await` antes de `window.open` (bloquea popups en Acta/Diplomas, `:1021, 1091`).
   - Cohete fallido `0 mm` entra en podio sugerido (`:535-556`) y empates se resuelven en silencio (`:144-161`).
   - Proyector (`:688-839`) sin `document.exitFullscreen()` al cerrar y con `🔒 Borrador privado` / `🎬 Suspense` visibles al público; Diplomas PDF sin `.no-print` y riesgo de salto a 2 hojas (`:1072, 1089`).
6. **🟠 `[C1-24]` Desfase medición A3 y exportación sin pre-vuelo:** `measurePrintPageFit` (`:503`) ignora el faldón punteado que `checkPrintPagesOverflow` (`:2876, 3369`) sí mide; imágenes `banner` (`contain`) miden `0px` antes de cargar (`:3347`); `printA3NewspaperPDF` (`:3538`) imprime páginas en rojo sin avisar.

---

## 4. Registro de Decisiones y Estado de Ejecución

- **Sub-bloque 9.4B (`v2.1.14`) — ✅ COMPLETADO Y DESPLEGADO (2026-12-13) — TANDA 9 100% CERRADA:** Estudio Impreso A3 (`_guardPrintEditionEditable` en `FINALIZED`, `confirmAction` + Pág. 5 en `autoLayoutPrintEdition`, paridad de medición ocultando `[data-print-empty-ad="1"]`, `height` determinista en `banner` `contain` + `onload`, pre-vuelo en `printA3NewspaperPDF`) y Gala Fase V (`setContestFinalist` con `confirmAction` + `_captureStep2And3FromDOM`, diff real en `_captureStep2And3FromDOM`, `suggestContestPodiumFromE` sin `0 mm` + aviso de empates, `closeContestProjector` + `.projector-private-only`, Diplomas PDF 1 hoja A4 apaisada). (`183 PASS`, `0 FAIL`, `audit-integrity.mjs PASS`, Tribunal Goldfish `PASS` unánime.)
- **Sub-bloque 9.4A (`v2.1.13`) — ✅ COMPLETADO Y DESPLEGADO (2026-12-13):** Evaluación Docente y Visor Split-Screen (`navigateRubricGrader` manteniendo empresas sin entregar + subsanaciones reenviadas por decisión del usuario, `goToCompanyEval` a `CARDS`, `pushLayer`/`Escape`, fast-path contador/PDF, `BIO` Acta solo lectura, `FYQ` suelo BOM, `LYE` Bitácora IA + `INVALIDATE_AI_PROMPT` con motivo/notificación, `LEN` fallback `pressReleases` + borradores `marsket` sin `ED. N.º 0`, `AESA` `markDocOpened` + `APROBADA_DOCENTE`, `HR` `AUXILIAR`, Llavero con confirmaciones y sin PINs en toasts, `openDate <= deadline`, `FeatureFlags` en Configuración, `Catálogo B2C` sin filtro oculto, Telemetría `% del máx.`, `24 Entregables` y Consulta Rápida `🔍`). (`180 PASS`, `0 FAIL`, `audit-integrity.mjs PASS`, Tribunal Goldfish `PASS` unánime.)
- **Sub-bloque 9.3 (`v2.1.12`) — ✅ COMPLETADO Y DESPLEGADO (2026-12-13):** Marca (`DOC_11` con `pendingLogo` CDMON preservado, vista previa Drive anti-permisos y estado `DEVUELTO_CEO` en Coordinación), *Órbita.* (`DOC_15` honesto `⏳ En revisión por Redacción` vs `📰 Ver en Órbita.`, buscador `#orbita-who-search` y badge `TU STARTUP`), Bitácora IA ordenada, `DOC_2`/`DOC_6` con `perm-check` y sin «anónimo», Carta (`🃏`, `startFlipped`, `← Volver a la Vitrina`, barra `IGE 55/72/86` + `barras 45/58/72` y `???` neutro) y chips en Contratos (`176 PASS`, `0 FAIL`, `audit-integrity.mjs PASS`, Tribunal Goldfish `PASS` unánime).
- **Sub-bloque 9.2 (`v2.1.11`) — ✅ COMPLETADO Y DESPLEGADO (2026-12-13):** Acceso/PIN (`⌫`, `VIP-0000`, `☰ Menú`), `⚡ ELEVADO POR PLAZO` en 5 vistas, 3-Checks Drive + pelota/cuenta atrás, chip `OPS`, fin bucle `DOC_10`, `[🛒 Reabrir en Carrito]`, Lista de Recados sin `€v`, `DOC_13` catálogo directo, `step="0.01"` vuelos, retirada B2B `PENDIENTE_FINANZAS` por Técnico y Semáforo de Precio Justo (`171 PASS`, `0 FAIL`, Tribunal Goldfish `PASS` unánime).
- **Sub-bloque 9.1 (`v2.1.10`) — ✅ COMPLETADO Y DESPLEGADO (2026-12-13):** `C1-01`, `C1-14`, `C1-11`, `C1-16`, `C1-17`, `C1-04` y `C1-05` implementados, validados (`167 PASS`, `0 FAIL`) y certificados por Tribunal Goldfish (`PASS` unánime).
- **Regla permanente añadida en `GEMINI.md` (#27):** Prohibido mostrar pistas o cálculos automáticos de estequiometría, reactivo limitante o medias trigonométricas (`h1`/`h2`) en el Banco de Pruebas; el alumnado debe investigar y calcular por sí mismo.
- **Cesta 3 — Ideas TRIZ (Aprobación final):**
  - ✅ **Aprobadas:** `3.2a` (3 Checks pre-envío Drive), `3.2b` (Pelota + cuenta atrás en entregables), `3.3a` (Semáforo de precio justo B2B), `3.3b` (`[🛒 Reabrir en Carrito]` en B2C denegado), `3.3c` (`📋 Copiar Lista de Recados (sin €v)`), `3.4a` (Vista previa anti-permisos del escudo `DOC_11` + visible al CEO), `3.4b` (`📰 Ver en Órbita.` salta al artículo publicado), `3.4c` (Buscador en *Quién es quién* + badge `TU STARTUP`), `3.5a` (Descubribilidad/progreso Carta + `← Volver a la Vitrina`), `3.5b` (`⭐ Tu departamento lidera este reto` en Contratos) y `3.6a` (Consulta rápida docente `🔍`).
  - ❌ **Descartadas definitivamente:** `3.1` (Semáforo científico), `3.5c` (Eslabón más débil), `3.6b` (Modo Proyector), `3.6c` (Telemetría 3-en-1), `3.6d` (Corregir lote + teclas `1–4` en Visor) y `3.7` (Proyector Gala desacoplado + Simulador A3).
