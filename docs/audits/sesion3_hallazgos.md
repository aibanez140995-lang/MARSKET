# Auditoría Integral de Bugs (post `v2.1.00`) — Sesión 3: Docentes, Coordinación, Fase V y *Órbita.*

- **Fecha:** 2026-12-13
- **Commit base:** `0ec67b0` (`v2.1.00`)
- **Coordinador, síntesis y contra-prueba:** Carbon (Alto) — `@orchestrator` + `egm-synthesizer` + Revisor Limpio Carbon
- **Zonas cubiertas:** `D1`–`D5` (`D5a` + `D5b`) + `egm-synthesizer` + Revisor Limpio Carbon (**8/8 completadas**)
- **Alcance:** Auditoría de solo lectura sobre `js/ui-docente-core.js`, `js/ui-docente-contest.js`, `js/ui-docente-management.js`, `js/ui-docente-eval.js`, `js/ui-orbita.js`, `js/ui-print-newspaper.js`, `sw.js` y `.htaccess` (cruzados contra `api/index.php`, `api/gamification.php`, `api/contracts.php` y `js/state.js`).

> [!IMPORTANT]
> Ningún archivo de código de producción (`api/`, `js/`, `index.html`, `sw.js`, `.htaccess`) ha sido modificado durante esta sesión. Los hallazgos confirmados y contra-probados quedan volcados en la **Sub-tanda 8C** de [BUGS_Y_MEJORAS_PENDIENTES.md](../BUGS_Y_MEJORAS_PENDIENTES.md), cubiertos en [tanda3-docentes-orbita.test.mjs](../../tests/unit/tanda3-docentes-orbita.test.mjs) y consolidados en [AUDITORIA_BUGS_INFORME_FINAL.md](AUDITORIA_BUGS_INFORME_FINAL.md).

---

## Semáforo por Archivo / Zona

| Archivo | Zonas | Líneas | Semáforo | Resumen de hallazgos confirmados |
|---|---|---:|:---:|---|
| `js/ui-docente-core.js` | `D1` | 1.825 | 🟠 | 0 críticos, 1 alto, 3 medios, 2 bajos |
| `js/ui-docente-contest.js` | `D1` | 1.611 | 🟠 | 0 críticos, 1 alto, 2 medios, 0 bajos (+ 1 duda `[S3-DUDA-01]`) |
| `js/ui-docente-management.js` | `D2`–`D3` | 7.181 | 🔴 | 1 crítico compartido (`[S2-CRIT-01]`), 3 altos, 7 medios, 1 bajo |
| `js/ui-docente-eval.js` | `D4` | 5.224 | 🔴 | 1 crítico propio (`[S3-CRIT-02]`) + 1 compartido (`[S2-CRIT-01]`), 2 altos propios + 1 compartido (`[S2-ALTO-02]`), 5 medios, 1 bajo (+ 2 dudas `[S3-DUDA-02..03]`) |
| `js/ui-orbita.js` | `D5a` | 3.190 | 🔴 | 1 crítico (`[S3-CRIT-01]`), 0 altos propios (+ 1 compartido `[S2-ALTO-02]`), 5 medios, 1 bajo (+ 1 duda `[S3-DUDA-04]`) |
| `js/ui-print-newspaper.js` | `D5b` | 3.538 | 🟠 | 0 críticos, 1 alto, 5 medios, 2 bajos |
| `sw.js` | `D5a` | 101 | 🟡 | 0 críticos, 0 altos, 1 medio (`[S3-MED-16]`), 0 bajos |
| `.htaccess` | `D5a` | 107 | 🟡 | 0 críticos, 0 altos, 0 medios, 1 bajo (`[S3-BAJO-03]`, más CSP `'unsafe-inline'` coadyuvante en `[S2-CRIT-01]`/`[S3-CRIT-01]`) |

---

## 🔴 Hallazgos CRÍTICOS (2)

### [S3-CRIT-01] XSS almacenado en enlace «Fuente Original» de *Órbita.* (`sourceUrl`) por bypass con caracteres Unicode invisibles (`\u200B-\u200D\uFEFF`)
- **Gravedad:** CRÍTICO
- **Tipo:** Seguridad
- **Evidencia:** `js/ui-orbita.js:1074, 1114-1115, 1146-1147, 2002, 2203`, `js/ui-core.js:264-282`, `api/index.php:199-212, 2193-2381, 4965-4992, 5313-5326, 8735-8806`, `.htaccess:97`
- **Reproducción:** Alumno → envía en `UPDATE_MARKETING` `{ driveUrl: "https://drive.google.com/file/d/.../view", url: "java\u200Bscript:fetch(...)" }` (supera `isValidDriveUrlServer` sobre `driveUrl` y fusiona `url` en `8776, 8806`; también inyectable vía `POST /api/state` en `4965, 5313`, borrador `LEN` o teletipo externo) → `openOrbitaDraftFromMktAction` (`ui-orbita.js:1146`) prioriza `act.url || act.driveUrl` copiándolo a `#offnews-source-url` (`type="button"` en `1074` no valida URL) → `stripDangerousUrlsRecursive` (`api/index.php:205`) solo limpia `[\x00-\x20]+` dejando `\u200B` intacto → en `renderFullArticleReaderHtml` (`ui-orbita.js:2203`), `href="${this.escapeAttr(sourceUrl)}"` omite `safeHref` y `escapeAttr` (`ui-core.js:267`) elimina `[\u200B-\u200D\uFEFF]`, recomponiendo `href="javascript:..."`.
- **Impacto en aula:** Permite ejecución de código JS arbitrario (escalada alumno ➔ Coordinación/docentes o impacto en sesiones de menores) al pulsar «Fuente Original ↗» en WebViews móviles BYOD o apertura en la misma pestaña bajo `'unsafe-inline'`.
- **Corrección sugerida (sin código):** Usar `this.safeHref(sourceUrl)` en `ui-orbita.js:2203` (ocultando el enlace si devuelve `'#'`), limpiar caracteres invisibles Unicode en `stripDangerousUrlsRecursive`, validar esquema `https?://` en `sourceUrl` dentro de `/api/orbita/save` y eliminar claves `url` no canónicas en `UPDATE_MARKETING`.

### [S3-CRIT-02] Corrupción de calificaciones curriculares (omisión de sanciones `gradePenalty < 0` y desfase de `rubricBreakdowns`) y borrado masivo de `[🔄 Subsanado]` en `saveGrade`
- **Gravedad:** CRÍTICO
- **Tipo:** Bug
- **Evidencia:** `js/ui-docente-eval.js:1762-1895` (`saveGrade`) frente a `js/ui-docente-eval.js:4159-4321` (`saveRubricGraderScore`) y `api/index.php:10066-10187` (`SAVE_GRADE`)
- **Reproducción:** Docente → califica desde la vista clásica (`saveGrade`) en vez del visor split-screen (`saveRubricGraderScore`): (1) `SAVE_GRADE` en PHP no descuenta sanciones en servidor y `saveGrade` ignora por completo `co.sanctions` con `gradePenalty < 0` y `!s.gradePenaltyApplied`, guardando en Acta General e IGE una nota superior a la sancionada; (2) el bucle `1804-1833` (y `api/index.php:10162-10186` al no enviar `clearPressReleasePhases`) borra `resubmittedAfterTeacherReturn` y `wasTeacherReturned` de **todos** los entregables `DELIVERED_TO_TEACHER` de la asignatura y de las **4** fases de `pressReleases` en `LEN`, incluso para criterios con `#grade-cX` vacío; (3) `1836, 1844` conserva `prevBreakdowns` intacto al editar manualmente `#grade-cX`, dejando `👁️ Ver corrección` / PDF con desgloses obsoletos distintos a la nota oficial.
- **Impacto en aula:** Corrupción directa de calificaciones oficiales LOMLOE, inconsistencia entre la vista clásica y el visor de rúbricas, y desaparición de avisos `[🔄 Subsanado (Revisar)]` en entregas aún sin evaluar.
- **Corrección sugerida (sin código):** Aplicar y sellar `pendingSanctions` (`gradePenalty < 0`) de forma idéntica en `saveGrade` y en servidor (`SAVE_GRADE`), limpiar banderas de subsanación únicamente en los entregables/fases cuyo criterio tenga calificación efectiva (`clearPressReleasePhases` explícito) e invalidar `rubricBreakdowns[critId]` al sobrescribir una nota directa.

---

## 🟠 Hallazgos ALTOS (8)

### [S3-ALTO-01] Incumplimiento de permisos del claustro (`[S1-DUDA-03]`): `SETTLE_CONTRACT` y `VERIFY_FLIGHT` abiertos a cualquier docente, y `Acta General (100%)` bloqueada sin alternativa a los 6 docentes
- **Gravedad:** ALTO
- **Tipo:** Seguridad
- **Evidencia:** `js/ui-docente-eval.js:471-498, 2365-2382, 3351-3355, 3527-3588, 3635-3648`, `api/index.php:9861, 10217`, `api/contracts.php:145-203, 440-460`
- **Reproducción:** Docente de materia (p. ej. `ING`, `MAT`, `ECO`) → (a) en `🤝 Retos y Contratos` ve activos y ejecuta `✅ Cumplido`, `❌ No Cumplido` y `✏️ Rectificar` (`SETTLE_CONTRACT` tampoco exige `$isCoord` en PHP), alterando saldo `€v` e IGE contra `[S1-DUDA-03]`; (b) desde `modalInspectContractEvidences` (`3351-3355`) puede verificar/revocar vuelos (`VERIFY_FLIGHT`), alterando IGE Técnico, medallas y liquidación automática de `F2-C01..C03`; (c) en `📝 Rúbricas y Entregas`, `if (isCoord)` (`471, 498`) oculta por completo la vista `Acta General (100%)` sin alternativa de solo lectura para los 6 docentes.
- **Impacto en aula:** Bloquea la consulta transversal del Acta General (`100 %`) al profesorado y permite modificar `€v`, contratos y vuelos fuera de su competencia.
- **Corrección sugerida (sin código):** Restringir `SETTLE_CONTRACT` en UI y PHP a `COORD_*`, limitar `VERIFY_FLIGHT` en `modalInspectContractEvidences` y PHP a `FYQ`/`MAT`/`COORD_*`, y habilitar la subvista `Acta General (100%)` en solo lectura para los 6 docentes evaluadores.

### [S3-ALTO-02] Falsos éxitos (`✅`) y PINs inoperativos en `resolveAuxRoleRequest` y `promptRegenerateAllStartupsPins`
- **Gravedad:** ALTO
- **Tipo:** Bug
- **Evidencia:** `js/ui-docente-management.js:2790-2816, 2846-2888`, `js/state.js:3299-3435`
- **Reproducción:** (1) Coordinación → aprueba Rol Auxiliar (`resolveAuxRoleRequest(cid, true)`) con fallo HTTP o caída de red → `state.updatePin` captura errores y devuelve `false` sin lanzar excepción (`state.js:3371-3376`); `resolveAuxRoleRequest` notifica antes el PIN al CEO (`2865`), ignora el `false` (`2866`), lanza `pushToCloud(false)` sin `await` y muestra `✅ Rol Auxiliar activado...` (`2870`) sin lock anti-doble clic. (2) En `promptRegenerateAllStartupsPins` (`2803-2813`), aunque fallen las 28 peticiones, `updateCompanyPins` muta los PINs en memoria antes del `fetch` sin rollback y muestra `✅ Asignados nuevos PINs aleatorios a 0/28 startups...` (`"success"`).
- **Impacto en aula:** El CEO o una clase entera reciben PINs que no existen en el servidor, bloqueando el acceso del alumnado en el aula.
- **Corrección sugerida (sin código):** Comprobar el booleano retornado por `state.updatePin`/`updateCompanyPins` antes de confirmar o notificar al CEO, revertir la mutación local si falla la red, añadir `acquireActionLock` y mostrar `"error"`/`"warning"` si `successCount < total`.

### [S3-ALTO-03] `createStartup` crea empresa «esqueleto» con falso `✅` si falla `pushToCloud`, y `deleteStartup` bloquea en `'EN_ADUANA'` ofertas B2B de terceros
- **Gravedad:** ALTO
- **Tipo:** Bug
- **Evidencia:** `js/ui-docente-management.js:4354-4509`, `api/index.php:5965-5974, 12098-12107`
- **Reproducción:** (1) Coordinación → `createStartup` (sin `checkCoordinatorAccess`, sin `acquireActionLock` y aceptando `cap <= 0`): `await state.pushToCloud(false).catch(() => {})` (`4388`) ignora si devolvió `false` y llama a `PATCH /api/admin/credentials`, donde `api/index.php:12098-12107` crea una empresa esqueleto sin `classGroup`, `balance` (`0 €v`) ni `deliverables`, mostrando igualmente `Startup "..." creada` (`"success"`). (2) En `deleteStartup`, si la empresa borrada era compradora (`buyerCoId === cid`) de una oferta en `EN_ADUANA`, ni el cliente (`4434-4454`) ni `POST /api/state` en servidor (`5965-5974`, que borra el `b2bContract` sin liberar `b2bMarket`) devuelven la oferta del vendedor a `'EN_VENTA'`, además de mostrar `"success"` sin `await pushToCloud(false)` (`4506-4507`).
- **Impacto en aula:** Startups recién creadas en Números Rojos/corruptas y stock B2B de otra empresa inmovilizado permanentemente en `'EN_ADUANA'` sin contrato en Aduana para resolverlo.
- **Corrección sugerida (sin código):** En `createStartup`, exigir `cap > 0`, lock y comprobación de `pushToCloud` + `PATCH` con rollback; en `deleteStartup` y `api/index.php:5970-5974`, liberar a `'EN_VENTA'` toda oferta `EN_ADUANA` cuyo `buyerCoId` sea la empresa eliminada y esperar `await pushToCloud(false)`.

### [S3-ALTO-04] 7 falsos éxitos (`✅`/`🚀`/`🏆`/`🎉`) sin `await`, lock ni rollback en `persistContestState` (Fase V) y sobreescritura total en `/api/contest/save`
- **Gravedad:** ALTO
- **Tipo:** Bug
- **Evidencia:** `js/ui-docente-contest.js:56-79, 254, 393, 432, 447, 502, 552, 577`, `api/index.php:3336-3348`
- **Reproducción:** Coordinación en Concurso Final Fase V (`19/05/2027`) → designa finalista, guarda lanzamiento, sugiere podio o publica premios → los 7 métodos llaman a `persistContestState(fc)` (que lanza `saveFinalContest` en `.then(...)` sin `await` ni rollback) y muestran inmediatamente toast verde (`✅`, `🚀`, `🏆`, `🎉`) antes de tocar la red y sin `acquireActionLock`; en servidor, `/api/contest/save` (`3344`) reemplaza `$currentState['finalContest'] = $fc` sin `expectedUpdatedAt` ni fusión por campos, pisando cambios si operan dos coordinadores a la vez.
- **Impacto en aula:** Falsos guardados durante la Gala en directo y pérdida silenciosa de marcas o galardones ante fallos de Wi-Fi o edición simultánea.
- **Corrección sugerida (sin código):** Convertir `persistContestState` y sus 7 llamadores en `async` con `acquireActionLock`, notificar éxito solo tras `res.ok` con rollback si falla, y validar concurrencia/fusión en `/api/contest/save`.

### [S3-ALTO-05] Falso éxito sin `await` en `confirmTeacherReturnPressRelease` y reversión silenciosa de `returnByTeacher` en `DOCENTE_REVIEW_DELIVERABLE` / `syncCompanyLenDeliverablesServer`
- **Gravedad:** ALTO
- **Tipo:** Bug
- **Evidencia:** `js/ui-docente-eval.js:2015-2104`, `api/index.php:566-618, 9161-9197`
- **Reproducción:** Docente → pulsa «Devolver Nota de Prensa» (`confirmTeacherReturnPressRelease`) → muta local, cierra modal y muestra `"Nota de Prensa Fase X devuelta..."` sin `await` ni `acquireActionLock` antes de que responda `DOCENTE_REVIEW_DELIVERABLE` (`2084`). En servidor, `DOCENTE_REVIEW_DELIVERABLE` (`9161-9197`) no actualiza `$co['pressReleases'][$ph]` directamente: si `$co['deliverables'][$dKey]` no tenía `driveUrl` (`9165`) o el reloj del alumno iba adelantado (`$prMs >= $delivMs`), `syncCompanyLenDeliverablesServer` (`598-618`) sobrescribe `$co['deliverables'][$dKey]` de vuelta a `'DELIVERED_TO_TEACHER'` (`returnByTeacher: false`), anulando la devolución en servidor con `200 OK`.
- **Impacto en aula:** El docente cree devuelto el `DOC_15` para subsanar mientras el servidor anula la devolución silenciosamente.
- **Corrección sugerida (sin código):** Esperar `await state.executeAction('DOCENTE_REVIEW_DELIVERABLE', ...)` con lock, permiso `LEN`/`COORD_*` y rollback en cliente, y actualizar `$co['pressReleases'][$ph]` directamente (con fallback de `driveUrl`) dentro de `DOCENTE_REVIEW_DELIVERABLE` en `api/index.php`.

### [S3-ALTO-06] 10 falsos éxitos (`✅`) previos a red y pérdida silenciosa de cambios entre ediciones durante el debounce de 350 ms de `_persistPrintStudio` en Estudio A3
- **Gravedad:** ALTO
- **Tipo:** Bug
- **Evidencia:** `js/ui-print-newspaper.js:26-30, 54-99, 541, 610, 710, 853, 1799, 1889, 2117, 2178, 2237, 2652, 3409`
- **Reproducción:** Coordinación en Estudio Impreso A3 → realiza cualquiera de las 10 acciones (añadir pliego, crear edición, auto-maquetar, guardar sección/anuncio, aplicar noticia) → muestra `✅` inmediato antes de que venza el `setTimeout(..., 350)` de `_persistPrintStudio`. Si en `< 350 ms` cambia a otra edición en el `<select>` (`3409`), crea otra o borra una edición, `mergePersistOpts` (`55, 88`) sobrescribe `out.edition` con la nueva y cancela el timer previo, descartando para siempre los cambios de la Edición A.
- **Impacto en aula:** Falsos guardados `✅` ante cortes de red y pérdida silenciosa de maquetación al cambiar rápido entre ediciones A3.
- **Corrección sugerida (sin código):** Encolar múltiples `upsertPrintEditions` indexadas por `edition.id` en `_persistPrintStudio`, hacer flush inmediato al cambiar de edición y condicionar los `✅` a la respuesta real de `saveOrbitaToCloud('print', ...)` (usando `immediate: true` en modales y botones discretos).

### [S3-ALTO-07] Borrado silencioso por tombstone `deletedCatalogIds` al aprobar I+D (`CUST-${pid}`), 4 falsos éxitos en Catálogo/I+D y carrera `onchange`/`onclick`
- **Gravedad:** ALTO
- **Tipo:** Bug
- **Evidencia:** `js/ui-docente-management.js:3882-3993, 4103-4137, 4175-4195, 4197-4352`, `js/state.js:5518-5533`, `api/index.php:4618-4622, 4720-4731, 5612-5617`
- **Reproducción:** (1) En `teacherValidate` (`4307-4317`), el ítem `CUST-${pid}` se inserta sin `recreatedAt: Date.now()` (y `unrecordDeletedCatalogItem` en `state.js:5518` solo limpia local): si ese `CUST-${pid}` estuvo en `deletedCatalogIds`, el servidor (`api/index.php:4720-4731, 5612-5617`) lo elimina silenciosamente al guardar; además lee `req.company` sin fallback `req.coId`. (2) `addCatalogItem` (`4134`, tampoco espera `waitForMediaUpload`), `saveCatalogItemImage` (`4191`), `confirmDenySpecialItem` (`4277`) y `teacherValidate` (`4350`) no esperan o ignoran el `false` de `pushToCloud(false)`, emitiendo falso éxito / cerrando modal aunque falle el servidor. (3) Al editar un precio y pulsar `Guardar`, `onchange="ui.updateCatalogPrice"` (`3882`) lanza `state.save()` (`POST /api/state`) en paralelo con `saveCatalogPrice` (`PATCH /api/catalog/:id`), mutando por índice posicional `idx` sin lock ni rollback.
- **Impacto en aula:** Desaparición silenciosa de componentes I+D aprobados, falsos guardados en catálogo y carreras de precio en servidor.
- **Corrección sugerida (sin código):** Añadir `recreatedAt: Date.now()` y `req.company || req.coId` en `teacherValidate`, comprobar el retorno de `await state.pushToCloud(false)` con rollback en las 4 funciones (esperando `waitForMediaUpload` en `addCatalogItem`), suprimir el `state.save()` automático de `updateCatalogPrice` y localizar por `id` en `saveCatalogPrice`.

### [S3-ALTO-08] `approveMktActionByCoordinator` aplica mutación local de respaldo tras fallo de `GRADE_MKT_ACTION` y muestra falso éxito verde
- **Gravedad:** ALTO
- **Tipo:** Bug
- **Evidencia:** `js/ui-docente-core.js:981-1001` (frente a `gradeMktActionScore` en `1011-1023`)
- **Reproducción:** Coordinación → `🛃 Bandeja de Trámites` → pulsa `✅ Aprobar` en una acción publicitaria cuando `GRADE_MKT_ACTION` falla (`403`/`409`/`500` o sin red) → la ejecución entra en `987-1001`, muta `act.status = 'APROBADO_DOCENTE'` localmente, lanza `pushToCloud(false)` sin `await` ni verificación y muestra `✅ Acción aprobada para ... (guardado local).` (`"success"`).
- **Impacto en aula:** Coordinación da por aprobada una acción de Marketing que el servidor rechazó o no recibió.
- **Corrección sugerida (sin código):** Eliminar el bloque de mutación local de respaldo y notificar `"error"` sin mutar cuando `!res?.success`, igual que `gradeMktActionScore`.

---

## 🟡 Hallazgos MEDIOS (17)

### [S3-MED-01] `state.normalizeNewsItem` descarta `doc15Phase`, dejando atascado `pendingPressReleases` docente y `publishedPRs` en A3
- **Gravedad:** MEDIO
- **Tipo:** Paridad
- **Evidencia:** `js/state.js:860, 868-909`, `js/ui-orbita.js:1088-1116, 1202, 1232, 1237`, `api/index.php:2410-2425`, `js/ui-docente-core.js:82, 768`, `js/ui-print-newspaper.js:629`
- **Reproducción:** Coordinación redacta y publica en *Órbita.* desde `openOrbitaDraftFromDoc15` (`submitOfficialNews` envía `phase: 'ALL'` y `doc15Phase`) → `normalizeNewsItem` descarta `doc15Phase` en el objeto devuelto (`868-909`) → `/api/orbita/save` (`2411`) recibe `'ALL'` y nunca marca `co.pressReleases[ph].status = 'PUBLISHED'`. *(Nota de contra-prueba: no afecta al IGE ni a medallas porque `api/gamification.php:1598, 1687` cuenta por `news[*].coId`, sí preservado, pero sí atasca `pendingPressReleases` en la bandeja docente y `publishedPRs` en A3).*
- **Impacto en aula:** Contador docente de notas de prensa pendientes inflado permanentemente tras publicar en *Órbita.*.
- **Corrección sugerida (sin código):** Conservar `doc15Phase` (cuando sea `I`–`IV`) en el objeto retornado por `state.normalizeNewsItem()`.

### [S3-MED-02] `realCosts` y `realEur` enviados y mostrados a los 6 docentes no-COORD pese a `[S1-DUDA-03]`
- **Gravedad:** MEDIO
- **Tipo:** Seguridad
- **Evidencia:** `api/index.php:1410, 3960-3973`, `js/ui-empresa-finance.js:527, 534, 536`
- **Reproducción:** Docente de asignatura (`FYQ`, `ECO`, etc., con `state.user.admin === true` y `!isCoord`) → recibe `co.realCosts` y `orders[*].items[*].realEur` completos en `GET /api/state` (`3960-3973`), y al inspeccionar Compras en supervisión (`ui-empresa-finance.js:527`) los ve pintados en pantalla.
- **Impacto en aula:** Exposición de costes reales familiares (`€`) exclusivos de Coordinación al resto del claustro.
- **Corrección sugerida (sin código):** Purgar `realCosts` y `realEur` en `sanitizeStateForClient` / `GET /api/state` cuando `!$isCoord` y comprobar `checkCoordinatorAccess()` en `ui-empresa-finance.js:527, 534`.

### [S3-MED-03] `_captureStep2And3FromDOM` en `exportContestAwardsPDF` / `exportContestDiplomasPDF` imprime premios del Paso 3 sin persistirlos cuando hay 0 vuelos en Paso 2
- **Gravedad:** MEDIO
- **Tipo:** Bug
- **Evidencia:** `js/ui-docente-contest.js:330-345, 785-787, 977-979`
- **Reproducción:** Coordinación selecciona ganadores en Paso 3 sin vuelos guardados en Paso 2 y pulsa directamente `🖨️ Imprimir Acta` o `🏅 6 Diplomas` sin pulsar `💾 Guardar Podio y 6 Premios` → `_captureStep2And3FromDOM(fc)` muta `fc` en memoria (el PDF imprime bien) pero nunca marca `changed = true` al capturar Paso 3, omitiendo `persistContestState(fc)`.
- **Impacto en aula:** Los diplomas impresos pueden perder su selección tras recargar si no se pulsó guardar explícitamente antes.
- **Corrección sugerida (sin código):** Comparar los valores capturados en Paso 2 y Paso 3 frente a `fc` previo para fijar `changed = true` cuando haya cambios en Paso 3.

### [S3-MED-04] Mutación optimista sin rollback en `setFeatureFlag`/`setMedalsMinPhase`, avisos engañosos de sincronización en credenciales y cierre prematuro en `submitEditOfficialNews`
- **Gravedad:** MEDIO
- **Tipo:** Bug
- **Evidencia:** `js/ui-docente-management.js:1995-2050, 2680-2783`, `js/ui-orbita.js:1565-1626`
- **Reproducción:** (1) `setFeatureFlag` y `setMedalsMinPhase` esperan `await saveFeatureFlags(...)` y muestran `⚠️`/`❌` si falla, pero dejan la UI mutada optimísticamente sin rollback; (2) `updateTeacherPin`/`updateCompanyCode`/`regenerate*` (`2680-2783`) muestran `"pendiente de sincronización"` cuando falla `/api/admin/credentials`, pese a no existir cola offline para credenciales; (3) `submitEditOfficialNews` (`1565-1626`) carece de `acquireActionLock` y `await _persistOrbitaDigital`, cierra el modal antes de confirmar, mantiene `publishedAt`/`editionNumber` viejos al pasar de `DRAFT` a `PUBLISHED` y omite `fetchFromCloud(true)` si vincula `coId`.
- **Impacto en aula:** Botones de módulo o fase marcados falsamente tras error HTTP, expectativa falsa de sincronización en PINs y artículos de *Órbita.* publicados desde borrador con fecha antigua.
- **Corrección sugerida (sin código):** Restaurar snapshot previo si falla `saveFeatureFlags`, informar de fallo real sin cola offline en credenciales y añadir lock + `await` + actualización de fecha/edición en `submitEditOfficialNews`.

### [S3-MED-05] `fetchFromCloud` borra notas y feedback no guardados de la vista clásica de evaluación al pulsar `Abrir Drive ↗`
- **Gravedad:** MEDIO
- **Tipo:** Bug
- **Evidencia:** `js/ui-docente-eval.js:999, 1023, 1506-1540, 2453-2457`, `js/state.js:5445-5455`
- **Reproducción:** Docente teclea notas en `#grade-cX` y observaciones en `#eval-feedback` (vista clásica, fuera del visor `✏️ Rúbrica`) y pulsa `Abrir Drive ↗` para consultar el trabajo del alumno → el foco abandona el `<input>` (`isEditingInput` pasa a `false`) y si llega un sondeo de `fetchFromCloud` con cambio de versión, `ui.render()` reconstruye el panel desde `grades` guardados borrando el borrador sin guardar (igual en `renderContractWindowsPanel`).
- **Impacto en aula:** Pérdida recurrente de notas y comentarios escritos antes de pulsar guardar cuando el aula está activa.
- **Corrección sugerida (sin código):** Guardar un borrador temporal en memoria por `(coId, subject)` o bloquear el re-render de `eval` mientras `#eval-company-panel` tenga cambios sin guardar.

### [S3-MED-06] `prefillContestCost` en Fase V precarga el vuelo más antiguo e ignora `costVerifiedEurV` y `calculateBomCost`
- **Gravedad:** MEDIO
- **Tipo:** Bug
- **Evidencia:** `js/ui-docente-contest.js:347-370` (frente a `js/ui-empresa-tech.js:1645` `unshift`)
- **Reproducción:** Coordinación pulsa `↩ Traer BOM/Vuelo` en Fase V sobre una startup con varios vuelos → `flights[flights.length - 1]` selecciona el vuelo más antiguo (ya que `flightTests` usa `unshift`), lee `costEurV ?? cost` ignorando `costVerifiedEurV` y solo mira `calculateBomCost(co)` si no existen vuelos.
- **Impacto en aula:** Precarga un coste antiguo en el marcador de Fase V (corregible manualmente en el input).
- **Corrección sugerida (sin código):** Seleccionar el vuelo verificado más reciente (`flights.find(f => f?.verified) || flights[0]`) priorizando `costVerifiedEurV` con suelo `Math.max(..., state.calculateBomCost(co))`.

### [S3-MED-07] `getCompanyGrossOperatingCosts` en Finanzas de Coordinación suma asientos borrados (`deletedLedgerTxIds`) y duplicados
- **Gravedad:** MEDIO
- **Tipo:** Paridad
- **Evidencia:** `js/state.js:977-995`, `js/ui-docente-management.js:624`
- **Reproducción:** Coordinación abre `Finanzas` (`renderAdminFinance`) en una empresa con movimientos en `deletedLedgerTxIds` o IDs duplicados → `getCompanyGrossOperatingCosts` recorre `co.ledger` sin `getCleanLedger(co)`.
- **Impacto en aula:** Columna `Gasto (€v)` desalineada respecto al saldo y al Libro Mayor oficial.
- **Corrección sugerida (sin código):** Iterar sobre `this.getCleanLedger(co)` en `state.getCompanyGrossOperatingCosts` y proteger el fallback de la línea `624`.

### [S3-MED-08] Contadores y estados pendientes desalineados en Coordinación, FyQ y Evaluación Docente
- **Gravedad:** MEDIO
- **Tipo:** Bug
- **Evidencia:** `js/ui-docente-core.js:43-48, 75-77, 149-162, 383-384, 421, 565-586`, `js/ui-docente-eval.js:121, 152, 406, 418, 631, 1071, 1175, 1378, 1903, 2699, 3239, 3272-3273, 3408, 4492`
- **Reproducción:** (1) `totalPending`/`customsPendingCount` omiten `pendingAux`, `pendingCustom` y `fyqPend`, mostrando `✅ Trámites al día` con pendientes reales; la pestaña de `FYQ` dice `I+D` (`421`) sin bloque I+D; (2) un vuelo solo trigonométrico sin vídeo suma en `pendingFlights` pero `3272-3273` oculta ambos botones de validación dejándolo sin salida; (3) `ui-docente-eval.js` omite `'RETURNED_BY_TEACHER'` en `121, 418, 631, 1071, 2699, 4492`, usa `Date.parse(numericTs)` en `152, 406`, marca borradores de taller como `Entregado` en `3408` y salta sin ordenar en `saveGrade(..., true)` (`1903`).
- **Impacto en aula:** Contadores docentes engañosos, vuelos trigonométricos atascados y saltos erráticos al corregir en cadena.
- **Corrección sugerida (sin código):** Unificar contadores con las bandejas reales, permitir validar/aclarar trigonometría sin vídeo, incluir `'RETURNED_BY_TEACHER'`, usar `_parseSafeTs` y ordenar igual en `saveGrade(..., true)`.

### [S3-MED-09] Paridad rota en *Quién es quién* de *Órbita.* sobre vuelos verificados sin `videoUrl` frente a `vipStartups` e IGE
- **Gravedad:** MEDIO
- **Tipo:** Paridad
- **Evidencia:** `js/ui-orbita.js:2498`, `api/index.php:3676`, `api/gamification.php:1554`, `js/ui-docente-eval.js:3285`
- **Reproducción:** Una startup tiene un vuelo `verified: true` sin `videoUrl` → *Quién es quién* (`ui-orbita.js:2498`) lo contabiliza para alumnos/docentes, mientras `vipStartups` (`api/index.php:3676`) y el motor IGE (`api/gamification.php:1554`) exigen `videoUrl` Drive válido (`Regla #24`).
- **Impacto en aula:** Cifras de vuelos y `bestE` distintas entre usuarios internos y `VIP-0000`.
- **Corrección sugerida (sin código):** Exigir `videoUrl` Drive válido también en `ui-orbita.js:2498` para igualar el criterio público de *Quién es quién* con `vipStartups` e IGE.

### [S3-MED-10] `publishSingleOrbitaDraft` publica con `editionNumber: curEd + 1` y carreras de bloqueo/imagen en *Órbita.*
- **Gravedad:** MEDIO
- **Tipo:** Bug
- **Evidencia:** `js/ui-orbita.js:720-752, 1153-1195, 1646-1679`
- **Reproducción:** `publishSingleOrbitaDraft` (`1646-1679`) carece de `acquireActionLock` y publica con `editionNumber: curEd + 1` mientras `currentEditionNumber` sigue en `curEd`; `submitOfficialNews` (`1153-1195`) mantiene un lock de `3000 ms` menor que `waitForMediaUpload` (~9,75 s) sin deshabilitar `#offnews-submit-btn` si ya trae campos en inglés; `fetchRemoteImageToMediaInput` (`720-752`) puede sobrescribir la foto tras cambiar de noticia.
- **Impacto en aula:** Filtro de edición futura en Hemeroteca y riesgo de duplicados o fotos cruzadas con red lenta.
- **Corrección sugerida (sin código):** Fijar `curEd` en `publishSingleOrbitaDraft` con lock, deshabilitar `#offnews-submit-btn` durante toda la promesa en `submitOfficialNews` y usar token de petición en `fetchRemoteImageToMediaInput`.

### [S3-MED-11] Imagen residual `#print-ad-img-url` al cambiar/vaciar anunciante, `continuesToSlotId` en `measurePrintPageFit` y `<strong>` literal en Estudio A3
- **Gravedad:** MEDIO
- **Tipo:** Bug
- **Evidencia:** `js/ui-print-newspaper.js:427-431, 553-556, 1606-1636, 1905-1907`
- **Reproducción:** En el Estudio Impreso A3: (1) al cambiar a `"Sin Anunciante"` o a otra startup en `modalConfigurePrintAd`, `onSelectPrintAdCompany` no limpia `#print-ad-img-url`, conservando la creatividad anterior; (2) `measurePrintPageFit` (`427-431`) no limpia `clonedSlot.continuesToSlotId` cuando `simulateContinuation === false`; (3) `removePrintEditionSheet` (`553-556`) pasa `<strong>` a `confirmModal` (que escapa HTML), pintando etiquetas literales.
- **Impacto en aula:** Anuncios con logo de otra empresa, aviso de desbordamiento ligeramente inexacto y texto HTML crudo al quitar pliego.
- **Corrección sugerida (sin código):** Limpiar `#print-ad-img-url` y actualizar vista previa al cambiar de anunciante, limpiar `continuesToSlotId` en el clon sin continuación y usar texto plano en `confirmModal`.

### [S3-MED-12] Desfase UTC vs `Europe/Madrid` en `modalManagePhases`/`batchSetPhaseState`, falta de `openDate <= deadline` y fechas sin huso horario
- **Gravedad:** MEDIO
- **Tipo:** Paridad
- **Evidencia:** `js/ui-docente-management.js:1007-1355, 1377, 1492-1503`, `js/ui-docente-core.js:887, 1187`, `js/ui-docente-contest.js:791`, `js/ui-orbita.js:589, 851, 1229, 1293, 1654`, `js/ui-print-newspaper.js:262, 571, 598, 2132`, `api/index.php:4460`
- **Reproducción:** `modalManagePhases` (`1377`) compara `openD` (Madrid) con `new Date().toISOString().slice(0, 16)` (UTC), marcando `BLOQUEADO` durante 1–2 h tras la apertura real; `batchSetPhaseState` (`1492-1503`) genera fechas en UTC; `saveDeliverableSchedule`/`saveAllDeliverableSchedules` aceptan `openDate > deadline`; y las fechas de exportación/publicación omiten `timeZone: 'Europe/Madrid'`.
- **Impacto en aula:** Badges `BLOQUEADO` desfasados a primera hora, cronogramas invertidos y fechas desplazadas en medianoche.
- **Corrección sugerida (sin código):** Usar un formateador único en `Europe/Madrid` para comparaciones `YYYY-MM-DDTHH:mm` y fechas visibles, y validar `openDate <= deadline` al guardar cronogramas.

### [S3-MED-13] Exportaciones CSV docentes sin `escapeCSVCell`, sin BOM `\uFEFF` en Llavero y filtro `classGroup` sin fallback `'A'`
- **Gravedad:** MEDIO
- **Tipo:** Seguridad
- **Evidencia:** `js/ui-docente-management.js:2818-2844, 6383-6415`, `js/ui-docente-eval.js:1712-1728`
- **Reproducción:** `exportCredentialsCSV` (`2818`), `exportOfficialCatalogCSV` (`6383`) y `exportSubjectGradesCSV` (`1712`) no aplican `this.escapeCSVCell` frente a prefijos `=`, `+`, `-`, `@`, `\t`; además `exportCredentialsCSV` omite `\uFEFF` (tildes rotas en Excel) y `exportSubjectGradesCSV:1727` usa `co.classGroup === classFilter` sin `|| 'A'`.
- **Impacto en aula:** Fórmulas rotas/evaluadas en Excel al abrir notas/llaveros/catálogo, caracteres corruptos y omisión de startups en Clase A.
- **Corrección sugerida (sin código):** Usar `this.escapeCSVCell` y `\uFEFF` en las 3 exportaciones CSV y normalizar `(co.classGroup || 'A') === classFilter`.

### [S3-MED-14] Ausencia de `acquireActionLock`/`await` e idempotencia en dividendos, marca `COORDINATOR_DECIDE_BRAND`, medallas, cronogramas, rúbricas y Estudio A3
- **Gravedad:** MEDIO
- **Tipo:** Bug
- **Evidencia:** `js/ui-docente-management.js:1007-1484, 2060, 2350, 4622, 4667-4724`, `api/index.php:9199`, `js/ui-docente-eval.js:2501-5127`, `js/ui-print-newspaper.js:581, 1340, 1785`
- **Reproducción:** Doble clic o `Ctrl+Enter` repetido dispara envíos concurrentes en `executePhase2Dividends` (toast `409` tras éxito), `resolveBrandApproval`/`finalizeDenyBrand` (`COORDINATOR_DECIDE_BRAND` en `api/index.php:9199` tampoco exige `status === 'PENDIENTE'` y duplica avisos), `savePrintSlot` (duplica hueco de continuación durante `waitForMediaUpload`), `confirmCreateNewPrintEdition`, `applyPickedNewsToPrintSlot`, `recalculateMedalsNow` (lock fijo `1500 ms`), `resolveSecurityIncident` (sin `await`), cronogramas/fases y `saveRubricGraderScore`/`saveRubricFromEditor`/`confirmAssignContractCoord`/`confirmReopenContractWindow`/`saveGlobalWeights`/`saveSubjectRubric`.
- **Impacto en aula:** Avisos duplicados a alumnos, errores `409` tras acciones válidas o huecos duplicados en A3 en pantallas táctiles.
- **Corrección sugerida (sin código):** Proteger todas estas acciones con `acquireActionLock`/deshabilitado `try/finally` y exigir `status === 'PENDIENTE'` en `COORDINATOR_DECIDE_BRAND`.

### [S3-MED-15] Defensa en profundidad en `<a href>` sin `sanitizeDriveUrl`/`safeHref` en paneles docentes/A3 y claves `imageUrl2`/`nanoBananaImage` fuera de `stripDangerousUrlsRecursive`
- **Gravedad:** MEDIO
- **Tipo:** Seguridad
- **Evidencia:** `js/ui-docente-core.js:687, 886, 1526`, `js/ui-docente-management.js:2600, 3621, 3736, 4209, 4861`, `js/ui-print-newspaper.js:1526`, `api/index.php:204`
- **Reproducción:** Se interpolan enlaces con `encodeURI(...)` o `escapeHTML(...)` sin `sanitizeDriveUrl`/`safeHref` (`ui-docente-core.js:687, 886, 1526` producen `href="undefined"` si falta la URL), y `stripDangerousUrlsRecursive` (`api/index.php:204`) omite `imageUrl2` y `nanoBananaImage`.
- **Impacto en aula:** Enlaces rotos `/undefined` en recepción docente y menor defensa en profundidad ante URLs malformadas.
- **Corrección sugerida (sin código):** Aplicar `this.sanitizeDriveUrl` o `this.safeHref` ocultando enlaces vacíos y ampliar `stripDangerousUrlsRecursive` a `imageUrl2` y `nanoBananaImage`.

### [S3-MED-16] `sw.js` devuelve `index.html` offline en peticiones `GET` no-`navigate` y omite `orbitron.woff2` en `STATIC_ASSETS`
- **Gravedad:** MEDIO
- **Tipo:** Bug
- **Evidencia:** `sw.js:3-31, 88-100`, `js/ui-orbita.js:2545`
- **Reproducción:** Ante un fallo de red en una petición `GET` fuera de `/api/` que no es navegación (`<img>` o recurso externo), `sw.js:97-99` responde `index.html` (`200 text/html`); además `orbitron.woff2` falta en `STATIC_ASSETS`, y en `ui-orbita.js:2545` los logos reales sin respaldo de monograma desaparecen si falla la imagen.
- **Impacto en aula:** Fallback incorrecto en cortes de red y falta de monograma/fuente en offline.
- **Corrección sugerida (sin código):** Restringir el fallback `index.html` en `sw.js` a `event.request.mode === 'navigate'`, precachear `orbitron` e incluir monograma de respaldo en `ui-orbita.js:2545`.

### [S3-MED-17] Guardas ante perfil `BIO`, coma decimal y descuento visual de sanciones en rúbrica, aviso `!resp.ok` en telemetría y null-checks en paneles docentes/A3
- **Gravedad:** MEDIO
- **Tipo:** Bug
- **Evidencia:** `js/ui-docente-eval.js:1002, 1774, 4060, 4090, 4103`, `js/ui-docente-management.js:90-121, 654, 2562-2605, 3279, 3354, 3494`, `js/ui-print-newspaper.js:280, 1496, 3043`
- **Reproducción:** (1) El perfil `BIO` no tiene entrada en `RUBRIC_CONFIG` (`1002, 1774` lanzarían `TypeError` si accede a evaluación); (2) el visor de rúbrica (`4060, 4090, 4103`) no convierte coma decimal ni previsualiza `pendingPenaltyPts` antes de guardar; (3) `loadAdminVipTelemetry(true)`/`loadAdminNewsTelemetry(true)` (`3279, 3354`) silencian `!resp.ok`, `renderAdminTelemetry:3494` exige `startsWith('COORD_')` en vez de `checkCoordinatorAccess()`, y `90-121, 654, 2562, 280, 1496, 3043` carecen de guardas ante nulos o `vip_reader`.
- **Impacto en aula:** Posible crash con perfil `BIO`, sorpresa al bajar la nota tras guardar con sanción y silencios en errores de telemetría.
- **Corrección sugerida (sin código):** Añadir guarda informativa para `BIO`, normalizar coma y mostrar `pendingPenaltyPts` en vivo en el visor, notificar `!resp.ok` en telemetría y blindar nulos/`checkCoordinatorAccess()`.

---

## ⚪ Hallazgos BAJOS (4)

### [S3-BAJO-01] Esquemas abiertos / `data:image/svg+xml` en `getNewsImageSrc` y `resolvePrintImageUrl`
- **Gravedad:** BAJO
- **Tipo:** Seguridad
- **Evidencia:** `js/ui-orbita.js:195-208`, `js/ui-print-newspaper.js:12-21`
- **Reproducción:** `getNewsImageSrc` y `resolvePrintImageUrl` devuelven `raw` tal cual si no empieza por `http(s)` y dejan pasar `data:image/svg+xml` en `<img src>` (los navegadores modernos bloquean JS dentro de `<img>`, por lo que no es XSS explotable).
- **Impacto en aula:** Nulo en navegadores actuales; endurecimiento defensivo.
- **Corrección sugerida (sin código):** Aceptar solo `https?://`, `/api/media/` y `data:image/(png|jpeg|jpg|webp|gif)`.

### [S3-BAJO-02] Desajustes menores en botones PDF docentes (`APROBADA_DOCENTE` en AESA, histórico B2B y `BIO` en acreditaciones)
- **Gravedad:** BAJO
- **Tipo:** Paridad
- **Evidencia:** `js/ui-docente-core.js:1481, 1567, 1743`, `js/ui-docente-management.js:536, 6318`
- **Reproducción:** `exportAesaLicensePDF` (`1743`) rechaza licencias heredadas `'APROBADA_DOCENTE'` aunque el botón aparezca en `1481`; el histórico B2B (`536`) omite `[⬇️ PDF]` (`Regla #20`); `exportTeacherBadgesPDF` (`6318`) no excluye `BIO`.
- **Impacto en aula:** Fricción menor en registros antiguos o impresión de acreditaciones.
- **Corrección sugerida (sin código):** Aceptar `'APROBADA_DOCENTE'` en `exportAesaLicensePDF`, añadir `renderTeacherPdfBtnHtml` en `536` y filtrar `BIO` en `6318`.

### [S3-BAJO-03] Endurecimiento preventivo en `.htaccess` ante subdirectorios ocultos (`/.git/...`) e invocación HTTP directa de `api/*.php` auxiliares
- **Gravedad:** BAJO
- **Tipo:** Seguridad
- **Evidencia:** `.htaccess:27-48` (`api/db.php:1-30`, `api/gamification.php:1-30`, `api/contracts.php:1-30`)
- **Reproducción:** `<FilesMatch>` solo inspecciona el nombre del archivo final y no directorios padre ocultos, y `RewriteCond %{REQUEST_FILENAME} !-f` permite pedir directamente `/api/db.php`, `/api/gamification.php` o `/api/contracts.php` (devuelven `200` vacío sin fuga).
- **Impacto en aula:** Nulo en producción (`tools/deploy-cdmon.mjs` usa lista blanca).
- **Corrección sugerida (sin código):** Bloquear con `403` rutas con segmentos `/.` (salvo `.well-known`) y acceso directo a `^api/(?!index\.php$).+\.php$`.

### [S3-BAJO-04] Código muerto, segundo reset global duplicado y `optional chaining`/escape menor
- **Gravedad:** BAJO
- **Tipo:** Residuo
- **Evidencia:** `js/ui-docente-core.js:1099-1125, 1191-1315, 1362-1447`, `js/ui-docente-eval.js:1269`, `js/ui-print-newspaper.js:3119, 3207`
- **Reproducción:** Siguen sin uso `saveDeadlines`, `modalConfirmSimulationReset`/`confirmSimulationReset`/`globalTransactionalReset`, ramas `PR:`/`isPress` y `secondPhotoHtml`, además de `selectEvalCo('${firstPendingCid}')` sin escapar y `state.user.role.startsWith` sin `?.`.
- **Impacto en aula:** Nulo en ejecución; ruido de mantenimiento.
- **Corrección sugerida (sin código):** Retirar el código muerto en la limpieza modular y blindar `state.user?.role`.

---

## ❓ Dudas de Negocio para el Usuario (4)

1. **`[S3-DUDA-01]` [Resuelta ✅] Suelo de coste BOM en el Concurso Final de Fase V (`js/ui-docente-contest.js:285-328, 347-370`):**
   - **Decisión del usuario:** Mantener el **coste 100 % libre** para Coordinación en el Marcador en Directo de la Gala de Fase V (sin aplicar suelo automático BOM; el botón `↩ Traer BOM/Vuelo` de `[S3-MED-06]` sigue siendo solo precarga opcional editable).
2. **`[S3-DUDA-02]` [Resuelta ✅] Alcance docente para anular fichas de Bitácora IA (`INVALIDATE_AI_PROMPT`, `api/index.php:10476`, `js/ui-docente-eval.js:3389`, `js/ui-empresa-ops.js:1094`):**
   - **Decisión del usuario:** Restringir la anulación de fichas de Bitácora IA exclusivamente a **`LYE` y Coordinación (`COORD_*`)** tanto en UI como en servidor (`api/index.php:10476`).
3. **`[S3-DUDA-03]` [Resuelta ✅] Subcriterios sin marcar al guardar en el Visor de Rúbrica Estructurada (`computeStructuredRubricGrade`, `js/ui-docente-eval.js:3830-3868, 4170-4189`):**
   - **Decisión del usuario:** Permitir dejar el criterio o sus subcriterios **sin evaluar**, hacer que al borrar un `0` (o cualquier nota) vuelva al estado **«sin evaluar»**, y al pulsar guardar quedando subcriterios sin evaluar mostrar un **mensaje de confirmación** preguntando si se desea dejar sin corregir (p. ej. tras probar el sistema sin evaluar todavía).
4. **`[S3-DUDA-04]` [Resuelta ✅] Visibilidad y edición de borradores propios (`DRAFT`) de Lengua (`LEN`) en *Órbita.* (`js/ui-orbita.js:884, 927, 2860-2863`, relacionado con `[S1-ALTO-13]`):**
   - **Decisión del usuario:** **Lengua (`LEN`) SÍ puede ver y editar sus propios borradores (`DRAFT`) en *Órbita.*** mientras sigan en `DRAFT` hasta su publicación por Coordinación.

---

## ✅ Mecanismos Verificados en Verde en Sesión 3

- **Fase V (`A–F` sin `TEST` y privacidad de borrador):** `CONTEST_CLASSES` excluye `TEST`, `renderContestNewsShowcase` oculta alturas, costes, `E`, vídeos y galardones hasta `published === true`, `normalizeFinalContest` impide duplicados en podio y exige `podium.first` antes de publicar, y las exportaciones de proyector/acta/diplomas escapan HTML correctamente.
- **Coordinación, IGE, Costes Reales (€) y Telemetría (`ui-docente-management.js`):** `getCompanyPhysicalSpendEur` excluye `MERCADO B2B` (`0.00 €`) y `TEST` en `ALL`; `openIgeBreakdownModal` mantiene paridad exacta con `api/gamification.php` (`7+3,5+2,5+2 = 15 pts` en Marca, `contractsDenom = 4`); la Matriz de Conexiones excluye `TEST` de los percentiles; `refreshBrentAdmin` usa lock y espera confirmación del servidor; y los paneles de Administración bloquean a docentes no-COORD.
- **Buzón HR (`DOC_2`) y Catálogo Oficial PDF (`Regla #12` y `#15`):** `renderAdminHR` oculta el emisor tras `<details>` anti-proyector, incluye `[⬇️ PDF]` y persiste atómicamente; `isCustomOrIdCatalogItem` excluye `CUST-`, `Externo`, `I+D`, `[ESP]` y `exclusiveFor` en la impresión A4 del catálogo.
- **Ponderaciones LOMLOE (`100 %`), `[⬇️ PDF]` y `exportActaCSV` (`ui-docente-eval.js`):** Las 6 materias (`FYQ 25%`, `LYE 40%`, `LEN 15%`, `ECO 10%`, `MAT 5%`, `ING 5%`) y sus criterios internos (`LEN`: `4×2,5% + 40% + 50%`) suman `100 %`; `renderTeacherPdfBtnHtml` acompaña los enlaces Drive; `exportActaCSV` usa `escapeCSVCell` y los boletines PDF escapan todo el contenido dinámico.
- ***Órbita.* Digital, `sw.js`, `.htaccess` y Estudio A3 (`ui-orbita.js`, `ui-print-newspaper.js`):** `formatOrbitaParagraphs` escapa HTML antes de aplicar Markdown sin usar `contenteditable`; `ORBITA_SECTIONS` sitúa `marsket` entre `industria` y `quien`, incluye *Un poco de Historia* y *Juguetes en el espacio*, y el directorio español incluye Open Cosmos, Arkadia Space, Anteral y EOSOL; `VIP-0000` oculta Novedades/Guía/Sugerencias y Reverso de Carta; el timer de lectura de 15 s se limpia al navegar o cambiar de sección; `sw.js` excluye `/api/*`; `.htaccess` bloquea `/data/` y `.sqlite`; y el Estudio A3 impone múltiplos de 4 (`8–24`) con dorsos pares girados `180°`.

---

## Tabla Resumen de Contra-Prueba Limpia (Revisor Carbon)

| ID Candidato | Gravedad Propuesta | Veredicto de Contra-Prueba (Carbon Alto) | Gravedad Final | Resumen Técnico Verificado (`archivo:línea`) |
|---|---|---|---|---|
| `CAND-S3-01` | 🔴 CRÍTICO | **DIVIDIDO** (`CRÍTICO` + `BAJO`) | 🔴 **CRÍTICO** *(a)* / ⚪ **BAJO** *(b)* | *(a)* **`[S3-CRIT-01]`:** Bypass XSS `java\u200Bscript:` entre `stripDangerousUrlsRecursive` (`api/index.php:199-212`) y `escapeAttr` (`js/ui-core.js:267`) en `href` sin `safeHref` (`js/ui-orbita.js:2203`), inyectable vía `POST /api/state` (`4965, 5313`), `UPDATE_MARKETING.url` (`8735` vs `ui-orbita.js:1146`), `LEN` o teletipo (`2002`). *(b)* **`[S3-BAJO-01]`:** `<img src="data:image/svg+xml">` (`ui-orbita.js:198`) no ejecuta JS en navegadores. |
| `CAND-S3-02` | 🔴 CRÍTICO | **CONFIRMADO CRÍTICO** | 🔴 **CRÍTICO** (`[S3-CRIT-02]`) | `SAVE_GRADE` (`api/index.php:10066-10187`) no descuenta sanciones `gradePenalty < 0` en servidor y `saveGrade` (`js/ui-docente-eval.js:1762-1895`) las ignora frente a `saveRubricGraderScore`, desincroniza `rubricBreakdowns` y borra `[🔄 Subsanado]` de todos los entregables/fases `LEN` no calificados. |
| `CAND-S3-03` | 🟠 ALTO | **DIVIDIDO** (`ALTO` + `MEDIO`) | 🟠 **ALTO** *(a,b,d)* / 🟡 **MEDIO** *(c)* | *(a,b,d)* **`[S3-ALTO-01]`:** Frente a `[S1-DUDA-03]`, `SETTLE_CONTRACT` (`ui-docente-eval.js:2365`, `api/index.php:9861`) y `VERIFY_FLIGHT` en evidencias (`3351`, `api/index.php:10217`) están abiertos a cualquier docente (alterando `€v`/IGE), mientras `Acta General` (`471, 498`) está bloqueada sin alternativa a los 6 docentes. *(c)* **`[S3-MED-02]`:** `realCosts`/`realEur` visibles al claustro no-COORD (`api/index.php:1410, 3960`, `ui-empresa-finance.js:527`) e `INVALIDATE_AI_PROMPT` en duda `[S3-DUDA-02]`. |
| `CAND-S3-04` | 🟠 ALTO | **RECLASIFICADO A MEDIO** | 🟡 **MEDIO** (`[S3-MED-01]`) | `state.normalizeNewsItem` (`js/state.js:868-909`) descarta `doc15Phase`, impidiendo marcar `pressReleases[ph].status = 'PUBLISHED'` en `api/index.php:2410-2425`. **Refutado impacto en IGE/medallas:** `api/gamification.php:1598, 1687` contabiliza por `news[*].coId` (sí preservado). Solo deja pendiente el contador docente `s.pendingPressReleases` (`ui-docente-core.js:82, 768`) y `publishedPRs` en A3 (`ui-print-newspaper.js:629`). |
| `CAND-S3-05` | 🟠 ALTO | **CONFIRMADO ALTO** | 🟠 **ALTO** (`[S3-ALTO-02]`) | `state.updatePin` (`js/state.js:3334-3376`) devuelve `false` sin lanzar excepción; `resolveAuxRoleRequest` (`ui-docente-management.js:2865-2870`) envía PIN inactivo al CEO y canta `✅`. `promptRegenerateAllStartupsPins` (`2804-2812`) muta PINs locales sin rollback y muestra `✅` con `0/N`. |
| `CAND-S3-06` | 🟠 ALTO | **CONFIRMADO ALTO** | 🟠 **ALTO** (`[S3-ALTO-03]`) | `createStartup` (`ui-docente-management.js:4388-4415`) ignora fallo de `pushToCloud` y crea empresa esqueleto (`0 €v`, sin clase) vía `/api/admin/credentials` (`api/index.php:12098-12107`) con falso `✅`. `deleteStartup` (`4434-4454, 4506`) + `api/index.php:5965-5974` borra el `b2bContract` del comprador eliminado dejando la oferta del vendedor tercero bloqueada en `EN_ADUANA` sin alternativa. |
| `CAND-S3-07` | 🟠 ALTO | **DIVIDIDO** (`ALTO` + `MEDIO`) | 🟠 **ALTO** *(a)* / 🟡 **MEDIO** *(b)* | *(a)* **`[S3-ALTO-04]`:** `persistContestState` (`ui-docente-contest.js:56-79`) sin `await`/rollback genera 7 falsos `✅`/`🚀`/`🏆`/`🎉` previos a red, y `/api/contest/save` (`api/index.php:3344`) sobrescribe `finalContest` completo sin control de concurrencia. *(b)* **`[S3-MED-03]`:** `_captureStep2And3FromDOM` (`330-345`) en PDFs (`785, 977`) sí imprime el DOM actual y tiene botón explícito de guardado al lado. |
| `CAND-S3-08` | 🟠 ALTO | **CONFIRMADO ALTO** | 🟠 **ALTO** (`[S3-ALTO-05]`) | `confirmTeacherReturnPressRelease` (`ui-docente-eval.js:2081-2103`) cierra modal y notifica éxito sin `await`. En servidor, `DOCENTE_REVIEW_DELIVERABLE` (`api/index.php:9161-9197`) no actualiza `pressReleases[$ph]` directamente: si `deliverables[$dKey]` no tenía `driveUrl` o el reloj del alumno iba adelantado (`$prMs >= $delivMs`), `syncCompanyLenDeliverablesServer` (`598-618`) revierte la devolución a `DELIVERED_TO_TEACHER`. |
| `CAND-S3-09` | 🟠 ALTO | **DIVIDIDO** (`ALTO` + `DESCARTADO`) | 🟠 **ALTO** *(a)* / ⚪ **DESCARTADO** *(b)* | *(a)* **`[S3-ALTO-06]`:** `_persistPrintStudio` (`ui-print-newspaper.js:54-99`) con debounce 350 ms emite 10+ falsos `✅` antes de red y pierde cambios de Edición A si se cambia/crea Edición B en `< 350 ms`. *(b)* **DESCARTADO (Falso Positivo):** el cambio a `pageMode = 'news'` en `savePrintSlot` (`1414`) está avisado expresamente en el modal (`971`) y es conmutable con `togglePrintPageMode` (`1942`); `addPrintEditionSheet` (`529`) respeta imposición antes de penúltima/contraportada. |
| `CAND-S3-10` | 🟠 ALTO | **CONFIRMADO ALTO** | 🟠 **ALTO** (`[S3-ALTO-07]`) | `teacherValidate` (`ui-docente-management.js:4307-4317`) omite `recreatedAt` en `CUST-${pid}` (y `unrecordDeletedCatalogItem` `js/state.js:5518` solo limpia local), por lo que `api/index.php:4618, 4720-4731, 5612-5617` borra silenciosamente `CUST-${pid}` recreados; además 4 métodos (`4134, 4191, 4277, 4350`) dan falso `✅` sin comprobar `pushToCloud(false)` y `updateCatalogPrice` (`3882`) compite con `saveCatalogPrice` (`3887`). |
| `CAND-S3-11` | 🟠 ALTO | **DIVIDIDO** (`1 ALTO` + `3 MEDIO`) | 🟠 **ALTO** *(a)* / 🟡 **MEDIO** *(b,c,d)* | *(a)* **`[S3-ALTO-08]`:** `approveMktActionByCoordinator` (`ui-docente-core.js:987-1001`) muestra falso `✅` `"success"` cuando falla `GRADE_MKT_ACTION`. *(b,c,d)* **`[S3-MED-04/05]`:** `setFeatureFlag`/`setMedalsMinPhase` (`ui-docente-management.js:2015, 2042`) y `_persistOrbitaDigital` en `submitEditOfficialNews` (`ui-orbita.js:1363, 1621`) sí esperan red y muestran `⚠️`/`❌` (solo les falta rollback de UI/cierre de modal), y `fetchFromCloud` (`js/state.js:5446`) respeta el foco activo y solo limpia borradores no guardados al perder foco con alternativa en `✏️ Rúbrica`. |
